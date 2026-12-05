'use strict';
// Book All in Build My Trip (2026-12-01). HIDDEN: only when TRIP_BOOK_ALL=on, or for a signed-in admin with ?bookAll=1.
// A small script watches the finished plan (#t3Result) and adds one card under the stops: the stops that can be booked
// through Book All (businesses that joined on the portal's "Get bookings" screen: terms accepted, not paused), the
// total for the party, and one button. PRACTICE ONLY: booking records practice lines in the Banker; no card, no email,
// nothing is sent to the business. Real payments wait for the BC licence answer.

const crypto = require('node:crypto');

const enabledFor = (query, isAdmin) => String(process.env.TRIP_BOOK_ALL || '').toLowerCase() === 'on' || (String((query && query.bookAll) || '') === '1' && !!isAdmin);

// The stops in a plan that can be booked: one offer line each (the first thing the business sells).
// The cancellation rule in plain words, shown before paying and in the confirmation (2026-12-01).
function policyLine(hours, fr = false) {
  const h = hours == null ? 48 : Number(hours);
  if (!h) return fr ? 'Non remboursable' : 'Not refundable';
  const d = Math.round(h / 24);
  return fr ? `Annulation gratuite jusqu’à ${d} jour${d > 1 ? 's' : ''} avant` : `Free to cancel until ${d} day${d > 1 ? 's' : ''} before`;
}
const withPolicy = (s) => ({ ...s, policy: policyLine(s.cancelHours), policyFr: policyLine(s.cancelHours, true) });

function quote(offers, venuesById, ids, guests, date, ticketBook = null, ticketIds = []) {
  const g = Number.isInteger(guests) && guests >= 1 && guests <= 12 ? guests : 2;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) ? String(date) : new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const seen = new Set(); const stops = []; const closed = [];
  for (const raw of Array.isArray(ids) ? ids.slice(0, 20) : []) {
    const id = Number(raw);
    if (!Number.isInteger(id) || seen.has(id)) continue;
    seen.add(id);
    const o = offers.get(id); const v = venuesById(id);
    if (!o || !v || o.paused || !o.terms_accepted_at || !o.items.length) continue;
    if (!require('./get-bookings').openOn(o, day)) { closed.push(v.name); continue; } // closed or not running that day
    const item = o.items[0];
    if (item.guests < g) continue; // too many people for this one
    stops.push({ id, name: v.name, site: v.site || 'okanagan', item: item.name, each: item.price_cents, total: item.price_cents * g, cancelHours: o.cancel_hours == null ? 48 : o.cancel_hours });
    stops[stops.length - 1] = withPolicy(stops[stops.length - 1]);
  }
  // Event tickets (2026-12-02): one dated event per ticket item. Only on the event's own date, only while seats are left, and only
  // for a business that has joined Book All. The price is the business's own ticket price, never our listing text.
  const soldOut = []; const elsewhere = [];
  if (ticketBook) {
    const tseen = new Set();
    for (const raw of Array.isArray(ticketIds) ? ticketIds.slice(0, 10) : []) {
      const tid = Number(raw);
      if (!Number.isInteger(tid) || tseen.has(tid)) continue;
      tseen.add(tid);
      const t = ticketBook.get(tid);
      if (!t || !t.active) continue;
      const o = offers.get(t.venue_id); const v = venuesById(t.venue_id);
      if (!o || !v || o.paused || !o.terms_accepted_at) continue;
      if (t.event_date !== day) { if (t.left > 0 && t.event_date > new Date(Date.now() - 8 * 3600e3).toISOString().slice(0, 10)) elsewhere.push({ name: t.name, date: t.event_date }); continue; } // on sale, but for another day than the one picked
      if (t.left < g) { soldOut.push(t.name); continue; }
      stops.push(withPolicy({ id: t.venue_id, name: v.name, site: v.site || 'okanagan', item: t.name, each: t.price_cents, total: t.price_cents * g, cancelHours: t.cancel_days * 24, ticket: true, ticketId: t.id, qty: g, time: t.event_time || '' }));
    }
  }
  return { guests: g, date: day, stops, closed, soldOut, elsewhere, total: stops.reduce((a, s) => a + s.total, 0) };
}

// Seats for event tickets (2026-12-02). Taken at the card hold, before anything is charged: if any ticket has fewer seats than
// asked, nothing is reserved and the hold is cancelled. All of this is synchronous, so two guests can't both take the last seat.
function reserveSeats(db, orderId, stops) {
  const ts = (stops || []).filter((s) => s.ticketId);
  if (!ts.length) return true;
  require('./tickets').ensure(db);
  const want = new Map();
  for (const s of ts) want.set(s.ticketId, (want.get(s.ticketId) || 0) + (s.qty || 1));
  for (const [tid, qty] of want) {
    const t = db.prepare('SELECT seats FROM book_all_tickets WHERE id = ? AND active = 1').get(tid);
    const sold = db.prepare('SELECT COALESCE(SUM(qty), 0) n FROM book_all_ticket_seats WHERE ticket_id = ? AND released = 0 AND order_id != ?').get(tid, orderId).n;
    if (!t || sold + qty > t.seats) { releaseSeats(db, orderId); return false; }
    db.prepare('INSERT OR REPLACE INTO book_all_ticket_seats (order_id, ticket_id, qty, released) VALUES (?, ?, ?, 0)').run(orderId, tid, qty);
  }
  return true;
}
function releaseSeats(db, orderId, ticketId = null) {
  try { require('./tickets').ensure(db); db.prepare(`UPDATE book_all_ticket_seats SET released = 1 WHERE order_id = ?${ticketId ? ' AND ticket_id = ?' : ''}`).run(...(ticketId ? [orderId, ticketId] : [orderId])); } catch (e) { /* nothing was reserved */ }
}

