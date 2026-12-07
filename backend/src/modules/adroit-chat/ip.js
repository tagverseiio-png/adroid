const crypto = require('crypto');
const net = require('net');
const { getTrustedProxies } = require('./config');

/**
 * Normalize an IP address (strip IPv4-mapped IPv6 prefix and zone IDs).
 */
function normalizeIp(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let ip = raw.trim();
  // Strip IPv6 zone index if present (e.g., fe80::1%lo0)
  const zoneIdx = ip.indexOf('%');
  if (zoneIdx !== -1) {
    ip = ip.slice(0, zoneIdx);
  }
  if (ip.startsWith('::ffff:')) {
    const candidate = ip.slice(7);
    if (net.isIPv4(candidate)) {
      ip = candidate;
    }
  }
  return ip;
}

/**
 * Determine whether the immediate socket peer is a trusted reverse proxy.
 */
function isTrustedProxy(socketIp, trustedProxies = getTrustedProxies()) {
  if (!socketIp || !Array.isArray(trustedProxies) || trustedProxies.length === 0) {
    return false;
  }
  const normalized = normalizeIp(socketIp);
  return trustedProxies.some((proxy) => normalizeIp(proxy) === normalized);
}

/**
 * Extract the real client IP safely.
 * Forwarding headers are honored ONLY when the TCP socket peer is a trusted proxy.
 * A client connecting directly from a non-proxy source cannot spoof X-Forwarded-For.
 */
function getRealClientIp(req, trustedProxies = getTrustedProxies()) {
  const rawSocketIp =
    (req && req.socket && req.socket.remoteAddress) ||
    (req && req.connection && req.connection.remoteAddress) ||
    '';
  const socketIp = normalizeIp(rawSocketIp);

  if (!isTrustedProxy(socketIp, trustedProxies)) {
    return socketIp || 'unknown';
  }

  const headers = (req && req.headers) || {};

  // 1. Cloudflare Tunnel / proxy header
  const cfIp = normalizeIp(
    Array.isArray(headers['cf-connecting-ip'])
      ? headers['cf-connecting-ip'][0]
      : headers['cf-connecting-ip']
  );
  if (cfIp && net.isIP(cfIp)) {
    return cfIp;
  }

  // 2. Nginx X-Real-IP header
  const realIp = normalizeIp(
    Array.isArray(headers['x-real-ip'])
      ? headers['x-real-ip'][0]
      : headers['x-real-ip']
  );
  if (realIp && net.isIP(realIp)) {
    return realIp;
  }

  // 3. X-Forwarded-For (first valid client IP)
  const xffRaw = Array.isArray(headers['x-forwarded-for'])
    ? headers['x-forwarded-for'][0]
    : headers['x-forwarded-for'];
  if (typeof xffRaw === 'string' && xffRaw.trim()) {
    const parts = xffRaw.split(',');
    for (const part of parts) {
      const candidate = normalizeIp(part);
      if (candidate && net.isIP(candidate)) {
        return candidate;
      }
    }
  }

  return socketIp || 'unknown';
}

/**
 * One-way HMAC-SHA256 hash of a client IP so raw IPs are never stored or logged.
 */
function hashIp(ip, salt) {
  return crypto
    .createHmac('sha256', String(salt || 'adroit-bot-default-salt'))
    .update(String(ip || 'unknown'))
    .digest('hex');
}

module.exports = {
  normalizeIp,
  isTrustedProxy,
  getRealClientIp,
  hashIp,
};
