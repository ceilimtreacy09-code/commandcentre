/* Command OS is for Command and Combined members. Same check as js/access.js:
   not signed in -> sign-in (and back here after), no active membership -> the membership page. */
(() => {
  const H = document.documentElement, show = () => H.classList.remove('gated');
  const fail = () => { document.body.innerHTML = '<main class="gate-msg"><p>We couldn’t check your membership just now. Please try again in a moment.</p><a href="athlete.html">Try again</a> <a href="home.html">Home page</a></main>'; show(); };
  if (!window.supabase) return fail();
  const sb = window.supabase.createClient('https://zbkzdaiemtmusvbqzckd.supabase.co', 'sb_publishable_bh7pVVyxq2XsOyeVdV0_iA_wCkgjK8t');
  sb.auth.getSession().then(async ({ data }) => {
    if (!data?.session) return location.replace('signin.html?next=athlete.html');
    const { data: m, error } = await sb.from('memberships').select('plan,status').maybeSingle();
    if (error) return fail();
    if (!m || m.status !== 'active' || !['command', 'combined'].includes(m.plan)) return location.replace('paywall.html?locked=1');
    /* the page picked whose records to open before this check ran: if it is not this person, open it again as them */
    const id = data.session.user.id;
    if (window.CC_OS_UID !== id) {
      if (sessionStorage.getItem('cc.os.uid') === id) return fail();
      sessionStorage.setItem('cc.os.uid', id); return location.reload();
    }
    show(); window.CC_OS_READY?.();
  }).catch(fail);
})();
