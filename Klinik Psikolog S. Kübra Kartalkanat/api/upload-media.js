const fs = require('fs');
const path = require('path');
const { put } = require('@vercel/blob');

const ADMIN_USER = 'kubra10';
const ADMIN_PASS = 'Znil.2024';
const ROOT_DIR = path.join(__dirname, '..');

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
    'Access-Control-Allow-Methods': 'POST,OPTIONS',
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

function getBlobToken() {
  if (!process || !process.env) return null;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    return process.env.BLOB_READ_WRITE_TOKEN;
  }

  const prefixedTokenName = Object.keys(process.env).find((name) =>
    /_READ_WRITE_TOKEN$/.test(name) && process.env[name]
  );

  return prefixedTokenName ? process.env[prefixedTokenName] : null;
}

module.exports = (req, res) => {
  if (req.method === 'OPTIONS') {
    return json(res, 204, {});
  }

  if (req.method !== 'POST') {
    return json(res, 405, { ok: false, error: 'method_not_allowed' });
  }

  if (!isAuthorized(req)) {
    return json(res, 401, { ok: false, error: 'unauthorized' });
  }

  let body = '';
  req.on('data', (chunk) => {
    body += chunk;
    if (body.length > 80 * 1024 * 1024) {
      req.destroy();
    }
  });

  req.on('end', () => {
    try {
      const payload = JSON.parse(body || '{}');
      const fileName = String(payload.fileName || '');
      const kind = payload.kind === 'video' ? 'video' : 'photo';
      const dataUrl = String(payload.dataUrl || '');

      const dataUrlMatch = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!dataUrlMatch) {
        return json(res, 400, { ok: false, error: 'invalid_data_url' });
      }
      const mimeType = dataUrlMatch[1];
      const base64Data = dataUrlMatch[2];

      const expectedKind = mimeType.startsWith('video/') ? 'video' : mimeType.startsWith('image/') ? 'photo' : null;
      if (!expectedKind || expectedKind !== kind) {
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

      if (kind === 'photo' && fileBuffer.length > 15 * 1024 * 1024) {
        return json(res, 400, { ok: false, error: 'photo_too_large' });
      }

      if (kind === 'video' && fileBuffer.length > 75 * 1024 * 1024) {
        return json(res, 400, { ok: false, error: 'video_too_large' });
      }

      const parsedName = safeBaseName(fileName);
      const finalExt = parsedName.ext && parsedName.ext === mappedExt ? mappedExt : mappedExt;
      const finalName = `${parsedName.base}-${Date.now()}${finalExt}`;
      const blobToken = getBlobToken();

      if (blobToken) {
        const blobPath = kind === 'video'
          ? `videos/${finalName}`
          : `photos/${finalName}`;

        put(blobPath, fileBuffer, {
          access: 'public',
          contentType: mimeType,
          token: blobToken,
          addRandomSuffix: false,
        })
          .then((blob) => json(res, 200, { ok: true, path: blob.url }))
          .catch(() => json(res, 500, { ok: false, error: 'blob_upload_failed' }));
        return;
      }

      const relDir = kind === 'video' ? 'uploads/videos' : 'uploads/photos';
      const absDir = path.join(ROOT_DIR, relDir);
      fs.mkdirSync(absDir, { recursive: true });
      const absPath = path.join(absDir, finalName);
      fs.writeFileSync(absPath, fileBuffer);

      const publicPath = `${relDir}/${finalName}`.replace(/\\/g, '/');
      return json(res, 200, { ok: true, path: publicPath });
    } catch (_) {
      return json(res, 400, { ok: false, error: 'invalid_json' });
    }
  });
};
