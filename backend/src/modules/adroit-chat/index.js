const express = require('express');
const { rateLimit } = require('express-rate-limit');
const {
  ALLOWED_ORIGINS,
  FRIENDLY_FALLBACK,
  RATE_LIMIT_WINDOW_MS,
  RATE_LIMIT_MAX,
  MAX_BODY_LIMIT,
  getTrustedProxies,
} = require('./config');
const { getRealClientIp } = require('./ip');
const { startDailyPurgeSchedule } = require('./store');
const { handleChatRequest } = require('./service');

/**
 * Isolated Express router for /api/adroit-chat.
 * Enforces its own CORS, 4 KB body limit, socket-verified per-IP rate limit,
 * and exception boundary without touching global app middleware or other routes.
 */
function createAdroitChatRouter(deps = {}) {
  const router = express.Router();

  // Start daily 2-day counter cleanup (unref'd timer; skipped if custom store injected)
  if (!deps.skipSchedule) {
    startDailyPurgeSchedule();
  }

  // 1. Route-scoped CORS policy: ONLY https://adroitdesigns.in & https://www.adroitdesigns.in
  router.use((req, res, next) => {
    const origin = req.headers.origin;
    res.setHeader('Vary', 'Origin');

    if (origin && ALLOWED_ORIGINS.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
      res.setHeader('Access-Control-Max-Age', '86400');
    }

    if (req.method === 'OPTIONS') {
      if (origin && !ALLOWED_ORIGINS.has(origin)) {
        return res.status(403).json({
          success: false,
          message: 'Origin not allowed',
        });
      }
      return res.status(204).end();
    }

    if (origin && !ALLOWED_ORIGINS.has(origin)) {
      return res.status(403).json({
        success: false,
        message: 'Origin not allowed',
      });
    }

    return next();
  });

  // 2. Health endpoint returning { ok: true } with no secrets
  router.get('/health', (req, res) => {
    return res.status(200).json({ ok: true });
  });

  // 3. Route-scoped 4 KB body limit
  const jsonParser = express.json({ limit: MAX_BODY_LIMIT });
  router.use('/', (req, res, next) => {
    jsonParser(req, res, (err) => {
      if (err) {
        if (err.type === 'entity.too.large' || err.status === 413) {
          return res.status(413).json({
            success: false,
            fallback: true,
            reply: 'Your message is too large. Please keep requests under 4 KB.',
            message: 'Your message is too large. Please keep requests under 4 KB.',
            projects: [],
            products: [],
          });
        }
        return res.status(400).json({
          success: false,
          fallback: true,
          reply: 'Invalid JSON request body.',
          message: 'Invalid JSON request body.',
          projects: [],
          products: [],
        });
      }
      return next();
    });
  });

  // 4. Route-scoped rate limiter: 8 requests per 60 seconds per real client IP
  const chatRateLimiter = rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    max: RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    validate: false,
    keyGenerator: (req) => {
      const trustedProxies = deps.getTrustedProxies
        ? deps.getTrustedProxies()
        : getTrustedProxies();
      return getRealClientIp(req, trustedProxies);
    },
    handler: (req, res) => {
      return res.status(429).json({
        success: false,
        fallback: true,
        reason: 'rate_limited',
        reply: FRIENDLY_FALLBACK,
        message: FRIENDLY_FALLBACK,
        projects: [],
        products: [],
      });
    },
  });

  // 5. POST /api/adroit-chat with top-level safety boundary
  router.post('/', chatRateLimiter, async (req, res) => {
    try {
      return await handleChatRequest(req, res, deps);
    } catch {
      return res.status(200).json({
        success: true,
        fallback: true,
        reply: FRIENDLY_FALLBACK,
        message: FRIENDLY_FALLBACK,
        projects: [],
        products: [],
      });
    }
  });

  // 6. Keep unmatched subpaths inside this isolated router
  router.use((req, res) => {
    return res.status(404).json({
      success: false,
      message: 'Adroit chat endpoint not found',
    });
  });

  return router;
}

const defaultRouter = createAdroitChatRouter();
defaultRouter.createAdroitChatRouter = createAdroitChatRouter;

module.exports = defaultRouter;
