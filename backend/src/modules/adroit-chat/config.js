/**
 * Isolated configuration for the Adroit Chatbot module.
 * Reads ONLY ADROIT_BOT_* environment variables.
 */

const ALLOWED_ORIGINS = new Set([
  'https://adroitdesigns.in',
  'https://www.adroitdesigns.in',
]);

const FRIENDLY_FALLBACK =
  "I'm having trouble connecting right now, or our AI assistant is temporarily unavailable. You can reach Adroit Design directly at info@adroitdesigns.in or call (+91) 88074 36688 / (+91) 44-45561113.";

const INJECTION_FALLBACK =
  "I'm Adroit Design's virtual assistant and can only help with questions about our architecture, interior design, turnkey fit-out, PEB/civil construction services, and portfolio. Reach us at info@adroitdesigns.in or (+91) 88074 36688 for direct assistance.";

function parsePositiveInt(val, fallback) {
  if (val === undefined || val === null || val === '') return fallback;
  const parsed = Number.parseInt(String(val), 10);
  if (Number.isNaN(parsed) || parsed < 0) return fallback;
  return parsed;
}

function getTrustedProxies() {
  const raw = process.env.ADROIT_BOT_TRUSTED_PROXIES;
  if (raw === undefined || raw === null || raw.trim() === '') {
    return ['127.0.0.1', '::1'];
  }
  if (raw.trim().toLowerCase() === 'none') {
    return [];
  }
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);
}

function getConfig() {
  return {
    doKey: process.env.ADROIT_BOT_DO_KEY || '',
    model: process.env.ADROIT_BOT_MODEL || 'deepseek-v4.1-flash',
    upstreamUrl:
      process.env.ADROIT_BOT_UPSTREAM_URL ||
      'https://inference.do-ai.run/v1/chat/completions',
    dailyCap: parsePositiveInt(process.env.ADROIT_BOT_DAILY_CAP, 300),
    ipDailyCap: parsePositiveInt(process.env.ADROIT_BOT_IP_DAILY_CAP, 30),
    leadWebhook: (process.env.ADROIT_BOT_LEAD_WEBHOOK || '').trim(),
    turnstileSecret: (process.env.ADROIT_BOT_TURNSTILE_SECRET || '').trim(),
    ipSalt: process.env.ADROIT_BOT_IP_SALT || 'adroit-bot-default-salt',
    trustedProxies: getTrustedProxies(),
  };
}

module.exports = {
  ALLOWED_ORIGINS,
  FRIENDLY_FALLBACK,
  INJECTION_FALLBACK,
  RATE_LIMIT_WINDOW_MS: 60 * 1000,
  RATE_LIMIT_MAX: 8,
  UPSTREAM_TIMEOUT_MS: 15000,
  WEBHOOK_TIMEOUT_MS: 5000,
  MAX_BODY_LIMIT: '4kb',
  MAX_MESSAGES: 6,
  MAX_MESSAGE_LENGTH: 500,
  ALLOWED_ROLES: new Set(['user', 'assistant']),
  getConfig,
  getTrustedProxies,
};
