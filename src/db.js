'use strict';
// SQLite via Node's built-in node:sqlite (no npm packages, no native builds).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { entryHash, distanceM } = require('./ledger');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  pin_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'worker' CHECK (role IN ('worker','certifier','admin')),
  lang TEXT NOT NULL DEFAULT 'hi',
  is_demo INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS contractors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  site_name TEXT,
  lat REAL, lng REAL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  worker_id INTEGER NOT NULL REFERENCES users(id),
  kind TEXT NOT NULL DEFAULT 'work' CHECK (kind IN ('work','payment')),
  work_date TEXT NOT NULL,
  contractor_id INTEGER REFERENCES contractors(id),
  site_id INTEGER,
  start_time TEXT, end_time TEXT, hours REAL,
  half_day INTEGER NOT NULL DEFAULT 0,
  work_type TEXT,
  amount_promised INTEGER, amount_paid INTEGER, kharchi INTEGER,
  transcript TEXT, lang TEXT, source TEXT NOT NULL DEFAULT 'voice',
  lat REAL, lng REAL, geo_match INTEGER NOT NULL DEFAULT 0,
  corrects_id INTEGER REFERENCES entries(id),
  confirmed_by_contractor INTEGER NOT NULL DEFAULT 0,
  prev_hash TEXT, hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_entries_worker ON entries(worker_id, id);
CREATE INDEX IF NOT EXISTS idx_entries_site_date ON entries(contractor_id, work_date);
CREATE TABLE IF NOT EXISTS shares (
  token TEXT PRIMARY KEY,
  worker_id INTEGER NOT NULL REFERENCES users(id),
  audience TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  verified_by INTEGER REFERENCES users(id),
  verified_at TEXT,
  verifier_note TEXT
);
CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER, action TEXT NOT NULL, detail TEXT, created_at TEXT NOT NULL
);
`;

let db = null;

function open(dbPath) {
  // On Vercel only /tmp is writable (and it resets on cold starts: fine for the demo).
  const fallback = process.env.VERCEL ? '/tmp/hisaab.db' : path.join(__dirname, '..', 'data', 'hisaab.db');
  const p = dbPath || process.env.DB_PATH || fallback;
  if (p !== ':memory:') fs.mkdirSync(path.dirname(p), { recursive: true });
  db = new DatabaseSync(p);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  return db;
}
function get() { if (!db) open(); return db; }
const now = () => new Date().toISOString();

// ---------- users ----------
function createUser({ name, phone, pin_hash, role = 'worker', lang = 'hi', is_demo = 0 }) {
  const r = get().prepare('INSERT INTO users (name, phone, pin_hash, role, lang, is_demo, created_at) VALUES (?,?,?,?,?,?,?)')
    .run(name, phone, pin_hash, role, lang, is_demo, now());
  return getUser(Number(r.lastInsertRowid));
}
const getUser = (id) => get().prepare('SELECT * FROM users WHERE id = ?').get(id);
const getUserByPhone = (phone) => get().prepare('SELECT * FROM users WHERE phone = ?').get(phone);
const listUsers = () => get().prepare('SELECT id, name, phone, role, lang, is_demo, created_at FROM users ORDER BY id').all();
const setLang = (id, lang) => get().prepare('UPDATE users SET lang = ? WHERE id = ?').run(lang, id);

// ---------- contractors ----------
const listContractors = () => get().prepare('SELECT id, name, site_name AS site, lat, lng FROM contractors ORDER BY id').all();
const getContractor = (id) => get().prepare('SELECT id, name, site_name AS site, lat, lng FROM contractors WHERE id = ?').get(id);
function createContractor({ name, site_name = null, lat = null, lng = null }) {
  const r = get().prepare('INSERT INTO contractors (name, site_name, lat, lng, created_at) VALUES (?,?,?,?,?)').run(name, site_name, lat, lng, now());
  return getContractor(Number(r.lastInsertRowid));
}

// ---------- entries (append-only, fingerprint-chained per worker) ----------
function lastEntry(workerId) {
  return get().prepare('SELECT * FROM entries WHERE worker_id = ? ORDER BY id DESC LIMIT 1').get(workerId);
}

function insertEntry(workerId, data, createdAt) {
  const c = data.contractor_id ? getContractor(data.contractor_id) : null;
  let geo = 0;
  if (c && c.lat != null && data.lat != null && data.lng != null) geo = distanceM(c.lat, c.lng, data.lat, data.lng) <= 400 ? 1 : 0;
  const e = {
    worker_id: workerId, kind: data.kind || 'work', work_date: data.work_date,
    contractor_id: data.contractor_id || null, site_id: data.contractor_id || null,
    start_time: data.start_time || null, end_time: data.end_time || null,
    hours: data.hours == null ? null : Number(data.hours), half_day: data.half_day ? 1 : 0,
    work_type: data.work_type || null,
    amount_promised: data.amount_promised == null ? null : Math.round(data.amount_promised),
    amount_paid: data.amount_paid == null ? null : Math.round(data.amount_paid),
    kharchi: data.kharchi == null ? null : Math.round(data.kharchi),
    transcript: data.transcript || null, lang: data.lang || null, source: data.source || 'voice',
    lat: data.lat == null ? null : Number(data.lat), lng: data.lng == null ? null : Number(data.lng),
    geo_match: data.geo_match != null ? (data.geo_match ? 1 : 0) : geo,
    corrects_id: data.corrects_id || null,
    confirmed_by_contractor: data.confirmed_by_contractor ? 1 : 0,
    created_at: createdAt || now(),
  };
  const prev = lastEntry(workerId);
  e.prev_hash = prev ? prev.hash : null;
  e.hash = entryHash(e, e.prev_hash);
  const cols = Object.keys(e);
  const r = get().prepare(`INSERT INTO entries (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).run(...cols.map((k) => e[k]));
  return getEntry(Number(r.lastInsertRowid));
}

