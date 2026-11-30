'use strict';
const test = require('node:test');
const assert = require('node:assert');
const L = require('../src/ledger');

function chain(rows) {
  let prev = null;
  return rows.map((r, i) => { const e = { id: i + 1, worker_id: 1, kind: 'work', ...r, prev_hash: prev }; e.hash = L.entryHash(e, prev); prev = e.hash; return e; });
}

test('fingerprint chain detects an edited old entry', () => {
  const es = chain([{ work_date: '2026-11-01', contractor_id: 1, amount_promised: 700, amount_paid: 500 }, { work_date: '2026-11-02', contractor_id: 1, amount_promised: 700, amount_paid: 700 }]);
  assert.ok(L.verifyChain(es).ok);
  es[0].amount_paid = 700; // tamper
  const v = L.verifyChain(es);
  assert.strictEqual(v.ok, false); assert.strictEqual(v.brokenAt, 1);
});

test('dues = promised - paid - kharchi, corrections replace the old entry', () => {
  const es = chain([
    { work_date: '2026-11-01', contractor_id: 1, amount_promised: 700, amount_paid: 500 },
    { work_date: '2026-11-02', contractor_id: 1, amount_promised: 700, amount_paid: 400, kharchi: 300 },
    { work_date: '2026-11-01', contractor_id: 1, amount_promised: 700, amount_paid: 600, corrects_id: 1 },
  ]);
  assert.strictEqual(L.totalDue(es), 100);
});

test('payment-only notes reduce dues but are not work days', () => {
  const es = chain([{ work_date: '2026-11-01', contractor_id: 1, amount_promised: 700, amount_paid: 0 }, { kind: 'payment', work_date: '2026-11-03', contractor_id: 1, amount_paid: 500 }]);
  assert.strictEqual(L.totalDue(es), 200);
  assert.deepStrictEqual(L.workDays(es, '2026-11-30'), ['2026-11-01']);
});

test('90-day count uses distinct days in the last 12 months', () => {
  const es = chain([{ work_date: '2025-11-01' }, { work_date: '2026-01-05' }, { work_date: '2026-01-05' }, { work_date: '2026-11-30' }]);
  assert.strictEqual(L.workDays(es, '2026-11-30').length, 2);
});

test('trust levels', () => {
  const me = { worker_id: 1, kind: 'work', hours: 9, geo_match: 1 };
  assert.strictEqual(L.trustLevel(me, [{ worker_id: 2, hours: 9 }, { worker_id: 3, hours: 9 }]).level, 'strong');
  assert.strictEqual(L.trustLevel(me, []).level, 'medium');
  assert.strictEqual(L.trustLevel({ ...me, geo_match: 0 }, []).level, 'self');
  assert.strictEqual(L.trustLevel(me, [{ worker_id: 2, hours: 4, half_day: 1 }, { worker_id: 3, hours: 4, half_day: 1 }]).level, 'conflict');
});

test('India date, not UTC', () => {
  assert.strictEqual(L.todayIST(new Date('2026-11-30T19:00:00Z')), '2026-12-01');
});
