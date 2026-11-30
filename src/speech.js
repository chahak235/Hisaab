'use strict';
// What the app SAYS back, in the worker's language. Devanagari for hi/mr so the
// phone's Hindi/Marathi voice pronounces it properly.
const T = {
  hi: {
    confirm: (e) => `${e.contractor || 'ठेकेदार'}, ${dayWord('hi', e)}, ${e.half_day ? 'आधा दिन' : time('hi', e)}, ${amt(e.amount_promised)} बोला, ${amt(e.amount_paid)} मिले${e.kharchi ? `, खर्ची ${e.kharchi}` : ''}, ${due(e)} बाकी। सही है?`,
    payment: (e) => `${e.contractor || 'ठेकेदार'} ने ${e.amount_paid} रुपये दिए। सही है?`,
    ask: { contractor: 'किसके यहाँ काम किया? सिर्फ नाम बोलिए।', amount_promised: 'कितना बोला था? सिर्फ रकम बोलिए।', amount_paid: 'कितने मिले? सिर्फ रकम बोलिए।' },
    saved: 'लिख लिया।', notClear: 'आवाज़ साफ़ नहीं आई, फ़ोन पास लाकर फिर बोलिए।', cancelled: 'ठीक है, फिर से बोलिए।',
    totalDue: (n) => `कुल बाकी: ${n} रुपये।`, dueFrom: (c, n, d) => `${c} पर ${n} रुपये बाकी हैं, ${d} दिन का।`,
    noDue: (c) => `${c} पर कुछ बाकी नहीं है।`, unknown: 'यह ठेकेदार नहीं मिला।',
    days: (n, left) => left > 0 ? `90 में से ${n} दिन हो गए। ${left} दिन और, फिर बोर्ड कार्ड।` : `${n} दिन हो गए। बोर्ड कार्ड के लिए आप तैयार हैं।`,
    problem: 'रकम ठीक नहीं लग रही, एक बार फिर बोलिए।', share: 'रिकॉर्ड तैयार है। भेजने के लिए दबाइए।',
  },
  mr: {
    confirm: (e) => `${e.contractor || 'ठेकेदार'}, ${dayWord('mr', e)}, ${e.half_day ? 'अर्धा दिवस' : time('mr', e)}, ${amt(e.amount_promised)} ठरले, ${amt(e.amount_paid)} मिळाले${e.kharchi ? `, खर्ची ${e.kharchi}` : ''}, ${due(e)} बाकी. बरोबर आहे का?`,
    payment: (e) => `${e.contractor || 'ठेकेदार'} यांनी ${e.amount_paid} रुपये दिले. बरोबर आहे का?`,
    ask: { contractor: 'कोणाकडे काम केलं? फक्त नाव सांगा.', amount_promised: 'किती ठरले होते? फक्त रक्कम सांगा.', amount_paid: 'किती मिळाले? फक्त रक्कम सांगा.' },
    saved: 'लिहून घेतलं.', notClear: 'आवाज स्पष्ट आला नाही, फोन जवळ घेऊन पुन्हा बोला.', cancelled: 'ठीक आहे, पुन्हा बोला.',
    totalDue: (n) => `एकूण बाकी: ${n} रुपये.`, dueFrom: (c, n, d) => `${c} यांच्याकडे ${n} रुपये बाकी आहेत, ${d} दिवसांचे.`,
    noDue: (c) => `${c} यांच्याकडे काही बाकी नाही.`, unknown: 'हा ठेकेदार सापडला नाही.',
    days: (n, left) => left > 0 ? `90 पैकी ${n} दिवस झाले. अजून ${left} दिवस, मग बोर्ड कार्ड.` : `${n} दिवस झाले. बोर्ड कार्डसाठी तुम्ही तयार आहात.`,
    problem: 'रक्कम बरोबर वाटत नाही, पुन्हा एकदा सांगा.', share: 'रेकॉर्ड तयार आहे. पाठवण्यासाठी दाबा.',
  },
  en: {
    confirm: (e) => `${e.contractor || 'Contractor'}, ${dayWord('en', e)}, ${e.half_day ? 'half day' : time('en', e)}, promised ${amt(e.amount_promised)}, paid ${amt(e.amount_paid)}${e.kharchi ? `, kharchi ${e.kharchi}` : ''}, ${due(e)} due. Is that right?`,
    payment: (e) => `${e.contractor || 'Contractor'} paid ${e.amount_paid} rupees. Is that right?`,
    ask: { contractor: 'Who did you work for? Just say the name.', amount_promised: 'How much was promised? Just say the amount.', amount_paid: 'How much did you get? Just say the amount.' },
    saved: 'Saved.', notClear: "I couldn't hear clearly. Hold the phone closer and try again.", cancelled: 'OK, say it again.',
    totalDue: (n) => `Total due: ${n} rupees.`, dueFrom: (c, n, d) => `${c} owes you ${n} rupees for ${d} days.`,
    noDue: (c) => `${c} owes you nothing.`, unknown: "I couldn't find that contractor.",
    days: (n, left) => left > 0 ? `${n} of 90 days done. ${left} more days for the board card.` : `${n} days done. You are ready for the board card.`,
    problem: "That amount doesn't look right. Please say it once more.", share: 'Your record is ready. Tap to send.',
  },
};

const amt = (n) => (n === null || n === undefined ? '?' : String(n));
const due = (e) => Math.max(0, (e.amount_promised || 0) - (e.amount_paid || 0) - (e.kharchi || 0));
function hour12(t) { if (!t) return '?'; let h = Number(t.split(':')[0]); const m = t.split(':')[1]; h = h % 12 || 12; return m && m !== '00' ? `${h}:${m}` : String(h); }
function time(lang, e) {
  if (!e.start_time || !e.end_time) return lang === 'en' ? 'time not said' : lang === 'mr' ? 'वेळ सांगितली नाही' : 'समय नहीं बताया';
  const s = hour12(e.start_time); const en = hour12(e.end_time);
  return lang === 'en' ? `${s} to ${en}` : lang === 'mr' ? `${s} ते ${en}` : `${s} से ${en}`;
}
function dayWord(lang, e) {
  const today = require('./ledger').todayIST();
  const d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1);
  const y = d.toISOString().slice(0, 10);
  if (e.work_date === today) return lang === 'en' ? 'today' : lang === 'mr' ? 'आज' : 'आज';
  if (e.work_date === y) return lang === 'en' ? 'yesterday' : lang === 'mr' ? 'काल' : 'कल';
  return e.work_date;
}

const L = (lang) => T[lang] || T.hi;
module.exports = { L, due };
