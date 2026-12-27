/* Command Centre 2.0 — your day, room by room.
   Plain JS, no build step. Records live in this browser's localStorage under KEY,
   one key per signed-in account (js/access.js sets window.CC_UID). They do not sync between devices. */
(() => {
'use strict';
const ACC = ['command', 'wellness', 'combined'].includes(window.CC_ACCESS) ? window.CC_ACCESS : 'combined';

/* ================= Config ================= */
const LEGACY_KEY = 'cc.rooms.v1';            // browser-wide records saved before accounts existed; never auto-attached
const UID = typeof window.CC_UID === 'string' && /^[0-9a-f-]{16,64}$/i.test(window.CC_UID) ? window.CC_UID : null;
const KEY = UID ? `cc.rooms.v1.user.${UID}` : 'cc.rooms.v1.local';

/* ================= Data ================= */
const fresh = () => ({
  theme: 'dark', mode: 'command', journal: {}, csimple: true,
  targets: { kcal: 2000, prot: 180, carb: 200, fat: 60, water: 2, sleep: 7, save: 1000 },
  pantry: [], grocery: [], recipes: [], plan: {}, photos: [], wind: [], windDone: {}, budget: 0,
  savedMeals: [{ id: 'sm1', name: 'Protein shake', kcal: 130, prot: 30, carb: 3, fat: 2 }],
  workouts: [], customEx: [], measures: [],
  schedule: { Mon: 'Upper', Tue: 'Lower', Wed: 'Run', Thu: 'Upper', Fri: 'Lower', Sat: 'Run', Sun: 'Rest' },
  sessions: [], runs: [], sets: [],
  bench: {
    pu:   { name: 'Pull-ups',        goal: 12,      cur: null },
    push: { name: 'Push-ups, 2 min', goal: 50,      cur: null },
    sit:  { name: 'Sit-ups, 2 min',  goal: 50,      cur: null },
    run:  { name: '3.2 km run',      goal: '14:00', cur: null, time: true }
  },
  meals: [], water: {}, water2L: true,
  sleep: {},                       // { 'YYYY-MM-DD': { h, energy } }
  tx: [], nospend: {},
  trades: [], notrade: {},
  habits: [
    { id: 'h1', name: 'Train', done: [] },
    { id: 'h2', name: 'Read 10 pages', done: [] },
    { id: 'h3', name: 'Phone away by 10 pm', done: [] }
  ]
});
/* Optional room. Health data is sensitive: it stays in this browser, behind explicit consent,
   and can be exported or permanently deleted. Nothing here diagnoses, prescribes or advises on medication. */
const WDEF = () => ({
  enabled: false, consentAt: null, noScore: false, flare: false, flareDays: [],
  days: {}, comfort: ['Heat pack on the sore spots', 'Lie down for 20 minutes', 'Warm drink and quiet', 'Text someone instead of calling'],
  commits: [], spoons: {}, food: [], week: {}, cust: { hidden: [], tiles: ['flarelog', 'energylog', 'gp', 'meds', 'flare'], greet: '', start: 'home' }, meds: [], taken: {}, side: [], appts: [], questions: [], moves: [],
  flares: [], energyLog: [], mood: {}, water: {}, waterGoal: 1500, plan: { helps: '', who: '', meals: '', kind: '' }, voice: [], big: false,
  cycle: { on: false, meno: false, periods: [], days: {} }
});

/* Validate and normalise a whole record set (stored data or an imported backup) without touching S.
   Throws with a plain-English reason if anything is the wrong shape. Returns a fresh, independent copy. */
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const isNum = v => typeof v === 'number' && isFinite(v);
function normalise(input) {
  if (!isObj(input)) throw new Error('This file isn’t a Command Centre backup.');
  if (!['bench', 'targets', 'tx', 'meals', 'habits', 'well', 'workouts'].some(k => k in input)) throw new Error('This file isn’t a Command Centre backup.');
  let d; try { d = JSON.parse(JSON.stringify(input)); } catch { throw new Error('This backup can’t be read.'); }
  const base = fresh();
  if (!d.water2L) { if (isObj(d.targets) && Number(d.targets.water) === 3) d.targets.water = 2; d.water2L = true; }   // once: move the old 3 L default to 2 L; a target set after this is kept
  for (const [k, v] of Object.entries(base)) {
    if (!(k in d) || d[k] === null) { d[k] = v; continue; }
    if (Array.isArray(v) && !Array.isArray(d[k])) throw new Error(`The backup’s “${k}” section is damaged.`);
    if (isObj(v) && !isObj(d[k])) throw new Error(`The backup’s “${k}” section is damaged.`);
  }
  const t = Object.assign(base.targets, d.targets);
  for (const k of Object.keys(base.targets)) { const n = Number(t[k]); if (!(n > 0)) throw new Error('The backup’s targets are damaged.'); t[k] = n; }
  d.targets = t;
  for (const x of d.tx) { if (!isObj(x) || typeof x.day !== 'string' || !isNum(Number(x.amt)) || typeof x.kind !== 'string') throw new Error('A money entry in the backup is damaged.'); x.amt = Number(x.amt); if (!isNum(x.at)) x.at = Date.parse(x.day) || Date.now(); }
  for (const m of d.meals) { if (!isObj(m) || typeof m.day !== 'string') throw new Error('A meal in the backup is damaged.'); for (const k of ['kcal', 'prot', 'carb', 'fat']) m[k] = Number(m[k]) || 0; }
  for (const h of d.habits) { if (!isObj(h) || !Array.isArray(h.done)) throw new Error('A habit in the backup is damaged.'); }
  for (const k of ['water', 'sleep', 'nospend', 'notrade', 'plan', 'journal']) if (!isObj(d[k])) throw new Error(`The backup’s “${k}” section is damaged.`);
  if ('well' in d && d.well != null && !isObj(d.well)) throw new Error('The backup’s Wellness section is damaged.');
  const wb = WDEF(), w = Object.assign(wb, d.well || {});
  for (const [k, v] of Object.entries(WDEF())) {
    if (Array.isArray(v) && !Array.isArray(w[k])) throw new Error('The backup’s Wellness section is damaged.');
    if (isObj(v) && !isObj(w[k])) throw new Error('The backup’s Wellness section is damaged.');
  }
  w.cust = Object.assign(WDEF().cust, w.cust); if (!Array.isArray(w.cust.hidden) || !Array.isArray(w.cust.tiles)) throw new Error('The backup’s Wellness settings are damaged.');
  w.cycle = Object.assign(WDEF().cycle, w.cycle); if (!Array.isArray(w.cycle.periods) || !isObj(w.cycle.days)) throw new Error('The backup’s cycle records are damaged.');
  for (const f of w.flares) if (!isObj(f) || typeof f.date !== 'string' || !Array.isArray(f.areas) || !Array.isArray(f.harder)) throw new Error('A flare-up in the backup is damaged.');
  for (const f of w.energyLog) if (!isObj(f) || typeof f.date !== 'string') throw new Error('An energy entry in the backup is damaged.');
  w.flares.forEach(f => { f.what = String(f.what || ''); f.helped = String(f.helped || ''); if (f.pain != null && !isNum(f.pain)) f.pain = null; if (f.energy != null && !isNum(f.energy)) f.energy = null; });
  w.energyLog.forEach(e => { e.note = String(e.note || ''); if (e.level != null && !isNum(e.level)) e.level = null; });
  d.well = w;
  if (!['dark', 'light'].includes(d.theme)) d.theme = 'dark';
  if (!['command', 'wellness'].includes(d.mode)) d.mode = 'command';
  return d;
}
const loadState = () => {
  let raw = null; try { raw = localStorage.getItem(KEY); } catch {}
  if (!raw) return normalise(fresh());
  try { return normalise(JSON.parse(raw)); }
  catch { try { localStorage.setItem(KEY + '.unreadable.' + Date.now(), raw); } catch {} return normalise(fresh()); }   // keep a copy, never lose it silently
};
let S = loadState();
let TARGET = S.targets;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; } };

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
const bedSpread = () => { const m = last7().map(d => sleepOn(dk(d)).bed).filter(Boolean).map(b => { let v = +b.slice(0, 2) * 60 + +b.slice(3); if (v < 720) v += 1440; return v; }); return m.length >= 3 ? Math.round(Math.max(...m) - Math.min(...m)) : null; };
const PKEY = id => `photo.${window.CC_UID || 'local'}.${id}`;
function photoBlock() {
  const P = [...(S.photos || [])].sort((a, b) => a.day.localeCompare(b.day));
  return block('Progress photos', `<p class="sub" style="margin-bottom:10px">Kept on this device only. Never uploaded, and not in Export.</p>
    ${P.length >= 2 ? `<div class="phcmp"><figure><img data-ph="${P[0].id}" alt="First photo"><figcaption class="num">${shortDate(P[0].day)}</figcaption></figure><figure><img data-ph="${P[P.length - 1].id}" alt="Latest photo"><figcaption class="num">${shortDate(P[P.length - 1].day)}</figcaption></figure></div>` : ''}
    <div class="phgrid">${[...P].reverse().map(p => `<figure><img data-ph="${p.id}" alt="Progress photo, ${shortDate(p.day)}"><figcaption class="num">${shortDate(p.day)} <button class="tbtn" data-phdel="${p.id}">Delete</button></figcaption></figure>`).join('')}</div>
    ${P.length ? '' : empty('No photos yet. Same spot, same light each time makes them easier to compare.')}
    <button class="btn line" id="phAdd" style="margin-top:12px">Add a photo</button><input type="file" id="phFile" accept="image/*" hidden>`);
}
async function loadPhotos() { for (const im of $$('img[data-ph]')) { const b = await bgTx('readonly', s => s.get(PKEY(im.dataset.ph))).catch(() => null); if (b) im.src = URL.createObjectURL(b); } }
document.addEventListener('click', e => { const x = e.target.closest('[data-phdel]'); if (!x) return;
  if (x.dataset.sure !== '1') { x.dataset.sure = '1'; x.textContent = 'Tap again to delete'; return; }
  const id = x.dataset.phdel; bgTx('readwrite', s => s.delete(PKEY(id))).catch(() => {}); S.photos = S.photos.filter(p => p.id !== id); commit('Photo deleted'); renderPanel(); });
const monthTx = () => S.tx.filter(t => t.day.startsWith(MONTH));
const sumTx = (list, kind) => list.filter(t => t.kind === kind).reduce((a, t) => a + t.amt, 0);
const trainedMins = k => (S.well ? S.well.moves.filter(m => m.day === k).reduce((a, m) => a + m.mins, 0) : 0) + S.workouts.filter(w => w.day === k).reduce((a, w) => a + (w.mins || 1), 0) + S.sessions.filter(s => s.day === k).reduce((a, s) => a + s.mins, 0) + S.runs.filter(r => r.day === k).reduce((a, r) => a + Math.round(sec(r.time) / 60), 0);
const dayMacros = k => S.meals.filter(m => m.day === k).reduce((a, m) => ({ kcal: a.kcal + (m.kcal || 0), prot: a.prot + (m.prot || 0), carb: a.carb + (m.carb || 0), fat: a.fat + (m.fat || 0) }), { kcal: 0, prot: 0, carb: 0, fat: 0 });
const LIB = ['Bench press', 'Incline dumbbell press', 'Overhead press', 'Pull-up', 'Barbell row', 'Lat pulldown', 'Back squat', 'Romanian deadlift', 'Deadlift', 'Lunge', 'Dip', 'Bicep curl', 'Tricep pushdown', 'Plank'];
const PLAN = ['Upper', 'Lower', 'Push', 'Pull', 'Legs', 'Full body', 'Run', 'Conditioning', 'Mobility', 'Rest'];
const DOWS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const schedFor = d => S.schedule[DOWS[d.getDay()]] || 'Rest';
const SCHED = () => schedFor(new Date());
const prFor = n => { const t = S.workouts.flatMap(w => w.ex.filter(e => e.name === n).flatMap(e => e.sets.map(s => s.kg))); return t.length ? Math.max(...t) : 0; };
const weekVolume = i => { let v = 0; for (let j = 0; j < 7; j++) { const d = new Date(); d.setDate(d.getDate() - i * 7 - j); const k = dk(d); S.workouts.filter(w => w.day === k).forEach(w => w.ex.forEach(e => e.sets.forEach(s => v += s.reps * s.kg))); } return Math.round(v); };
const TAB = {}, OPEN = {};
let DRAFT = { name: '', mins: 45, ex: [] };
const TIMER = { left: 0, id: null };
const streak = h => { let s = 0; for (let t = new Date(); ; t.setDate(t.getDate() - 1)) { const k = dk(t); if (h.done.includes(k)) s++; else if (k !== K && !(S.well && S.well.flareDays.includes(k))) break; if (s > 365) break; } return s; };

/* ================= Rooms ================= */
const ROOMS = [
  { id: 'kitchen', n: '01', name: 'Kitchen', sec: 'Fuel', alt: 'Kitchen with fridge, counter and a table set with chicken and rice' },
  { id: 'gym', n: '02', name: 'Gym', sec: 'Training', alt: 'Home gym with pull-up bar, bench, dumbbells and running shoes' },
  { id: 'bedroom', n: '03', name: 'Bedroom', sec: 'Sleep', alt: 'Bedroom with low oak bed, bedside clock and a glass of water' },
  { id: 'office', n: '04', name: 'Office', sec: 'Money', alt: 'Office with oak desk, closed laptop, coin jar and binders' },
  { id: 'journal', n: '05', name: 'Study', sec: 'Journal', alt: 'Study desk with two monitors switched off, an open notebook and a wall clock' },
  { id: 'hallway', n: '06', name: 'Hallway', sec: 'Habits', alt: 'Hallway with coat hook, mirror, key bowl and a wall calendar' }
];

