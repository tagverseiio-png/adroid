const { WEBHOOK_TIMEOUT_MS } = require('./config');

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_RE = /(?:\+?\d[\d\s\-().]{7,}\d)/;

/**
 * Extract contact lead details (email / phone) from user text or structured lead fields
 * without logging any message content.
 */
function extractLead(messages, explicitLead = null) {
  let email = null;
  let phone = null;
  let name = null;

  if (explicitLead && typeof explicitLead === 'object') {
    if (typeof explicitLead.email === 'string' && EMAIL_RE.test(explicitLead.email)) {
      email = explicitLead.email.match(EMAIL_RE)[0].slice(0, 120);
    }
    if (typeof explicitLead.phone === 'string' && PHONE_RE.test(explicitLead.phone)) {
      const digits = explicitLead.phone.replace(/\D/g, '');
      if (digits.length >= 8 && digits.length <= 15) {
        phone = explicitLead.phone.trim().slice(0, 32);
      }
    }
    if (typeof explicitLead.name === 'string' && explicitLead.name.trim()) {
      name = explicitLead.name.trim().slice(0, 100);
    }
  }

  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg.role !== 'user') continue;
    if (!email) {
      const em = msg.content.match(EMAIL_RE);
      if (em) email = em[0].slice(0, 120);
    }
    if (!phone) {
      const ph = msg.content.match(PHONE_RE);
      if (ph) {
        const digits = ph[0].replace(/\D/g, '');
        if (digits.length >= 8 && digits.length <= 15) {
          phone = ph[0].trim().slice(0, 32);
        }
      }
    }
    if (email && phone) break;
  }

  if (!email && !phone) return null;
  return { email, phone, name };
}

/**
 * Send captured lead to ADROIT_BOT_LEAD_WEBHOOK (non-blocking, short timeout).
 * Never logs message content.
 */
async function dispatchLeadWebhook(webhookUrl, lead, lastUserMessage) {
  if (!webhookUrl || !lead) return false;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WEBHOOK_TIMEOUT_MS);
  if (typeof timer.unref === 'function') timer.unref();

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        source: 'adroit-chat',
        capturedAt: new Date().toISOString(),
        lead: {
          name: lead.name || null,
          email: lead.email || null,
          phone: lead.phone || null,
        },
        summary: lastUserMessage ? String(lastUserMessage).slice(0, 500) : null,
      }),
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  extractLead,
  dispatchLeadWebhook,
};
