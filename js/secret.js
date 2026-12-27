/* Private access: five quick taps on the logo open the private sign-in (signin.html?private=1).
   One tap still does what it always did. This only opens the door to the sign-in: who gets in for free is decided
   by the memberships list in Supabase, never by code on this page. */
(() => {
  const LOGO = '.mark,.brand,.rail .me,#rail #me,header > a[aria-label*="home page"]'; let taps = 0, last = 0, timer = 0, replay = false;
  document.addEventListener('click', e => {
    const a = e.target.closest?.(LOGO); if (!a || replay || !e.isTrusted || e.metaKey || e.ctrlKey || e.shiftKey || e.button || !e.detail) return;
    e.preventDefault(); e.stopImmediatePropagation(); clearTimeout(timer);
    /* judged by when the finger landed, not when the page got round to it, so a slow device still counts all five */
    taps = e.timeStamp - last < 1500 ? taps + 1 : 1; last = e.timeStamp;
    if (taps >= 5) { taps = 0; location.href = 'signin.html?private=1'; return; }
    const n = taps;   // one to four taps all do the logo's normal job once the tapping stops
    timer = setTimeout(() => requestAnimationFrame(() => setTimeout(() => { if (taps === n && last === e.timeStamp) { replay = true; a.click(); replay = false; } })), 480);
  }, true);
  document.addEventListener('dblclick', e => { if (e.target.closest?.(LOGO)) e.preventDefault(); });
  const s = document.createElement('style'); s.textContent = LOGO.split(',').map(x => x + '{touch-action:manipulation;-webkit-user-select:none;user-select:none}').join(''); document.head.append(s);
})();
