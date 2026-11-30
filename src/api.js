'use strict';
// All /api/* routes. Plain node:http, no framework.
const db = require('./db');
const auth = require('./auth');
const parser = require('./parser');
const ledger = require('./ledger');
const groq = require('./groq');
const { L, due } = require('./speech');

const today = () => ledger.todayIST();

function send(res, status, body, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
}
const fail = (res, status, error, extra = {}) => send(res, status, { error, ...extra });

async function readBody(req, limit = 6 * 1024 * 1024) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > limit) throw Object.assign(new Error('too large'), { status: 413 }); chunks.push(c); }
  return Buffer.concat(chunks);
}
async function readJson(req) {
  const b = await readBody(req, 256 * 1024);
  if (!b.length) return {};
  try { return JSON.parse(b.toString('utf8')); } catch { throw Object.assign(new Error('bad json'), { status: 400 }); }
}

function requireRole(req, res, roles) {
  const u = auth.userFromRequest(req);
  if (!u) { fail(res, 401, 'login_required'); return null; }
  if (roles && !roles.includes(u.role)) { fail(res, 403, 'forbidden'); return null; }
  return u;
}
const publicUser = (u) => ({ id: u.id, name: u.name, role: u.role, lang: u.lang, is_demo: !!u.is_demo });
function login(res, user, status = 200) {
  const token = auth.signJwt({ sub: user.id, role: user.role, name: user.name });
  send(res, status, { user: publicUser(user) }, { 'Set-Cookie': auth.sessionCookie(token, process.env.NODE_ENV === 'production' && process.env.COOKIE_SECURE === '1') });
}

// ---------- record building (shared by summary + certifier view) ----------
function buildRecord(workerId) {
  const entries = db.listEntries(workerId);
  const eff = ledger.effectiveEntries(entries);
  const chain = ledger.verifyChain(entries);
  const t = today();
  const days = ledger.workDays(entries, t);
  const daySet = new Set(days);
  const rows = eff.filter((e) => e.kind === 'work' && daySet.has(e.work_date)).map((e) => {
    const tl = ledger.trustLevel(e, db.peersFor(e));
    return {
      id: e.id, date: e.work_date, contractor: e.contractor_name, site: e.site_name, start: e.start_time, end: e.end_time,
      hours: e.hours, half_day: !!e.half_day, promised: e.amount_promised, paid: e.amount_paid, kharchi: e.kharchi,
      geo: !!e.geo_match, trust: tl.level, agree: tl.agree, disagree: tl.disagree, transcript: e.transcript, hash: e.hash.slice(0, 12),
    };
  });
  // one trust level per day (best entry that day)
  const rank = { strong: 3, medium: 2, self: 1, conflict: 0 };
  const perDay = new Map();
  for (const r of rows) { const p = perDay.get(r.date); if (!p || rank[r.trust] > rank[p]) perDay.set(r.date, r.trust); }
  const byContractor = new Map();
  for (const r of rows) {
    const b = byContractor.get(r.contractor) || { contractor: r.contractor, site: r.site, days: 0, first: r.date, last: r.date, strong: 0, medium: 0, self: 0, conflict: 0 };
    b.days += 1; b[r.trust] += 1; if (r.date < b.first) b.first = r.date; if (r.date > b.last) b.last = r.date;
    byContractor.set(r.contractor, b);
  }
  return {
    entries, eff, chain, days, rows, trust: ledger.trustSummary([...perDay.values()]),
    byContractor: [...byContractor.values()], dues: ledger.duesByContractor(entries),
  };
}

