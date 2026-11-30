'use strict';
// Rule-based understanding of what a worker says, in Hindi, Marathi, English
// or a mix, in Latin letters or Devanagari. Works with NO API keys.
// The AI path (src/groq.js) is optional; this parser is always the fallback.

// ---------- Devanagari -> rough Latin, so one keyword list covers both ----------
const DEV_DIGITS = '०१२३४५६७८९';
const CONS = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'ळ': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h', 'क़': 'k', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'j', 'ड़': 'd', 'ढ़': 'dh', 'फ़': 'f',
};
const VOWELS = { 'अ': 'a', 'आ': 'a', 'इ': 'i', 'ई': 'i', 'उ': 'u', 'ऊ': 'u', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऋ': 'ri' };
const MATRAS = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ॅ': 'e', 'ॉ': 'o' };
const HALANT = '्';
const NUKTA = '़';

function transliterate(text) {
  let out = '';
  const chars = Array.from(String(text).normalize('NFC'));
  for (let i = 0; i < chars.length; i++) {
    let c = chars[i];
    if (chars[i + 1] === NUKTA && CONS[c + NUKTA]) { c = c + NUKTA; i++; }
    const d = DEV_DIGITS.indexOf(c);
    if (d >= 0) { out += String(d); continue; }
    if (CONS[c]) {
      out += CONS[c];
      const next = chars[i + 1];
      if (next === HALANT) { i++; continue; }
      if (MATRAS[next]) { out += MATRAS[next]; i++; continue; }
      if (next === NUKTA) { i++; }
      const after = chars[i + 1];
      // drop the inherent "a" at the end of a word (schwa deletion)
      const wordEnds = !after || !(CONS[after] || MATRAS[after] || VOWELS[after] || after === HALANT);
      if (!wordEnds) out += 'a';
      continue;
    }
    if (VOWELS[c]) { out += VOWELS[c]; continue; }
    if (c === 'ं' || c === 'ँ') { out += 'n'; continue; }
    if (c === 'ः' || c === NUKTA || c === HALANT || c === '।') { out += c === '।' ? '.' : ''; continue; }
    out += c;
  }
  return out;
}

// One spelling for many: "Sharmaaji" ~ "sharmaji", "hazaar" ~ "hajar".
function norm(text) {
  return transliterate(text).toLowerCase()
    .replace(/₹/g, ' ')
    .replace(/\b(rs\.?|rupaye|rupaiye|rupees?|rupe|rupay)(?=\s|\d|$)/g, ' ')
    .replace(/aa+/g, 'a').replace(/ee+/g, 'i').replace(/oo+/g, 'u')
    .replace(/z/g, 'j').replace(/w/g, 'v')
    .replace(/[^a-z0-9:\s.-]/g, ' ')
    .replace(/(\d),(\d)/g, '$1$2')
    .replace(/\s+/g, ' ').trim();
}

// ---------- spoken numbers ----------
const SMALL = {
  ek: 1, do: 2, don: 2, two: 2, one: 1, tin: 3, three: 3, char: 4, four: 4, panch: 5, pach: 5, five: 5,
  chhe: 6, che: 6, chha: 6, saha: 6, six: 6, sat: 7, seven: 7, ath: 8, eight: 8, nau: 9, nine: 9,
  das: 10, daha: 10, ten: 10, gyarah: 11, barah: 12, bara: 12, pandrah: 15, pandhra: 15, bis: 20, vis: 20,
  tis: 30, chalis: 40, pachas: 50, pannas: 50, sath: 60, satar: 70, sattar: 70, assi: 80, ainshi: 80, nabbe: 90, navvad: 90,
  fifty: 50, twenty: 20, thirty: 30, forty: 40, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};
const FRACTION = { dedh: 1.5, dhai: 2.5, adhai: 2.5, adich: 2.5 };
const HUNDRED = /^(sau|so|shau|she|shambhar|hundred)$/;
const THOUSAND = /^(hajar|hajaar|thousand|k)$/;

// Turns a normalized sentence into tokens where spoken amounts become digits.
// "saade saat sau" -> "750", "dedh hajar" -> "1500", "satshe" (Marathi) -> "700".
function numberize(text) {
  const raw = text.split(' ');
  // Marathi joins the hundred: "satshe", "pachshe"
  const toks = [];
  for (const t of raw) {
    const m = t.match(/^([a-z]+)(she|sau)$/);
    if (m && SMALL[m[1]] && m[1].length > 1) { toks.push(m[1], 'sau'); } else toks.push(t);
  }
  const out = [];
  for (let i = 0; i < toks.length; i++) {
    let t = toks[i];
    let mod = 0; let frac = null;
    if (/^(sade|sadhe|sadhe)$/.test(t) && i + 1 < toks.length) { mod = 0.5; t = toks[++i]; }
    else if (/^(sava)$/.test(t) && i + 1 < toks.length) { mod = 0.25; t = toks[++i]; }
    else if (/^(paune|pavne)$/.test(t) && i + 1 < toks.length) { mod = -0.25; t = toks[++i]; }
    if (FRACTION[t] !== undefined) frac = FRACTION[t];
    let base = frac !== null ? frac : (/^\d+(\.\d+)?$/.test(t) ? Number(t) : SMALL[t]);
    if (base === undefined) { out.push(t); continue; }
    base += mod;
    let value = base; let consumed = false;
    // "paanch sau pachaas", "do hajar paanch sau"
    while (i + 1 < toks.length) {
      const n = toks[i + 1];
      if (HUNDRED.test(n)) { value = (value % 1000 === value ? value : value) * 100; i++; consumed = true; }
      else if (THOUSAND.test(n)) { value = value * 1000; i++; consumed = true; }
      else if (consumed && (SMALL[n] !== undefined || /^\d+$/.test(n))) {
        // tail: "paanch sau pachaas" -> 500 + 50 ; "do hajar paanch sau" -> 2000 + 500
        const tailBase = SMALL[n] !== undefined ? SMALL[n] : Number(n);
        if (i + 2 < toks.length && HUNDRED.test(toks[i + 2])) { value += tailBase * 100; i += 2; }
        else if (tailBase < 100) { value += tailBase; i++; }
        else break;
      } else break;
    }
    if (frac !== null && !consumed) { out.push(t); continue; } // bare "dedh" isn't an amount
    out.push(String(Math.round(value)));
  }
  return out;
}

// ---------- keyword sets (already normalized spellings) ----------
const KW = {
  promised: /^(bola|bole|boli|bolke|tay|tharle|tharla|sangitle|sangitla|rate|roj|rojana|majduri|promised|said|fixed|pakka|ki baat)$/,
  paid: /^(mile|mila|mili|milay|diye|diya|di|dile|dila|milale|milala|paid|got|received|haath)$/,
  kharchi: /^(kharchi|kharcha|advance|uchal|uchl|peshgi)$/,
  yesterday: /^(kal|kalch|yesterday)$/,
  dayBefore: /^(parso|parva|parson)$/,
  half: /(adha din|aadha din|ardha divas|adha divas|half day|half)/,
  nothingPaid: /(kuch nahi mila|kuchh nahi mila|kuch nahi mile|nahi mila|nahi mile|kahi nahi milale|nahi milale|paise nahi|not paid|nothing)/,
  fullPaid: /(pura mila|pura mile|pure mile|sab mila|sab mil gaye|purn milale|pura paisa|full paid|paid in full)/,
  yes: /^(han|ha|haan|hn|ho|hoy|ji han|barobar|sahi|sahi hai|thik|thik hai|yes|ok|okay|correct)$/,
  no: /(^|\s)(nahi|nai|nahin|nako|no|galat|chuk)(\s|$)/,
};
const HONORIFIC = /^(ji|jee|seth|sheth|sahab|saheb|sir|bhau|bhai|contractor|thekedar|mistri|constructions?|builders?|developers?)$/;
const WORK_TYPES = [
  ['beldari', /beldar|bigari|majdur|labou?r|helper/], ['mistri', /mistri|mason|gavandi/],
  ['painting', /paint|rang/], ['tiles', /tile|tiles|farshi/], ['plaster', /plaster|plastar/],
  ['centring', /centr|shuttering|slab/], ['loading', /loading|hamal|load/],
];
const STOP = new Set(['aj', 'aaj', 'kal', 'site', 'pe', 'par', 'ki', 'ke', 'ka', 'kaam', 'kam', 'kiya', 'kele', 'mi', 'main', 'mai', 'maine', 'ne', 'se', 'te', 'ko', 'la', 'ya', 'yahan', 'kade', 'subah', 'sakali', 'sham', 'shaam', 'and', 'aur', 'ani', 'tha', 'the', 'hota', 'hote', 'today', 'at', 'for', 'worked', 'i', 'mera', 'maza', 'baki']);

function titleCase(w) { return w.charAt(0).toUpperCase() + w.slice(1); }

function levenshtein(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return dp[a.length][b.length];
}

// Match "Sharmaji" / "Sharma seth" / "sharma contractor" to an existing contractor.
function matchContractor(name, known) {
  if (!name || !known || !known.length) return null;
  const key = norm(name).split(' ')[0].replace(/ji$/, '');
  let best = null; let bestD = Infinity;
  for (const k of known) {
    const kk = norm(k.name).split(' ')[0].replace(/ji$/, '');
    const d = levenshtein(key, kk);
    if (d < bestD) { bestD = d; best = k; }
  }
  const kl = best ? norm(best.name).split(' ')[0].length : 0;
  return bestD <= (kl >= 8 ? 2 : 1) && key.length >= 3 && key[0] === norm(best.name)[0] ? best : null;
}

function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function hhmm(h, m) { return String(h).padStart(2, '0') + ':' + String(m || 0).padStart(2, '0'); }

// Main entry: understand one spoken work log.
// opts: { today: 'YYYY-MM-DD', contractors: [{id,name,site}] }
function parseLog(text, opts = {}) {
  const today = opts.today || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const n = norm(text);
  const toks = numberize(n);
  const joined = toks.join(' ');
  const entry = {
    work_date: today, contractor: null, contractor_id: null, site: null,
    start_time: null, end_time: null, hours: null, half_day: false, work_type: null,
    amount_promised: null, amount_paid: null, kharchi: null, kind: 'work',
  };
  const found = new Set();

  // date
  if (toks.some((t) => KW.dayBefore.test(t))) { entry.work_date = addDays(today, -2); found.add('work_date'); }
  else if (toks.some((t) => KW.yesterday.test(t))) { entry.work_date = addDays(today, -1); found.add('work_date'); }

  // times: "9 se 6", "9 te 6", "9 to 6", "9:30 - 5", "subah 9 baje se sham 6 baje"
  const usedIdx = new Set();
  const timeRe = /(?:^|\s)(\d{1,2})(?::(\d{2}))?(?: baje)? (?:se|te|to|-|till|tak) (?:sham |shaam |sandhyakali |evening |dupar |raat )?(\d{1,2})(?::(\d{2}))?(?: baje| vajta| vajepar)?/;
  const tm = joined.match(timeRe);
  if (tm) {
    let s = Number(tm[1]); let e = Number(tm[3]);
    if (s >= 1 && s <= 12 && e >= 1 && e <= 23) {
      if (e <= s) e += 12;
      if (s < 6) s += 12; // "2 se 6" afternoon
      if (e <= s) e += 12;
      if (e <= 24) {
        entry.start_time = hhmm(s, tm[2]); entry.end_time = hhmm(e, tm[4]);
        entry.hours = Math.round(((e * 60 + Number(tm[4] || 0)) - (s * 60 + Number(tm[2] || 0))) / 6) / 10;
        found.add('start_time'); found.add('end_time');
        // mark the two time numbers so they aren't read as money
        const pre = joined.slice(0, tm.index + tm[0].length).split(' ').length;
        for (let k = Math.max(0, pre - 8); k < pre; k++) {
          if (toks[k] === String(Number(tm[1])) || toks[k] === String(Number(tm[3]))) usedIdx.add(k);
        }
      }
    }
  }
  if (KW.half.test(joined)) {
    entry.half_day = true; found.add('half_day');
    if (entry.hours === null) entry.hours = 4;
  }

  // money: bind each spoken amount to its keyword. People say "700 bola" or
  // "bola 700"; we detect which style this sentence uses and bind accordingly.
  const isMoney = (k) => /^\d+$/.test(toks[k]) && !usedIdx.has(k) && Number(toks[k]) >= 20 && Number(toks[k]) <= 100000;
  const kwOf = (t) => (KW.kharchi.test(t) ? 'kharchi' : KW.promised.test(t) ? 'amount_promised' : KW.paid.test(t) ? 'amount_paid' : null);
  const near = (i, dir, maxD = 2) => { for (let d = 1; d <= maxD; d++) { const j = i + dir * d; if (j < 0 || j >= toks.length) break; if (isMoney(j) && d > 0 && j !== i) break; const k = kwOf(toks[j]); if (k) return k; } return null; };
  const moneyIdx = toks.map((_, i) => i).filter(isMoney);
  let style = 'after';
  if (moneyIdx.length) { const f = moneyIdx[0]; const l = moneyIdx[moneyIdx.length - 1]; if (near(f, -1, 1) && (!near(f, 1, 1) || !near(l, 1, 1))) style = 'before'; }
  for (const i of moneyIdx) {
    const v = Number(toks[i]);
    let field = null;
    if (toks[i - 1] && KW.kharchi.test(toks[i - 1]) || toks[i + 1] && KW.kharchi.test(toks[i + 1])) field = 'kharchi';
    else field = style === 'after' ? (near(i, 1) || near(i, -1)) : (near(i, -1) || near(i, 1));
    if (field && entry[field] === null) { entry[field] = v; found.add(field); usedIdx.add(i); }
  }
  if (entry.amount_paid === null && KW.nothingPaid.test(joined)) { entry.amount_paid = 0; found.add('amount_paid'); }
  if (entry.amount_paid === null && KW.fullPaid.test(joined) && entry.amount_promised !== null) { entry.amount_paid = entry.amount_promised; found.add('amount_paid'); }

  // contractor: "<name> ji", "<name> seth", "<name> constructions", "<name> ke yahan", "<name> kade"
  for (let i = 1; i < toks.length; i++) {
    if (HONORIFIC.test(toks[i]) && !STOP.has(toks[i - 1]) && !/^\d+$/.test(toks[i - 1])) {
      const base = titleCase(toks[i - 1]);
      const h = toks[i];
      entry.contractor = /^const/.test(h) ? base + ' Constructions' : /^build/.test(h) ? base + ' Builders' : base + ' ji';
      break;
    }
  }
  if (!entry.contractor) {
    const m = joined.match(/([a-z]+) (?:ki site|ke site|ki saait|ke yahan|ke yaha|kade|chya site|ka kam|ki kam)/);
    if (m && !STOP.has(m[1])) entry.contractor = titleCase(m[1]) + ' ji';
  }
  // also catch a known contractor mentioned by name alone
  if (!entry.contractor && opts.contractors) {
    for (const t of toks) {
      if (t.length < 4 || STOP.has(t)) continue;
      const k = matchContractor(t, opts.contractors);
      if (k) { entry.contractor = k.name; break; }
    }
  }
  if (entry.contractor) {
    found.add('contractor');
    const k = matchContractor(entry.contractor, opts.contractors);
    if (k) { entry.contractor = k.name; entry.contractor_id = k.id; entry.site = k.site || null; }
  }
  const sm = joined.match(/([a-z]+ (?:nagar|colony|road|chowk|layout|vasti|wadi))/);
  if (sm) { entry.site = sm[1].split(' ').map(titleCase).join(' '); found.add('site'); }

  for (const [type, re] of WORK_TYPES) if (re.test(joined)) { entry.work_type = type; found.add('work_type'); break; }

  // a payment-only note: "Sharma ji ne 1000 diye" (no hours, no promise)
  if (entry.amount_paid !== null && entry.amount_promised === null && !entry.start_time && !entry.half_day && /\b(ne|ni)\b/.test(joined)) {
    entry.kind = 'payment';
  }

  const missing = [];
  if (!entry.contractor) missing.push('contractor');
  if (entry.kind === 'work') {
    if (entry.amount_promised === null) missing.push('amount_promised');
    if (entry.amount_paid === null) missing.push('amount_paid');
  }
  const problems = validate(entry);
  return { entry, found: [...found], missing, problems, normalized: joined };
}

// Plain-code checks after any extraction (rules or AI). Never trust a number blindly.
function validate(e) {
  const p = [];
  if (e.amount_promised !== null && e.amount_paid !== null && e.kind === 'work' && e.amount_paid > e.amount_promised * 1.5) p.push('paid_more_than_promised');
  if (e.hours !== null && (e.hours <= 0 || e.hours > 16)) p.push('hours_unlikely');
  if (e.amount_promised !== null && (e.amount_promised < 100 || e.amount_promised > 5000)) p.push('rate_unlikely');
  return p;
}

// "nahi, 600 mile the" -> change only amount_paid. Returns the updated entry + what changed.
function parseCorrection(text, current, opts = {}) {
  const r = parseLog(text, { ...opts, today: opts.today || current.work_date });
  const next = { ...current };
  const changed = [];
  for (const f of ['amount_promised', 'amount_paid', 'kharchi', 'start_time', 'end_time', 'contractor', 'site', 'work_type']) {
    if (r.found.includes(f) && r.entry[f] !== null && r.entry[f] !== current[f]) { next[f] = r.entry[f]; changed.push(f); }
  }
  if (r.found.includes('start_time')) next.hours = r.entry.hours;
  if (r.found.includes('contractor')) { next.contractor_id = r.entry.contractor_id; }
  if (r.found.includes('work_date')) { next.work_date = r.entry.work_date; changed.push('work_date'); }
  if (r.found.includes('half_day')) { next.half_day = true; next.hours = r.entry.hours; changed.push('half_day'); }
  // a bare number after "nahi": if only paid/promised is in doubt, assume the one we last asked about
  if (!changed.length) {
    const num = numberize(norm(text)).find((t) => /^\d+$/.test(t) && Number(t) >= 20);
    if (num && opts.askedField) { next[opts.askedField] = Number(num); changed.push(opts.askedField); }
  }
  return { entry: next, changed, problems: validate(next) };
}

// Fill ONE missing field from a short answer like "500" or "paanch sau".
function parseAnswer(text, field, current, opts = {}) {
  const next = { ...current };
  if (field === 'contractor') {
    const r = parseLog(text + ' ji', opts);
    const words = norm(text).split(' ').filter((w) => !STOP.has(w));
    next.contractor = r.entry.contractor || (words[0] ? titleCase(words[0]) + ' ji' : null);
    const k = matchContractor(next.contractor, opts.contractors);
    if (k) { next.contractor = k.name; next.contractor_id = k.id; next.site = next.site || k.site; }
    return { entry: next, ok: !!next.contractor };
  }
  const nn = norm(text);
  if (field === 'amount_paid' && KW.nothingPaid.test(nn)) { next.amount_paid = 0; return { entry: next, ok: true }; }
  const num = numberize(nn).find((t) => /^\d+$/.test(t));
  if (num === undefined) return { entry: next, ok: false };
  next[field] = Number(num);
  return { entry: next, ok: true };
}

function isYes(text) { const n = norm(text); return KW.yes.test(n) || /^(han|ha|ho|hoy|yes|sahi|thik)\b/.test(n); }
function isNo(text) { return KW.no.test(norm(text)); }

// What does the worker want? log | ask_dues | ask_days | share
function detectIntent(text) {
  const n = norm(text);
  if (/(record|hisab|hisaab) (bhej|pathav|send)|send (my )?record|bhej do|pathva/.test(n)) return { intent: 'share' };
  if (/(kitne din|kiti divas|kitna din|how many days|board card|card ke liye|kitne dino)/.test(n)) return { intent: 'ask_days' };
  if (/(kitna baki|kitne baki|kiti baki|kitna bacha|kitne paise|how much|kitna dena|baki kitna|baki kiti|kiti paise)/.test(n)) {
    const m = n.match(/([a-z]+) (?:ji|seth|pe|par|kade|ka|ke|chya)/);
    return { intent: 'ask_dues', who: m && !STOP.has(m[1]) ? m[1] : null };
  }
  return { intent: 'log' };
}

module.exports = {
  transliterate, norm, numberize, parseLog, parseCorrection, parseAnswer, validate,
  isYes, isNo, detectIntent, matchContractor, levenshtein, addDays,
};
