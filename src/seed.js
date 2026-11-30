'use strict';
// Demo data so the app works the moment it starts. Every name here is fictional.
// Ramesh (the demo worker) ends with: 62 work days, Sharma ji owes ₹1,800, Gupta ji owes ₹400,
// one "conflict" day where co-workers logged a half day, and a mix of trust levels.
const db = require('./db');
const { hashPin } = require('./auth');

const DEMO_PIN = '1234';
const SITES = {
  sharma: { name: 'Sharma ji', site_name: 'Manish Nagar', lat: 21.0905, lng: 79.0712 },
  patil: { name: 'Patil Constructions', site_name: 'Wardha Road', lat: 21.1020, lng: 79.0705 },
  gupta: { name: 'Gupta ji', site_name: 'Dharampeth', lat: 21.1440, lng: 79.0640 },
  deshmukh: { name: 'Deshmukh Builders', site_name: 'Hingna', lat: 21.1060, lng: 78.9800 },
};

function ymd(d) { return d.toISOString().slice(0, 10); }
function daysAgo(today, n) { const d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - n); return ymd(d); }

// n working days (no Sundays), oldest first, starting `startAgo` days back and moving forward.
function workingDates(today, startAgo, n) {
  const out = []; let ago = startAgo;
  while (out.length < n && ago >= 1) {
    const d = daysAgo(today, ago);
    if (new Date(d + 'T00:00:00Z').getUTCDay() !== 0) out.push(d);
    ago -= 1;
  }
  return out;
}

function seed(today = require('./ledger').todayIST()) {
  if (!db.isEmpty()) return false;
  const pin = hashPin(DEMO_PIN);
  const ramesh = db.createUser({ name: 'Ramesh', phone: '9000000001', pin_hash: pin, role: 'worker', lang: 'hi', is_demo: 1 });
  const peers = ['Suresh', 'Imran', 'Lakshmi', 'Ganesh'].map((name, i) =>
    db.createUser({ name, phone: '900000000' + (i + 2), pin_hash: pin, role: 'worker', lang: 'hi', is_demo: 1 }));
  const [suresh, imran, lakshmi, ganesh] = peers;
  db.createUser({ name: 'Gram Sevak (demo)', phone: '9000000009', pin_hash: pin, role: 'certifier', lang: 'hi', is_demo: 1 });
  db.createUser({ name: 'Admin (demo)', phone: '9000000000', pin_hash: pin, role: 'admin', lang: 'en', is_demo: 1 });

  const C = {};
  for (const [k, v] of Object.entries(SITES)) C[k] = db.createContractor(v);

  // Build all entries first, then insert in date order so each worker's chain is chronological.
  const rows = [];
  const at = (c, jitter) => ({ lat: c.lat + jitter * 0.0004, lng: c.lng - jitter * 0.0003 });
  const add = (worker, c, date, x) => rows.push({ worker, date, data: { contractor_id: c.id, work_date: date, kind: 'work', start_time: '09:00', end_time: '18:00', hours: 9, work_type: 'beldari', ...x } });

  // Deshmukh Builders, Hingna: 20 days, ~5 months ago, paid in full
  workingDates(today, 150, 20).forEach((d, i) => {
    const geo = i % 7 !== 3 ? at(C.deshmukh, (i % 3) - 1) : {};
    add(ramesh, C.deshmukh, d, { amount_promised: 650, amount_paid: 650, ...geo, transcript: `Deshmukh builders Hingna 9 se 6, 650 bola, 650 mile` });
    if (i % 3 === 0) add(ganesh, C.deshmukh, d, { amount_promised: 650, amount_paid: 650, ...at(C.deshmukh, 1) });
  });
  // Patil Constructions, Wardha Road: 22 days, ~3 months ago, some days part paid as kharchi
  workingDates(today, 100, 22).forEach((d, i) => {
    const kh = i % 5 === 4;
    add(ramesh, C.patil, d, { amount_promised: 700, amount_paid: kh ? 400 : 700, kharchi: kh ? 300 : null, ...at(C.patil, (i % 3) - 1), transcript: kh ? 'Patil constructions 9 te 6, 700 tharle, 400 milale, kharchi 300' : 'Patil constructions 9 te 6, 700 tharle, 700 milale' });
    if (i % 2 === 0) { add(lakshmi, C.patil, d, { amount_promised: 600, amount_paid: 600 }); add(ganesh, C.patil, d, { amount_promised: 700, amount_paid: 700 }); }
  });
  // Gupta ji, Dharampeth house job: 6 days, no location, no co-workers. ₹400 due
  workingDates(today, 50, 6).forEach((d, i) => {
    add(ramesh, C.gupta, d, { amount_promised: 800, amount_paid: i < 2 ? 600 : 800, work_type: 'painting', transcript: `Gupta ji ke yahan painting, 800 bola, ${i < 2 ? 600 : 800} mile` });
  });
  // Sharma ji, Manish Nagar: last 14 working days. 9 days paid 500 of 700 -> ₹1,800 due
  const sharmaDays = workingDates(today, 17, 14);
  const conflictDay = sharmaDays[sharmaDays.length - 4];
  sharmaDays.forEach((d, i) => {
    const short = i < 9;
    add(ramesh, C.sharma, d, { amount_promised: 700, amount_paid: short ? 500 : 700, ...at(C.sharma, (i % 3) - 1), transcript: `Aaj Sharma ji ki site pe kaam kiya, 9 se 6, 700 bola tha, ${short ? 500 : 700} mile` });
    if (d === conflictDay) {
      for (const p of [suresh, imran, lakshmi]) add(p, C.sharma, d, { start_time: '09:00', end_time: '13:00', hours: 4, half_day: 1, amount_promised: 350, amount_paid: 350 });
    } else {
      add(suresh, C.sharma, d, { amount_promised: 700, amount_paid: 700, ...at(C.sharma, 0) });
      add(imran, C.sharma, d, { amount_promised: 700, amount_paid: 600 });
    }
  });

  rows.sort((a, b) => a.date.localeCompare(b.date) || a.worker.id - b.worker.id);
  for (const r of rows) db.insertEntry(r.worker.id, { ...r.data, lang: 'hi', source: 'voice' }, r.date + 'T12:30:00.000Z');
  db.audit(null, 'seed', { today, entries: rows.length });
  return true;
}

module.exports = { seed, DEMO_PIN, SITES };
