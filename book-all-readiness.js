'use strict';
// "Ready to launch?" (2026-12-01): one box on the dashboard home that says, in plain words, what Book All still needs
// before real bookings and real money. Ticks come from the checklist's Done taps, the site's settings, and the data
// (partners joined, practice lines left). It only reads; it never switches anything on.

const env = (k) => String(process.env[k] || '').trim();
const on = (k) => env(k).toLowerCase() === 'on'; // exactly "on", like the code that reads these flags: "true" or "1" would show a tick while the feature stays off

// done: Map of checklist step -> date (book-all-program.js); counts: { partners, practiceLines, testOrders }; whistler: { error } | null.
function checks({ done = new Map(), counts = {}, whistler = null } = {}) {
  const step = (k) => done.has(k);
  const before = [
    { ok: step('rules.licence'), who: 'you', title: 'BC licence answer', why: 'Consumer Protection BC says whether we need a travel licence to take payment. Tap Done on the checklist when they answer.' },
    { ok: step('rules.accountant'), who: 'you', title: 'Accountant check', why: 'GST on our commission, and how to hold guest money until businesses are paid.' },
    { ok: step('rules.stripe-settings'), who: 'you', title: 'Stripe account ready for real payouts', why: 'Stripe’s “Payouts paused” task is done (photo ID approved), so real money can reach Wise.' },
    { ok: step('rules.stripe-live-methods'), who: 'you', title: 'Stripe live mode: cards only', why: 'Klarna, Affirm, Link and the region-only methods are off in Stripe’s live settings, as in test mode. Tap Done on the checklist once that’s done.' },
    { ok: !!env('BOOK_ALL_STRIPE_TEST_KEY'), who: 'done', title: 'Test checkout works', why: 'A Stripe test key is set, and the hold, confirm, charge order was tested with test cards.' },
    { ok: !!env('BOOK_ALL_STRIPE_TEST_KEY'), who: 'done', title: 'Guests can cancel and get refunded', why: 'The confirmation email has a private cancel link. It refunds each stop still inside its business’s free-cancellation time and tells the business. Tested live on both sites; each stop shows its rule before the guest pays.' },
    { ok: (counts.partners || 0) > 0, who: 'businesses', title: 'At least one business has joined', why: `${counts.partners || 0} business${counts.partners === 1 ? '' : 'es'} finished “Get bookings” (agreed and not paused).` },
    { ok: !whistler || !whistler.error, who: 'claude', title: 'Whistler Roam connected', why: whistler && whistler.error ? `Whistler Roam ${whistler.error}` : 'The Banker can read and run Whistler’s bookings.' },
    { ok: (counts.practiceLines || 0) === 0 && (counts.testOrders || 0) === 0, who: 'you', title: 'Test bookings cleared', why: (counts.practiceLines || 0) ? `${counts.practiceLines} practice/test line${counts.practiceLines === 1 ? '' : 's'} still in the Banker. Tap “Clear practice bookings” there before launch.` : (counts.testOrders || 0) ? `${counts.testOrders} test order${counts.testOrders === 1 ? '' : 's'} (cancel links and email logs) still saved here. Tap “Clear test orders” on the Banker page before launch; it stops working once Book All is live.` : 'No practice or test lines or orders left here.' },
  ];
  const launch = [
    { ok: /^(sk|rk)_live_/.test(env('BOOK_ALL_STRIPE_LIVE_KEY')), who: 'claude', title: 'Real-money checkout', why: 'The checkout uses Stripe test keys until Booking emails go live. Then it uses only your live key (the code is ready; you paste the live key and live publishable key into Railway).' },
    { ok: on('BOOK_ALL_LIVE'), who: 'claude', title: 'Booking emails go to real guests and businesses', why: 'Until then every booking email goes only to info@, marked [TEST].' },
    { ok: on('BOOK_ALL_PORTAL'), who: 'claude', title: 'Businesses can see “Get bookings”', why: 'The portal screen where businesses join is hidden until this is on.' },
    { ok: on('TRIP_BOOK_ALL'), who: 'claude', title: 'Visitors see the Book All button', why: 'The Book All card in Build My Trip is hidden until this is on.' },
    { ok: step('launch.first-live-booking'), who: 'you', title: 'First real booking and refund checked', why: 'One small real booking on each site, cancelled from the email link, refund seen in Stripe and the Banker. Tap Done on the checklist after.' },
  ];
  return { before, launch, readyBefore: before.filter((c) => c.ok).length, readyLaunch: launch.filter((c) => c.ok).length };
}

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const WHO = { you: 'You', claude: 'Claude', businesses: 'Businesses', done: 'Done' };
const row = (c) => `<li class="bar-${c.ok ? 'ok' : 'no'}"><span class="bar-mark" aria-hidden="true">${c.ok ? '✓' : '○'}</span><span><b>${esc(c.title)}</b><small>${esc(c.why)}</small></span><em>${esc(c.ok ? '' : WHO[c.who] || '')}</em></li>`;
const CSS = `<style>
.bar-card ul{list-style:none;margin:6px 0 12px;padding:0}.bar-card li{display:grid;grid-template-columns:24px 1fr auto;gap:2px 10px;align-items:start;padding:8px 0;border-bottom:1px solid var(--line)}
.bar-card li:last-child{border:0}.bar-mark{font-weight:900;font-size:1.05rem;line-height:1.3}.bar-ok .bar-mark{color:var(--good)}.bar-no .bar-mark{color:var(--mute)}
.bar-card li b{display:block;font-size:.95rem}.bar-card li small{display:block;color:var(--mute);font-size:.84rem;margin-top:1px}.bar-card li em{font-style:normal;font-size:.75rem;font-weight:800;color:var(--warn);white-space:nowrap}
.bar-card h4{margin:12px 0 0;font-size:.95rem}.bar-card .bar-sum{margin:0;color:var(--mute);font-size:.9rem}
</style>`;
function cardHtml(state) {
  const c = checks(state);
  const all = c.before.length + c.launch.length; const ready = c.readyBefore + c.readyLaunch;
  return `${CSS}<div class="card bar-card"><h3>Ready to launch Book All? <small>${ready} of ${all}</small></h3>
    <p class="bar-sum">Everything that must be true before real bookings and real money. The ○ items say who does them.</p>
    <h4>Before launch</h4><ul>${c.before.map(row).join('')}</ul>
    <h4>Switched on launch day</h4><ul>${c.launch.map(row).join('')}</ul></div>`;
}

module.exports = { checks, cardHtml };
