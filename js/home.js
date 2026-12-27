/* Homepage movement: the rail follows the page, the plan lights up, the day slider moves the light, prices roll.
   Nothing here is saved. */
(() => {
  const { glide, burst, quiet, still } = window.CCLook, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  { const d = new Date(), h = d.getHours(); $('#pvHi').textContent = h < 12 ? 'Good morning.' : h < 18 ? 'Good afternoon.' : 'Good evening.'; $('#pvDate').textContent = d.toLocaleDateString('en-IE', { weekday: 'long', day: 'numeric', month: 'long' }); }

  /* rail: the light disc sits on the section you are reading */
  const rail = $('#rail'), links = $$('#rail [data-sec]'), secs = links.map(a => document.getElementById(a.dataset.sec)); let cur = -1;
  const steps = $$('[data-step]'), lit = $('#lit');
  let i = 0; lit.innerHTML = lit.textContent.split(' ').map(w => `<span class="l" style="--i:${i++}">${w}</span>`).join(' '); const L = [...lit.children];
  const TINT = { glass: ['rgba(255,142,96,.2)', 'rgba(255,240,205,.07)', 'rgba(255,120,30,.2)', 'rgba(3,8,30,.66)'], calm: ['rgba(255,170,120,.18)', 'transparent', 'rgba(230,140,60,.18)', 'rgba(64,72,104,.34)'] };
  let day = 0, drag = 0;
  function setDay(n) { if (n === day && setDay.done) return; setDay.done = 1; day = n; const s = $('#dayS'), t = steps[n].querySelector('.t').textContent.split(' · '); s.value = n; s.setAttribute('aria-valuetext', t.join(', ')); s.style.setProperty('--p', `calc(46px + (100% - 46px) * ${n / 3} - 23px)`); $('#ckR').textContent = t[1]; roll($('#ckT'), t[0]); steps.forEach((x, k) => x.classList.toggle('now', k === n)); }
  function roll(el, to) { const m = x => +x.slice(0, 2) * 60 + +x.slice(3), a = m(el.textContent), b = m(to), f = v => String(v / 60 | 0).padStart(2, '0') + ':' + String(v % 60 | 0).padStart(2, '0'); if (still.matches || a === b) { el.textContent = to; return; } const t0 = performance.now(), id = roll.id = {}; (function go() { if (roll.id !== id) return; const t = Math.min(1, (performance.now() - t0) / 700); el.textContent = f(Math.round(a + (b - a) * (1 - Math.pow(1 - t, 3)))); if (t < 1) requestAnimationFrame(go); })(); }
  const tod = document.createElement('div'); tod.id = 'tod'; tod.setAttribute('aria-hidden', 'true'); document.body.prepend(tod);
  let due = 0, lastY = scrollY; const onScroll = () => { if (!due) { due = 1; requestAnimationFrame(read); } };
  function read() { due = 0; const vh = innerHeight; document.documentElement.classList.toggle('past', scrollY > 80); if (Math.abs(scrollY - lastY) > 6) { document.documentElement.classList.toggle('down', scrollY > lastY && scrollY > 200); lastY = scrollY; }
    let n = 0; secs.forEach((s, k) => { if (s && s.getBoundingClientRect().top < vh * .45) n = k; }); if (scrollY + vh > document.documentElement.scrollHeight - 80) n = secs.length - 1;
    if (n !== cur) { const first = cur < 0; cur = n; links.forEach((a, k) => { a.classList.toggle('on', k === n); k === n ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }); glide(rail, first); window.CCScene?.cam((2.5 - n) * 3); }
    const r = lit.getBoundingClientRect(), p = Math.max(0, Math.min(1, (vh * .92 - r.top) / (vh * .55))); L.forEach((w, k) => w.style.setProperty('--o', still.matches ? 1 : Math.max(.28, Math.min(1, p * (L.length + 3) - k)).toFixed(2)));
    if (Date.now() > drag) { let b = 0; steps.forEach((s, k) => { if (s.getBoundingClientRect().top < vh * .55) b = k; }); setDay(b); }
    const d = $('#day').getBoundingClientRect(), T = TINT[window.CCLook.current()]; tod.style.setProperty('--tc', T && d.top < vh * .5 && d.bottom > vh * .4 ? T[day] : 'transparent'); }
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', () => { glide(rail, true); onScroll(); }); setTimeout(read, 60); document.fonts?.ready.then(() => { glide(rail, true); });
  $('#dayS').addEventListener('input', e => { drag = Date.now() + 1100; setDay(+e.target.value); steps[day].scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'center' }); onScroll(); });

  /* the house: point at a room in the list and its lights stay on while the rest dim */
  const plan = $('#plan'), pins = $$('#pins .pin'), rows = $$('#roomList .rc');
  const light = k => { plan.classList.toggle('lit', k >= 0); pins.forEach((p, n) => p.classList.toggle('on', n === k)); rows.forEach((p, n) => p.classList.toggle('on', n === k)); if (k >= 0) { plan.style.setProperty('--lx', pins[k].style.left); plan.style.setProperty('--ly', pins[k].style.top); } };
  [pins, rows].forEach(a => a.forEach((e, k) => { e.addEventListener('pointerenter', ev => ev.pointerType !== 'touch' && light(k)); e.addEventListener('pointerleave', () => light(-1)); e.addEventListener('focusin', () => light(k)); e.addEventListener('focusout', () => light(-1)); }));

  /* billing: the disc glides and the prices roll. The page's own script has already set the real price. */
  const bill = $('.bill'), mark = now => { bill.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.getAttribute('aria-pressed') === 'true')); glide(bill, now); };
  mark(true); document.fonts?.ready.then(() => mark(true)); addEventListener('resize', () => mark(true));
  const prices = $$('.price[data-plan] span'); let old = prices.map(p => p.textContent);
  bill.addEventListener('click', e => { if (!e.target.closest('button')) return; mark();
    prices.forEach((p, k) => { const to = p.textContent, a = parseFloat(old[k].slice(1)), b = parseFloat(to.slice(1)); old[k] = to; if (still.matches || a === b || !(b > 0)) return; const t0 = performance.now(), id = p.rid = {}; (function go() { if (p.rid !== id) return; const t = Math.min(1, (performance.now() - t0) / 600); p.textContent = t < 1 ? '€' + (a + (b - a) * (1 - Math.pow(1 - t, 3))).toFixed(2) : to; if (t < 1) requestAnimationFrame(go); })(); }); });

  /* adding something in a trial throws a few sparks */
  document.addEventListener('submit', e => { const f = e.target.closest('#trForm,#dForm'); if (!f) return; const n = document.querySelectorAll('.tr-list li,#dList li').length, r = f.querySelector('[type=submit]').getBoundingClientRect(); setTimeout(() => { if (document.querySelectorAll('.tr-list li,#dList li').length > n) burst(r.left + r.width / 2, r.top); }, 30); }, true);
})();
