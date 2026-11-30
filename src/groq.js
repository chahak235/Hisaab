'use strict';
// OPTIONAL. Only used when GROQ_API_KEY is set. Every caller falls back to the
// built-in parser / browser speech recognition when this is off or fails.
const { validate } = require('./parser');

const BASE = 'https://api.groq.com/openai/v1';
const STT_MODEL = process.env.GROQ_STT_MODEL || 'whisper-large-v3';
const LLM_MODEL = process.env.GROQ_LLM_MODEL || 'openai/gpt-oss-120b';

const enabled = () => !!(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim());

async function transcribe(buffer, mimeType = 'audio/webm', lang) {
  if (!enabled()) throw new Error('GROQ_API_KEY not set');
  const form = new FormData();
  const ext = mimeType.includes('ogg') ? 'ogg' : mimeType.includes('mp4') ? 'mp4' : mimeType.includes('wav') ? 'wav' : 'webm';
  form.append('file', new Blob([buffer], { type: mimeType }), 'note.' + ext);
  form.append('model', STT_MODEL);
  form.append('temperature', '0');
  // a hint with local words improves spelling of names and slang
  form.append('prompt', 'Majduri hisaab. Sharma ji, Patil, kharchi, beldar, mistri, ghamela, saat sau, paanch sau, bola tha, mile, tharle, milale.');
  if (lang && ['hi', 'mr', 'en'].includes(lang)) form.append('language', lang);
  const res = await fetch(BASE + '/audio/transcriptions', {
    method: 'POST', headers: { Authorization: 'Bearer ' + process.env.GROQ_API_KEY }, body: form, signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error('Groq STT ' + res.status + ': ' + (await res.text()).slice(0, 200));
  const j = await res.json();
  return (j.text || '').trim();
}

const SYSTEM = `You extract ONE day's work log from what an Indian daily-wage construction worker said.
Speech may be Hindi, Marathi, English or mixed, in Latin or Devanagari, with slang:
beldar=helper, mistri=mason, ghamela=cement pan, kharchi/uchal=weekly cash advance, theka=contract,
tharle/bola/tay=promised, mile/milale/diye=paid, kal=yesterday, parso=day before yesterday, aadha din=half day.
Number words: saat sau=700, saade saat sau=750, dedh hazaar=1500, paachshe=500, satshe=700.
Return ONLY JSON with keys:
{"work_date_offset": 0|-1|-2, "contractor": string|null, "site": string|null, "start_time":"HH:MM"|null,
 "end_time":"HH:MM"|null, "half_day": boolean, "work_type": string|null, "amount_promised": number|null,
 "amount_paid": number|null, "kharchi": number|null, "kind": "work"|"payment"}
Rules: NEVER guess an amount. If an amount was not clearly said, use null. Times are 24h ("9 se 6" = 09:00-18:00).
Write the contractor like the worker said it, with "ji" if they used it (e.g. "Sharma ji").`;

async function extract(text, today, contractors = []) {
  if (!enabled()) throw new Error('GROQ_API_KEY not set');
  const known = contractors.length ? '\nKnown contractors: ' + contractors.map((c) => c.name).join(', ') : '';
  const res = await fetch(BASE + '/chat/completions', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.GROQ_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: LLM_MODEL, temperature: 0, response_format: { type: 'json_object' },
      messages: [{ role: 'system', content: SYSTEM + known }, { role: 'user', content: text }],
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error('Groq LLM ' + res.status);
  const j = await res.json();
  const o = JSON.parse(j.choices[0].message.content);
  const num = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Math.round(Number(v)));
  const t = (v) => (typeof v === 'string' && /^\d{1,2}:\d{2}$/.test(v) ? v.padStart(5, '0') : null);
  const d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + ([0, -1, -2].includes(o.work_date_offset) ? o.work_date_offset : 0));
  const e = {
    work_date: d.toISOString().slice(0, 10), contractor: o.contractor || null, contractor_id: null, site: o.site || null,
    start_time: t(o.start_time), end_time: t(o.end_time), hours: null, half_day: !!o.half_day,
    work_type: o.work_type || null, amount_promised: num(o.amount_promised), amount_paid: num(o.amount_paid),
    kharchi: num(o.kharchi), kind: o.kind === 'payment' ? 'payment' : 'work',
  };
  if (e.start_time && e.end_time) {
    const [sh, sm] = e.start_time.split(':').map(Number); const [eh, em] = e.end_time.split(':').map(Number);
    const h = (eh * 60 + em - sh * 60 - sm) / 60; e.hours = h > 0 && h <= 16 ? Math.round(h * 10) / 10 : null;
  } else if (e.half_day) e.hours = 4;
  return { entry: e, problems: validate(e) };
}

module.exports = { enabled, transcribe, extract };
