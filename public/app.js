'use strict';
// Hisaab worker app. Plain JS, no build step.
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  // ---------- UI words (kept short; most meaning is carried by icons + voice) ----------
  const UI = {
    hi: { tagline: 'बोलिए, हिसाब हम रखेंगे।', demo: 'डेमो: रमेश के रूप में खोलें', loginPhone: 'फ़ोन और PIN से लॉगिन', login: 'लॉगिन', signup: 'नया खाता', hello: 'नमस्ते,', totalDue: 'कुल बाकी', boardCard: 'बोर्ड कार्ड के दिन', contractors: 'ठेकेदार', sendRecord: 'रिकॉर्ड भेज दो', trySay: 'बटन दबाकर बोलिए, जैसे:', bolo: 'दबाकर बोलो', holdToAnswer: 'जवाब देने के लिए नीचे का बटन दबाकर बोलिए', sendTo: 'किसे भेजना है?', gramSevak: 'ग्राम सेवक', contractor: 'ठेकेदार', union: 'यूनियन / NGO', labourOffice: 'श्रम कार्यालय', openRecord: 'रिकॉर्ड खोलें', shareNote: 'आप जब तक नहीं भेजते, कुछ नहीं जाता।', listening: 'सुन रहे हैं…', thinking: 'समझ रहे हैं…', days: 'दिन', due: 'बाकी', paid: 'मिले', promised: 'बोला', noMic: 'इस ब्राउज़र में माइक नहीं चलता। नीचे लिखकर आज़माइए।', strong: 'पक्का', medium: 'ठीक', self: 'सिर्फ़ आपका', conflict: 'मेल नहीं', saved: 'लिख लिया', chainOk: 'रिकॉर्ड सुरक्षित', chainBad: 'रिकॉर्ड में छेड़छाड़!', others: 'और लोगों ने भी लिखवाया', },
    mr: { tagline: 'बोला, हिशोब आम्ही ठेवू.', demo: 'डेमो: रमेश म्हणून उघडा', loginPhone: 'फोन आणि PIN ने लॉगिन', login: 'लॉगिन', signup: 'नवीन खाते', hello: 'नमस्कार,', totalDue: 'एकूण बाकी', boardCard: 'बोर्ड कार्डचे दिवस', contractors: 'ठेकेदार', sendRecord: 'रेकॉर्ड पाठवा', trySay: 'बटण दाबून बोला, उदा.:', bolo: 'दाबून बोला', holdToAnswer: 'उत्तर देण्यासाठी खालचे बटण दाबून बोला', sendTo: 'कोणाला पाठवायचे?', gramSevak: 'ग्रामसेवक', contractor: 'ठेकेदार', union: 'युनियन / NGO', labourOffice: 'कामगार कार्यालय', openRecord: 'रेकॉर्ड उघडा', shareNote: 'तुम्ही पाठवत नाही तोपर्यंत काहीही जात नाही.', listening: 'ऐकत आहे…', thinking: 'समजून घेत आहे…', days: 'दिवस', due: 'बाकी', paid: 'मिळाले', promised: 'ठरले', noMic: 'या ब्राउझरमध्ये माइक चालत नाही. खाली लिहून पाहा.', strong: 'पक्का', medium: 'ठीक', self: 'फक्त तुमचे', conflict: 'जुळत नाही', saved: 'लिहून घेतलं', chainOk: 'रेकॉर्ड सुरक्षित', chainBad: 'रेकॉर्डमध्ये बदल!', others: 'इतरांनीही नोंदवले' },
    en: { tagline: 'You speak. Hisaab keeps the record.', demo: 'Demo: open as Ramesh', loginPhone: 'Log in with phone and PIN', login: 'Log in', signup: 'New account', hello: 'Hello,', totalDue: 'Total due', boardCard: 'Days for board card', contractors: 'Contractors', sendRecord: 'Send my record', trySay: 'Hold the button and say, for example:', bolo: 'Hold & speak', holdToAnswer: 'Hold the button below to answer by voice', sendTo: 'Send to whom?', gramSevak: 'Gram Sevak', contractor: 'Contractor', union: 'Union / NGO', labourOffice: 'Labour office', openRecord: 'Open the record', shareNote: 'Nothing is sent until you send it.', listening: 'Listening…', thinking: 'Understanding…', days: 'days', due: 'due', paid: 'paid', promised: 'promised', noMic: 'Voice input is not available in this browser. Type below to try it.', strong: 'Strong', medium: 'Medium', self: 'Self-reported', conflict: 'Conflict', saved: 'Saved', chainOk: 'Record intact', chainBad: 'Record tampered!', others: 'others logged this too' },
  };
  const SAMPLES = {
    hi: ['Aaj Sharma ji ki site pe 9 se 6 kaam kiya, 700 bola tha, 500 mile', 'Sharma ji pe kitna baaki hai?', 'Board card ke liye kitne din bache?'],
    mr: ['आज पाटील कन्स्ट्रक्शन्स मध्ये 9 ते 6 काम केलं, 700 ठरले, 500 मिळाले', 'Sharma ji pe kitna baaki hai?', 'बोर्ड कार्डसाठी किती दिवस बाकी?'],
    en: ['Worked at Sharma ji site 9 to 6, 700 promised, got 500', 'How much does Sharma ji owe me?', 'How many days for the board card?'],
  };
  const SR_LANG = { hi: 'hi-IN', mr: 'mr-IN', en: 'en-IN' };

  const state = { user: null, lang: localStorage.getItem('hisaab_lang') || 'hi', config: { groq: false }, summary: null, convo: null, fails: 0 };
  const t = (k) => (UI[state.lang] || UI.hi)[k] || UI.en[k] || k;
  const rupees = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

  // ---------- helpers ----------
  async function api(path, opts = {}) {
    const res = await fetch(path, { credentials: 'same-origin', headers: opts.body && !(opts.body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}, ...opts });
    let data = {}; try { data = await res.json(); } catch { /* empty */ }
    if (!res.ok) throw Object.assign(new Error(data.error || res.status), { status: res.status, data });
    return data;
  }
  function toast(msg) { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 3500); }
  function show(view) { $$('.view').forEach((v) => { v.hidden = v.id !== 'view-' + view; }); $('#mic-bar').hidden = view === 'login'; }
  function applyText() {
    document.documentElement.lang = state.lang;
    $$('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
    $('#lang-select').value = state.lang;
    const chips = $('#sample-chips'); chips.innerHTML = '';
    for (const s of SAMPLES[state.lang]) { const b = document.createElement('button'); b.className = 'chip'; b.textContent = '“' + s + '”'; b.onclick = () => handleText(s); chips.appendChild(b); }
  }

  // ---------- voice out ----------
  let voices = [];
  if ('speechSynthesis' in window) { voices = speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => { voices = speechSynthesis.getVoices(); }; }
  function speak(text) {
    if (!text || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const want = SR_LANG[state.lang];
    // Marathi voices are rare on phones; Hindi voice reads Devanagari Marathi well enough.
    const v = voices.find((x) => x.lang === want) || voices.find((x) => x.lang && x.lang.startsWith(state.lang)) || voices.find((x) => x.lang === 'hi-IN');
    if (v) u.voice = v;
    u.lang = v ? v.lang : want; u.rate = 0.9;
    speechSynthesis.speak(u);
  }
  function chime() {
    try { const a = new (window.AudioContext || window.webkitAudioContext)(); const o = a.createOscillator(); const g = a.createGain(); o.frequency.value = 880; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(0.15, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.35); o.start(); o.stop(a.currentTime + 0.35); } catch { /* no audio */ }
    if (navigator.vibrate) navigator.vibrate(80);
  }

  // ---------- voice in: hold to talk ----------
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null; let recorder = null; let chunks = []; let heardText = ''; let holding = false;
  function micMode() {
    if (state.config.groq && navigator.mediaDevices && window.MediaRecorder) return 'groq';
    if (SR) return 'browser';
    return 'none';
  }
  async function startListening() {
    if (holding) return; holding = true;
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    const mode = micMode();
    $('#mic').classList.add('on'); $('#mic-status').textContent = t('listening');
    heardText = '';
    if (mode === 'groq') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true } });
        chunks = []; recorder = new MediaRecorder(stream);
        recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
        recorder.onstop = async () => {
          stream.getTracks().forEach((tr) => tr.stop());
          const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
          $('#mic-status').textContent = t('thinking');
          try {
            const r = await fetch('/api/voice/transcribe?lang=' + state.lang, { method: 'POST', body: blob, headers: { 'Content-Type': blob.type }, credentials: 'same-origin' });
            const j = await r.json();
            if (j.text) handleText(j.text); else { $('#mic-status').textContent = ''; failOnce(); }
          } catch { $('#mic-status').textContent = ''; failOnce(); }
        };
        recorder.start();
        if (!holding) recorder.stop();
      } catch { stopUi(); toast(t('noMic')); }
      return;
    }
    if (mode === 'browser') {
      rec = new SR(); rec.lang = SR_LANG[state.lang]; rec.interimResults = true; rec.continuous = true; rec.maxAlternatives = 1;
      rec.onresult = (e) => { heardText = [...e.results].map((r) => r[0].transcript).join(' '); $('#mic-status').textContent = heardText; };
      rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast(t('noMic')); };
      rec.onend = () => { stopUi(); if (heardText.trim()) handleText(heardText.trim()); else if (!holding) failOnce(); };
      try { rec.start(); } catch { /* already started */ }
      return;
    }
    stopUi(); toast(t('noMic')); $('#type-input').focus();
  }
  function stopListening() {
    if (!holding) return; holding = false;
    if (recorder && recorder.state === 'recording') recorder.stop();
    if (rec) { try { rec.stop(); } catch { /* ignore */ } }
    $('#mic').classList.remove('on');
  }
  function stopUi() { holding = false; $('#mic').classList.remove('on'); if ($('#mic-status').textContent === t('listening')) $('#mic-status').textContent = ''; }
  function failOnce() {
    state.fails += 1;
    const msg = { hi: 'आवाज़ साफ़ नहीं आई, फिर बोलिए।', mr: 'आवाज स्पष्ट आला नाही, पुन्हा बोला.', en: "Didn't catch that. Try again." }[state.lang];
    speak(msg); toast(msg);
    if (state.convo && state.convo.stage === 'answer' && state.fails >= 2) $('#numpad').hidden = false;
  }
  const mic = $('#mic');
  mic.addEventListener('pointerdown', (e) => { e.preventDefault(); mic.setPointerCapture(e.pointerId); startListening(); });
  mic.addEventListener('pointerup', stopListening);
  mic.addEventListener('pointercancel', stopListening);
  mic.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); startListening(); } });
  mic.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') stopListening(); });
  mic.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- conversation ----------
  function openSheet() { $('#sheet').hidden = false; }
  function closeSheet() { $('#sheet').hidden = true; state.convo = null; state.fails = 0; $('#numpad').hidden = true; $('#mic-status').textContent = ''; }
  $('#sheet-close').onclick = closeSheet;

  function renderDraft(d, changed = []) {
    if (!d) { $('#draft').innerHTML = ''; return; }
    const due = Math.max(0, (d.amount_promised || 0) - (d.amount_paid || 0) - (d.kharchi || 0));
    const cell = (ico, label, val, key) => `<div class="f ${changed.includes(key) ? 'changed' : ''} ${val === '?' ? 'missing' : ''}"><span class="ico">${ico}</span><small>${label}</small><b>${val}</b></div>`;
    const time = d.half_day ? '½' : (d.start_time && d.end_time ? `${d.start_time}–${d.end_time}` : '?');
    $('#draft').innerHTML = [
      cell('👷‍♂️', '', d.contractor || '?', 'contractor'),
      cell('📅', '', d.work_date || '?', 'work_date'),
      d.kind === 'payment' ? '' : cell('⏰', '', time, 'start_time'),
      d.kind === 'payment' ? '' : cell('🤝', t('promised'), d.amount_promised == null ? '?' : rupees(d.amount_promised), 'amount_promised'),
      cell('💵', t('paid'), d.amount_paid == null ? '?' : rupees(d.amount_paid), 'amount_paid'),
      d.kharchi ? cell('🍲', 'kharchi', rupees(d.kharchi), 'kharchi') : '',
      d.kind === 'payment' ? '' : cell('⏳', t('due'), rupees(due), 'due'),
    ].join('');
  }

  async function handleText(text) {
    $('#mic-status').textContent = '';
    openSheet();
    $('#heard').textContent = '“' + text + '”';
    $('#bubble').textContent = t('thinking');
    const c = state.convo;
    const body = { text, lang: state.lang, stage: c ? c.stage : 'new', draft: c ? c.draft : null, ask_field: c ? c.ask_field : null };
    try {
      const r = await api('/api/voice/understand', { method: 'POST', body: JSON.stringify(body) });
      await applyResult(r, text);
    } catch (e) {
      if (e.status === 401) { closeSheet(); return boot(); }
      $('#bubble').textContent = 'Error: ' + e.message;
    }
  }

  async function applyResult(r, text) {
    state.lastText = text;
    if (r.action === 'answer' || r.action === 'retry') {
      $('#bubble').textContent = r.speak; speak(r.speak);
      if (r.action === 'retry') { state.fails += 1; if (state.convo && state.fails >= 2 && state.convo.stage === 'answer') $('#numpad').hidden = false; }
      if (r.action === 'answer') { state.convo = null; renderDraft(null); $('#sheet-actions').hidden = true; }
      return;
    }
    if (r.action === 'share') { closeSheet(); speak(r.speak); return openShare(); }
    if (r.action === 'ask') {
      state.convo = { stage: 'answer', draft: r.draft, ask_field: r.ask_field, transcript: (state.convo && state.convo.transcript ? state.convo.transcript + ' | ' : '') + text };
      $('#bubble').textContent = r.speak; speak(r.speak); renderDraft(r.draft); $('#sheet-actions').hidden = true;
      return;
    }
    if (r.action === 'confirm') {
      state.fails = 0; $('#numpad').hidden = true;
      state.convo = { stage: 'confirm', draft: r.draft, transcript: (state.convo && state.convo.transcript ? state.convo.transcript + ' | ' : '') + text };
      $('#bubble').textContent = r.speak; speak(r.speak); renderDraft(r.draft, r.changed || []); $('#sheet-actions').hidden = false;
      return;
    }
    if (r.action === 'save') return save();
  }

  async function getLocation() {
    if (!navigator.geolocation) return {};
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition((p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }), () => resolve({}), { timeout: 4000, maximumAge: 60000 });
    });
  }

  async function save() {
    const c = state.convo; if (!c) return;
    $('#sheet-actions').hidden = true;
    const loc = await getLocation();
    try {
      const r = await api('/api/entries', { method: 'POST', body: JSON.stringify({ draft: c.draft, transcript: c.transcript, lang: state.lang, ...loc }) });
      chime(); $('#bubble').textContent = '✅ ' + r.speak; speak(r.speak);
      state.convo = null;
      setTimeout(() => { closeSheet(); loadHome(); }, 1400);
    } catch (e) { $('#bubble').textContent = 'Error: ' + e.message; $('#sheet-actions').hidden = false; }
  }
  $('#btn-yes').onclick = () => { if (state.convo && state.convo.stage === 'confirm') save(); };
  $('#btn-no').onclick = () => {
    const msg = { hi: 'क्या गलत है? जैसे बोलिए: नहीं, 600 मिले थे।', mr: 'काय चुकले? उदा. नाही, 600 मिळाले.', en: 'What is wrong? Say e.g. "no, I got 600".' }[state.lang];
    $('#bubble').textContent = msg; speak(msg);
  };
  $('#numpad-ok').onclick = () => { const v = $('#numpad-input').value.trim(); if (v) { $('#numpad-input').value = ''; handleText(v); } };

  // ---------- home ----------
  async function loadHome() {
    const s = await api('/api/summary');
    state.summary = s;
    $('#me-name').textContent = s.user.name;
    $('#total-due').textContent = rupees(s.total_due);
    $('#days-n').textContent = s.days;
    const C = 2 * Math.PI * 50; const frac = Math.min(1, s.days / 90);
    const ring = $('#ring-fg'); ring.style.strokeDasharray = C; ring.style.strokeDashoffset = C * (1 - frac);
    $('#card-days').classList.toggle('done', s.days >= 90);
    const tr = s.trust; const total = tr.strong + tr.medium + tr.self + tr.conflict || 1;
    $('#trust-strip').innerHTML = ['strong', 'medium', 'self', 'conflict'].map((k) => tr[k] ? `<span class="seg ${k}" style="flex:${tr[k] / total}" title="${t(k)}: ${tr[k]}">${tr[k]}</span>` : '').join('') +
      `<span class="chain ${s.chain.ok ? 'ok' : 'bad'}">${s.chain.ok ? '🔒 ' + t('chainOk') : '⚠️ ' + t('chainBad')}</span>`;
    const list = $('#contractor-list'); list.innerHTML = '';
    for (const d of s.dues) {
      const b = document.createElement('button'); b.className = 'contractor ' + (d.due > 0 ? 'owed' : 'clear');
      b.innerHTML = `<span class="avatar">${(d.contractor || '?').charAt(0)}</span><span class="c-main"><b>${d.contractor}</b><small>${d.days} ${t('days')} · ${d.last_date}</small></span><span class="c-due">${d.due > 0 ? rupees(d.due) : '✓'}</span><span class="speak">🔊</span>`;
      b.onclick = (e) => { if (e.target.classList.contains('speak')) { e.stopPropagation(); return askAbout(d); } openLedger(d); };
      list.appendChild(b);
    }
    show('home');
  }
  function askAbout(d) {
    const msg = { hi: d.due > 0 ? `${d.contractor} पर ${d.due} रुपये बाकी हैं, ${d.days} दिन का।` : `${d.contractor} पर कुछ बाकी नहीं है।`, mr: d.due > 0 ? `${d.contractor} यांच्याकडे ${d.due} रुपये बाकी आहेत.` : `${d.contractor} यांच्याकडे काही बाकी नाही.`, en: d.due > 0 ? `${d.contractor} owes you ${d.due} rupees for ${d.days} days.` : `${d.contractor} owes you nothing.` }[state.lang];
    speak(msg); toast(msg);
  }
  $('#card-due').onclick = () => { speak(state.summary.speak.total); toast(state.summary.speak.total); };
  $('#card-days').onclick = () => { speak(state.summary.speak.days); toast(state.summary.speak.days); };

  // ---------- ledger ----------
  async function openLedger(d) {
    const r = await api('/api/entries?contractor=' + d.contractor_id);
    $('#ledger-title').textContent = d.contractor;
    $('#ledger-sum').innerHTML = `<div><small>${t('promised')}</small><b>${rupees(d.promised)}</b></div><div><small>${t('paid')} + kharchi</small><b>${rupees(d.paid + d.kharchi)}</b></div><div class="${d.due > 0 ? 'owed' : ''}"><small>${t('due')}</small><b>${rupees(d.due)}</b></div>`;
    const list = $('#ledger-list'); list.innerHTML = '';
    for (const e of r.entries) {
      const div = document.createElement('div'); div.className = 'entry';
      const trust = ['strong', 'medium', 'self', 'conflict'].includes(e.trust) ? `<span class="badge ${e.trust}">${t(e.trust)}</span>` : '';
      const others = e.agree > 0 ? `<span class="badge others">👥 ${e.agree} ${t('others')}</span>` : '';
      div.innerHTML = `<div class="e-top"><b>${e.date}</b>${trust}${others}</div>
        <div class="e-mid">${e.kind === 'payment' ? '💵 ' + rupees(e.paid) : `⏰ ${e.half_day ? '½' : (e.start || '?') + '–' + (e.end || '?')} · 🤝 ${rupees(e.promised)} · 💵 ${rupees(e.paid)}${e.kharchi ? ' · 🍲 ' + rupees(e.kharchi) : ''}`}</div>
        ${e.transcript ? `<div class="e-said">🗣️ “${escapeHtml(e.transcript)}”</div>` : ''}
        <div class="e-hash">🔒 ${e.hash}</div>`;
      if (e.transcript) div.onclick = () => speak(e.transcript);
      list.appendChild(div);
    }
    show('ledger');
  }
  $('#ledger-back').onclick = () => loadHome();
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  // ---------- share ----------
  function openShare() { $('#share-sheet').hidden = false; $('#share-result').hidden = true; }
  $('#share-btn').onclick = () => { speak(t('sendTo')); openShare(); };
  $('#share-close').onclick = () => { $('#share-sheet').hidden = true; };
  $$('.audience button').forEach((b) => {
    b.onclick = async () => {
      $$('.audience button').forEach((x) => x.classList.toggle('sel', x === b));
      const r = await api('/api/shares', { method: 'POST', body: JSON.stringify({ audience: b.dataset.aud }) });
      $('#share-wa').href = r.whatsapp; $('#share-open').href = r.link; $('#share-result').hidden = false;
      speak({ hi: 'रिकॉर्ड तैयार है। व्हाट्सऐप दबाइए।', mr: 'रेकॉर्ड तयार आहे. व्हॉट्सॲप दाबा.', en: 'Your record is ready. Tap WhatsApp.' }[state.lang]);
    };
  });

  // ---------- login ----------
  $$('.lang-card').forEach((b) => {
    b.onclick = () => { setLang(b.dataset.lang); speak({ hi: 'हिंदी', mr: 'मराठी', en: 'English' }[b.dataset.lang]); };
  });
  function setLang(l) {
    state.lang = l; localStorage.setItem('hisaab_lang', l);
    $$('.lang-card').forEach((x) => x.classList.toggle('sel', x.dataset.lang === l));
    applyText();
    if (state.user) api('/api/me/lang', { method: 'POST', body: JSON.stringify({ lang: l }) }).then(loadHome).catch(() => {});
  }
  $('#lang-select').onchange = (e) => setLang(e.target.value);
  $('#demo-worker').onclick = async () => { await api('/api/auth/demo', { method: 'POST', body: '{"as":"worker"}' }); boot(); };
  $('#demo-certifier').onclick = async () => { await api('/api/auth/demo', { method: 'POST', body: '{"as":"certifier"}' }); boot(); };
  $('#login-form').onsubmit = async (e) => {
    e.preventDefault(); const f = new FormData(e.target);
    try { await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ phone: f.get('phone'), pin: f.get('pin') }) }); boot(); }
    catch (err) { $('#login-err').textContent = err.message; }
  };
  $('#signup-btn').onclick = async () => {
    const f = new FormData($('#login-form'));
    try { await api('/api/auth/signup', { method: 'POST', body: JSON.stringify({ phone: f.get('phone'), pin: f.get('pin'), name: f.get('name'), lang: state.lang }) }); boot(); }
    catch (err) { $('#login-err').textContent = err.message; }
  };
  $('#logout').onclick = async () => { await api('/api/auth/logout', { method: 'POST' }); state.user = null; boot(); };
  $('#sheet-type').onsubmit = (e) => { e.preventDefault(); const v = $('#sheet-input').value.trim(); if (v) { $('#sheet-input').value = ''; handleText(v); } };
  $('#type-form').onsubmit =(e) => { e.preventDefault(); const v = $('#type-input').value.trim(); if (v) { $('#type-input').value = ''; handleText(v); } };

  // ---------- certifier home: list isn't needed; they open shared links ----------
  function showCertifierHome() {
    show('login');
    $('#view-login').querySelector('.tag').textContent = 'Logged in as ' + state.user.name + ' (certifier). Open a record link a worker shared with you to review and verify it.';
    $('#demo-worker').hidden = true;
  }

  async function boot() {
    try { state.config = await api('/api/config'); } catch { /* offline */ }
    applyText();
    $$('.lang-card').forEach((x) => x.classList.toggle('sel', x.dataset.lang === state.lang));
    try {
      const me = await api('/api/auth/me');
      state.user = me.user;
      if (me.user.lang && !localStorage.getItem('hisaab_lang')) { state.lang = me.user.lang; applyText(); }
      if (me.user.role === 'certifier') return showCertifierHome();
      $('#demo-worker').hidden = false;
      await loadHome();
    } catch { state.user = null; $('#demo-worker').hidden = false; show('login'); }
  }
  boot();
})();
