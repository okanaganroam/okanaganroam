// Book All in Build My Trip (2026-12-01): hidden unless TRIP_BOOK_ALL=on; prices only joined, active businesses;
// a practice booking lands in the Banker once, however many taps. On a throwaway database (git checkout afterwards).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const DB_FILE = path.join(__dirname, '..', 'okanagan.db');
for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
process.env.ENRICHMENT_ADMIN_TOKEN = 'trip-book-all-test-token';
delete process.env.BREVO_API_KEY; delete process.env.TRIP_BOOK_ALL; process.env.TRIP_PLANNER_V3 = 'on';
const app = require('../server.js');
const TBA = require('../trip-book-all');
app.setVenueSubmissionTransport(async () => {});
if (app.setOwnerEmailTransport) app.setOwnerEmailTransport(async () => {});
let srv, base;
test.before(async () => { srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`; });
test.after(() => srv && srv.close());
const mk = (n) => app.createVenue({ name: `Book All Fixture ${n}`, slug: `book-all-fixture-${n}-${Date.now()}`, region: 'kelowna', type: 'winery', latitude: 49.9, longitude: -119.4, rating: 4.5, reviews: 9, address: '1 Main St', phone: '250-555-0100', website: 'https://example.com', description: 'Fixture.' });
const post = (p, b) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify(b) });

test('quote: only joined, active businesses with room for the party', () => {
  const offers = new Map([[1, { venue_id: 1, terms_accepted_at: 'x', paused: 0, items: [{ name: 'Tasting', price_cents: 2500, guests: 8, days: ['thu', 'sat'] }], blocked: [['2027-06-26', '2027-06-26']] }],
    [2, { venue_id: 2, terms_accepted_at: 'x', paused: 1, items: [{ name: 'X', price_cents: 100, guests: 8, days: ['thu', 'sat'] }] }],
    [3, { venue_id: 3, terms_accepted_at: null, paused: 0, items: [{ name: 'X', price_cents: 100, guests: 8, days: ['thu', 'sat'] }] }],
    [4, { venue_id: 4, terms_accepted_at: 'x', paused: 0, items: [{ name: 'Small', price_cents: 100, guests: 2, days: ['thu', 'sat'] }] }]]);
  const v = (id) => ({ id, name: 'V' + id });
  const q = TBA.quote(offers, v, [1, 2, 3, 4, 1, 99], 4, '2027-06-24'); // a Thursday
  assert.deepEqual(q.stops.map((s) => s.id), [1], 'paused, not agreed, too small and unknown are left out; no duplicates');
  assert.equal(q.total, 10000);
  assert.equal(TBA.quote(offers, v, [1], 99, '2027-06-24').guests, 2, 'a silly party size falls back to 2');
  const fri = TBA.quote(offers, v, [1], 2, '2027-06-25');
  assert.deepEqual([fri.stops.length, fri.closed], [0, ['V1']], 'a day it does not run: listed as not available');
  assert.deepEqual(TBA.quote(offers, v, [1], 2, '2027-06-26').closed, ['V1'], 'a blocked Saturday');
  assert.equal(TBA.quote(offers, v, [1], 2, '2027-06-19').stops.length, 1, 'an open Saturday');
});

test('route: hidden when off; when on, quote + practice booking into the Banker, once', async () => {
  const a = mk(1); const b = mk(2);
  const t = app.createOwnerLink(a.id, { reset: true }).url.split('/owner/')[1];
  assert.equal((await post('/api/trip/book-all/quote', { ids: [a.id], guests: 2 })).status, 404, 'switched off');
  const page0 = await fetch(`${base}/trip?v=4`).then((r) => r.text());
  assert.doesNotMatch(page0, /baCard/);
  process.env.TRIP_BOOK_ALL = 'on'; process.env.BOOK_ALL_PORTAL = 'on';
  const form = new URLSearchParams({ name0: 'Wine tasting', price0: '30', minutes0: '60', guests0: '8', sat0: 'on', times0: '12:00', terms: 'on', blocked: '2027-07-03', payout_email: 'pay@shop.example' });
  const saved = await fetch(`${base}/owner/${t}/bookings`, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: base }, body: form.toString() });
  assert.equal(saved.status, 303);
  const page = await fetch(`${base}/trip?v=4`).then((r) => r.text());
  assert.match(page, /baCard/);
  const q = await post('/api/trip/book-all/quote', { ids: [a.id, b.id], guests: 3, date: '2027-06-26' }).then((r) => r.json());
  assert.deepEqual(q.stops.map((s) => [s.id, s.total]), [[a.id, 9000]], 'only the business that joined');
  const blockedQ = await post('/api/trip/book-all/quote', { ids: [a.id], guests: 3, date: '2027-07-03' }).then((r) => r.json());
  assert.deepEqual([blockedQ.stops.length, blockedQ.closed.length], [0, 1], 'the day the owner blocked');
  const id = '5b0c6f0e-1111-4222-8333-444455556666';
  const thu = await post('/api/trip/book-all/book', { id: '5b0c6f0e-9999-4222-8333-444455556666', ids: [a.id], guests: 3, date: '2027-06-24' }).then((r) => r.json());
  assert.equal(thu.ok, false, 'a Thursday it does not run: nothing is booked');
  const r1 = await post('/api/trip/book-all/book', { id, ids: [a.id, b.id], guests: 3, date: '2027-06-26' }).then((r) => r.json());
  assert.equal(r1.ok, true); assert.equal(r1.total, 9000);
  const r2 = await post('/api/trip/book-all/book', { id, ids: [a.id, b.id], guests: 3, date: '2027-06-26' }).then((r) => r.json());
  assert.equal(r2.repeat, true); assert.equal(r2.code, r1.code);
  const banker = await fetch(`${base}/admin/dashboard/banker`).then((r) => r.status);
  assert.equal(banker, 200);
  const other = await fetch(base + '/api/trip/book-all/quote', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' }, body: '{}' });
  assert.equal(other.status, 403);
  delete process.env.TRIP_BOOK_ALL; delete process.env.BOOK_ALL_PORTAL;
});

test('Stripe test checkout: hold, confirm all, charge once; any failure cancels the hold ($0); live keys refused', async () => {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(':memory:'); require('../banker').ensure(db);
  const calls = []; const intents = new Map();
  const fake = async (method, path, params, idem) => {
    calls.push(`${method} ${path.replace(/pi_\w+/, 'pi')}`);
    if (path === 'payment_intents') {
      if (params.payment_method === 'pm_card_chargeDeclined') throw Object.assign(new Error('declined'), { code: 'card_declined' });
      const pi = { id: 'pi_' + intents.size, livemode: false, status: 'requires_capture', amount: Number(params.amount) }; intents.set(pi.id, pi); return pi;
    }
    const [, id, act] = path.split('/'); const pi = intents.get(id);
    if (act === 'cancel') { pi.status = 'canceled'; return pi; }
    if (act === 'capture') { pi.status = 'succeeded'; pi.amount_received = pi.amount; return pi; }
    throw new Error('unexpected ' + path);
  };
  const q = { stops: [{ name: 'A', site: 'okanagan', total: 5000 }, { name: 'B', site: 'okanagan', total: 8000 }], total: 13000 };
  const o = (n) => `11111111-2222-4333-8444-${String(n).padStart(12, '0')}`;
  const ok = await TBA.checkout(db, q, { orderId: o(1), date: '2027-06-26' }, fake);
  assert.deepEqual([ok.ok, ok.charged], [true, 13000]);
  assert.deepEqual(calls, ['POST payment_intents', 'POST payment_intents/pi/capture'], 'hold, then one capture');
  assert.equal(db.prepare("SELECT COUNT(*) n FROM banker_bookings WHERE ref LIKE 'PAY-%'").get().n, 2);
  calls.length = 0;
  const again = await TBA.checkout(db, q, { orderId: o(1), date: '2027-06-26' }, fake);
  assert.equal(again.repeat, true); assert.equal(calls.length, 0, 'a repeat tap never charges again');
  const dec = await TBA.checkout(db, q, { orderId: o(2), date: '2027-06-26', scenario: 'decline' }, fake);
  assert.deepEqual([dec.ok, dec.error, dec.charged], [false, 'card_declined', 0]);
  calls.length = 0;
  const stop = await TBA.checkout(db, q, { orderId: o(3), date: '2027-06-26', failStop: 1 }, fake);
  assert.deepEqual([stop.ok, stop.failed, stop.released, stop.charged], [false, 'B', ['A'], 0]);
  assert.deepEqual(calls, ['POST payment_intents', 'POST payment_intents/pi/cancel'], 'the hold is cancelled, never captured');
  assert.equal(db.prepare("SELECT COUNT(*) n FROM banker_bookings WHERE ref LIKE 'PAY-%'").get().n, 2, 'failed orders add no lines');
  for (const k of ['sk_live_abc', 'rk_live_abc', 'nonsense', '']) { process.env.BOOK_ALL_STRIPE_TEST_KEY = k; assert.equal(TBA.testKey(), '', k); }
  process.env.BOOK_ALL_STRIPE_TEST_KEY = 'sk_test_x'; assert.equal(TBA.testKey(), 'sk_test_x');
  delete process.env.BOOK_ALL_STRIPE_TEST_KEY;
  assert.equal((await TBA.checkout(db, q, { orderId: 'bad', date: '2027-06-26' }, fake)).error, 'invalid');
});

test('Stripe test checkout: a bad key is not shown to the guest as a declined card', async () => {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(':memory:'); require('../banker').ensure(db);
  const broken = async () => { throw Object.assign(new Error('Invalid API Key provided'), { code: 401 }); };
  const r = await TBA.checkout(db, { stops: [{ name: 'A', site: 'okanagan', total: 100 }], total: 100 }, { orderId: '11111111-2222-4333-8444-000000000009', date: '2027-06-26' }, broken);
  assert.deepEqual([r.ok, r.error, r.charged], [false, 'payment_setup', 0]);
});

test('admin demo: two labelled demo stops; ignored for everyone else', async () => {
  const d = TBA.demoQuote(3, '2027-06-26');
  assert.deepEqual(d.stops.map((s) => s.name), ['Demo: Lakeside Tasting', 'Demo: Valley Cellar Tour']);
  assert.equal(d.total, 19500);
  process.env.TRIP_BOOK_ALL = 'on';
  const q = await post('/api/trip/book-all/quote', { ids: [], guests: 2, demo: true }).then((r) => r.json());
  assert.equal(q.stops.length, 0, 'not signed in as admin: no demo stops');
  delete process.env.TRIP_BOOK_ALL;
});

test('admin test page and admin booking calls refuse anyone not signed in', async () => {
  const page = await fetch(`${base}/admin/book-all-test`).then((r) => r.text());
  assert.doesNotMatch(page, /baCard/);
  for (const p of ['quote', 'book', 'checkout']) assert.equal((await post(`/admin/book-all/${p}`, { demo: true, ids: [] })).status, 401, p);
});

test('booking emails: before launch everything goes to the test inbox, marked [TEST]; once per order; live goes to the real people', async () => {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(':memory:');
  const order = { id: '11111111-2222-4333-8444-000000000020', code: 'ABC123', date: '2027-06-26', guests: 2, total: 13000, email: 'guest@example.test',
    stops: [{ id: 5, name: 'Lakeside', item: 'Tasting', total: 5000 }, { id: -1, name: 'Demo: Cellar', item: 'Tour', total: 8000 }] };
  const sent = []; const send = async (m) => { sent.push(m); };
  const bizTo = (s) => (s.id === 5 ? 'owner@lakeside.test' : null);
  delete process.env.BOOK_ALL_LIVE; delete process.env.BOOK_ALL_EMAIL_TEST_TO;
  const r = await TBA.sendBookingEmails(db, order, send, bizTo);
  assert.equal(r.sent, 3);
  assert.ok(sent.every((m) => m.to === 'info@okanaganroam.com' && m.subject.startsWith('[TEST] ')), 'test inbox only');
  assert.match(sent[0].text, /would have gone to guest@example\.test/);
  assert.match(sent[0].text, /Total paid: \$130/);
  assert.match(sent[1].text, /would have gone to owner@lakeside\.test/);
  assert.match(sent[1].text, /Your share \(after our 15%\): \$42\.50/);
  assert.match(sent[2].text, /no address on file/);
  await TBA.sendBookingEmails(db, order, send, bizTo);
  assert.equal(sent.length, 3, 'a repeat never sends again');
  process.env.BOOK_ALL_LIVE = 'on';
  const live = []; await TBA.sendBookingEmails(db, { ...order, id: '11111111-2222-4333-8444-000000000021' }, async (m) => live.push(m), bizTo);
  assert.deepEqual(live.map((m) => m.to), ['guest@example.test', 'owner@lakeside.test'], 'live: the real guest and business; no address = not sent');
  assert.ok(live.every((m) => !m.subject.startsWith('[TEST]')));
  delete process.env.BOOK_ALL_LIVE;
  assert.equal(TBA.validEmail('a@b.co'), true); assert.equal(TBA.validEmail('nope'), false);
});

test('Typed card: intent first, then verify it is our payment for this order and price before charging once', async () => {
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(':memory:'); require('../banker').ensure(db);
  const intents = new Map(); const calls = [];
  const fake = async (method, path, params) => {
    calls.push(`${method} ${path.replace(/pi_\w+/, 'pi')}`);
    if (method === 'POST' && path === 'payment_intents') { const pi = { id: 'pi_' + intents.size, livemode: false, status: 'requires_payment_method', amount: Number(params.amount), currency: params.currency, metadata: { book_all_order: params['metadata[book_all_order]'] }, client_secret: 'pi_secret' }; intents.set(pi.id, pi); return pi; }
    const [, id, act] = path.split('/'); const pi = intents.get(id);
    if (method === 'GET') return pi;
    if (act === 'cancel') { pi.status = 'canceled'; return pi; }
    if (act === 'capture') { pi.status = 'succeeded'; pi.amount_received = pi.amount; return pi; }
    throw new Error('unexpected ' + path);
  };
  const q = { stops: [{ name: 'A', site: 'okanagan', total: 5000 }, { name: 'B', site: 'okanagan', total: 8000 }], total: 13000 };
  const o = (n) => `11111111-2222-4333-8444-${String(n).padStart(12, '0')}`;
  const i1 = await TBA.createIntent(db, q, { orderId: o(1), date: '2027-06-26' }, fake);
  assert.deepEqual([i1.ok, i1.clientSecret, i1.total], [true, 'pi_secret', 13000]);
  // The guest has not entered a card yet: nothing is charged.
  let r = await TBA.completeCheckout(db, q, { orderId: o(1), date: '2027-06-26', intentId: i1.intentId }, fake);
  assert.deepEqual([r.ok, r.error, r.charged], [false, 'card_declined', 0]);
  assert.equal(intents.get(i1.intentId).status, 'canceled', 'an unpaid intent is released');
  // Card on hold: now it charges once.
  const i2 = await TBA.createIntent(db, q, { orderId: o(2), date: '2027-06-26' }, fake);
  intents.get(i2.intentId).status = 'requires_capture';
  calls.length = 0;
  r = await TBA.completeCheckout(db, q, { orderId: o(2), date: '2027-06-26', intentId: i2.intentId }, fake);
  assert.deepEqual([r.ok, r.charged], [true, 13000]);
  assert.deepEqual(calls, ['GET payment_intents/pi', 'POST payment_intents/pi/capture']);
  calls.length = 0;
  assert.equal((await TBA.completeCheckout(db, q, { orderId: o(2), date: '2027-06-26', intentId: i2.intentId }, fake)).repeat, true);
  assert.equal(calls.length, 0, 'a repeat never charges again');
  // Someone else's intent, or a price that changed, is refused and released.
  const i3 = await TBA.createIntent(db, q, { orderId: o(3), date: '2027-06-26' }, fake);
  intents.get(i3.intentId).status = 'requires_capture';
  r = await TBA.completeCheckout(db, q, { orderId: o(4), date: '2027-06-26', intentId: i3.intentId }, fake);
  assert.equal(r.error, 'mismatch');
  const i5 = await TBA.createIntent(db, q, { orderId: o(5), date: '2027-06-26' }, fake);
  intents.get(i5.intentId).status = 'requires_capture';
  r = await TBA.completeCheckout(db, { ...q, total: 9000 }, { orderId: o(5), date: '2027-06-26', intentId: i5.intentId }, fake);
  assert.equal(r.error, 'mismatch'); assert.equal(intents.get(i5.intentId).status, 'canceled');
  assert.equal((await TBA.completeCheckout(db, q, { orderId: o(6), date: '2027-06-26', intentId: 'nope' }, fake)).error, 'invalid');
  assert.equal(db.prepare("SELECT COUNT(*) n FROM banker_bookings WHERE ref LIKE 'PAY-%'").get().n, 2, 'only the one paid order added lines');
});

test('Typed card: the card form needs a pk_test_ key AND the test secret key, and its page may load only Stripe', () => {
  const k = { s: process.env.BOOK_ALL_STRIPE_TEST_KEY, p: process.env.BOOK_ALL_STRIPE_PUBLISHABLE_KEY };
  process.env.BOOK_ALL_STRIPE_PUBLISHABLE_KEY = 'pk_test_abc123';
  delete process.env.BOOK_ALL_STRIPE_TEST_KEY; assert.equal(TBA.publishableKey(), '');
  process.env.BOOK_ALL_STRIPE_TEST_KEY = 'sk_test_x'; assert.equal(TBA.publishableKey(), 'pk_test_abc123');
  for (const bad of ['pk_live_abc123', 'sk_test_abc', '']) { process.env.BOOK_ALL_STRIPE_PUBLISHABLE_KEY = bad; assert.equal(TBA.publishableKey(), '', bad); }
  for (const [n, v] of [['BOOK_ALL_STRIPE_TEST_KEY', k.s], ['BOOK_ALL_STRIPE_PUBLISHABLE_KEY', k.p]]) { if (v === undefined) delete process.env[n]; else process.env[n] = v; }
  const csp = TBA.stripeCsp("script-src 'self' a; frame-src 'self'; connect-src 'self' b");
  assert.match(csp, /script-src 'self' https:\/\/js\.stripe\.com https:\/\/\*\.js\.stripe\.com a/); assert.match(csp, /frame-src 'self' https:\/\/js\.stripe\.com https:\/\/\*\.js\.stripe\.com https:\/\/hooks\.stripe\.com/); assert.match(csp, /connect-src 'self' https:\/\/api\.stripe\.com b/);
  const js = TBA.clientScript(false, {});
  assert.doesNotThrow(() => new Function(js.replace(/^<script>/, '').replace(/<\/script>$/, '')), 'the page script is valid JavaScript');
});
