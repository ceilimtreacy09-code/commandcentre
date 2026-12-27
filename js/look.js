/* The look, shared by every page: five looks, the painted backdrop, glass cards and motion.
   It only changes how things look and move. Sign-in, prices, rooms and records are untouched.
   Loaded in <head> so the right look is set before anything shows. The drawing itself is in js/scene.js.
   Wellness pages start in the Calm look and stay still: no drifting, no tilt, no sparks. */
(() => {
  const H = document.documentElement, LOOKS = ['glass', 'calm', 'editorial', 'night', 'kinetic'], NAME = { glass: 'Glass', calm: 'Calm', editorial: 'Editorial', night: 'Night', kinetic: 'Kinetic' };
  const LIGHT = ['calm', 'editorial'], still = matchMedia('(prefers-reduced-motion:reduce)');
  const page = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '');
  const app = page === 'app';
  const well = () => page === 'wellness' || (app && document.body?.classList.contains('wellmode'));
  const quiet = () => well() || H.classList.contains('calm') || !!H.dataset.wbg;
  /* Wellness has its own, softer motion. Off with "reduce motion" in Settings, in flare mode, and when the device asks for less motion. */
  const soft = () => well() && !still.matches && !H.classList.contains('calm') && !document.body?.classList.contains('flare');
  const mark = () => { H.classList.toggle('quiet', quiet()); H.classList.toggle('soft', soft()); };
  const key = () => well() ? 'cc.site.wlook' : 'cc.site.look';
  const saved = () => { try { const v = localStorage.getItem(key()); return LOOKS.includes(v) ? v : ''; } catch { return ''; } };
  const wanted = () => saved() || (app && H.dataset.theme ? (H.dataset.theme === 'light' ? 'calm' : 'glass') : well() ? 'calm' : 'glass');
  /* the founder's chosen photo backgrounds: dark ones sit on Glass, bright ones on Calm */
  const PICS = { dark: ['Coast Office','Irish Lighthouse','Wicklow Peaks','Night Hills','Concrete Noir','London Noir','Manhattan Midnight','Underground Garage','Mechanical Watch','Chrome Gallery','Marble Figure','Black Abstract'], bright: ['Tea and Stillness','Garden Window','Rose Garden','Soft Sanctuary','Pink Orchard','Water Lily','Lilac Morning','Peony Window','Chiffon Light','Rose Quartz','Peach Coast','Mauve Rain'] }, slug = n => n.toLowerCase().replace(/ /g, '-'), ALL = [...PICS.dark, ...PICS.bright].map(slug), isBright = p => PICS.bright.map(slug).includes(p);
  /* the homepage and the Wellness page start on the same two pictures as the start page */
  const DEF = () => page === 'home' ? 'coast-office' : page === 'wellness' || (app && well() && !H.dataset.wbg) ? 'tea-and-stillness' : '';
  const pkey = () => well() ? 'cc.site.wpic' : 'cc.site.pic', savedPic = () => { try { const v = localStorage.getItem(pkey()); return ALL.includes(v) ? v : v === 'none' ? '' : DEF(); } catch { return DEF(); } };
  let pic = savedPic();
  const paintPic = () => { H.toggleAttribute('data-pic', !!pic); if (pic) { H.dataset.pic = isBright(pic) ? 'bright' : 'dark'; H.style.setProperty('--pic', `url("${new URL('images/backgrounds/' + pic + '.webp', location.href).href}")`); } };
  const lookNow = () => pic ? (isBright(pic) ? 'calm' : 'glass') : wanted();
  let look = lookNow(), ready = false; paintPic();
  try { localStorage.removeItem('ccw.theme'); } catch {}   // old Wellness page light/dark setting, replaced by the looks
  H.dataset.look = look; H.dataset.page = page; H.classList.add('boot');
  if (document.referrer.startsWith(location.origin + '/')) H.classList.add('via');   // came from another page of the site: the picture is already there, so it doesn't fade in again
  if (page === 'wellness') H.dataset.theme = LIGHT.includes(look) ? 'light' : 'dark';

  /* white logos on dark looks, black logos on light ones (the app does its own) */
  const logos = () => { if (app) return; const l = LIGHT.includes(look);
    document.querySelectorAll('img[src*="brand/wc-mark"]').forEach(i => { const w = `images/brand/wc-mark${l ? '' : '-ondark'}.webp`; if (i.getAttribute('src') !== w) i.src = w; });
    document.querySelectorAll('img[src*="brand/cc-"]').forEach(i => { const s = i.getAttribute('src').replace('-onlight.svg', '.svg'), w = l ? s.replace(/(cc-(?:word|lockup|peak))\.svg/, '$1-onlight.svg') : s; if (w !== i.getAttribute('src')) i.src = w; }); };
  const paintSwitch = now => document.querySelectorAll('.looks').forEach(h => { h.querySelectorAll('button').forEach(b => { const on = !pic && b.dataset.look === look; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); glide(h, now); });
  function apply(v, from) {
    const swap = () => { look = v; H.dataset.look = v; pic = savedPic(); paintPic(); mark();
      if (page === 'wellness') H.dataset.theme = LIGHT.includes(v) ? 'light' : 'dark';
      window.CCScene?.set(v); if (quiet()) window.CCScene?.wipe(); logos(); paintSwitch(!from); };
    if (from && document.startViewTransition && !still.matches && !H.classList.contains('lite')) {
      H.dataset.vt = quiet() ? '' : 'open';   // a circle opens from the button; Wellness just fades
      const r = from.getBoundingClientRect(); H.style.setProperty('--vx', r.left + r.width / 2 + 'px'); H.style.setProperty('--vy', r.top + r.height / 2 + 'px'); document.startViewTransition(swap).finished.finally(() => delete H.dataset.vt);
    } else swap();
  }
  const pick = (v, b, p = '') => { try { localStorage.setItem(key(), v); p ? localStorage.setItem(pkey(), p) : localStorage.setItem(pkey(), 'none'); } catch {}
    apply(v, b);
    // the app keeps its own light/dark setting: keep the two in step
    if (app && H.dataset.theme && (H.dataset.theme === 'light') !== LIGHT.includes(v)) document.getElementById('theme')?.click(); };

  /* the light disc that glides to whatever you pick */
  function glide(h, now) {
    const b = h.querySelector('.on'); let d = h.querySelector(':scope>.disc'); if (!b || !b.offsetWidth) { if (d) d.style.opacity = 0; return; }
    if (!d) { d = document.createElement('i'); d.className = 'disc'; d.setAttribute('aria-hidden', 'true'); h.prepend(d); now = true; }
    const to = { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }, f = d.at || to, css = (q, sx = 1, sy = 1) => ({ transform: `translate(${q.x}px,${q.y}px) scale(${sx},${sy})`, width: q.w + 'px', height: q.h + 'px' });
    d.style.opacity = 1; d.at = to; Object.assign(d.style, css(to)); if (now || still.matches || (quiet() && !soft()) || (f.x === to.x && f.y === to.y)) return;
    if (soft()) return void d.animate([css(f), css(to)], { duration: 620, easing: 'cubic-bezier(.3,.7,.2,1)' });
    const row = Math.abs(to.x - f.x) > Math.abs(to.y - f.y), far = Math.min(.75, (Math.abs(to.x - f.x) + Math.abs(to.y - f.y)) / 420), mid = { x: (f.x + to.x) / 2, y: (f.y + to.y) / 2, w: (f.w + to.w) / 2, h: (f.h + to.h) / 2 };
    d.animate([css(f), { ...css(mid, row ? 1 + far : 1 - far * .45, row ? 1 - far * .45 : 1 + far), offset: .38 }, { ...css(to, row ? .88 : 1.1, row ? 1.1 : .88), offset: .7 }, css(to)], { duration: 560, easing: 'cubic-bezier(.35,0,.2,1)' });
  }
  function pictures(back) {
    let d = document.getElementById('picd');
    if (!d) { d = document.createElement('dialog'); d.id = 'picd'; d.setAttribute('aria-labelledby', 'picT'); document.body.append(d); d.addEventListener('click', e => { if (e.target === d || e.target.closest('.px')) return d.close(); const b = e.target.closest('[data-pick]'); if (!b) return; const p = b.dataset.pick; pick(p ? (isBright(p) ? 'calm' : 'glass') : (well() ? 'calm' : 'glass'), b, p); d.querySelectorAll('[data-pick]').forEach(x => x.setAttribute('aria-pressed', x.dataset.pick === pic)); }); }
    const grp = (t, L) => `<h3>${t}</h3><div class="pg">${L.map(n => `<button type="button" data-pick="${slug(n)}" aria-pressed="${slug(n) === pic}"><img src="images/backgrounds/${slug(n)}-t.webp" width="420" height="236" loading="lazy" alt=""><span>${n}</span></button>`).join('')}</div>`;
    d.innerHTML = `<div class="ph"><div><h2 id="picT">Pick a background</h2><p>${well() ? 'For the Wellness Centre.' : 'For the Command Centre.'} Saved on this device.</p></div><button type="button" class="px" aria-label="Close">×</button></div>` + (well() ? grp('Bright', PICS.bright) + grp('Dark', PICS.dark) : grp('Dark', PICS.dark) + grp('Bright', PICS.bright)) + `<button type="button" class="pn btn ghost" data-pick="" aria-pressed="${!pic}">No picture</button>`;
    d.onclose = () => back.focus(); d.showModal();
  }
  /* split a headline into words that arrive one by one */
  function words(h) { let i = 0; (function walk(n) { [...n.childNodes].forEach(c => { if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.data.split(/(\s+)/).forEach(w => { if (!w.trim()) return f.append(w); const s = document.createElement('span'); s.className = 'w'; s.style.setProperty('--i', i++); s.textContent = w; f.append(s); }); c.replaceWith(f); } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c); }); })(h); }
  const burst = (x, y, n = 34, v = 7) => { if (soft()) { const i = document.createElement('i'); i.className = 'bloom'; i.style.left = x + 'px'; i.style.top = y + 'px'; i.innerHTML = '<b></b><b></b><b></b>'; document.body.append(i); return setTimeout(() => i.remove(), 1700); } if (!quiet() && !still.matches) window.CCScene?.fx(x, y, n, v); };
  /* have the other centre's picture ready before switching, so it never pops in late */
  const preload = w => { let v = ''; try { v = localStorage.getItem(w ? 'cc.site.wpic' : 'cc.site.pic'); } catch {} if (!ALL.includes(v)) return Promise.resolve(); const i = new Image(); i.src = 'images/backgrounds/' + v + '.webp'; return Promise.race([i.decode().catch(() => {}), new Promise(r => setTimeout(r, 450))]); };
  window.CCLook = { soft, mark, preload, glide, words, burst, quiet, still, current: () => look, refresh: () => { pic = savedPic(); const v = lookNow(); if (v !== look || H.style.getPropertyValue('--pic').includes('/' + pic + '.webp') !== !!pic || H.classList.contains('quiet') !== quiet()) apply(v); mark(); if (app && H.dataset.theme && (H.dataset.theme === 'light') !== LIGHT.includes(look)) document.getElementById('theme')?.click(); } };

  document.addEventListener('click', e => { const a = e.target.closest?.('.csw a'); if (a) try { localStorage.setItem('cc.site.mode', a.dataset.m); } catch {} });

  const start = () => {
    if (ready) return; ready = true;
    const f = document.createElement('div'); f.id = 'fj'; f.setAttribute('aria-hidden', 'true'); document.body.prepend(f);
    window.CCScene?.build(look, () => quiet() || !!pic);
    const pd = document.createElement('div'); pd.id = 'pic'; pd.setAttribute('aria-hidden', 'true'); document.body.prepend(pd);
    // choosing your own picture or a tint in Wellness settings takes over from these
    document.addEventListener('click', e => { if (pic && well() && e.target.closest?.('button[data-wbg],[data-wbgphoto],button[data-wbgs]')) { try { localStorage.removeItem(pkey()); } catch {} apply(look); } }, true);
    const K = document.createElement('div'); K.className = 'lookw'; K.innerHTML = '<button type="button" class="lookb" aria-expanded="false" aria-label="Change the look" title="Change the look"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.500"/><path d="M12 3.500a8.500 8.500 0 0 1 0 17z"/></svg></button>';
    const L = document.createElement('div'); L.className = 'looks'; K.append(L); const lb = K.firstChild, openK = v => { K.classList.toggle('open', v); lb.setAttribute('aria-expanded', v); if (v) paintSwitch(true); };
    lb.addEventListener('click', () => openK(!K.classList.contains('open'))); document.addEventListener('click', e => { if (!K.contains(e.target)) openK(false); }); K.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); openK(false); lb.focus(); } }); L.setAttribute('role', 'group'); L.setAttribute('aria-label', 'Look');
    L.innerHTML = LOOKS.map(v => `<button type="button" data-look="${v}" title="${NAME[v]}"><b class="dotl" aria-hidden="true"></b><span>${NAME[v]}</span></button>`).join('') + '<button type="button" class="morep"><b class="dotl" aria-hidden="true"></b><span>Pictures</span></button>';
    const slot = document.querySelector('[data-looks]') || document.querySelector('.top .foot') || document.querySelector('.nav .end') || document.querySelector('.nav nav:not(.csw)') || document.querySelector('.nav .acts') || document.querySelector('.top') || document.querySelector('.side');
    if (slot) { if (slot.matches('.top,.side')) slot.append(K); else slot.prepend(K); }
    L.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.classList.contains('morep')) { openK(false); return pictures(lb); } if (pic || b.dataset.look !== look) pick(b.dataset.look, b); });
    mark(); logos(); paintSwitch(true); addEventListener('resize', () => paintSwitch(true)); document.fonts?.ready.then(() => paintSwitch(true));
    setTimeout(() => H.classList.remove('boot'), 2600);

    /* cards arrive as you scroll to them */
    if (page === 'wellness' && soft()) {
      document.querySelectorAll('.hero h1,.spaces h2,.split h2,.priv h2,.cta h2').forEach(e => { e.dataset.words = ''; e.dataset.rise = ''; });
      document.querySelectorAll('.hero p,.hero .ctas,.pv,.sp a,.split .wrap,.priv .wrap,.cta .wrap').forEach(e => e.dataset.rise = '');
    }
    const R = [...document.querySelectorAll('[data-rise]')];
    if (!still.matches && 'IntersectionObserver' in window && R.length) {
      document.querySelectorAll('h1[data-words],h2[data-words]').forEach(words);
      const io = new IntersectionObserver(es => { es.filter(e => e.isIntersecting).forEach((e, i) => { io.unobserve(e.target); e.target.style.setProperty('--n', i); e.target.classList.add('in'); e.target.classList.remove('wait'); }); }, { rootMargin: '0px 0px -8% 0px' });
      R.forEach(e => { e.classList.add('wait'); io.observe(e); });
    }
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();

  /* cards tilt and catch the light under the pointer; buttons lean and ripple */
  const TILT = '.gl,.plan-c,.tr-card,.h2card,.plan', LEAN = '.act .btn,.rail a,.rail button'; let hov = null, ln = null;
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || still.matches || (quiet() && !soft()) || !e.target.closest) return; const sf = soft();
    const c = e.target.closest(sf ? TILT + ',.sp a,.pt,.wrooms button,.qt button,.welcome,.mood' : TILT);
    if (hov && hov !== c) { hov.classList.remove('hov'); hov.style.removeProperty('--rx'); hov.style.removeProperty('--ry'); }
    if (hov = c) { const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, k = Math.min(1, 380 / Math.max(r.width, r.height)) * 2.2; c.classList.add('hov'); c.style.setProperty('--mx', x + 'px'); c.style.setProperty('--my', y + 'px'); if (!sf) c.style.setProperty('--ry', ((x / r.width - .5) * k * 2).toFixed(2) + 'deg'); if (!sf) c.style.setProperty('--rx', ((.5 - y / r.height) * k * 2).toFixed(2) + 'deg'); }
    if (sf) return; const b = e.target.closest(LEAN); if (ln && ln !== b) ln.style.translate = ''; if (ln = b) { const r = b.getBoundingClientRect(); b.style.translate = `${((e.clientX - r.left) / r.width - .5) * 8}px ${((e.clientY - r.top) / r.height - .5) * 8}px`; }
  }, { passive: true });
  addEventListener('pointerdown', e => { const b = e.target.closest?.('.btn,.choose,.go,.tr-go'); if (!b || still.matches || quiet()) return; const r = b.getBoundingClientRect(), i = document.createElement('i'); i.className = 'rip'; i.style.left = e.clientX - r.left + 'px'; i.style.top = e.clientY - r.top + 'px'; b.append(i); setTimeout(() => i.remove(), 700); });
})();
