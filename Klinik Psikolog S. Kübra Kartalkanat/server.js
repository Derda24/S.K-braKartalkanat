/**
 * Local API server. Run: node server.js
 * Serves static site from . and /api/* from api/ handlers. Load env from .env (use dotenv).
 */
const http = require('http');
const fs = require('fs');
const path = require('path');

try {
  require('dotenv').config();
} catch (_) {
  // dotenv optional
}

const booking = require('./api/booking');
const chat = require('./api/chat');
const content = require('./api/content');
const products = require('./api/products');
const uploadMedia = require('./api/upload-media');

const HANDLERS = {
  '/api/booking': booking,
  '/api/chat': chat,
  '/api/content': content,
  '/api/upload-media': uploadMedia,
  '/api/products': products,
};

const MIMES = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
};

const server = http.createServer((req, res) => {
  const url = req.url.split('?')[0];
  const handler = HANDLERS[url];

  if (handler) {
    return handler(req, res);
  }

  const file = path.join(__dirname, url === '/' ? 'index.html' : url);
  fs.readFile(file, (err, data) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404);
        res.end('Not found');
      } else {
        res.writeHead(500);
        res.end('Server error');
      }
      return;
    }
    const ext = path.extname(file);
    res.writeHead(200, { 'Content-Type': MIMES[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

const port = process.env.PORT || 3000;
server.listen(port, () => {
  console.log(`Server at http://localhost:${port}`);
  console.log('  /api/booking, /api/chat, /api/content, /api/upload-media, /api/products');
});
