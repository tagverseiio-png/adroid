const { pool } = require('../../config/database');

const ALLOWED_TABLES = new Set(['adroit_bot_flags', 'adroit_bot_counters']);
const PURGE_INTERVAL_MS = 24 * 60 * 60 * 1000;

let lastPurgeAt = 0;
let purgeTimer = null;

/**
 * Guard ensuring this module only touches adroit_bot_* tables.
 */
function assertIsolatedSql(sql) {
  // Strip SQL syntax keywords that contain FROM/UPDATE but do not introduce table names
  const normalized = String(sql)
    .replace(/\s+/g, ' ')
    .replace(/\bDO\s+UPDATE\s+SET\b/gi, 'DO_UPSERT_SET')
    .replace(/\bSUBSTRING\s*\([^)]+\)/gi, 'SUBSTRING_EXPR')
    .trim();
  const tableMatches = [
    ...normalized.matchAll(/\b(?:FROM|INTO|UPDATE|JOIN|TABLE)\s+(?:public\.)?([a-zA-Z_][a-zA-Z0-9_]*)/gi),
  ];
  for (const match of tableMatches) {
    const tableName = match[1].toLowerCase();
    if (!ALLOWED_TABLES.has(tableName)) {
      throw new Error(`Adroit bot isolation violation: forbidden table "${tableName}"`);
    }
  }
}

async function scopedQuery(sql, params = [], client = pool) {
  assertIsolatedSql(sql);
  return client.query(sql, params);
}

/**
 * Read the kill switch flag. Defaults to true if the row has not been seeded yet.
 */
async function isBotEnabled(client = pool) {
  const res = await scopedQuery(
    `SELECT enabled FROM adroit_bot_flags WHERE key = 'kill_switch' LIMIT 1`,
    [],
    client
  );
  if (res.rows.length === 0) return true;
  return Boolean(res.rows[0].enabled);
}

/**
 * Set the kill switch flag (true = on, false = off).
 */
async function setBotEnabled(enabled) {
  const res = await scopedQuery(
    `INSERT INTO adroit_bot_flags (key, enabled, updated_at)
     VALUES ('kill_switch', $1, NOW())
     ON CONFLICT (key)
     DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = NOW()
     RETURNING enabled, updated_at`,
    [Boolean(enabled)]
  );
  return res.rows[0];
}

/**
 * Atomically check the kill switch, per-IP daily cap, and global daily cap
 * inside a single database transaction so concurrent requests cannot overshoot.
 */
async function consumeQuotaAtomic({ ipHash, dailyCap, ipDailyCap }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const enabled = await isBotEnabled(client);
    if (!enabled) {
      await client.query('ROLLBACK');
      return { allowed: false, reason: 'disabled' };
    }

    if (ipDailyCap <= 0) {
      await client.query('ROLLBACK');
      return { allowed: false, reason: 'ip_cap_reached' };
    }

    if (dailyCap <= 0) {
      await client.query('ROLLBACK');
      return { allowed: false, reason: 'daily_cap_reached' };
    }

    const ipScopeKey = `ip:${ipHash}`;
    const ipRes = await scopedQuery(
      `INSERT INTO adroit_bot_counters (usage_date, scope_key, count, updated_at)
       VALUES (CURRENT_DATE, $1, 1, NOW())
       ON CONFLICT (usage_date, scope_key)
       DO UPDATE SET
         count = adroit_bot_counters.count + 1,
         updated_at = NOW()
       WHERE adroit_bot_counters.count < $2
       RETURNING count`,
      [ipScopeKey, ipDailyCap],
      client
    );

    if (ipRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return { allowed: false, reason: 'ip_cap_reached' };
    }

    const globalRes = await scopedQuery(
      `INSERT INTO adroit_bot_counters (usage_date, scope_key, count, updated_at)
       VALUES (CURRENT_DATE, '__global__', 1, NOW())
       ON CONFLICT (usage_date, scope_key)
       DO UPDATE SET
         count = adroit_bot_counters.count + 1,
         updated_at = NOW()
       WHERE adroit_bot_counters.count < $1
       RETURNING count`,
      [dailyCap],
      client
    );

    if (globalRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return { allowed: false, reason: 'daily_cap_reached' };
    }

    await client.query('COMMIT');
    void maybePurgeOldCounters();

    return {
      allowed: true,
      ipCount: ipRes.rows[0].count,
      globalCount: globalRes.rows[0].count,
    };
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback errors
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Delete counter rows older than 2 days.
 */
async function purgeOldCounters() {
  const res = await scopedQuery(
    `DELETE FROM adroit_bot_counters
     WHERE usage_date < (CURRENT_DATE - INTERVAL '2 days')`
  );
  lastPurgeAt = Date.now();
  return res.rowCount || 0;
}

async function maybePurgeOldCounters() {
  const now = Date.now();
  if (now - lastPurgeAt < PURGE_INTERVAL_MS) return;
  lastPurgeAt = now;
  try {
    await purgeOldCounters();
  } catch (err) {
    console.warn('[adroit-chat] Daily purge failed:', err.code || err.message);
  }
}

function startDailyPurgeSchedule() {
  if (purgeTimer) return purgeTimer;
  purgeTimer = setInterval(() => {
    void purgeOldCounters().catch((err) => {
      console.warn('[adroit-chat] Scheduled purge failed:', err.code || err.message);
    });
  }, PURGE_INTERVAL_MS);
  if (typeof purgeTimer.unref === 'function') {
    purgeTimer.unref();
  }
  return purgeTimer;
}

/**
 * Print-friendly daily statistics (kill switch, global count, top hashed IP counts).
 */
async function getStats(topLimit = 10) {
  const [enabled, globalRes, topIpRes] = await Promise.all([
    isBotEnabled(),
    scopedQuery(
      `SELECT count, usage_date::text AS date
       FROM adroit_bot_counters
       WHERE usage_date = CURRENT_DATE AND scope_key = '__global__'
       LIMIT 1`
    ),
    scopedQuery(
      `SELECT SUBSTRING(scope_key FROM 4) AS ip_hash, count
       FROM adroit_bot_counters
       WHERE usage_date = CURRENT_DATE AND scope_key LIKE 'ip:%'
       ORDER BY count DESC, scope_key ASC
       LIMIT $1`,
      [topLimit]
    ),
  ]);

  return {
    enabled,
    date: globalRes.rows[0]?.date || new Date().toISOString().slice(0, 10),
    globalCount: globalRes.rows[0]?.count || 0,
    topIps: topIpRes.rows.map((r) => ({
      ipHash: r.ip_hash,
      count: r.count,
    })),
  };
}

module.exports = {
  assertIsolatedSql,
  isBotEnabled,
  setBotEnabled,
  consumeQuotaAtomic,
  purgeOldCounters,
  startDailyPurgeSchedule,
  getStats,
};
