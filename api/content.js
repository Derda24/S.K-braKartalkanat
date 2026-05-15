const fs = require('fs');
const path = require('path');
let blobSdk = null;
try {
  blobSdk = require('@vercel/blob');
} catch (_) {
  blobSdk = null;
}

const DATA_PATH = path.join(__dirname, '..', 'data', 'content.json');
const BLOB_CONTENT_PATH = 'content/content.json';
const ADMIN_USER = 'kubra10';
const ADMIN_PASS = 'Znil.2024';

function getBlobToken() {
  if (!process || !process.env) return null;
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN;

  const prefixedTokenName = Object.keys(process.env).find((name) =>
    /_READ_WRITE_TOKEN$/.test(name) && process.env[name]
  );
  return prefixedTokenName ? process.env[prefixedTokenName] : null;
}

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

function mediaPathCandidates(src) {
  const normalized = String(src || '').replace(/^\//, '');
  if (!normalized) return [];

  const candidates = [normalized];
  if (!normalized.startsWith('uploads/')) {
    candidates.push(`uploads/photos/${normalized}`);
    candidates.push(`uploads/${normalized}`);
  }
  if (normalized.startsWith('uploads/') && !normalized.startsWith('uploads/photos/') && !normalized.startsWith('uploads/videos/')) {
    candidates.push(normalized.replace(/^uploads\//, 'uploads/photos/'));
  }

  return [...new Set(candidates)];
}

async function resolveMediaUrl(src) {
  if (!src || typeof src !== 'string') return src;
  if (/^https?:\/\//i.test(src)) return src;

  const blobToken = getBlobToken();
  if (blobSdk && blobToken) {
    const { list } = blobSdk;
    const candidates = mediaPathCandidates(src);

    for (const pathname of candidates) {
      const listed = await list({ prefix: pathname, limit: 20, token: blobToken });
      const blob = (listed.blobs || []).find((b) => b.pathname === pathname);
      if (blob && blob.url) return blob.url;
    }
  }

  const normalized = String(src).replace(/^\//, '');
  return normalized.startsWith('uploads/') ? `/${normalized}` : normalized;
}

async function enrichGalleryUrls(content) {
  if (!content || !content.gallery) return content;

  const photos = Array.isArray(content.gallery.photos) ? content.gallery.photos : [];
  const videos = Array.isArray(content.gallery.videos) ? content.gallery.videos : [];

  content.gallery.photos = await Promise.all(photos.map(resolveMediaUrl));
  content.gallery.videos = await Promise.all(videos.map(resolveMediaUrl));
  return content;
}

async function readContent() {
  let content = null;
  const blobToken = getBlobToken();
  if (blobSdk && blobToken) {
    const { list } = blobSdk;
    const listed = await list({ prefix: BLOB_CONTENT_PATH, limit: 100, token: blobToken });
    const contentBlob = (listed.blobs || []).find((b) => b.pathname === BLOB_CONTENT_PATH);
    if (contentBlob && contentBlob.url) {
      const response = await fetch(contentBlob.url, { cache: 'no-store' });
      if (!response.ok) {
        throw new Error('blob_read_failed');
      }
      content = await response.json();
    }
  }

  if (!content) {
    const raw = fs.readFileSync(DATA_PATH, 'utf8');
    content = JSON.parse(raw);
  }

  return enrichGalleryUrls(content);
}

async function writeContent(data) {
  const blobToken = getBlobToken();
  if (blobSdk && blobToken) {
    const { put } = blobSdk;
    await put(BLOB_CONTENT_PATH, JSON.stringify(data, null, 2), {
      access: 'public',
      contentType: 'application/json; charset=utf-8',
      addRandomSuffix: false,
      allowOverwrite: true,
      token: blobToken,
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
      return json(res, 200, await readContent());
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
      let parsed = null;
      try {
        parsed = JSON.parse(body || '{}');
        if (!parsed || typeof parsed !== 'object') {
          return json(res, 400, { ok: false, error: 'invalid_payload' });
        }
      } catch (_) {
        return json(res, 400, { ok: false, error: 'invalid_json' });
      }

      try {
        await writeContent(parsed);
        return json(res, 200, { ok: true });
      } catch (error) {
        const message = error && error.message ? String(error.message) : 'unknown';
        return json(res, 500, { ok: false, error: 'content_write_failed', detail: message });
      }
    });
    return;
  }

  return json(res, 405, { ok: false, error: 'method_not_allowed' });
};
