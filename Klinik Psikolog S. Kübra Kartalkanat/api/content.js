const fs = require('fs');
const path = require('path');
const { put, list } = require('@vercel/blob');

const DATA_PATH = path.join(__dirname, '..', 'data', 'content.json');
const ADMIN_USER = 'kubra10';
const ADMIN_PASS = 'Znil.2024';
const CONTENT_BLOB_PATH = 'content/content.json';

function json(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  });
  res.end(JSON.stringify(payload));
}

function isAuthorized(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Basic ')) return false;
  const encoded = header.slice(6).trim();
  const decoded = Buffer.from(encoded, 'base64').toString('utf8');
  const [user, pass] = decoded.split(':');
  return user === ADMIN_USER && pass === ADMIN_PASS;
}

function readContent() {
  const raw = fs.readFileSync(DATA_PATH, 'utf8');
  return JSON.parse(raw);
}

function readLocalContentSafe() {
  try {
    return readContent();
  } catch (_) {
    return {};
  }
}

function getBlobToken() {
  if (!process || !process.env) return null;
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN;

  const prefixedTokenName = Object.keys(process.env).find((name) =>
    /_READ_WRITE_TOKEN$/.test(name) && process.env[name]
  );
  return prefixedTokenName ? process.env[prefixedTokenName] : null;
}

async function readContentFromBlob(token) {
  const result = await list({
    prefix: CONTENT_BLOB_PATH,
    limit: 10,
    token,
  });

  if (!result || !Array.isArray(result.blobs) || result.blobs.length === 0) {
    return null;
  }

  const sortedBlobs = result.blobs.slice().sort((a, b) => {
    const aTime = new Date(a.uploadedAt || a.createdAt || 0).getTime();
    const bTime = new Date(b.uploadedAt || b.createdAt || 0).getTime();
    return bTime - aTime;
  });
  const blob = sortedBlobs[0];
  const response = await fetch(blob.url, { cache: 'no-store' });
  if (!response.ok) {
    throw new Error('blob_read_failed');
  }
  return response.json();
}

async function readContentForResponse() {
  const token = getBlobToken();
  if (!token) {
    return readContent();
  }

  try {
    const blobData = await readContentFromBlob(token);
    if (blobData && typeof blobData === 'object') {
      return blobData;
    }
  } catch (_) {
    // Fallback to local file if Blob is unavailable.
  }

  return readLocalContentSafe();
}

async function writeContent(data) {
  const token = getBlobToken();
  if (token) {
    await put(CONTENT_BLOB_PATH, JSON.stringify(data, null, 2), {
      access: 'public',
      contentType: 'application/json; charset=utf-8',
      addRandomSuffix: false,
      token,
    });
    return;
  }

  fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2), 'utf8');
}

module.exports = async (req, res) => {
  if (req.method === 'OPTIONS') {
    return json(res, 204, {});
  }

  if (req.method === 'GET') {
    try {
      return json(res, 200, await readContentForResponse());
    } catch (_) {
      return json(res, 500, { ok: false, error: 'content_read_failed' });
    }
  }

  if (req.method === 'POST') {
    if (!isAuthorized(req)) {
      return json(res, 401, { ok: false, error: 'unauthorized' });
    }
    return json(res, 200, { ok: true });
  }

  if (req.method === 'PUT') {
    if (!isAuthorized(req)) {
      return json(res, 401, { ok: false, error: 'unauthorized' });
    }

    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) {
        req.destroy();
      }
    });

    req.on('end', async () => {
      try {
        const parsed = JSON.parse(body || '{}');
        if (!parsed || typeof parsed !== 'object') {
          return json(res, 400, { ok: false, error: 'invalid_payload' });
        }
        await writeContent(parsed);
        return json(res, 200, { ok: true });
      } catch (err) {
        const errorCode = err && err.message ? String(err.message) : 'invalid_json_or_write_failed';
        return json(res, 400, { ok: false, error: errorCode });
      }
    });
    return;
  }

  return json(res, 405, { ok: false, error: 'method_not_allowed' });
};
