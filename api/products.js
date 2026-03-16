/**
 * Product showcase API – server-side only. Use PRODUCT_* or CMS_* env for secure access.
 * Frontend calls GET /api/products; this handler fetches from CMS/backend using secret keys.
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

  if (req.method !== 'GET') {
    json(res, 405, { error: 'Method not allowed' }, origin);
    return;
  }

  const hasProductsSource = hasEnv('PRODUCTS_API_URL') || hasEnv('CMS_API_KEY');

  if (!hasProductsSource) {
    json(res, 501, {
      ok: false,
      message: 'Products not configured. Set PRODUCTS_API_URL or CMS_API_KEY in environment.',
      items: [],
    }, origin);
    return;
  }

  // Stub: in production, fetch from CMS/API using getEnv('CMS_API_KEY') etc.
  // const apiKey = getEnv('CMS_API_KEY');
  // const url = getEnv('PRODUCTS_API_URL');

  json(res, 200, {
    ok: true,
    message: 'Products endpoint ready. Connect your CMS or product API via env.',
    items: [],
  }, origin);
}

module.exports = handler;
module.exports.default = handler;