// ---------- voice understanding ----------
async function understandNew(text, lang, contractors) {
  const intent = parser.detectIntent(text);
  if (intent.intent !== 'log') return { intent };
  let r = null; let engine = 'rules';
  if (groq.enabled()) {
    try {
      const g = await groq.extract(text, today(), contractors);
      const k = parser.matchContractor(g.entry.contractor, contractors);
      if (k) { g.entry.contractor = k.name; g.entry.contractor_id = k.id; g.entry.site = g.entry.site || k.site; }
      r = { entry: g.entry, problems: g.problems }; engine = 'ai';
    } catch (e) { console.warn('[groq] extract failed, using rules:', e.message); }
  }
  const rules = parser.parseLog(text, { today: today(), contractors });
  if (!r) r = rules;
  else {
    // AI first, rules fill any gap (e.g. AI missed "Gupta seth"). Plain code still validates.
    for (const k of Object.keys(rules.entry)) if (r.entry[k] == null && rules.entry[k] != null) r.entry[k] = rules.entry[k];
    if (r.entry.amount_promised != null || r.entry.start_time || r.entry.half_day) r.entry.kind = 'work';
    r.problems = parser.validate(r.entry);
    engine = 'ai+rules';
  }
  return { intent, entry: r.entry, problems: r.problems || [], engine };
}

function missingOf(e) {
  const m = [];
  if (!e.contractor) m.push('contractor');
  if (e.kind === 'work') { if (e.amount_promised == null) m.push('amount_promised'); if (e.amount_paid == null) m.push('amount_paid'); }
  return m;
}

function nextStep(entry, lang, extra = {}) {
  const S = L(lang);
  const problems = parser.validate(entry);
  if (problems.length) return { action: 'ask', ask_field: 'amount_paid', speak: S.problem, draft: entry, problems, ...extra };
  const missing = missingOf(entry);
  if (missing.length) return { action: 'ask', ask_field: missing[0], speak: S.ask[missing[0]], draft: entry, missing, ...extra };
  return { action: 'confirm', speak: entry.kind === 'payment' ? S.payment(entry) : S.confirm(entry), draft: entry, due: due(entry), ...extra };
}

function answerQuestion(intent, userId, lang) {
  const S = L(lang);
  const rec = buildRecord(userId);
  if (intent.intent === 'ask_days') {
    const n = rec.days.length;
    return { action: 'answer', speak: S.days(n, Math.max(0, 90 - n)), data: { days: n, left: Math.max(0, 90 - n) } };
  }
  if (intent.intent === 'share') return { action: 'share', speak: S.share };
  // ask_dues
  if (intent.who) {
    const row = rec.dues.find((d) => parser.matchContractor(intent.who, [{ id: d.contractor_id, name: d.contractor || '' }]));
    if (!row) return { action: 'answer', speak: S.unknown };
    return { action: 'answer', speak: row.due > 0 ? S.dueFrom(row.contractor, row.due, row.days) : S.noDue(row.contractor), data: row };
  }
  const total = rec.dues.reduce((s, d) => s + Math.max(0, d.due), 0);
  return { action: 'answer', speak: S.totalDue(total), data: { total } };
}

