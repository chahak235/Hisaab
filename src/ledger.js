'use strict';
// Pure functions: fingerprint chain, dues, 90-day count, trust levels.
// No database here, so all of it is easy to unit test.
const crypto = require('node:crypto');

const HASH_FIELDS = ['worker_id', 'kind', 'work_date', 'contractor_id', 'site_id', 'start_time', 'end_time',
  'hours', 'half_day', 'amount_promised', 'amount_paid', 'kharchi', 'transcript', 'lat', 'lng', 'corrects_id', 'created_at'];

function canonical(entry) {
  const o = {};
  for (const f of HASH_FIELDS) o[f] = entry[f] === undefined ? null : entry[f];
  o.half_day = o.half_day ? 1 : 0;
  return JSON.stringify(o);
}

// Each entry's fingerprint covers its own data AND the previous fingerprint,
// so changing any old entry breaks every fingerprint after it.
function entryHash(entry, prevHash) {
  return crypto.createHash('sha256').update((prevHash || 'GENESIS') + '|' + canonical(entry)).digest('hex');
}

// entries must be one worker's entries in insertion order (by id).
function verifyChain(entries) {
  let prev = null;
  for (const e of entries) {
    if ((e.prev_hash || null) !== prev) return { ok: false, brokenAt: e.id, reason: 'link' };
    if (entryHash(e, prev) !== e.hash) return { ok: false, brokenAt: e.id, reason: 'content' };
    prev = e.hash;
  }
  return { ok: true, count: entries.length, head: prev };
}

// Corrections are new entries that point at the one they replace.
function effectiveEntries(entries) {
  const replaced = new Set(entries.filter((e) => e.corrects_id).map((e) => e.corrects_id));
  return entries.filter((e) => !replaced.has(e.id));
}

// due = promised - paid - kharchi, per contractor. Payment-only notes reduce dues.
function duesByContractor(entries) {
  const map = new Map();
  for (const e of effectiveEntries(entries)) {
    if (!e.contractor_id) continue;
    const row = map.get(e.contractor_id) || { contractor_id: e.contractor_id, contractor: e.contractor_name || null, days: 0, promised: 0, paid: 0, kharchi: 0, due: 0, last_date: null };
    if (e.kind === 'work') { row.days += 1; row.promised += e.amount_promised || 0; }
    row.paid += e.amount_paid || 0;
    row.kharchi += e.kharchi || 0;
    row.due = row.promised - row.paid - row.kharchi;
    if (!row.last_date || e.work_date > row.last_date) row.last_date = e.work_date;
    map.set(e.contractor_id, row);
  }
  return [...map.values()].sort((a, b) => (b.last_date || '').localeCompare(a.last_date || ''));
}

function totalDue(entries) {
  return duesByContractor(entries).reduce((s, r) => s + Math.max(0, r.due), 0);
}

// Distinct days of construction work in the 12 months up to `today`.
function workDays(entries, today, windowDays = 365) {
  const from = new Date(today + 'T00:00:00Z');
  from.setUTCDate(from.getUTCDate() - windowDays + 1);
  const fromStr = from.toISOString().slice(0, 10);
  const days = new Set();
  for (const e of effectiveEntries(entries)) {
    if (e.kind === 'work' && e.work_date >= fromStr && e.work_date <= today) days.add(e.work_date);
  }
  return [...days].sort();
}

function distanceM(lat1, lng1, lat2, lng2) {
  const R = 6371000; const r = (d) => (d * Math.PI) / 180;
  const a = Math.sin(r(lat2 - lat1) / 2) ** 2 + Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(r(lng2 - lng1) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Trust level for one work entry, given other workers' entries at the same site and date.
//  strong:   location matched AND 2+ other workers agree (or the contractor confirmed)
//  medium:   location matched OR 1 other worker agrees
//  self:     only the worker's word
//  conflict: 2+ other workers logged clearly different hours (e.g. half day vs full day)
function trustLevel(entry, peers) {
  if (entry.kind !== 'work') return { level: 'payment', agree: 0, disagree: 0 };
  let agree = 0; let disagree = 0;
  const seen = new Set();
  for (const p of peers) {
    if (p.worker_id === entry.worker_id || seen.has(p.worker_id)) continue;
    seen.add(p.worker_id);
    const mine = entry.hours || (entry.half_day ? 4 : 8);
    const theirs = p.hours || (p.half_day ? 4 : 8);
    if (Math.abs(mine - theirs) >= 3) disagree += 1; else agree += 1;
  }
  let level = 'self';
  if (disagree >= 2 && disagree > agree) level = 'conflict';
  else if (entry.confirmed_by_contractor || (entry.geo_match && agree >= 2)) level = 'strong';
  else if (entry.geo_match || agree >= 1) level = 'medium';
  return { level, agree, disagree };
}

function trustSummary(levels) {
  const s = { strong: 0, medium: 0, self: 0, conflict: 0 };
  for (const l of levels) if (s[l] !== undefined) s[l] += 1;
  return s;
}

module.exports = {
  entryHash, verifyChain, effectiveEntries, duesByContractor, totalDue, workDays,
  distanceM, trustLevel, trustSummary, canonical,
};

// "Today" in India (workers' day), not UTC: after midnight IST the date must change.
function todayIST(d = new Date()) { return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); }
module.exports.todayIST = todayIST;
