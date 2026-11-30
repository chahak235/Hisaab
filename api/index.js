'use strict';
// Vercel entry point. Every request is sent here (see vercel.json) and handled
// by the same code as the normal server. The database lives in /tmp on Vercel,
// so demo data is re-created on each cold start.
let app = null;
let startupError = null;
try {
  app = require('../server');
} catch (e) {
  startupError = e;
  console.error('[vercel] failed to load app:', e);
}

module.exports = async (req, res) => {
  try {
    if (startupError) throw startupError;
    app.init();
    return await app.handler(req, res);
  } catch (e) {
    console.error('[vercel] request failed:', e);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'startup_failed', message: String(e && e.message), node: process.version }));
    }
  }
};
