const {
  FRIENDLY_FALLBACK,
  INJECTION_FALLBACK,
  UPSTREAM_TIMEOUT_MS,
  getConfig,
} = require('./config');
const { getRealClientIp, hashIp } = require('./ip');
const store = require('./store');
const {
  sanitizeMessages,
  detectPromptInjection,
  filterOutput,
  verifyTurnstileIfConfigured,
} = require('./security');
const {
  getLiveCatalog,
  selectRelevantCatalog,
  buildSystemPrompt,
} = require('./catalog');
const { extractLead, dispatchLeadWebhook } = require('./leads');

/**
 * Call DigitalOcean Serverless Inference with a strict server-built payload
 * and a 15-second AbortController timeout. Never logs keys or message text.
 */
async function callUpstreamLlm({ upstreamUrl, doKey, model, systemPrompt, messages }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  if (typeof timer.unref === 'function') timer.unref();

  const payload = {
    model,
    messages: [{ role: 'system', content: systemPrompt }, ...messages],
    max_tokens: 300,
    temperature: 0.3,
  };

  try {
    const response = await fetch(upstreamUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${doKey}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok) {
      return { ok: false, status: response.status, text: '' };
    }

    const data = await response.json();
    const content =
      data &&
      Array.isArray(data.choices) &&
      data.choices[0] &&
      data.choices[0].message &&
      typeof data.choices[0].message.content === 'string'
        ? data.choices[0].message.content
        : '';

    return { ok: Boolean(content), status: response.status, text: content };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Main handler for POST /api/adroit-chat.
 * Optional `deps` parameter enables clean dependency injection in tests.
 */
async function handleChatRequest(req, res, deps = {}) {
  const startedAt = Date.now();
  const config = deps.getConfig ? deps.getConfig() : getConfig();
  const dbStore = deps.store || store;
  const catalogSvc = deps.catalog || { getLiveCatalog, selectRelevantCatalog, buildSystemPrompt };
  const llmCaller = deps.callUpstreamLlm || callUpstreamLlm;

  try {
    // 1. Optional Turnstile verification
    if (config.turnstileSecret) {
      const clientIp = getRealClientIp(req, config.trustedProxies);
      const turnstile = await verifyTurnstileIfConfigured(
        config.turnstileSecret,
        req.body,
        clientIp
      );
      if (!turnstile.ok) {
        return res.status(403).json({
          success: false,
          fallback: true,
          reply: FRIENDLY_FALLBACK,
          message: FRIENDLY_FALLBACK,
          projects: [],
          products: [],
        });
      }
    }

    // 2. Sanitize input messages (roles user/assistant only, last 6, max 500 chars each)
    const sanitized = sanitizeMessages(req.body);
    if (!sanitized.valid) {
      return res.status(400).json({
        success: false,
        fallback: true,
        reply: 'Please enter a valid message about Adroit Design services, projects, or products.',
        message: 'Please enter a valid message about Adroit Design services, projects, or products.',
        projects: [],
        products: [],
      });
    }

    // 3. Prompt injection / jailbreak filter (before spending quota or calling LLM)
    if (detectPromptInjection(sanitized.messages)) {
      console.info(`[adroit-chat] status=200 filtered=injection latencyMs=${Date.now() - startedAt}`);
      return res.status(200).json({
        success: true,
        fallback: true,
        reply: INJECTION_FALLBACK,
        message: INJECTION_FALLBACK,
        projects: [],
        products: [],
      });
    }

    // 4. Atomic kill-switch + per-IP + global daily cap check
    const clientIp = getRealClientIp(req, config.trustedProxies);
    const ipHash = hashIp(clientIp, config.ipSalt);

    const quota = await dbStore.consumeQuotaAtomic({
      ipHash,
      dailyCap: config.dailyCap,
      ipDailyCap: config.ipDailyCap,
    });

    if (!quota.allowed) {
      const status = quota.reason === 'disabled' ? 200 : 429;
      console.info(
        `[adroit-chat] status=${status} fallback=true reason=${quota.reason} latencyMs=${Date.now() - startedAt}`
      );
      return res.status(status).json({
        success: status === 200,
        fallback: true,
        reason: quota.reason,
        reply: FRIENDLY_FALLBACK,
        message: FRIENDLY_FALLBACK,
        projects: [],
        products: [],
      });
    }

    // 5. Read-only catalog load (projects, shop_products, shop_categories + About Adroit)
    const liveCatalog = await catalogSvc.getLiveCatalog();
    const lastUserMessage =
      [...sanitized.messages].reverse().find((m) => m.role === 'user')?.content || '';

    // 6. Lead capture webhook (non-blocking, no message logging)
    const lead = extractLead(sanitized.messages, req.body?.lead);
    if (lead && config.leadWebhook) {
      void dispatchLeadWebhook(config.leadWebhook, lead, lastUserMessage);
    }

    // 7. Call upstream LLM if API key is configured
    if (!config.doKey) {
      const { matchedProjects, matchedProducts } = catalogSvc.selectRelevantCatalog(
        liveCatalog,
        lastUserMessage,
        ''
      );
      console.info(
        `[adroit-chat] status=200 fallback=true reason=missing_key latencyMs=${Date.now() - startedAt}`
      );
      return res.status(200).json({
        success: true,
        fallback: true,
        reply: FRIENDLY_FALLBACK,
        message: FRIENDLY_FALLBACK,
        projects: matchedProjects,
        products: matchedProducts,
      });
    }

    const systemPrompt = catalogSvc.buildSystemPrompt(liveCatalog, lastUserMessage);
    const upstream = await llmCaller({
      upstreamUrl: config.upstreamUrl,
      doKey: config.doKey,
      model: config.model,
      systemPrompt,
      messages: sanitized.messages,
    });

    if (!upstream.ok) {
      const { matchedProjects, matchedProducts } = catalogSvc.selectRelevantCatalog(
        liveCatalog,
        lastUserMessage,
        ''
      );
      console.warn(
        `[adroit-chat] status=200 fallback=true reason=upstream_error upstreamStatus=${upstream.status || 0} latencyMs=${Date.now() - startedAt}`
      );
      return res.status(200).json({
        success: true,
        fallback: true,
        reply: FRIENDLY_FALLBACK,
        message: FRIENDLY_FALLBACK,
        projects: matchedProjects,
        products: matchedProducts,
      });
    }

    // 8. Output safety filter + catalog cards
    const filtered = filterOutput(upstream.text);
    const { matchedProjects, matchedProducts } = catalogSvc.selectRelevantCatalog(
      liveCatalog,
      lastUserMessage,
      filtered.text
    );

    console.info(
      `[adroit-chat] status=200 fallback=${!filtered.safe} projects=${matchedProjects.length} products=${matchedProducts.length} latencyMs=${Date.now() - startedAt}`
    );

    return res.status(200).json({
      success: true,
      fallback: !filtered.safe,
      reply: filtered.text,
      message: filtered.text,
      projects: matchedProjects,
      products: matchedProducts,
    });
  } catch (err) {
    // Safety net: an exception inside the chat module never crashes the backend process
    console.error(
      `[adroit-chat] handled_error code=${err?.code || err?.name || 'Error'} latencyMs=${Date.now() - startedAt}`
    );
    return res.status(200).json({
      success: true,
      fallback: true,
      reply: FRIENDLY_FALLBACK,
      message: FRIENDLY_FALLBACK,
      projects: [],
      products: [],
    });
  }
}

module.exports = {
  callUpstreamLlm,
  handleChatRequest,
};
