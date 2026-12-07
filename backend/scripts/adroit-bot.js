#!/usr/bin/env node
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

const { pool } = require('../src/config/database');
const { getConfig } = require('../src/modules/adroit-chat/config');
const store = require('../src/modules/adroit-chat/store');

async function main() {
  const cmd = (process.argv[2] || '').trim().toLowerCase();

  if (cmd === 'on') {
    const row = await store.setBotEnabled(true);
    console.log(`adroit-bot: ON (enabled=${row.enabled})`);
    return;
  }

  if (cmd === 'off') {
    const row = await store.setBotEnabled(false);
    console.log(`adroit-bot: OFF (enabled=${row.enabled})`);
    return;
  }

  if (cmd === 'stats') {
    const cfg = getConfig();
    const stats = await store.getStats(10);
    console.log(`Kill Switch : ${stats.enabled ? 'ON' : 'OFF'}`);
    console.log(`Date (UTC)  : ${stats.date}`);
    console.log(`Global Count: ${stats.globalCount} / ${cfg.dailyCap}`);
    console.log(`IP Daily Cap: ${cfg.ipDailyCap}`);
    if (stats.topIps.length === 0) {
      console.log('Top Hashed IPs: (none today)');
    } else {
      console.log('Top Hashed IPs:');
      for (const entry of stats.topIps) {
        console.log(`  - ${entry.ipHash}: ${entry.count}`);
      }
    }
    return;
  }

  console.error('Usage: adroit-bot <on|off|stats>');
  process.exitCode = 1;
}

main()
  .catch((err) => {
    console.error('adroit-bot error:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
