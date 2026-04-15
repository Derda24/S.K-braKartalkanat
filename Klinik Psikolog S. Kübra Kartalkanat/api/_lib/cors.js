/**
 * CORS headers for API responses. Adjust origin in production.
 */
const DEFAULT_ALLOW_ORIGIN = '*';

function withCors(origin = DEFAULT_ALLOW_ORIGIN) {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
}

function json(res, statusCode, data, corsOrigin) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json', ...withCors(corsOrigin) });
  res.end(JSON.stringify(data));
}

module.exports = { withCors, json };
