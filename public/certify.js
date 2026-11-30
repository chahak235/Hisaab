'use strict';
// Certifier view: what a Gram Sevak / contractor / union sees when a worker shares a record.
(async () => {
  const $ = (s) => document.querySelector(s);
  const token = location.pathname.split('/').pop();
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const AUD = { gram_sevak: 'Gram Sevak', contractor: 'Contractor', union_ngo: 'Union / NGO', labour_office: 'Labour office' };
  const LBL = { strong: '🟢 Strong', medium: '🟡 Medium', self: '⚪ Self-reported', conflict: '🔴 Conflict' };
  $('#print').onclick = () => window.print();

  let r;
  try {
    const res = await fetch('/api/certify/' + encodeURIComponent(token), { credentials: 'same-origin' });
    r = await res.json();
    if (!res.ok) throw new Error(r.error);
  } catch (e) { $('#msg').textContent = 'This record link is not valid or has expired.'; return; }

  $('#msg').hidden = true; $('#rec').hidden = false;
  $('#w-name').textContent = r.worker.name; $('#w-days').textContent = r.days;
  $('#w-range').textContent = r.from ? `${r.from} to ${r.to}` : 'no days yet';
  $('#w-aud').textContent = AUD[r.audience] || r.audience;
  $('#k-days').textContent = r.days;
  $('#k-90').textContent = r.days >= 90 ? 'meets the 90-day requirement (if verified)' : `${90 - r.days} short of 90`;
  for (const k of ['strong', 'medium', 'self', 'conflict']) $('#k-' + k).textContent = r.trust[k];
  $('#k-chain').textContent = r.chain.ok ? '🔒 Intact' : '⚠️ Broken';
  $('#k-chain-d').textContent = r.chain.ok ? `${r.chain.count} entries, no later edits detected` : 'an entry was changed after it was saved';

  $('#t-contractors').innerHTML = r.by_contractor.map((c) => `<tr><td>${esc(c.contractor)}</td><td>${esc(c.site)}</td><td>${c.days}</td><td>${c.first}</td><td>${c.last}</td><td>${c.strong}</td><td>${c.medium}</td><td>${c.self}</td><td>${c.conflict}</td></tr>`).join('');
  $('#t-days').innerHTML = r.entries.map((e) => `<tr class="${e.trust}"><td>${e.date}</td><td>${esc(e.contractor)}</td><td>${e.half_day ? 'half day' : `${e.start || '?'}–${e.end || '?'}`}</td><td>${LBL[e.trust] || e.trust}</td><td>${e.agree} / ${e.disagree}</td><td>${e.geo ? '✓ at site' : '—'}</td><td class="mono">${e.hash}</td></tr>`).join('');

  if (r.verified) { $('#verified').hidden = false; $('#verified').textContent = `✅ Reviewed by ${r.verified.by} on ${r.verified.at.slice(0, 10)}${r.verified.note ? ': ' + r.verified.note : ''}`; }
  if (r.can_verify && !r.verified) {
    $('#verify-box').hidden = false;
    $('#v-btn').onclick = async () => {
      const res = await fetch(location.pathname.replace('/c/', '/api/certify/') + '/verify', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ note: $('#v-note').value }) });
      if (res.ok) location.reload();
    };
  }
})();
