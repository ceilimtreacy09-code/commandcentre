/* Command Centre — membership plans, shared by index.html and paywall.html so both pages always agree.
   Plan rules (from the comparison table and js/access.js): Command Centre = the six rooms only;
   Wellness Centre = the Wellness Centre only; Combined = both, with the switch between them. */
/* ===================== CHECKOUT SETTINGS — the only part you need to edit =====================
   For each plan, paste the Whop plan ID (Dashboard → product → Pricing → open the plan → starts with plan_).
   With a plan ID, checkout opens inside this page. With only a checkout link, it opens that link.
   With neither, the button opens the app on this site (nobody is charged).
   Prices here are display only: the real charge is whatever the Whop plan is set to, so keep them the same. */
window.CC_CHECKOUT = {
  currency: '€',
  trialDays: 7,                       // free trial shown on monthly plans; set 0 for none
  returnUrl: 'https://ceilimtreacy09-code.github.io/commandcentre/paywall.html',
  plans: {
    command:  { name: 'Command Centre',      monthly: { price: 5.99,  planId: '', link: '' }, yearly: { price: 57.50,  planId: '', link: '' } },
    combined: { name: 'Combined membership', monthly: { price: 14.99, planId: '', link: '' }, yearly: { price: 143.90, planId: '', link: '' } },
    wellness: { name: 'The Wellness Centre', monthly: { price: 4.99,  planId: '', link: '' }, yearly: { price: 47.90,  planId: '', link: '' } }
  },
  /* Add-ons offered on top of a plan. available: false shows it as "coming soon" and it can't be chosen.
     Trading Centre: Command + Trading = €9.99 a month (€95.90 a year). Not built in the app yet. */
  addons: {
    trading: { name: 'Trading Centre', for: ['command'], available: false, blurb: 'A trading journal with weekly, monthly and yearly reviews, for people who trade.',
               monthly: { price: 4.00, planId: '', link: '' }, yearly: { price: 38.40, planId: '', link: '' } }
  }
};

/* Checkout is open only when a plan has a Whop plan ID or checkout link. Until then pricing is a preview
   and no free trial is offered anywhere on the site. */
window.CC_CHECKOUT.isOpen = (plan, period) => {
  const P = window.CC_CHECKOUT.plans;
  const live = x => !!(x && (x.planId || x.link));
  if (plan) return live(P[plan] && P[plan][period || 'monthly']);
  return Object.values(P).some(p => live(p.monthly) || live(p.yearly));
};