const ENTRY_SELECT = `SELECT e.*, c.name AS contractor_name, c.site_name AS site_name FROM entries e LEFT JOIN contractors c ON c.id = e.contractor_id`;
const getEntry = (id) => get().prepare(`${ENTRY_SELECT} WHERE e.id = ?`).get(id);
const listEntries = (workerId) => get().prepare(`${ENTRY_SELECT} WHERE e.worker_id = ? ORDER BY e.id`).all(workerId);

// Other workers' work entries for the same contractor/site on the same date.
function peersFor(entry) {
  if (!entry.contractor_id) return [];
  return get().prepare(`SELECT worker_id, hours, half_day FROM entries WHERE contractor_id = ? AND work_date = ? AND worker_id != ? AND kind = 'work'`)
    .all(entry.contractor_id, entry.work_date, entry.worker_id);
}

// ---------- shares ----------
function createShare(workerId, audience) {
  const token = crypto.randomBytes(18).toString('base64url');
  const exp = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
  get().prepare('INSERT INTO shares (token, worker_id, audience, created_at, expires_at) VALUES (?,?,?,?,?)').run(token, workerId, audience, now(), exp);
  return getShare(token);
}
const getShare = (token) => get().prepare('SELECT * FROM shares WHERE token = ?').get(token);
const listSharesFor = (workerId) => get().prepare('SELECT token, audience, created_at, expires_at, verified_at FROM shares WHERE worker_id = ? ORDER BY created_at DESC').all(workerId);
function verifyShare(token, userId, note) {
  get().prepare('UPDATE shares SET verified_by = ?, verified_at = ?, verifier_note = ? WHERE token = ?').run(userId, now(), note || null, token);
  return getShare(token);
}

function audit(userId, action, detail) {
  get().prepare('INSERT INTO audit_log (user_id, action, detail, created_at) VALUES (?,?,?,?)').run(userId || null, action, detail ? JSON.stringify(detail) : null, now());
}
const listAudit = (limit = 100) => get().prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT ?').all(limit);

const isEmpty = () => get().prepare('SELECT COUNT(*) AS n FROM users').get().n === 0;

module.exports = {
  open, get, createUser, getUser, getUserByPhone, listUsers, setLang,
  listContractors, getContractor, createContractor,
  insertEntry, getEntry, listEntries, lastEntry, peersFor,
  createShare, getShare, listSharesFor, verifyShare, audit, listAudit, isEmpty,
};
