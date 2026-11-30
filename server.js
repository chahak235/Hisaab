'use strict';
// Hisaab server: one Node process, no npm dependencies.
//   node server.js        -> http://localhost:3000
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

// Load .env / .env.local if present (optional; the app runs fine without them).
for (const f of ['.env', '.env.local']) {
  const p = path.join(__dirname, f);
  if (!fs.existsSync(p)) continue;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const db = require('./src/db');
const { seed } = require('./src/seed');
const api = require('./src/api');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.ico': 'image/x-icon' };
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'microphone=(self), geolocation=(self), camera=()',
  'Content-Security-Policy': "default-src 'self'; connect-src 'self'; img-src 'self' data:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'",
};

function serveStatic(req, res, pathname) {
  let file = pathname === '/' ? '/index.html' : pathname;
  if (/^\/c\/[A-Za-z0-9_-]+$/.test(pathname)) file = '/certify.html';
  const full = path.normalize(path.join(PUBLIC, file));
  if (!full.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  fs.readFile(full, (err, data) => {
    if (err) {
      // unknown paths fall back to the app shell
      return fs.readFile(path.join(PUBLIC, 'index.html'), (e2, html) => {
        res.writeHead(e2 ? 404 : 200, { 'Content-Type': TYPES['.html'], ...SECURITY_HEADERS }); res.end(html || 'Not found');
      });
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ...SECURITY_HEADERS });
    res.end(data);
  });
}

// One request handler, used by the normal server AND by the Vercel function (api/index.js).
async function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await api.handle(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
    return serveStatic(req, res, url.pathname);
  } catch (e) {
    const status = e.status || 500;
    if (status === 500) console.error('[server]', e);
    if (!res.headersSent) { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: status === 500 ? 'server_error' : e.message })); }
  }
}

function createServer() { return http.createServer(handler); }

// Open the database and add demo data once per process.
let initialized = false;
function init() {
  if (initialized) return;
  db.open();
  if (seed()) console.log('[seed] demo data created (Ramesh: 9000000001 / PIN 1234)');
  initialized = true;
}

if (require.main === module) {
  init();
  createServer().listen(PORT, () => {
    console.log(`Hisaab running on http://localhost:${PORT}`);
    console.log(process.env.GROQ_API_KEY ? 'Voice: Groq Whisper + AI extraction ON' : 'Voice: GROQ_API_KEY not set -> browser speech + built-in parser');
  });
}

// Vercel loads this file directly and needs the default export to be a function.
function vercelHandler(req, res) { init(); return handler(req, res); }
vercelHandler.createServer = createServer;
vercelHandler.handler = handler;
vercelHandler.init = init;
module.exports = vercelHandler;
