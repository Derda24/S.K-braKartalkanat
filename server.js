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
const products = require('./api/products');

const HANDLERS = {
  '/api/booking': booking,
  '/api/chat': chat,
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
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.svg': 'image/svg+xml',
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
  console.log('  /api/booking, /api/chat, /api/products');
});