// ---------- routes ----------
async function handle(req, res, url) {
  const p = url.pathname; const m = req.method;

  if (p === '/api/health') return send(res, 200, { ok: true });
  if (p === '/api/config' && m === 'GET') return send(res, 200, { groq: groq.enabled(), languages: ['hi', 'mr', 'en'], version: '0.1.0' });

  // ----- auth -----
  if (p === '/api/auth/signup' && m === 'POST') {
    const b = await readJson(req);
    const phone = String(b.phone || '').replace(/\D/g, '');
    const pin = String(b.pin || '');
    const name = String(b.name || '').trim().slice(0, 60);
    if (!/^\d{10}$/.test(phone)) return fail(res, 400, 'phone_10_digits');
    if (!/^\d{4}$/.test(pin)) return fail(res, 400, 'pin_4_digits');
    if (!name) return fail(res, 400, 'name_required');
    if (db.getUserByPhone(phone)) return fail(res, 409, 'phone_taken');
    const lang = ['hi', 'mr', 'en'].includes(b.lang) ? b.lang : 'hi';
    const u = db.createUser({ name, phone, pin_hash: auth.hashPin(pin), role: 'worker', lang });
    db.audit(u.id, 'signup');
    return login(res, u, 201);
  }
  if (p === '/api/auth/login' && m === 'POST') {
    const b = await readJson(req);
    const phone = String(b.phone || '').replace(/\D/g, '');
    if (auth.tooManyAttempts(phone)) return fail(res, 429, 'locked_try_later');
    const u = db.getUserByPhone(phone);
    if (!u || !auth.checkPin(b.pin, u.pin_hash)) { auth.recordFailure(phone); db.audit(u ? u.id : null, 'login_failed'); return fail(res, 401, 'wrong_phone_or_pin'); }
    auth.clearFailures(phone); db.audit(u.id, 'login');
    return login(res, u);
  }
  if (p === '/api/auth/demo' && m === 'POST') {
    const b = await readJson(req);
    const phone = b.as === 'certifier' ? '9000000009' : b.as === 'admin' ? '9000000000' : '9000000001';
    const u = db.getUserByPhone(phone);
    if (!u) return fail(res, 404, 'demo_user_missing');
    db.audit(u.id, 'demo_login');
    return login(res, u);
  }
  if (p === '/api/auth/logout' && m === 'POST') return send(res, 200, { ok: true }, { 'Set-Cookie': auth.clearCookie });
  if (p === '/api/auth/me' && m === 'GET') {
    const t = auth.userFromRequest(req);
    const u = t && db.getUser(t.sub);
    return u ? send(res, 200, { user: publicUser(u) }) : fail(res, 401, 'login_required');
  }
  if (p === '/api/me/lang' && m === 'POST') {
    const u = requireRole(req, res); if (!u) return;
    const b = await readJson(req);
    if (!['hi', 'mr', 'en'].includes(b.lang)) return fail(res, 400, 'bad_lang');
    db.setLang(u.sub, b.lang); return send(res, 200, { ok: true });
  }

  // ----- worker: summary + entries -----
  if (p === '/api/summary' && m === 'GET') {
    const u = requireRole(req, res, ['worker', 'admin']); if (!u) return;
    const me = db.getUser(u.sub);
    const rec = buildRecord(u.sub);
    const total = rec.dues.reduce((s, d) => s + Math.max(0, d.due), 0);
    return send(res, 200, {
      user: publicUser(me), total_due: total, days: rec.days.length, days_needed: 90, trust: rec.trust,
      dues: rec.dues, chain: rec.chain, by_contractor: rec.byContractor,
      speak: { total: L(me.lang).totalDue(total), days: L(me.lang).days(rec.days.length, Math.max(0, 90 - rec.days.length)) },
    });
  }
  if (p === '/api/entries' && m === 'GET') {
    const u = requireRole(req, res, ['worker', 'admin']); if (!u) return;
    const rec = buildRecord(u.sub);
    const cid = url.searchParams.get('contractor');
    const trustById = new Map(rec.rows.map((r) => [r.id, r]));
    const list = rec.eff.filter((e) => !cid || String(e.contractor_id) === cid).map((e) => ({
      id: e.id, kind: e.kind, date: e.work_date, contractor: e.contractor_name, contractor_id: e.contractor_id, site: e.site_name,
      start: e.start_time, end: e.end_time, hours: e.hours, half_day: !!e.half_day,
      promised: e.amount_promised, paid: e.amount_paid, kharchi: e.kharchi, transcript: e.transcript,
      corrects_id: e.corrects_id, hash: e.hash.slice(0, 12), trust: trustById.get(e.id) ? trustById.get(e.id).trust : (e.kind === 'payment' ? 'payment' : 'old'),
      agree: trustById.get(e.id) ? trustById.get(e.id).agree : 0,
    })).reverse();
    return send(res, 200, { entries: list, chain: rec.chain });
  }
  if (p === '/api/entries' && m === 'POST') {
    const u = requireRole(req, res, ['worker']); if (!u) return;
    const b = await readJson(req);
    const d = b.draft || {};
    if (!d.work_date || !/^\d{4}-\d{2}-\d{2}$/.test(d.work_date) || d.work_date > today()) return fail(res, 400, 'bad_date');
    const missing = missingOf(d);
    if (missing.length) return fail(res, 400, 'missing_fields', { missing });
    let cid = d.contractor_id;
    if (cid && !db.getContractor(cid)) cid = null;
    if (!cid) {
      const k = parser.matchContractor(d.contractor, db.listContractors());
      cid = k ? k.id : db.createContractor({ name: String(d.contractor).slice(0, 60), site_name: d.site || null }).id;
    }
    if (b.corrects_id) {
      const old = db.getEntry(b.corrects_id);
      if (!old || old.worker_id !== u.sub) return fail(res, 400, 'bad_correction_target');
    }
    const e = db.insertEntry(u.sub, {
      ...d, contractor_id: cid, transcript: String(b.transcript || '').slice(0, 1000), lang: b.lang,
      source: b.source === 'tap' ? 'tap' : 'voice', lat: b.lat, lng: b.lng, corrects_id: b.corrects_id || null,
    });
    db.audit(u.sub, 'entry_saved', { id: e.id });
    const me = db.getUser(u.sub);
    return send(res, 201, { entry: { id: e.id, hash: e.hash.slice(0, 12), geo_match: !!e.geo_match }, speak: L(me.lang).saved });
  }
  if (p === '/api/chain' && m === 'GET') {
    const u = requireRole(req, res); if (!u) return;
    return send(res, 200, ledger.verifyChain(db.listEntries(u.sub)));
  }

  // ----- voice -----
  if (p === '/api/voice/transcribe' && m === 'POST') {
    const u = requireRole(req, res); if (!u) return;
    if (!groq.enabled()) return fail(res, 503, 'key_not_set', { message: 'GROQ_API_KEY not set: use browser speech recognition instead.' });
    const audio = await readBody(req);
    if (audio.length < 2000) return send(res, 200, { text: '', too_short: true });
    try {
      const text = await groq.transcribe(audio, req.headers['content-type'] || 'audio/webm', url.searchParams.get('lang'));
      return send(res, 200, { text });
    } catch (e) { console.warn('[groq] transcribe failed:', e.message); return fail(res, 502, 'stt_failed'); }
  }
  if (p === '/api/voice/understand' && m === 'POST') {
    const u = requireRole(req, res, ['worker']); if (!u) return;
    const b = await readJson(req);
    const me = db.getUser(u.sub);
    const lang = ['hi', 'mr', 'en'].includes(b.lang) ? b.lang : me.lang;
    const S = L(lang);
    const text = String(b.text || '').trim().slice(0, 1000);
    if (!text) return send(res, 200, { action: 'retry', speak: S.notClear });
    const contractors = db.listContractors();

    if (b.stage === 'answer' && b.draft && b.ask_field) {
      const r = parser.parseAnswer(text, b.ask_field, b.draft, { contractors });
      if (!r.ok) return send(res, 200, { action: 'ask', ask_field: b.ask_field, speak: S.ask[b.ask_field] || S.notClear, draft: b.draft });
      return send(res, 200, nextStep(r.entry, lang));
    }
    if (b.stage === 'confirm' && b.draft) {
      const c = parser.parseCorrection(text, b.draft, { contractors, askedField: 'amount_paid' });
      if (c.changed.length) return send(res, 200, nextStep(c.entry, lang, { changed: c.changed }));
      if (parser.isNo(text)) return send(res, 200, { action: 'retry', speak: S.cancelled });
      if (parser.isYes(text)) return send(res, 200, { action: 'save', draft: b.draft });
      return send(res, 200, nextStep(b.draft, lang));
    }
    const r = await understandNew(text, lang, contractors);
    if (r.intent.intent !== 'log') return send(res, 200, answerQuestion(r.intent, u.sub, lang));
    const meaningful = r.entry.contractor || r.entry.amount_promised != null || r.entry.amount_paid != null || r.entry.start_time;
    if (!meaningful) return send(res, 200, { action: 'retry', speak: S.notClear, engine: r.engine });
    return send(res, 200, nextStep(r.entry, lang, { engine: r.engine }));
  }

  // ----- sharing + certifier -----
  if (p === '/api/shares' && m === 'POST') {
    const u = requireRole(req, res, ['worker']); if (!u) return;
    const b = await readJson(req);
    const audience = ['contractor', 'gram_sevak', 'union_ngo', 'labour_office'].includes(b.audience) ? b.audience : 'gram_sevak';
    const s = db.createShare(u.sub, audience);
    const rec = buildRecord(u.sub);
    const me = db.getUser(u.sub);
    const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
    const origin = (process.env.PUBLIC_URL || `${proto === 'https' ? 'https' : 'http'}://${req.headers.host}`).replace(/\/$/, '');
    const link = `${origin}/c/${s.token}`;
    const text = `Hisaab work record: ${me.name}, ${rec.days.length} days of construction work in the last 12 months ` +
      `(${rec.trust.strong} strong, ${rec.trust.medium} medium, ${rec.trust.self} self-reported, ${rec.trust.conflict} conflicting). ` +
      `Open the record: ${link}`;
    db.audit(u.sub, 'share_created', { audience });
    return send(res, 201, { token: s.token, link, whatsapp: 'https://wa.me/?text=' + encodeURIComponent(text), expires_at: s.expires_at });
  }
  const cm = p.match(/^\/api\/certify\/([A-Za-z0-9_-]{10,64})(\/verify)?$/);
  if (cm) {
    const s = db.getShare(cm[1]);
    if (!s || s.expires_at < new Date().toISOString()) return fail(res, 404, 'record_not_found_or_expired');
    if (cm[2] && m === 'POST') {
      const u = requireRole(req, res, ['certifier', 'admin']); if (!u) return;
      const b = await readJson(req);
      const v = db.verifyShare(cm[1], u.sub, String(b.note || '').slice(0, 300));
      db.audit(u.sub, 'record_verified', { worker: s.worker_id });
      return send(res, 200, { verified_at: v.verified_at });
    }
    if (m !== 'GET') return fail(res, 405, 'method_not_allowed');
    const rec = buildRecord(s.worker_id);
    const w = db.getUser(s.worker_id);
    const viewer = auth.userFromRequest(req);
    const verifier = s.verified_by ? db.getUser(s.verified_by) : null;
    return send(res, 200, {
      worker: { name: w.name }, audience: s.audience, created_at: s.created_at, expires_at: s.expires_at,
      days: rec.days.length, from: rec.days[0] || null, to: rec.days[rec.days.length - 1] || null,
      trust: rec.trust, by_contractor: rec.byContractor, chain: { ok: rec.chain.ok, count: rec.chain.count || 0 },
      entries: rec.rows.map(({ transcript, ...r }) => r).reverse(),
      verified: s.verified_at ? { at: s.verified_at, by: verifier ? verifier.name : null, note: s.verifier_note } : null,
      can_verify: !!(viewer && ['certifier', 'admin'].includes(viewer.role)),
    });
  }

  // ----- admin -----
  if (p === '/api/admin/users' && m === 'GET') { const u = requireRole(req, res, ['admin']); if (!u) return; return send(res, 200, { users: db.listUsers() }); }
  if (p === '/api/admin/audit' && m === 'GET') { const u = requireRole(req, res, ['admin']); if (!u) return; return send(res, 200, { audit: db.listAudit(200) }); }

  return fail(res, 404, 'not_found');
}

module.exports = { handle, buildRecord, missingOf };
