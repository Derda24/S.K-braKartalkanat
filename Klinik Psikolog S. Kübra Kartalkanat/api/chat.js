/**
 * AI assistant / chat API – server-side only. Use OPENAI_API_KEY or similar in env.
 * Frontend sends messages to POST /api/chat; this handler calls the AI provider with the secret key.
 */
const { getEnv, hasEnv } = require('./_lib/env');
const { json, withCors } = require('./_lib/cors');

function handler(req, res) {
  const origin = req.headers.origin || getEnv('ALLOWED_ORIGIN', '*');

  if (req.method === 'OPTIONS') {
    res.writeHead(204, withCors(origin));
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    json(res, 405, { error: 'Method not allowed' }, origin);
    return;
  }

  const hasApiKey = hasEnv('OPENAI_API_KEY') || hasEnv('AI_PROVIDER_API_KEY');

  if (!hasApiKey) {
    json(res, 501, {
      ok: false,
      message: 'AI assistant not configured. Set OPENAI_API_KEY (or AI_PROVIDER_API_KEY) in environment.',
    }, origin);
    return;
  }

  // Stub: in production, read req body, call OpenAI/etc with getEnv('OPENAI_API_KEY')
  // const apiKey = getEnv('OPENAI_API_KEY');
  // ... never send apiKey to client

  json(res, 200, {
    ok: true,
    message: 'Chat endpoint ready. Connect your AI provider via env.',
    reply: null,
  }, origin);
}

module.exports = handler;
module.exports.default = handler;
