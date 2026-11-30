'use strict';
// End-to-end through the real HTTP server with an in-memory database and NO keys.
process.env.DB_PATH = ':memory:';
process.env.NODE_ENV = 'test';
process.env.GROQ_API_KEY = '';
const test = require('node:test');
const assert = require('node:assert');
const db = require('../src/db');
const { seed } = require('../src/seed');
const { createServer } = require('../server');

let base; let server; let cookie = '';
async function call(path, opts = {}) {
  const res = await fetch(base + path, { ...opts, headers: { 'Content-Type': 'application/json', cookie, ...(opts.headers || {}) } });
  const sc = res.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  return { status: res.status, body: await res.json().catch(() => ({})) };
}
const post = (path, obj) => call(path, { method: 'POST', body: JSON.stringify(obj || {}) });

test.before(async () => {
  db.open(':memory:'); seed();
  server = createServer(); await new Promise((r) => server.listen(0, r));
  base = 'http://127.0.0.1:' + server.address().port;
});
test.after(() => server.close());

test('starts without keys and serves the app', async () => {
  assert.strictEqual((await call('/api/health')).status, 200);
  assert.strictEqual((await call('/api/config')).body.groq, false);
  const page = await fetch(base + '/');
  assert.match(await page.text(), /Hisaab/);
});

test('protected routes need login; transcribe says key not set', async () => {
  assert.strictEqual((await call('/api/summary')).status, 401);
  await post('/api/auth/demo', {});
  const t = await call('/api/voice/transcribe', { method: 'POST', body: 'x' });
  assert.strictEqual(t.status, 503); assert.strictEqual(t.body.error, 'key_not_set');
});

test('demo summary: 62 days, Sharma ji owes 1800, record intact', async () => {
  const s = await call('/api/summary');
  assert.strictEqual(s.body.days, 62);
  assert.strictEqual(s.body.dues.find((d) => d.contractor === 'Sharma ji').due, 1800);
  assert.strictEqual(s.body.total_due, 2200);
  assert.ok(s.body.chain.ok);
  assert.strictEqual(s.body.trust.conflict, 1);
});

test('full voice flow: speak, ask missing, answer, correct, yes, saved', async () => {
  let r = await post('/api/voice/understand', { text: 'aaj Sharma ji ki site pe 9 se 6, 700 bola tha', lang: 'hi' });
  assert.strictEqual(r.body.action, 'ask'); assert.strictEqual(r.body.ask_field, 'amount_paid');
  r = await post('/api/voice/understand', { text: 'paanch sau', stage: 'answer', draft: r.body.draft, ask_field: 'amount_paid' });
  assert.strictEqual(r.body.action, 'confirm'); assert.strictEqual(r.body.draft.amount_paid, 500);
  r = await post('/api/voice/understand', { text: 'nahi, 600 mile the', stage: 'confirm', draft: r.body.draft });
  assert.deepStrictEqual(r.body.changed, ['amount_paid']);
  r = await post('/api/voice/understand', { text: 'haan', stage: 'confirm', draft: r.body.draft });
  assert.strictEqual(r.body.action, 'save');
  const saved = await post('/api/entries', { draft: r.body.draft, transcript: 'test', lat: 21.0905, lng: 79.0712 });
  assert.strictEqual(saved.status, 201); assert.strictEqual(saved.body.entry.geo_match, true);
  const s = await call('/api/summary');
  assert.strictEqual(s.body.dues.find((d) => d.contractor === 'Sharma ji').due, 1900);
  assert.ok(s.body.chain.ok);
});

test('voice questions are answered aloud', async () => {
  const r = await post('/api/voice/understand', { text: 'board card ke liye kitne din bache', lang: 'hi' });
  assert.strictEqual(r.body.action, 'answer'); assert.match(r.body.speak, /90/);
});

test('share link opens the certifier record; only certifiers can verify', async () => {
  const sh = await post('/api/shares', { audience: 'gram_sevak' });
  assert.strictEqual(sh.status, 201); assert.match(sh.body.whatsapp, /^https:\/\/wa\.me\//);
  const rec = await call('/api/certify/' + sh.body.token);
  assert.ok(rec.body.days >= 62); assert.strictEqual(rec.body.chain.ok, true);
  assert.strictEqual(rec.body.entries[0].transcript, undefined, 'certifier does not get raw transcripts');
  assert.strictEqual((await post('/api/certify/' + sh.body.token + '/verify', {})).status, 403);
  await post('/api/auth/demo', { as: 'certifier' });
  assert.strictEqual((await post('/api/certify/' + sh.body.token + '/verify', { note: 'checked' })).status, 200);
  assert.strictEqual((await call('/api/certify/doesnotexist123')).status, 404);
});

test('signup, wrong-PIN lockout, admin routes only for admins', async () => {
  cookie = '';
  assert.strictEqual((await post('/api/auth/signup', { name: 'Test', phone: '9876543210', pin: '4321' })).status, 201);
  assert.strictEqual((await call('/api/admin/users')).status, 403);
  cookie = '';
  for (let i = 0; i < 5; i++) assert.strictEqual((await post('/api/auth/login', { phone: '9876543210', pin: '0000' })).status, 401);
  assert.strictEqual((await post('/api/auth/login', { phone: '9876543210', pin: '4321' })).status, 429);
});
