'use strict';
// Vercel entry point. Every request is sent here (see vercel.json) and handled
// by the same code as the normal server. The database lives in /tmp on Vercel,
// so demo data is re-created on each cold start.
const { handler, init } = require('../server');

module.exports = async (req, res) => {
  init();
  return handler(req, res);
};
