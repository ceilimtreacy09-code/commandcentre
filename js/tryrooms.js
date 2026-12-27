/* Try every room — a scrollable row of rooms on the homepage, each with a 2-minute hands-on trial.
   Made-up entries only. Kept in sessionStorage under cc.demo.rooms.v1 (gone when the tab closes),
   never mixed with real records (cc.rooms.*) and never sent anywhere. No sign-in needed. */
(() => {
  const KEY = 'cc.demo.rooms.v1', LIMIT = 120;   // seconds per room
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
  const eur = n => (n < 0 ? '−' : '') + '€' + Math.abs(n).toLocaleString('en-IE', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  let store = {}; try { store = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch {}
  const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(store)); } catch {} };
  const list = id => (store[id] = Array.isArray(store[id]) ? store[id] : []);

  /* Each room: what it's for, the fields to fill in, how to add an entry, how to show the result. */
  const AREAS = ['Neck', 'Shoulders', 'Upper back', 'Lower back', 'Hips', 'Knees', 'Hands', 'Feet'];
  const HARD = ['Getting up', 'Getting dressed', 'Cooking', 'Sleeping'];
  const R = [
    { id: 'kitchen', name: 'Kitchen', img: 'images/rooms/kitchen.webp', tag: 'Food and nutrition', blurb: 'Log a meal and watch your calories and protein add up against your targets.',
      fields: [['what', 'Meal', 'text', 'e.g. Chicken wrap'], ['kcal', 'Calories', 'number', '450'], ['prot', 'Protein (g)', 'number', '35']],
      add: f => { const k = num(f.kcal), p = num(f.prot); if (!(k > 0) || !(p >= 0)) return 'Add calories and protein as numbers.'; return { what: f.what || 'Meal', k, p }; },
      row: e => `${esc(e.what)} · ${e.k} kcal · ${e.p} g protein`,
      total: L => { const k = L.reduce((a, e) => a + e.k, 0), p = L.reduce((a, e) => a + e.p, 0); return [['Calories', `${k} / 2,000`], ['Protein', `${p} / 150 g`]]; } },
    { id: 'gym', name: 'Gym', img: 'images/rooms/gym.webp', tag: 'Training', blurb: 'Add a set and watch your training volume build up.',
      fields: [['ex', 'Exercise', 'text', 'e.g. Squat'], ['reps', 'Reps', 'number', '8'], ['kg', 'Weight (kg)', 'number', '60']],
      add: f => { const r = num(f.reps), kg = num(f.kg); if (!(r > 0) || !(kg >= 0)) return 'Add reps and weight as numbers.'; return { ex: f.ex || 'Exercise', r, kg }; },
      row: e => `${esc(e.ex)} · ${e.r} × ${e.kg} kg`,
      total: L => [['Sets', L.length], ['Volume', `${L.reduce((a, e) => a + e.r * e.kg, 0).toLocaleString('en-IE')} kg`]] },
    { id: 'bedroom', name: 'Bedroom', img: 'images/rooms/bedroom.webp', tag: 'Sleep', blurb: 'Put in when you went to bed and woke up, and see how long you slept.',
      fields: [['bed', 'Went to bed', 'time', '23:00'], ['wake', 'Woke up', 'time', '07:00']],
      add: f => { if (!/^\d\d:\d\d$/.test(f.bed) || !/^\d\d:\d\d$/.test(f.wake)) return 'Pick both times.'; const m = t => +t.slice(0, 2) * 60 + +t.slice(3); let d = m(f.wake) - m(f.bed); if (d <= 0) d += 1440; return { bed: f.bed, wake: f.wake, h: d / 60 }; },
      row: e => `${e.bed} to ${e.wake} · ${e.h.toFixed(1)} hours`,
      total: L => [['Nights', L.length], ['Average', L.length ? `${(L.reduce((a, e) => a + e.h, 0) / L.length).toFixed(1)} h` : '—']] },
    { id: 'office', name: 'Office', img: 'images/rooms/office.webp', tag: 'Money', blurb: 'Add money in and money out and see what’s left. Try €40 in, then €12 out.',
      fields: [['kind', 'Type', 'select', ['Money in', 'Money out']], ['what', 'What for', 'text', 'e.g. Saturday shift'], ['amt', 'Amount (€)', 'number', '40']],
      add: f => { const a = num(f.amt); if (!(a > 0) || a > 1e6) return 'Enter an amount above €0.'; return { out: f.kind === 'Money out', what: f.what, a }; },
      row: e => `${e.out ? 'Out' : 'In'} · ${eur(e.a)}${e.what ? ' · ' + esc(e.what) : ''}`,
      total: L => { const i = L.filter(e => !e.out).reduce((a, e) => a + e.a, 0), o = L.filter(e => e.out).reduce((a, e) => a + e.a, 0); return [['In', eur(i)], ['Out', eur(o)], ['Left', eur(i - o)]]; } },
    { id: 'journal', name: 'Study', img: 'images/rooms/journal.webp', tag: 'Journal', blurb: 'Write a line about today. The real Study keeps every day so you can look back.',
      fields: [['t', 'What went well today?', 'textarea', 'Write a sentence or two']],
      add: f => { if (!f.t.trim()) return 'Write something first.'; return { t: f.t.trim().slice(0, 400) }; },
      row: e => esc(e.t),
      total: L => [['Entries', L.length], ['Words', L.reduce((a, e) => a + e.t.split(/\s+/).length, 0)]] },
    { id: 'hallway', name: 'Hallway', img: 'images/rooms/hallway.webp', tag: 'Habits', blurb: 'Add a habit, tick it off, and see how much of today is done.',
      fields: [['h', 'Habit', 'text', 'e.g. 10-minute walk']],
      add: f => { if (!f.h.trim()) return 'Name the habit first.'; return { h: f.h.trim().slice(0, 60), done: false }; },
      row: (e, i) => `<label class="tr-chk"><input type="checkbox" data-tick="${i}" ${e.done ? 'checked' : ''}> ${esc(e.h)}</label>`,
      total: L => [['Done today', `${L.filter(e => e.done).length} / ${L.length}`]] },
    { id: 'wellness', name: 'Wellness Centre', img: 'images/site/wellbeing-lounge-900.webp', tag: 'Flare-ups and a GP summary', blurb: 'Log a made-up flare-up, then see the kind of summary you could bring to your GP.',
      fields: [['areas', 'Where', 'chips', AREAS], ['pain', 'Pain level (optional)', 'scale'], ['hard', 'What was harder than usual?', 'chips', HARD]],
      add: f => ({ areas: f.areas, pain: f.pain, hard: f.hard }),
      row: e => `${e.areas.length ? esc(e.areas.join(', ')) : 'No area chosen'}${e.pain != null ? ` · pain ${e.pain}/10` : ''}${e.hard.length ? ' · harder: ' + esc(e.hard.join(', ').toLowerCase()) : ''}`,
      total: L => { const p = L.map(e => e.pain).filter(v => v != null); const areas = {}; L.forEach(e => e.areas.forEach(a => areas[a] = (areas[a] || 0) + 1));
        const top = Object.entries(areas).sort((a, b) => b[1] - a[1]).slice(0, 2).map(a => a[0]).join(', ');
        return [['Flare-ups', L.length], ['Pain recorded', p.length ? (Math.min(...p) === Math.max(...p) ? `${p[0]}/10` : `${Math.min(...p)}–${Math.max(...p)}/10`) : '—'], ['Most often', top || '—']]; },
      note: 'A preview of the GP summary. The real one makes a one-page PDF on your device. It doesn’t diagnose or treat anything and isn’t a substitute for medical advice.' }
  ];

  /* ---------- the scroll row ---------- */
  const row = document.getElementById('trRow');
  if (row) {   // the scroll row is optional: any [data-try] button opens a trial
  row.innerHTML = R.map(r => `<li class="tr-card"><img src="${r.img}" width="320" height="240" loading="lazy" alt="">
    <div class="tr-b"><span class="tr-tag">${r.tag}</span><h3>${r.name}</h3><p>${r.blurb}</p>
    <button type="button" class="tr-go" data-try="${r.id}">Try it free · 2 min<span class="sr"> — ${r.name}</span></button></div></li>`).join('');
  const step = dir => row.scrollBy({ left: dir * (row.querySelector('.tr-card').offsetWidth + 16), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  document.getElementById('trPrev').onclick = () => step(-1);
  document.getElementById('trNext').onclick = () => step(1);
  const syncBtns = () => { document.getElementById('trPrev').disabled = row.scrollLeft < 4; document.getElementById('trNext').disabled = row.scrollLeft + row.clientWidth > row.scrollWidth - 4; };
  row.addEventListener('scroll', syncBtns, { passive: true }); addEventListener('resize', syncBtns); syncBtns();
  }

  /* ---------- the trial dialog ---------- */
  const dlg = document.getElementById('trDlg'), body = document.getElementById('trBody');
  let cur = null, left = {}, tick = 0, opener = null, draft = {};
  const clock = () => { const s = Math.max(0, left[cur.id]); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const paint = () => {
    const r = cur, L = list(r.id), over = left[r.id] <= 0;
    const field = ([k, label, type, opt]) => {
      if (type === 'select') return `<label class="fl">${label}<select data-f="${k}">${opt.map(o => `<option${draft[k] === o ? ' selected' : ''}>${o}</option>`).join('')}</select></label>`;
      if (type === 'textarea') return `<label class="fl">${label}<textarea data-f="${k}" rows="3" placeholder="${opt}">${esc(draft[k] || '')}</textarea></label>`;
      if (type === 'chips') return `<fieldset class="fl"><legend>${label}</legend><div class="tr-chips">${opt.map(o => `<button type="button" data-chip="${k}" data-v="${o}" aria-pressed="${(draft[k] || []).includes(o)}">${o}</button>`).join('')}</div></fieldset>`;
      if (type === 'scale') return `<fieldset class="fl"><legend>${label}</legend><div class="tr-scale">${Array.from({ length: 11 }, (_, i) => `<button type="button" data-scale="${k}" data-v="${i}" aria-pressed="${draft[k] === i}" aria-label="${i} out of 10">${i}</button>`).join('')}</div></fieldset>`;
      return `<label class="fl">${label}<input data-f="${k}" type="${type}" ${type === 'number' ? 'inputmode="decimal" min="0" step="any"' : ''} placeholder="${opt}" value="${esc(draft[k] || '')}"></label>`;
    };
    body.innerHTML = `<div class="dh"><img src="${r.img}" width="72" height="72" alt=""><div><span class="lab">Free trial · made-up entries · no sign-in</span><h3 id="trT">${r.name}</h3></div>
        <span class="tr-clock" aria-live="off" title="Time left in this trial">${over ? 'Time’s up' : clock() + ' left'}</span></div>
      <p class="intro">${r.blurb}</p>
      <div class="tot" aria-live="polite">${r.total(L).map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      ${over ? `<div class="tr-end"><h4>That’s your 2-minute taste of the ${r.name}.</h4><p>Members get the full room, saved on their device. Prices start low and checkout isn’t open yet.</p>
          <div class="tr-acts"><a class="btn" href="paywall.html">See membership</a><button type="button" class="btn ghost" data-next>Try another room</button><button type="button" class="btn ghost" data-again>Start this room again</button></div></div>`
        : `<form id="trForm" novalidate>${r.fields.map(field).join('')}<button class="add" type="submit">Add</button></form><p class="err" id="trErr" role="alert"></p>`}
      ${L.length ? `<ul class="tr-list">${L.map((e, i) => `<li>${r.row(e, i)}</li>`).join('')}</ul>` : `<p class="fine">Nothing added yet.</p>`}
      ${r.note ? `<p class="fine">${r.note}</p>` : ''}
      <div class="df"><p class="fine">Trial entries stay in this browser tab only and disappear when you close it. They never touch real records.</p>
        <span style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn ghost" data-reset>Reset</button><button type="button" class="btn" data-close>Close</button></span></div>`;
  };
  const open = (id, from) => {
    cur = R.find(r => r.id === id); opener = from || opener; draft = {};
    if (left[id] == null) left[id] = LIMIT;
    paint(); if (!dlg.open) dlg.showModal();
    const f = body.querySelector('[data-f], [data-chip]'); (f || body.querySelector('[data-close]')).focus();
    clearInterval(tick);
    tick = setInterval(() => { if (!dlg.open) return; left[cur.id]--; const c = body.querySelector('.tr-clock');
      if (left[cur.id] <= 0) { clearInterval(tick); paint(); body.querySelector('.tr-end .btn')?.focus(); } else if (c) c.textContent = clock() + ' left'; }, 1000);
  };
  dlg.addEventListener('close', () => { clearInterval(tick); opener && opener.focus(); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-try]'); if (b) open(b.dataset.try, b); });
  body.addEventListener('input', e => { const k = e.target.dataset.f; if (k) draft[k] = e.target.value; });
  body.addEventListener('change', e => { const k = e.target.dataset.f; if (k) draft[k] = e.target.value;
    if (e.target.dataset.tick != null) { list(cur.id)[+e.target.dataset.tick].done = e.target.checked; keep(); paint(); } });
  body.addEventListener('click', e => {
    const t = e.target, c = t.closest('[data-chip]'), s = t.closest('[data-scale]');
    if (c) { const k = c.dataset.chip, a = draft[k] = draft[k] || [], i = a.indexOf(c.dataset.v); i > -1 ? a.splice(i, 1) : a.push(c.dataset.v); c.setAttribute('aria-pressed', i < 0); return; }
    if (s) { const k = s.dataset.scale, v = +s.dataset.v; draft[k] = draft[k] === v ? null : v; body.querySelectorAll(`[data-scale="${k}"]`).forEach(x => x.setAttribute('aria-pressed', +x.dataset.v === draft[k])); return; }
    if (t.closest('[data-close]')) return dlg.close();
    if (t.closest('[data-reset]')) { store[cur.id] = []; keep(); left[cur.id] = LIMIT; draft = {}; return open(cur.id); }
    if (t.closest('[data-again]')) { left[cur.id] = LIMIT; return open(cur.id); }
    if (t.closest('[data-next]')) { const i = R.indexOf(cur); return open(R[(i + 1) % R.length].id); }
  });
  body.addEventListener('submit', e => {
    e.preventDefault(); if (left[cur.id] <= 0) return;
    const f = {}; cur.fields.forEach(([k, , type, opt]) => f[k] = type === 'chips' ? (draft[k] || []) : type === 'scale' ? (draft[k] ?? null) : type === 'select' ? (draft[k] || opt[0]) : (draft[k] || '').trim());
    const out = cur.add(f);
    if (typeof out === 'string') { body.querySelector('#trErr').textContent = out; return; }
    list(cur.id).push(out); keep(); draft = {}; paint();
    (body.querySelector('[data-f], [data-chip]') || body.querySelector('[data-close]')).focus();
  });
})();
