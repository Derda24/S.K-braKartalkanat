/**
 * Booking API – server-side only. Use BOOKING_* env vars for external services.
 * Frontend calls POST /api/booking with payload; this handler uses secret keys.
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

  if (req.method !== 'GET' && req.method !== 'POST') {
    json(res, 405, { error: 'Method not allowed' }, origin);
    return;
  }

  // Example: only proceed if booking integration is configured (key not exposed to client)
  const hasBookingApi = hasEnv('BOOKING_API_KEY') || hasEnv('BOOKING_SERVICE_URL');

  if (!hasBookingApi) {
    json(res, 501, {
      ok: false,
      message: 'Booking not configured. Set BOOKING_API_KEY or BOOKING_SERVICE_URL in environment.',
    }, origin);
    return;
  }

  // Stub: in production, call external booking API here using getEnv('BOOKING_API_KEY')
  const apiKey = getEnv('BOOKING_API_KEY');
  const serviceUrl = getEnv('BOOKING_SERVICE_URL');
  // ... e.g. await fetch(serviceUrl, { headers: { Authorization: `Bearer ${apiKey}` }, ... })

  json(res, 200, {
    ok: true,
    message: 'Booking endpoint ready. Connect your booking provider via env.',
    slots: [],
  }, origin);
}

module.exports = handler;
module.exports.default = handler;