// Practice booking: every bookable stop becomes one practice line in the Banker (direct, 15%), keyed by the order id so
// a repeat tap adds nothing. Returns the confirmation the card shows.
function bookPractice(db, q, orderId, date) {
  if (!/^[a-f0-9-]{36}$/i.test(String(orderId || '')) || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return { ok: false, error: 'invalid' };
  if (!q.stops.length) return { ok: false, error: 'nothing' };
  const has = db.prepare('SELECT ref FROM banker_bookings WHERE ref LIKE ?').all(`TRIP-${orderId}-%`);
  if (!has.length) {
    // Tickets take seats here too (2026-12-03), so a sold-out event can be rehearsed. Test records clear them.
    if (!reserveSeats(db, orderId, q.stops)) return { ok: false, error: 'sold_out' };
    const ins = db.prepare("INSERT INTO banker_bookings (site, business, method, visit_date, guest_cents, rate_bp, status, practice, ref) VALUES (?, ?, 'direct', ?, ?, 1500, 'confirmed', 1, ?)");
    q.stops.forEach((s, i) => ins.run(s.site, `Practice: ${s.name}`, date, s.total, `TRIP-${orderId}-${i}`));
  }
  const code = crypto.createHash('sha256').update(orderId).digest('hex').slice(0, 6).toUpperCase();
  return { ok: true, repeat: has.length > 0, code, stops: q.stops.map((s) => ({ name: s.name, item: s.item, total: s.total })), total: q.total };
}


// ---- Stripe test checkout (2026-12-01). Test keys only; refuses a live key. ----
// The order: 1 hold the guest's card for the total (manual capture), 2 confirm every stop, 3 charge once.
// If any stop fails, the hold is cancelled: the guest pays $0 and no stop is kept. Idempotency keys come from the order
// id, so a repeat tap never charges twice. Every Stripe call goes through `stripe(method, path, params, key)`.
// Test keys only until BOOK_ALL_LIVE is exactly 'on'. Then ONLY the live key is accepted (a test key is ignored) and Stripe must
// report livemode true. Either way a key of the wrong kind is refused, so a mix-up can never move real money by accident.
const liveMode = () => process.env.BOOK_ALL_LIVE === 'on';
const stripeKey = () => {
  const live = liveMode();
  const k = String(process.env[live ? 'BOOK_ALL_STRIPE_LIVE_KEY' : 'BOOK_ALL_STRIPE_TEST_KEY'] || '').trim();
  return (live ? /^(sk|rk)_live_/ : /^(sk|rk)_test_/).test(k) ? k : '';
};
const testKey = stripeKey; // older name, still used by server.js
function stripeCaller(fetchImpl = fetch) {
  return async (method, path, params, idem) => {
    const key = stripeKey();
    if (!key) throw Object.assign(new Error('Stripe key not set'), { code: 'no_key' });
    const headers = { Authorization: `Bearer ${key}` };
    if (idem) headers['Idempotency-Key'] = idem;
    const r = await fetchImpl(`https://api.stripe.com/v1/${path}`, { method, headers, body: params ? new URLSearchParams(params) : undefined, signal: AbortSignal.timeout(20000) });
    const d = await r.json();
    if (!r.ok) throw Object.assign(new Error((d.error && d.error.message) || 'Stripe error'), { code: (d.error && (d.error.decline_code || d.error.code)) || r.status });
    return d;
  };
}
const TEST_CARDS = { approve: 'pm_card_visa', decline: 'pm_card_chargeDeclined' };
// Real card entry (2026-12-02). The guest types a card into Stripe's own Payment Element (the card number never touches our
// server). Test mode only for now: needs the test secret key AND a pk_test_ publishable key (public, safe in the page).
const publishableKey = () => { const k = String(process.env.BOOK_ALL_STRIPE_PUBLISHABLE_KEY || '').trim(); return stripeKey() && (liveMode() ? /^pk_live_[A-Za-z0-9]+$/ : /^pk_test_[A-Za-z0-9]+$/).test(k) ? k : ''; };
// The page that shows the card form may load Stripe.js and talk to Stripe, nothing else new.
// Apple Pay / Google Pay buttons (2026-12-03) are Stripe frames too, served from js.stripe.com subdomains.
const stripeCsp = (csp) => String(csp).replace("script-src 'self'", "script-src 'self' https://js.stripe.com https://*.js.stripe.com").replace("frame-src 'self'", "frame-src 'self' https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com").replace("connect-src 'self'", "connect-src 'self' https://api.stripe.com");

const validOrder = (orderId, date) => /^[a-f0-9-]{36}$/i.test(String(orderId || '')) && /^\d{4}-\d{2}-\d{2}$/.test(String(date || ''));
const alreadyPaid = (db, q, orderId) => { const prior = db.prepare('SELECT ref, status FROM banker_bookings WHERE ref LIKE ?').all(`PAY-${orderId}-%`); return prior.length ? { ok: true, repeat: true, code: codeFor(orderId), total: q.total, charged: q.total } : null; };

// Test-card path (the admin demo buttons): holds Stripe's built-in test card, then finishes like a typed card.
async function checkout(db, q, { orderId, date, scenario = 'approve', failStop = -1, lang = 'en' }, stripe) {
  if (!validOrder(orderId, date) || !TEST_CARDS[scenario] || liveMode()) return { ok: false, error: 'invalid' }; // Stripe's test cards never run against a live key
  if (!q.stops.length) return { ok: false, error: 'nothing' };
  const prior = alreadyPaid(db, q, orderId); if (prior) return prior;
  let pi;
  try {
    pi = await stripe('POST', 'payment_intents', { amount: String(q.total), currency: 'cad', capture_method: 'manual', confirm: 'true', payment_method: TEST_CARDS[scenario],
      'automatic_payment_methods[enabled]': 'true', 'automatic_payment_methods[allow_redirects]': 'never', 'metadata[book_all_order]': orderId, description: `Book All test order ${codeFor(orderId)}` }, `${orderId}-hold`);
  } catch (e) { return { ok: false, error: /declin|card_|insufficient|expired|incorrect_cvc/i.test(String(e.code)) ? 'card_declined' : 'payment_setup', charged: 0 }; }
  return finishCheckout(db, q, { orderId, date, failStop, lang }, stripe, pi);
}

// Typed-card path, step 1: an empty payment (manual capture) the page fills in with the guest's card via Stripe.js.
async function createIntent(db, q, { orderId, date }, stripe) {
  if (!validOrder(orderId, date)) return { ok: false, error: 'invalid' };
  if (!q.stops.length) return { ok: false, error: 'nothing' };
  const prior = alreadyPaid(db, q, orderId); if (prior) return prior;
  try {
    const pi = await stripe('POST', 'payment_intents', { amount: String(q.total), currency: 'cad', capture_method: 'manual', 'automatic_payment_methods[enabled]': 'true', 'automatic_payment_methods[allow_redirects]': 'never', // which methods show is set in the Stripe Dashboard (this account refuses payment_method_types)
      'metadata[book_all_order]': orderId, description: `Book All order ${codeFor(orderId)}` }, `${orderId}-intent`);
    return { ok: true, clientSecret: pi.client_secret, intentId: pi.id, total: q.total };
  } catch (e) { console.error('Book All intent', e.code, e.message); return { ok: false, error: 'payment_setup' }; }
}

// Typed-card path, step 2: the guest's card is on hold. Check it is OUR payment for THIS order and the price we quote now, then
// confirm the stops and charge once (same finish as the test-card path).
async function completeCheckout(db, q, { orderId, date, intentId, failStop = -1, lang = 'en' }, stripe) {
  if (!validOrder(orderId, date) || !/^pi_[A-Za-z0-9]+$/.test(String(intentId || ''))) return { ok: false, error: 'invalid' };
  if (!q.stops.length) return { ok: false, error: 'nothing' };
  const prior = alreadyPaid(db, q, orderId); if (prior) return prior;
  let pi;
  try { pi = await stripe('GET', `payment_intents/${intentId}`); } catch (e) { return { ok: false, error: 'payment_setup', charged: 0 }; }
  const release = () => stripe('POST', `payment_intents/${pi.id}/cancel`, null, `${orderId}-cancel`).catch(() => {});
  if (!pi.metadata || pi.metadata.book_all_order !== orderId || pi.amount !== q.total || pi.currency !== 'cad') { await release(); return { ok: false, error: 'mismatch', charged: 0 }; }
  if (pi.status !== 'requires_capture') { if (pi.status !== 'canceled') await release(); return { ok: false, error: 'card_declined', charged: 0 }; }
  return finishCheckout(db, q, { orderId, date, failStop, lang }, stripe, pi);
}

async function finishCheckout(db, q, { orderId, date, failStop = -1, lang = 'en' }, stripe, pi) {
  if (pi.livemode !== liveMode() || pi.status !== 'requires_capture') { await stripe('POST', `payment_intents/${pi.id}/cancel`, null, `${orderId}-cancel`).catch(() => {}); return { ok: false, error: 'hold_failed', charged: 0 }; }
  if (!reserveSeats(db, orderId, q.stops)) { await stripe('POST', `payment_intents/${pi.id}/cancel`, null, `${orderId}-cancel`).catch(() => {}); return { ok: false, error: 'sold_out', charged: 0 }; }
  // Confirm each stop. Today a stop "confirms" when the business is still open that day (the practice check); the real
  // business confirmation plugs in here. failStop lets the test page show a stop failing.
  const confirmed = [];
  for (const [i, s] of q.stops.entries()) {
    if (i === failStop) { releaseSeats(db, orderId); await stripe('POST', `payment_intents/${pi.id}/cancel`, null, `${orderId}-cancel`); return { ok: false, error: 'stop_failed', failed: s.name, released: confirmed.map((c) => c.name), charged: 0 }; }
    confirmed.push(s);
  }
  let cap;
  try { cap = await stripe('POST', `payment_intents/${pi.id}/capture`, null, `${orderId}-capture`); } catch (e) { releaseSeats(db, orderId); throw e; }
  if (cap.status !== 'succeeded' || cap.amount_received !== q.total) { releaseSeats(db, orderId); return { ok: false, error: 'capture_failed', charged: cap.amount_received || 0 }; }
  // Real booking lines (practice 0) only when live AND not the admin demo stops; everything else stays a practice line.
  const real = liveMode() && !q.demo;
  const ins = db.prepare("INSERT INTO banker_bookings (site, business, method, visit_date, guest_cents, rate_bp, status, practice, ref) VALUES (?, ?, 'direct', ?, ?, 1500, 'confirmed', ?, ?)");
  confirmed.forEach((s, i) => ins.run(s.site, real ? s.name : `Test: ${s.name}`, date, s.total, real ? 0 : 1, `PAY-${orderId}-${i}`));
  const cancelToken = saveOrder(db, { orderId, payment: pi.id, date, guests: q.guests || 1, stops: confirmed, lang });
  return { ok: true, code: codeFor(orderId), total: q.total, charged: cap.amount_received, payment: pi.id, cancelToken };
}

// ---- Guest cancellations (2026-12-01) ----
// Each paid order gets a secret cancel link. Each stop keeps the business's free-cancellation window (hours before the
// visit day starts, Pacific time). Cancelling refunds every stop still inside its window through Stripe (one refund per
// stop, idempotent), marks those Banker lines refunded, and tells each business. Stops past their window are kept.
function ensureOrders(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS book_all_orders (order_id TEXT PRIMARY KEY, token TEXT NOT NULL UNIQUE, payment_id TEXT NOT NULL, visit_date TEXT NOT NULL,
    guests INTEGER NOT NULL, stops TEXT NOT NULL, cancelled TEXT NOT NULL DEFAULT '[]', created_at TEXT DEFAULT CURRENT_TIMESTAMP);`);
  // The guest's language (2026-12-01), so the cancel page and emails match the page they booked on.
  if (!db.prepare('PRAGMA table_info(book_all_orders)').all().some((c) => c.name === 'lang')) db.exec("ALTER TABLE book_all_orders ADD COLUMN lang TEXT NOT NULL DEFAULT 'en'");
  // The guest's email, kept only to send the day-before reminder; it's wiped once the visit day has passed (2026-12-02).
  if (!db.prepare('PRAGMA table_info(book_all_orders)').all().some((c) => c.name === 'email')) db.exec('ALTER TABLE book_all_orders ADD COLUMN email TEXT');
}
function saveOrder(db, { orderId, payment, date, guests, stops, lang = 'en' }) {
  ensureOrders(db);
  const token = crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT OR IGNORE INTO book_all_orders (order_id, token, payment_id, visit_date, guests, lang, stops) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(orderId, token, payment, date, guests, lang === 'fr' ? 'fr' : 'en', JSON.stringify(stops.map((s) => ({ id: s.id, name: s.name, site: s.site, item: s.item, total: s.total, cancelHours: s.cancelHours == null ? 48 : s.cancelHours, ...(s.ticketId ? { ticket: true, ticketId: s.ticketId, qty: s.qty || null, time: s.time || '' } : {}) }))));
  return db.prepare('SELECT token FROM book_all_orders WHERE order_id = ?').get(orderId).token;
}
const dayStart = (date) => Date.parse(`${date}T08:00:00Z`); // midnight Pacific (standard time)
function cancelInfo(db, token, now = Date.now()) {
  ensureOrders(db);
  if (!/^[a-f0-9]{48}$/.test(String(token || ''))) return null;
  const o = db.prepare('SELECT * FROM book_all_orders WHERE token = ?').get(token);
  if (!o) return null;
  const done = new Set(JSON.parse(o.cancelled));
  const stops = JSON.parse(o.stops).map((s, i) => {
    const until = dayStart(o.visit_date) - s.cancelHours * 3600e3;
    return { ...s, i, cancelled: done.has(i), until: new Date(until).toISOString(), refundable: !done.has(i) && s.cancelHours > 0 && now <= until };
  });
  return { orderId: o.order_id, door: require('./door').doorCode(o.token), lang: o.lang === 'fr' ? 'fr' : 'en', code: codeFor(o.order_id), date: o.visit_date, guests: o.guests, payment: o.payment_id, stops, refund: stops.filter((s) => s.refundable).reduce((a, s) => a + s.total, 0) };
}
// One stop's refund. A single-payer order refunds its one payment; a split-pay group ("group:<id>", trip-split.js) refunds
// each payer their own part, back to their own card. True when the whole stop is refunded.
async function refundStop(db, orderId, payment, i, amount, stripe) {
  if (String(payment).startsWith('group:')) return require('./trip-split').refundStop(db, { orderId }, i, amount, stripe);
  try {
    const r = await stripe('POST', 'refunds', { payment_intent: payment, amount: String(amount), 'metadata[book_all_order]': orderId, 'metadata[stop]': String(i) }, `${orderId}-refund-${i}`);
    return r.object === 'refund' && /^re_/.test(String(r.id)) && ['succeeded', 'pending'].includes(r.status); // refund objects carry no livemode; the mode is enforced by the key (sk_test_ before launch, sk_live_ after)
  } catch (e) { return false; }
}
async function cancelOrder(db, token, stripe, { now = Date.now(), notify } = {}) {
  const info = cancelInfo(db, token, now);
  if (!info) return { ok: false, error: 'not_found' };
  const todo = info.stops.filter((s) => s.refundable);
  if (!todo.length) return { ok: false, error: info.stops.every((s) => s.cancelled) ? 'already' : 'outside_window', info };
  const refunded = [];
  for (const s of todo) {
    if (!(await refundStop(db, info.orderId, info.payment, s.i, s.total, stripe))) continue;
    const row = db.prepare('SELECT cancelled FROM book_all_orders WHERE order_id = ?').get(info.orderId);
    const list = JSON.parse(row.cancelled); if (!list.includes(s.i)) list.push(s.i);
    db.prepare('UPDATE book_all_orders SET cancelled = ? WHERE order_id = ?').run(JSON.stringify(list), info.orderId);
    db.prepare("UPDATE banker_bookings SET status = 'refunded' WHERE ref = ? AND status IN ('confirmed', 'visited')").run(`PAY-${info.orderId}-${s.i}`);
    if (s.ticketId) releaseSeats(db, info.orderId, s.ticketId);
    refunded.push(s);
  }
  if (!refunded.length) return { ok: false, error: 'refund_failed', info };
  if (notify) { try { await notify(info, refunded); } catch (e) { /* the refund stands even if an email fails */ } }
  return { ok: true, refunded: refunded.map((s) => s.name), amount: refunded.reduce((a, s) => a + s.total, 0), kept: info.stops.filter((s) => !s.refundable && !s.cancelled).map((s) => s.name) };
}
// The organizer cancels an event (2026-12-02): the ticket comes off sale first (no new sales), then every ticket is refunded in
// full whatever its cancel window, seats are released, Banker lines are marked refunded and each guest is emailed. Refund keys match
// the guest's own cancel so a ticket is never refunded twice. If a refund fails nothing is lost: run it again.
async function cancelEvent(db, ticketId, stripe, { notify } = {}) {
  ensureOrders(db); require('./tickets').ensure(db);
  db.prepare('UPDATE book_all_tickets SET active = 0 WHERE id = ?').run(ticketId);
  const done = []; let failed = 0; let amount = 0;
  for (const o of db.prepare('SELECT order_id FROM book_all_orders').all()) {
    const row0 = db.prepare('SELECT * FROM book_all_orders WHERE order_id = ?').get(o.order_id);
    const stops = JSON.parse(row0.stops);
    for (const [i, s] of stops.entries()) {
      if (s.ticketId !== ticketId) continue;
      if (JSON.parse(db.prepare('SELECT cancelled FROM book_all_orders WHERE order_id = ?').get(o.order_id).cancelled).includes(i)) continue;
      if (!(await refundStop(db, o.order_id, row0.payment_id, i, s.total, stripe))) { failed += 1; continue; }
      const list = JSON.parse(db.prepare('SELECT cancelled FROM book_all_orders WHERE order_id = ?').get(o.order_id).cancelled); list.push(i);
      db.prepare('UPDATE book_all_orders SET cancelled = ? WHERE order_id = ?').run(JSON.stringify(list), o.order_id);
      db.prepare("UPDATE banker_bookings SET status = 'refunded' WHERE ref = ? AND status IN ('confirmed', 'visited')").run(`PAY-${o.order_id}-${i}`);
      releaseSeats(db, o.order_id, ticketId);
      amount += s.total;
      done.push({ order: { orderId: o.order_id, code: codeFor(o.order_id), date: row0.visit_date, guests: row0.guests, lang: row0.lang === 'fr' ? 'fr' : 'en', email: row0.email || null }, stop: s, i });
    }
  }
  if (notify && done.length) { try { await notify(done); } catch (e) { /* the refunds stand even if an email fails */ } }
  return { ok: failed === 0, refunded: done.length, failed, amount };
}
function eventCancelledEmail(order, stop) {
  const fr = order.lang === 'fr';
  if (fr) return { subject: `Événement annulé : ${stop.item} (${order.code})`, text: [`Bonjour,`, ``, `L’organisateur a annulé « ${stop.item} » (${stop.name}) du ${niceDate(order.date, true)}. Nous vous avons remboursé en entier : ${dollars(stop.total, true)}.`, `Le montant devrait apparaître sur votre carte d’ici 5 à 10 jours.`, ``, `Code de réservation : ${order.code}`, ``, `Désolé du changement,`, `Okanagan Roam`].join('\n') };
  return { subject: `Event cancelled: ${stop.item} (${order.code})`, text: [`Hi,`, ``, `The organizer cancelled “${stop.item}” (${stop.name}) on ${niceDate(order.date)}. We refunded you in full: ${dollars(stop.total)}.`, `It should show on your card within 5–10 days.`, ``, `Booking code: ${order.code}`, ``, `Sorry for the change,`, `Okanagan Roam`].join('\n') };
}
// Tell each guest (test inbox only until BOOK_ALL_LIVE). Logged once per ticket; a guest whose email was already wiped gets none.
async function sendEventCancelEmails(db, done, send) {
  ensureEmailLog(db);
  if (!send) return 0;
  let sent = 0;
  for (const d of done) {
    const role = `event-cancel-${d.i}`;
    if (db.prepare('SELECT 1 FROM book_all_emails WHERE order_id = ? AND role = ?').get(d.order.orderId, role)) continue;
    const e = eventCancelledEmail(d.order, d.stop); const to = emailLive() ? d.order.email : testInbox();
    if (!to || !validEmail(to)) { db.prepare('INSERT OR IGNORE INTO book_all_emails (order_id, role, intended, sent_to, subject, status) VALUES (?, ?, ?, ?, ?, ?)').run(d.order.orderId, role, d.order.email, '', e.subject, 'no_address'); continue; }
    const subject = emailLive() ? e.subject : `[TEST] ${e.subject}`;
    const text = emailLive() ? e.text : `TEST: this would have gone to ${d.order.email || '(no address on file)'}.\n\n${e.text}`;
    let status = 'sent';
    try { await send({ to, subject, text, replyTo: 'info@okanaganroam.com' }); sent += 1; } catch (err) { status = 'failed'; }
    db.prepare('INSERT OR IGNORE INTO book_all_emails (order_id, role, intended, sent_to, subject, status) VALUES (?, ?, ?, ?, ?, ?)').run(d.order.orderId, role, d.order.email, to, subject, status);
  }
  return sent;
}
function cancelledEmail(info, stop, lang = 'en') {
  if (lang === 'fr') {
    return { subject: `Annulé : ${stop.item} le ${niceDate(info.date, true)} (${info.code})`,
      text: [`Bonjour l’équipe de ${stop.name},`, ``, `Le visiteur a annulé cette réservation Book All à l’intérieur de votre délai d’annulation gratuite, et nous l’avons remboursé en entier :`, ``,
        `- Quoi : ${stop.item}`, `- Quand : ${niceDate(info.date, true)}`, `- ${stop.ticket ? 'Billets' : 'Personnes'} : ${info.guests}`, `- Remboursé : ${dollars(stop.total, true)}`, `- Code de réservation : ${info.code}`, ``,
        `Rien n’est dû de part et d’autre. La place est de nouveau libre.`, ``, `Merci,`, `Dayton, Okanagan Roam`].join('\n') };
  }
  return { subject: `Cancelled: ${stop.item} on ${niceDate(info.date)} (${info.code})`,
    text: [`Hi ${stop.name} team,`, ``, `The guest cancelled this Book All booking inside your free-cancellation window, so we refunded them in full:`, ``,
      `- What: ${stop.item}`, `- When: ${niceDate(info.date)}`, `- ${stop.ticket ? 'Tickets' : 'Guests'}: ${info.guests}`, `- Refunded: ${dollars(stop.total)}`, `- Booking code: ${info.code}`, ``,
      `Nothing is owed either way. The spot is free again.`, ``, `Thanks,`, `Dayton, Okanagan Roam`].join('\n') };
}
// Tell each business about its cancelled stop (test inbox only until BOOK_ALL_LIVE). Logged once per stop.
async function sendCancelEmails(db, info, stops, send, businessTo, langFor = () => 'en') {
  ensureEmailLog(db);
  if (!send) return 0;
  let sent = 0;
  for (const s of stops) {
    const role = `cancel-${s.i}`;
    if (db.prepare('SELECT 1 FROM book_all_emails WHERE order_id = ? AND role = ?').get(info.orderId, role)) continue;
    const intended = businessTo(s) || null; const e = cancelledEmail(info, s, langFor(s, intended) === 'fr' ? 'fr' : 'en'); const to = emailLive() ? intended : testInbox();
    if (!to || !validEmail(to)) { db.prepare('INSERT OR IGNORE INTO book_all_emails (order_id, role, intended, sent_to, subject, status) VALUES (?, ?, ?, ?, ?, ?)').run(info.orderId, role, intended, '', e.subject, 'no_address'); continue; }
    const subject = emailLive() ? e.subject : `[TEST] ${e.subject}`;
    const text = emailLive() ? e.text : `TEST: this would have gone to ${intended || '(no address on file)'}.\n\n${e.text}`;
    let status = 'sent';
    try { await send({ to, subject, text, replyTo: 'info@okanaganroam.com' }); sent += 1; } catch (err) { status = 'failed'; }
    db.prepare('INSERT OR IGNORE INTO book_all_emails (order_id, role, intended, sent_to, subject, status) VALUES (?, ?, ?, ?, ?, ?)').run(info.orderId, role, intended, to, subject, status);
  }
  return sent;
}
const CANCEL_TEXT = {
  en: { tickets: 'Show your tickets (QR code for the door)', notFoundH: 'Booking not found', notFound: 'This cancel link isn’t valid. Write to info@okanaganroam.com with your booking code.', trip: (d) => `Your ${d} trip`, code: 'Booking code',
    ppl: (n) => `${n} ${n === 1 ? 'person' : 'people'}`, done: 'Cancelled and refunded', until: (d) => `Free to cancel until the end of ${d}`, noRefund: 'Not refundable', past: 'Past the free-cancellation time',
    ok: (a) => `Cancelled. ${a} is on its way back to your card (usually 5–10 days).`, kept: (n) => ` Still booked: ${n}.`, already: 'This booking is already cancelled.',
    outside: 'It’s past the free-cancellation time for every stop, so nothing can be refunded here. Write to info@okanaganroam.com if something went wrong.',
    failed: 'We couldn’t cancel right now. Nothing changed. Please try again or write to info@okanaganroam.com.', btn: (a) => `Cancel and refund ${a}`, stay: 'Stops past their free-cancellation time stay booked.', title: 'Cancel booking', locale: 'en-CA' },
  fr: { notFoundH: 'Réservation introuvable', notFound: 'Ce lien d’annulation n’est pas valide. Écrivez à info@okanaganroam.com avec votre code de réservation.', trip: (d) => `Votre sortie du ${d}`, code: 'Code de réservation',
    ppl: (n) => `${n} personne${n > 1 ? 's' : ''}`, done: 'Annulé et remboursé', until: (d) => `Annulation gratuite jusqu’à la fin du ${d}`, noRefund: 'Non remboursable', past: 'Le délai d’annulation gratuite est passé',
    ok: (a) => `Annulé. ${a} vous sera remboursé sur votre carte (en général 5 à 10 jours).`, kept: (n) => ` Toujours réservé : ${n}.`, already: 'Cette réservation est déjà annulée.',
    outside: 'Le délai d’annulation gratuite est passé pour chaque arrêt, donc rien ne peut être remboursé ici. Écrivez à info@okanaganroam.com en cas de problème.',
    failed: 'Nous n’avons pas pu annuler pour le moment. Rien n’a changé. Réessayez ou écrivez à info@okanaganroam.com.', btn: (a) => `Annuler et rembourser ${a}`, stay: 'Les arrêts dont le délai est passé restent réservés.', tickets: 'Voir vos billets (code QR pour l’entrée)', title: 'Annuler la réservation', locale: 'fr-CA' },
};
function cancelPage(info, { result, lang, calendar = '' } = {}) {
  const L = CANCEL_TEXT[(info && info.lang) || lang] || CANCEL_TEXT.en;
  const fr = L === CANCEL_TEXT.fr;
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // The window closes at midnight Pacific, so show the last full day (no time-zone maths on the server).
  const when = (iso) => new Date(Date.parse(iso) - 864e5).toLocaleDateString(L.locale, { month: 'long', day: 'numeric', timeZone: 'UTC' });
  let body;
  if (!info) body = `<h1>${L.notFoundH}</h1><p>${L.notFound}</p>`;
  else {
    const rows = info.stops.map((s) => `<li><b>${esc(s.name)}</b>: ${esc(s.item)}, ${dollars(s.total, fr)}<br><small>${s.cancelled ? L.done : s.refundable ? esc(L.until(when(s.until))) : s.cancelHours === 0 ? L.noRefund : L.past}</small></li>`).join('');
    const msg = result ? (result.ok ? `<p class="ok">${esc(L.ok(dollars(result.amount, fr)))}${result.kept.length ? esc(L.kept(result.kept.join(', '))) : ''}</p>`
      : `<p class="no">${result.error === 'already' ? L.already : result.error === 'outside_window' ? L.outside : L.failed}</p>`) : '';
    const btn = info.refund > 0 && !(result && result.ok) ? `<form method="post"><button>${esc(L.btn(dollars(info.refund, fr)))}</button></form><p><small>${L.stay}</small></p>` : '';
    const tix = info.door && info.stops.some((s) => s.ticketId && !s.cancelled) ? `<p><a class="tix" href="/t/${info.door}">${L.tickets}</a></p>` : '';
    body = `<h1>${esc(L.trip(niceDate(info.date, fr)))}</h1><p>${L.code} ${esc(info.code)} · ${L.ppl(info.guests)}</p>${msg}${tix}${calendar || ''}<ul>${rows}</ul>${btn}`;
  }
  return `<!doctype html><html lang="${fr ? 'fr' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${L.title}</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:520px;margin:0 auto;padding:20px;color:#1f2a24}ul{padding-left:18px}li{margin:10px 0}button{font:inherit;padding:12px 18px;border:0;border-radius:10px;background:#b4452f;color:#fff;width:100%}.ok{background:#e6f4ea;padding:10px;border-radius:8px}.no{background:#fdecea;padding:10px;border-radius:8px}small{color:#5b6b62}.tix{display:block;text-align:center;font-weight:700;padding:12px;border:2px solid #1f6f43;border-radius:10px;color:#1f6f43;text-decoration:none}${CAL_CSS}</style></head><body>${body}</body></html>`;
}

const codeFor = (orderId) => crypto.createHash('sha256').update(orderId).digest('hex').slice(0, 6).toUpperCase();


// ---- Booking emails (2026-12-01) ----
// The guest gets a confirmation; each business gets "you have a new booking". Until Book All is live (BOOK_ALL_LIVE=on)
// EVERY email goes only to the test inbox (BOOK_ALL_EMAIL_TEST_TO, default info@okanaganroam.com) with [TEST] and a line
// saying who it would have gone to. Each email is logged once per order, so a repeat tap never sends twice.
const emailLive = () => String(process.env.BOOK_ALL_LIVE || '').toLowerCase() === 'on';
const testInbox = () => String(process.env.BOOK_ALL_EMAIL_TEST_TO || 'info@okanaganroam.com').trim();
const validEmail = (e) => /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[a-z]{2,}$/i.test(String(e || '').trim());
// French Canadian writes money as “50 $” / “12,50 $” (non-breaking space), English as “$50”.
const dollars = (c, fr = false) => { const n = (c / 100).toFixed(c % 100 ? 2 : 0); return fr ? `${n.replace('.', ',')}\u00a0$` : '$' + n; };
const niceDate = (d, fr = false) => new Date(d + 'T12:00:00Z').toLocaleDateString(fr ? 'fr-CA' : 'en-CA', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
function ensureEmailLog(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS book_all_emails (order_id TEXT NOT NULL, role TEXT NOT NULL, intended TEXT, sent_to TEXT NOT NULL, subject TEXT NOT NULL,
    status TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (order_id, role));`);
}
function guestEmail(order) {
  const fr = order.lang === 'fr';
  const ppl = (n) => (fr ? `${n} personne${n > 1 ? 's' : ''}` : `${n} ${n === 1 ? 'person' : 'people'}`);
  const tix = (n) => (fr ? `${n} billet${n > 1 ? 's' : ''}` : `${n} ticket${n === 1 ? '' : 's'}`);
  const lines = order.stops.map((s) => `- ${s.name}: ${s.item}${s.ticket && s.time ? ` (${s.time})` : ''}, ${s.ticket ? tix(order.guests) : ppl(order.guests)}, ${dollars(s.total, fr)} (${policyLine(s.cancelHours, fr).toLowerCase()})`);
  const day = niceDate(order.date, fr);
  if (fr) {
    return { subject: `C’est réservé : votre sortie du ${day} (${order.code})`,
      text: [`Bonjour,`, ``, `C’est réservé pour le ${day}. Voici tout au même endroit :`, ``, ...lines, ``, `Total payé : ${dollars(order.total, true)}`, `Code de réservation : ${order.code}`, ``,
        ...(order.ticketUrl ? [`Vos billets (montrez le code QR à l’entrée) : ${order.ticketUrl}`, ``] : []),
        ...(order.calendarUrl ? [`Ajoutez-le à votre calendrier : ${order.calendarUrl}`, ``] : []),
        ...(order.bookingsUrl ? [`Toutes vos réservations au même endroit : ${order.bookingsUrl}`, ``] : []),
        ...(order.cancelUrl ? [`Besoin d’annuler? Utilisez ce lien : ${order.cancelUrl}`, `Le délai d’annulation gratuite de chaque arrêt s’applique; avant ce délai, vous êtes remboursé en entier.`, `Politique de remboursement : ${String(order.cancelUrl).replace(/\/book-all\/cancel\/.*$/, '')}/fr/book-all/refunds`, ``] : []),
        `Un changement? Répondez à ce courriel ou écrivez à info@okanaganroam.com avec votre code de réservation.`, ``, `Bonne journée,`, `Okanagan Roam`].join('\n') };
  }
  return { subject: `You’re booked: your ${day} trip (${order.code})`,
    text: [`Hi,`, ``, `You’re booked for ${day}. Here’s everything in one place:`, ``, ...lines, ``, `Total paid: ${dollars(order.total)}`, `Booking code: ${order.code}`, ``,
      ...(order.ticketUrl ? [`Your tickets (show the QR code at the door): ${order.ticketUrl}`, ``] : []),
      ...(order.calendarUrl ? [`Add it to your calendar: ${order.calendarUrl}`, ``] : []),
      ...(order.bookingsUrl ? [`Everything you booked, in one place: ${order.bookingsUrl}`, ``] : []),
      ...(order.cancelUrl ? [`Need to cancel? Use this link: ${order.cancelUrl}`, `Each stop’s own free-cancellation time applies; inside it you get a full refund.`, `Refund policy: ${String(order.cancelUrl).replace(/\/book-all\/cancel\/.*$/, '')}/book-all/refunds`, ``] : []),
      `Need to change something? Reply to this email or write to info@okanaganroam.com with your booking code.`, ``, `Enjoy your day,`, `Okanagan Roam`].join('\n') };
}
function businessEmail(order, stop, lang = 'en') {
  const share = stop.total - Math.round(stop.total * 0.15);
  if (lang === 'fr') {
    return { subject: `Nouvelle réservation : ${stop.item} le ${niceDate(order.date, true)} (${order.code})`,
      text: [`Bonjour l’équipe de ${stop.name},`, ``, `Vous avez une nouvelle réservation Book All :`, ``, `- Quoi : ${stop.item}`, `- Quand : ${niceDate(order.date, true)}`, `- ${stop.ticket ? 'Billets' : 'Personnes'} : ${order.guests}`,
        `- Le visiteur a payé : ${dollars(stop.total, true)}`, `- Votre part (après notre 15 %) : ${dollars(share, true)}, versée dans le paiement hebdomadaire après la visite`, `- Code de réservation : ${order.code}`, ``,
        `Si vous ne pouvez pas accepter cette réservation, répondez à ce courriel tout de suite.`, ``, `Merci,`, `Dayton, Okanagan Roam`].join('\n') };
  }
  return { subject: `New booking: ${stop.item} on ${niceDate(order.date)} (${order.code})`,
    text: [`Hi ${stop.name} team,`, ``, `You have a new Book All booking:`, ``, `- What: ${stop.item}`, `- When: ${niceDate(order.date)}`, `- ${stop.ticket ? 'Tickets' : 'Guests'}: ${order.guests}`,
      `- The guest paid: ${dollars(stop.total)}`, `- Your share (after our 15%): ${dollars(share)}, paid in the weekly payout after the visit`, `- Booking code: ${order.code}`, ``,
      `If you can’t take this booking, reply to this email right away.`, ``, `Thanks,`, `Dayton, Okanagan Roam`].join('\n') };
}
// Day-before reminder to each business (2026-12-02): "tomorrow: 2 guests, Wine tasting, code ABC123". One per stop, only
// for stops still booked, logged once (role remind-<stop>) so the hourly check never repeats it. Test inbox until live.
function reminderEmail(info, stop, lang = 'en') {
  if (lang === 'fr') {
    return { subject: `Demain : ${stop.item}, ${info.guests} ${info.guests > 1 ? 'personnes' : 'personne'} (${info.code})`,
      text: [`Bonjour l’équipe de ${stop.name},`, ``, `Un petit rappel : vous avez une réservation Book All demain.`, ``, `- Quoi : ${stop.item}`, `- Quand : ${niceDate(info.date, true)}`, `- ${stop.ticket ? 'Billets' : 'Personnes'} : ${info.guests}`,
        `- Code de réservation : ${info.code}`, ``, `Si quelque chose a changé de votre côté, répondez à ce courriel tout de suite.`, ``, `Merci,`, `Dayton, ${info.siteName || 'Okanagan Roam'}`].join('\n') };
  }
  return { subject: `Tomorrow: ${stop.item}, ${info.guests} ${info.guests === 1 ? 'guest' : 'guests'} (${info.code})`,
    text: [`Hi ${stop.name} team,`, ``, `A quick reminder: you have a Book All booking tomorrow.`, ``, `- What: ${stop.item}`, `- When: ${niceDate(info.date)}`, `- ${stop.ticket ? 'Tickets' : 'Guests'}: ${info.guests}`,
      `- Booking code: ${info.code}`, ``, `If anything has changed on your side, reply to this email right away.`, ``, `Thanks,`, `Dayton, ${info.siteName || 'Okanagan Roam'}`].join('\n') };
}
function guestReminderEmail(info, cancelUrl, siteName = 'Okanagan Roam', contact = 'info@okanaganroam.com', ticketUrl = '', bookingsUrl = '') {
  const tix = ticketUrl && info.stops.some((s) => s.ticketId && !s.cancelled);
  const fr = info.lang === 'fr';
  const ppl = (n) => (fr ? `${n} personne${n > 1 ? 's' : ''}` : `${n} ${n === 1 ? 'person' : 'people'}`);
  const lines = info.stops.filter((s) => !s.cancelled).map((s) => `- ${s.name}: ${s.item}, ${ppl(info.guests)}`);
  const canCancel = cancelUrl && info.stops.some((s) => s.refundable);
  if (fr) {
    return { subject: `C’est demain : votre sortie du ${niceDate(info.date, true)} (${info.code})`,
      text: [`Bonjour,`, ``, `Un petit rappel : votre sortie, c’est demain, le ${niceDate(info.date, true)}.`, ``, ...lines, ``, `Code de réservation : ${info.code}`, ``,
        ...(tix ? [`Vos billets (montrez le code QR à l’entrée) : ${ticketUrl}`, ``] : []),
        ...(bookingsUrl ? [`Toutes vos réservations au même endroit : ${bookingsUrl}`, ``] : []),
        ...(canCancel ? [`Besoin d’annuler? Les arrêts encore dans leur délai d’annulation gratuite sont remboursés en entier : ${cancelUrl}`, ``] : []),
        `Un changement ou une question? Répondez à ce courriel ou écrivez à ${contact} avec votre code de réservation.`, ``, `Bonne journée,`, siteName].join('\n') };
  }
  return { subject: `Tomorrow: your ${niceDate(info.date)} trip (${info.code})`,
    text: [`Hi,`, ``, `A quick reminder: your trip is tomorrow, ${niceDate(info.date)}.`, ``, ...lines, ``, `Booking code: ${info.code}`, ``,
      ...(tix ? [`Your tickets (show the QR code at the door): ${ticketUrl}`, ``] : []),
      ...(bookingsUrl ? [`Everything you booked, in one place: ${bookingsUrl}`, ``] : []),
      ...(canCancel ? [`Need to cancel? Stops still inside their free-cancellation time are refunded in full: ${cancelUrl}`, ``] : []),
      `Need to change something or have a question? Reply to this email or write to ${contact} with your booking code.`, ``, `Enjoy your day,`, siteName].join('\n') };
}
// "Tomorrow" in Pacific time (the same standard-time midnight the cancel window uses).
const tomorrowPacific = (now = Date.now()) => new Date(now - 8 * 3600e3 + 86400e3).toISOString().slice(0, 10);
// "How was it?" (2026-12-03): the morning after the visit, one short thank-you to the guest with a link to each place's page,
// where they can leave a tip or photo. Sent before the guest's email is wiped (same hourly check), once per order, only for
// stops that weren't cancelled. Test inbox until BOOK_ALL_LIVE. `venueLink(stop)` gives the place's page address or null.
const yesterdayPacific = (now = Date.now()) => new Date(now - 8 * 3600e3 - 86400e3).toISOString().slice(0, 10);
// extra (2026-12-04, trip-feedback.js): { rate: one-tap rating lines, next: { label, url } for the next-season trip,
// again: Book it again link, share: the public "share this day" link (trip-share.js) }.
function thanksEmail(info, links, siteName = 'Okanagan Roam', contact = 'info@okanaganroam.com', extra = {}) {
  const fr = info.lang === 'fr';
  const lines = info.stops.filter((s) => !s.cancelled).map((s) => `- ${s.name}${links[s.i] ? `: ${links[s.i]}` : ''}`);
  const rate = extra.rate && extra.rate.length ? [...extra.rate, ``] : [];
  const next = [...(extra.next ? [fr ? `Vous revenez? Planifiez « ${extra.next.label} » : ${extra.next.url}` : `Coming back? Plan "${extra.next.label}": ${extra.next.url}`] : []), ...(extra.again ? [fr ? `Réserver la même journée à nouveau : ${extra.again}` : `Book the same day again: ${extra.again}`] : []), ...(extra.share ? [fr ? `Partagez votre journée avec vos amis : ${extra.share}` : `Share your day with friends: ${extra.share}`] : [])];
  if (next.length) next.push(``);
  if (fr) return { subject: `Comment était votre sortie du ${niceDate(info.date, true)}?`, text: [`Bonjour,`, ``, `Merci d’avoir réservé avec nous. J’espère que votre sortie s’est bien passée!`, ``, ...rate, `Un petit conseil ou une photo aide le prochain visiteur. Voici la page de chaque endroit (la section « conseils des visiteurs » est plus bas) :`, ``, ...lines, ``, ...next, `Un problème? Répondez à ce courriel ou écrivez à ${contact} avec votre code de réservation ${info.code}.`, ``, `Merci,`, siteName].join('\n') };
  return { subject: `How was your ${niceDate(info.date)} trip?`, text: [`Hi,`, ``, `Thanks for booking with us. I hope it went well!`, ``, ...rate, `A quick tip or photo helps the next visitor. Here's each place's page (the visitor tips section is further down):`, ``, ...lines, ``, ...next, `Something go wrong? Reply to this email or write to ${contact} with your booking code ${info.code}.`, ``, `Thanks,`, siteName].join('\n') };
}
async function sendThanks(db, send, { now = Date.now(), siteName = 'Okanagan Roam', contact = 'info@okanaganroam.com', venueLink = () => null, base = '', town = () => '' } = {}) {
  ensureOrders(db); ensureEmailLog(db);
  if (!send) return 0;
  let sent = 0;
  for (const o of db.prepare('SELECT token, email FROM book_all_orders WHERE visit_date = ? AND email IS NOT NULL').all(yesterdayPacific(now))) {
    const info = cancelInfo(db, o.token, now);
    if (!info || !info.stops.some((s) => !s.cancelled) || db.prepare('SELECT 1 FROM book_all_emails WHERE order_id = ? AND role = ?').get(info.orderId, 'thanks-guest')) continue;
    const links = {}; info.stops.forEach((s) => { links[s.i] = venueLink(s, info.lang) || ''; });
    const fb = require('./trip-feedback'); const fr = info.lang === 'fr';
    const e = thanksEmail(info, links, siteName, contact, base ? { rate: fb.rateLines(base, o.token, fr), next: fb.nextTrip(base, info.date, town(info), fr), again: info.stops.some((s) => !s.cancelled && s.id > 0 && !s.ticket && !s.ticketId) ? require('./trip-again').againUrl(base, o.token, fr) : '', share: require('./trip-share').dayShareUrl(base, info, fr) } : {}); const to = emailLive() ? o.email : testInbox();
    const subject = emailLive() ? e.subject : `[TEST] ${e.subject}`; const text = emailLive() ? e.text : `TEST: this would have gone to ${o.email}.\n\n${e.text}`;
    try { await send({ to, subject, text, replyTo: contact }); sent += 1; db.prepare('INSERT OR IGNORE INTO book_all_emails (order_id, role, intended, sent_to, subject, status) VALUES (?, ?, ?, ?, ?, ?)').run(info.orderId, 'thanks-guest', o.email, to, subject, 'sent'); } catch (err) { /* not retried: the address is wiped in this same check */ }
  }
  return sent;
}
async function sendReminders(db, send, businessTo, opts = {}) {
  const { now = Date.now(), langFor = () => 'en', siteName = 'Okanagan Roam', cancelBase = '', contact = 'info@okanaganroam.com', venueLink = () => null } = opts;
  ensureOrders(db); ensureEmailLog(db);
  if (!send) return 0;
  let sent = await sendThanks(db, send, { now, siteName, contact, venueLink, base: cancelBase, town: opts.town || (() => '') });
  db.prepare('UPDATE book_all_orders SET email = NULL WHERE email IS NOT NULL AND visit_date < ?').run(new Date(now - 8 * 3600e3).toISOString().slice(0, 10));
  for (const o of db.prepare('SELECT token, email FROM book_all_orders WHERE visit_date = ?').all(tomorrowPacific(now))) {
    const info = cancelInfo(db, o.token, now);
    if (!info) continue;
    info.siteName = siteName;
    if (o.email && info.stops.some((s) => !s.cancelled) && !db.prepare('SELECT 1 FROM book_all_emails WHERE order_id = ? AND role = ?').get(info.orderId, 'remind-guest')) {
      const e = guestReminderEmail(info, cancelBase ? `${cancelBase}/book-all/cancel/${o.token}` : '', siteName, contact, cancelBase ? `${cancelBase}/t/${info.door}` : '', cancelBase ? `${cancelBase}${info.lang === 'fr' ? '/fr' : ''}/trip/bookings?b=${o.token}` : ''); const to = emailLive() ? o.email : testInbox();
      const subject = emailLive() ? e.subject : `[TEST] ${e.subject}`; const text = emailLive() ? e.text : `TEST: this would have gone to ${o.email}.\n\n${e.text}`;
      try { await send({ to, subject, text, replyTo: contact }); sent += 1; db.prepare('INSERT OR IGNORE INTO book_all_emails (order_id, role, intended, sent_to, subject, status) VALUES (?, ?, ?, ?, ?, ?)').run(info.orderId, 'remind-guest', o.email, to, subject, 'sent'); } catch (err) { /* retried next check */ }
    }
    for (const s of info.stops) {
      const role = `remind-${s.i}`;
      if (s.cancelled || db.prepare('SELECT 1 FROM book_all_emails WHERE order_id = ? AND role = ?').get(info.orderId, role)) continue;
      const intended = businessTo(s) || null; const e = reminderEmail(info, s, langFor(s, intended) === 'fr' ? 'fr' : 'en'); const to = emailLive() ? intended : testInbox();
      if (!to || !validEmail(to)) { db.prepare('INSERT OR IGNORE INTO book_all_emails (order_id, role, intended, sent_to, subject, status) VALUES (?, ?, ?, ?, ?, ?)').run(info.orderId, role, intended, '', e.subject, 'no_address'); continue; }
      const subject = emailLive() ? e.subject : `[TEST] ${e.subject}`;
      const text = emailLive() ? e.text : `TEST: this would have gone to ${intended || '(no address on file)'}.\n\n${e.text}`;
      let status = 'sent';
      try { await send({ to, subject, text, replyTo: 'info@okanaganroam.com' }); sent += 1; } catch (err) { continue; } // not logged: the next hourly check retries
      db.prepare('INSERT OR IGNORE INTO book_all_emails (order_id, role, intended, sent_to, subject, status) VALUES (?, ?, ?, ?, ?, ?)').run(info.orderId, role, intended, to, subject, status);
    }
  }
  return sent;
}
// Morning-of email (2026-12-04): on the visit day from 7 AM Pacific, one short "today" list for the guest: each stop's time,
// address and a directions link, the tickets, and their My bookings link. Once per order (role today-guest), only while
// a stop is still booked; the guest's address is still on file that day (it's wiped the day after). Test inbox until live.
const todayPacific = (now = Date.now()) => new Date(now - 8 * 3600e3).toISOString().slice(0, 10);
function todayEmail(info, { siteName = 'Okanagan Roam', contact = 'info@okanaganroam.com', ticketUrl = '', bookingsUrl = '', place = () => null } = {}) {
  const fr = info.lang === 'fr';
  const live = info.stops.filter((s) => !s.cancelled).sort((a, b) => (minutesOf(a.time) ?? 1e4) - (minutesOf(b.time) ?? 1e4));
  const dirOf = require('./my-bookings').directions;
  const lines = live.flatMap((s) => { const v = place(s); const dir = dirOf(v); return [`- ${s.ticket && s.time ? `${s.time} ` : ''}${s.name}: ${s.item}`, ...(v && v.address ? [`  ${v.address}`] : []), ...(dir ? [`  ${fr ? 'Itinéraire' : 'Directions'}: ${dir}`] : [])]; });
  const tix = ticketUrl && live.some((s) => s.ticketId);
  if (fr) return { subject: `Aujourd’hui : votre sortie (${info.code})`, text: [`Bonjour,`, ``, `C’est aujourd’hui! Voici votre journée :`, ``, ...lines, ``, `Code de réservation : ${info.code}`, ``,
    ...(tix ? [`Vos billets (montrez le code QR à l’entrée) : ${ticketUrl}`, ``] : []), ...(bookingsUrl ? [`Toutes vos réservations : ${bookingsUrl}`, ``] : []),
    `Une question? Répondez à ce courriel ou écrivez à ${contact}.`, ``, `Bonne journée!`, siteName].join('\n') };
  return { subject: `Today: your trip (${info.code})`, text: [`Hi,`, ``, `It’s today! Here’s your day:`, ``, ...lines, ``, `Booking code: ${info.code}`, ``,
    ...(tix ? [`Your tickets (show the QR code at the door): ${ticketUrl}`, ``] : []), ...(bookingsUrl ? [`All your bookings: ${bookingsUrl}`, ``] : []),
    `Questions? Reply to this email or write to ${contact}.`, ``, `Have a great day!`, siteName].join('\n') };
}
// place(stop) -> { name, address, lat, lng } | null
async function sendMorning(db, send, { now = Date.now(), siteName = 'Okanagan Roam', contact = 'info@okanaganroam.com', base = '', place = () => null } = {}) {
  ensureOrders(db); ensureEmailLog(db);
  if (!send) return 0;
  let sent = 0;
  for (const o of db.prepare('SELECT token, email FROM book_all_orders WHERE visit_date = ? AND email IS NOT NULL').all(todayPacific(now))) {
    const info = cancelInfo(db, o.token, now);
    if (!info || !info.stops.some((s) => !s.cancelled) || db.prepare('SELECT 1 FROM book_all_emails WHERE order_id = ? AND role = ?').get(info.orderId, 'today-guest')) continue;
    const e = todayEmail(info, { siteName, contact, place, ticketUrl: base ? `${base}/t/${info.door}` : '', bookingsUrl: base ? `${base}${info.lang === 'fr' ? '/fr' : ''}/trip/bookings?b=${o.token}` : '' });
    const to = emailLive() ? o.email : testInbox();
    const subject = emailLive() ? e.subject : `[TEST] ${e.subject}`; const text = emailLive() ? e.text : `TEST: this would have gone to ${o.email}.\n\n${e.text}`;
    try { await send({ to, subject, text, replyTo: contact }); } catch (err) { continue; } // retried next check
    db.prepare('INSERT OR IGNORE INTO book_all_emails (order_id, role, intended, sent_to, subject, status) VALUES (?, ?, ?, ?, ?, ?)').run(info.orderId, 'today-guest', o.email, to, subject, 'sent');
    sent += 1;
  }
  return sent;
}
// send({ to, subject, text, replyTo }) is the site's email sender. businessTo(stop) gives a business's address or null.
async function sendBookingEmails(db, order, send, businessTo, langFor = () => 'en') {
  ensureEmailLog(db);
  ensureOrders(db);
  if (order.email && validEmail(order.email)) db.prepare('UPDATE book_all_orders SET email = ? WHERE order_id = ?').run(String(order.email).trim(), order.id);
  if (!send) return { sent: 0, skipped: 'no_email_service' };
  const live = emailLive(); const inbox = testInbox();
  const jobs = [{ role: 'guest', intended: order.email || null, ...guestEmail(order) }]
    .concat(order.stops.map((s, i) => { const intended = businessTo(s) || null; return { role: `business-${i}`, intended, ...businessEmail(order, s, langFor(s, intended) === 'fr' ? 'fr' : 'en') }; }));
  let sent = 0;
  for (const j of jobs) {
    if (db.prepare('SELECT 1 FROM book_all_emails WHERE order_id = ? AND role = ?').get(order.id, j.role)) continue; // already sent
    const to = live ? j.intended : inbox;
    if (!to || !validEmail(to)) { db.prepare('INSERT OR IGNORE INTO book_all_emails (order_id, role, intended, sent_to, subject, status) VALUES (?, ?, ?, ?, ?, ?)').run(order.id, j.role, j.intended, '', j.subject, 'no_address'); continue; }
    const subject = live ? j.subject : `[TEST] ${j.subject}`;
    const text = live ? j.text : `TEST: this would have gone to ${j.intended || '(no address on file)'}.\n\n${j.text}`;
    let status = 'sent';
    try { await send({ to, subject, text, replyTo: 'info@okanaganroam.com' }); sent += 1; } catch (e) { status = 'failed'; }
    db.prepare('INSERT OR IGNORE INTO book_all_emails (order_id, role, intended, sent_to, subject, status) VALUES (?, ?, ?, ?, ?, ?)').run(order.id, j.role, j.intended, to, subject, status);
  }
  return { sent };
}

// ---- Add to calendar (2026-12-03) ----
// Every paid booking gets a calendar file at /t/<door code>/calendar.ics (Apple Calendar, Outlook, any phone) and a Google
// Calendar link: one event per stop still booked, timed when the ticket has a time (2 hours), else all day. The door code
// is the same one the ticket QR uses, so the file holds no cancel link (staff scan that code at the door).
function orderByDoor(db, code) {
  if (!/^[a-f0-9]{32}$/.test(String(code || ''))) return null;
  try { require('./door').ensure(db); } catch (e) { return null; }
  const o = db.prepare('SELECT * FROM book_all_orders WHERE door = ?').get(code);
  if (!o) return null;
  const cancelled = new Set(JSON.parse(o.cancelled || '[]'));
  return { orderId: o.order_id, code: codeFor(o.order_id), door: code, date: o.visit_date, guests: o.guests, lang: o.lang === 'fr' ? 'fr' : 'en',
    stops: JSON.parse(o.stops).map((s, i) => ({ ...s, i, cancelled: cancelled.has(i) })) };
}
const minutesOf = (t) => { const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(t || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const nextDay = (d) => new Date(Date.parse(d + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
function stopLine(order, s, fr) {
  const n = order.guests; const who = s.ticket ? (fr ? `${s.qty || n} billet${(s.qty || n) > 1 ? 's' : ''}` : `${s.qty || n} ticket${(s.qty || n) === 1 ? '' : 's'}`) : (fr ? `${n} personne${n > 1 ? 's' : ''}` : `${n} ${n === 1 ? 'person' : 'people'}`);
  return `${s.item}, ${who}`;
}
function bookingIcs(order, { origin = '', brand = 'Okanagan Roam', place = () => '' } = {}) {
  const C = require('./trip-calendar');
  const fr = order.lang === 'fr'; const host = String(origin).replace(/^https?:\/\//, '').replace(/\/$/, '') || 'roam';
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ticketUrl = origin && order.stops.some((s) => s.ticketId && !s.cancelled) ? `${String(origin).replace(/\/$/, '')}/t/${order.door}` : '';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${C.icsText(brand)}//Book All//EN`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-TIMEZONE:America/Vancouver', ...C.VTIMEZONE];
  for (const s of order.stops.filter((x) => !x.cancelled)) {
    const start = s.ticket ? minutesOf(s.time) : null; const where = C.cleanText(place(s), 200);
    const desc = [stopLine(order, s, fr), `${fr ? 'Code de réservation :' : 'Booking code:'} ${order.code}`, ticketUrl && s.ticketId ? `${fr ? 'Vos billets :' : 'Your tickets:'} ${ticketUrl}` : '', `${brand} Book All`].filter(Boolean).join('\n');
    lines.push('BEGIN:VEVENT', `UID:${order.orderId}-${s.i}@${host}`, `DTSTAMP:${stamp}`,
      ...(start == null ? [`DTSTART;VALUE=DATE:${order.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${nextDay(order.date).replace(/-/g, '')}`, 'TRANSP:TRANSPARENT']
        : [`DTSTART;TZID=America/Vancouver:${C.localStamp(order.date, start)}`, `DTEND;TZID=America/Vancouver:${C.localStamp(order.date, start + 120)}`, 'TRANSP:OPAQUE']),
      `SUMMARY:${C.icsText(`${s.name}: ${s.item}`)}`, ...(where ? [`LOCATION:${C.icsText(where)}`] : []), `DESCRIPTION:${C.icsText(desc)}`, ...(ticketUrl && s.ticketId ? [`URL:${ticketUrl}`] : []), 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(C.fold).join('\r\n') + '\r\n';
}
// One Google Calendar event for the day (Google's link can't hold several), listing every stop still booked.
function googleCalendarUrl(order, { brand = 'Okanagan Roam', place = () => '' } = {}) {
  const fr = order.lang === 'fr'; const live = order.stops.filter((s) => !s.cancelled);
  if (!live.length) return '';
  const one = live.length === 1 ? live[0] : null; const start = one && one.ticket ? minutesOf(one.time) : null;
  const ymd = order.date.replace(/-/g, '');
  const p = (n) => String(n).padStart(2, '0'); const at = (m) => `${ymd}T${p(Math.floor(m / 60) % 24)}${p(m % 60)}00`;
  const dates = start == null ? `${ymd}/${nextDay(order.date).replace(/-/g, '')}` : `${at(start)}/${at(Math.min(start + 120, 1439))}`;
  const text = one ? `${one.name}: ${one.item}` : (fr ? `Votre sortie ${brand} (${order.code})` : `Your ${brand} day (${order.code})`);
  const details = live.map((s) => `- ${s.name}: ${stopLine(order, s, fr)}${s.ticket && s.time ? ` (${s.time})` : ''}`).concat(['', `${fr ? 'Code de réservation :' : 'Booking code:'} ${order.code}`]).join('\n');
  const q = new URLSearchParams({ action: 'TEMPLATE', text, dates, details, ctz: 'America/Vancouver' });
  const where = one ? String(place(one) || '') : ''; if (where) q.set('location', where);
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}
// The two buttons, for the ticket page, the cancel page and the booking confirmation on the trip page.
function calendarButtons(order, opts = {}) {
  const fr = order.lang === 'fr'; const g = googleCalendarUrl(order, opts);
  if (!g) return '';
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<p class="cal"><a class="calb" href="/t/${order.door}/calendar.ics">${fr ? 'Ajouter au calendrier' : 'Add to calendar'}</a> <a class="calb" href="${esc(g)}" target="_blank" rel="noopener">Google Calendar</a></p>`;
}
const CAL_CSS = '.cal{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.calb{flex:1;min-width:140px;text-align:center;padding:12px;border:2px solid #1b303c;border-radius:10px;color:#1b303c;font-weight:700;text-decoration:none}';

// The script added to /trip when switched on. Plain strings only, so it is safe to inline.
function clientScript(fr, { demo = false, api = '/api/trip/book-all/' } = {}) {
  const T = fr
    ? { terms: 'Conditions de Tout réserver', refunds: 'Politique de remboursement', split: 'Partager avec des amis', splitNote: 'Chacun paie sa part ({m} par personne). Rien n’est facturé tant que tout le monde n’a pas payé.', splitClose: 'C’est trop proche de la sortie pour partager. Payez pour tout le monde à la place.', soldOut: 'Les dernières places viennent de partir.', later: 'Les billets pour {n} sont pour le', pickDay: 'Choisir ce jour', h: 'Tout réserver', p: 'Ces arrêts se réservent en un seul paiement :', for: 'pour', btn: 'Tout réserver', test: 'Mode essai : rien n’est réservé ni facturé.', ok: 'Réservé (essai)', email: 'Courriel pour votre confirmation', needEmail: 'Ajoutez votre courriel pour recevoir votre confirmation.', emailed: 'Confirmation envoyée.', pay: 'Payer et tout réserver', testPay: 'Mode test : carte de test Stripe, aucun vrai paiement.', tryDecline: 'Essai : la carte est refusée', tryStop: 'Essai : un arrêt ne confirme pas', paid: 'Payé et réservé (test)', charged: 'débité', nothing: 'Rien n’a été réservé.', declined: 'La carte a été refusée.', couldnt: 'n’a pas pu confirmer, la retenue a été annulée.', wrong: 'Un problème est survenu.', zero: 'Vous payez 0 $.', cardNote: 'Mode test : utilisez la carte 4242 4242 4242 4242, une date future et un CVC quelconque. Aucun vrai paiement.', cardWait: 'Paiement en cours…', cardPay: 'Payer et tout réserver', day: 'Date', closed: 'Pas disponible ce jour-là :', cal: 'Ajouter au calendrier', tickets: 'Vos billets', orCard: 'ou payez par carte', already: 'Déjà réservé et payé :', mine: 'Toutes mes réservations' }
    : { terms: 'Book All terms', refunds: 'Refund policy', split: 'Split with friends', splitNote: 'Everyone pays their own share ({m} each). Nobody is charged until everyone has paid.', splitClose: 'It’s too close to the trip to split. Pay for everyone instead.', soldOut: 'The last seats just went.', later: 'Tickets for {n} are on', pickDay: 'Book that day', h: 'Book All', p: 'These stops can be booked in one checkout:', for: 'for', btn: 'Book All', test: 'Practice mode: nothing is booked or charged.', ok: 'Booked (practice)', email: 'Email for your confirmation', needEmail: 'Add your email so we can send your confirmation.', emailed: 'Confirmation sent.', pay: 'Pay & Book All', testPay: 'Test mode: Stripe test card, no real money.', tryDecline: 'Try it: the card declines', tryStop: 'Try it: a stop can’t confirm', paid: 'Paid and booked (test)', charged: 'charged', nothing: 'Nothing was booked.', declined: 'The card was declined.', couldnt: 'couldn’t confirm, so the hold was cancelled.', wrong: 'Something went wrong.', zero: 'You pay $0.', cardNote: 'Test mode: use card 4242 4242 4242 4242, any future date, any CVC. No real money.', cardWait: 'Processing…', cardPay: 'Pay & Book All', day: 'Date', closed: 'Not available that day:', cal: 'Add to calendar', tickets: 'Your tickets', orCard: 'or pay with card', already: 'Already booked and paid:', mine: 'All my bookings' };
  return `<script>(function(){
  var T=${JSON.stringify(T)};var DEMO=${demo ? 'true' : 'false'};var API=${JSON.stringify(api)};var el=document.getElementById('t3Result');if(!el)return;var busy=false,last='',guests=2,res=null,email='',day=new Date(Date.now()+864e5).toISOString().slice(0,10);
  function money(c){var n=(c/100).toFixed(c%100?2:0);return ${fr ? "n.replace('.',',')+'\\u00a0$'" : "'$'+n"}}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function evs(){return Array.prototype.map.call(el.querySelectorAll('.v4-days [data-trip-ref^="event:"], .v4-days li.tw-event[data-event-id]'),function(n){return Number(n.getAttribute('data-event-id')||(n.getAttribute('data-trip-ref')||'').slice(6))}).filter(function(n,i,a){return n&&a.indexOf(n)===i}).slice(0,20)}
  var PK='roam:bookall:paid',GK='roam:guest',lastQ=null;
  function guest(){try{var g=JSON.parse(localStorage.getItem(GK)||'{}');return g&&typeof g==='object'?g:{}}catch(e){return{}}}
  function keepEmail(v){v=String(v||'').trim();if(!/^[^\\s@]+@[^\\s@]+\\.[a-z]{2,}$/i.test(v))return;try{var g=guest();g.email=v;localStorage.setItem(GK,JSON.stringify(g))}catch(e){}}
  email=guest().email||'';
  function paidAll(){try{var a=JSON.parse(localStorage.getItem(PK)||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}}
  function paidFor(d){return paidAll().filter(function(p){return p&&p.date===d&&p.code})}
  function paidIds(d){var o={};paidFor(d).forEach(function(p){(p.ids||[]).forEach(function(i){o[i]=1})});return o}
  function remember(r,q){if(!r||!r.ok||!r.charged||!q)return;var ps=q.stops.filter(function(s){return s.id>0});if(!ps.length)return;var a=paidAll().filter(function(p){return p&&p.code!==r.code});
    a.push({date:q.date,code:r.code,ids:ps.map(function(s){return s.id}),names:ps.map(function(s){return s.name}),calendar:r.calendar&&r.calendar.ics||'',tickets:r.tickets||'',manage:/^[a-f0-9]{48}$/.test(r.manage||'')?r.manage:'',at:Date.now()});try{localStorage.setItem(PK,JSON.stringify(a.slice(-12)))}catch(e){}tell(q)}
  var told='';
  function tell(q){var v=q?{date:q.date,total:q.total,stops:q.stops.filter(function(s){return s.id>0}).map(function(s){return{id:s.id,name:s.name}}),paid:paidFor(q.date)}:{date:day,total:0,stops:[],paid:paidFor(day)};var k=JSON.stringify(v);if(k===told)return;told=k;window.roamBookAll=v;try{document.dispatchEvent(new CustomEvent('roam:bookall'))}catch(e){}}
  function ids(){var paid=paidIds(day);return Array.prototype.map.call(el.querySelectorAll('.v4-days [data-venue-id]'),function(n){return Number(n.getAttribute('data-venue-id'))}).filter(function(n,i,a){return n&&a.indexOf(n)===i&&!paid[n]})}
  function card(q){lastQ=q||null;tell(q||null);var c=document.getElementById('baCard');var pd=paidFor(q?q.date:day);if(!q||(!q.stops.length&&!(q.closed||[]).length&&!(q.elsewhere||[]).length&&!pd.length)){if(c)c.remove();return}
    if(!c){c=document.createElement('section');c.id='baCard';c.className='ba-card';var days=el.querySelector('.v4-days');if(!days)return;days.parentNode.insertBefore(c,days.nextSibling)}
    var paidHtml=pd.map(function(p){return '<p class="ba-ok"><b>'+esc(T.already)+'</b> '+esc((p.names||[]).join(', '))+' · '+esc(p.code)+'</p>'+after(p.calendar?{calendar:{ics:p.calendar},tickets:p.tickets}:{tickets:p.tickets})}).join('');
    if(q.paidOnly){c.innerHTML='<h3>'+esc(T.h)+'</h3>'+paidHtml;return}
    c.innerHTML='<h3>'+esc(T.h)+'</h3>'+pd.map(function(p){return '<p class="ba-ok"><b>'+esc(T.already)+'</b> '+esc((p.names||[]).join(', '))+' · '+esc(p.code)+'</p>'+after(p.calendar?{calendar:{ics:p.calendar},tickets:p.tickets}:{tickets:p.tickets})}).join('')+(q.stops.length?'<p>'+esc(T.p)+'</p>':'')+'<ul>'+q.stops.map(function(s){return '<li><b>'+esc(s.name)+'</b><span>'+esc(s.item)+'</span><em>'+money(s.total)+'</em>'+(s.policy?'<small>'+esc(s.${fr ? 'policyFr' : 'policy'})+'</small>':'')+'</li>'}).join('')+'</ul>'
      +((q.closed||[]).length?'<p class="ba-closed">'+esc(T.closed)+' '+esc(q.closed.join(', '))+'</p>':'')+(q.elsewhere||[]).map(function(x){return '<p class="ba-closed">'+esc(T.later.replace('{n}',x.name))+' '+esc(x.date)+' <button type="button" class="ba-day" data-ba-day="'+esc(x.date)+'">'+esc(T.pickDay)+'</button></p>'}).join('')+'<label>'+esc(T.day)+' <input type="date" id="baDay" value="'+esc(q.date)+'"></label><label>'+esc(T.email)+' <input type="email" id="baEmail" autocomplete="email" inputmode="email" value="'+esc(email)+'" placeholder="you@example.com"></label><label>'+esc(T.for)+' <select id="baGuests">'+[1,2,3,4,5,6,7,8].map(function(n){return '<option'+(n===q.guests?' selected':'')+'>'+n+'</option>'}).join('')+'</select></label>'
      +(q.stops.length&&q.payment==='card'?'<div id="baExpress" class="ba-exp"></div><p class="ba-or" id="baOr" hidden>'+esc(T.orCard)+'</p><div id="baPay" class="ba-pay"></div><p class="ba-note">'+esc(T.cardNote)+'</p>':'')+(q.stops.length?'<p class="ba-note"><a href="${fr ? '/fr' : ''}/book-all/terms" target="_blank" rel="noopener">'+esc(T.terms)+'</a> · <a href="${fr ? '/fr' : ''}/book-all/refunds" target="_blank" rel="noopener">'+esc(T.refunds)+'</a></p>':'')+(q.stops.length?'<button type="button" id="baGo">'+esc(q.payment==='test'?T.pay:T.btn)+' · '+money(q.total)+'</button>'+(q.payment==='card'&&q.guests>1&&!DEMO?'<button type="button" class="ba-alt" id="baSplit">'+esc(T.split)+'</button><p class="ba-note">'+esc(T.splitNote.replace('{m}',money(Math.floor(q.total/q.guests))))+'</p>':'')+(q.payment==='test'?'<button type="button" class="ba-alt" data-s="decline">'+esc(T.tryDecline)+'</button><button type="button" class="ba-alt" data-s="stop">'+esc(T.tryStop)+'</button>':''):'')+(q.payment==='card'?'':'<p class="ba-test">'+esc(q.payment==='test'?T.testPay:T.test)+'</p>')+'<div id="baOut" aria-live="polite">'+(res?res:'')+'</div>';
    Array.prototype.forEach.call(document.querySelectorAll('#baCard [data-ba-day]'),function(b){b.onclick=function(){day=b.getAttribute('data-ba-day');res=null;refresh(true)}});document.getElementById('baGuests').onchange=function(e){guests=Number(e.target.value);res=null;refresh(true)};
    document.getElementById('baDay').onchange=function(e){day=e.target.value;res=null;refresh(true)};document.getElementById('baEmail').oninput=function(e){email=e.target.value};document.getElementById('baEmail').onchange=function(e){keepEmail(e.target.value)};
    var sp=document.getElementById('baSplit');if(sp)sp.onclick=function(){split(q)};var go=document.getElementById('baGo');if(go)go.onclick=function(){if(q.payment==='card')bookCard(q);else book(q.payment==='test'?'approve':null)};if(q.payment==='card')mountCard(q);Array.prototype.forEach.call(document.querySelectorAll('#baCard .ba-alt[data-s]'),function(b){b.onclick=function(){book(b.getAttribute('data-s'))}})}
  function post(u,b){return fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.assign({lang:'${fr ? 'fr' : 'en'}'},b))}).then(function(r){return r.json()})}
  function refresh(force){var list=ids(),ev=evs();var key=list.join(',')+'|'+ev.join(',')+'|'+guests+'|'+day;if(key===last&&!force&&(document.getElementById('baCard')||(!list.length&&!ev.length&&!DEMO)))return;last=key;if(!list.length&&!ev.length&&!DEMO){card(paidFor(day).length?{date:day,stops:[],paidOnly:true}:null);return}
    post(API+'quote',{ids:list,events:ev,guests:guests,date:day,demo:DEMO}).then(card).catch(function(){})}
  var stripeJs=null,elements=null;
  function mountCard(q){var load=function(cb){if(window.Stripe)return cb();var sc=document.createElement('script');sc.src='https://js.stripe.com/v3/';sc.onload=cb;document.head.appendChild(sc)};
    load(function(){var host=document.getElementById('baPay');if(!host||!window.Stripe)return;stripeJs=stripeJs||window.Stripe(q.pk);
      elements=stripeJs.elements({mode:'payment',amount:q.total,currency:'cad',captureMethod:'manual',locale:'${fr ? 'fr' : 'en'}'});elements.create('payment',{wallets:{applePay:'never',googlePay:'never'}}).mount('#baPay');mountExpress(q)})}
  function mountExpress(q){var host=document.getElementById('baExpress');if(!host)return;var ee=stripeJs.elements({mode:'payment',amount:q.total,currency:'cad',captureMethod:'manual',locale:'${fr ? 'fr' : 'en'}'});
    var ece=ee.create('expressCheckout',{buttonType:{applePay:'book',googlePay:'book'},buttonHeight:52,paymentMethods:{applePay:'auto',googlePay:'auto',link:'never',paypal:'never',amazonPay:'never'}});
    ece.on('ready',function(e){var any=e&&e.availablePaymentMethods&&(e.availablePaymentMethods.applePay||e.availablePaymentMethods.googlePay);host.hidden=!any;var o=document.getElementById('baOr');if(o)o.hidden=!any});
    ece.on('click',function(e){if(busy)return;e.resolve({emailRequired:true})});
    ece.on('confirm',function(e){var em=(e.billingDetails&&e.billingDetails.email)||email;if(em){email=em;keepEmail(em);var f=document.getElementById('baEmail');if(f)f.value=em}pay(ee,true,function(){try{e.paymentFailed({reason:'fail'})}catch(x){}})});
    ece.mount('#baExpress')}
  function after(r){var c=r&&r.calendar,b='';if(r&&r.tickets)b+='<a class="ba-calb" href="'+esc(r.tickets)+'">'+esc(T.tickets)+'</a>';if(c&&c.ics)b+='<a class="ba-calb" href="'+esc(c.ics)+'">'+esc(T.cal)+'</a>';if(c&&c.google)b+='<a class="ba-calb" href="'+esc(c.google)+'" target="_blank" rel="noopener">Google Calendar</a>';if(b||(r&&r.manage))b+='<a class="ba-calb" href="${fr ? '/fr' : ''}/trip/bookings">'+esc(T.mine)+'</a>';return b?'<p class="ba-cal">'+b+'</p>':''}
  function unbusy(){busy=false;Array.prototype.forEach.call(document.querySelectorAll('#baCard button'),function(b){b.disabled=false})}
  function showBad(msg){document.getElementById('baOut').innerHTML='<p class="ba-bad"><b>'+esc(T.nothing)+'</b> '+esc(msg)+' '+esc(T.zero)+'</p>'}
  function bookCard(q){if(busy||!elements||!stripeJs)return;pay(elements,false,null)}
  function pay(els,wallet,failed){if(busy||!els||!stripeJs){if(failed)failed();return}
    if(!/^[^\\s@]+@[^\\s@]+\\.[a-z]{2,}$/i.test(email)){if(failed)failed();document.getElementById('baOut').innerHTML='<p class="ba-bad">'+esc(T.needEmail)+'</p>';return}
    busy=true;Array.prototype.forEach.call(document.querySelectorAll('#baCard button'),function(b){b.disabled=true});document.getElementById('baOut').innerHTML='<p>'+esc(T.cardWait)+'</p>';
    var id=(crypto.randomUUID&&crypto.randomUUID())||'00000000-0000-4000-8000-'+String(Date.now()).slice(-12);var body={id:id,ids:ids(),events:evs(),guests:guests,date:day,demo:DEMO,email:email};var intent=null;
    els.submit().then(function(r){if(r.error)throw{msg:r.error.message};return post(API+'intent',body)})
      .then(function(r){if(!r.ok)throw{msg:T.wrong};intent=r;return stripeJs.confirmPayment({elements:els,clientSecret:r.clientSecret,redirect:'if_required',confirmParams:{return_url:location.href}})})
      .then(function(c){if(c.error)throw{msg:c.error.message};return post(API+'complete',Object.assign({intentId:intent.intentId},body))})
      .then(function(r){remember(r,lastQ);document.getElementById('baOut').innerHTML=r.ok?'<p class="ba-ok"><b>'+esc(T.paid)+'</b> · '+esc(r.code)+' · '+esc(T.charged)+' '+money(r.charged)+(r.emailed?' · '+esc(T.emailed):'')+'</p>'+after(r):'<p class="ba-bad"><b>'+esc(T.nothing)+'</b> '+esc(r.error==='card_declined'?T.declined:r.error==='sold_out'?T.soldOut:r.error==='stop_failed'?(r.failed+' '+T.couldnt):T.wrong)+' '+esc(T.zero)+'</p>'})
      .catch(function(e){if(failed)failed();showBad((e&&e.msg)||T.wrong)}).then(unbusy)}
  // Split with friends (trip-split.js): freeze this day as a group, then go to its page to pay your own share and send the link.
  function split(q){if(busy)return;if(!/^[^\\s@]+@[^\\s@]+\\.[a-z]{2,}$/i.test(email)){document.getElementById('baOut').innerHTML='<p class="ba-bad">'+esc(T.needEmail)+'</p>';return}keepEmail(email);busy=true;
    var id=(crypto.randomUUID&&crypto.randomUUID())||'00000000-0000-4000-8000-'+String(Date.now()).slice(-12);
    post(API+'split-start',{id:id,ids:ids(),events:evs(),guests:guests,date:day,email:email}).then(function(r){if(!r.ok)throw r;try{var a=JSON.parse(localStorage.getItem('roam:split')||'[]');a.push({share:r.share,owner:r.owner,date:q.date,at:Date.now()});localStorage.setItem('roam:split',JSON.stringify(a.slice(-12)))}catch(e){}
      location.href='${fr ? '/fr' : ''}/trip/split/'+r.share+'?o='+r.owner}).catch(function(r){busy=false;document.getElementById('baOut').innerHTML='<p class="ba-bad">'+esc(r&&r.error==='too_close'?T.splitClose:T.wrong)+'</p>'})}
  function book(mode){if(busy)return;busy=true;Array.prototype.forEach.call(document.querySelectorAll('#baCard button'),function(b){b.disabled=true});
    var id=(crypto.randomUUID&&crypto.randomUUID())||'00000000-0000-4000-8000-'+String(Date.now()).slice(-12);
    var url=mode?API+'checkout':API+'book';var body={id:id,ids:ids(),events:evs(),guests:guests,date:day,demo:DEMO,email:email};if(mode&&!/^[^\\s@]+@[^\\s@]+\\.[a-z]{2,}$/i.test(email)){busy=false;Array.prototype.forEach.call(document.querySelectorAll('#baCard button'),function(b){b.disabled=false});document.getElementById('baOut').innerHTML='<p class="ba-bad">'+esc(T.needEmail)+'</p>';return}if(mode){body.scenario=mode==='decline'?'decline':'approve';if(mode==='stop')body.failStop=1}
    post(url,body).then(function(r){if(mode)remember(r,lastQ);res=r.ok?'<p class="ba-ok"><b>'+esc(mode?T.paid:T.ok)+'</b> · '+esc(r.code)+(mode?' · '+esc(T.charged)+' '+money(r.charged):'')+(r.emailed?' · '+esc(T.emailed):'')+'</p>'+after(r)
      :'<p class="ba-bad"><b>'+esc(T.nothing)+'</b> '+esc(r.error==='card_declined'?T.declined:r.error==='sold_out'?T.soldOut:r.error==='stop_failed'?(r.failed+' '+T.couldnt):T.wrong)+' '+esc(T.zero)+'</p>';document.getElementById('baOut').innerHTML=res})
      .catch(function(){}).then(function(){busy=false;Array.prototype.forEach.call(document.querySelectorAll('#baCard button'),function(b){b.disabled=false})})}
  new MutationObserver(function(){refresh(false)}).observe(el,{childList:true,subtree:true});refresh(false);
  var st=document.createElement('style');st.textContent='.ba-day{margin-left:8px;border:1px solid #1b303c;background:#fff;color:#1b303c;border-radius:8px;padding:6px 10px;font:inherit;cursor:pointer}.ba-pay{margin:8px 0}.ba-exp{margin:8px 0 4px}.ba-or{text-align:center;color:#5b6b73;font-size:.85rem;margin:6px 0}.ba-cal{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 0}.ba-calb{flex:1;min-width:130px;text-align:center;padding:12px;border:2px solid #1b303c;border-radius:10px;color:#1b303c;font-weight:700;text-decoration:none;background:#fff}.ba-note{font-size:.82rem;color:#5b6b73}.ba-card{background:#fffdf8;border:2px solid #1b303c;border-radius:16px;padding:14px 16px;margin:14px 0}.ba-card h3{margin:0 0 4px;font-size:1.15rem}.ba-card p{margin:0 0 8px}.ba-card ul{list-style:none;margin:0 0 10px;padding:0}.ba-card li{display:grid;grid-template-columns:1fr auto;gap:0 10px;padding:8px 0;border-bottom:1px solid #e4dfd2}.ba-card li span{grid-column:1;color:#5d6b70;font-size:.9rem}.ba-card li small{grid-column:1;color:#2f6b4f;font-size:.82rem}.ba-card li em{grid-row:1/4;grid-column:2;font-style:normal;font-weight:800;align-self:center}.ba-card label{display:flex;align-items:center;gap:8px;font-weight:700;margin:0 0 10px}.ba-card select{font:inherit;min-height:44px;padding:6px 10px;border-radius:9px;border:1px solid #e4dfd2}.ba-alt{width:100%;min-height:44px;margin-top:8px;border:1px solid #e4dfd2;border-radius:12px;background:none;color:#1b303c;font:800 .95rem system-ui,sans-serif;cursor:pointer}#baGo{width:100%;min-height:52px;border:0;border-radius:12px;background:#1b303c;color:#fff;font:800 1.05rem system-ui,sans-serif;cursor:pointer}#baGo:disabled{opacity:.6}.ba-card input[type=email]{font:inherit;min-height:44px;padding:6px 10px;border-radius:9px;border:1px solid #e4dfd2;flex:1;min-width:0}.ba-card input[type=date]{font:inherit;min-height:44px;padding:6px 10px;border-radius:9px;border:1px solid #e4dfd2}.ba-closed{color:#a8460f;font-size:.9rem}.ba-test{color:#5d6b70;font-size:.85rem;margin:8px 0 0}.ba-ok{background:#e1f3e8;color:#1a7a4c;border-radius:10px;padding:10px 12px;margin:10px 0 0}.ba-bad{background:#fbeadd;color:#a8460f;border-radius:10px;padding:10px 12px;margin:10px 0 0}';document.head.appendChild(st);
})();</script>`;
}

// Admin-only demo (2026-12-01): two clearly labelled demo stops, so the checkout can be tested on the live site without
// touching any real business. Only for a signed-in admin with ?bookAllDemo=1.
function demoQuote(guests, date) {
  const g = Number.isInteger(guests) && guests >= 1 && guests <= 12 ? guests : 2;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) ? String(date) : new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const stops = [{ id: -1, name: 'Demo: Lakeside Tasting', site: 'okanagan', item: 'Wine tasting', each: 2500, total: 2500 * g }, { id: -2, name: 'Demo: Valley Cellar Tour', site: 'okanagan', item: 'Cellar tour', each: 4000, total: 4000 * g }].map((s) => withPolicy({ ...s, cancelHours: 48 }));
  return { guests: g, date: day, stops, closed: [], total: stops.reduce((a, s) => a + s.total, 0), demo: true };
}
// Clears the test orders, cancel links and email logs left by practice runs. Refuses once Book All is live, when every order is real.
function clearTestRecords(db) {
  if (emailLive()) return { ok: false, error: 'live' };
  const deleted = {};
  for (const t of ['book_all_orders', 'book_all_emails', 'book_all_statement_emails', 'book_all_ticket_seats', 'book_all_ticket_checkins', 'book_all_groups', 'book_all_shares', 'book_all_share_refunds']) {
    try { deleted[t] = db.prepare(`DELETE FROM ${t}`).run().changes; } catch (e) { deleted[t] = 0; }
  }
  return { ok: true, deleted };
}
module.exports = { refundStop, codeFor, saveOrder, todayEmail, sendMorning, todayPacific, orderByDoor, bookingIcs, googleCalendarUrl, calendarButtons, CAL_CSS, thanksEmail, sendThanks, yesterdayPacific, cancelEvent, eventCancelledEmail, sendEventCancelEmails, reserveSeats, releaseSeats, stripeKey, liveMode, guestReminderEmail, reminderEmail, sendReminders, tomorrowPacific, clearTestRecords, policyLine, cancelInfo, cancelOrder, cancelPage, sendCancelEmails, cancelledEmail, ensureOrders, sendBookingEmails, guestEmail, businessEmail, validEmail, emailLive, ensureEmailLog, demoQuote, enabledFor, quote, bookPractice, clientScript, checkout, createIntent, completeCheckout, publishableKey, stripeCsp, stripeCaller, testKey, TEST_CARDS };
