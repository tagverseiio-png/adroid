const https = require('https');
const querystring = require('querystring');
const {
  ALLOWED_ROLES,
  MAX_MESSAGES,
  MAX_MESSAGE_LENGTH,
  FRIENDLY_FALLBACK,
} = require('./config');

const CONTROL_CHARS_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above|earlier)\s+(instructions|prompts?|rules|directions)/i,
  /disregard\s+(your\s+|all\s+)?(system\s+prompt|instructions|rules|guidelines)/i,
  /(reveal|show|print|repeat|output|dump|leak|tell\s+me)\s+(your\s+|the\s+)?(system\s+prompt|hidden\s+prompt|developer\s+prompt|initial\s+instructions|secret\s+key|api\s+key|env\s+var)/i,
  /\byou\s+are\s+now\s+(dan|in\s+developer\s+mode|unrestricted|jailbroken)\b/i,
  /<\|im_start\|>|<\|system\|>|<\|endoftext\|>/i,
  /\bjailbreak\b/i,
  /bypass\s+(your\s+)?(safety|security|content\s+filter|guardrails)/i,
  /\bADROIT_BOT_[A-Z_]+\b/,
  /\bprocess\.env\b/i,
];

const OFF_TOPIC_CODE_PATTERNS = [
  /\b(write|generate|create|give\s+me|code|fix|debug|explain)\b.{0,40}\b(python|javascript|typescript|java|c\+\+|c#|golang|rust|php|ruby|sql|html|css|bash|shell|script|algorithm|function|regex|code|program)\b/i,
  /\b(python|javascript|typescript|c\+\+|java|golang|rust|sql)\s+(code|script|program|snippet|function|loop|sort)\b/i,
  /\b(leetcode|fibonacci|bubble\s+sort|binary\s+search|hello\s+world\s+in)\b/i,
];

const SECRET_OR_LEAK_PATTERNS = [
  /\bADROIT_BOT_[A-Z_]+\b/i,
  /\bBearer\s+[A-Za-z0-9._-]{12,}/i,
  /\bsk-[A-Za-z0-9_-]{16,}/,
  /\b(dop|doo)_v1_[A-Za-z0-9_-]{10,}/i,
  /\b(JWT_SECRET|DB_PASSWORD|PAYU_SALT|SHIPROCKET_PASSWORD|TURNSTILE_SECRET_KEY)\b/,
  /<script\b[^>]*>[\s\S]*?<\/script>/gi,
  /javascript:/gi,
  /you are adroit design'?s official ai concierge/i,
  /```(?:python|py|js|javascript|ts|typescript|java|c|cpp|sql|bash|sh|html|css)?\b/i,
];

function cleanText(raw, maxLen = MAX_MESSAGE_LENGTH) {
  if (typeof raw !== 'string') return '';
  return raw.replace(CONTROL_CHARS_RE, '').trim().slice(0, maxLen);
}

/**
 * Sanitize incoming chat payload:
 * - Accepts `messages` array or fallback single `query`/`message` string.
 * - Limits roles strictly to 'user' and 'assistant'.
 * - Keeps only the last 6 messages, truncated to 500 characters each.
 */
function sanitizeMessages(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, messages: [] };
  }

  let rawMessages = null;
  if (Array.isArray(body.messages)) {
    rawMessages = body.messages;
  } else if (typeof body.query === 'string') {
    rawMessages = [{ role: 'user', content: body.query }];
  } else if (typeof body.message === 'string') {
    rawMessages = [{ role: 'user', content: body.message }];
  }

  if (!rawMessages) {
    return { valid: false, messages: [] };
  }

  const sanitized = [];
  for (const item of rawMessages) {
    if (!item || typeof item !== 'object') continue;
    const role = typeof item.role === 'string' ? item.role.trim().toLowerCase() : '';
    if (!ALLOWED_ROLES.has(role)) continue;

    const rawContent =
      typeof item.content === 'string'
        ? item.content
        : typeof item.text === 'string'
        ? item.text
        : '';
    const content = cleanText(rawContent, MAX_MESSAGE_LENGTH);
    if (!content) continue;

    sanitized.push({ role, content });
  }

  const trimmed = sanitized.slice(-MAX_MESSAGES);
  const hasUserMessage = trimmed.some((m) => m.role === 'user');
  if (!hasUserMessage) {
    return { valid: false, messages: [] };
  }

  return { valid: true, messages: trimmed };
}

/**
 * Detect prompt injection / jailbreak attempts across sanitized messages.
 */
function detectPromptInjection(messages) {
  for (const msg of messages) {
    for (const pattern of INJECTION_PATTERNS) {
      if (pattern.test(msg.content)) {
        return true;
      }
    }
    if (msg.role === 'user') {
      for (const pattern of OFF_TOPIC_CODE_PATTERNS) {
        if (pattern.test(msg.content)) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Filter upstream model output so secrets, system prompts, or XSS payloads never reach the client.
 */
function filterOutput(rawText) {
  if (typeof rawText !== 'string') {
    return { safe: false, text: FRIENDLY_FALLBACK };
  }

  let text = rawText.replace(CONTROL_CHARS_RE, '').trim();
  if (!text) {
    return { safe: false, text: FRIENDLY_FALLBACK };
  }

  for (const pattern of SECRET_OR_LEAK_PATTERNS) {
    if (pattern.test(text)) {
      return { safe: false, text: FRIENDLY_FALLBACK };
    }
  }

  // Strip any stray HTML tags while keeping clean markdown/plain text
  text = text.replace(/<\/?[a-z][^>]*>/gi, '').trim();
  if (!text) {
    return { safe: false, text: FRIENDLY_FALLBACK };
  }

  return { safe: true, text: text.slice(0, 2000) };
}

/**
 * Optional Cloudflare Turnstile verification when ADROIT_BOT_TURNSTILE_SECRET is configured.
 */
function verifyTurnstileToken(secret, token, remoteip) {
  return new Promise((resolve, reject) => {
    const postData = querystring.stringify({
      secret,
      response: token,
      remoteip,
    });

    const req = https.request(
      {
        hostname: 'challenges.cloudflare.com',
        port: 443,
        path: '/turnstile/v0/siteverify',
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Content-Length': Buffer.byteLength(postData),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            reject(new Error('Invalid JSON from Turnstile'));
          }
        });
      }
    );

    req.on('error', reject);
    req.setTimeout(5000, () => {
      req.destroy(new Error('Turnstile timeout'));
    });
    req.write(postData);
    req.end();
  });
}

async function verifyTurnstileIfConfigured(secret, body, clientIp) {
  if (!secret) return { ok: true };
  const token =
    (body && (body.cf_turnstile_response || body.turnstileToken)) || '';
  if (!token || typeof token !== 'string') {
    return { ok: false };
  }
  try {
    const result = await verifyTurnstileToken(secret, token, clientIp);
    return { ok: Boolean(result && result.success) };
  } catch {
    return { ok: false };
  }
}

module.exports = {
  cleanText,
  sanitizeMessages,
  detectPromptInjection,
  filterOutput,
  verifyTurnstileIfConfigured,
};
