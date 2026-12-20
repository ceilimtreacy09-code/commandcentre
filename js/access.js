/* Command Centre — members-only gate for app.html.
   1. Not signed in        → signin.html (comes back here after)
   2. Signed in, not paid  → paywall.html
   3. Active membership    → loads the app with access to the plan they bought
   Memberships are written by the Supabase function "whop-webhook" when Whop takes a payment. */
(() => {
  const CFG = window.CC_AUTH || {
    url: 'https://zbkzdaiemtmusvbqzckd.supabase.co',
    key: 'sb_publishable_bh7pVVyxq2XsOyeVdV0_iA_wCkgjK8t'
  };
  const here = 'app.html' + location.hash;
  const go = url => location.replace(url);
  const fail = text => {
    document.documentElement.classList.remove('gated');
    document.body.innerHTML = `<main class="gate-msg"><p>${text}</p><a href="app.html">Try again</a></main>`;
  };
  const start = plan => {
    window.CC_ACCESS = plan;
    const s = document.createElement('script');
    s.src = 'js/app.js';
    s.onload = () => document.documentElement.classList.remove('gated');
    document.body.append(s);
  };
  if (!window.supabase) return fail('The app couldn’t connect. Check your internet connection and try again.');
  const sb = window.supabase.createClient(CFG.url, CFG.key);
  window.CC_SB = sb;
  sb.auth.getSession().then(async ({ data }) => {
    const session = data && data.session;
    if (!session) return go('signin.html?next=' + encodeURIComponent(here));
    const { data: m, error } = await sb.from('memberships').select('plan,status').maybeSingle();
    if (error) return fail('We couldn’t check your membership just now. Please try again in a moment.');
    if (!m || m.status !== 'active') return go('paywall.html?locked=1');
    window.CC_UID = session.user.id;   // records are stored per account (see js/app.js)
    start(m.plan);
  }).catch(() => fail('The app couldn’t connect. Check your internet connection and try again.'));
})();
