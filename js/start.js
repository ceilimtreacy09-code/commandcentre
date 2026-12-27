/* Start page: Command Centre (dark picture) | Wellness Centre (bright picture), and a little movement in the picture. The choice is kept on this device (cc.site.mode). */
(() => {
  const H = document.documentElement, still = matchMedia('(prefers-reduced-motion:reduce)'), B = [...document.querySelectorAll('.sw button')];
  const paint = () => B.forEach(b => b.setAttribute('aria-pressed', b.dataset.m === H.dataset.mode)); paint();
  B.forEach(b => b.addEventListener('click', () => { if (b.dataset.m === H.dataset.mode) return; try { localStorage.setItem('cc.site.mode', b.dataset.m); } catch {}
    const go = () => { H.dataset.mode = b.dataset.m; paint(); document.querySelector('meta[name=theme-color]').content = b.dataset.m === 'bright' ? '#efe2d3' : '#0d0f10'; };
    document.startViewTransition && !still.matches ? document.startViewTransition(go) : go(); }));
  const h = document.querySelector('h1'); h.innerHTML = h.textContent.split(' ').map((w, i) => `<span style="--i:${i}">${w}</span>`).join(' ');
  /* the picture leans gently with the pointer */
  let tx = 0, ty = 0, x = 0, y = 0, on = false; const bg = document.querySelector('.bg');
  const step = () => { x += (tx - x) * .06; y += (ty - y) * .06; bg.style.setProperty('--x', x.toFixed(2)); bg.style.setProperty('--y', y.toFixed(2)); on = Math.abs(tx - x) + Math.abs(ty - y) > .05; if (on) requestAnimationFrame(step); };
  addEventListener('pointermove', e => { if (e.pointerType === 'touch' || still.matches) return; tx = (.5 - e.clientX / innerWidth) * 18; ty = (.5 - e.clientY / innerHeight) * 10; if (!on) { on = true; requestAnimationFrame(step); } }, { passive: true });
})();
