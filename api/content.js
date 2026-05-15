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

async function listBlobEntries(prefix) {
  const relPrefix = prefix.endsWith('/') ? prefix : `${prefix}/`;
  const blobToken = getBlobToken();

  if (blobSdk && blobToken) {
    const { list } = blobSdk;
    const listed = await list({ prefix: relPrefix, limit: 1000, token: blobToken });
    return (listed.blobs || [])
      .filter((blob) => blob.url && blob.pathname && !blob.pathname.endsWith('/'))
      .sort((a, b) => new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0));
  }

  const relDir = relPrefix.replace(/\/$/, '');
  const absDir = path.join(__dirname, '..', relDir);
  if (!fs.existsSync(absDir)) return [];

  return fs.readdirSync(absDir)
    .filter((name) => !name.startsWith('.'))
    .map((name) => {
      const pathname = `${relDir}/${name}`.replace(/\\/g, '/');
      return {
        pathname,
        url: `/${pathname}`,
        uploadedAt: fs.statSync(path.join(absDir, name)).mtime.toISOString(),
      };
    })
    .sort((a, b) => new Date(b.uploadedAt || 0) - new Date(a.uploadedAt || 0));
}

function buildBlobIndex(entries) {
  const index = new Map();
  entries.forEach((entry) => {
    index.set(entry.pathname, entry.url);
    index.set(pathnameBasename(entry.pathname), entry.url);
  });
  return index;
}

function pathnameBasename(pathname) {
  const parts = String(pathname || '').split('/');
  return parts[parts.length - 1] || '';
}

function resolveFromIndex(src, index) {
  if (!src || typeof src !== 'string') return null;
  if (/^https?:\/\//i.test(src)) return src;

  const candidates = mediaPathCandidates(src);
  for (const candidate of candidates) {
    if (index.has(candidate)) return index.get(candidate);
  }

  const base = pathnameBasename(src);
  if (base && index.has(base)) return index.get(base);

  return null;
}

function uniqueUrls(urls) {
  const seen = new Set();
  const result = [];
  urls.forEach((url) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    result.push(url);
  });
  return result;
}

async function enrichGalleryUrls(content) {
  if (!content) return content;
  content.gallery = content.gallery || { photos: [], videos: [] };

  const photoEntries = await listBlobEntries('uploads/photos');
  const videoEntries = await listBlobEntries('uploads/videos');
  const photoIndex = buildBlobIndex(photoEntries);
  const videoIndex = buildBlobIndex(videoEntries);

  const configuredPhotos = Array.isArray(content.gallery.photos) ? content.gallery.photos : [];
  const configuredVideos = Array.isArray(content.gallery.videos) ? content.gallery.videos : [];

  const resolvedPhotos = configuredPhotos
    .map((src) => resolveFromIndex(src, photoIndex))
    .filter(Boolean);

  const resolvedVideos = configuredVideos
    .map((src) => resolveFromIndex(src, videoIndex))
    .filter(Boolean);

  const blobPhotoUrls = photoEntries.map((entry) => entry.url);
  const blobVideoUrls = videoEntries.map((entry) => entry.url);

  content.gallery.photos = uniqueUrls(resolvedPhotos.concat(blobPhotoUrls));
  content.gallery.videos = uniqueUrls(resolvedVideos.concat(blobVideoUrls));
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

async function handler(req, res) {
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
}

module.exports = handler;
module.exports.default = handler;
