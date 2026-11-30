'use strict';
const test = require('node:test');
const assert = require('node:assert');
const p = require('../src/parser');

const C = [{ id: 1, name: 'Sharma ji', site: 'Manish Nagar' }, { id: 2, name: 'Patil Constructions', site: 'Wardha Road' }, { id: 3, name: 'Gupta ji', site: 'Dharampeth' }];
const opts = { today: '2026-11-30', contractors: C };

// [what the worker said, expected fields]
const CASES = [
  ['Aaj Sharma ji ki site pe kaam kiya, subah 9 se shaam 6, 700 bola tha, 500 mile', { contractor: 'Sharma ji', start_time: '09:00', end_time: '18:00', amount_promised: 700, amount_paid: 500 }],
  ['आज शर्मा जी की साइट पे काम किया सुबह 9 से शाम 6 700 बोला था 500 मिले', { contractor: 'Sharma ji', amount_promised: 700, amount_paid: 500 }],
  ['kal Patil constructions madhe 9 te 5 kaam kela, saatshe tharle, paachshe milale', { contractor: 'Patil Constructions', work_date: '2026-11-29', end_time: '17:00', amount_promised: 700, amount_paid: 500 }],
  ['Gupta seth ke yahan aadha din, saade saat sau bola, kuch nahi mila', { contractor: 'Gupta ji', half_day: true, amount_promised: 750, amount_paid: 0 }],
  ['Sharmaji 9 se 6 dedh hazaar bola, kharchi 300 mili, 1200 mile', { contractor: 'Sharma ji', amount_promised: 1500, kharchi: 300, amount_paid: 1200 }],
  ['rate 700 tha, mile 500, Sharma ji', { amount_promised: 700, amount_paid: 500 }],
  ['bola 700, mila 500 Sharma ji', { amount_promised: 700, amount_paid: 500 }],
  ['parso Gupta ji ke yahan painting, 800 bola, 800 mile', { work_date: '2026-11-28', work_type: 'painting', amount_paid: 800 }],
  ['Worked at Sharma ji site 9 to 6, 700 promised, got 500', { contractor: 'Sharma ji', amount_promised: 700, amount_paid: 500 }],
  ['Sharma ji ne 1000 diye', { kind: 'payment', amount_paid: 1000 }],
  ['Verma ji 9 se 5, 650 bola, 650 mila', { contractor: 'Verma ji', contractor_id: null }],
];

for (const [said, want] of CASES) {
  test('parses: ' + said, () => {
    const r = p.parseLog(said, opts);
    for (const [k, v] of Object.entries(want)) assert.strictEqual(r.entry[k], v, `${k} in "${said}"`);
  });
}

test('spoken numbers', () => {
  const n = (s) => p.numberize(p.norm(s)).join(' ');
  assert.strictEqual(n('saade saat sau'), '750');
  assert.strictEqual(n('dedh hazaar'), '1500');
  assert.strictEqual(n('paanch sau pachaas'), '550');
  assert.strictEqual(n('do hazaar paanch sau'), '2500');
  assert.strictEqual(n('satshe'), '700');
});

test('asks for what is missing instead of guessing', () => {
  const r = p.parseLog('aaj Sharma ji ki site pe 9 se 6, 700 bola tha', opts);
  assert.deepStrictEqual(r.missing, ['amount_paid']);
  assert.strictEqual(r.entry.amount_paid, null);
});

test('voice correction changes only one field', () => {
  const base = p.parseLog('Aaj Sharma ji 9 se 6, 700 bola tha, 500 mile', opts).entry;
  const c = p.parseCorrection('nahi, 600 mile the', base, { contractors: C });
  assert.deepStrictEqual(c.changed, ['amount_paid']);
  assert.strictEqual(c.entry.amount_paid, 600);
  assert.strictEqual(c.entry.amount_promised, 700);
});

test('yes / no / intents', () => {
  assert.ok(p.isYes('haan')); assert.ok(p.isYes('हाँ')); assert.ok(p.isYes('ho')); assert.ok(p.isNo('nahi'));
  assert.deepStrictEqual(p.detectIntent('Sharma ji pe kitna baaki hai?'), { intent: 'ask_dues', who: 'sharma' });
  assert.strictEqual(p.detectIntent('board card ke liye kitne din bache').intent, 'ask_days');
  assert.strictEqual(p.detectIntent('record bhej do').intent, 'share');
});

test('flags a suspicious amount', () => {
  const r = p.parseLog('Sharma ji 9 se 6, 700 bola, 7000 mile', opts);
  assert.ok(r.problems.includes('paid_more_than_promised'));
});
