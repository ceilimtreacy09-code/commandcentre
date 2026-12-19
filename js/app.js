/* Command Centre 2.0 — your day, room by room.
   Plain JS, no build step. All data lives in localStorage under KEY. */
(() => {
'use strict';

/* ================= Config ================= */
const KEY = 'cc.rooms.v1';
const TARGET = { kcal: 2000, prot: 180, water: 3, sleep: 7, save: 1000 };

/* ================= Data ================= */
const fresh = () => ({
  theme: 'dark',
  sessions: [], runs: [], sets: [],
  bench: {
    pu:   { name: 'Pull-ups',        goal: 12,      cur: null },
    push: { name: 'Push-ups, 2 min', goal: 50,      cur: null },
    sit:  { name: 'Sit-ups, 2 min',  goal: 50,      cur: null },
    run:  { name: '3.2 km run',      goal: '14:00', cur: null, time: true }
  },
  meals: [], water: {},
  sleep: {},                       // { 'YYYY-MM-DD': { h, energy } }
  tx: [], nospend: {},
  trades: [], notrade: {},
  habits: [
    { id: 'h1', name: 'Train', done: [] },
    { id: 'h2', name: 'Read 10 pages', done: [] },
    { id: 'h3', name: 'Phone away by 10 pm', done: [] }
  ]
});
let S;
try { S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch { S = fresh(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

/* ================= Helpers ================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const pad = n => String(n).padStart(2, '0');
const dk = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const K = dk();
const MONTH = K.slice(0, 7);
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sec = t => { if (!t) return null; const [m, s] = String(t).split(':').map(Number); return isNaN(m) ? null : m * 60 + (s || 0); };
const mmss = x => `${Math.floor(x / 60)}:${pad(Math.round(x % 60))}`;
const fmt = n => Math.round(n).toLocaleString('en-IE');
const eur = n => (n < 0 ? '−' : '') + '€' + Math.abs(n).toLocaleString('en-IE', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const pct = (a, b) => b ? Math.min(100, Math.round(a / b * 100)) : 0;
const last7 = () => Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
const shortDate = t => new Date(t).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' });
const wd = d => d.toLocaleDateString('en-IE', { weekday: 'short' });
let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 1700); };
const TICK = '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2"><path d="M2.5 6.5l2.5 2.5 4.5-6"/></svg>';

/* ================= Derived ================= */
const protOn = k => S.meals.filter(m => m.day === k).reduce((a, m) => a + m.prot, 0);
const kcalOn = k => S.meals.filter(m => m.day === k).reduce((a, m) => a + m.kcal, 0);
const sleepOn = k => S.sleep[k] || {};
const monthTx = () => S.tx.filter(t => t.day.startsWith(MONTH));
const sumTx = (list, kind) => list.filter(t => t.kind === kind).reduce((a, t) => a + t.amt, 0);
const trainedMins = k => S.sessions.filter(s => s.day === k).reduce((a, s) => a + s.mins, 0) + S.runs.filter(r => r.day === k).reduce((a, r) => a + Math.round(sec(r.time) / 60), 0);
const streak = h => { let s = 0; for (let t = new Date(); ; t.setDate(t.getDate() - 1)) { const k = dk(t); if (h.done.includes(k)) s++; else if (k !== K) break; if (s > 365) break; } return s; };

/* ================= Rooms ================= */
const ROOMS = [
  { id: 'kitchen', n: '01', name: 'Kitchen', sec: 'Fuel', alt: 'Kitchen with fridge, counter and a table set with chicken and rice' },
  { id: 'gym', n: '02', name: 'Gym', sec: 'Training', alt: 'Home gym with pull-up bar, bench, dumbbells and running shoes' },
  { id: 'bedroom', n: '03', name: 'Bedroom', sec: 'Sleep', alt: 'Bedroom with low oak bed, bedside clock and a glass of water' },
  { id: 'office', n: '04', name: 'Office', sec: 'Money', alt: 'Office with oak desk, closed laptop, coin jar and binders' },
  { id: 'trading', n: '05', name: 'Trading room', sec: 'Journal', alt: 'Trading desk with two monitors, an open notebook and a wall clock' },
  { id: 'hallway', n: '06', name: 'Hallway', sec: 'Habits', alt: 'Hallway with coat hook, mirror, key bowl and a wall calendar' }
];

/* Hotspots: x / y are % of the image. */
const SPOTS = {
  kitchen: [
    { id: 'fridge', x: 85, y: 50, label: 'Add a meal' },
    { id: 'shaker', x: 71, y: 45, label: 'Protein shake' },
    { id: 'glass',  x: 56, y: 59, label: 'Water' }
  ],
  gym: [
    { id: 'bar',   x: 52, y: 20, label: 'Pull-up bar' },
    { id: 'bench', x: 49, y: 55, label: 'Log a session' },
    { id: 'board', x: 84, y: 42, label: 'Benchmarks' },
    { id: 'shoes', x: 88, y: 70, label: 'Log a run' }
  ],
  bedroom: [
    { id: 'clock', x: 12, y: 57, label: 'Sleep' },
    { id: 'bed',   x: 55, y: 58, label: 'Energy' }
  ],
  office: [
    { id: 'laptop',  x: 56, y: 51, label: 'Add a transaction' },
    { id: 'jar',     x: 71, y: 49, label: 'Savings' },
    { id: 'binders', x: 52, y: 27, label: 'Month summary' }
  ],
  trading: [
    { id: 'monitors', x: 63, y: 40, label: 'Log a trade' },
    { id: 'notebook', x: 55, y: 56, label: 'Trade history' },
    { id: 'tclock',   x: 80, y: 29, label: 'No-trade day' }
  ],
  hallway: [
    { id: 'keys',     x: 69, y: 53, label: 'Today’s habits' },
    { id: 'calendar', x: 83, y: 38, label: 'Last 7 days' },
    { id: 'mirror',   x: 65, y: 33, label: 'Edit habits' }
  ]
};

/* What counts as "handled" today: this drives the lights. */
const HANDLED = {
  kitchen: () => protOn(K) >= TARGET.prot,
  gym:     () => trainedMins(K) > 0,
  bedroom: () => (sleepOn(K).h || 0) >= TARGET.sleep,
  office:  () => S.tx.some(t => t.day === K) || !!S.nospend[K],
  trading: () => S.trades.some(t => t.day === K) || !!S.notrade[K],
  hallway: () => S.habits.length > 0 && S.habits.every(h => h.done.includes(K))
};

/* One live number per room, shown in the dock. */
const LIVE = {
  kitchen: () => `${fmt(protOn(K))} / ${TARGET.prot} g`,
  gym:     () => `${last7().filter(d => trainedMins(dk(d)) > 0).length}/7 this week`,
  bedroom: () => sleepOn(K).h != null ? `${sleepOn(K).h} h` : 'No sleep logged',
  office:  () => { const m = monthTx(); return `${eur(sumTx(m, 'in') - sumTx(m, 'out'))} this month`; },
  trading: () => { const r = S.trades.reduce((a, t) => a + t.r, 0); return `${r > 0 ? '+' : ''}${r.toFixed(1)}R total`; },
  hallway: () => `${S.habits.filter(h => h.done.includes(K)).length}/${S.habits.length} done`
};

let room = 'gym', spot = null;

/* ================= Components ================= */
const DOTS = 11;
const pill = ({ id, min, max, step, value, fmt: f, label, ticks }) => `
  <div><div class="sl-top"><label for="${id}" class="sub">${label}</label><output class="num" id="o-${id}">${f(value)}</output></div>
  <div class="pill"><div class="fill"></div><div class="dots" aria-hidden="true">${'<i></i>'.repeat(DOTS)}</div>
  <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"></div>
  <div class="ticks num"><span>${ticks[0]}</span><span>${ticks[1]}</span><span>${ticks[2]}</span></div></div>`;

function wirePill(id, f, onInput) {
  const el = $('#' + id); if (!el) return;
  const paint = () => {
    const fr = (el.value - el.min) / (el.max - el.min), p = el.closest('.pill');
    p.style.setProperty('--f', fr);
    const w = p.clientWidth || 300, fx = 34 + (w - 34) * fr, inner = w - 34;
    p.querySelectorAll('.dots i').forEach((d, i) => { const x = 17 + inner * i / (DOTS - 1); d.className = x > fx - 24 && x < fx + 2 ? 'hide' : x < fx ? 'on' : ''; });
    $('#o-' + id).innerHTML = f(+el.value);
    el.setAttribute('aria-valuetext', $('#o-' + id).textContent);
  };
  el.addEventListener('input', () => { paint(); onInput && onInput(+el.value); });
  requestAnimationFrame(paint);
}

const head = (lbl, title, sub) => `<div class="lbl">${lbl}</div><h1>${title}</h1><p class="sub">${sub}</p>`;
const stats = items => `<div class="stats">${items.map(([l, v]) => `<div><div class="lbl">${l}</div><div class="v num">${v}</div></div>`).join('')}</div>`;
const block = (title, body, note = '') => `<div class="block"><div class="bh"><h2>${title}</h2><span class="sub">${note}</span></div>${body}</div>`;
const empty = t => `<li class="empty">${t}</li>`;
const seg = (id, opts, sel = 0) => `<div class="seg" id="${id}">${opts.map((o, i) => `<button type="button" data-v="${o.v ?? o}" aria-pressed="${i === sel}">${o.t ?? o}</button>`).join('')}</div>`;
const segVal = id => $(`#${id} [aria-pressed="true"]`).dataset.v;
const wireSeg = id => $$(`#${id} button`).forEach(b => b.onclick = () => $$(`#${id} button`).forEach(x => x.setAttribute('aria-pressed', x === b)));
const toggle = (id, label, on) => `<button class="toggle" id="${id}" aria-pressed="${!!on}"><span>${label}</span><span class="sw" aria-hidden="true"></span></button>`;
const del = (kind, id) => `<button class="x" data-del="${kind}" data-id="${id}" aria-label="Remove">×</button>`;
const bars = (data, target) => {
  const max = Math.max(target || 0, ...data.map(d => d.v), 1);
  return `<div class="bars">${data.map(d => `<div title="${fmt(d.v)}"><i class="${target && d.v >= target ? 'hit' : ''}" style="height:${Math.max(3, Math.round(d.v / max * 62))}px"></i><span>${d.x}</span></div>`).join('')}</div>`;
};
function lineChart(values, f) {
  if (values.length < 2) return '<p class="empty">Log two trades to see the curve.</p>';
  const W = 320, H = 120, P = 6, min = Math.min(0, ...values), max = Math.max(0, ...values), span = (max - min) || 1;
  const x = i => P + i * (W - 2 * P) / (values.length - 1), y = v => H - 16 - (v - min) / span * (H - 32);
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Equity curve">
    <line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}"/>
    <polyline vector-effect="non-scaling-stroke" points="${values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/>
    <text x="${W - P}" y="12" text-anchor="end">${f(max)}</text><text x="${W - P}" y="${H - 2}" text-anchor="end">${f(min)}</text></svg>`;
}

/* ================= Views ================= */
/* Each view returns HTML. Its optional wire() hooks up events after render. */
const V = {
  /* ---------- 01 Kitchen ---------- */
  kitchen: {
    html() {
      const k = kcalOn(K), p = protOn(K), w = S.water[K] || 0, meals = S.meals.filter(m => m.day === K);
      return head('01 · Kitchen · Fuel', 'Eat.', p >= TARGET.prot ? 'Protein done. Kitchen’s lit.' : `${fmt(TARGET.prot - p)} g protein to go today.`) +
        stats([['Calories', `${fmt(k)}<small>/${fmt(TARGET.kcal)}</small>`], ['Protein', `${fmt(p)}<small>g</small>`], ['Water', `${w}<small>L</small>`]]) +
        block('Today', `<ul>${meals.length ? meals.map(m => `<li class="row"><span>${esc(m.name)}</span><span class="r num"><span>${fmt(m.kcal)} kcal</span><span>${fmt(m.prot)} g</span>${del('meal', m.id)}</span></li>`).join('') : empty('Nothing logged. Open the fridge.')}</ul>`) +
        block('Protein, last 7 days', bars(last7().map(d => ({ x: wd(d)[0], v: protOn(dk(d)) })), TARGET.prot), 'Solid hit target');
    }
  },
  fridge: {
    html: () => head('01 · Kitchen · Fridge', 'Add a meal.', 'Rough numbers beat no numbers.') +
      `<div class="block gap"><input class="field" id="mName" placeholder="What did you eat?">
       <div class="two"><input class="field num" id="mKcal" type="number" min="0" max="5000" placeholder="kcal"><input class="field num" id="mProt" type="number" min="0" max="400" placeholder="Protein g"></div>
       <button class="btn" id="addMeal">Add meal</button></div>`,
    wire() {
      $('#addMeal').onclick = () => {
        const name = $('#mName').value.trim(), kcal = +$('#mKcal').value || 0, prot = +$('#mProt').value || 0;
        if (!name) return toast('Name the meal first');
        S.meals.push({ id: uid(), day: K, at: Date.now(), name, kcal, prot }); commit('Meal added'); go(null);
      };
    }
  },
  shaker: {
    html: () => head('01 · Kitchen · Shaker', 'Protein shake.', 'Slide to the scoop you took.') +
      `<div class="block gap">${pill({ id: 'shk', min: 0, max: 60, step: 5, value: 30, fmt: v => `${v}<small>g</small>`, label: 'Protein', ticks: ['0', '30', '60 g'] })}
       <button class="btn" id="addShake">Add shake</button></div>`,
    wire() {
      wirePill('shk', v => `${v}<small>g</small>`);
      $('#addShake').onclick = () => { const p = +$('#shk').value; if (!p) return; S.meals.push({ id: uid(), day: K, at: Date.now(), name: 'Protein shake', kcal: Math.round(p * 4.2), prot: p }); commit(`+${p} g protein`); go(null); };
    }
  },
  glass: {
    html: () => head('01 · Kitchen · Glass', 'Water.', `Target ${TARGET.water} L. Drag to today’s total.`) +
      `<div class="block">${pill({ id: 'wat', min: 0, max: 5, step: 0.25, value: S.water[K] || 0, fmt: v => `${v}<small>L</small>`, label: 'Today', ticks: ['0', '2.5', '5 L'] })}</div>`,
    wire() { wirePill('wat', v => `${v}<small>L</small>`, v => { S.water[K] = v; commit(); }); }
  },

  /* ---------- 02 Gym ---------- */
  gym: {
    html() {
      let n = 0, mins = 0;
      const strip = last7().map(d => { const k = dk(d), m = trainedMins(k); if (m) { n++; mins += m; }
        return `<div class="day ${m ? 'on' : ''} ${k === K ? 'today' : ''}"><div class="d">${wd(d)}</div><div class="n num">${d.getDate()}</div><div class="m num">${m ? m + 'm' : ''}</div></div>`; }).join('');
      const recent = [...S.sessions.map(s => ({ ...s, kind: 'session' })), ...S.runs.map(r => ({ ...r, kind: 'run' }))].sort((a, b) => b.at - a.at).slice(0, 6);
      const pu = S.sets.filter(s => s.day === K).reduce((a, s) => a + s.reps, 0);
      return head('02 · Gym · Training', 'Train.', HANDLED.gym() ? 'Today’s handled. Gym’s lit.' : 'Tap something in the room to log it.') +
        stats([['This week', `${n}<small>/7</small>`], ['Minutes', mins], ['Pull-ups', pu]]) +
        block('Last 7 days', `<div class="week">${strip}</div>`) +
        block('Recent', `<ul>${recent.length ? recent.map(r => `<li class="row"><span>${r.kind === 'session' ? esc(r.type) : 'Run'}</span><span class="r num"><span>${r.kind === 'session' ? r.mins + ' min' : `${r.km} km · ${r.time}`}</span><span>${shortDate(r.at)}</span>${del(r.kind, r.id)}</span></li>`).join('') : empty('Nothing logged yet. Start with the bench.')}</ul>`);
    }
  },
  bench: {
    html: () => head('02 · Gym · Bench', 'Log a session.', 'What did you train, and for how long?') +
      `<div class="block gap">${seg('type', ['Upper', 'Lower', 'Conditioning', 'Mobility'])}
       ${pill({ id: 'mins', min: 0, max: 120, step: 5, value: 45, fmt: v => v ? `${v}<small>min</small>` : '—', label: 'Duration', ticks: ['0', '60', '120 min'] })}
       <input class="field" id="note" placeholder="Notes, e.g. bench 4×8 at 60 kg">
       <button class="btn" id="logSession">Log session</button></div>`,
    wire() {
      wireSeg('type'); wirePill('mins', v => v ? `${v}<small>min</small>` : '—');
      $('#logSession').onclick = () => { const mins = +$('#mins').value; if (!mins) return toast('Set a duration first');
        S.sessions.push({ id: uid(), day: K, at: Date.now(), type: segVal('type'), mins, note: $('#note').value.trim() }); commit('Session logged'); go(null); };
    }
  },
  bar: {
    html() {
      const today = S.sets.filter(s => s.day === K), tot = today.reduce((a, s) => a + s.reps, 0);
      return head('02 · Gym · Pull-up bar', 'Pull-ups.', `${tot} reps across ${today.length} ${today.length === 1 ? 'set' : 'sets'} today. Best: ${S.bench.pu.cur ?? '—'}`) +
        `<div class="block gap">${pill({ id: 'reps', min: 0, max: 20, step: 1, value: 8, fmt: v => `${v}<small>reps</small>`, label: 'This set', ticks: ['0', '10', '20'] })}
         <button class="btn" id="addSet">Add set</button></div>` +
        block('Today’s sets', `<ul>${today.length ? today.map((s, i) => `<li class="row"><span>Set ${i + 1}</span><span class="r num"><span>${s.reps} reps</span>${del('set', s.id)}</span></li>`).join('') : empty('No sets yet.')}</ul>`);
    },
    wire() {
      wirePill('reps', v => `${v}<small>reps</small>`);
      $('#addSet').onclick = () => { const reps = +$('#reps').value; if (!reps) return;
        S.sets.push({ id: uid(), day: K, reps });
        if (S.bench.pu.cur == null || reps > S.bench.pu.cur) { S.bench.pu.cur = reps; toast(`New best: ${reps}`); } else toast(`Set added · ${reps}`);
        commit(); renderPanel(); };
    }
  },
  board: {
    html: () => head('02 · Gym · Board', 'Benchmarks.', 'Current best against the target. Edit any number.') +
      `<div class="block">${Object.entries(S.bench).map(([k, b]) => {
        let p = 0; if (b.cur != null && b.cur !== '') p = b.time ? Math.min(100, Math.round(sec(b.goal) / sec(b.cur) * 100)) : pct(b.cur, b.goal);
        return `<div class="bench"><div class="t"><span>${b.name}</span><span class="sub num">goal ${b.goal}</span><input class="field num" data-bench="${k}" value="${esc(b.cur ?? '')}" placeholder="${b.time ? 'mm:ss' : '—'}" aria-label="${b.name} current best"></div><div class="bar"><span style="width:${p}%"></span></div></div>`; }).join('')}</div>`
  },
  shoes: {
    html: () => head('02 · Gym · Shoes', 'Log a run.', 'Distance and time. Pace works itself out.') +
      `<div class="block gap">${pill({ id: 'km', min: 0, max: 10, step: 0.2, value: 3.2, fmt: v => `${v.toFixed(1)}<small>km</small>`, label: 'Distance', ticks: ['0', '5', '10 km'] })}
       <input class="field num" id="rtime" placeholder="Time, mm:ss" inputmode="numeric">
       <p class="sub num" id="pace">Pace —</p>
       <button class="btn" id="logRun">Log run</button></div>`,
    wire() {
      const upd = () => { const t = sec($('#rtime').value), km = +$('#km').value; $('#pace').textContent = t && km ? `Pace ${mmss(t / km)} /km` : 'Pace —'; };
      wirePill('km', v => `${v.toFixed(1)}<small>km</small>`, upd); $('#rtime').oninput = upd;
      $('#logRun').onclick = () => { const t = $('#rtime').value.trim(), km = +$('#km').value;
        if (!/^\d{1,3}:\d{2}$/.test(t) || !km) return toast('Add a distance and a time like 14:36');
        S.runs.push({ id: uid(), day: K, at: Date.now(), km: km.toFixed(1), time: t });
        if (Math.abs(km - 3.2) < .05 && (!S.bench.run.cur || sec(t) < sec(S.bench.run.cur))) { S.bench.run.cur = t; toast('New 3.2 km best'); } else toast('Run logged');
        commit(); go(null); };
    }
  },

  /* ---------- 03 Bedroom ---------- */
  bedroom: {
    html() {
      const s = sleepOn(K), days = last7();
      const avg = days.map(d => sleepOn(dk(d)).h).filter(v => v != null);
      return head('03 · Bedroom · Sleep', 'Rest.', HANDLED.bedroom() ? 'Seven hours banked. Bedroom’s lit.' : `Aim for ${TARGET.sleep} h. Tap the clock to log last night.`) +
        stats([['Last night', s.h != null ? `${s.h}<small>h</small>` : '—'], ['Energy', s.energy != null ? `${s.energy}<small>/10</small>` : '—'], ['7-day avg', avg.length ? `${(avg.reduce((a, b) => a + b, 0) / avg.length).toFixed(1)}<small>h</small>` : '—']]) +
        block('Sleep, last 7 days', bars(days.map(d => ({ x: wd(d)[0], v: sleepOn(dk(d)).h || 0 })), TARGET.sleep), `Solid = ${TARGET.sleep} h+`);
    }
  },
  clock: {
    html: () => head('03 · Bedroom · Clock', 'Last night.', 'How many hours did you actually sleep?') +
      `<div class="block">${pill({ id: 'slp', min: 0, max: 12, step: 0.5, value: sleepOn(K).h ?? 7, fmt: v => `${v}<small>h</small>`, label: 'Sleep', ticks: ['0', '6', '12 h'] })}</div>
       <div class="block"><button class="btn" id="saveSleep">Save</button></div>`,
    wire() { wirePill('slp', v => `${v}<small>h</small>`);
      $('#saveSleep').onclick = () => { S.sleep[K] = { ...sleepOn(K), h: +$('#slp').value }; commit('Sleep saved'); go(null); }; }
  },
  bed: {
    html: () => head('03 · Bedroom · Bed', 'Energy.', 'Honest check-in. How do you feel right now?') +
      `<div class="block">${pill({ id: 'nrg', min: 1, max: 10, step: 1, value: sleepOn(K).energy ?? 6, fmt: v => `${v}<small>/10</small>`, label: 'Energy', ticks: ['1', '5', '10'] })}</div>
       <div class="block"><button class="btn" id="saveEnergy">Save</button></div>`,
    wire() { wirePill('nrg', v => `${v}<small>/10</small>`);
      $('#saveEnergy').onclick = () => { S.sleep[K] = { ...sleepOn(K), energy: +$('#nrg').value }; commit('Energy saved'); go(null); }; }
  },

  /* ---------- 04 Office ---------- */
  office: {
    html() {
      const m = monthTx(), today = S.tx.filter(t => t.day === K);
      return head('04 · Office · Money', 'Count it.', HANDLED.office() ? 'Today’s money is logged. Office is lit.' : 'Log anything that moved today, or mark a no-spend day.') +
        stats([['In', eur(sumTx(m, 'in'))], ['Out', eur(sumTx(m, 'out'))], ['Saved', eur(sumTx(m, 'save'))]]) +
        `<div class="block">${toggle('noSpend', 'No-spend day', S.nospend[K])}</div>` +
        block('This month', `<ul>${m.length ? [...m].reverse().slice(0, 8).map(t => `<li class="row"><span>${esc(t.note || { in: 'Income', out: 'Spending', save: 'Savings' }[t.kind])}</span><span class="r num"><span>${shortDate(t.at)}</span><span class="${t.kind === 'out' ? 'neg' : 'pos'}">${t.kind === 'out' ? '−' : '+'}${eur(t.amt)}</span>${del('tx', t.id)}</span></li>`).join('') : empty('Nothing yet this month.')}</ul>`) +
        (today.length ? '' : '');
    },
    wire() { $('#noSpend').onclick = () => { S.nospend[K] = !S.nospend[K]; commit(S.nospend[K] ? 'No-spend day' : 'Unmarked'); renderPanel(); }; }
  },
  laptop: {
    html: () => head('04 · Office · Laptop', 'Add a transaction.', 'Money in or out. Note what it was for.') +
      `<div class="block gap">${seg('kind', [{ v: 'out', t: 'Spent' }, { v: 'in', t: 'Earned' }])}
       <input class="field num" id="amt" type="number" step="0.01" min="0.01" placeholder="€ amount">
       <input class="field" id="txNote" placeholder="What for? e.g. lunch, website job">
       <button class="btn" id="addTx">Add</button></div>`,
    wire() { wireSeg('kind');
      $('#addTx').onclick = () => { const amt = +$('#amt').value; if (!(amt > 0)) return toast('Enter an amount');
        S.tx.push({ id: uid(), day: K, at: Date.now(), kind: segVal('kind'), amt: +amt.toFixed(2), note: $('#txNote').value.trim() }); commit('Added'); go(null); }; }
  },
  jar: {
    html() {
      const saved = S.tx.filter(t => t.kind === 'save').reduce((a, t) => a + t.amt, 0);
      return head('04 · Office · Jar', 'Savings.', `${eur(saved)} of ${eur(TARGET.save)} goal.`) +
        `<div class="block"><div class="bar"><span style="width:${pct(saved, TARGET.save)}%"></span></div></div>
         <div class="block gap"><input class="field num" id="saveAmt" type="number" step="0.01" min="0.01" placeholder="€ put away">
         <button class="btn" id="addSave">Put it in the jar</button></div>`;
    },
    wire() { $('#addSave').onclick = () => { const amt = +$('#saveAmt').value; if (!(amt > 0)) return toast('Enter an amount');
      S.tx.push({ id: uid(), day: K, at: Date.now(), kind: 'save', amt: +amt.toFixed(2), note: 'Savings' }); commit(`+${eur(amt)} saved`); renderPanel(); }; }
  },
  binders: {
    html() {
      const m = monthTx().filter(t => t.kind === 'out'), cats = {};
      m.forEach(t => { const c = (t.note || 'other').trim().split(/\s+/)[0].toLowerCase(); cats[c] = (cats[c] || 0) + t.amt; });
      const list = Object.entries(cats).sort((a, b) => b[1] - a[1]);
      return head('04 · Office · Binders', 'This month.', 'Spending grouped by the first word of each note.') +
        block('Where it went', `<ul>${list.length ? list.map(([c, v]) => `<li class="row" style="flex-wrap:wrap"><span style="text-transform:capitalize">${esc(c)}</span><span class="r num">${eur(v)}</span><div class="bar" style="width:100%;margin-top:6px"><span style="width:${pct(v, list[0][1])}%"></span></div></li>`).join('') : empty('No spending logged this month.')}</ul>`);
    }
  },

  /* ---------- 05 Trading room ---------- */
  trading: {
    html() {
      const t = S.trades, w = t.filter(x => x.r > 0).length, tot = t.reduce((a, x) => a + x.r, 0);
      let c = 0;
      return head('05 · Trading room · Journal', 'Trade honest.', HANDLED.trading() ? 'Journal’s done for today.' : 'Log every trade in R, or mark a no-trade day.') +
        stats([['Trades', t.length], ['Win rate', t.length ? Math.round(w / t.length * 100) + '%' : '—'], ['Total', `${tot > 0 ? '+' : ''}${tot.toFixed(1)}<small>R</small>`]]) +
        block('Equity curve', lineChart([0, ...t.map(x => (c += x.r))], v => v.toFixed(1) + 'R'), 'Cumulative R');
    }
  },
  monitors: {
    html: () => head('05 · Trading room · Monitors', 'Log a trade.', 'Result in R, so size doesn’t hide the truth.') +
      `<div class="block gap"><div class="two"><input class="field" id="sym" placeholder="Market, e.g. EURUSD">${seg('side', ['Long', 'Short'])}</div>
       ${pill({ id: 'rr', min: -3, max: 5, step: 0.25, value: 0, fmt: v => `${v > 0 ? '+' : ''}${v}<small>R</small>`, label: 'Result', ticks: ['−3R', '+1R', '+5R'] })}
       <input class="field" id="why" placeholder="Why did you take it?">
       <button class="btn" id="addTrade">Log trade</button></div>`,
    wire() { wireSeg('side'); wirePill('rr', v => `${v > 0 ? '+' : ''}${v}<small>R</small>`);
      $('#addTrade').onclick = () => { const sym = $('#sym').value.trim().toUpperCase(); if (!sym) return toast('Add the market');
        const r = +$('#rr').value; S.trades.push({ id: uid(), day: K, at: Date.now(), sym, side: segVal('side'), r, note: $('#why').value.trim() });
        commit(`${sym} ${r > 0 ? '+' : ''}${r}R`); go(null); }; }
  },
  notebook: {
    html: () => head('05 · Trading room · Notebook', 'History.', 'Every trade, newest first.') +
      `<div class="block"><ul>${S.trades.length ? [...S.trades].reverse().map(t => `<li class="row"><span class="num">${esc(t.sym)}</span><span class="sub">${t.side}${t.note ? ' · ' + esc(t.note) : ''}</span><span class="r num"><span>${shortDate(t.at)}</span><span class="${t.r > 0 ? 'pos' : 'neg'}">${t.r > 0 ? '+' : ''}${t.r}R</span>${del('trade', t.id)}</span></li>`).join('') : empty('No trades yet.')}</ul></div>`
  },
  tclock: {
    html: () => head('05 · Trading room · Clock', 'No-trade day.', 'Sitting on your hands is a position. Mark it so the journal stays honest.') +
      `<div class="block">${toggle('noTrade', 'No trades today', S.notrade[K])}</div>`,
    wire() { $('#noTrade').onclick = () => { S.notrade[K] = !S.notrade[K]; commit(S.notrade[K] ? 'Marked no-trade day' : 'Unmarked'); renderPanel(); }; }
  },

  /* ---------- 06 Hallway ---------- */
  hallway: {
    html() {
      const done = S.habits.filter(h => h.done.includes(K)).length, best = Math.max(0, ...S.habits.map(streak));
      return head('06 · Hallway · Habits', 'Show up.', HANDLED.hallway() ? 'All done. Hallway’s lit.' : 'The small stuff, every day. Grab the keys to tick them off.') +
        stats([['Today', `${done}<small>/${S.habits.length}</small>`], ['Best streak', `${best}<small>d</small>`], ['Habits', S.habits.length]]) +
        block('Today', checklist());
    },
    wire: wireChecklist
  },
  keys: { html: () => head('06 · Hallway · Keys', 'Before you leave.', 'Tick what’s done.') + `<div class="block">${checklist()}</div>`, wire: wireChecklist },
  calendar: {
    html() {
      const days = last7();
      return head('06 · Hallway · Calendar', 'Last 7 days.', 'Tap a square to fix a missed tick.') +
        `<div class="block"><div class="hgrid h"><span style="text-align:left">Habit</span>${days.map(d => `<span>${wd(d)[0]}</span>`).join('')}</div>
         ${S.habits.map(h => `<div class="hgrid"><span>${esc(h.name)}</span>${days.map(d => { const k = dk(d), on = h.done.includes(k); return `<button class="cell ${on ? 'on' : ''}" data-habit="${h.id}" data-day="${k}" aria-pressed="${on}" aria-label="${esc(h.name)} ${k}"></button>`; }).join('')}</div>`).join('') || empty('No habits yet.')}</div>`;
    }
  },
  mirror: {
    html: () => head('06 · Hallway · Mirror', 'Edit habits.', 'Three is plenty. Five is the limit.') +
      `<div class="block"><ul>${S.habits.map(h => `<li class="row"><span>${esc(h.name)}</span><span class="r num"><span>${streak(h)}d</span>${del('habit', h.id)}</span></li>`).join('') || empty('No habits yet.')}</ul></div>
       <div class="block gap"><input class="field" id="hName" placeholder="New habit" maxlength="40"><button class="btn" id="addHabit">Add habit</button></div>`,
    wire() { $('#addHabit').onclick = () => { const n = $('#hName').value.trim(); if (!n) return; if (S.habits.length >= 5) return toast('Five is the limit');
      S.habits.push({ id: uid(), name: n, done: [] }); commit('Habit added'); renderPanel(); }; }
  }
};

function checklist() {
  return S.habits.length ? S.habits.map(h => { const d = h.done.includes(K), s = streak(h);
    return `<button class="check ${d ? 'done' : ''}" data-habit="${h.id}" data-day="${K}" aria-pressed="${d}"><span class="box">${TICK}</span><span class="t">${esc(h.name)}</span><span class="streak num">${s ? s + 'd' : ''}</span></button>`; }).join('')
    : '<p class="empty">No habits yet. Use the mirror to add one.</p>';
}
function wireChecklist() {}

/* ================= Render ================= */
function renderPanel() {
  const v = V[spot || room];
  $('#panel').innerHTML = `<div class="view">${v.html()}</div>`;
  v.wire && v.wire();
}

function renderStage() {
  const r = ROOMS.find(x => x.id === room), done = HANDLED[room]();
  $('#roomTag').textContent = `${r.n} · ${r.name}`;
  $('#roomState').textContent = done ? 'Handled' : 'Not yet';
  $('#roomState').classList.toggle('on', done);
  $('#plate').classList.toggle('dim', !done);
  $('#crumb').textContent = `${r.n} · ${r.name} · ${r.sec}`;
  document.title = `Command Centre — ${r.name}`;
  $('#spots').innerHTML = SPOTS[room].map(s => `<button class="hs ${spot === s.id ? 'active' : ''}" style="left:${s.x}%;top:${s.y}%" data-spot="${s.id}" aria-label="${s.label}"><span>${s.label}</span></button>`).join('');
  const s = SPOTS[room].find(x => x.id === spot), sc = $('#scene');
  const z = s && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.55 : 1;
  if (s) sc.style.transformOrigin = `${s.x}% ${s.y}%`;
  sc.style.transform = `scale(${z})`; sc.style.setProperty('--z', z);
  $('#plate').classList.toggle('zoomed', !!s);
  $('#scoreTop').textContent = `${ROOMS.filter(x => HANDLED[x.id]()).length}/6`;
}

function renderDock() {
  $('#dock').innerHTML = '<span class="lbl lab">Rooms</span>' + ROOMS.map(r => {
    const done = HANDLED[r.id]();
    return `<button class="room ${done ? '' : 'locked'}" data-room="${r.id}" aria-current="${r.id === room}" aria-label="${r.n} ${r.name}, ${done ? 'handled' : 'not yet'}">
      <img src="images/rooms/${r.id}-thumb.webp" width="52" height="52" alt=""><span class="meta"><span class="k num">${r.n}</span><br><span class="nm">${r.name}</span><br><span class="s num">${LIVE[r.id]()}</span></span></button>`;
  }).join('');
}

function go(s) {
  spot = s; renderStage(); renderPanel();
  if (window.innerWidth <= 900 && s) $('#panel').scrollIntoView({ behavior: 'smooth' });
}
function pick(id) {
  if (id === room) return go(null);
  const p = $('#plate'), r = ROOMS.find(x => x.id === id);
  p.classList.add('swap'); spot = null;
  setTimeout(() => {
    room = id; const img = $('#roomImg');
    img.onload = () => p.classList.remove('swap');
    img.src = `images/rooms/${id}.webp`; img.alt = r.alt;
    renderStage(); renderPanel(); renderDock();
    history.replaceState(null, '', '#' + id);
  }, 260);
}
function commit(m) { save(); renderStage(); renderDock(); if (m) toast(m); }

/* ================= Events ================= */
const DEL = { session: 'sessions', run: 'runs', set: 'sets', meal: 'meals', tx: 'tx', trade: 'trades', habit: 'habits' };
document.addEventListener('click', e => {
  const t = e.target;
  const h = t.closest('[data-spot]'); if (h) return go(h.dataset.spot === spot ? null : h.dataset.spot);
  const r = t.closest('[data-room]'); if (r) return pick(r.dataset.room);
  const hb = t.closest('[data-habit]');
  if (hb) { const x = S.habits.find(y => y.id === hb.dataset.habit), d = hb.dataset.day, i = x.done.indexOf(d);
    i > -1 ? x.done.splice(i, 1) : x.done.push(d); commit(); renderPanel(); return; }
  const d = t.closest('[data-del]');
  if (d) { const arr = DEL[d.dataset.del]; S[arr] = S[arr].filter(x => x.id !== d.dataset.id); commit('Removed'); renderPanel(); }
});
$('#back').onclick = () => go(null);
document.addEventListener('change', e => {
  const b = e.target.dataset.bench; if (!b) return;
  const v = e.target.value.trim(), x = S.bench[b];
  if (x.time) { if (v && !/^\d{1,3}:\d{2}$/.test(v)) return toast('Use mm:ss, e.g. 14:36'); x.cur = v || null; }
  else x.cur = v === '' ? null : +v;
  commit('Benchmark saved'); renderPanel();
});
document.addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (e.key === 'Escape' && spot) go(null);
  if (/^[1-6]$/.test(e.key)) pick(ROOMS[+e.key - 1].id);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    const i = ROOMS.findIndex(r => r.id === room), n = (i + (e.key === 'ArrowRight' ? 1 : 5)) % 6; pick(ROOMS[n].id);
  }
});
addEventListener('resize', () => $$('.pill input').forEach(el => el.dispatchEvent(new Event('input'))));

/* Theme + backup */
const applyTheme = () => { document.documentElement.dataset.theme = S.theme; $('#theme').textContent = S.theme === 'dark' ? 'Light' : 'Dark'; };
$('#theme').onclick = () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; save(); applyTheme(); };
$('#exportBtn').onclick = () => {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' })), download: `command-centre-${K}.json` });
  document.body.append(a); a.click(); a.remove(); toast('Backup downloaded');
};
$('#importBtn').onclick = () => $('#importFile').click();
$('#importFile').onchange = async e => {
  try { const d = JSON.parse(await e.target.files[0].text()); if (!d.bench) throw 0; S = Object.assign(fresh(), d); save(); applyTheme(); pick(room); renderStage(); renderPanel(); renderDock(); toast('Backup restored'); }
  catch { toast('Not a Command Centre backup'); }
  e.target.value = '';
};

/* Boot */
applyTheme();
const hash = location.hash.slice(1); if (ROOMS.some(r => r.id === hash)) room = hash;
const r0 = ROOMS.find(x => x.id === room); $('#roomImg').src = `images/rooms/${room}.webp`; $('#roomImg').alt = r0.alt;
renderStage(); renderPanel(); renderDock();
})();
