/* The app's icon rail and entry panel. It only presses the app's own buttons (data-chome, data-cgo, data-wtab…),
   so js/app.js still decides what happens and nothing about saving changes. */
(() => {
  const look = window.CCLook, H = document.documentElement, B = document.body, $ = s => document.querySelector(s);
  const P = { home: 'M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z', kitchen: 'M7 3v7a2.500 2.500 0 0 0 5 0V3M9.500 12.500V21M17 21V3c-2.500 1.500-3.500 4-3.500 7.500H17', gym: 'M3 12h18M6 7v10M18 7v10M3.500 9.500v5M20.500 9.500v5', bedroom: 'M19.500 14.500A8 8 0 1 1 10 4.500a6.500 6.500 0 0 0 9.500 10z', office: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16M15 9a3.500 3.500 0 1 0 0 6M7.500 11h5M7.500 13.300h5', journal: 'M5 19l1-4L16.500 4.500l3 3L9 18zM14 7l3 3', hallway: 'M4.500 12.500l5 5L19.500 7', plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18',
    today: 'M12 7a2.500 2.500 0 1 0 0-5a2.500 2.500 0 1 0 0 5M5 10h14M12 10v5l-3.500 6M12 15l3.500 6', energy: 'M13 3L6 13.500h5L10 21l8-11h-5.500z', movement: 'M12 6.500a2 2 0 1 0 0-4a2 2 0 1 0 0 4M3.500 11c3 1 5.500 1 8.500 0s5.500-1 8.500 0M12 11v4M12 15l-6 5M12 15l6 5', nourish: 'M5 9h14a7 7 0 0 1-14 0zM9 19h6M12 16v3M9 6V4M12 6V3M15 6V4', meds: 'M9 4h6v5h5v6h-5v5H9v-5H4V9h5z', garden: 'M5 19C5 9 11 5 20 4c0 10-4 15-12 14M5 20c2-5 5-8 9-10' };
  const ic = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path pathLength="1" d="${P[k] || P.garden}"/></svg>`;
  const rail = document.createElement('nav'); rail.className = 'rail'; rail.setAttribute('aria-label', 'Rooms');
  const sheet = document.createElement('aside'); sheet.className = 'lsheet'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'lsT'); sheet.inert = true;
  const veil = document.createElement('div'); veil.className = 'lveil';
  let sig = '', lastNav = '', back = null;
  const btn = (attr, icon, name, on, i, cls = '', full = name) => `<button type="button" class="${cls}${on ? ' on' : ''}" style="--i:${i}" ${attr} aria-label="${full}"${on ? ' aria-current="page"' : ''}>${ic(icon)}<span class="tip" aria-hidden="true">${name}</span></button>`;

  function draw() {
    if (!window.CC_NAV) return;
    const p = window.CC_NAV(), wel = p.wel, home = p.showHome ? [[p.home, 'home', 'Home', p.atHome]] : [], list = p.rooms.map(r => [r[0], r[1], r[2].replace(/^(Recovery|Movement|Wellness|Consultation|Garden) (Suite|Studio|Kitchen|Room|Retreat)$/, (m, x, y) => ({ Recovery: 'Recovery', Movement: 'Move', Wellness: 'Kitchen', Consultation: 'Consult', Garden: 'Garden' })[x]), r[3], r[2]]);
    const all = [...home, ...list], s = JSON.stringify([wel, all]);
    if (s !== sig) {
      const same = rail.dataset.set === all.map(a => a[2]).join();
      if (same) { [...rail.querySelectorAll('button:not(.plus)')].forEach((b, k) => { b.classList.toggle('on', !!all[k][3]); all[k][3] ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); }); }
      else { rail.innerHTML = `<a class="me" href="index.html" aria-label="Back to the start page"><img src="images/brand/cc-peak-onlight.svg" alt=""></a>` + all.map((a, k) => btn(a[0], a[1], a[2], a[3], k, '', a[4])).join('') + btn('data-lopen', 'plus', 'Log', false, 9, 'plus', wel ? 'Log how you are' : 'Log something'); rail.dataset.set = all.map(a => a[2]).join(); }
      sig = s; look.glide(rail, !same);
    } else if (rail.offsetWidth && rail.querySelector('.disc')?.style.opacity !== '1') look.glide(rail, true);
    // a new room or home arrives with movement; changes inside a room don't
    const now = p.at + wel;
    if (now !== lastNav) { const first = !lastNav; lastNav = now; for (const v of [$('#panel .view'), wel && $('#whome')]) if (v && !look.still.matches) { v.classList.remove('arrive'); [...v.querySelectorAll('.h2card,.h2strip.rooms button,.block')].forEach((e, k) => e.style.setProperty('--n', k)); if (look.soft()) [...v.querySelectorAll('.h2card,.h2sec,.mood,.h2flare,.h2strip,.welcome,.qt button,.wrooms li,.block')].forEach((e, k) => e.style.setProperty('--n', Math.min(k, 14))); if (!look.quiet() || look.soft()) { const h = v.querySelector('h1'); if (h && !h.querySelector('.w')) { look.words(h); h.querySelectorAll('.w').forEach(w => w.classList.add('go1')); } } void v.offsetWidth; v.classList.add('arrive'); } if (!first) { const k = all.findIndex(a => a[3]); window.CCScene?.cam((3 - k) * 3); } }
  }
  function open() {
    const p = window.CC_NAV(), wel = p.wel; back = document.activeElement;
    const items = wel ? p.logs : p.acts.map(([r, sp, ph, title, desc]) => `<button type="button" data-cgo="${r}:${sp}"><i class="ph-light ph-${ph}" aria-hidden="true"></i><span><b>${title}</b><small>${desc}</small></span></button>`);
    sheet.innerHTML = `<div class="lst"><h2 id="lsT">${wel ? 'Your logs' : 'Log something'}</h2><button type="button" class="lx" data-lclose aria-label="Close">${ic('x')}</button></div><div class="lsb">${items.join('').replace(/role="menuitem"/g, 'type="button"')}</div>`;
    [...sheet.querySelectorAll('.lsb button')].forEach((b, k) => b.style.setProperty('--n', k));
    sheet.inert = false; H.classList.add('lopen'); sheet.querySelector('.lsb button')?.focus();
  }
  function close(refocus) { if (!H.classList.contains('lopen')) return; H.classList.remove('lopen'); sheet.inert = true; if (refocus && back?.isConnected) back.focus(); }
  document.addEventListener('click', e => { if (e.target.closest('[data-lopen]')) return open(); if (e.target === veil || e.target.closest('[data-lclose]')) return close(true); if (e.target.closest('.lsb button')) setTimeout(close, 0); });
  document.addEventListener('keydown', e => { if (!H.classList.contains('lopen')) return; if (e.key === 'Escape') { e.stopPropagation(); close(true); } if (e.key === 'Tab') { const f = [...sheet.querySelectorAll('button')], a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } }, true);

  window.CC_SYNC = () => { look.refresh(); draw(); };   // js/app.js calls this so the picture and rail change in the same moment as the page
  /* wait until the app has drawn itself, then follow it */
  B.append(rail, veil, sheet);
  let queued = 0; const later = () => { if (!queued) { queued = 1; requestAnimationFrame(() => { queued = 0; look.refresh(); draw(); }); } };
  new MutationObserver(later).observe($('#snav'), { childList: true });
  new MutationObserver(later).observe($('#panel'), { childList: true });
  new MutationObserver(later).observe(B, { attributes: true, attributeFilter: ['class'] });
  new MutationObserver(later).observe(H, { attributes: true, attributeFilter: ['data-wbg'] });
  addEventListener('resize', () => look.glide(rail, true));
  /* sparks when something is saved, from where you tapped */
  let at = null; addEventListener('pointerdown', e => at = [e.clientX, e.clientY, Date.now()], { passive: true });
  const toast = $('#toast'); let shown = false; new MutationObserver(() => { const s = toast.classList.contains('show'); if (s && !shown && at && Date.now() - at[2] < 900 && /added|logged|saved|done|handled|record/i.test(toast.textContent) && !/remov|delet|couldn/i.test(toast.textContent)) look.burst(at[0], at[1], 26, 6); shown = s; }).observe(toast, { attributes: true, attributeFilter: ['class'] });
})();
