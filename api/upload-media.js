const fs = require('fs');
const path = require('path');
let blobSdk = null;
try {
  blobSdk = require('@vercel/blob');
} catch (_) {
  blobSdk = null;
}

const ADMIN_USER = 'kubra10';
const ADMIN_PASS = 'Znil.2024';
const ROOT_DIR = path.join(__dirname, '..');

function getBlobToken() {
  if (!process || !process.env) return null;
  if (process.env.BLOB_READ_WRITE_TOKEN) return process.env.BLOB_READ_WRITE_TOKEN;
  const prefixed = Object.keys(process.env).find((name) =>
    /_READ_WRITE_TOKEN$/.test(name) && process.env[name]
  );
  return prefixed ? process.env[prefixed] : null;
}

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
};

function json(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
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

function safeBaseName(fileName) {
  const ext = path.extname(fileName || '').toLowerCase();
  const base = path.basename(fileName || '', ext)
    .replace(/[^a-zA-Z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  return { base: base || 'media', ext };
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 80 * 1024 * 1024) {
        req.destroy();
      }
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch (_) {
        reject(new Error('invalid_json'));
      }
    });
    req.on('error', reject);
  });
}

async function listMedia(kind) {
  const relDir = kind === 'video' ? 'uploads/videos' : 'uploads/photos';
  if (getBlobToken() && blobSdk) {
    const { list } = blobSdk;
    const listed = await list({ prefix: `${relDir}/`, limit: 1000, token: getBlobToken() });
    return (listed.blobs || []).map((blob) => blob.pathname).sort();
  }

  const absDir = path.join(ROOT_DIR, relDir);
  if (!fs.existsSync(absDir)) return [];
  return fs.readdirSync(absDir)
    .filter((name) => !name.startsWith('.'))
    .map((name) => `${relDir}/${name}`.replace(/\\/g, '/'))
    .sort();
}

async function removeMedia(mediaPath, kind) {
  const relDir = kind === 'video' ? 'uploads/videos/' : 'uploads/photos/';
  if (!mediaPath || !mediaPath.startsWith(relDir)) {
    throw new Error('invalid_path');
  }

  if (getBlobToken() && blobSdk) {
    const { list, del } = blobSdk;
    const listed = await list({ prefix: mediaPath, limit: 100, token: getBlobToken() });
    const target = (listed.blobs || []).find((b) => b.pathname === mediaPath);
    if (!target || !target.url) {
      throw new Error('not_found');
    }
    await del(target.url);
    return;
  }

  const absPath = path.resolve(ROOT_DIR, mediaPath);
  const allowedBase = path.resolve(ROOT_DIR, relDir);
  if (!absPath.startsWith(allowedBase)) {
    throw new Error('invalid_path');
  }
  if (!fs.existsSync(absPath)) {
    throw new Error('not_found');
  }
  fs.unlinkSync(absPath);
}

function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return json(res, 204, {});
  }

  if (!isAuthorized(req)) {
    return json(res, 401, { ok: false, error: 'unauthorized' });
  }

  const reqUrl = new URL(req.url, 'http://localhost');
  const kind = reqUrl.searchParams.get('kind') === 'video' ? 'video' : 'photo';

  if (req.method === 'GET') {
    listMedia(kind)
      .then((items) => json(res, 200, { ok: true, items }))
      .catch(() => json(res, 500, { ok: false, error: 'list_failed' }));
    return;
  }

  if (req.method === 'DELETE') {
    parseBody(req)
      .then((payload) => removeMedia(String(payload.path || ''), kind))
      .then(() => json(res, 200, { ok: true }))
      .catch((err) => {
        const code = err && err.message ? err.message : 'delete_failed';
        const status = code === 'not_found' ? 404 : 400;
        json(res, status, { ok: false, error: code });
      });
    return;
  }

  if (req.method !== 'POST') {
    return json(res, 405, { ok: false, error: 'method_not_allowed' });
  }

  parseBody(req).then(async (payload) => {
    try {
      const fileName = String(payload.fileName || '');
      const uploadKind = payload.kind === 'video' ? 'video' : 'photo';
      const dataUrl = String(payload.dataUrl || '');

      const dataUrlMatch = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!dataUrlMatch) {
        return json(res, 400, { ok: false, error: 'invalid_data_url' });
      }
      const mimeType = dataUrlMatch[1];
      const base64Data = dataUrlMatch[2];

      const expectedKind = mimeType.startsWith('video/') ? 'video' : mimeType.startsWith('image/') ? 'photo' : null;
      if (!expectedKind || expectedKind !== uploadKind) {
        return json(res, 400, { ok: false, error: 'invalid_media_kind' });
      }

      const mappedExt = MIME_TO_EXT[mimeType];
      if (!mappedExt) {
        return json(res, 400, { ok: false, error: 'unsupported_mime' });
      }

      const fileBuffer = Buffer.from(base64Data, 'base64');
      if (!fileBuffer.length) {
        return json(res, 400, { ok: false, error: 'empty_file' });
      }

      if (uploadKind === 'photo' && fileBuffer.length > 15 * 1024 * 1024) {
        return json(res, 400, { ok: false, error: 'photo_too_large' });
      }

      if (uploadKind === 'video' && fileBuffer.length > 75 * 1024 * 1024) {
        return json(res, 400, { ok: false, error: 'video_too_large' });
      }

      const parsedName = safeBaseName(fileName);
      const finalExt = parsedName.ext && parsedName.ext === mappedExt ? mappedExt : mappedExt;
      const finalName = `${parsedName.base}-${Date.now()}${finalExt}`;
      const relDir = uploadKind === 'video' ? 'uploads/videos' : 'uploads/photos';

      const blobToken = getBlobToken();
      if (blobToken && blobSdk) {
        const { put } = blobSdk;
        const uploaded = await put(`${relDir}/${finalName}`, fileBuffer, {
          access: 'public',
          contentType: mimeType,
          addRandomSuffix: false,
          allowOverwrite: true,
          token: blobToken,
        });
        const publicPath = uploaded.pathname || `${relDir}/${finalName}`;
        return json(res, 200, { ok: true, path: publicPath, url: uploaded.url || null });
      }

      const absDir = path.join(ROOT_DIR, relDir);
      fs.mkdirSync(absDir, { recursive: true });
      const absPath = path.join(absDir, finalName);
      fs.writeFileSync(absPath, fileBuffer);

      const publicPath = `${relDir}/${finalName}`.replace(/\\/g, '/');
      return json(res, 200, { ok: true, path: publicPath });
    } catch (_) {
      return json(res, 400, { ok: false, error: 'invalid_json' });
    }
  }).catch(() => json(res, 400, { ok: false, error: 'invalid_json' }));
}

module.exports = handler;
module.exports.default = handler;
