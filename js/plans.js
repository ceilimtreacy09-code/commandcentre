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
  returnUrl: new URL('paywall.html', location.href).href,   // works at whatever address the site is on
  plans: {
    command:  { name: 'Command Centre',      weekly: { price: 1.49, planId: '', link: '' }, monthly: { price: 5.99,  planId: '', link: '' }, yearly: { price: 57.50,  planId: '', link: '' }, twoyear: { price: 99.90,  planId: '', link: '' } },
    combined: { name: 'Combined membership', weekly: { price: 2.29, planId: '', link: '' }, monthly: { price: 8.99,  planId: '', link: '' }, yearly: { price: 86.30,  planId: '', link: '' }, twoyear: { price: 149.90, planId: '', link: '' } },
    wellness: { name: 'The Wellness Centre', weekly: { price: 1.29, planId: '', link: '' }, monthly: { price: 4.99,  planId: '', link: '' }, yearly: { price: 47.90,  planId: '', link: '' }, twoyear: { price: 83.90,  planId: '', link: '' } }
  },
  /* Billing periods, in the order they're offered. months: length in months (weekly = 12/52). save: shown on the toggle. */
  periods: [
    { id: 'weekly',  label: 'Weekly',  per: 'week',    every: 'every week',    months: 12 / 52 },
    { id: 'monthly', label: 'Monthly', per: 'month',   every: 'every month',   months: 1 },
    { id: 'yearly',  label: 'Yearly',  per: 'year',    every: 'once a year',   months: 12, save: 'Save 20%' },
    { id: 'twoyear', label: '2 years', per: '2 years', every: 'every 2 years', months: 24, save: 'Save 30%' }
  ],
  /* Add-ons offered on top of a plan. available: false shows it as "coming soon" and it can't be chosen.
     Trading Centre: Command + Trading = €9.99 a month (€95.90 a year). Not built in the app yet. */
  addons: {
    trading: { name: 'Trading Centre', for: ['command'], available: false, blurb: 'A trading journal with weekly, monthly and yearly reviews, for people who trade.',
               weekly: { price: 1.00, planId: '', link: '' }, monthly: { price: 4.00, planId: '', link: '' }, yearly: { price: 38.40, planId: '', link: '' }, twoyear: { price: 68.00, planId: '', link: '' } }
  }
};

/* Checkout is open only when a plan has a Whop plan ID or checkout link. Until then pricing is a preview
   and no free trial is offered anywhere on the site. */
window.CC_CHECKOUT.isOpen = (plan, period) => {
  const P = window.CC_CHECKOUT.plans;
  const live = x => !!(x && (x.planId || x.link));
  if (plan) return live(P[plan] && P[plan][period || 'monthly']);
  return Object.values(P).some(p => ['weekly', 'monthly', 'yearly', 'twoyear'].some(k => live(p[k])));
};