/* Hotspots: x / y are % of the image. */
const SPOTS = {
  kitchen: [
    { id: 'fridge',   x: 85, y: 50, label: 'Fridge' },
    { id: 'island',   x: 52, y: 46, label: 'Log food' },
    { id: 'glass',    x: 56, y: 59, label: 'Water' },
    { id: 'cookbook', x: 60, y: 20, label: 'Cookbook' }
  ],
  gym: [
    { id: 'bar',   x: 52, y: 20, label: 'Pull-up bar' },
    { id: 'bench', x: 49, y: 55, label: 'Workout' },
    { id: 'rack',  x: 21, y: 52, label: 'Records' },
    { id: 'board', x: 84, y: 42, label: 'The plan' },
    { id: 'shoes', x: 89, y: 71, label: 'Running' },
    { id: 'mat',   x: 76, y: 62, label: 'Progress' }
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
  journal: [
    { id: 'jnote',    x: 55, y: 56, label: 'Write' },
    { id: 'jreflect', x: 80, y: 29, label: 'Evening reflection' },
    { id: 'jlook',    x: 63, y: 40, label: 'Look back' }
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
  gym:     () => trainedMins(K) > 0 || SCHED() === 'Rest',
  bedroom: () => (sleepOn(K).h || 0) >= TARGET.sleep,
  office:  () => S.tx.some(t => t.day === K) || !!S.nospend[K],
  journal: () => { const j = S.journal[K]; return !!(j && (j.text || j.well || j.hard || j.next)); },
  hallway: () => S.habits.length > 0 && S.habits.every(h => h.done.includes(K))
};

/* One live number per room, shown in the dock. */
const LIVE = {
  kitchen: () => `${fmt(protOn(K))} / ${TARGET.prot} g`,
  gym:     () => `${last7().filter(d => trainedMins(dk(d)) > 0).length}/7 this week`,
  bedroom: () => sleepOn(K).h != null ? `${sleepOn(K).h} h` : 'No sleep logged',
  office:  () => { const m = monthTx(); return `${eur(sumTx(m, 'in') - sumTx(m, 'out'))} this month`; },
  journal: () => `${journalStreak()}-day streak`,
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
    if (!el.isConnected) return;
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

const tabs = (id, list, cur) => `<div class="tabs" role="tablist">${list.map(([v, t]) => `<button role="tab" data-tab="${id}:${v}" aria-selected="${v === cur}">${t}</button>`).join('')}</div>`;
const wireTabs = () => {};
const macroBars = t => [['prot', 'Protein'], ['carb', 'Carbs'], ['fat', 'Fat']].map(([k, l]) => `<div class="mrow"><span>${l}</span><span class="num">${fmt(t[k])} / ${TARGET[k]} g</span><div class="bar"><span style="width:${pct(t[k], TARGET[k])}%"></span></div></div>`).join('');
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
/* High-protein, low-fat, carb-dense meals for training days. Macros are worked out from the ingredients
   with standard per-100 g values (NUT), so they scale with servings. Estimates: brands differ, labels win. */
const NUT = { // kcal, protein, carbs, fat per 100 g (or 100 ml)
  oats: [379, 13.2, 67.7, 6.5], whey: [400, 78, 8, 6], skim: [34, 3.4, 5.0, 0.1], greek0: [57, 10.3, 3.6, 0.4], banana: [89, 1.1, 22.8, 0.3],
  berries: [57, 0.7, 14.5, 0.3], honey: [304, 0.3, 82.4, 0], eggwhite: [52, 10.9, 0.7, 0.2], egg: [143, 12.6, 0.7, 9.5], bagel: [257, 10, 50, 1.5],
  ham: [104, 17, 3, 2], spinach: [23, 2.9, 3.6, 0.4], cottage: [72, 12.4, 2.7, 1.0], chicken: [120, 22.5, 0, 2.6], rice: [356, 8.1, 78, 0.6],
  beans: [100, 6.9, 13.6, 0.6], pepper: [26, 1, 6, 0.3], onion: [40, 1.1, 9.3, 0.1], salsa: [36, 1.5, 7, 0.2], pasta: [371, 13, 75, 1.5],
  tuna: [116, 25.5, 0, 0.8], corn: [79, 2.7, 16, 1.2], tomato: [21, 1.0, 3.9, 0.2], pitta: [265, 9, 55, 1.2], wrap: [312, 8.3, 52, 7.7], toast: [247, 13, 41, 3.4], prawns: [99, 24, 0.2, 0.3], chilli: [220, 0.5, 53, 0.5], lettuce: [15, 1.4, 2.9, 0.2],
  noodles: [364, 6, 80, 0.6], turkey: [126, 21, 0, 4.5], broccoli: [34, 2.8, 7, 0.4], soy: [53, 8, 4.9, 0.6], beef: [125, 21.5, 0, 4.5],
  cod: [82, 17.8, 0, 0.7], potato: [77, 2.0, 17.5, 0.1], peas: [81, 5.4, 14.5, 0.4], sweetpot: [86, 1.6, 20.1, 0.1], oil: [884, 0, 0, 100],
  mushroom: [22, 3.1, 3.3, 0.3], none: [0, 0, 0, 0]
};
const MEALBOOK = [
  ['breakfast', 'Protein overnight oats', 'Make it the night before. Tastes like dessert.', [['oats', 80, 'g', 'Porridge oats'], ['whey', 30, 'g', 'Whey protein'], ['skim', 250, 'ml', 'Skimmed milk'], ['greek0', 100, 'g', '0% fat Greek yoghurt'], ['banana', 120, 'g', 'Banana, sliced'], ['honey', 10, 'g', 'Honey']],
    'Stir the oats, whey and milk together in a jar.\nTop with the yoghurt, cover and chill overnight.\nAdd the banana and honey in the morning.'],
  ['breakfast', 'Egg-white scramble bagel', 'Ten minutes, big protein, keeps you full.', [['eggwhite', 250, 'g', 'Liquid egg whites'], ['egg', 50, 'g', 'Whole egg (1)'], ['bagel', 90, 'g', 'Plain bagel'], ['ham', 60, 'g', 'Lean ham'], ['spinach', 50, 'g', 'Spinach'], ['banana', 120, 'g', 'Banana, on the side']],
    'Toast the bagel.\nWilt the spinach in a non-stick pan, then add the egg whites and egg and stir gently until just set.\nPile the eggs and ham on the bagel. Banana on the side.'],
  ['breakfast', 'Berry protein pancakes', 'Blend, pour, flip. No flour needed.', [['oats', 60, 'g', 'Porridge oats'], ['eggwhite', 150, 'g', 'Liquid egg whites'], ['whey', 25, 'g', 'Whey protein'], ['banana', 100, 'g', 'Banana'], ['berries', 100, 'g', 'Blueberries'], ['greek0', 100, 'g', '0% fat Greek yoghurt, to top'], ['honey', 15, 'g', 'Honey, to drizzle']],
    'Blend the oats, egg whites, whey and banana until smooth.\nCook small pancakes in a non-stick pan, about 1 minute a side.\nTop with yoghurt, berries and honey.'],
  ['breakfast', 'Cottage cheese and fruit bowl', 'No cooking. Good before an early session.', [['cottage', 250, 'g', 'Low-fat cottage cheese'], ['oats', 60, 'g', 'Porridge oats'], ['berries', 150, 'g', 'Mixed berries'], ['banana', 100, 'g', 'Banana'], ['honey', 20, 'g', 'Honey']],
    'Spoon the cottage cheese into a bowl.\nTop with the oats, fruit and honey.'],
  ['lunch', 'Chicken burrito bowl', 'Prep three at once for the week.', [['chicken', 180, 'g', 'Chicken breast'], ['rice', 90, 'g', 'Basmati rice (dry)'], ['beans', 80, 'g', 'Kidney beans, drained'], ['pepper', 100, 'g', 'Peppers, sliced'], ['onion', 50, 'g', 'Red onion'], ['salsa', 60, 'g', 'Tomato salsa'], ['greek0', 50, 'g', '0% fat Greek yoghurt']],
    'Cook the rice.\nSeason the chicken with smoked paprika, cumin and garlic, then pan-fry or grill until cooked through.\nSoften the peppers and onion in the same pan.\nBuild the bowl: rice, beans, chicken, veg, salsa, yoghurt.'],
  ['lunch', 'Tuna tomato pasta', 'Cupboard meal. Fifteen minutes.', [['pasta', 100, 'g', 'Pasta (dry)'], ['tuna', 110, 'g', 'Tuna in spring water, drained (1 tin)'], ['tomato', 200, 'g', 'Chopped tomatoes'], ['corn', 80, 'g', 'Sweetcorn'], ['onion', 40, 'g', 'Onion, diced'], ['greek0', 50, 'g', '0% fat Greek yoghurt']],
    'Boil the pasta.\nSoften the onion in a splash of water, add the tomatoes and simmer 5 minutes.\nStir in the tuna, sweetcorn and drained pasta. Take off the heat and stir in the yoghurt.'],
  ['lunch', 'Chicken salsa pittas', 'Two pittas. Packs well for work or college.', [['pitta', 120, 'g', 'Pitta breads (2)'], ['chicken', 170, 'g', 'Chicken breast, cooked and sliced'], ['lettuce', 60, 'g', 'Lettuce'], ['salsa', 80, 'g', 'Tomato salsa'], ['greek0', 60, 'g', '0% fat Greek yoghurt'], ['banana', 120, 'g', 'Banana, on the side']],
    'Cook and slice the chicken.\nWarm the pittas and split them open.\nFill with lettuce, chicken, salsa and a spoon of yoghurt.'],
  ['lunch', 'Turkey teriyaki noodles', 'Sweet, salty, quick stir-fry.', [['noodles', 90, 'g', 'Rice noodles (dry)'], ['turkey', 180, 'g', 'Turkey mince, 5% fat'], ['pepper', 100, 'g', 'Peppers'], ['broccoli', 100, 'g', 'Broccoli'], ['soy', 20, 'ml', 'Light soy sauce'], ['honey', 15, 'g', 'Honey']],
    'Soak or boil the noodles.\nBrown the turkey in a hot non-stick pan, then add the veg for 3 minutes.\nStir in the soy and honey, then toss through the noodles.'],
  ['dinner', 'Lean beef chilli and rice', 'Batch-cook four portions and freeze.', [['beef', 180, 'g', 'Beef mince, 5% fat'], ['rice', 90, 'g', 'Basmati rice (dry)'], ['beans', 100, 'g', 'Kidney beans, drained'], ['tomato', 200, 'g', 'Chopped tomatoes'], ['onion', 80, 'g', 'Onion'], ['pepper', 80, 'g', 'Pepper']],
    'Brown the mince, then add the onion and pepper.\nAdd chilli powder, cumin and garlic, then the tomatoes and beans. Simmer 20 minutes.\nServe over the rice.'],
  ['dinner', 'Cod, potatoes and peas', 'Light on fat, big on fuel.', [['cod', 220, 'g', 'Cod fillet'], ['potato', 350, 'g', 'Baby potatoes'], ['peas', 120, 'g', 'Frozen peas'], ['greek0', 60, 'g', '0% fat Greek yoghurt, with lemon and dill']],
    'Boil the potatoes for 15 minutes, adding the peas for the last 3.\nBake the cod at 200°C for 12–15 minutes with lemon, salt and pepper.\nMix the yoghurt with lemon and dill and serve on the side.'],
  ['dinner', 'Chicken and sweet potato traybake', 'One tray, little washing up.', [['chicken', 200, 'g', 'Chicken breast, chunks'], ['sweetpot', 350, 'g', 'Sweet potato, cubed'], ['pepper', 100, 'g', 'Peppers'], ['onion', 60, 'g', 'Red onion'], ['oil', 5, 'ml', 'Olive oil (1 tsp)']],
    'Heat the oven to 200°C.\nToss the sweet potato in the oil and seasoning and roast 15 minutes.\nAdd the chicken, peppers and onion and roast 20 more minutes, until the chicken is cooked through.'],
  ['dinner', 'Turkey bolognese pasta', 'The classic, made lean.', [['turkey', 170, 'g', 'Turkey mince, 5% fat'], ['pasta', 100, 'g', 'Pasta (dry)'], ['tomato', 250, 'g', 'Chopped tomatoes'], ['onion', 60, 'g', 'Onion'], ['mushroom', 80, 'g', 'Mushrooms']],
    'Brown the turkey with the onion and mushrooms.\nAdd garlic, oregano and the tomatoes. Simmer 15 minutes.\nServe over the pasta.'],
  ['breakfast', 'Egg-white breakfast burritos', 'Popular online · make five, freeze, microwave.', [['eggwhite', 200, 'g', 'Liquid egg whites'], ['potato', 150, 'g', 'Potato, diced'], ['ham', 60, 'g', 'Lean ham, chopped'], ['wrap', 64, 'g', 'Tortilla wrap (1)'], ['salsa', 40, 'g', 'Tomato salsa'], ['banana', 120, 'g', 'Banana, on the side']],
    'Boil or air-fry the diced potato until golden.\nScramble the egg whites with the ham in a non-stick pan.\nFill the wrap with potato, eggs and salsa, roll tight and toast seam-side down.\nTo freeze: wrap in foil, then 2–3 minutes in the microwave from frozen.'],
  ['breakfast', 'Egg-white muffin bites and toast', 'Popular online · bake a tray on Sunday.', [['eggwhite', 300, 'g', 'Liquid egg whites'], ['pepper', 80, 'g', 'Peppers, diced'], ['spinach', 40, 'g', 'Spinach'], ['ham', 50, 'g', 'Lean ham'], ['toast', 80, 'g', 'Wholemeal bread (2 slices)'], ['banana', 120, 'g', 'Banana']],
    'Heat the oven to 180°C.\nSplit the veg and ham across 6 holes of a silicone muffin tray, pour over the egg whites.\nBake 18–20 minutes. Keeps 4 days in the fridge.\nServe with toast and the banana.'],
  ['lunch', 'Honey pepper chicken and rice', 'Popular online · sticky, sweet, peppery.', [['chicken', 180, 'g', 'Chicken breast, diced'], ['rice', 90, 'g', 'Jasmine or basmati rice (dry)'], ['honey', 20, 'g', 'Honey'], ['soy', 20, 'ml', 'Light soy sauce'], ['broccoli', 120, 'g', 'Broccoli']],
    'Cook the rice and steam the broccoli.\nSeason the chicken with lots of black pepper and garlic, then cook in a hot non-stick pan.\nAdd the honey and soy and let it bubble until sticky.\nServe over the rice with the broccoli.'],
  ['lunch', 'Sweet chilli chicken bowl', 'Popular online · five minutes if the rice is prepped.', [['chicken', 180, 'g', 'Chicken breast, sliced'], ['rice', 90, 'g', 'Basmati rice (dry)'], ['chilli', 25, 'g', 'Sweet chilli sauce'], ['pepper', 100, 'g', 'Peppers'], ['corn', 60, 'g', 'Sweetcorn']],
    'Cook the rice.\nStir-fry the chicken and peppers until the chicken is cooked through.\nToss with the sweet chilli sauce and sweetcorn.\nServe over the rice.'],
  ['dinner', 'Garlic chicken orzo', 'Popular online · one pan, creamy without the cream.', [['chicken', 180, 'g', 'Chicken breast, diced'], ['pasta', 90, 'g', 'Orzo (dry)'], ['spinach', 60, 'g', 'Spinach'], ['onion', 50, 'g', 'Onion'], ['greek0', 60, 'g', '0% fat Greek yoghurt']],
    'Brown the chicken with the onion and plenty of garlic.\nAdd the orzo and about 300 ml stock, then simmer 10 minutes, stirring, until the orzo is soft.\nStir in the spinach to wilt. Off the heat, stir in the yoghurt.'],
  ['dinner', 'Honey garlic prawns and rice', 'Popular online · fastest dinner here.', [['prawns', 220, 'g', 'Raw king prawns'], ['rice', 90, 'g', 'Jasmine rice (dry)'], ['honey', 15, 'g', 'Honey'], ['soy', 20, 'ml', 'Light soy sauce'], ['broccoli', 120, 'g', 'Tenderstem broccoli']],
    'Cook the rice and steam the broccoli.\nFry the prawns with garlic in a non-stick pan for 2–3 minutes until pink.\nAdd the honey and soy and toss until glossy.\nServe over the rice.']
].map(([meal, name, line, ing, steps], i) => ({ id: 'hp' + i, meal, name, line, ing, steps }));
const macrosOf = (r, k = 1) => r.ing.reduce((t, [key, q]) => { const n = NUT[key] || NUT.none; return [0, 1, 2, 3].map(i => t[i] + n[i] * q / 100 * k); }, [0, 0, 0, 0]).map(v => Math.round(v));

const V = {
  /* ---------- 01 Kitchen ---------- */
  kitchen: {
    html() {
      const t = dayMacros(K), w = S.water[K] || 0, meals = S.meals.filter(m => m.day === K);
      const wk = last7().map(d => dayMacros(dk(d)));
      const avg = k => Math.round(wk.reduce((a, x) => a + x[k], 0) / 7);
      return head('01 · Kitchen · Nutrition', 'Eat.', t.prot >= TARGET.prot ? 'Protein done. Kitchen’s lit.' : `${fmt(TARGET.prot - t.prot)} g protein to go today.`) +
        stats([['Calories', `${fmt(t.kcal)}<small>/${fmt(TARGET.kcal)}</small>`], ['Protein', `${fmt(t.prot)}<small>/${TARGET.prot}g</small>`], ['Water', `${w}<small>/${TARGET.water}L</small>`]]) +
        block('Macros today', macroBars(t)) +
        block('Today', `<ul>${meals.length ? meals.map(m => `<li class="row"><span>${esc(m.name)}</span><span class="r num"><span>${fmt(m.kcal)} kcal</span><span>${fmt(m.prot)}p</span>${del('meal', m.id)}</span></li>`).join('') : empty('Nothing logged. Use the counter.')}</ul>`) +
        block('This week', bars(last7().map(d => ({ x: wd(d)[0], v: protOn(dk(d)) })), TARGET.prot) +
          `<p class="sub num" style="margin-top:12px">Daily average · ${fmt(avg('kcal'))} kcal · ${avg('prot')}p · ${avg('carb')}c · ${avg('fat')}f</p>`, 'Protein · solid hit target');
    }
  },
  island: {
    html() {
      const tab = TAB.island || 'log';
      return head('01 · Kitchen · Counter', 'Log food.', 'Rough numbers beat no numbers.') +
        tabs('island', [['log', 'Log meal'], ['saved', 'Saved meals'], ['targets', 'Targets']], tab) +
        (tab === 'log' ? `<div class="block gap"><input class="field" id="mName" placeholder="What did you eat?">
          <div class="two"><input class="field num" id="mKcal" type="number" min="0" max="5000" placeholder="kcal"><input class="field num" id="mProt" type="number" min="0" max="400" placeholder="Protein g"></div>
          <div class="two"><input class="field num" id="mCarb" type="number" min="0" max="800" placeholder="Carbs g"><input class="field num" id="mFat" type="number" min="0" max="300" placeholder="Fat g"></div>
          <div class="two"><button class="btn" id="addMeal">Log meal</button><button class="btn line" id="saveMeal">Log and save</button></div></div>`
        : tab === 'saved' ? `<div class="block"><ul>${S.savedMeals.length ? S.savedMeals.map(m => `<li class="row"><span>${esc(m.name)}</span><span class="r num"><span>${fmt(m.kcal)} kcal · ${fmt(m.prot)}p</span><button class="tbtn" data-quick="${m.id}">Log</button>${del('saved', m.id)}</span></li>`).join('') : empty('Use “Log and save” to keep a meal here for one-tap logging.')}</ul></div>`
        : `<div class="block gap">${[['kcal', 'Calories', 'kcal'], ['prot', 'Protein', 'g'], ['carb', 'Carbs', 'g'], ['fat', 'Fat', 'g']].map(([k, l, u]) => `<label class="trow"><span>${l}</span><input class="field num" data-target="${k}" type="number" min="0" value="${TARGET[k]}"><span class="sub">${u}</span></label>`).join('')}
           <p class="sub">Set these with a coach or dietitian if you can. Don’t cut below what keeps you training well.</p></div>`);
    },
    wire() {
      wireTabs('island');
      const read = () => ({ name: $('#mName').value.trim(), kcal: +$('#mKcal').value || 0, prot: +$('#mProt').value || 0, carb: +$('#mCarb').value || 0, fat: +$('#mFat').value || 0 });
      const log = keep => { const m = read(); if (!m.name) return toast('Name the meal first');
        S.meals.push({ id: uid(), day: K, at: Date.now(), ...m }); if (keep) S.savedMeals.push({ id: uid(), ...m });
        commit(keep ? 'Logged and saved' : 'Meal logged'); go(null); };
      if ($('#addMeal')) { $('#addMeal').onclick = () => log(false); $('#saveMeal').onclick = () => log(true); }
    }
  },
  fridge: {
    html() {
      const tab = TAB.fridge || 'inv', today = new Date(K);
      const days = e => Math.round((new Date(e) - today) / 864e5);
      const freq = Object.entries(S.meals.reduce((a, m) => (a[m.name] = (a[m.name] || 0) + 1, a), {})).filter(([n]) => n !== 'Food').sort((a, b) => b[1] - a[1]).slice(0, 8);
      return head('01 · Kitchen · Fridge', 'The fridge.', 'What you have, what you need, what you keep buying.') +
        tabs('fridge', [['inv', 'Inventory'], ['list', 'Shopping list'], ['freq', 'Frequent']], tab) +
        (tab === 'inv' ? `<div class="block gap"><div class="two"><input class="field" id="pName" placeholder="Item, e.g. chicken breast"><input class="field num" id="pExp" type="date" aria-label="Use by"></div><button class="btn" id="addPantry">Add to fridge</button></div>
           <div class="block"><ul>${S.pantry.length ? [...S.pantry].sort((a, b) => (a.exp || '9').localeCompare(b.exp || '9')).map(p => { const d = p.exp ? days(p.exp) : null;
             return `<li class="row"><span>${esc(p.name)}</span><span class="r num"><span class="${d != null && d <= 1 ? 'warn' : ''}">${d == null ? 'no date' : d < 0 ? `${-d}d past` : d === 0 ? 'use today' : `${d}d left`}</span><button class="tbtn" data-tolist="${p.id}">To list</button>${del('pantry', p.id)}</span></li>`; }).join('') : empty('Fridge is empty. Add what you have and when it goes off.')}</ul></div>`
        : tab === 'list' ? `<div class="block gap"><div class="two"><input class="field" id="gName" placeholder="Add to list"><button class="btn" id="addGrocery">Add</button></div></div>
           <div class="block">${S.grocery.length ? S.grocery.map(g => `<button class="check ${g.done ? 'done' : ''}" data-grocery="${g.id}"><span class="box">${TICK}</span><span class="t">${esc(g.name)}</span></button>`).join('') + `<div class="block"><button class="btn line" id="clearGot">Clear ticked items</button></div>` : '<p class="empty">List is empty.</p>'}</div>`
        : `<div class="block"><ul>${freq.length ? freq.map(([n, c]) => `<li class="row"><span>${esc(n)}</span><span class="r num"><span>${c}×</span><button class="tbtn" data-addlist="${esc(n)}">To list</button></span></li>`).join('') : empty('Log a few meals and your regulars show up here.')}</ul></div>`);
    },
    wire() {
      wireTabs('fridge');
      if ($('#addPantry')) $('#addPantry').onclick = () => { const n = $('#pName').value.trim(); if (!n) return; S.pantry.push({ id: uid(), name: n, exp: $('#pExp').value || null }); commit('Added'); renderPanel(); };
      if ($('#addGrocery')) $('#addGrocery').onclick = () => { const n = $('#gName').value.trim(); if (!n) return; S.grocery.push({ id: uid(), name: n, done: false }); commit(); renderPanel(); };
      if ($('#clearGot')) $('#clearGot').onclick = () => { S.grocery = S.grocery.filter(g => !g.done); commit('Cleared'); renderPanel(); };
    }
  },
  glass: {
    html: () => head('01 · Kitchen · Water', 'Hydrate.', `Target ${TARGET.water} L. Tap to add, or drag to today’s total.`) +
      `<div class="block"><div class="quick">${[0.25, 0.5, 0.75].map(v => `<button class="tbtn num" data-water="${v}">+${v * 1000} ml</button>`).join('')}</div></div>
       <div class="block">${pill({ id: 'wat', min: 0, max: 5, step: 0.25, value: S.water[K] || 0, fmt: v => `${v}<small>L</small>`, label: 'Today', ticks: ['0', '2.5', '5 L'] })}</div>
       <div class="block"><label class="trow"><span>Daily target</span><input class="field num" data-target="water" type="number" min="0.5" max="8" step="0.25" value="${TARGET.water}"><span class="sub">L</span></label></div>`,
    wire() { wirePill('wat', v => `${v}<small>L</small>`, v => { S.water[K] = v; commit(); }); }
  },
  cookbook: {
    html() {
      const hp = MEALBOOK.find(r => r.id === OPEN.hp);
      if (hp) {
        const sv = OPEN.serves || 1, [kc, pr, cb, ft] = macrosOf(hp, sv);
        return head('01 · Kitchen · Cookbook · High protein', esc(hp.name) + '.', esc(hp.line)) +
          `<div class="block"><button class="tbtn" id="closeHp">← All high-protein meals</button></div>
           <div class="block">${pill({ id: 'srv', min: 1, max: 6, step: 1, value: sv, fmt: v => `${v}<small>${v > 1 ? 'servings' : 'serving'}</small>`, label: 'Make', ticks: ['1', '3', '6'] })}</div>` +
          stats([['Calories', `${fmt(kc)}<small>kcal</small>`], ['Protein', `${pr}<small>g</small>`], ['Carbs', `${cb}<small>g</small>`], ['Fat', `${ft}<small>g</small>`]]) +
          block('Ingredients', `<ul>${hp.ing.map(([, q, u, item]) => `<li class="row"><span>${esc(item)}</span><span class="r num">${+(q * sv).toFixed(0)} ${u}</span></li>`).join('')}</ul>`) +
          block('Method', `<p class="sub" style="white-space:pre-line">${esc(hp.steps)}</p>`) +
          `<div class="block"><div class="two"><button class="btn" id="hpLog">Log one serving</button><button class="btn line" id="hpSave">Add to my recipes</button></div>
           <p class="sub" style="margin-top:12px">Macros are estimates from standard nutrition values for ${sv > 1 ? 'these ' + sv + ' servings' : 'one serving'}. Brands vary, so check your labels.</p></div>`;
      }
      const tab = TAB.cookbook || 'hp', open = S.recipes.find(r => r.id === OPEN.recipe);
      if (open) {
        const sv = OPEN.serves || open.serves, k = sv / open.serves;
        return head('01 · Kitchen · Cookbook', esc(open.name) + '.', `Serves ${open.serves} as written.`) +
          `<div class="block"><button class="tbtn" id="closeRecipe">← All recipes</button></div>
           <div class="block">${pill({ id: 'srv', min: 1, max: 10, step: 1, value: sv, fmt: v => `${v}<small>servings</small>`, label: 'Make', ticks: ['1', '5', '10'] })}</div>` +
          block('Ingredients', `<ul>${open.ing.map(i => `<li class="row"><span>${esc(i.item)}</span><span class="r num">${+(i.qty * k).toFixed(1)} ${esc(i.unit)}</span></li>`).join('')}</ul>`) +
          (open.steps ? block('Method', `<p class="sub" style="white-space:pre-line">${esc(open.steps)}</p>`) : '') +
          `<div class="block"><button class="btn line" data-del="recipe" data-id="${open.id}">Delete recipe</button></div>`;
      }
      const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      return head('01 · Kitchen · Cookbook', 'Recipes.', 'Your own collection, and the week’s meal prep.') +
        tabs('cookbook', [['hp', 'High protein'], ['book', 'My recipes'], ['add', 'Add recipe'], ['plan', 'Meal prep']], tab) +
        (tab === 'hp' ? [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner']].map(([m, t]) => block(t, `<ul>${MEALBOOK.filter(r => r.meal === m).map(r => { const [kc, pr, cb, ft] = macrosOf(r); return `<li><button class="hprow" data-hp="${r.id}"><span><b>${esc(r.name)}</b><small>${esc(r.line)}</small></span><span class="num">${fmt(kc)} kcal · ${pr}g protein · ${cb}g carbs · ${ft}g fat</span></button></li>`; }).join('')}</ul>`)).join('') + `<p class="sub" style="margin:8px 0 16px">High protein, low fat, plenty of carbs for training. Numbers are per serving, estimated from standard values.</p>` :
        tab === 'book' ? `<div class="block"><ul>${S.recipes.length ? S.recipes.map(r => `<li class="row"><button class="link" data-recipe="${r.id}">${esc(r.name)}</button><span class="r num">serves ${r.serves}</span></li>`).join('') : empty('No recipes yet. Add the ones you actually cook.')}</ul></div>`
        : tab === 'add' ? `<div class="block gap"><div class="two"><input class="field" id="rName" placeholder="Recipe name"><input class="field num" id="rServes" type="number" min="1" max="20" placeholder="Serves"></div>
            <textarea class="field area" id="rIng" placeholder="Ingredients, one per line: 500 g chicken breast"></textarea>
            <textarea class="field area" id="rSteps" placeholder="Method (optional)"></textarea>
            <button class="btn" id="addRecipe">Save recipe</button></div>`
        : `<div class="block">${DAYS.map(d => `<label class="trow"><span>${d}</span><select class="field" data-plan="${d}"><option value="">—</option>${S.recipes.map(r => `<option value="${r.id}" ${S.plan[d] === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>`).join('')}
            ${S.recipes.length ? '' : '<p class="empty">Add recipes first, then plan the week here.</p>'}</div>` + (S.recipes.length ? `<div class="block"><button class="btn line" id="planShop">Add this week’s ingredients to the shopping list</button><p class="sub" style="margin-top:8px">Same ingredients are added together. Anything already on the list isn’t added twice.</p></div>` : ''));
    },
    wire() {
      wireTabs('cookbook');
      if ($('#planShop')) $('#planShop').onclick = () => {
        if (!Object.values(S.plan).some(Boolean)) return toast('Pick a recipe for at least one day first');
        const tot = {};
        Object.values(S.plan).filter(Boolean).forEach(id => { const r = S.recipes.find(x => x.id === id); if (!r) return; (r.ing || []).forEach(i => { const name = String(i.item || '').trim(); if (!name) return; const k = name.toLowerCase() + '|' + (i.unit || ''); tot[k] = tot[k] || { name, unit: i.unit || '', qty: 0 }; tot[k].qty += +i.qty || 0; }); });
        const have = new Set(S.grocery.filter(g => !g.done).map(g => g.name.split(' · ')[0].toLowerCase())); let n = 0;
        Object.values(tot).forEach(t => { if (have.has(t.name.toLowerCase())) return; S.grocery.push({ id: uid(), name: t.qty ? `${t.name} · ${+t.qty.toFixed(1)}${t.unit ? ' ' + t.unit : ''}` : t.name, done: false }); n++; });
        commit(n ? `${n} item${n > 1 ? 's' : ''} added to the shopping list` : 'Everything is already on the list');
      };
      $$('[data-hp]').forEach(b => b.onclick = () => { OPEN.hp = b.dataset.hp; OPEN.serves = null; renderPanel(); $('#panel').scrollTop = 0; });
      if ($('#closeHp')) $('#closeHp').onclick = () => { OPEN.hp = null; OPEN.serves = null; renderPanel(); };
      const hp = MEALBOOK.find(r => r.id === OPEN.hp);
      if (hp) {
        $('#hpLog').onclick = () => { const [kcal, prot, carb, fat] = macrosOf(hp); S.meals.push({ id: uid(), day: K, at: Date.now(), name: hp.name, kcal, prot, carb, fat }); commit(`Logged: ${hp.name}`); };
        $('#hpSave').onclick = () => { if (S.recipes.some(r => r.name === hp.name)) return toast('Already in your recipes');
          S.recipes.push({ id: uid(), name: hp.name, serves: 1, ing: hp.ing.map(([, q, u, item]) => ({ qty: q, unit: u, item })), steps: hp.steps }); commit('Added to your recipes, and the meal-prep planner'); };
      }
      if ($('#srv')) wirePill('srv', v => `${v}<small>servings</small>`, v => { OPEN.serves = v; const y = $('#panel').scrollTop; renderPanel(); $('#panel').scrollTop = y; });
      if ($('#closeRecipe')) $('#closeRecipe').onclick = () => { OPEN.recipe = null; OPEN.serves = null; renderPanel(); };
      if ($('#addRecipe')) $('#addRecipe').onclick = () => {
        const name = $('#rName').value.trim(); if (!name) return toast('Name the recipe');
        const ing = $('#rIng').value.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = l.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]*)\s+(.+)$/); return m ? { qty: +m[1], unit: m[2], item: m[3] } : { qty: '', unit: '', item: l }; });
        S.recipes.push({ id: uid(), name, serves: +$('#rServes').value || 1, ing, steps: $('#rSteps').value.trim() }); TAB.cookbook = 'book'; commit('Recipe saved'); renderPanel(); };
    }
  },

  /* ---------- 02 Gym ---------- */
  gym: {
    html() {
      let n = 0, mins = 0;
      const today = SCHED();
      const strip = last7().map(d => { const k = dk(d), m = trainedMins(k); if (m) { n++; mins += m; }
        return `<div class="day ${m ? 'on' : ''} ${k === K ? 'today' : ''}"><div class="d">${wd(d)}</div><div class="n num">${d.getDate()}</div><div class="m num">${m ? m + 'm' : schedFor(d) === 'Rest' ? 'rest' : ''}</div></div>`; }).join('');
      const recent = [...S.workouts.map(w => ({ ...w, kind: 'workout' })), ...S.runs.map(r => ({ ...r, kind: 'run' }))].sort((a, b) => b.at - a.at).slice(0, 6);
      return head('02 · Gym · Performance', 'Train.', W.flare ? 'Flare day. Training is optional. Gentle movement lives in Wellbeing.' : HANDLED.gym() ? (today === 'Rest' && !trainedMins(K) ? 'Planned rest day. Recovery counts.' : 'Today’s handled. Gym’s lit.') : `Today’s plan: ${today}. Tap the bench to start.`) +
        stats([['This week', `${n}<small>/7</small>`], ['Minutes', mins], ['Volume', `${fmt(weekVolume(0))}<small>kg</small>`]]) +
        block('Last 7 days', `<div class="week">${strip}</div>`) +
        block('Recent', `<ul>${recent.length ? recent.map(r => `<li class="row"><span>${r.kind === 'workout' ? esc(r.name) : 'Run'}</span><span class="r num"><span>${r.kind === 'workout' ? `${r.ex.length} ex · ${r.mins} min` : `${r.km} km · ${r.time}`}</span><span>${shortDate(r.at)}</span>${del(r.kind, r.id)}</span></li>`).join('') : empty('Nothing logged yet.')}</ul>`);
    }
  },
  bench: {
    html() {
      const w = DRAFT, tab = TAB.bench || 'build';
      const lib = [...LIB, ...S.customEx];
      return head('02 · Gym · Weights & bench', 'Workout.', 'Build it as you go. Sets, reps, weight.') +
        tabs('bench', [['build', 'Today’s workout'], ['timer', 'Rest timer'], ['lib', 'Exercise library']], tab) +
        (tab === 'build' ? `<div class="block gap"><div class="two"><input class="field" id="wName" placeholder="Workout name, e.g. Upper A" value="${esc(w.name)}"><select class="field" id="exPick"><option value="">Add exercise…</option>${lib.map(e => `<option>${esc(e)}</option>`).join('')}</select></div></div>
            ${w.ex.length ? w.ex.map((e, i) => `<div class="exb"><div class="bh"><h2>${esc(e.name)}</h2><span class="sub num">PR ${prFor(e.name) ? prFor(e.name) + ' kg' : '—'}</span></div>
              ${e.sets.map((s, j) => `<div class="setrow num"><span>Set ${j + 1}</span><span>${s.reps} × ${s.kg} kg</span><button class="x" data-dset="${i}.${j}" aria-label="Remove set">×</button></div>`).join('')}
              <div class="three"><input class="field num" id="r${i}" type="number" min="1" max="100" placeholder="Reps"><input class="field num" id="k${i}" type="number" min="0" max="500" step="0.5" placeholder="kg"><button class="btn line" data-aset="${i}">Add set</button></div></div>`).join('') : '<div class="block"><p class="empty">Pick an exercise to start.</p></div>'}
            <div class="block gap">${pill({ id: 'wm', min: 0, max: 120, step: 5, value: w.mins, fmt: v => v ? `${v}<small>min</small>` : '—', label: 'Duration', ticks: ['0', '60', '120 min'] })}
            <button class="btn" id="finish" ${w.ex.length ? '' : 'disabled'}>Finish workout</button>
            <p class="sub">Sharp or joint pain means stop the set. Train around it, not through it.</p></div>`
        : tab === 'timer' ? `<div class="block"><div class="timer num" id="timer">${mmss(TIMER.left)}</div>
            <div class="quick">${[60, 90, 120, 180].map(s => `<button class="tbtn num" data-rest="${s}">${mmss(s)}</button>`).join('')}<button class="tbtn" id="stopT">Stop</button></div></div>`
        : `<div class="block gap"><div class="two"><input class="field" id="newEx" placeholder="Add your own exercise"><button class="btn" id="addEx">Add</button></div></div>
           <div class="block"><ul>${lib.map(e => `<li class="row"><span>${esc(e)}</span><span class="r num"><span>${prFor(e) ? 'PR ' + prFor(e) + ' kg' : ''}</span>${S.customEx.includes(e) ? `<button class="x" data-delex="${esc(e)}" aria-label="Remove">×</button>` : ''}</span></li>`).join('')}</ul></div>`);
    },
    wire() {
      wireTabs('bench');
      if ($('#wName')) {
        $('#wName').oninput = e => { DRAFT.name = e.target.value; };
        $('#exPick').onchange = e => { if (!e.target.value) return; DRAFT.ex.push({ name: e.target.value, sets: [] }); renderPanel(); };
        wirePill('wm', v => v ? `${v}<small>min</small>` : '—', v => { DRAFT.mins = v; });
        $('#finish').onclick = () => {
          const ex = DRAFT.ex.filter(e => e.sets.length); if (!ex.length) return toast('Log at least one set');
          const prs = ex.filter(e => Math.max(...e.sets.map(s => s.kg)) > (prFor(e.name) || 0)).map(e => e.name);
          S.workouts.push({ id: uid(), day: K, at: Date.now(), name: DRAFT.name || 'Workout', mins: DRAFT.mins || 0, ex });
          DRAFT = { name: '', mins: 45, ex: [] }; commit(prs.length ? `New PR: ${prs[0]}` : 'Workout saved'); go(null); };
      }
      if ($('#addEx')) $('#addEx').onclick = () => { const n = $('#newEx').value.trim(); if (!n || LIB.includes(n) || S.customEx.includes(n)) return; S.customEx.push(n); commit('Added'); renderPanel(); };
      if ($('#stopT')) $('#stopT').onclick = () => { clearInterval(TIMER.id); TIMER.left = 0; $('#timer').textContent = '0:00'; };
    }
  },
  rack: {
    html() {
      const names = [...new Set(S.workouts.flatMap(w => w.ex.map(e => e.name)))];
      const sel = OPEN.ex && names.includes(OPEN.ex) ? OPEN.ex : names[0];
      const hist = S.workouts.filter(w => w.ex.some(e => e.name === sel)).map(w => { const e = w.ex.find(x => x.name === sel); return { at: w.at, top: Math.max(...e.sets.map(s => s.kg)), vol: e.sets.reduce((a, s) => a + s.reps * s.kg, 0) }; });
      return head('02 · Gym · Dumbbell rack', 'Records.', 'Personal records and how each lift is moving.') +
        block('Personal records', `<ul>${names.length ? names.map(n => `<li class="row"><button class="link" data-ex="${esc(n)}">${esc(n)}</button><span class="r num">${prFor(n)} kg</span></li>`).join('') : empty('Finish a workout on the bench and your PRs show up here.')}</ul>`) +
        (sel ? block(`${esc(sel)} · overload`, lineChart(hist.map(h => h.top), v => v + ' kg') + `<ul style="margin-top:12px">${[...hist].reverse().slice(0, 6).map(h => `<li class="row"><span class="num">${shortDate(h.at)}</span><span class="r num"><span>top ${h.top} kg</span><span>${fmt(h.vol)} kg vol</span></span></li>`).join('')}</ul>`, 'Top set per session') : '');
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
    html() {
      const tab = TAB.board || 'plan', DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const rest = DAYS.filter(d => S.schedule[d] === 'Rest').length;
      const weeks = [5, 4, 3, 2, 1, 0].map(i => ({ x: i ? `-${i}w` : 'now', v: weekVolume(i) }));
      const cons = [3, 2, 1, 0].map(i => { let c = 0; for (let j = 0; j < 7; j++) { const d = new Date(); d.setDate(d.getDate() - i * 7 - j); if (trainedMins(dk(d))) c++; } return c; });
      return head('02 · Gym · Board', 'The plan.', 'Schedule, recovery and the numbers that matter.') +
        tabs('board', [['plan', 'Weekly plan'], ['trend', 'Volume & consistency'], ['bench', 'Benchmarks']], tab) +
        (tab === 'plan' ? `<div class="block">${DAYS.map(d => `<label class="trow"><span>${d}</span><select class="field" data-sched="${d}">${PLAN.map(p => `<option ${S.schedule[d] === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label>`).join('')}</div>
            <div class="block"><p class="sub">${rest} recovery ${rest === 1 ? 'day' : 'days'} this week. ${rest < 1 ? 'Plan at least one. Rest is where you get stronger.' : 'Planned rest days light up the gym on their own.'}</p></div>`
        : tab === 'trend' ? block('Weekly volume', bars(weeks.map(w => ({ x: w.x, v: w.v })), 0), 'kg lifted') +
            block('Consistency', `<div class="stats" style="margin-top:0">${cons.slice(1).map((c, i) => `<div><div class="lbl">${3 - i}w ago</div><div class="v num">${c}<small>/7</small></div></div>`).join('')}</div>`, 'Days trained per week')
        : `<div class="block">${Object.entries(S.bench).map(([k, b]) => {
            let p = 0; if (b.cur != null && b.cur !== '') p = b.time ? Math.min(100, Math.round(sec(b.goal) / sec(b.cur) * 100)) : pct(b.cur, b.goal);
            return `<div class="bench"><div class="t"><span>${b.name}</span><span class="sub num">goal ${b.goal}</span><input class="field num" data-bench="${k}" value="${esc(b.cur ?? '')}" placeholder="${b.time ? 'mm:ss' : '—'}" aria-label="${b.name} current best"></div><div class="bar"><span style="width:${p}%"></span></div></div>`; }).join('')}</div>`);
    },
    wire() { wireTabs('board'); }
  },
  shoes: {
    html() {
      const tab = TAB.shoes || 'log', runs = S.runs;
      const best = runs.length ? runs.reduce((a, r) => sec(r.time) / r.km < sec(a.time) / a.km ? r : a) : null;
      const longest = runs.length ? Math.max(...runs.map(r => +r.km)) : 0;
      const wk = [3, 2, 1, 0].map(i => { let km = 0; for (let j = 0; j < 7; j++) { const d = new Date(); d.setDate(d.getDate() - i * 7 - j); km += runs.filter(r => r.day === dk(d)).reduce((a, r) => a + +r.km, 0); } return { x: i ? `-${i}w` : 'now', v: Math.round(km * 10) / 10 }; });
      return head('02 · Gym · Running', 'Run.', 'Distance and time. Pace works itself out.') +
        tabs('shoes', [['log', 'Log a run'], ['records', 'Records & history']], tab) +
        (tab === 'log' ? `<div class="block gap">${pill({ id: 'km', min: 0, max: 10, step: 0.2, value: 3.2, fmt: v => `${v.toFixed(1)}<small>km</small>`, label: 'Distance', ticks: ['0', '5', '10 km'] })}
            <input class="field num" id="rtime" placeholder="Time, mm:ss" inputmode="numeric">
            <p class="sub num" id="pace">Pace —</p>
            <button class="btn" id="logRun">Log run</button></div>`
        : stats([['Best pace', best ? `${mmss(sec(best.time) / best.km)}<small>/km</small>` : '—'], ['Longest', `${longest || '—'}<small>${longest ? 'km' : ''}</small>`], ['3.2 km', S.bench.run.cur || '—']]) +
          block('Weekly distance', bars(wk, 0), 'km') +
          block('All runs', `<ul>${runs.length ? [...runs].reverse().slice(0, 10).map(r => `<li class="row"><span class="num">${shortDate(r.at)}</span><span class="r num"><span>${r.km} km · ${r.time}</span><span>${mmss(sec(r.time) / r.km)}/km</span>${del('run', r.id)}</span></li>`).join('') : empty('No runs yet.')}</ul>`));
    },
    wire() {
      wireTabs('shoes'); if (!$('#km')) return;
      const upd = () => { const t = sec($('#rtime').value), km = +$('#km').value; $('#pace').textContent = t && km ? `Pace ${mmss(t / km)} /km` : 'Pace —'; };
      wirePill('km', v => `${v.toFixed(1)}<small>km</small>`, upd); $('#rtime').oninput = upd;
      $('#logRun').onclick = () => { const t = $('#rtime').value.trim(), km = +$('#km').value;
        if (!/^\d{1,3}:\d{2}$/.test(t) || !km) return toast('Add a distance and a time like 14:36');
        S.runs.push({ id: uid(), day: K, at: Date.now(), km: km.toFixed(1), time: t });
        if (Math.abs(km - 3.2) < .05 && (!S.bench.run.cur || sec(t) < sec(S.bench.run.cur))) { S.bench.run.cur = t; toast('New 3.2 km best'); } else toast('Run logged');
        commit(); go(null); };
    }
  },
  mat: {
    html() {
      const ms = S.measures, lastM = ms[ms.length - 1] || {};
      const F = [['kg', 'Bodyweight', 'kg'], ['waist', 'Waist', 'cm'], ['chest', 'Chest', 'cm'], ['arm', 'Arm', 'cm']];
      return head('02 · Gym · Progress', 'Progress.', 'Measurements over time. Private to this device.') +
        `<div class="block gap"><div class="two">${F.map(([k, l, u]) => `<input class="field num" id="ms-${k}" type="number" step="0.1" min="0" placeholder="${l} ${u}">`).join('')}</div><button class="btn" id="addMs">Add check-in</button></div>` +
        block('Bodyweight trend', lineChart(ms.filter(m => m.kg).map(m => m.kg), v => v.toFixed(1) + ' kg')) +
        block('Timeline', `<ul>${ms.length ? [...ms].reverse().slice(0, 8).map(m => `<li class="row"><span class="num">${shortDate(m.at)}</span><span class="r num">${F.filter(([k]) => m[k]).map(([k, , u]) => `<span>${m[k]}${u}</span>`).join('')}${del('measure', m.id)}</span></li>`).join('') : empty('Weekly check-ins are plenty. Same time, same conditions.')}</ul>`) +
        photoBlock();
    },
    wire() { $('#addMs').onclick = () => { const m = { id: uid(), day: K, at: Date.now() }; let any = false;
      ['kg', 'waist', 'chest', 'arm'].forEach(k => { const v = +$('#ms-' + k).value; if (v > 0) { m[k] = v; any = true; } });
      if (!any) return toast('Add at least one number'); S.measures.push(m); commit('Check-in saved'); renderPanel(); };
      if ($('#phAdd')) $('#phAdd').onclick = () => $('#phFile').click();
      if ($('#phFile')) $('#phFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
        try { const id = uid(), b = await shrinkImage(f); await bgTx('readwrite', s => s.put(b, PKEY(id))); S.photos.push({ id, day: K }); commit('Photo saved on this device'); renderPanel(); }
        catch { toast('Couldn’t save that photo. Try another one.'); } };
      loadPhotos(); }
  },

  /* ---------- 05 Study / Journal ---------- */
  journal: { html: () => head('05 · Study · Journal', 'Write it down.', HANDLED.journal() ? 'Today’s entry is in. Study’s lit.' : 'A few lines is enough. Tap the notebook.') + stats([['Streak', `${journalStreak()}<small>d</small>`], ['Entries', Object.values(S.journal).filter(j => j.text || j.well).length], ['Today', jday().text ? `${jday().text.trim().split(/\s+/).length}<small>words</small>` : '—']]) + block('Recent', journalLook()), wire: () => wireJournal() },
  jnote: { html: () => head('05 · Study · Notebook', 'Today.', new Date().toLocaleDateString('en-IE', { weekday: 'long', day: 'numeric', month: 'long' })) + journalWrite(false), wire: () => wireJournal() },
  jreflect: { html: () => head('05 · Study · Clock', 'Evening reflection.', 'Three questions. Short answers are fine.') + journalReflect(), wire: () => wireJournal() },
  jlook: { html: () => head('05 · Study · Screens', 'Look back.', 'Every entry, newest first.') + journalLook(), wire: () => wireJournal() },

  /* ---------- 03 Bedroom ---------- */
  bedroom: {
    html() {
      const s = sleepOn(K), days = last7();
      const avg = days.map(d => sleepOn(dk(d)).h).filter(v => v != null);
      return head('03 · Bedroom · Sleep', 'Rest.', W.enabled && wday().sleepq != null ? `Sleep quality ${wday().sleepq}/10 from your wellbeing check-in.` : HANDLED.bedroom() ? 'Seven hours banked. Bedroom’s lit.' : `Aim for ${TARGET.sleep} h. Tap the clock to log last night.`) +
        stats([['Last night', s.h != null ? `${s.h}<small>h</small>` : '—'], ['Energy', s.energy != null ? `${s.energy}<small>/10</small>` : '—'], ['7-day avg', avg.length ? `${(avg.reduce((a, b) => a + b, 0) / avg.length).toFixed(1)}<small>h</small>` : '—']]) +
        block('Sleep, last 7 days', bars(days.map(d => ({ x: wd(d)[0], v: sleepOn(dk(d)).h || 0 })), TARGET.sleep), `Solid = ${TARGET.sleep} h+`) +
        block('Bed and wake times', `<div class="three"><input class="field num" id="bedT" type="time" aria-label="Went to bed" value="${s.bed || ''}"><input class="field num" id="wakeT" type="time" aria-label="Woke up" value="${s.wake || ''}"><button class="btn line" id="saveTimes">Save</button></div>
          <p class="sub" style="margin-top:8px">${bedSpread() != null ? `Your bedtime moved by about ${bedSpread()} minutes across the last 7 nights. Closer together tends to mean better sleep.` : 'Add bed and wake times and the hours are worked out for you.'}</p>`) +
        block('Wind-down', `${S.wind.length ? S.wind.map(w => `<button class="check ${(S.windDone[K] || []).includes(w.id) ? 'done' : ''}" data-wind="${w.id}"><span class="box">${TICK}</span><span class="t">${esc(w.text)}</span></button>`).join('') : empty('Write your own wind-down steps, then tick them off each night.')}
          <div class="two" style="margin-top:10px"><input class="field" id="windNew" placeholder="e.g. Phone on charge outside the room"><button class="btn line" id="windAdd">Add</button></div>${S.wind.length ? `<button class="tbtn" id="windClear" style="margin-top:8px">Remove all steps</button>` : ''}`);
    },
    wire() {
      $('#saveTimes').onclick = () => { const b = $('#bedT').value, w = $('#wakeT').value; if (!b && !w) return toast('Add a time');
        const s = { ...sleepOn(K), bed: b, wake: w }; if (b && w) { let m = (+w.slice(0, 2) * 60 + +w.slice(3)) - (+b.slice(0, 2) * 60 + +b.slice(3)); if (m <= 0) m += 1440; s.h = Math.round(m / 30) / 2; }
        S.sleep[K] = s; commit(s.h != null && b && w ? `Saved: ${s.h} h` : 'Saved'); renderPanel(); };
      $('#windAdd').onclick = () => { const v = $('#windNew').value.trim(); if (!v) return; S.wind.push({ id: uid(), text: v }); commit('Added'); renderPanel(); };
      if ($('#windClear')) $('#windClear').onclick = () => { if ($('#windClear').dataset.sure !== '1') { $('#windClear').dataset.sure = '1'; $('#windClear').textContent = 'Tap again to remove all'; return; } S.wind = []; commit('Removed'); renderPanel(); };
      $$('[data-wind]').forEach(b => b.onclick = () => { const d = S.windDone[K] || (S.windDone[K] = []), i = d.indexOf(b.dataset.wind); i > -1 ? d.splice(i, 1) : d.push(b.dataset.wind); commit(); renderPanel(); });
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
        block('Monthly budget', S.budget ? `<div class="bar"><span style="width:${pct(sumTx(m, 'out'), S.budget)}%"></span></div><p class="sub num" style="margin-top:8px">${eur(sumTx(m, 'out'))} of ${eur(S.budget)} spent · ${sumTx(m, 'out') <= S.budget ? eur(S.budget - sumTx(m, 'out')) + ' left this month' : eur(sumTx(m, 'out') - S.budget) + ' over'}</p>` : '<p class="sub">Set a spending limit for the month and see what’s left.</p>') +
        `<div class="block"><div class="two" style="grid-template-columns:1fr auto"><input class="field num" id="budAmt" type="number" min="0" step="10" placeholder="€ budget for the month" value="${S.budget || ''}" aria-label="Monthly budget in euro"><button class="btn line" id="budSave">Save</button></div></div>` +
        `<div class="block"><button class="btn line" data-cgo="office:weekly">This week’s report</button></div>` +
        block('This month', `<ul>${m.length ? [...m].reverse().slice(0, 8).map(t => `<li class="row"><span>${esc(t.note || { in: 'Income', out: 'Spending', save: 'Savings' }[t.kind])}</span><span class="r num"><span>${shortDate(t.at)}</span><span class="${t.kind === 'out' ? 'neg' : 'pos'}">${t.kind === 'out' ? '−' : '+'}${eur(t.amt)}</span>${del('tx', t.id)}</span></li>`).join('') : empty('Nothing yet this month.')}</ul>`) +
        (today.length ? '' : '');
    },
    wire() { $('#noSpend').onclick = () => { S.nospend[K] = !S.nospend[K]; commit(S.nospend[K] ? 'No-spend day' : 'Unmarked'); renderPanel(); };
      $('#budSave').onclick = () => { const v = Math.max(0, Math.round(+$('#budAmt').value || 0)); S.budget = v; commit(v ? 'Budget saved' : 'Budget removed'); renderPanel(); }; }
  },
  weekly: {
    html() {
      const ds = last7().map(dk), F = ds[0], inW = x => x.day >= F && x.day <= K;
      const trained = ds.filter(k => trainedMins(k) > 0).length, mins = ds.reduce((a, k) => a + trainedMins(k), 0);
      const fed = ds.filter(k => S.meals.some(m => m.day === k)), avgP = fed.length ? Math.round(fed.reduce((a, k) => a + protOn(k), 0) / fed.length) : null, avgK = fed.length ? Math.round(fed.reduce((a, k) => a + kcalOn(k), 0) / fed.length) : null;
      const sl = ds.map(k => sleepOn(k).h).filter(v => v != null), wt = ds.map(k => S.water[k]).filter(v => v != null);
      const tx = S.tx.filter(inW), jn = ds.filter(k => HANDLED.journal && S.journal[k] && (S.journal[k].text || S.journal[k].well)).length;
      const hab = S.habits.length ? Math.round(S.habits.reduce((a, h) => a + ds.filter(k => h.done.includes(k)).length, 0) / (S.habits.length * 7) * 100) : null;
      const handled = ds.map(k => ROOMS.filter(r => r.id !== 'trading' && HANDLED[r.id] && (k === K ? HANDLED[r.id]() : false)).length);
      const R = [
        ['Training', `${trained} of 7 days`, mins ? `${mins} minutes in total` : 'Nothing logged'],
        ['Food', avgP != null ? `${avgP} g protein a day` : 'Nothing logged', avgK != null ? `${fmt(avgK)} kcal a day, on the ${fed.length} day${fed.length > 1 ? 's' : ''} you logged` : ''],
        ['Water', wt.length ? `${(wt.reduce((a, b) => a + b, 0) / wt.length).toFixed(1)} L a day` : 'Nothing logged', wt.length ? `on ${wt.length} day${wt.length > 1 ? 's' : ''}` : ''],
        ['Sleep', sl.length ? `${(sl.reduce((a, b) => a + b, 0) / sl.length).toFixed(1)} h a night` : 'Nothing logged', sl.length ? `${sl.filter(v => v >= TARGET.sleep).length} night${sl.filter(v => v >= TARGET.sleep).length === 1 ? '' : 's'} at ${TARGET.sleep} h or more` : ''],
        ['Money', tx.length ? `${eur(sumTx(tx, 'in'))} in · ${eur(sumTx(tx, 'out'))} out` : 'Nothing logged', sumTx(tx, 'save') ? `${eur(sumTx(tx, 'save'))} saved` : ''],
        ['Journal', `${jn} of 7 days`, ''],
        ['Habits', hab != null ? `${hab}% done` : 'No habits set', '']
      ];
      return head('Command Centre · This week', 'Your week.', `${shortDate(F)} to ${shortDate(K)}. Only what you logged. Days with nothing logged aren’t counted.`) +
        `<div class="block"><ul>${R.map(([l, a, b]) => `<li class="row" style="flex-wrap:wrap"><span><b>${l}</b></span><span class="r num">${a}</span>${b ? `<span class="sub num" style="width:100%">${b}</span>` : ''}</li>`).join('')}</ul></div>` +
        `<div class="block"><button class="btn line" id="wkCopy">Copy as text</button></div>`;
    },
    wire() { $('#wkCopy').onclick = () => { const t = [...$$('#panel .row')].map(r => r.innerText.replace(/\n+/g, ' · ')).join('\n'); navigator.clipboard?.writeText('My week\n' + t).then(() => toast('Copied'), () => toast('Couldn’t copy')); }; }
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

/* ================= 07 Wellbeing & Recovery ================= */
let W = S.well;
if (W && W.simple == null) W.simple = true;   // easy view first (Dec 2026); Full is one tap away and remembered
const SYM = [['pain', 'Pain'], ['fatigue', 'Fatigue'], ['fog', 'Brain fog'], ['stiff', 'Muscle stiffness'], ['head', 'Headache'], ['sleepq', 'Sleep quality'], ['stress', 'Stress'], ['digest', 'Digestive symptoms'], ['sensory', 'Sensory sensitivity']];
const SYM_GROUPS = [['Body', ['pain', 'stiff', 'head']], ['Energy and mind', ['fatigue', 'fog', 'stress', 'sensory']], ['Sleep and digestion', ['sleepq', 'digest']]];
const wday = (k = K) => W.days[k] || (W.days[k] = {});
const easy = () => W.flare || W.noScore;
const cycleDay = () => { const p = [...W.cycle.periods].sort((a, b) => b.start.localeCompare(a.start))[0]; if (!p) return null; return Math.floor((new Date(K) - new Date(p.start)) / 864e5) + 1; };
const onPeriod = k => W.cycle.periods.some(p => k >= p.start && k <= (p.end || p.start));

/* Body map: front and back figures built from simple parts. */
const PARTS = [
  ['head', 'circle', 0, 50, 18], ['neck', 'rect', -7, 68, 14, 12, 3],
  ['shoulderL', 'rect', -48, 80, 22, 20, 8], ['shoulderR', 'rect', 26, 80, 22, 20, 8],
  ['upper', 'rect', -24, 80, 48, 46, 6], ['lower', 'rect', -22, 128, 44, 38, 6],
  ['armL', 'rect', -50, 102, 16, 48, 7], ['armR', 'rect', 34, 102, 16, 48, 7],
  ['forearmL', 'rect', -54, 152, 15, 46, 7], ['forearmR', 'rect', 39, 152, 15, 46, 7],
  ['handL', 'rect', -56, 200, 15, 20, 6], ['handR', 'rect', 41, 200, 15, 20, 6],
  ['hips', 'rect', -24, 168, 48, 28, 8],
  ['thighL', 'rect', -23, 198, 21, 62, 8], ['thighR', 'rect', 2, 198, 21, 62, 8],
  ['kneeL', 'rect', -22, 262, 19, 18, 8], ['kneeR', 'rect', 3, 262, 19, 18, 8],
  ['shinL', 'rect', -21, 282, 17, 58, 7], ['shinR', 'rect', 4, 282, 17, 58, 7],
  ['footL', 'rect', -24, 342, 20, 12, 5], ['footR', 'rect', 4, 342, 20, 12, 5]
];
const PNAME = { head: 'Head', neck: 'Neck', shoulderL: 'Left shoulder', shoulderR: 'Right shoulder', armL: 'Left upper arm', armR: 'Right upper arm', forearmL: 'Left forearm', forearmR: 'Right forearm', handL: 'Left hand', handR: 'Right hand', thighL: 'Left thigh', thighR: 'Right thigh', kneeL: 'Left knee', kneeR: 'Right knee', shinL: 'Left lower leg', shinR: 'Right lower leg', footL: 'Left foot', footR: 'Right foot' };
const SIDE = { f: { upper: 'Chest', lower: 'Abdomen', hips: 'Hips' }, b: { upper: 'Upper back', lower: 'Lower back', hips: 'Glutes' } };
/* Front view is a mirror: the figure's left side is on the viewer's right. */
const areaName = id => { const [s, p] = id.split('-'); if (SIDE[s][p]) return SIDE[s][p]; let n = PNAME[p]; if (s === 'f') n = n.replace(/^Left|^Right/, m => m === 'Left' ? 'Right' : 'Left'); return n + (s === 'b' ? ' (back)' : ''); };
function bodyMap() {
  const sel = new Set(OPEN.flare ? OPEN.flare.areas : []);
  const fig = (side, cx) => PARTS.map(([p, t, dx, y, a, b, rx]) => {
    const id = `${side}-${p}`, on = sel.has(id), cls = `bp${on ? ' on' : ''}`, lab = areaName(id);
    const attrs = `class="${cls}" data-area="${id}" tabindex="0" role="button" aria-pressed="${on}" aria-label="${lab}${on ? ', selected' : ''}"`;
    return t === 'circle' ? `<circle ${attrs} cx="${cx + dx}" cy="${y}" r="${a}"><title>${lab}</title></circle>`
      : `<rect ${attrs} x="${cx + dx}" y="${y}" width="${a}" height="${b}" rx="${rx}"><title>${lab}</title></rect>`;
  }).join('');
  const names = [...sel].map(id => id === 'whole' ? 'Whole body' : areaName(id));
  return `<div class="bodywrap"><p class="maphint" id="mapHint">Tap where you’re experiencing pain.<span>Front of the body on the left, back on the right.</span></p>
    <svg class="body" viewBox="0 0 400 390" role="group" aria-labelledby="mapHint">
    ${fig('f', 110)}${fig('b', 290)}
    <text x="110" y="378" text-anchor="middle">Front</text><text x="290" y="378" text-anchor="middle">Back</text></svg>
    <p class="mapsel" aria-live="polite">${OPEN.flare ? (names.length ? `Selected: ${esc(names.join(', '))}` : 'Nothing selected yet.') : 'Tapping an area starts a new flare-up entry.'}</p></div>`;
}

/* ================= Flare-up log, energy log and GP summary =================
   Rules: everything is optional; nothing is inferred. A missing entry is never zero pain, never a
   missed dose, never "a good day". Times can be approximate. Nothing leaves the device: the PDF is
   built in the browser and downloaded by the person, who decides who sees it. */

const GP_NOTE = 'The Wellness Centre helps you record symptoms and prepare for conversations with your GP. It doesn’t diagnose or treat fibromyalgia, and it isn’t a substitute for medical advice.';
const HARDER = ['Getting up', 'Getting dressed', 'Washing', 'Cooking', 'Eating', 'Sleeping', 'Work or school', 'Looking after others', 'Concentrating', 'Walking', 'Going out'];
const APPROX = [['', 'Set a time'], ['overnight', 'Overnight'], ['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']];
const APPROX_HOUR = { overnight: '03:00', morning: '09:00', afternoon: '15:00', evening: '20:00' };
const WHOLE = 'whole';

const nowLocal = () => { const d = new Date(); return { date: dk(d), time: `${pad(d.getHours())}:${pad(d.getMinutes())}` }; };
const dayWord = k => { const y = new Date(); y.setDate(y.getDate() - 1); return k === K ? 'Today' : k === dk(y) ? 'Yesterday' : new Date(k + 'T12:00').toLocaleDateString('en-IE', { weekday: 'short', day: 'numeric', month: 'short' }); };
const whenText = e => `${dayWord(e.date)}, ${e.approx ? APPROX.find(a => a[0] === e.approx)[1].toLowerCase() : 'around ' + e.time}`;
const areaLabel = id => id === WHOLE ? 'Whole body' : areaName(id);
const sortByWhen = list => [...list].sort((a, b) => (b.date + (b.time || APPROX_HOUR[b.approx] || '')).localeCompare(a.date + (a.time || APPROX_HOUR[a.approx] || '')));
const freshFlare = () => ({ id: null, ...nowLocal(), approx: '', areas: [], pain: null, energy: null, harder: [], tags: [], what: '', helped: '' });
const freshEnergy = () => ({ id: null, ...nowLocal(), approx: '', level: null, note: '' });
const reflow = () => {
  const p = $('#panel'), y = p ? p.scrollTop : 0, wy = scrollY, a = document.activeElement;
  const key = a && a.attributes ? [...a.attributes].find(x => /^data-(f|e|gp)[a-z]*$/.test(x.name)) : null;   // keep keyboard focus on the same control
  renderPanel(); if (p) p.scrollTop = y; scrollTo(0, wy);
  if (key) { const el = document.querySelector(`#panel [${key.name}="${CSS.escape(key.value)}"]`); if (el) el.focus({ preventScroll: true }); }
};

/* ---------- pieces ---------- */
const scale = (attr, cur, label) => `<div class="fscale" role="group" aria-label="${label}">${Array.from({ length: 11 }, (_, i) =>
  `<button type="button" ${attr}="${i}" aria-pressed="${cur === i}" aria-label="${label} ${i} out of 10">${i}</button>`).join('')}</div>
  <p class="fhint">${cur == null ? 'Not recorded. That’s fine.' : `${cur} out of 10 · tap it again to clear`}</p>`;
const whenPicker = (draft, pre) => `<fieldset class="ffield"><legend>When</legend>
  <div class="chips">${APPROX.map(([v, l]) => `<button type="button" class="chip" data-${pre}approx="${v}" aria-pressed="${draft.approx === v}">${l}</button>`).join('')}</div>
  <div class="two" style="margin-top:8px"><label class="flab">Day<input class="field num" type="date" max="${K}" data-${pre}date value="${draft.date}"></label>
  ${draft.approx ? `<p class="fhint" style="align-self:end">${APPROX.find(a => a[0] === draft.approx)[1]}, no exact time</p>` : `<label class="flab">Time<input class="field num" type="time" data-${pre}time value="${draft.time}"></label>`}</div></fieldset>`;
const note = `<p class="gpnote">${GP_NOTE}</p>`;

/* ---------- flare-up log block on the Sanctuary page ---------- */
function flareLogBlock() {
  const list = sortByWhen(W.flares), shown = OPEN.allFlares ? list : list.slice(0, 5);
  const en = sortByWhen(W.energyLog).filter(e => e.date === K);
  return `<div class="block flog"><div class="bh"><h2>Flare-up log</h2><span class="sub">${list.length ? list.length + ' logged' : ''}</span></div>
    <div class="two"><button class="btn" data-fnew>Log a flare-up</button><button class="btn line" data-enew>Log energy</button></div>
    <ul class="flist">${shown.map(f => `<li><button class="frow" data-fedit="${f.id}"><span class="fw">${esc(whenText(f))}</span>
      <span class="fd">${esc([f.areas.length ? f.areas.slice(0, 3).map(areaLabel).join(', ') + (f.areas.length > 3 ? ` +${f.areas.length - 3}` : '') : '', f.pain != null ? `Pain ${f.pain}/10` : '', f.harder.length ? 'Harder: ' + f.harder.slice(0, 2).join(', ').toLowerCase() : ''].filter(Boolean).join(' · ') || 'Time only')}</span></button></li>`).join('') || '<li class="empty">No flare-ups logged.</li>'}</ul>
    ${list.length > 5 ? `<button class="tbtn" data-fall>${OPEN.allFlares ? 'Show fewer' : `Show all ${list.length}`}</button>` : ''}
    ${en.length ? `<p class="sub" style="margin-top:12px">Energy today: ${en.map(e => `<button class="link" data-eedit="${e.id}">${e.level != null ? e.level + '/10' : 'noted'} ${e.approx ? APPROX.find(a => a[0] === e.approx)[1].toLowerCase() : e.time}</button>`).join(' · ')}</p>` : ''}
    <button class="btn line" data-gpopen style="margin-top:12px">Preview GP summary</button>
    ${note}</div>`;
}

/* ---------- forms ---------- */
function flareForm() {
  const f = OPEN.flare, editing = !!f.id;
  return `<div class="ffrm"><div class="lbl">Flare-up log · ${editing ? 'Edit entry' : 'New entry'}</div>
    <h1>${editing ? 'Edit flare-up.' : 'Log a flare-up.'}</h1>
    <p class="sub">Everything is optional. Save with just the time if that’s all you can manage, and add more later.</p>
    <div class="two" style="margin-top:16px"><button class="btn" data-fsave>Save${editing ? ' changes' : ' now'}</button><button class="btn line" data-fcancel>Cancel</button></div>
    ${whenPicker(f, 'f')}
    <fieldset class="ffield"><legend>Where</legend>
      <p class="fhint">Tap the body map${matchMedia('(max-width:900px)').matches ? ' above' : ''}, or choose from the list.</p>
      <div class="chips">${f.areas.map(a => `<button type="button" class="chip" aria-pressed="true" data-farea="${a}" aria-label="Remove ${esc(areaLabel(a))}">${esc(areaLabel(a))} ×</button>`).join('') || '<span class="fhint">No areas chosen.</span>'}</div>
      <details class="flistpick"${OPEN.flist ? ' open' : ''}><summary data-flist>Choose from a list</summary>
        <div class="chips" style="margin-top:8px"><button type="button" class="chip" data-farea="${WHOLE}" aria-pressed="${f.areas.includes(WHOLE)}">Whole body</button></div>
        ${[['b', 'Back of body'], ['f', 'Front of body']].map(([s, t]) => `<div class="fhint" style="margin:12px 0 6px">${t}</div><div class="chips">${PARTS.map(p => `${s}-${p[0]}`).map(id => `<button type="button" class="chip" data-farea="${id}" aria-pressed="${f.areas.includes(id)}">${esc(areaName(id).replace(' (back)', ''))}</button>`).join('')}</div>`).join('')}
      </details></fieldset>
    <fieldset class="ffield"><legend>Pain level</legend>${scale('data-fpain', f.pain, 'Pain level')}</fieldset>
    <fieldset class="ffield"><legend>Energy <span class="fhint">optional</span></legend>${scale('data-fen', f.energy, 'Energy')}</fieldset>
    <fieldset class="ffield"><legend>What was harder than usual?</legend><div class="chips">${HARDER.map(h => `<button type="button" class="chip" data-fhard="${h}" aria-pressed="${f.harder.includes(h)}">${h}</button>`).join('')}</div></fieldset>
    <fieldset class="ffield"><legend>Anything around it? <span class="fhint">optional</span></legend><div class="chips">${FTAGS.map(h => `<button type="button" class="chip" data-ftag="${h}" aria-pressed="${(f.tags || []).includes(h)}">${h}</button>`).join('')}</div><p class="fhint">Only what you noticed. This shows what tends to come together, never what causes it.</p></fieldset>
    <label class="ffield flab">What happened<textarea class="field area" data-fwhat rows="3" placeholder="For example: Around 2 a.m., hip pain woke me and I couldn’t get back to sleep.">${esc(f.what)}</textarea></label>
    <label class="ffield flab">What helped a little<textarea class="field area" data-fhelped rows="2" placeholder="Your own notes, like a pillow setup or resting somewhere comfortable.">${esc(f.helped)}</textarea></label>
    <div class="two" style="margin-top:16px"><button class="btn" data-fsave>Save${editing ? ' changes' : ''}</button>${editing ? '<button class="btn line" data-fdel>Delete entry</button>' : '<button class="btn line" data-fcancel>Cancel</button>'}</div>
    ${note}</div>`;
}
function energyForm() {
  const e = OPEN.energy, editing = !!e.id;
  return `<div class="ffrm"><div class="lbl">Energy · ${editing ? 'Edit entry' : 'New entry'}</div><h1>Log energy.</h1>
    <p class="sub">As often as you like. Leave the number blank if a note says it better.</p>
    ${whenPicker(e, 'e')}
    <fieldset class="ffield"><legend>Energy</legend>${scale('data-elevel', e.level, 'Energy')}</fieldset>
    <label class="ffield flab">Note <span class="fhint">optional</span><textarea class="field area" data-enote rows="2">${esc(e.note)}</textarea></label>
    <div class="two" style="margin-top:16px"><button class="btn" data-esave>Save</button>${editing ? '<button class="btn line" data-edel>Delete entry</button>' : '<button class="btn line" data-ecancel>Cancel</button>'}</div></div>`;
}

/* ---------- GP summary ---------- */
const RANGES = [['day', 'Day', 1], ['week', 'Week', 7], ['month', 'Month', 30], ['year', 'Year', 365]];
function gpData(range = OPEN.gpRange || 'week') {
  const n = RANGES.find(r => r[0] === range)[2], days = Array.from({ length: n }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (n - 1 - i)); return dk(d); });
  const from = days[0], inR = x => x.date >= from && x.date <= K;
  const flares = sortByWhen(W.flares.filter(inR)), energy = sortByWhen(W.energyLog.filter(inR));
  const tally = arr => Object.entries(arr.reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);
  const pains = flares.map(f => f.pain).filter(v => v != null), lv = energy.map(e => e.level).filter(v => v != null);
  const flareDays = new Set(flares.map(f => f.date));
  const buckets = range === 'year'
    ? Array.from({ length: 12 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 11 + i); const m = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; return [d.toLocaleDateString('en-IE', { month: 'narrow' }), flares.filter(f => f.date.startsWith(m)).length]; })
    : days.map(k => [range === 'month' ? (k.endsWith('-01') || k === days[0] ? String(+k.slice(8)) : '') : new Date(k + 'T12:00').toLocaleDateString('en-IE', { weekday: 'narrow' }), flares.filter(f => f.date === k).length]);
  const takenIds = days.flatMap(k => W.taken[k] || []);
  const meds = W.meds.filter(m => (m.start || '') <= K && (!m.end || m.end >= from)).map(m => ({ name: m.name, start: m.start, end: m.end, marked: takenIds.filter(i => i === m.id).length }));
  return { range, n, from, to: K, days, flares, energy, flareDays: flareDays.size, pains, lv, buckets,
    areas: tally(flares.flatMap(f => f.areas)), harder: tally(flares.flatMap(f => f.harder)),
    words: flares.filter(f => f.what.trim()).slice(0, 6), helped: flares.filter(f => f.helped.trim()).slice(0, 6), meds };
}
const rangeLabel = g => g.n === 1 ? `Today, ${new Date(g.to + 'T12:00').toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })}`
  : `${{ 7: 'Last 7 days', 30: 'Last 30 days', 365: 'Last 12 months' }[g.n]} · ${new Date(g.from + 'T12:00').toLocaleDateString('en-IE', { day: 'numeric', month: 'short', year: 'numeric' })} to ${new Date(g.to + 'T12:00').toLocaleDateString('en-IE', { day: 'numeric', month: 'short', year: 'numeric' })}`;
function gpLines(g) {
  const L = [];
  L.push(g.flares.length ? `${g.flares.length} flare-up${g.flares.length > 1 ? 's' : ''} logged, on ${g.flareDays} of ${g.n} day${g.n > 1 ? 's' : ''}.` : 'No flare-ups logged in this period.');
  L.push('Days with nothing logged are not counted as pain-free or as good days.');
  if (g.pains.length) L.push(`Pain level recorded for ${g.pains.length} of ${g.flares.length} flare-up${g.flares.length > 1 ? 's' : ''}: ${Math.min(...g.pains) === Math.max(...g.pains) ? g.pains[0] : `from ${Math.min(...g.pains)} to ${Math.max(...g.pains)}`} out of 10.`);
  else if (g.flares.length) L.push('No pain levels were recorded.');
  const tg = Object.entries(g.flares.flatMap(f => f.tags || []).reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);
  if (tg.length) L.push(`Noted around flare-ups: ${tg.map(([t, c]) => `${t.toLowerCase()} (${c})`).join(', ')}.`);
  if (g.energy.length) L.push(`Energy logged ${g.energy.length} time${g.energy.length > 1 ? 's' : ''}${g.lv.length ? `, from ${Math.min(...g.lv)} to ${Math.max(...g.lv)} out of 10` : ''}.`);
  return L;
}
const inc = k => (OPEN.gpInc || {})[k] !== false;
function gpPreview() {
  const g = gpData();
  const max = Math.max(1, ...g.buckets.map(b => b[1])), bw = 300 / g.buckets.length;
  const chart = `<svg class="gpchart" viewBox="0 0 300 90" role="img" aria-label="Flare-ups logged per ${g.range === 'year' ? 'month' : 'day'}">${g.buckets.map(([l, v], i) => `<rect x="${i * bw + bw * .15}" y="${70 - (v / max) * 60}" width="${bw * .7}" height="${Math.max((v / max) * 60, v ? 2 : .6)}"/><text x="${i * bw + bw / 2}" y="86" text-anchor="middle">${l}</text>`).join('')}</svg>`;
  const counts = Object.fromEntries(g.areas);
  const fig = (side, cx) => PARTS.map(([p, t, dx, y, a, b, rx]) => { const c = counts[`${side}-${p}`] || 0, cls = c ? `on c${Math.min(c, 3)}` : '';
    return t === 'circle' ? `<circle class="${cls}" cx="${cx + dx}" cy="${y}" r="${a}"/>` : `<rect class="${cls}" x="${cx + dx}" y="${y}" width="${a}" height="${b}" rx="${rx}"/>`; }).join('');
  const sec = (k, title, body) => inc(k) ? `<section class="gps"><h3>${title}</h3>${body}</section>` : '';
  return `<div class="gpwrap"><div class="two" style="margin-bottom:16px"><button class="btn line" data-gpclose>← Back</button><button class="btn" data-gppdf>Download PDF</button></div>
    <div class="seg" role="group" aria-label="Period">${RANGES.map(([v, l]) => `<button type="button" data-gprange="${v}" aria-pressed="${g.range === v}">${l}</button>`).join('')}</div>
    <fieldset class="ffield"><legend>Include</legend><div class="chips">${[['chart', 'Chart'], ['map', 'Body map'], ['harder', 'Daily impact'], ['words', 'In my own words'], ['helped', 'What helped'], ['energy', 'Energy'], ['meds', 'Medication']].map(([k, l]) => `<button type="button" class="chip" data-gpinc="${k}" aria-pressed="${inc(k)}">${l}</button>`).join('')}</div>
      <p class="fhint">Only you see this. The PDF is made on this device and nothing is sent anywhere. You choose who to give it to.</p></fieldset>
    <article class="gpdoc" aria-label="GP summary preview"><div class="lbl">GP summary · self-recorded</div><h2>Flare-up summary</h2><p class="gpr">${rangeLabel(g)}</p>
      ${note}<ul class="gpov">${gpLines(g).map(l => `<li>${l}</li>`).join('')}</ul>
      ${sec('chart', `Flare-ups logged per ${g.range === 'year' ? 'month' : 'day'}`, chart)}
      ${sec('map', 'Where', g.areas.length ? `<div class="gpmap"><svg class="body small" viewBox="0 0 400 390" aria-hidden="true">${fig('f', 110)}${fig('b', 290)}<text x="110" y="378" text-anchor="middle">Front</text><text x="290" y="378" text-anchor="middle">Back</text></svg><ul>${g.areas.slice(0, 8).map(([a, c]) => `<li>${esc(areaLabel(a))} <span class="num">${c}</span></li>`).join('')}</ul></div>` : '<p class="sub">No areas recorded.</p>')}
      ${sec('harder', 'Harder than usual', g.harder.length ? `<ul class="gpl">${g.harder.map(([h, c]) => `<li>${esc(h)} <span class="num">${c}×</span></li>`).join('')}</ul>` : '<p class="sub">Nothing recorded.</p>')}
      ${sec('words', 'In my own words', g.words.length ? `<ul class="gpq">${g.words.map(f => `<li><span>${esc(whenText(f))}</span>${esc(f.what)}</li>`).join('')}</ul>` : '<p class="sub">No notes written.</p>')}
      ${sec('helped', 'What helped a little', g.helped.length ? `<ul class="gpq">${g.helped.map(f => `<li><span>${esc(whenText(f))}</span>${esc(f.helped)}</li>`).join('')}</ul>` : '<p class="sub">Nothing noted.</p>')}
      ${sec('energy', 'Energy', g.energy.length ? `<ul class="gpl">${g.energy.slice(0, 10).map(e => `<li>${esc(whenText(e))} <span class="num">${e.level != null ? e.level + '/10' : ''}</span>${e.note ? ` · ${esc(e.note)}` : ''}</li>`).join('')}</ul>` : '<p class="sub">No energy logged.</p>')}
      ${sec('meds', 'Medication, as recorded by me', g.meds.length ? `<ul class="gpl">${g.meds.map(m => `<li>${esc(m.name)} · ${m.start ? shortDate(m.start) : '—'} to ${m.end ? shortDate(m.end) : 'now'}${m.marked ? ` · marked as taken ${m.marked}×` : ''}</li>`).join('')}</ul><p class="fhint">Only what I entered. Times not marked are not counted as missed.</p>` : '<p class="sub">No medication recorded.</p>')}
      <p class="gpfoot">Prepared by me with The Wellness Centre on ${new Date().toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })}. Self-recorded notes, not a medical record.</p></article></div>`;
}

/* ---------- PDF (A4, one page where it fits) ---------- */
async function gpPdf() {
  if (!window.CCPDF) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'js/pdf.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
  const g = gpData(), P = CCPDF.doc(), M = 48, Wd = 595 - M * 2, ink = 0.09, mid = 0.38, soft = 0.62;
  let y = M;
  const need = h => { if (y + h > 842 - M) { P.page(); y = M; } };
  const para = (t, o = {}) => { const s = o.size || 10, lh = s * 1.4; P.wrap(t, o.w || Wd, s, o.bold).forEach(l => { need(lh); P.text(o.x || M, y + s, l, { size: s, bold: o.bold, gray: o.gray ?? ink }); y += lh; }); };
  const h3 = t => { y += 10; need(30); P.text(M, y + 11, t, { size: 11, bold: true, gray: ink }); y += 18; };
  P.text(M, y + 8, 'GP SUMMARY · SELF-RECORDED', { size: 8, gray: soft }); y += 18;
  P.text(M, y + 22, 'Flare-up summary', { size: 22, bold: true, gray: ink }); y += 32;
  para(rangeLabel(g), { gray: mid }); y += 6;
  const nl = P.wrap(GP_NOTE, Wd - 24, 9); P.rect(M, y, Wd, nl.length * 12.6 + 16, { stroke: 0.8, w: 0.6 }); nl.forEach((l, i) => P.text(M + 12, y + 18 + i * 12.6, l, { size: 9, gray: mid })); y += nl.length * 12.6 + 28;
  gpLines(g).forEach(l => para('•  ' + l));
  if (inc('chart')) {
    h3(`Flare-ups logged per ${g.range === 'year' ? 'month' : 'day'}`); need(80);
    const max = Math.max(1, ...g.buckets.map(b => b[1])), bw = Wd / g.buckets.length;
    g.buckets.forEach(([l, v], i) => { const h = (v / max) * 50; P.rect(M + i * bw + bw * .15, y + 52 - Math.max(h, 0.6), bw * .7, Math.max(h, 0.6), { fill: v ? 0.25 : 0.85 }); if (l) P.text(M + i * bw + bw / 2 - P.width(l, 7) / 2, y + 64, l, { size: 7, gray: soft }); });
    y += 72;
  }
  if (inc('map') && g.areas.length) {
    h3('Where'); need(170);
    const counts = Object.fromEntries(g.areas), sc = 0.42;
    [['f', 0], ['b', 1]].forEach(([s, k]) => { const ox = M + k * 95; PARTS.forEach(([p, t, dx, py, a, b]) => { const c = counts[`${s}-${p}`] || 0, st = { fill: c ? [0.6, 0.42, 0.25][Math.min(c, 3) - 1] : 0.9 };
      t === 'circle' ? P.circle(ox + (60 + dx) * sc, y + py * sc, a * sc, st) : P.rect(ox + (60 + dx) * sc, y + py * sc, a * sc, b * sc, st); });
      P.text(ox + 60 * sc - P.width(k ? 'Back' : 'Front', 8) / 2, y + 160, k ? 'Back' : 'Front', { size: 8, gray: soft }); });
    const y0 = y; g.areas.slice(0, 10).forEach(([a, c], i) => { P.text(M + 210, y0 + 10 + i * 14, `${areaLabel(a)}  ·  ${c}`, { size: 9.5, gray: ink }); });
    y += 168;
  }
  if (inc('harder') && g.harder.length) { h3('Harder than usual'); para(g.harder.map(([h, c]) => `${h} (${c})`).join('   ·   ')); }
  if (inc('words') && g.words.length) { h3('In my own words'); g.words.forEach(f => { para(whenText(f), { size: 8.5, gray: soft }); para(f.what); y += 4; }); }
  if (inc('helped') && g.helped.length) { h3('What helped a little'); g.helped.forEach(f => para(`${whenText(f)}: ${f.helped}`)); }
  if (inc('energy') && g.energy.length) { h3('Energy'); para(g.energy.slice(0, 10).map(e => `${whenText(e)}${e.level != null ? ' ' + e.level + '/10' : ''}${e.note ? ' (' + e.note + ')' : ''}`).join('   ·   ')); }
  if (inc('meds') && g.meds.length) { h3('Medication, as recorded by me'); g.meds.forEach(m => para(`${m.name}: ${m.start || '?'} to ${m.end || 'now'}${m.marked ? `, marked as taken ${m.marked} time${m.marked > 1 ? 's' : ''}` : ''}`)); para('Only what I entered. Times not marked are not counted as missed.', { size: 8.5, gray: soft }); }
  y += 12; para(`Prepared by me with The Wellness Centre on ${new Date().toLocaleDateString('en-IE', { day: 'numeric', month: 'long', year: 'numeric' })}. Self-recorded notes, not a medical record.`, { size: 8.5, gray: soft });
  const blob = new Blob([P.output()], { type: 'application/pdf' }), url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = `GP-summary-${g.range}-${K}.pdf`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  window.CC_LAST_PDF = blob; toast('PDF downloaded to this device');
}

/* ---------- events ---------- */
function flareArea(id) { const a = OPEN.flare.areas, i = a.indexOf(id); i > -1 ? a.splice(i, 1) : a.push(id); renderStage(); reflow(); }
function openFlare(f) { TAB.well = 'today'; OPEN.energy = null; OPEN.gp = false; OPEN.flare = f ? JSON.parse(JSON.stringify(f)) : freshFlare(); renderStage(); renderPanel(); renderDock(); const p = $('#panel'); if (p) p.scrollTop = 0; }
function closeForms() { OPEN.flare = null; OPEN.energy = null; OPEN.flist = false; renderStage(); renderPanel(); }
const clean = f => { const x = { ...f }; if (x.approx) x.time = APPROX_HOUR[x.approx]; if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date) || x.date > K) x.date = K; if (!/^\d{2}:\d{2}$/.test(x.time || '')) x.time = nowLocal().time; return x; };

document.addEventListener('click', e => {
  const t = e.target, q = a => t.closest(`[${a}]`); let x;
  if (x = q('data-mood')) { const v = +x.dataset.mood; if (W.mood[K] === v) delete W.mood[K]; else W.mood[K] = v; commit(W.mood[K] ? 'Saved for today' : 'Cleared'); renderStage(); return renderPanel(); }
  if (x = q('data-wwater')) { (W.water[K] || (W.water[K] = [])).push(+x.dataset.wwater); commit(`+${x.dataset.wwater} ml`); return renderPanel(); }
  if (q('data-wundo')) { (W.water[K] || []).pop(); commit('Removed'); return renderPanel(); }
  if (x = q('data-ics')) { const a = W.appts.find(y => y.id === x.dataset.ics); if (a) apptIcs(a); return; }
  if (q('data-vrec')) return toggleRec();
  if (x = q('data-vdel')) { if (x.dataset.sure !== '1') { x.dataset.sure = '1'; x.textContent = 'Tap again to delete'; return; } const id = x.dataset.vdel; bgTx('readwrite', s => s.delete(VKEY(id))).catch(() => {}); W.voice = W.voice.filter(v => v.id !== id); commit('Voice note deleted'); return renderPanel(); }
  if (q('data-planedit')) { OPEN.planEdit = true; return renderPanel(); }
  if (q('data-plandone')) { OPEN.planEdit = false; return renderPanel(); }
  if (x = q('data-wbig')) { const v = x.dataset.wbig; W.big = v ? v === '1' : !W.big; applyLook(); commit(W.big ? 'Bigger text on' : 'Normal text'); return renderPanel(); }
  if (x = q('data-ftag')) { const a = OPEN.flare.tags || (OPEN.flare.tags = []), i = a.indexOf(x.dataset.ftag); i > -1 ? a.splice(i, 1) : a.push(x.dataset.ftag); return reflow(); }
  if (q('data-fnew')) return openFlare();
  if (x = q('data-fedit')) return openFlare(W.flares.find(f => f.id === x.dataset.fedit));
  if (q('data-fall')) { OPEN.allFlares = !OPEN.allFlares; return reflow(); }
  if (q('data-fcancel') || q('data-ecancel')) return closeForms();
  if (q('data-fsave')) { const f = clean(OPEN.flare); if (f.id) W.flares[W.flares.findIndex(y => y.id === f.id)] = f; else W.flares.push({ ...f, id: uid(), loggedAt: new Date().toISOString() }); OPEN.flare = null; commit('Flare-up saved'); return closeForms(); }
  if (q('data-fdel')) { W.flares = W.flares.filter(f => f.id !== OPEN.flare.id); OPEN.flare = null; commit('Entry deleted'); return closeForms(); }
  if (x = q('data-fapprox')) { OPEN.flare.approx = x.dataset.fapprox; if (!OPEN.flare.approx && !/^\d{2}:\d{2}$/.test(OPEN.flare.time)) OPEN.flare.time = nowLocal().time; return reflow(); }
  if (x = q('data-farea')) return flareArea(x.dataset.farea);
  if (x = q('data-fpain')) { const v = +x.dataset.fpain; OPEN.flare.pain = OPEN.flare.pain === v ? null : v; return reflow(); }
  if (x = q('data-fen')) { const v = +x.dataset.fen; OPEN.flare.energy = OPEN.flare.energy === v ? null : v; return reflow(); }
  if (x = q('data-fhard')) { const h = OPEN.flare.harder, i = h.indexOf(x.dataset.fhard); i > -1 ? h.splice(i, 1) : h.push(x.dataset.fhard); return reflow(); }
  if (q('data-flist')) { e.preventDefault(); OPEN.flist = !OPEN.flist; return reflow(); }
  if (q('data-enew')) { TAB.well = 'today'; OPEN.flare = null; OPEN.energy = freshEnergy(); renderStage(); renderPanel(); return; }
  if (x = q('data-eedit')) { OPEN.energy = JSON.parse(JSON.stringify(W.energyLog.find(y => y.id === x.dataset.eedit))); renderPanel(); return; }
  if (x = q('data-eapprox')) { OPEN.energy.approx = x.dataset.eapprox; return reflow(); }
  if (x = q('data-elevel')) { const v = +x.dataset.elevel; OPEN.energy.level = OPEN.energy.level === v ? null : v; return reflow(); }
  if (q('data-esave')) { const v = clean(OPEN.energy); if (v.id) W.energyLog[W.energyLog.findIndex(y => y.id === v.id)] = v; else W.energyLog.push({ ...v, id: uid(), loggedAt: new Date().toISOString() }); OPEN.energy = null; commit('Energy saved'); return closeForms(); }
  if (q('data-edel')) { W.energyLog = W.energyLog.filter(y => y.id !== OPEN.energy.id); OPEN.energy = null; commit('Entry deleted'); return closeForms(); }
  if (q('data-gpopen')) { OPEN.flare = null; OPEN.energy = null; OPEN.gp = true; TAB.well = 'meds'; WSPOT = null; renderStage(); renderPanel(); renderDock(); const p = $('#panel'); if (p) p.scrollTop = 0; return; }
  if (q('data-gpclose')) { OPEN.gp = false; return renderPanel(); }
  if (x = q('data-gprange')) { OPEN.gpRange = x.dataset.gprange; return reflow(); }
  if (x = q('data-gpinc')) { OPEN.gpInc = { ...(OPEN.gpInc || {}), [x.dataset.gpinc]: !inc(x.dataset.gpinc) }; return reflow(); }
  if (q('data-gppdf')) { gpPdf().catch(() => toast('Couldn’t make the PDF. Try again.')); return; }
});
document.addEventListener('input', e => {
  const t = e.target, f = OPEN.flare, en = OPEN.energy;
  if (f && t.matches('[data-fwhat]')) f.what = t.value;
  if (f && t.matches('[data-fhelped]')) f.helped = t.value;
  if (f && t.matches('[data-fdate]')) f.date = t.value;
  if (f && t.matches('[data-ftime]')) f.time = t.value;
  if (en && t.matches('[data-enote]')) en.note = t.value;
  if (en && t.matches('[data-edate]')) en.date = t.value;
  if (en && t.matches('[data-etime]')) en.time = t.value;
});

/* ================= Simple view home and first-time introduction ================= */
const WROOMICON = { today: 'leaf', energy: 'bed', movement: 'person-simple-tai-chi', nourish: 'bowl-steam', meds: 'chats-circle', garden: 'plant' };
const WEXTRAICON = { cycle: 'drop', journal: 'notebook', insights: 'chart-line', pamper: 'flower', notes: 'note-pencil', plan: 'lifebuoy', water: 'drop-half', privacy: 'gear-six' };
/* Expandable section: keeps long pages calm. Open/closed is remembered while you use the app. */
const SECDEF = { look: 1, meds: 1 };
const xsec = (key, title, sub, inner) => { const open = OPEN.sg && key in OPEN.sg ? OPEN.sg[key] : !!SECDEF[key];
  return `<details class="sgrp" data-sgrp="${key}" ${open ? 'open' : ''}><summary><span><b>${title}</b><small>${sub}</small></span><i class="ph-light ph-caret-down" aria-hidden="true"></i></summary><div class="sgb">${inner}</div></details>`; };
document.addEventListener('toggle', e => { const d = e.target; if (d.classList && d.classList.contains('sgrp')) (OPEN.sg || (OPEN.sg = {}))[d.dataset.sgrp] = d.open; }, true);
function simpleHome() {
  const card = (attr, icon, title, desc) => `<button class="h2card" ${attr}><i class="ph-light ph-${icon} h2ic" aria-hidden="true"></i><span class="h2tx"><b>${title}</b><small>${desc}</small></span></button>`;
  const main = WLIST.filter(([id]) => WROOMICON[id] && !W.cust.hidden.includes(id));
  return `<div class="home2 wel">
    <div class="h2main">
      <p class="h2kick">The Wellness Centre · Simple view</p>
      <h1 class="h2title">Take your time${W.cust.greet ? ', ' + esc(W.cust.greet) : ''}.<br>Choose what feels useful right now.</h1>
      <p class="h2sub">Nothing is required.</p>
      ${moodRow()}
      <h2 class="h2sec"><span>Log how you are</span></h2>
      <div class="h2grid g3">
        ${card('data-fnew', 'clipboard-text', 'Log a flare-up', 'Record how you’re feeling')}
        ${card('data-enew', 'battery-medium', 'Log energy', 'Note your energy level')}
        ${card('data-wtab="meds"', 'pill', 'Medication log', 'Note what you’ve taken')}
      </div>
      <h2 class="h2sec"><span>Look after yourself</span></h2>
      <div class="h2grid g3">
        ${card('data-wtab="garden"', 'wind', 'Breathe', 'A slow breathing guide')}
        ${card('data-wtab="water"', 'drop-half', 'Water', waterToday() ? `${waterToday()} ml today` : 'A sip at a time')}
        ${card('data-wmeals', 'bowl-steam', 'Easy meals', 'Ten easy meals, with recipes')}
      </div>
      <h2 class="h2sec"><span>Plan and share</span></h2>
      <div class="h2grid g3">
        ${card('data-wtab="plan"', 'lifebuoy', 'Bad day plan', planHas() ? 'Ready for a hard day' : 'Write it on a good day')}
        ${card('data-wtab="journal"', 'microphone', 'Journal', 'Write, or say it out loud')}
        ${card('data-gpopen', 'file-text', 'GP summary', 'A page to share with your GP')}
      </div>
      <p class="h2flare">${W.flare ? 'Flare mode is on. Rest is part of the plan. ' : ''}<button class="linkbtn" data-flarequick>${W.flare ? 'Turn off flare mode' : 'Having a harder day? Turn on flare mode'}</button></p>
    </div>
    <figure class="h2photo"><img src="images/site/simple-wellness.webp" alt="A soft armchair by a sunny window with plants and a mug" width="454" height="570"></figure>
    <nav class="h2strip" aria-label="Wellness rooms">${main.map(([id, name]) => `<button data-wtab="${id}"><i class="ph-light ph-${WROOMICON[id]}" aria-hidden="true"></i><span>${name.replace(' Room', '')}</span></button>`).join('')}</nav>
    <p class="h2foot"><a href="index.html">Start page</a> · Saved on this device only · <button class="linkbtn" data-corner="exportBtn">Export</button> · <button class="linkbtn" data-corner="importBtn">Import</button> · <button class="linkbtn" data-wbig>${W.big ? 'Normal text' : 'Bigger text'}</button> · <a href="signout.html">Sign out</a></p>
  </div>`;
}
/* ---------- one-tap day check-in, water, bad day plan, appointment calendar files, voice notes ---------- */
const MOODS = [[3, 'smiley', 'Good day'], [2, 'smiley-meh', 'So-so'], [1, 'smiley-sad', 'Hard day']];
const moodRow = () => { const m = W.mood[K];
  return `<div class="mood" role="group" aria-label="How is today?"><span class="mq">How is today?</span>${MOODS.map(([v, ic, l]) => `<button type="button" data-mood="${v}" aria-pressed="${m === v}"><i class="ph-light ph-${ic}" aria-hidden="true"></i>${l}</button>`).join('')}${m ? '<span class="mq sub">Saved. Tap again to clear.</span>' : ''}</div>`; };
const waterToday = () => (W.water[K] || []).reduce((a, b) => a + b, 0);
const planHas = () => Object.values(W.plan || {}).some(v => (v || '').trim());
const PLANQ = [['helps', 'What helps me', 'Heat pack, lying down in a dark room, a warm bath…'], ['who', 'Who I can text', 'Names, and what to ask them for'], ['meals', 'Easy food I can manage', 'Things that need no cooking, or a freezer meal'], ['kind', 'Something kind to read', 'What you would say to a friend on a day like this']];
const FTAGS = ['Cold weather', 'Damp or rain', 'Weather change', 'Poor sleep', 'Overdid it', 'Stress'];
const icsEsc = s => String(s).replace(/[\\,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
function apptIcs(a) {
  const d = a.date.replace(/-/g, ''), stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), nx = new Date(a.date + 'T12:00'); nx.setDate(nx.getDate() + 1);
  const when = a.time ? [`DTSTART:${d}T${a.time.replace(':', '')}00`, 'DURATION:PT1H'] : [`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${dk(nx).replace(/-/g, '')}`];
  const alarm = tr => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc('Appointment: ' + a.who)}`, `TRIGGER:${tr}`, 'END:VALARM'];
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//The Wellness Centre//EN', 'BEGIN:VEVENT', `UID:${a.id}@wellness-centre`, `DTSTAMP:${stamp}`, ...when, `SUMMARY:${icsEsc('Appointment: ' + a.who)}`, ...alarm(a.time ? '-P1D' : '-PT15H'), ...(a.time ? alarm('-PT1H') : []), 'END:VEVENT', 'END:VCALENDAR'];
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' })), el = document.createElement('a');
  el.href = url; el.download = `appointment-${a.date}.ics`; document.body.append(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  toast('Calendar file saved. Open it to add the reminder to your phone.');
}
const VKEY = id => `voice.${window.CC_UID || 'local'}.${id}`;
let REC = null;
function voiceBlock() {
  const v = [...(W.voice || [])].sort((a, b) => b.at - a.at);
  return block('Voice notes', `<p class="sub" style="margin-bottom:10px">For days when writing is too much. Recordings stay on this device only. They aren’t sent anywhere and aren’t in Export.</p>
    <button class="btn ${REC ? '' : 'line'}" data-vrec><i class="ph-light ph-${REC ? 'stop' : 'microphone'}" aria-hidden="true"></i> ${REC ? 'Stop and save' : 'Record a voice note'}</button>${REC ? '<span class="sub" style="margin-left:12px" id="vTime">Recording…</span>' : ''}
    <ul class="vlist">${v.map(n => `<li><span class="sub num">${new Date(n.at).toLocaleString('en-IE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${Math.max(1, Math.round(n.secs))}s</span><audio controls preload="none" data-vplay="${n.id}"></audio><button class="tbtn" data-vdel="${n.id}">Delete</button></li>`).join('') || (REC ? '' : empty('No voice notes yet.'))}</ul>`);
}
async function loadVoice() { for (const a of $$('audio[data-vplay]')) { const b = await bgTx('readonly', s => s.get(VKEY(a.dataset.vplay))).catch(() => null); if (b) a.src = URL.createObjectURL(b); } }
async function toggleRec() {
  if (REC) { REC.mr.stop(); return; }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('This browser can’t record audio');
  let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return toast('Microphone not allowed. You can allow it in your browser settings.'); }
  const mr = new MediaRecorder(stream), parts = [], t0 = Date.now();
  mr.ondataavailable = e => e.data.size && parts.push(e.data);
  mr.onstop = async () => { stream.getTracks().forEach(t => t.stop()); clearInterval(REC.tick); clearTimeout(REC.cap); REC = null;
    const blob = new Blob(parts, { type: mr.mimeType || 'audio/webm' }), id = uid();
    try { await bgTx('readwrite', s => s.put(blob, VKEY(id))); W.voice.push({ id, at: t0, secs: (Date.now() - t0) / 1000 }); commit('Voice note saved'); } catch { toast('Couldn’t save the recording'); }
    renderPanel(); };
  mr.start(); REC = { mr, tick: setInterval(() => { const el = $('#vTime'); if (el) el.textContent = `Recording · ${Math.round((Date.now() - t0) / 1000)}s`; }, 500), cap: setTimeout(() => mr.state === 'recording' && mr.stop(), 300000) };
  renderPanel();
}
function wIntro() {
  if (document.querySelector('dialog.intro')) return;
  const d = document.createElement('dialog'); d.className = 'ask intro'; d.setAttribute('aria-labelledby', 'introT');
  d.innerHTML = `<p class="lbl">The Wellness Centre</p><h2 id="introT">A quiet place for harder days.</h2>
    <ul>
      <li><b>What it’s for.</b> Keeping track of flare-ups, energy, medication and appointments, so there’s less to remember. It doesn’t diagnose or treat anything, and it isn’t a substitute for your doctor.</li>
      <li><b>Choosing a room.</b> Each room has one job, written under its name. Tap a room in the hall, the side list or the bottom row.</li>
      <li><b>Simple view and Flare mode.</b> Both are in the menu${matchMedia('(max-width:900px)').matches ? ' and the top bar' : ' on the left'}. Simple view shows big buttons only. Flare mode hides scores and pauses streaks.</li>
      <li><b>Your records.</b> They’re saved in this browser on this device, not online. Clearing browser data or changing device can lose them, so use <b>Export a backup</b> in Settings now and then.</li>
    </ul>
    <div class="ask-b"><button type="button" class="btn ghost" data-a="no">Skip</button><button type="button" class="btn" data-a="yes">Got it</button></div>`;
  document.body.append(d);
  const done = () => { W.introSeen = true; save(); d.close(); d.remove(); };
  d.addEventListener('click', e => { if (e.target.closest('[data-a]')) done(); });
  d.addEventListener('cancel', e => { e.preventDefault(); done(); });
  d.showModal(); d.querySelector('[data-a="yes"]').focus();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-backup], [data-intro]'); if (!b) return;
  if (b.dataset.backup === 'export') $('#exportBtn').click();
  else if (b.dataset.backup === 'import') $('#importFile').click();
  else wIntro();
});

SPOTS.wellbeing = [];
HANDLED.wellbeing = () => W.enabled && SYM.some(([k]) => wday()[k] != null);
LIVE.wellbeing = () => { if (!W.enabled) return 'Optional'; if (W.flare) return 'Flare mode on'; const n = W.flares.filter(f => f.date === K).length; return n ? `${n} flare-up${n > 1 ? 's' : ''} logged today` : 'Nothing logged today'; };

/* What each space is for, shown wherever someone picks a room (sidebar, dock, hall key, Simple view, Settings). */
const WDESC = { home: 'Your hall and shortcuts', today: 'Symptoms & flare-ups', energy: 'Rest & energy pacing', movement: 'Gentle movement', nourish: 'Food & meal planning', meds: 'Appointments & medication', garden: 'Breathing & relaxation', cycle: 'Cycle & menopause', journal: 'Notes for yourself', insights: 'Patterns over time', pamper: 'Little ways to look after yourself', notes: 'Save notes for later', plan: 'What helps on hard days', water: 'Water through the day', privacy: 'Settings & backups' };
const WSIMPLE = () => WELL() && W.enabled && W.simple;
const WLIST = [['today', 'Sanctuary', 'lounge'], ['energy', 'Recovery Suite', 'suite'], ['movement', 'Movement Studio', 'spa'], ['nourish', 'Wellness Kitchen', 'kitchen'], ['meds', 'Consultation Room', 'entry'], ['garden', 'Garden Retreat', 'garden'], ['cycle', 'Cycle', 'suite'], ['journal', 'Journal', 'lounge'], ['insights', 'Insights', 'kitchen2'], ['pamper', 'Pamper', 'spa'], ['notes', 'Notepad', 'lounge'], ['plan', 'Bad day plan', 'lounge'], ['water', 'Water', 'kitchen'], ['privacy', 'Comfort', 'lobby']];
const WELL = () => S.mode === 'wellness';
const WSPOTS = {
  nourish: [{ id: 'k-fridge', x: 79, y: 36, label: 'Food log', act: () => { TAB.nourish = 'log'; OPEN.meal = null; renderPanel(); $('#fName')?.focus(); } },
            { id: 'k-island', x: 40, y: 62, label: '10 easy meals', act: () => { TAB.nourish = 'meals'; OPEN.meal = null; renderPanel(); } },
            { id: 'k-bowl', x: 55, y: 47, label: 'Week plan', act: () => { TAB.nourish = 'week'; OPEN.meal = null; renderPanel(); } }],
  garden: [{ id: 'g-candle', x: 45, y: 59, label: 'Breathe with me', act: () => $('#bStart')?.click() },
           { id: 'g-bench', x: 9, y: 58, label: 'Rest for 10 minutes', act: () => document.querySelector('[data-rest="600"]')?.click() },
           { id: 'g-pond', x: 92, y: 66, label: 'A quiet minute', act: () => $('#panel').scrollTo({ top: $('#panel').scrollHeight, behavior: 'smooth' }) }],
  energy: [{ id: 'e-chair', x: 18, y: 68, label: 'Log a rest break', act: () => $('#restAdd')?.click() },
           { id: 'e-tea', x: 67, y: 63, label: 'Plan an activity', act: () => $('#aName')?.focus() },
           { id: 'e-bed', x: 89, y: 53, label: 'Energy I have', act: () => $('#spn')?.focus() }],
  movement: [{ id: 'm-tree', x: 75, y: 33, label: 'Gentle stretches', act: () => $('#panel').scrollTo({ top: 0, behavior: 'smooth' }) },
             { id: 'm-mat', x: 94, y: 52, label: 'Log movement', act: () => $('#mvMins')?.focus() }],
  meds: [{ id: 'c-door', x: 57, y: 42, label: 'Add an appointment', act: () => $('#apWho')?.focus() },
         { id: 'c-books', x: 42, y: 30, label: 'Questions for my doctor', act: () => $('#qNew')?.focus() }]
};
let WSPOT = null;
const RETREAT = () => WELL() && W.enabled && !W.simple;
const ARCH = [
  ['today', 'The Sanctuary', 5, 155, 172, 365], ['energy', 'Recovery Suite', 203, 185, 149, 310], ['movement', 'Movement Studio', 376, 200, 146, 285],
  ['nourish', 'Wellness Kitchen', 872, 200, 158, 300], ['meds', 'Consultation Room', 1057, 185, 161, 315], ['garden', 'Garden Retreat', 1248, 150, 177, 375]
];
const SIDE_NAV = [
  ['Rooms', [['home', 'Home', 'house'], ['today', 'The Sanctuary', 'flower-lotus'], ['energy', 'Recovery Suite', 'moon'], ['movement', 'Movement Studio', 'person-simple-walk'], ['nourish', 'Wellness Kitchen', 'bowl-food'], ['meds', 'Consultation Room', 'calendar-plus'], ['garden', 'Garden Retreat', 'leaf']]],
  ['Your records', [['journal', 'Journal', 'book-open-text'], ['notes', 'Notepad', 'note-pencil'], ['cycle', 'Cycle', 'drop'], ['insights', 'Insights', 'chart-line']]],
  ['For you', [['plan', 'Bad day plan', 'lifebuoy'], ['water', 'Water', 'drop-half'], ['pamper', 'Pamper', 'flower']]]
];
const TILES = {
  checkin: ['today', 'Symptom check-in', 'heart'], energy: ['energy', 'Energy & pacing', 'battery-charging'], appts: ['meds', 'Appointments', 'calendar-dots'],
  meds: ['meds', 'Medication', 'pill'], flare: ['flare', 'Flare-up support', 'leaf'], food: ['nourish', 'Food log', 'bowl-food'], breathe: ['garden', 'Breathe', 'wind'],
  journal: ['journal', 'Journal', 'book-open-text'], move: ['movement', 'Gentle movement', 'person-simple-walk'], cycle: ['cycle', 'Cycle', 'drop'],
  flarelog: ['flarelog', 'Log a flare-up', 'note-pencil'], energylog: ['energylog', 'Log energy', 'battery-medium'], gp: ['gp', 'GP summary', 'file-text']
};
const TILE_ACT = { flare: 'data-flarequick', flarelog: 'data-fnew', energylog: 'data-enew', gp: 'data-gpopen' };
const ADESC = { today: 'Log a flare-up or your energy whenever you need to, with a body map.', energy: 'Pace your energy, plan rest and notice overexertion.', movement: 'Gentle stretches and a movement log, only if it feels right.', nourish: 'A simple food log, ten easy comfort meals and a week plan.', meds: 'Medication, appointments, questions and a GP summary you can download.', garden: 'Breathing, a relaxation timer and a quiet minute.' };
function renderRetreat() {
  const on = RETREAT(), t = TAB.well || 'home';
  document.body.classList.toggle('retreat', on);
  if (!on) { $('#wside').innerHTML = ''; $('#whome').innerHTML = ''; document.body.classList.remove('athome'); return; }
  document.body.classList.toggle('athome', t === 'home');
  $('#wside').innerHTML = `<a class="wbrand" href="index.html" aria-label="Back to the start page"><img data-mark="wc" src="${MARK(true)}" width="40" height="40" alt=""><span>The<b>Wellness Centre</b></span></a>` +
    SIDE_NAV.map(([g, items]) => `<div class="sg">${g}</div><nav aria-label="${g}">${items.filter(i => i[0] === 'home' || !W.cust.hidden.includes(i[0])).map(([id, l, ic]) => `<button data-wtab="${id}" aria-current="${id === t}" title="${WDESC[id] || ''}"><i class="ph-light ph-${ic}" aria-hidden="true"></i><span>${l}${id === t && id !== 'home' && WDESC[id] ? `<small>${WDESC[id]}</small>` : ''}</span></button>`).join('')}</nav>`).join('') +
    `<div class="sfoot"><button data-flarequick class="sflare ${W.flare ? 'on' : ''}" aria-pressed="${!!W.flare}"><i class="ph-light ph-leaf" aria-hidden="true"></i><span>${W.flare ? 'Flare mode is on' : 'Flare mode'}</span>${W.flare ? '<em class="sdot" aria-hidden="true"></em>' : ''}</button>
     <div class="srow"><button data-layout title="Switch to Simple view"><i class="ph-light ph-layout" aria-hidden="true"></i><span>Simple</span></button>
     <button data-wtab="privacy" aria-current="${t === 'privacy'}"><i class="ph-light ph-gear-six" aria-hidden="true"></i><span>Settings</span></button></div></div>`;
  if (t !== 'home') { $('#whome').innerHTML = ''; return; }
  const meds = W.meds.filter(m => !m.end), due = meds.filter(m => m.time && !(W.taken[K] || []).includes(m.id) && m.time <= nowHM()).length;
  const next = [...W.appts].filter(a => a.date >= K).sort((a, b) => a.date.localeCompare(b.date))[0];
  const lastF = sortByWhen(W.flares)[0];
  const status = W.flare ? 'Flare mode is on. Go gently today.' : lastF ? `Last flare-up logged: ${whenText(lastF).toLowerCase()}.` : 'No flare-ups logged.';
  const wimg = id => (WLIST.find(x => x[0] === id) || [])[2];
  $('#whome').innerHTML = `<div class="hbar"><div class="welcome" id="welcome"><div class="wt"><i class="ph-light ph-sun"></i><h2>${W.cust.greet ? 'Welcome, ' + esc(W.cust.greet) : 'Welcome'}</h2></div><p id="wdesc">Your personal wellness space. Move at your own pace, on your own terms.</p><p class="st">${status}${due ? ` · ${due} medication${due > 1 ? 's' : ''} due` : ''}${next ? ` · Next appointment ${shortDate(next.date)}` : ''}</p>${moodRow()}</div>
    <div class="qt">${W.cust.tiles.map(k => TILES[k]).filter(Boolean).map(([id, l, ic]) => `<button ${TILE_ACT[id] || `data-wtab="${id}"`} class="${id === 'flare' && W.flare ? 'on' : ''}"><i class="ph-light ph-${ic}"></i>${id === 'flare' && W.flare ? 'Flare mode on' : l}</button>`).join('')}</div></div>
    <h2 class="h2sec wrl"><span>Rooms</span></h2><ul class="wrooms" aria-label="Rooms">${ARCH.filter(a => !W.cust.hidden.includes(a[0])).map(([id, name]) => `<li><button data-wtab="${id}"><img src="images/site/wellbeing-${wimg(id)}-900.webp" width="900" height="600" alt="" loading="lazy"><span class="wr"><b>${name}</b><small>${WDESC[id]}</small></span></button></li>`).join('')}</ul>`;
}
const wTabs = () => tabs('well', [['today', 'Today'], ['energy', 'Energy'], ['cycle', 'Cycle'], ['meds', 'Care'], ['calm', 'Calm'], ['insights', 'Insights'], ['privacy', 'Comfort & privacy']], TAB.well || 'today');
const WV = {
  today() {
    if (OPEN.flare) return flareForm();
    if (OPEN.energy) return energyForm();
    const d = wday();
    return `<div class="block">${moodRow()}</div>` + flareLogBlock() + (W.flare ? `<div class="flarebox"><div class="lbl">Flare mode</div><h2 style="margin:6px 0 10px">Go easy today.</h2>${planHas() ? '<button class="btn line" data-wtab="plan" style="margin-bottom:12px">Open my bad day plan</button>' : ''}
        <p class="sub" style="margin-bottom:12px">Scores are hidden and streaks are paused. Rest is part of the plan, not a failure.</p>
        <ul>${W.comfort.map((c, i) => `<li class="row"><span>${esc(c)}</span><span class="r">${del('comfort', i)}</span></li>`).join('')}</ul>
        <div class="two" style="margin-top:10px"><input class="field" id="cNew" placeholder="Add to your comfort plan"><button class="btn line" id="cAdd">Add</button></div></div>` : '') +
      `<div class="block">${toggle('flareT', W.flare ? 'Flare mode is on' : 'Having a difficult day? Turn on flare mode', W.flare)}</div>` +
      `<div class="block"><div class="bh"><h2>Daily check-in</h2><span class="sub">optional</span></div><p class="sub">Only if it helps. Sliders you don’t move aren’t saved.</p></div>` +
      SYM_GROUPS.map(([title, keys]) => `<div class="sgroup"><div class="lbl">${title}</div>${keys.map(k => { const l = SYM.find(x => x[0] === k)[1];
        return pill({ id: 'w-' + k, min: 0, max: 10, step: 1, value: d[k] ?? 0, fmt: v => `${v}<small>/10</small>`, label: l + (k === 'sleepq' ? ' · 10 = slept well' : ''), ticks: ['0', '5', '10'] }); }).join('')}</div>`).join('') +
      `<div class="block"><textarea class="field area" id="wNote" placeholder="Anything else about today">${esc(d.note || '')}</textarea></div>` +
      (W.commits.length || W.flare ? block('Commitments', `<ul>${W.commits.filter(c => c.day <= K).map(c => `<li class="row"><span>${esc(c.text)}</span><span class="r"><button class="tbtn" data-later="${c.id}">Move to tomorrow</button>${del('wcommit', c.id)}</span></li>`).join('') || empty('Nothing due.')}</ul>
        <div class="two" style="margin-top:8px"><input class="field" id="cmNew" placeholder="Add a commitment"><button class="btn line" id="cmAdd">Add</button></div>`) : '');
  },
  energy() {
    const e = W.spoons[K] || (W.spoons[K] = { avail: 10, acts: [], rests: [] });
    const used = e.acts.reduce((a, x) => a + x.cost, 0), left = e.avail - used;
    const over = Object.entries(W.spoons).filter(([k, v]) => k !== K && v.acts.reduce((a, x) => a + x.cost, 0) > v.avail).length;
    return `<p class="sub" style="margin-top:20px">Energy units are your own estimate, based on the spoon idea: each task costs some of what you have. They’re observations, not measurements.</p>
      <div class="block">${pill({ id: 'spn', min: 0, max: 20, step: 1, value: e.avail, fmt: v => `${v}<small>units today</small>`, label: 'Energy I have', ticks: ['0', '10', '20'] })}</div>
      ${stats([['Planned', used], ['Left', `<span class="${left < 0 ? 'warn' : ''}">${left}</span>`], ['Rest breaks', e.rests.length]])}
      ${left < 0 ? '<p class="sub" style="margin-top:12px">You’ve planned more than you have. Could anything move to tomorrow?</p>' : ''}
      <div class="block gap"><div class="three"><input class="field" id="aName" placeholder="Activity"><input class="field num" id="aCost" type="number" min="1" max="10" placeholder="Cost"><button class="btn line" id="aAdd">Add</button></div></div>
      <div class="block"><ul>${e.acts.map(a => `<li class="row"><button class="check ${a.done ? 'done' : ''}" data-act="${a.id}" style="padding:0;border:0;width:auto"><span class="box">${TICK}</span><span class="t">${esc(a.name)}</span></button><span class="r num"><span>${a.cost}</span>${del('wact', a.id)}</span></li>`).join('') || empty('Add what today asks of you, with a rough cost.')}</ul></div>
      <div class="block"><button class="btn line" id="restAdd">Log a rest break</button></div>
      ${over ? `<p class="sub" style="margin-top:16px">On ${over} past ${over === 1 ? 'day' : 'days'} you planned more than you had. Worth noticing what those days had in common.</p>` : ''}`;
  },
  cycle() {
    const c = W.cycle, cd = cycleDay();
    if (!c.on) return `<div class="block"><p class="sub">Optional. Track your cycle to see how pain and fatigue change across it. Changes around your cycle may or may not be related to your symptoms; this just shows the pattern.</p></div><div class="block"><button class="btn" id="cyOn">Turn on cycle tracking</button></div>`;
    const today = c.days[K] || {};
    const SYMS = ['Cramps', 'Bloating', 'Breast tenderness', 'Mood changes', 'Hot flushes', 'Night sweats', 'Irregular bleeding', 'Low mood'];
    return stats([['Cycle day', cd ?? '—'], ['Periods logged', c.periods.length], ['Today', onPeriod(K) ? 'Period' : '—']]) +
      `<div class="block two"><button class="btn" id="pStart">Period started today</button><button class="btn line" id="pEnd" ${c.periods.some(p => !p.end) ? '' : 'disabled'}>Period ended today</button></div>` +
      block('Symptoms today', `<div class="chips">${SYMS.map(s => `<button class="chip" data-cs="${s}" aria-pressed="${(today.s || []).includes(s)}">${s}</button>`).join('')}</div>`) +
      `<div class="block">${toggle('menoT', 'Track perimenopause or menopause symptoms', c.meno)}</div>` +
      block('History', `<ul>${[...c.periods].reverse().slice(0, 6).map(p => `<li class="row"><span class="num">${shortDate(p.start)}${p.end ? ' – ' + shortDate(p.end) : ' – ongoing'}</span><span class="r">${del('period', p.start)}</span></li>`).join('') || empty('No periods logged yet.')}</ul>`) +
      `<div class="block"><button class="tbtn" id="cyOff">Turn off cycle tracking</button></div>`;
  },
  meds() {
    if (OPEN.gp) return gpPreview();
    const tk = W.taken[K] || [];
    return xsec('meds', 'Medication', 'What you take, your treatment history and side effects', block('Medication', `<p class="sub" style="margin-bottom:10px">A personal log of what your doctor has prescribed. This app never suggests doses or changes.</p>
        <ul>${W.meds.filter(m => !m.end).map(m => { const due = m.time && !tk.includes(m.id) && m.time <= nowHM();
          return `<li class="row"><button class="check ${tk.includes(m.id) ? 'done' : ''}" data-med="${m.id}" style="padding:0;border:0;width:auto"><span class="box">${TICK}</span><span class="t">${esc(m.name)}</span></button><span class="r num">${due ? '<span class="duetag">Due</span>' : ''}<span>${esc(m.time || '')}</span><button class="tbtn" data-stopmed="${m.id}">Stopped</button></span></li>`; }).join('') || empty('No medications added.')}</ul>
        <p class="sub" style="margin-top:8px">Times show as “Due” here once they pass. Browsers can’t send reminders when the app is closed, so keep your phone alarms too.</p>
        <div class="three" style="margin-top:10px"><input class="field" id="mdName" placeholder="Name, as prescribed"><input class="field num" id="mdTime" type="time" aria-label="Time to take it"><button class="btn line" id="mdAdd">Add</button></div>`) +
      block('Treatment history', `<ul>${[...W.meds].sort((a, b) => (b.start || '').localeCompare(a.start || '')).map(m => `<li class="row"><span>${esc(m.name)}</span><span class="r num"><span>${m.start ? shortDate(m.start) : '—'} – ${m.end ? shortDate(m.end) : 'now'}</span>${del('med', m.id)}</span></li>`).join('') || empty('Medications you add and stop are kept here.')}</ul>`) +
      block('Side effects I’ve noticed', `<ul>${W.side.slice(-5).reverse().map(s => `<li class="row"><span>${esc(s.text)}</span><span class="r num"><span>${shortDate(s.day)}</span>${del('side', s.id)}</span></li>`).join('') || empty('Nothing noted.')}</ul>
        <div class="two" style="margin-top:8px"><input class="field" id="seNew" placeholder="What did you notice?"><button class="btn line" id="seAdd">Note it</button></div>`) + '') +
      xsec('appts', 'Appointments and questions', 'Upcoming visits and what you want to ask', block('Appointments', `<ul>${[...W.appts].sort((a, b) => a.date.localeCompare(b.date)).map(a => `<li class="row"><span>${esc(a.who)}</span><span class="r num"><span>${shortDate(a.date)}${a.time ? ' · ' + a.time : ''}</span><button class="tbtn" data-ics="${a.id}" aria-label="Add ${esc(a.who)} to my calendar">Add to calendar</button>${del('appt', a.id)}</span></li>`).join('') || empty('No appointments.')}</ul>
        <div class="apform" style="margin-top:8px"><input class="field" id="apWho" placeholder="Who / where"><input class="field num" id="apDate" type="date" aria-label="Date"><input class="field num" id="apTime" type="time" aria-label="Time, optional"><button class="btn line" id="apAdd">Add</button></div>
        <p class="sub" style="margin-top:8px">“Add to calendar” saves a small file. Open it and your phone’s calendar adds the appointment with a reminder, so it works even when this site is closed.</p>`) +
      block('Questions for my doctor', `<ul>${W.questions.map(q => `<li class="row"><span>${esc(q.text)}</span><span class="r">${del('question', q.id)}</span></li>`).join('') || empty('Write questions down as they come up.')}</ul>
        <div class="two" style="margin-top:8px"><input class="field" id="qNew" placeholder="Add a question"><button class="btn line" id="qAdd">Add</button></div>`) + '') +
      xsec('gpsum', 'GP summary', 'A one-page overview you can download and share', block('GP summary', `<p class="sub" style="margin-bottom:10px">A one-page overview of your flare-up log for a day, week, month or year. Preview it, then download a PDF to share yourself.</p><button class="btn" data-gpopen>Preview GP summary</button>`));
  },
  garden() {
    return `<div class="block"><div class="breath" id="breath"><div class="orb"></div><div class="bt" id="bt">Box breathing · 4 in, 4 hold, 4 out, 4 hold</div></div>
        <div class="quick" style="justify-content:center;margin-top:14px"><button class="tbtn" id="bStart">Start</button><button class="tbtn" id="bStop">Stop</button></div></div>` +
      block('Relaxation timer', `<div class="timer num" id="timer">${mmss(TIMER.left)}</div><div class="quick">${[300, 600, 900].map(s => `<button class="tbtn num" data-rest="${s}">${s / 60} min</button>`).join('')}<button class="tbtn" id="stopT">Stop</button></div>`) +
      block('A quiet minute', `<p class="sub">Notice five things you can see, four you can hear, three you can feel. No goal. Just a minute somewhere else.</p>`);
  },
  movement() {
    const today = W.moves.filter(m => m.day === K);
    const STRETCH = [['Shoulder rolls', 'Slowly roll both shoulders back five times, then forward five times.'], ['Neck side tilt', 'Let one ear drift toward your shoulder. Hold for a few breaths, then switch.'], ['Seated cat and cow', 'Sitting tall, round your back as you breathe out, gently arch as you breathe in.'], ['Ankle circles', 'Lift one foot and draw slow circles, five each way. Swap feet.'], ['Knee to chest', 'Lying down, hug one knee gently toward you. Hold, then switch.']];
    return `<p class="sub" style="margin-top:20px">Gentle and optional. Move only within a comfortable range, and stop if anything hurts more. Your physio or GP can tell you what suits you.</p>` +
      block('Gentle stretches', `<ul>${STRETCH.map(([n, d]) => `<li class="row" style="flex-wrap:wrap"><span>${n}</span><span class="sub" style="width:100%">${d}</span></li>`).join('')}</ul>`) +
      block('Log it', `<div class="three"><select class="field" id="mvType">${['Gentle stretching', 'Walk', 'Yoga', 'Swim', 'Meditation', 'Rest session'].map(t => `<option>${t}</option>`).join('')}</select><input class="field num" id="mvMins" type="number" min="1" max="120" placeholder="Minutes"><button class="btn line" id="mvAdd">Log</button></div>
        <ul style="margin-top:10px">${today.map(m => `<li class="row"><span>${esc(m.type)}</span><span class="r num"><span>${m.mins} min</span>${del('move', m.id)}</span></li>`).join('') || empty('Nothing logged today. That’s fine too.')}</ul>`);
  },
  journal() { return journalWrite(true) + voiceBlock() + block('Look back', journalLook()); },
  water() {
    const w = waterToday(), g = W.waterGoal || 1500, list = W.water[K] || [];
    return stats([['Today', `${fmt(w)}<small>ml</small>`], ['Your goal', `${fmt(g)}<small>ml</small>`], ['Glasses', list.length]]) +
      block('Add', `<div class="three">${[150, 250, 500].map(v => `<button class="btn line" data-wwater="${v}">+${v} ml</button>`).join('')}</div>${list.length ? '<button class="tbtn" data-wundo style="margin-top:10px">Undo the last one</button>' : ''}`) +
      block('Your goal', `<div class="two" style="grid-template-columns:1fr auto"><input class="field num" id="wGoal" type="number" min="250" max="5000" step="50" value="${g}" aria-label="Daily water goal in ml"><button class="btn line" id="wGoalSave">Save</button></div>
        <p class="sub" style="margin-top:8px">A goal you choose. Missing it isn’t a failure, and on a flare day, a few sips count. If your doctor has given you a fluid limit, go by that.</p>`);
  },
  plan() {
    const p = W.plan;
    if (W.flare && planHas() && !OPEN.planEdit) return `<div class="flarebox"><div class="lbl">For today</div><h2 style="margin:6px 0 12px">You wrote this for a day like today.</h2>${PLANQ.filter(([k]) => (p[k] || '').trim()).map(([k, l]) => `<div class="block"><div class="lbl">${l}</div><p style="white-space:pre-line;margin-top:6px">${esc(p[k])}</p></div>`).join('')}<button class="tbtn" data-planedit>Edit the plan</button></div>` +
      block('Comfort list', `<ul>${W.comfort.map(c => `<li class="row"><span>${esc(c)}</span></li>`).join('')}</ul>`);
    return `<p class="sub" style="margin:16px 0">Write it when you’re feeling more like yourself. Everything saves as you type, and every part is optional.</p>` +
      PLANQ.map(([k, l, ph]) => `<label class="ffield flab">${l}<textarea class="field area" data-bplan="${k}" rows="3" placeholder="${ph}">${esc(p[k] || '')}</textarea></label>`).join('') +
      `<p class="sub" style="margin:12px 0 16px">${planHas() ? 'Saved. When you turn on flare mode, this opens by itself.' : 'Nothing written yet.'}</p>${OPEN.planEdit ? '<button class="btn line" data-plandone>Done</button>' : ''}`;
  },
  insights() {
    const tg = Object.entries(W.flares.flatMap(f => f.tags || []).reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {})).sort((a, b) => b[1] - a[1]);
    const tagBlock = block('Noted around your flare-ups', tg.length ? `<ul>${tg.map(([t, c]) => `<li class="row"><span>${esc(t)}</span><span class="r num">${c} of ${W.flares.length}</span></li>`).join('')}</ul><p class="sub" style="margin-top:8px">How often you noted each one alongside a flare-up. It shows what tends to come together, not what causes it.</p>` : '<p class="sub">When you log a flare-up, you can note things like weather or poor sleep. They’ll be counted here.</p>');
    const md = Object.values(W.mood); const moodBlock = md.length ? block('Your day check-ins', `<ul>${MOODS.map(([v, , l]) => `<li class="row"><span>${l}</span><span class="r num">${md.filter(x => x === v).length}</span></li>`).join('')}</ul><p class="sub" style="margin-top:8px">Days you didn’t check in aren’t counted either way.</p>`) : '';
    const ks = Object.keys(W.days).filter(k => W.days[k].pain != null);
    if (ks.length < 7) return tagBlock + moodBlock + `<div class="block"><p class="sub">Check in on at least 7 days and patterns will start to show here. You have ${ks.length}.</p></div>`;
    const avg = a => a.length ? (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1) : null;
    const cmp = (label, test) => { const y = [], n = []; ks.forEach(k => (test(k) ? y : n).push(W.days[k].pain)); return { label, a: avg(y), b: avg(n), ny: y.length, nn: n.length }; };
    const rows = [
      cmp('After poor sleep (4/10 or less)', k => (W.days[k].sleepq ?? 10) <= 4),
      cmp('On high-stress days (7/10 or more)', k => (W.days[k].stress ?? 0) >= 7),
      cmp('After 30+ minutes of activity', k => trainedMins(k) + W.moves.filter(m => m.day === k).reduce((a, m) => a + m.mins, 0) >= 30),
      ...(W.cycle.on ? [cmp('During your period', onPeriod)] : []),
      cmp('On flare-mode days', k => W.flareDays.includes(k))
    ];
    return `<p class="sub" style="margin-top:20px">These compare your own average pain on different kinds of days. A pattern here is a correlation, not a cause. Bring anything that stands out to your doctor.</p>` +
      `<div class="block"><ul>${rows.map(r => `<li class="row" style="flex-wrap:wrap"><span>${r.label}</span><span class="r num">${r.ny >= 3 && r.nn >= 3 ? `<span>${r.a} vs ${r.b}</span>` : '<span>not enough data</span>'}</span>${r.ny >= 3 && r.nn >= 3 ? `<span class="sub num" style="width:100%">${r.ny} days vs ${r.nn} days</span>` : ''}</li>`).join('')}</ul></div>` +
      tagBlock + moodBlock;
  },
  pamper() {
    const fav = W.pamper || (W.pamper = []);
    const tip = (g, i, t) => { const id = `${g}-${i}`, on = fav.includes(id); return `<li class="row ptip"><span>${t}</span><span class="r"><button class="chip" data-pfav="${id}" aria-pressed="${on}">${on ? 'On my list' : 'Add to my list'}</button></span></li>`; };
    const mine = PAMPER.flatMap(([g, , list]) => list.map((t, i) => [`${g}-${i}`, t])).filter(([id]) => fav.includes(id));
    const pick = PAMPER.flatMap(([, , l]) => l)[(new Date().getDate() * 7) % PAMPER.flatMap(([, , l]) => l).length];
    return `<div class="block pidea"><div class="lbl">An idea for today</div><p>${pick}</p></div>` +
      (mine.length ? block('My pamper list', `<ul>${mine.map(([id, t]) => `<li class="row"><span>${t}</span><span class="r"><button class="chip" data-pfav="${id}" aria-pressed="true">Remove</button></span></li>`).join('')}</ul>`) : '') +
      PAMPER.map(([g, title, list]) => block(title, `<ul>${list.map((t, i) => tip(g, i, t)).join('')}</ul>`)).join('') +
      `<p class="sub" style="margin:16px 0">Only what feels good for you. If heat, scent or a product doesn’t suit your body or skin, skip it.</p>`;
  },
  notes() {
    const N = W.notes || (W.notes = []);
    if (OPEN.note) {
      const n = N.find(x => x.id === OPEN.note) || { id: OPEN.note, title: '', text: '' };
      return `<div class="block gap"><input class="field" id="nTitle" maxlength="80" placeholder="Title (optional)" value="${esc(n.title || '')}">
        <textarea class="field area tall" id="nText" placeholder="Write anything. It stays on this device.">${esc(n.text || '')}</textarea>
        <p class="sub num" id="nSaved">${n.t ? 'Saved ' + new Date(n.t).toLocaleString('en-IE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Not saved yet'}</p>
        <div class="two"><button class="btn" id="nSave">Save note</button><button class="btn line" id="nDone">Done</button></div>
        ${N.some(x => x.id === n.id) ? `<button class="link" id="nDel">Delete this note</button><div id="nDelC" hidden><p class="sub">Delete this note? This can’t be undone.</p><div class="two"><button class="btn line" id="nDelYes">Delete</button><button class="btn line" id="nDelNo">Keep it</button></div></div>` : ''}</div>`;
    }
    const qy = (OPEN.nq || '').toLowerCase(), list = [...N].sort((a, b) => b.t - a.t).filter(n => !qy || (n.title + ' ' + n.text).toLowerCase().includes(qy));
    return `<div class="block"><button class="btn" id="nNew">New note</button></div>` +
      (N.length > 3 ? `<div class="block"><input class="field" id="nSearch" placeholder="Search your notes" value="${esc(OPEN.nq || '')}"></div>` : '') +
      `<div class="block"><ul>${list.map(n => `<li><button class="nrow" data-note="${n.id}"><b>${esc(n.title || (n.text || '').split('\n')[0].slice(0, 60) || 'Untitled note')}</b><small>${esc((n.text || '').slice(0, 110))}</small><span class="num">${new Date(n.t).toLocaleDateString('en-IE', { day: 'numeric', month: 'short' })}</span></button></li>`).join('') || empty(N.length ? 'No notes match.' : 'No notes yet. Tap New note to start one.')}</ul></div>`;
  },
  privacy() {
    const SP = WLIST.filter(x => x[0] !== 'privacy');
    return `<p class="sub sintro">Everything here is optional. Open a section to change it.</p>` + `<details class="sgrp" data-sgrp="look" ${(OPEN.sg && 'look' in OPEN.sg ? OPEN.sg.look : true) ? 'open' : ''}><summary><span><b>Look and feel</b><small>Your name, font, background, brightness and motion</small></span><i class="ph-light ph-caret-down" aria-hidden="true"></i></summary><div class="sgb"><div class="gap"><div class="trow" style="grid-template-columns:1fr minmax(0,280px)"><label for="cGreet">Your name, for the welcome</label><div class="two" style="grid-template-columns:1fr auto"><input class="field" id="cGreet" maxlength="24" placeholder="Optional" value="${esc(W.cust.greet)}"><button class="btn line" id="cGreetSave">Save</button></div></div>
        <div><div class="sub" style="margin:6px 0 10px">Text size</div><div class="chips" role="group" aria-label="Text size"><button class="chip" data-wbig="0" aria-pressed="${!W.big}">Normal</button><button class="chip" data-wbig="1" aria-pressed="${!!W.big}">Bigger</button></div></div>
        <div><div class="sub" style="margin:6px 0 10px">Font</div><div class="chips" role="group" aria-label="Font">${Object.entries(WFONTS).map(([k, f]) => `<button class="chip" data-wfont="${k}" aria-pressed="${(W.cust.font || 'geist') === k}" style="font-family:${f[1]}">${f[0]}</button>`).join('')}</div></div>
        <div><div class="sub" style="margin:6px 0 10px">Background</div><div class="chips" role="group" aria-label="Background">${Object.entries(WBGS).map(([k, b]) => `<button class="chip bgchip" data-wbg="${k}" aria-pressed="${(W.cust.bg || 'default') === k}"><span class="sw" style="background:${b[1] || 'var(--bg)'}"></span>${b[0]}</button>`).join('')}<button class="chip bgchip" data-wbgphoto aria-pressed="${W.cust.bg === 'photo'}"><i class="ph-light ph-image" aria-hidden="true"></i>Your picture</button></div>
          <input type="file" id="wbgFile" accept="image/*" hidden>
          ${W.cust.bg === 'photo' ? `<div class="chips" role="group" aria-label="Picture strength" style="margin-top:12px"><span class="sub" style="align-self:center;margin-right:4px">Picture</span>${[['soft', 'Soft'], ['medium', 'Medium'], ['strong', 'Strong']].map(([k, l]) => `<button class="chip" data-wbgs="${k}" aria-pressed="${(W.cust.bgs || 'medium') === k}">${l}</button>`).join('')}<button class="chip" data-wbgchange>Change picture</button><button class="chip" data-wbgdel>Remove</button></div>` : ''}
          <p class="sub" style="margin-top:8px">Your picture stays on this device only. It isn’t included in Export.</p></div></div><div class="gap" style="margin-top:16px">${toggle('noScoreT', 'Turn off scores and room lights everywhere', W.noScore)}
        ${toggle('calmT', 'Reduce motion across the app', W.calm)}
        <div><div class="sub" style="margin-bottom:10px">Screen brightness</div><div class="seg" id="softSeg">${['Normal', 'Softer', 'Softest'].map((t, i) => `<button type="button" data-soft="${i}" aria-pressed="${(W.soft || 0) === i}">${t}</button>`).join('')}</div></div></div>
</div></details><details class="sgrp" data-sgrp="home" ${OPEN.sg && OPEN.sg['home'] ? 'open' : ''}><summary><span><b>Home and spaces</b><small>Where the Wellness Centre opens, which spaces show, home shortcuts</small></span><i class="ph-light ph-caret-down" aria-hidden="true"></i></summary><div class="sgb"><div class="gap"><label class="trow" style="grid-template-columns:1fr 200px"><span>Open on</span><select class="field" id="cStart">${[['home', 'Home'], ...SP.map(x => [x[0], `${x[1]} · ${WDESC[x[0]]}`])].map(([v, l]) => `<option value="${v}" ${W.cust.start === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <div><div class="sub" style="margin:6px 0 10px">Spaces to show</div><div class="chips">${SP.map(([id, l]) => `<button class="chip" data-hide="${id}" aria-pressed="${!W.cust.hidden.includes(id)}">${l}</button>`).join('')}</div></div>
        <div><div class="sub" style="margin:6px 0 10px">Home shortcuts · pick up to five</div><div class="chips">${Object.entries(TILES).map(([k, t]) => `<button class="chip" data-tile="${k}" aria-pressed="${W.cust.tiles.includes(k)}">${t[1]}</button>`).join('')}</div></div>
${toggle('simpleT', 'Simple layout (no hall, rooms along the bottom)', W.simple)}</div></div></details><details class="sgrp" data-sgrp="records" ${OPEN.sg && OPEN.sg['records'] ? 'open' : ''}><summary><span><b>Your records and backups</b><small>Export, restore or copy your records</small></span><i class="ph-light ph-caret-down" aria-hidden="true"></i></summary><div class="sgb"><div class="backups" id="backups">
        <p>Your records are saved in this web browser, on this device, for your account. They aren’t uploaded or synced anywhere.</p>
        <p><b>They can be lost</b> if you clear your browser’s data or history, use a private window, or switch to another phone, computer or browser.</p>
        <p><b>To keep a backup:</b> choose <b>Export a backup</b>. A file downloads to this device. Keep it somewhere private, because it contains your health notes.</p>
        <p><b>To restore:</b> choose <b>Restore from a backup</b> and pick that file. You’ll be asked before it replaces what’s here.</p>
        <div class="two" style="margin-top:12px"><button class="btn" data-backup="export">Export a backup</button><button class="btn line" data-backup="import">Restore from a backup</button></div>
        <p class="fhint">The same options are always in the bottom corner: Export · Import. <button class="link" data-intro>Show the introduction again</button></p></div>
<div class="gap" style="margin-top:16px"><button class="btn line" id="wExport">Copy my wellbeing data</button><textarea class="field area" id="wJson" readonly hidden></textarea></div>
</div></details><details class="sgrp" data-sgrp="privacy" ${OPEN.sg && OPEN.sg['privacy'] ? 'open' : ''}><summary><span><b>Privacy</b><small>What happens to your data, and deleting it</small></span><i class="ph-light ph-caret-down" aria-hidden="true"></i></summary><div class="sgb"><div><p class="sub">Your wellbeing records are stored only in this browser on this device. They are never sent, sold or used for advertising. Command Centre does not diagnose, prescribe or treat any condition. Talk to your doctor about your health.</p></div>
<div style="margin-top:16px"><button class="btn line" id="wDel" style="color:var(--fg)">Permanently delete wellbeing data</button><div id="wDelC" hidden style="margin-top:10px"><p class="sub">This can’t be undone. Export first if you want a copy.</p><button class="btn" id="wDelYes" style="margin-top:8px">Yes, delete everything in this room</button></div></div></div></details>`;
  }
};

/* ================= Journal (shared by both centres) ================= */
const jday = (k = K) => S.journal[k] || (S.journal[k] = {});
const PROMPTS = [['well', 'What went well today?'], ['hard', 'What was hard?'], ['next', 'One thing for tomorrow']];
const journalWrite = (gentle) => {
  const j = jday();
  return `<div class="block"><textarea class="field area tall" id="jText" placeholder="${gentle ? 'However today went, write it here. No rules.' : 'Write it out. Nobody else reads this.'}">${esc(j.text || '')}</textarea></div>
    <p class="sub num" id="jSaved" style="margin-top:8px">${j.text ? `${j.text.trim().split(/\s+/).length} words · saved` : 'Saves as you type'}</p>`;
};
const journalReflect = () => { const j = jday();
  return `<div class="block gap">${PROMPTS.map(([k, q]) => `<label class="sub" for="jp-${k}">${q}</label><textarea class="field area" id="jp-${k}" data-jp="${k}">${esc(j[k] || '')}</textarea>`).join('')}</div>`; };
const journalLook = () => {
  const ks = Object.keys(S.journal).filter(k => { const j = S.journal[k]; return j.text || j.well || j.hard || j.next; }).sort().reverse();
  const qy = (OPEN.jq || '').toLowerCase();
  const list = ks.filter(k => !qy || JSON.stringify(S.journal[k]).toLowerCase().includes(qy));
  return `<div class="block"><input class="field" id="jSearch" placeholder="Search your journal" value="${esc(OPEN.jq || '')}"></div>
    <div class="block"><ul>${list.length ? list.slice(0, 30).map(k => { const j = S.journal[k], first = (j.text || j.well || j.hard || j.next || '').slice(0, 90);
      return `<li class="row" style="flex-wrap:wrap"><span class="num">${new Date(k).toLocaleDateString('en-IE', { weekday: 'short', day: 'numeric', month: 'short' })}</span><span class="sub" style="width:100%">${esc(first)}${first.length >= 90 ? '…' : ''}</span></li>`; }).join('') : empty(ks.length ? 'Nothing matches.' : 'No entries yet.')}</ul></div>`;
};
const wireJournal = () => {
  const t = $('#jText'); if (t) t.oninput = () => { jday().text = t.value; save(); $('#jSaved').textContent = `${t.value.trim() ? t.value.trim().split(/\s+/).length : 0} words · saved`; renderDock(); };
  $$('[data-jp]').forEach(el => el.oninput = () => { jday()[el.dataset.jp] = el.value; save(); });
  const s = $('#jSearch'); if (s) s.oninput = () => { OPEN.jq = s.value; const pos = s.selectionStart; renderPanel(); const n = $('#jSearch'); n.focus(); n.setSelectionRange(pos, pos); };
};
const journalStreak = () => { let s = 0; for (let t = new Date(); ; t.setDate(t.getDate() - 1)) { const j = S.journal[dk(t)]; if (j && (j.text || j.well)) s++; else if (dk(t) !== K) break; if (s > 365) break; } return s; };

/* ================= Comfort meals ================= */
/* Simple, everyday meals. No health claims: just quick, filling and easy on a tired day. */
const MEALS = [
  { id: 'traybake', name: 'Chicken and veg traybake', time: 35, serves: 4, comfort: false, why: 'One tray, ten minutes of chopping, then the oven does the rest.',
    ing: ['8 chicken thighs', '500 g baby potatoes, halved', '2 peppers, sliced', '1 red onion, in wedges', '2 tbsp olive oil', '1 tsp smoked paprika', 'Salt and pepper'],
    steps: 'Oven to 200°C (180°C fan). Toss everything in the oil and paprika on a big tray. Roast 30–35 minutes until the chicken is cooked through and golden.' },
  { id: 'salmon', name: 'Salmon, rice and greens bowl', time: 20, serves: 2, comfort: false, why: 'Microwave rice and frozen greens keep it to one pan.',
    ing: ['2 salmon fillets', '1 pouch microwave rice', '150 g frozen peas or edamame', '2 handfuls spinach', '1 tbsp soy sauce', '½ lemon'],
    steps: 'Pan-fry the salmon skin-side down 4 minutes, flip, 3 more. Microwave the rice and peas. Wilt the spinach in the salmon pan. Bowl it up, soy and lemon over the top.' },
  { id: 'oats', name: 'Overnight oats', time: 5, serves: 1, comfort: false, why: 'Made the night before, so breakfast is already done.',
    ing: ['50 g oats', '120 ml milk', '2 tbsp Greek yoghurt', 'Handful of berries', '1 tsp honey (optional)'],
    steps: 'Mix oats, milk and yoghurt in a jar. Fridge overnight. Top with berries and honey in the morning.' },
  { id: 'lentil', name: 'Red lentil and tomato soup', time: 30, serves: 4, comfort: true, why: 'Cheap, freezes well, and nothing needs to be cooked separately.',
    ing: ['1 onion, chopped', '2 carrots, grated', '2 garlic cloves', '200 g red lentils, rinsed', '1 tin chopped tomatoes', '1 litre vegetable stock', '1 tsp cumin'],
    steps: 'Soften onion and carrot in a little oil 5 minutes. Add garlic and cumin for 1 minute. Add lentils, tomatoes and stock. Simmer 20 minutes, then blend if you like it smooth.' },
  { id: 'chilli', name: 'Turkey chilli', time: 30, serves: 4, comfort: true, why: 'A proper comfort bowl. Doubles easily for the freezer.',
    ing: ['500 g turkey mince', '1 onion, chopped', '1 pepper, chopped', '1 tin kidney beans, drained', '1 tin chopped tomatoes', '1–2 tsp chilli powder', 'Rice or jacket potatoes to serve'],
    steps: 'Brown the mince with the onion and pepper. Add chilli powder, beans and tomatoes. Simmer 20 minutes. Serve over rice or a jacket potato.' },
  { id: 'eggrice', name: 'Egg fried rice', time: 15, serves: 2, comfort: true, why: 'Uses up leftover rice and whatever veg is in the freezer.',
    ing: ['2 cups cooked rice, cold', '3 eggs', '200 g frozen mixed veg', '2 spring onions', '2 tbsp soy sauce', '1 tsp sesame oil'],
    steps: 'Fry the veg 3 minutes in a hot pan. Push to one side, scramble the eggs. Add the rice, soy and sesame oil, stir-fry 4 minutes. Spring onions on top.' },
  { id: 'jacket', name: 'Jacket potato, tuna and sweetcorn', time: 15, serves: 1, comfort: true, why: 'Microwave does most of it. No chopping board needed.',
    ing: ['1 large potato', '1 tin tuna, drained', '2 tbsp sweetcorn', '1 tbsp mayo or Greek yoghurt', 'Side salad (optional)'],
    steps: 'Prick the potato, microwave 8–10 minutes, turning halfway. Crisp in a hot oven 5 minutes if you have time. Mix tuna, sweetcorn and mayo, pile it on.' },
  { id: 'pasta', name: 'One-pot creamy tomato pasta', time: 20, serves: 3, comfort: true, why: 'Everything cooks in one pot, including the pasta.',
    ing: ['250 g pasta', '500 g passata', '500 ml water or stock', '2 garlic cloves', '2 handfuls spinach', '3 tbsp light cream cheese', 'Parmesan to serve'],
    steps: 'Put pasta, passata, water and garlic in a pot. Simmer 12–14 minutes, stirring, until the pasta is cooked. Stir in spinach and cream cheese. Parmesan on top.' },
  { id: 'fajita', name: 'Chicken fajita wraps', time: 20, serves: 4, comfort: false, why: 'Everyone builds their own, so it works for the whole family.',
    ing: ['3 chicken breasts, sliced', '2 peppers, sliced', '1 onion, sliced', '1 tbsp fajita seasoning', '8 wraps', 'Salsa, yoghurt, lettuce'],
    steps: 'Fry the chicken with the seasoning 6 minutes. Add peppers and onion, 5 more minutes. Warm the wraps and serve everything on the table.' },
  { id: 'pancakes', name: 'Banana oat pancakes', time: 15, serves: 2, comfort: true, why: 'Three ingredients. Feels like a treat on a hard morning.',
    ing: ['2 ripe bananas', '2 eggs', '60 g oats', 'Pinch of cinnamon', 'Yoghurt and berries to top'],
    steps: 'Blend or mash bananas, eggs, oats and cinnamon. Cook small pancakes in a lightly oiled pan, 2 minutes each side. Top with yoghurt and berries.' }
];
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DEFAULT_WEEK = { Mon: 'traybake', Tue: 'eggrice', Wed: 'lentil', Thu: 'fajita', Fri: 'pasta', Sat: 'chilli', Sun: 'salmon' };
const FEEL = ['Sat well', 'Okay', 'Didn’t agree with me'];

WV.nourish = () => {
  const tab = TAB.nourish || 'log', today = W.food.filter(f => f.day === K);
  const open = MEALS.find(m => m.id === OPEN.meal);
  if (open) return `<div class="block"><button class="tbtn" id="mealBack">← All meals</button></div>
    <div class="block"><h2 style="font-size:22px;font-weight:500">${open.name}</h2><p class="sub num" style="margin-top:6px">${open.time} min · serves ${open.serves}${open.comfort ? ' · comfort' : ''}</p><p class="sub" style="margin-top:10px">${open.why}</p></div>` +
    block('Ingredients', `<ul>${open.ing.map(i => `<li class="row"><span>${esc(i)}</span></li>`).join('')}</ul>`) +
    block('Method', `<p class="sub">${esc(open.steps)}</p>`) +
    `<div class="block two"><button class="btn" data-logmeal="${open.id}">I ate this</button><button class="btn line" data-shop="${open.id}">Add to shopping list</button></div>`;
  return tabs('nourish', [['log', 'Food log'], ['meals', '10 easy meals'], ['week', 'Week plan']], tab) +
    (tab === 'log' ? `<p class="sub" style="margin-top:20px">Log what you ate, roughly. No calorie counting needed unless you want it.</p>
        <div class="block gap"><input class="field" id="fName" placeholder="What did you have?"><div class="seg" id="fWhen">${['Breakfast', 'Lunch', 'Dinner', 'Snack'].map((w, i) => `<button type="button" data-v="${w}" aria-pressed="${i === 0}">${w}</button>`).join('')}</div>
        <div class="seg" id="fFeel">${FEEL.map((w, i) => `<button type="button" data-v="${w}" aria-pressed="${i === 0}">${w}</button>`).join('')}</div>
        <button class="btn" id="fAdd">Log it</button></div>
        ${block('Today', `<ul>${today.length ? today.map(f => `<li class="row"><span>${esc(f.name)}</span><span class="r"><span class="sub">${f.when} · ${f.feel}</span>${del('wfood', f.id)}</span></li>`).join('') : empty('Nothing logged yet. Eating something counts.')}</ul>`)}
        <p class="sub" style="margin-top:16px">Pregnant or breastfeeding? Your midwife or GP can tell you what you need more of.</p>`
    : tab === 'meals' ? `<p class="sub" style="margin-top:20px">Quick, filling meals for tired days. Most take under 30 minutes and one pan.</p>
        <div class="block"><ul>${MEALS.map((m, i) => `<li class="row"><span class="num sub" style="width:22px">${pad(i + 1)}</span><button class="link" data-meal="${m.id}">${m.name}</button><span class="r num"><span>${m.time} min</span>${m.comfort ? '<span class="chip on">comfort</span>' : ''}</span></li>`).join('')}</ul></div>`
    : `<p class="sub" style="margin-top:20px">A simple week built from the ten meals. Change any day.</p>
        <div class="block">${WEEKDAYS.map(d => `<label class="trow"><span>${d}</span><select class="field" data-wweek="${d}">${MEALS.map(m => `<option value="${m.id}" ${(W.week[d] || DEFAULT_WEEK[d]) === m.id ? 'selected' : ''}>${m.name}</option>`).join('')}</select><button class="x" data-meal="${W.week[d] || DEFAULT_WEEK[d]}" aria-label="Open recipe">›</button></label>`).join('')}</div>
        <div class="block"><button class="btn line" id="weekShop">Add the whole week to the shopping list</button></div>`);
};

V.wellbeing = {
  html() {
    if (!W.enabled) return head('The Wellness Centre', 'Life at your own pace.', 'A separate, optional space for living with fibromyalgia. Included with the Wellness Centre and Combined plans.') +
      `<div class="block"><ul>${['Daily symptoms and a body map', 'Flare mode for difficult days, with streaks paused', 'Energy pacing, based on the spoon idea', 'Medication, appointments and a report for your doctor', 'Optional cycle and menopause tracking', 'Breathing, relaxation and gentle movement'].map(x => `<li class="row"><span>${x}</span></li>`).join('')}</ul></div>
       <div class="block"><p class="sub">Health information is sensitive. It stays in this browser only, isn’t shared with anyone, and you can export or permanently delete it at any time. This isn’t medical advice and doesn’t replace your doctor.</p></div>
       <label class="consent"><input type="checkbox" id="wOk"> I understand and want to turn this on.</label>
       <div class="block"><button class="btn" id="wOn" disabled>Turn on Wellbeing</button></div>`;
    if (WSIMPLE() && TAB.well === 'home') return simpleHome();
    const t = TAB.well && TAB.well !== 'home' ? TAB.well : 'today';
    const lab = WLIST.find(x => x[0] === t)[1];
    const H = { today: [W.flare ? 'Gently.' : 'The Sanctuary.', W.flare ? 'Flare mode is on. Only what matters.' : 'Log a flare-up or your energy when it suits you. Nothing here is a score.'], energy: ['Pace yourself.', 'Rest and energy. Spend what you have, not what you wish you had.'], movement: ['Move gently.', 'Only what feels right today.'], garden: ['Breathe.', 'Relaxation, breathing and a quiet minute.'], nourish: ['Eat something good.', 'Simple food for tired days.'], cycle: ['Your cycle.', 'Optional. Patterns only, never causes.'], meds: ['Consultation Room.', 'Medication, appointments and a report for your doctor.'], journal: ['Journal.', 'Somewhere to put it down.'], insights: ['Patterns.', 'What your own records show.'], privacy: ['Settings.', 'Make it yours, make the screen easier, and control your data.'], pamper: ['Pamper yourself.', 'Small, gentle ways to look after yourself. Pick one, or none.'], notes: ['Notepad.', 'Write it down and keep it. Saved on this device.'], plan: ['Bad day plan.', 'Write it on a good day. Flare mode opens it for you on a hard one.'], water: ['Water.', 'A sip at a time. Your goal, your pace.'] }[t];
    return head(`The Wellness Centre · ${lab}`, H[0], H[1]) + WV[t]();
  },
  wire() {
    if (!W.enabled) { $('#wOk').onchange = e => $('#wOn').disabled = !e.target.checked; $('#wOn').onclick = () => { setTimeout(() => { if (!W.introSeen) wIntro(); }, 300); W.enabled = true; W.consentAt = new Date().toISOString(); TAB.well = 'home'; commit('Welcome in'); renderStage(); renderPanel(); renderDock(); }; return; }
    const t = TAB.well && TAB.well !== 'home' ? TAB.well : 'today', d = wday(), on = (id, f) => { const el = $(id); if (el) el.onclick = f; };
    if (t === 'today' && !OPEN.flare && !OPEN.energy && !(WSIMPLE() && TAB.well === 'home')) {
      SYM.forEach(([k]) => wirePill('w-' + k, v => `${v}<small>/10</small>`, v => { d[k] = v; save(); renderDock(); renderStage(); }));
      $('#wNote').oninput = e => { d.note = e.target.value; save(); };
      on('#flareT', () => { W.flare = !W.flare; if (W.flare && !W.flareDays.includes(K)) W.flareDays.push(K); document.body.classList.toggle('flare', W.flare); applyComfort(); commit(W.flare ? 'Flare mode on. Go easy.' : 'Flare mode off'); if (W.flare && planHas()) { TAB.well = 'plan'; OPEN.planEdit = false; renderStage(); } renderPanel(); });
      on('#cAdd', () => { const v = $('#cNew').value.trim(); if (v) { W.comfort.push(v); commit(); renderPanel(); } });
      on('#cmAdd', () => { const v = $('#cmNew').value.trim(); if (v) { W.commits.push({ id: uid(), text: v, day: K }); commit(); renderPanel(); } });
    }
    if (t === 'energy') {
      const e = W.spoons[K];
      wirePill('spn', v => `${v}<small>units today</small>`, v => { e.avail = v; save(); });
      $('#spn').addEventListener('change', () => renderPanel());
      on('#aAdd', () => { const n = $('#aName').value.trim(), c = +$('#aCost').value; if (!n || !c) return toast('Add an activity and a cost'); e.acts.push({ id: uid(), name: n, cost: c, done: false }); commit(); renderPanel(); });
      on('#restAdd', () => { e.rests.push(Date.now()); commit('Rest break logged'); renderPanel(); });
    }
    if (t === 'cycle') {
      on('#cyOn', () => { W.cycle.on = true; commit(); renderPanel(); });
      on('#cyOff', () => { W.cycle.on = false; commit(); renderPanel(); });
      on('#pStart', () => { if (!W.cycle.periods.some(p => p.start === K)) W.cycle.periods.push({ start: K, end: null }); commit('Logged'); renderPanel(); });
      on('#pEnd', () => { const p = W.cycle.periods.find(x => !x.end); if (p) p.end = K; commit('Logged'); renderPanel(); });
      on('#menoT', () => { W.cycle.meno = !W.cycle.meno; commit(); renderPanel(); });
    }
    if (t === 'meds') {
      on('#mdAdd', () => { const n = $('#mdName').value.trim(); if (!n) return; W.meds.push({ id: uid(), name: n, time: $('#mdTime').value, start: K, end: null }); commit('Added'); renderPanel(); });
      on('#seAdd', () => { const v = $('#seNew').value.trim(); if (v) { W.side.push({ id: uid(), day: K, text: v }); commit('Noted'); renderPanel(); } });
      on('#apAdd', () => { const w = $('#apWho').value.trim(), dt = $('#apDate').value; if (!w || !dt) return toast('Add who and when'); W.appts.push({ id: uid(), who: w, date: dt, time: $('#apTime').value || '' }); commit('Added'); renderPanel(); });
      on('#qAdd', () => { const v = $('#qNew').value.trim(); if (v) { W.questions.push({ id: uid(), text: v }); commit(); renderPanel(); } });
      on('#repMake', () => {
        const days = Array.from({ length: 14 }, (_, i) => { const x = new Date(); x.setDate(x.getDate() - 13 + i); return dk(x); }).filter(k => W.days[k]);
        const lines = ['Symptom report · last 14 days · from Command Centre (self-recorded)', ''];
        days.forEach(k => { const x = W.days[k]; lines.push(`${k}${W.flareDays.includes(k) ? ' (flare)' : ''}: ` + SYM.filter(([s]) => x[s] != null).map(([s, l]) => `${l} ${x[s]}/10`).join(', ') + (x.areas?.length ? ` · Areas: ${x.areas.map(areaName).join(', ')}` : '') + (x.note ? ` · Note: ${x.note}` : '')); });
        if (W.meds.length) lines.push('', 'Medication history (as prescribed): ' + W.meds.map(m => `${m.name} (${m.start || '?'} to ${m.end || 'now'})`).join(', '));
        if (W.side.length) lines.push('Side effects noted: ' + W.side.slice(-10).map(s => `${s.day} ${s.text}`).join('; '));
        if (W.questions.length) lines.push('', 'Questions:', ...W.questions.map(q => '- ' + q.text));
        const ta = $('#rep'); ta.hidden = false; ta.value = lines.join('\n'); ta.select();
        try { navigator.clipboard.writeText(ta.value).then(() => toast('Report copied'), () => toast('Select and copy the report')); } catch { toast('Select and copy the report'); }
      });
    }
    if (t === 'garden' || t === 'movement') {
      let bi = null; const PH = ['Breathe in', 'Hold', 'Breathe out', 'Hold'];
      on('#bStart', () => { clearInterval(BREATH.id); let i = 0; $('#breath').classList.add('go'); const step = () => { const el = $('#bt'); if (!el) return clearInterval(BREATH.id); el.textContent = PH[i % 4]; i++; }; step(); BREATH.id = setInterval(step, 4000); });
      on('#bStop', () => { clearInterval(BREATH.id); $('#breath').classList.remove('go'); $('#bt').textContent = 'Box breathing · 4 in, 4 hold, 4 out, 4 hold'; });
      on('#stopT', () => { clearInterval(TIMER.id); TIMER.left = 0; $('#timer').textContent = '0:00'; });
      on('#mvAdd', () => { const m = +$('#mvMins').value; if (!m) return toast('Add minutes'); W.moves.push({ id: uid(), day: K, type: $('#mvType').value, mins: m }); commit('Logged'); renderPanel(); });
    }
    if (t === 'journal') { wireJournal(); loadVoice(); }
    if (t === 'water') on('#wGoalSave', () => { const v = Math.round(+$('#wGoal').value); if (!(v >= 250 && v <= 5000)) return toast('Pick between 250 and 5000 ml'); W.waterGoal = v; commit('Goal saved'); renderPanel(); });
    if (t === 'plan') $$("[data-bplan]").forEach(el => el.oninput = () => { W.plan[el.dataset.bplan] = el.value; save(); });
    if (t === 'nourish') {
      wireSeg('fWhen'); wireSeg('fFeel');
      on('#fAdd', () => { const n = $('#fName').value.trim(); if (!n) return toast('What did you have?'); W.food.push({ id: uid(), day: K, at: Date.now(), name: n, when: segVal('fWhen'), feel: segVal('fFeel') }); commit('Logged'); renderPanel(); });
      on('#mealBack', () => { OPEN.meal = null; renderPanel(); });
      on('#weekShop', () => { const ids = WEEKDAYS.map(d => W.week[d] || DEFAULT_WEEK[d]); addToList(ids); });
    }
    if (t === 'pamper') $$('[data-pfav]').forEach(b => b.onclick = () => { const id = b.dataset.pfav, f = W.pamper; const i = f.indexOf(id); i < 0 ? f.push(id) : f.splice(i, 1); commit(i < 0 ? 'Added to your list' : 'Removed'); renderPanel(); });
    if (t === 'notes') {
      const N = W.notes;
      on('#nNew', () => { OPEN.note = uid(); renderPanel(); $('#nText')?.focus(); });
      $$('[data-note]').forEach(b => b.onclick = () => { OPEN.note = b.dataset.note; renderPanel(); });
      const s = $('#nSearch'); if (s) s.oninput = e => { OPEN.nq = e.target.value; const p = e.target.selectionStart; renderPanel(); const n = $('#nSearch'); n.focus(); n.setSelectionRange(p, p); };
      if (OPEN.note) {
        const put = quiet => { if (!$('#nTitle')) return false; const title = $('#nTitle').value.trim(), text = $('#nText').value; if (!title && !text.trim()) return false;
          let n = N.find(x => x.id === OPEN.note); if (!n) { n = { id: OPEN.note }; N.push(n); } n.title = title; n.text = text; n.t = Date.now();
          quiet ? save() : commit('Note saved'); const el = $('#nSaved'); if (el) el.textContent = 'Saved ' + new Date(n.t).toLocaleString('en-IE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); return true; };
        let tm; $('#nTitle').oninput = $('#nText').oninput = () => { clearTimeout(tm); tm = setTimeout(() => put(true), 600); };
        on('#nSave', () => { if (!put(false)) toast('Write something first'); });
        on('#nDone', () => { put(true); OPEN.note = null; renderPanel(); });
        on('#nDel', () => { $('#nDelC').hidden = false; });
        on('#nDelNo', () => { $('#nDelC').hidden = true; });
        on('#nDelYes', () => { W.notes = N.filter(x => x.id !== OPEN.note); OPEN.note = null; commit('Note deleted'); renderPanel(); });
      }
    }
    if (t === 'privacy') {
      on('#noScoreT', () => { W.noScore = !W.noScore; commit(); renderPanel(); });
      const saveName = () => { W.cust.greet = $('#cGreet').value.trim(); commit(W.cust.greet ? `Saved. Welcome, ${W.cust.greet}.` : 'Name removed'); renderStage(); };
      $('#cGreet').oninput = e => { W.cust.greet = e.target.value.trim(); save(); };
      $('#cGreet').onkeydown = e => { if (e.key === 'Enter') saveName(); };
      on('#cGreetSave', saveName);
      $$('[data-wfont]').forEach(b => b.onclick = () => { W.cust.font = b.dataset.wfont; applyLook(); commit('Font changed'); renderPanel(); });
      $$('button[data-wbg]').forEach(b => b.onclick = () => { W.cust.bg = b.dataset.wbg; applyLook(); commit('Background changed'); renderPanel(); });
      const pickPhoto = () => $('#wbgFile').click();
      on('[data-wbgphoto]', async () => { if (await bgGet()) { W.cust.bg = 'photo'; applyLook(); commit('Your picture is on'); renderPanel(); } else pickPhoto(); });
      on('[data-wbgchange]', pickPhoto);
      $('#wbgFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; if (!f.type.startsWith('image/')) return toast('That isn’t a picture');
        try { await bgPut(await shrinkImage(f)); W.cust.bg = 'photo'; applyLook(); commit('Your picture is on'); renderPanel(); } catch { toast('Couldn’t use that picture. Try another one.'); } };
      $$('button[data-wbgs]').forEach(b => b.onclick = () => { W.cust.bgs = b.dataset.wbgs; applyLook(); save(); renderPanel(); });
      on('[data-wbgdel]', async () => { await bgDel(); W.cust.bg = 'default'; applyLook(); commit('Picture removed'); renderPanel(); });
      $('#cStart').onchange = e => { W.cust.start = e.target.value; commit('Saved'); };
      on('#simpleT', () => { W.simple = !W.simple; commit(); renderStage(); renderPanel(); renderDock(); });
      on('#calmT', () => { W.calm = !W.calm; applyComfort(); commit(); renderPanel(); });
      $$('button[data-soft]').forEach(b => b.onclick = () => { W.soft = +b.dataset.soft; applyComfort(); commit(); renderPanel(); });
      on('#wExport', () => { const ta = $('#wJson'); ta.hidden = false; ta.value = JSON.stringify(W, null, 2); ta.select(); try { navigator.clipboard.writeText(ta.value).then(() => toast('Copied'), () => {}); } catch {} });
      on('#wDel', () => { $('#wDelC').hidden = false; });
      on('#wDelYes', () => { Object.keys(W).forEach(k => delete W[k]); Object.assign(W, WDEF()); document.body.classList.remove('flare'); TAB.well = 'today'; commit('Wellbeing data deleted'); renderPanel(); });
    }
  }
};
const BREATH = { id: null };
/* Pamper tips: gentle, non-medical self-care ideas. */
const PAMPER = [
  ['soak', 'Soak and soothe', ['A warm bath or shower, if warmth feels good for your body today.', 'A foot soak in warm water while you sit and listen to something you like.', 'Wrap up in a warm towel or dressing gown straight after washing.', 'A heat pack or hot water bottle on wherever feels tight, if heat suits you.']],
  ['skin', 'Skin, hair and nails', ['A face mask, or just a warm flannel over your face for a minute.', 'Rub cream into your hands and feet slowly. Put on soft socks after.', 'Brush or oil your hair, slowly, with no rush to finish.', 'Paint your nails, or just file and tidy them.']],
  ['cosy', 'Cosy and calm', ['Put fresh sheets on the bed, or just a clean pillowcase.', 'Change into your softest clothes.', 'Light a candle or use a scent you love, if scents are OK for you.', 'Make a warm drink and drink it sitting down, phone away.']],
  ['treat', 'Little treats', ['Watch a film or show you already love.', 'Buy yourself flowers, or pick a few from outside.', 'Lie down with an eye mask and a calm playlist for ten minutes.', 'Read a few pages of something easy.']],
  ['quick', 'Five minutes or less', ['Open a window and take a few slow breaths of fresh air.', 'Put on lip balm and hand cream.', 'Step outside into daylight for a minute.', 'Send a kind message to someone, or to yourself in your notepad.']]
];
const WFONTS = { geist: ['Geist', "'Geist Variable',ui-sans-serif,system-ui,sans-serif"], easy: ['Easy read', "'Atkinson Hyperlegible',ui-sans-serif,system-ui,sans-serif", 'https://cdn.jsdelivr.net/npm/@fontsource/atkinson-hyperlegible@5.1.1/index.css'],
  serif: ['Serif', "'Lora Variable',Georgia,serif", 'https://cdn.jsdelivr.net/npm/@fontsource-variable/lora@5.1.1/index.css'], round: ['Rounded', "'Nunito Variable',ui-rounded,system-ui,sans-serif", 'https://cdn.jsdelivr.net/npm/@fontsource-variable/nunito@5.1.1/index.css'] };
const WBGS = { default: ['Default', ''], sand: ['Sand', '#E9DFCF'], sage: ['Sage', '#DCE5D6'], blush: ['Blush', '#F0DFDC'], lavender: ['Lavender', '#E3DFEC'], sky: ['Sky', '#DCE6EC'] };
/* Applies the Wellness Centre font and background (Settings → Make it yours). Only inside Wellness. */
/* Your own background picture: kept in IndexedDB on this device (never localStorage), one per account, shrunk to 1920px first. */
const BGKEY = () => 'bg.' + (window.CC_UID || 'local');
const bgDB = () => new Promise((res, rej) => { const r = indexedDB.open('cc.wellness', 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const bgTx = (mode, fn) => bgDB().then(db => new Promise((res, rej) => { const t = db.transaction('files', mode), q = fn(t.objectStore('files')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }));
const bgGet = () => bgTx('readonly', s => s.get(BGKEY())).catch(() => null);
const bgPut = blob => bgTx('readwrite', s => s.put(blob, BGKEY()));
const bgDel = () => bgTx('readwrite', s => s.delete(BGKEY())).catch(() => {});
const shrinkImage = file => new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image();
  im.onload = () => { const k = Math.min(1, 1920 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); c.toBlob(b => b ? res(b) : rej(), 'image/jpeg', .86); };
  im.onerror = () => { URL.revokeObjectURL(u); rej(); }; im.src = u; });
let BGURL = '';
const applyLook = () => {
  const root = document.documentElement;
  if (W.cust?.bg === 'photo') {
    root.dataset.wbgs = W.cust.bgs || 'medium';
    bgGet().then(b => { if (!b) { root.dataset.wbg = ''; return; } if (BGURL) URL.revokeObjectURL(BGURL); BGURL = URL.createObjectURL(b); root.style.setProperty('--wphoto', `url("${BGURL}")`); root.dataset.wbg = WELL() ? 'photo' : ''; });
  }
  const r = document.documentElement, f = WFONTS[W.cust?.font] || WFONTS.geist, on = WELL();
  r.classList.toggle('bigtext', on && !!W.big);
  if (f[2] && !document.querySelector(`link[href="${f[2]}"]`)) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = f[2]; document.head.append(l); }
  r.style.setProperty('--wfont', f[1]);
  const b = (WBGS[W.cust?.bg] || WBGS.default)[1];
  if (W.cust?.bg !== 'photo') r.dataset.wbg = on && b ? W.cust.bg : ''; else if (!on) r.dataset.wbg = '';
  if (b) r.style.setProperty('--wtint', b); else r.style.removeProperty('--wtint');
};
const addToList = ids => { let n = 0; ids.forEach(id => MEALS.find(m => m.id === id).ing.forEach(i => { if (!S.grocery.some(g => g.name === i && !g.done)) { S.grocery.push({ id: uid(), name: i, done: false }); n++; } })); commit(`${n} items added to the fridge list`); };
const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const applyComfort = () => { const r = document.documentElement; r.dataset.soft = W.soft || 0; r.classList.toggle('calm', !!W.calm); };

/* Hall: hover an arch to preview it in the welcome card; clicking zooms into the arch */
document.addEventListener('mouseover', e => { const a = e.target.closest?.('[data-arch]'); const d = $('#wdesc'); if (!d) return;
  if (a) { const n = ARCH.find(x => x[0] === a.dataset.arch); d.innerHTML = `<b>${n[1]}</b> · ${ADESC[n[0]]}`; $('#welcome').classList.add('peek'); }
  else if (e.target.closest?.('.hall') === null && $('#welcome').classList.contains('peek')) { d.textContent = 'Your personal wellness space. Move at your own pace, on your own terms.'; $('#welcome').classList.remove('peek'); } });
document.addEventListener('click', e => { const a = e.target.closest('[data-arch]'); if (!a || true) return;   // arches open directly: no zoom in the Wellness Centre
  e.stopImmediatePropagation(); const hall = a.closest('.hall'), img = hall.querySelector('img'); hall.classList.add('zooming');
  img.style.transformOrigin = `${a.dataset.ax}% ${a.dataset.ay}%`; img.style.transform = 'scale(2.4)';
  setTimeout(() => { TAB.well = a.dataset.arch; WSPOT = null; renderStage(); renderPanel(); renderDock(); }, 520); }, true);

/* Clicks inside the wellbeing room */
document.addEventListener('click', e => {
  const t = e.target, q = a => t.closest(`[${a}]`); let x;
  if (x = q('data-area')) { toggleArea(x.dataset.area); return; }
  if (x = q('data-later')) { const c = W.commits.find(y => y.id === x.dataset.later); const d = new Date(); d.setDate(d.getDate() + 1); c.day = dk(d); commit('Moved to tomorrow'); renderPanel(); return; }
  if (x = q('data-act')) { const a = W.spoons[K].acts.find(y => y.id === x.dataset.act); a.done = !a.done; commit(); renderPanel(); return; }
  if (x = q('data-cs')) { const dd = W.cycle.days[K] || (W.cycle.days[K] = { s: [] }); const i = dd.s.indexOf(x.dataset.cs); i > -1 ? dd.s.splice(i, 1) : dd.s.push(x.dataset.cs); commit(); renderPanel(); return; }
  if (x = q('data-wtab')) { wPush(); WSPOT = null; TAB.well = x.dataset.wtab; OPEN.note = null; OPEN.meal = null; OPEN.gp = false; wsmooth(() => { $('#panel').scrollTop = 0; scrollTo(0, 0); renderStage(); renderPanel(); renderDock(); history.replaceState(null, '', '#wellness'); }); return; }
  if (x = q('data-hide')) { const id = x.dataset.hide, h = W.cust.hidden, i = h.indexOf(id); if (i > -1) h.splice(i, 1); else { if (WLIST.filter(y => y[0] !== 'privacy' && !h.includes(y[0])).length <= 1) return toast('Keep at least one space'); h.push(id); } commit(); renderStage(); renderPanel(); renderDock(); return; }
  if (x = q('data-tile')) { const t = W.cust.tiles, i = t.indexOf(x.dataset.tile); if (i > -1) t.splice(i, 1); else { if (t.length >= 5) return toast('Five shortcuts at most'); t.push(x.dataset.tile); } commit(); renderPanel(); return; }
  if (x = q('data-wspot')) { const h = Object.values(WSPOTS).flat().find(y => y.id === x.dataset.wspot); WSPOT = WSPOT === h.id ? null : h.id; renderStage(); if (WSPOT) h.act(); return; }
  if (x = q('data-layout') && !WELL()) { S.csimple = S.csimple === false; CHOME = S.csimple; spot = null; commit(S.csimple ? 'Simple view' : 'Full view'); renderStage(); renderPanel(); renderDock(); return; }
  if (x = q('data-wmore')) { OPEN.wmore = !OPEN.wmore; renderDock(); return; }
  if (x = q('data-layout')) { W.simple = !W.simple; TAB.well = 'home'; commit(W.simple ? 'Simple view' : 'Retreat view'); renderStage(); renderPanel(); renderDock(); return; }
  if (x = q('data-flarequick')) { W.flare = !W.flare; if (W.flare && !W.flareDays.includes(K)) W.flareDays.push(K); document.body.classList.toggle('flare', W.flare); commit(W.flare ? 'Flare mode on. Go easy.' : 'Flare mode off'); if (W.flare) { TAB.well = planHas() ? 'plan' : 'today'; OPEN.planEdit = false; } renderStage(); renderPanel(); return; }
  if (x = q('data-mode')) { setMode(x.dataset.mode); return; }
  if (x = q('data-meal')) { OPEN.meal = x.dataset.meal; renderPanel(); $('#panel').scrollTop = 0; return; }
  if (x = q('data-logmeal')) { const m = MEALS.find(y => y.id === x.dataset.logmeal); W.food.push({ id: uid(), day: K, at: Date.now(), name: m.name, when: 'Dinner', feel: 'Sat well' }); OPEN.meal = null; TAB.nourish = 'log'; commit('Logged'); renderPanel(); return; }
  if (x = q('data-shop')) { addToList([x.dataset.shop]); return; }
  if (x = q('data-stopmed')) { const m = W.meds.find(y => y.id === x.dataset.stopmed); m.end = K; commit('Moved to history'); renderPanel(); return; }
  if (x = q('data-med')) { const tk = W.taken[K] || (W.taken[K] = []); const i = tk.indexOf(x.dataset.med); i > -1 ? tk.splice(i, 1) : tk.push(x.dataset.med); commit(); renderPanel(); return; }
});
document.addEventListener('keydown', e => { const a = e.target.closest?.('[data-area]'); if (a && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleArea(a.dataset.area); } });
function toggleArea(id) { if (!W.enabled) return toast('Turn on Wellbeing first'); if (OPEN.flare) return flareArea(id); const f = freshFlare(); f.areas.push(id); openFlare(f); }
const WDEL = { wfood: id => W.food = W.food.filter(f => f.id !== id), comfort: i => W.comfort.splice(+i, 1), wcommit: id => W.commits = W.commits.filter(c => c.id !== id), wact: id => W.spoons[K].acts = W.spoons[K].acts.filter(a => a.id !== id), period: s => W.cycle.periods = W.cycle.periods.filter(p => p.start !== s), med: id => W.meds = W.meds.filter(m => m.id !== id), side: id => W.side = W.side.filter(m => m.id !== id), appt: id => W.appts = W.appts.filter(m => m.id !== id), question: id => W.questions = W.questions.filter(m => m.id !== id), move: id => W.moves = W.moves.filter(m => m.id !== id) };

/* ================= Render ================= */
/* Command Simple view: a "Get started" home with big buttons straight to the everyday tools. S.csimple, on by default. */
let CHOME = true;
const CSIMPLE = () => !WELL() && S.csimple !== false;   // on for everyone until they switch it off
const CACTS = [['kitchen', 'island', 'fork-knife', 'Log food', 'Add a meal to your kitchen.'],
  ['kitchen', 'glass', 'drop', 'Add water', 'Log your water intake.'],
  ['gym', 'bench', 'barbell', 'Log a workout', 'Record a gym session.'],
  ['office', 'laptop', 'coins', 'Add money in or out', 'Record an income or expense.'],
  ['journal', 'jnote', 'book-open', 'Write today', 'Add a journal entry.'],
  ['hallway', 'keys', 'check-square', 'Today’s habits', 'Check off your daily habits.'],
  ['bedroom', 'clock', 'bed', 'Log sleep', 'Record last night’s sleep.']];
/* Wellness Simple view nav, from the founder's mockup: Home · My logs · Rooms · Resources · Command Centre */
/* Top navigation (both centres, Simple and Full view), from the founder's reference:
   brand · Home / Logs / Rooms | Command|Wellness · Simple|Full · sun/moon. Phones get a compact menu. */
function navParts() {
  const wel = WELL();
  const item = (attr, label) => `<button ${attr} role="menuitem">${label}</button>`;
  const sep = '<hr>';
  let logs, rooms, homeAttr, atHome;
  if (wel) {
    logs = [item('data-fnew', 'Log a flare-up'), item('data-enew', 'Log energy'), item('data-wtab="meds"', 'Medication'), item('data-wmeals', 'Easy meals'), item('data-wtab="cycle"', 'Cycle'), item('data-wtab="journal"', 'Journal'), item('data-wtab="notes"', 'Notepad'), sep, item('data-gpopen', 'GP summary'), item('data-wtab="insights"', 'Insights')];
    rooms = [...WLIST.filter(([id]) => WROOMICON[id] && !W.cust.hidden.includes(id)).map(([id, name]) => item(`data-wtab="${id}"`, name)), sep, item('data-wtab="pamper"', 'Pamper'), item('data-wtab="privacy"', 'Settings & backups')];
    homeAttr = 'data-wtab="home"'; atHome = (TAB.well || 'home') === 'home';
  } else {
    logs = CACTS.map(([r, sp, , title]) => item(`data-cgo="${r}:${sp}"`, title));
    rooms = ROOMS.map(r => item(`data-cgo="${r.id}:"`, r.name));
    homeAttr = 'data-chome'; atHome = CSIMPLE() ? CHOME : !spot;
  }
  const simple = wel ? WSIMPLE() : CSIMPLE();
  const seg = (cls, label, opts, cur) => `<div class="nseg ${cls}" role="group" aria-label="${label}" data-on="${opts.findIndex(o => o[0] === cur)}"><span class="knob" aria-hidden="true"></span>${opts.map(([v, l, attr]) => `<button ${attr} aria-pressed="${v === cur}">${l}</button>`).join('')}</div>`;
  const centre = ACC === 'combined' ? seg('cseg', 'Centre', [['command', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.500 18.500L9 8l3.500 5.500L15 10l6.500 8.500z"/></svg>Command', 'data-mode="command"'], ['wellness', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19c-3.500-2.500-4.500-7-0-13c4.500 6 3.500 10.500 0 13zM12 19c-4.500.5-8-2-9-7c2.500 0 4.500.7 6 2.200M12 19c4.500.5 8-2 9-7c-2.500 0-4.500.7-6 2.200"/></svg>Wellness', 'data-mode="wellness"']], wel ? 'wellness' : 'command') : '';
  const view = seg('vseg', 'View', [['simple', 'Simple', 'data-view="simple"'], ['full', 'Full', 'data-view="full"']], simple ? 'simple' : 'full');
  return { logs, rooms, homeAttr, atHome, centre, view };
}
/* read-only: what js/app-look.js needs to draw the icon rail */
window.CC_NAV = () => { const p = navParts(), wel = WELL(); return { wel, home: p.homeAttr, atHome: p.atHome, logs: p.logs, acts: CACTS, showHome: wel || CSIMPLE(), at: [room, spot || '', TAB.well || 'home', CSIMPLE(), CHOME].join('|'),
  rooms: wel ? WLIST.filter(([id]) => WROOMICON[id] && !W.cust.hidden.includes(id)).map(([id, name]) => [`data-wtab="${id}"`, id, name, !p.atHome && TAB.well === id]) : ROOMS.map(r => [`data-cgo="${r.id}:"`, r.id, r.name, !(CSIMPLE() && CHOME) && room === r.id]) }; };
function renderSnav() {
  const n = $('#snav'), r = $('#nright'), m = $('#mnavp'); if (!n) return;
  const p = navParts();
  const menu = (label, items) => `<details class="sdd"><summary>${label}</summary><div class="sdm" role="menu">${items.join('')}</div></details>`;
  n.innerHTML = `<button class="sni${p.atHome ? ' on' : ''}" ${p.homeAttr}${p.atHome ? ' aria-current="page"' : ''}>Home</button>` + menu('Logs', p.logs) + menu('Rooms', p.rooms) +
    (p.centre ? `<span class="sdiv" aria-hidden="true"></span>${p.centre}` : '');
  if (r) r.innerHTML = p.view;
  if (m) m.innerHTML = `<button class="mi${p.atHome ? ' on' : ''}" ${p.homeAttr}>Home</button><a class="mi" href="index.html">Start page</a>
    <p class="mh">Logs</p>${p.logs.join('').replace(/role="menuitem"/g, 'class="mi"')}
    <p class="mh">Rooms</p>${p.rooms.join('').replace(/role="menuitem"/g, 'class="mi"')}
    <div class="mrow">${p.centre}${p.view}</div>
    <p class="mh">Your records</p><p class="mnote">Saved in this browser only.</p>
    <div class="mrow2"><button class="mi" data-corner="exportBtn">Export</button><button class="mi" data-corner="importBtn">Import</button><a class="mi" href="signout.html">Sign out</a></div>`;
}
document.addEventListener('click', e => { document.querySelectorAll('.sdd[open],.mnav[open]').forEach(d => { if (!d.contains(e.target) || e.target.closest('[role=menuitem],.mi,.nseg button')) d.open = false; }); });
document.addEventListener('click', e => {
  if (e.target.closest('[data-corner],[data-view],[data-wmeals]')) document.querySelectorAll('.sdd[open],.mnav[open]').forEach(d => d.open = false);   // menus close when an action is picked
  const cb = e.target.closest('[data-corner]'); if (cb) { document.getElementById(cb.dataset.corner)?.click(); return; }
  const v = e.target.closest('[data-view]'), ml = e.target.closest('[data-wmeals]');
  if (v) {   // set the view directly (toggling could flip the wrong way if the state and the switch ever disagreed)
    const want = v.dataset.view === 'simple'; if (v.getAttribute('aria-pressed') === 'true') return;
    smooth(() => {
    if (WELL()) { if (W.simple !== want) { W.simple = want; TAB.well = 'home'; commit(want ? 'Simple view' : 'Retreat view'); } }
    else if ((S.csimple !== false) !== want) { S.csimple = want; CHOME = want; spot = null; commit(want ? 'Simple view' : 'Full view'); }
    renderStage(); renderPanel(); renderDock(); }); return;
  }
  if (ml) { e.stopPropagation(); wPush(); WSLIDE = 'fwd'; WSPOT = null; TAB.well = 'nourish'; TAB.nourish = 'meals'; OPEN.meal = null; OPEN.gp = false; renderStage(); renderPanel(); renderDock(); }
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.querySelectorAll('.sdd[open],.mnav[open]').forEach(d => { d.open = false; d.querySelector('summary').focus(); }); });
function cSimpleHome() {
  const done = ROOMS.filter(r => HANDLED[r.id] && HANDLED[r.id]()).length;
  const card = ([r, sp, ic, title, desc], small) => `<button class="h2card row${small ? ' sm' : ''}" data-cgo="${r}:${sp}"><i class="ph-light ph-${ic} h2ic" aria-hidden="true"></i><span class="h2tx"><b>${title}</b>${small ? '' : `<small>${desc}</small>`}</span></button>`;
  const pick = ids => CACTS.filter(c => ids.includes(c[1]));
  return `<div class="home2 cmd">
    <div class="h2main">
      <p class="h2kick">Command Centre · Simple view</p>
      <h1 class="h2title">Get started.</h1>
      <p class="h2sub">Choose one thing to do.</p>
      <div class="h2prog"><span class="num">${done} of ${ROOMS.length}</span> rooms handled today<span class="h2bar" role="progressbar" aria-label="Rooms handled today" aria-valuemin="0" aria-valuemax="${ROOMS.length}" aria-valuenow="${done}"><i style="width:${Math.round(done / ROOMS.length * 100)}%"></i></span></div>
      <a class="newos inapp" href="athlete.html"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26"/><circle class="run" pathLength="1" cx="32" cy="32" r="26"/><path d="M35.500 21a2.200 2.200 0 1 0 0-4.400a2.200 2.200 0 1 0 0 4.400M23.500 29l6-4.500 6 1.500 3 4.500h4.500M32.500 26l-3 9 6 3v8M29 37l-3 4.500h-4.500"/></svg><span class="nt"><small>All-new update</small><b>Command OS is here</b><em>Readiness, training load, runs, lifts and a plan.</em></span><span class="ngo">Switch to the new OS</span></a>
      <h2 class="h2sec"><span>Body</span></h2>
      <div class="h2grid g2">${pick(['island', 'glass', 'bench', 'clock']).map(c => card(c)).join('')}</div>
      <h2 class="h2sec"><span>Mind &amp; money</span></h2>
      <div class="h2grid g2">${pick(['laptop', 'jnote', 'keys']).map(c => card(c)).join('')}${card(['office', 'weekly', 'chart-bar', 'This week', 'Your last 7 days at a glance.'])}</div>
    </div>
    <figure class="h2photo"><img src="images/site/simple-command.webp" alt="A quiet desk by a window with a plant, a mug and a notebook" width="427" height="467"></figure>
    <nav class="h2strip rooms" aria-label="All rooms"><span class="h2sl">All rooms</span>${ROOMS.map(r => `<button data-cgo="${r.id}:"><img src="images/rooms/${r.id}-thumb.webp" width="72" height="56" alt=""><span>${r.name}</span></button>`).join('')}</nav>
    <p class="h2foot"><a href="index.html">Start page</a> · Saved on this device only · <button class="linkbtn" data-corner="exportBtn">Export</button> · <button class="linkbtn" data-corner="importBtn">Import</button> · <a href="signout.html">Sign out</a></p>
  </div>`;
}
/* Back: every Wellness page and room keeps where you came from. Back closes an open form first, then goes to the last page. */
const WHIST = []; let WSLIDE = '';
const wState = () => ({ tab: TAB.well || 'home', spot: WSPOT });
function wPush() { if (!WELL()) return; const s = wState(), l = WHIST[WHIST.length - 1]; if (!l || l.tab !== s.tab || l.spot !== s.spot) WHIST.push(s); if (WHIST.length > 30) WHIST.shift(); }
function wBack() { wsmooth(wBackNow); }
function wBackNow() {
  if (OPEN.flare || OPEN.energy || OPEN.gp || OPEN.meal || OPEN.note) {
    OPEN.flare = OPEN.energy = OPEN.gp = false; OPEN.meal = null; OPEN.note = null;
    const l = WHIST[WHIST.length - 1];   // opened straight from another page (e.g. Home): go back there, not to the room behind the form
    if (!(l && l.tab !== (TAB.well || 'home'))) { renderPanel(); return; }
  }
  if (WSPOT) { WSPOT = null; renderStage(); renderPanel(); return; }
  let p = WHIST.pop(); while (p && p.tab === (TAB.well || 'home') && !p.spot) p = WHIST.pop();
  TAB.well = p ? p.tab : 'home'; WSPOT = p ? p.spot : null; $('#panel').scrollTop = 0; renderStage(); renderPanel(); renderDock();
}
document.addEventListener('click', e => { if (e.target.closest('[data-wback]')) { e.preventDefault(); wBack(); } });
document.addEventListener('click', e => { if (WELL() && e.target.closest('[data-fnew],[data-enew],[data-gpopen],[data-wmeals]')) { wPush(); WSLIDE = 'fwd'; } }, true);
function renderPanel() {
  if (CSIMPLE() && CHOME) { $('#panel').innerHTML = `<div class="view">${cSimpleHome()}</div>`; return; }
  const v = V[spot || room];
  $('#panel').innerHTML = `<div class="view">${CSIMPLE() ? '<button class="tbtn cback" data-chome>← Simple view home</button>' : (WELL() ? '' : '<button class="tbtn cback phone" data-layout>Simple view</button>')}${v.html()}</div>`;
  v.wire && v.wire();
  if (WELL() && W.enabled) {
    const atHome = (TAB.well || 'home') === 'home' && !OPEN.flare && !OPEN.energy && !OPEN.gp && !WSPOT;
    const view = $('#panel .view');
    if (!atHome && view && !view.querySelector('[data-wback]')) view.insertAdjacentHTML('afterbegin', '<button class="wback" data-wback><i class="ph-light ph-arrow-left" aria-hidden="true"></i>Back</button>');
    if (view && WSLIDE) { view.classList.add(WSLIDE === 'back' ? 'slide-back' : 'slide-in'); }
    WSLIDE = '';
  }
}
document.addEventListener('click', e => {
  const g = e.target.closest('[data-cgo]'), h = e.target.closest('[data-chome]');
  if (h) { CHOME = true; spot = null; renderStage(); renderPanel(); scrollTo(0, 0); return; }
  if (!g) return;
  const [id, sp] = g.dataset.cgo.split(':'), r = ROOMS.find(x => x.id === id);
  CHOME = false;
  if (id !== room) { room = id; const img = $('#roomImg'); img.src = `images/rooms/${id}.webp`; img.alt = r.alt; }
  spot = sp || null; renderStage(); renderPanel(); renderDock(); scrollTo(0, 0);
});

function renderStage() {
  if (WELL()) room = 'wellbeing';
  if (WELL() && TAB.well === 'home' && !RETREAT() && !WSIMPLE()) TAB.well = 'today';
  renderRetreat();
  document.body.classList.toggle('wsimple', WSIMPLE()); document.body.classList.toggle('wnomap', WSIMPLE() && (TAB.well || 'today') !== 'today');
  const wb = room === 'wellbeing', r = wb ? { n: '', name: 'Wellness Centre', sec: TAB.well === 'home' ? 'Home' : (WLIST.find(x => x[0] === (TAB.well || 'today')) || WLIST[0])[1] } : ROOMS.find(x => x.id === room), done = wb ? false : HANDLED[room]();
  $$('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === (WELL() ? 'wellness' : 'command')));
  { const w = WELL(), ic = $('#bIco'), nm = $('#bName');   // the top bar names whichever centre you're in
    if (ic) ic.src = MARK(w); if (nm) nm.textContent = w ? 'The Wellness Centre' : 'Command Centre';
    const fav = document.querySelector('link[rel=icon]'); if (fav) fav.href = `images/brand/${w ? 'wc-icon' : 'cc-peak'}-64.png`;
    document.title = w ? 'The Wellness Centre' : 'Command Centre'; }
  renderSnav();
  const lb = $('#layoutBtn'); if (lb) { lb.hidden = WELL() ? !W.enabled : false; lb.textContent = WELL() ? (W.simple ? 'Retreat view' : 'Simple view') : (S.csimple !== false ? 'Full view' : 'Simple view'); }
  if (lb && (CSIMPLE() || (WELL() && WSIMPLE()))) { lb.innerHTML = '<span>Full view</span><i class="tsw" aria-hidden="true"></i>'; lb.setAttribute('role', 'switch'); lb.setAttribute('aria-checked', 'false'); lb.classList.add('fvsw'); }
  else if (lb) { lb.removeAttribute('role'); lb.removeAttribute('aria-checked'); lb.classList.remove('fvsw'); }
  document.body.classList.toggle('cnomap', CSIMPLE() && CHOME);
  document.body.classList.toggle('shomeon', (CSIMPLE() && CHOME) || (WELL() && WSIMPLE() && TAB.well === 'home'));
  $('#roomTag').textContent = wb ? `Wellness Centre · ${r.sec}` : `${r.n} · ${r.name}`;
  $('#roomState').hidden = wb && W.enabled && (TAB.well || 'today') !== 'today' && !W.flare;
  $('#roomState').textContent = wb ? (W.flare ? 'Flare mode' : W.enabled ? 'Front and back' : 'Optional') : easy() ? (W.flare ? 'Go easy' : 'Open') : done ? 'Handled' : 'Not yet';
  $('#roomState').classList.toggle('on', !easy() && done && !wb);
  $('#plate').classList.toggle('dim', !done && !easy() && !wb);
  $('#plate').classList.toggle('wb', wb);
  $('#roomImg').hidden = wb;
  $('#crumb').textContent = wb ? `Wellness Centre · ${r.sec}` : `${r.n} · ${r.name} · ${r.sec}`;
  document.title = `Command Centre — ${r.name}`;
  const wt = TAB.well && TAB.well !== 'home' ? TAB.well : 'today', wimg = (WLIST.find(x => x[0] === wt) || WLIST[0])[2];
  const wsp = W.enabled ? (WSPOTS[wt] || []) : [];
  $('#spots').innerHTML = wb ? (W.enabled && wt === 'today' ? bodyMap() : `<img class="wbphoto" src="images/site/wellbeing-${W.enabled ? wimg : 'lounge'}-900.webp" alt="A calm, sunlit wellness lounge with soft chairs and plants">` +
    wsp.map(h => `<button class="hs ${WSPOT === h.id ? 'active' : ''}" style="left:${h.x}%;top:${h.y}%" data-wspot="${h.id}" aria-label="${h.label}"><span>${h.label}</span></button>`).join('')) : SPOTS[room].map(s => `<button class="hs ${spot === s.id ? 'active' : ''}" style="left:${s.x}%;top:${s.y}%" data-spot="${s.id}" aria-label="${s.label}"><span>${s.label}</span></button>`).join('');
  const s = wb ? (WSPOTS[wt] || []).find(x => x.id === WSPOT) : SPOTS[room].find(x => x.id === spot), sc = $('#scene');
  const z = s && !wb && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.55 : 1;   // no camera zoom in the Wellness Centre
  if (s) sc.style.transformOrigin = `${s.x}% ${s.y}%`;
  sc.style.transform = `scale(${z})`; sc.style.setProperty('--z', z);
  $('#plate').classList.toggle('zoomed', !!s);
  $('#scoreTop').textContent = WELL() || easy() ? '—' : `${ROOMS.filter(x => HANDLED[x.id]()).length}/6`;
}

function renderDock() {
  if (WELL()) {
    const t = TAB.well || 'today';
    const card = ([id, name, img], i) => `<button class="room" data-wtab="${id}" aria-current="${id === t}" aria-label="${name}: ${WDESC[id]}"><img src="images/site/wellbeing-${img}-thumb.webp" width="52" height="52" alt=""><span class="meta"><span class="k num">${pad(i + 1)}</span><br><span class="nm">${name}</span><br><span class="s">${WDESC[id]}</span></span></button>`;
    const shown = x => x[0] === 'privacy' || !W.cust.hidden.includes(x[0]);
    const main = [['home', 'Home', 'lobby'], ...WLIST.slice(0, 6)].filter(shown), extra = WLIST.slice(6).filter(shown);
    const more = OPEN.wmore || extra.some(x => x[0] === t);   // "More" opens by itself when you're in one of those rooms
    $('#dock').innerHTML = '<span class="lbl lab">Wellness</span>' + (W.enabled
      ? main.map(card).join('') + (extra.length ? `<button class="room more" data-wmore aria-expanded="${more}"><span class="meta"><span class="nm">${more ? 'Less' : 'More'}</span><br><span class="s">${more ? 'Hide records & settings' : 'Records & settings'}</span></span></button>` + (more ? extra.map((x, i) => card(x, main.length + i)).join('') : '') : '')
      : WLIST.slice(0, 1).map(card).join(''));
    return;
  }
  $('#dock').innerHTML = '<span class="lbl lab">Rooms</span>' + ROOMS.map(r => {
    const done = HANDLED[r.id]() || easy() || r.id === 'wellbeing';
    return `<button class="room ${done ? '' : 'locked'}" data-room="${r.id}" aria-current="${r.id === room}" aria-label="${r.n} ${r.name}, ${done ? 'handled' : 'not yet'}">
      <img src="images/rooms/${r.id}-thumb.${r.id === 'wellbeing' ? 'svg' : 'webp'}" width="52" height="52" alt=""><span class="meta"><span class="k num">${r.n}</span><br><span class="nm">${r.name}</span><br><span class="s num">${LIVE[r.id]()}</span></span></button>`;
  }).join('');
}

function go(s) {
  if (s) CHOME = false;
  spot = s; renderStage(); renderPanel();
  if (window.innerWidth <= 900 && s) $('#panel').scrollIntoView({ behavior: 'smooth' });
}
/* One smooth move: everything changes together, the page cross-fades and the switch slides (css/look.css).
   Falls back to a plain change where the browser can't, or when reduced motion is on. */
function smooth(change, before) {
  const back = document.activeElement?.closest?.('.nseg button'), at = back && (back.dataset.mode ? `[data-mode="${back.dataset.mode}"]` : `[data-view="${back.dataset.view}"]`);
  const all = () => { change(); window.CC_SYNC?.(); if (at) (document.querySelector('#snav ' + at) || document.querySelector('#nright ' + at))?.focus({ preventScroll: true }); };
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion:reduce)').matches) return all();
  const run = () => { const t = document.startViewTransition(all); t.ready.catch(() => {}); t.finished.catch(() => {}); };
  before ? before.then(run, run) : run();
}
/* Wellness rooms change with the same soft fade (off in flare mode and with reduce motion) */
function wsmooth(change) { window.CCLook?.soft() ? smooth(change) : change(); }
let MODEBUSY = false;
function setMode(m) {
  if (ACC !== 'combined' && m !== ACC) { toast(`Your plan includes the ${ACC === 'wellness' ? 'Wellness Centre' : 'Command Centre'}. Choose Combined for both.`); return; }
  if (MODEBUSY || m === (WELL() ? 'wellness' : 'command')) return; MODEBUSY = true;
  smooth(() => { MODEBUSY = false;
  S.mode = m; save(); spot = null; if (m === 'wellness') TAB.well = W.cust.start || 'home';
  applyTheme();
  document.body.classList.toggle('wellmode', m === 'wellness'); applyLook();
  if (m === 'command') { if (room === 'wellbeing') room = 'gym'; const r = ROOMS.find(x => x.id === room), img = $('#roomImg'); img.src = `images/rooms/${room}.webp`; img.alt = r.alt; }
  renderStage(); renderPanel(); renderDock(); history.replaceState(null, '', '#' + (m === 'wellness' ? 'wellness' : room)); $('#panel').scrollTop = 0; scrollTo(0, 0);
  }, window.CCLook?.preload(m === 'wellness'));
}
function pick(id) {
  if (WELL()) return;
  CHOME = false;
  if (id === room) return go(null);
  const p = $('#plate'), r = ROOMS.find(x => x.id === id);
  p.classList.add('swap'); spot = null;
  setTimeout(() => {
    room = id; const img = $('#roomImg');
    img.onload = () => p.classList.remove('swap');
    if (id === 'wellbeing') setTimeout(() => p.classList.remove('swap'), 40); else { img.src = `images/rooms/${id}.webp`; img.alt = r.alt; }
    renderStage(); renderPanel(); renderDock();
    history.replaceState(null, '', '#' + id);
  }, 260);
}
function commit(m) { save(); renderStage(); renderDock(); if (m) toast(m); }

/* ================= Events ================= */
const DEL = { session: 'sessions', run: 'runs', set: 'sets', meal: 'meals', tx: 'tx', trade: 'trades', habit: 'habits', saved: 'savedMeals', pantry: 'pantry', recipe: 'recipes', workout: 'workouts', measure: 'measures' };
document.addEventListener('click', e => {
  const t = e.target;
  const h = t.closest('[data-spot]'); if (h) return go(h.dataset.spot === spot ? null : h.dataset.spot);
  const r = t.closest('[data-room]'); if (r) return pick(r.dataset.room);
  const hb = t.closest('[data-habit]');
  if (hb) { const x = S.habits.find(y => y.id === hb.dataset.habit), d = hb.dataset.day, i = x.done.indexOf(d);
    i > -1 ? x.done.splice(i, 1) : x.done.push(d); commit(); renderPanel(); return; }
  const q = (a) => t.closest(`[${a}]`);
  let x;
  if (x = q('data-tab')) { const [id, v] = x.dataset.tab.split(':'); TAB[id] = v; renderPanel(); return; }
  if (x = q('data-quick')) { const m = S.savedMeals.find(y => y.id === x.dataset.quick); S.meals.push({ id: uid(), day: K, at: Date.now(), name: m.name, kcal: m.kcal, prot: m.prot, carb: m.carb, fat: m.fat }); commit(`Logged ${m.name}`); return; }
  if (x = q('data-tolist')) { const p = S.pantry.find(y => y.id === x.dataset.tolist); S.grocery.push({ id: uid(), name: p.name, done: false }); commit('On the list'); return; }
  if (x = q('data-addlist')) { S.grocery.push({ id: uid(), name: x.dataset.addlist, done: false }); commit('On the list'); return; }
  if (x = q('data-grocery')) { const g = S.grocery.find(y => y.id === x.dataset.grocery); g.done = !g.done; commit(); renderPanel(); return; }
  if (x = q('data-water')) { S.water[K] = Math.min(5, Math.round(((S.water[K] || 0) + +x.dataset.water) * 4) / 4); commit(`Water ${S.water[K]} L`); renderPanel(); return; }
  if (x = q('data-recipe')) { OPEN.recipe = x.dataset.recipe; OPEN.serves = null; renderPanel(); return; }
  if (x = q('data-ex')) { OPEN.ex = x.dataset.ex; renderPanel(); return; }
  if (x = q('data-delex')) { S.customEx = S.customEx.filter(e => e !== x.dataset.delex); commit('Removed'); renderPanel(); return; }
  if (x = q('data-aset')) { const i = +x.dataset.aset, reps = +$('#r' + i).value, kg = +$('#k' + i).value || 0; if (!reps) return toast('Add reps'); DRAFT.ex[i].sets.push({ reps, kg }); renderPanel(); $('#r' + i)?.focus(); return; }
  if (x = q('data-dset')) { const [i, j] = x.dataset.dset.split('.').map(Number); DRAFT.ex[i].sets.splice(j, 1); if (!DRAFT.ex[i].sets.length) DRAFT.ex.splice(i, 1); renderPanel(); return; }
  if (x = q('data-rest')) { clearInterval(TIMER.id); TIMER.left = +x.dataset.rest; const tick = () => { const el = $('#timer'); if (el) el.textContent = mmss(TIMER.left); if (TIMER.left <= 0) { clearInterval(TIMER.id); if (el) toast('Rest over. Next set.'); } TIMER.left--; }; tick(); TIMER.id = setInterval(tick, 1000); return; }
  const d = t.closest('[data-del]');
  if (d && WDEL[d.dataset.del]) { WDEL[d.dataset.del](d.dataset.id); commit('Removed'); renderPanel(); return; }
  if (d) { const arr = DEL[d.dataset.del]; S[arr] = S[arr].filter(x => x.id !== d.dataset.id); commit('Removed'); renderPanel(); }
});
$('#back').onclick = () => { if (WELL()) { WSPOT = null; renderStage(); } else go(null); };
document.addEventListener('change', e => {
  const ds = e.target.dataset;
  if (ds.target) { const v = +e.target.value; if (v > 0) { TARGET[ds.target] = v; commit('Target saved'); } return; }
  if (ds.wweek) { W.week[ds.wweek] = e.target.value; commit('Week updated'); renderPanel(); return; }
  if (ds.plan) { S.plan[ds.plan] = e.target.value || undefined; commit('Plan saved'); return; }
  if (ds.sched) { S.schedule[ds.sched] = e.target.value; commit('Schedule saved'); renderPanel(); return; }
  const b = ds.bench; if (!b) return;
  const v = e.target.value.trim(), x = S.bench[b];
  if (x.time) { if (v && !/^\d{1,3}:\d{2}$/.test(v)) return toast('Use mm:ss, e.g. 14:36'); x.cur = v || null; }
  else x.cur = v === '' ? null : +v;
  commit('Benchmark saved'); renderPanel();
});
document.addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (e.key === 'Escape' && WELL() && WSPOT) { WSPOT = null; renderStage(); }
  if (e.key === 'Escape' && spot) go(null);
  if (WELL()) { if (/^[1-9]$/.test(e.key) && W.enabled && WLIST[+e.key - 1]) { TAB.well = WLIST[+e.key - 1][0]; renderStage(); renderPanel(); renderDock(); } return; }
  if (/^[1-6]$/.test(e.key)) pick(ROOMS[+e.key - 1].id);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    const i = ROOMS.findIndex(r => r.id === room), n = (i + (e.key === 'ArrowRight' ? 1 : ROOMS.length - 1)) % ROOMS.length; pick(ROOMS[n].id);
  }
});
addEventListener('resize', () => $$('.pill input').forEach(el => el.dispatchEvent(new Event('input'))));

/* Theme + backup */
$('#localInfo')?.addEventListener('click', () => ask({ title: 'Saved on this device only', ok: 'Got it', cancel: 'Close', body: 'Your records are kept in this browser, under this account. They don’t sync to your other devices, and clearing your browser data deletes them. This isn’t a replacement for private account storage on a server. Export a backup regularly to keep a copy.' }));
const curTheme = () => WELL() ? (S.wtheme || 'light') : S.theme;
/* Brand marks: the mountain peak from the Command Centre logo and the bronze lotus, with a lighter or darker
   version so they stay clear on both the dark and the light top bar. */
const MARK = (wel, theme = curTheme()) => `images/brand/${wel ? (theme === 'light' ? 'wc-mark.webp' : 'wc-mark-ondark.webp') : (theme === 'light' ? 'cc-peak-onlight.svg' : 'cc-peak.svg')}`;
const brandMarks = () => { const ic = $('#bIco'); if (ic) ic.src = MARK(WELL()); $$('img[data-mark]').forEach(i => i.src = MARK(i.dataset.mark === 'wc')); };
const applyTheme = () => { document.documentElement.dataset.theme = curTheme(); $('#theme').setAttribute('aria-checked', curTheme() === 'dark'); brandMarks(); };
$('#theme').onclick = () => { const n = curTheme() === 'dark' ? 'light' : 'dark'; if (WELL()) S.wtheme = n; else S.theme = n; save(); applyTheme(); };
$('#exportBtn').onclick = () => {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' })), download: `command-centre-${K}.json` });
  document.body.append(a); a.click(); a.remove(); toast('Backup downloaded');
};
$('#importBtn').onclick = () => $('#importFile').click();
/* Restore: read → validate the whole file → ask → swap state in one step → save → re-render → confirm what was saved.
   Malformed or cancelled imports never touch the current records. */
function ask({ title, body, ok, cancel = 'Cancel' }) {
  return new Promise(res => {
    const d = document.createElement('dialog'); d.className = 'ask';
    d.innerHTML = `<h2>${esc(title)}</h2><p>${body}</p><div class="ask-b"><button type="button" class="btn ghost" data-a="no">${esc(cancel)}</button><button type="button" class="btn" data-a="yes">${esc(ok)}</button></div>`;
    document.body.append(d);
    const done = v => { d.close(); d.remove(); res(v); };
    d.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) done(b.dataset.a === 'yes'); });
    d.addEventListener('cancel', e => { e.preventDefault(); done(false); });
    d.showModal(); d.querySelector('[data-a="no"]').focus();
  });
}
function swapState(next) {
  const prev = S;
  S = next; TARGET = S.targets; W = S.well;
  if (ACC !== 'combined') { S.mode = ACC; S.chosen = true; }
  if (!save()) { S = prev; TARGET = S.targets; W = S.well; return false; }
  let stored; try { stored = localStorage.getItem(KEY); } catch {}
  if (stored !== JSON.stringify(S)) { S = prev; TARGET = S.targets; W = S.well; save(); return false; }
  spot = null; WSPOT = null;
  if (WELL()) { room = 'wellbeing'; TAB.well = W.cust.start || 'home'; } else if (room === 'wellbeing' || !ROOMS.some(r => r.id === room)) room = 'gym';
  document.body.classList.toggle('wellmode', WELL()); document.body.classList.toggle('flare', !!W.flare); applyLook();
  applyComfort(); applyTheme(); applyLook();
  if (!WELL()) { const r = ROOMS.find(x => x.id === room), img = $('#roomImg'); img.src = `images/rooms/${room}.webp`; img.alt = r.alt; }
  renderStage(); renderPanel(); renderDock();
  return true;
}
async function restoreFrom(data, { title = 'Restore this backup?', what = 'this backup' } = {}) {
  let next;
  try { next = normalise(data); } catch (err) { toast(`${err.message} Nothing was changed.`); return false; }
  const n = next.tx.length + next.meals.length + next.workouts.length;
  const ok = await ask({ title, ok: 'Replace my records', body: `Restoring replaces everything currently saved for this account on this browser with ${esc(what)} (${n} money, meal and workout entries, plus targets and Wellness settings). This can’t be undone, so export a backup first if you might need today’s records.` });
  if (!ok) { toast('Restore cancelled. Nothing was changed.'); return false; }
  if (!swapState(next)) { toast('Couldn’t save the backup on this device. Your records are unchanged.'); return false; }
  toast('Backup restored');
  return true;
}
$('#importFile').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  let data;
  try { data = JSON.parse(await f.text()); } catch { toast('That file isn’t a readable backup. Nothing was changed.'); return; }
  await restoreFrom(data);
};

/* Records saved on this browser before accounts existed belong to no one: never attach them automatically.
   Offer a download, or an explicit move into this account (which then removes the unattached copy). */
function legacyOffer() {
  if (!UID) return;
  let raw; try { raw = localStorage.getItem(LEGACY_KEY); } catch {}
  if (!raw || localStorage.getItem(KEY + '.legacySeen')) return;
  const bar = document.createElement('div'); bar.className = 'legacy'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Older records on this browser');
  bar.innerHTML = `<p><b>Older records found on this browser.</b> They were saved before sign-in and aren’t linked to any account, so they’re not shown here.</p>
    <div><button type="button" class="btn ghost" data-l="dl">Download a copy</button><button type="button" class="btn ghost" data-l="move">Move into this account</button><button type="button" class="btn ghost" data-l="hide">Not mine, hide</button></div>`;
  document.body.append(bar);
  bar.addEventListener('click', async e => {
    const b = e.target.closest('[data-l]'); if (!b) return;
    if (b.dataset.l === 'dl') { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([raw], { type: 'application/json' })), download: 'command-centre-older-records.json' }); document.body.append(a); a.click(); a.remove(); return; }
    if (b.dataset.l === 'hide') { try { localStorage.setItem(KEY + '.legacySeen', '1'); } catch {} bar.remove(); return; }
    let data; try { data = JSON.parse(raw); } catch { toast('Those older records can’t be read. Download a copy to keep them.'); return; }
    if (await restoreFrom(data, { title: 'Move the older records into this account?', what: 'the older records from this browser' })) {
      try { localStorage.removeItem(LEGACY_KEY); localStorage.setItem(KEY + '.legacySeen', '1'); } catch {}
      bar.remove(); toast('Older records moved into this account');
    }
  });
}

/* First visit: choose an experience */
function chooser() {
  if (S.chosen) return;
  const d = document.createElement('div'); d.className = 'chooser'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Choose your experience');
  d.innerHTML = `<div class="ch-in"><h2>Where would you like to start?</h2><p class="sub">You can switch any time from the top bar.</p>
    <div class="ch-grid"><button data-choose="command"><img data-mark="cc" src="${MARK(false)}" alt=""><b>Command Centre</b><span>Everything in its place. Training, food, money, habits and a journal.</span></button>
    <button data-choose="wellness"><img data-mark="wc" src="${MARK(true)}" alt=""><b>The Wellness Centre</b><span>Life at your own pace. For people living with fibromyalgia, and harder days.</span></button></div></div>`;
  document.body.append(d);
  d.addEventListener('click', e => { const b = e.target.closest('[data-choose]'); if (!b) return; S.chosen = true; save(); d.remove(); if (b.dataset.choose !== (WELL() ? 'wellness' : 'command')) setMode(b.dataset.choose); });
}

/* Boot */
applyTheme();
const hash = location.hash.slice(1); if (hash === 'wellness' || hash === 'wellbeing') S.mode = 'wellness'; else if (ROOMS.some(r => r.id === hash)) { room = hash; S.mode = 'command'; CHOME = false; }
/* plan access, set by js/access.js: 'command', 'wellness' or 'combined' */
if (ACC !== 'combined') { S.mode = ACC; S.chosen = true; document.querySelectorAll('.modeseg').forEach(e => e.hidden = true); if (ACC === 'command' && room === 'wellbeing') room = 'gym'; }
if (WELL()) { room = 'wellbeing'; document.body.classList.add('wellmode'); TAB.well = W.cust.start || 'home'; }
applyTheme();
document.body.classList.toggle('flare', W.flare); applyComfort(); applyLook();
const r0 = ROOMS.find(x => x.id === room); if (!WELL()) { $('#roomImg').src = `images/rooms/${room}.webp`; $('#roomImg').alt = r0.alt; }
renderStage(); renderPanel(); renderDock();
if (!location.hash && ACC === 'combined') chooser(); else { S.chosen = true; save(); }
legacyOffer();
if (WELL() && W.enabled && !W.introSeen && !document.querySelector('.legacy')) setTimeout(wIntro, 400);
{ const fit = () => { const c = document.querySelector('.corner'); if (c && innerWidth > 900) document.documentElement.style.setProperty('--cornerw', Math.ceil(c.getBoundingClientRect().width + 48) + 'px'); };
  fit(); addEventListener('resize', fit); document.fonts && document.fonts.ready.then(fit); }
if (/[?&]cctest=1\b/.test(location.search)) window.CC_TEST = { state: () => S, target: () => TARGET, well: () => W, key: KEY, restore: d => restoreFrom(d), normalise };
})();
