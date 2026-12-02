'use strict';
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const T = require('../trip-book-all');
const B = require('../banker');

const KEYS = ['BOOK_ALL_LIVE', 'BOOK_ALL_STRIPE_TEST_KEY', 'BOOK_ALL_STRIPE_LIVE_KEY', 'BOOK_ALL_STRIPE_PUBLISHABLE_KEY'];
function withEnv(env, fn) {
  const old = Object.fromEntries(KEYS.map((k) => [k, process.env[k]])); KEYS.forEach((k) => delete process.env[k]); Object.assign(process.env, env);
  const done = () => KEYS.forEach((k) => (old[k] === undefined ? delete process.env[k] : (process.env[k] = old[k])));
  return Promise.resolve().then(fn).finally(done);
}

test('flag off: only test keys work, live keys are ignored', () => withEnv({ BOOK_ALL_STRIPE_TEST_KEY: 'sk_test_a', BOOK_ALL_STRIPE_LIVE_KEY: 'sk_live_b', BOOK_ALL_STRIPE_PUBLISHABLE_KEY: 'pk_test_x1' }, () => {
  assert.equal(T.stripeKey(), 'sk_test_a'); assert.equal(T.publishableKey(), 'pk_test_x1');
  process.env.BOOK_ALL_STRIPE_TEST_KEY = 'sk_live_oops'; assert.equal(T.stripeKey(), '', 'a live key in the test slot is refused');
  process.env.BOOK_ALL_STRIPE_TEST_KEY = 'sk_test_a'; process.env.BOOK_ALL_LIVE = 'yes'; assert.equal(T.stripeKey(), 'sk_test_a', 'only exactly "on" turns live mode on');
}));

test('flag on: only live keys work, test keys are ignored', () => withEnv({ BOOK_ALL_LIVE: 'on', BOOK_ALL_STRIPE_TEST_KEY: 'sk_test_a', BOOK_ALL_STRIPE_PUBLISHABLE_KEY: 'pk_live_x1' }, () => {
  assert.equal(T.stripeKey(), '', 'no live key yet'); assert.equal(T.publishableKey(), '');
  process.env.BOOK_ALL_STRIPE_LIVE_KEY = 'rk_live_b'; assert.equal(T.stripeKey(), 'rk_live_b'); assert.equal(T.publishableKey(), 'pk_live_x1');
  process.env.BOOK_ALL_STRIPE_PUBLISHABLE_KEY = 'pk_test_x1'; assert.equal(T.publishableKey(), '', 'test publishable key refused when live');
  process.env.BOOK_ALL_STRIPE_LIVE_KEY = 'sk_test_c'; assert.equal(T.stripeKey(), '', 'test key in the live slot is refused');
}));

function fake(livemode, calls) {
  const intents = new Map();
  return async (m, path, params) => {
    calls.push(`${m} ${path.replace(/pi_\w+/, 'pi')}`);
    if (path === 'payment_intents') { const pi = { id: 'pi_' + intents.size, livemode, status: 'requires_capture', amount: Number(params.amount) }; intents.set(pi.id, pi); return pi; }
    const [, id, act] = path.split('/'); const pi = intents.get(id);
    if (act === 'cancel') { pi.status = 'canceled'; return pi; }
    if (act === 'capture') { pi.status = 'succeeded'; pi.amount_received = pi.amount; return pi; }
    throw new Error('unexpected ' + path);
  };
}
const ID = (n) => `11111111-2222-4333-8444-${String(n).padStart(12, '0')}`;
const quote = (demo) => ({ demo, stops: [{ name: 'A', site: 'okanagan', total: 5000 }], total: 5000 });

test('live mode: a real booking makes a real Banker line; a test-mode payment is refused', () => withEnv({ BOOK_ALL_LIVE: 'on' }, async () => {
  const db = new DatabaseSync(':memory:'); B.ensure(db);
  const calls = []; const f = fake(true, calls);
  const pi = await f('POST', 'payment_intents', { amount: '5000' }); calls.length = 0;
  const ok = await T.completeCheckout(db, quote(false), { orderId: ID(1), date: '2027-06-26', intentId: 'pi_0' }, async (m, p, ...r) => (p.startsWith('payment_intents/') && m === 'GET' ? { ...pi, metadata: { book_all_order: ID(1) }, currency: 'cad' } : f(m, p, ...r)));
  assert.equal(ok.ok, true);
  const line = db.prepare("SELECT business, practice FROM banker_bookings WHERE ref = ?").get(`PAY-${ID(1)}-0`);
  assert.deepEqual({ ...line }, { business: 'A', practice: 0 });
  // Stripe reporting a test-mode payment while live: hold is cancelled, nothing booked.
  const c2 = []; const f2 = fake(false, c2); const pi2 = await f2('POST', 'payment_intents', { amount: '5000' }); c2.length = 0;
  const bad = await T.completeCheckout(db, quote(false), { orderId: ID(2), date: '2027-06-26', intentId: 'pi_0' }, async (m, p, ...r) => (m === 'GET' ? { ...pi2, metadata: { book_all_order: ID(2) }, currency: 'cad' } : f2(m, p, ...r)));
  assert.equal(bad.error, 'hold_failed'); assert.ok(c2.some((c) => c.endsWith('/cancel')));
  assert.equal(db.prepare("SELECT COUNT(*) n FROM banker_bookings WHERE ref LIKE ?").get(`PAY-${ID(2)}-%`).n, 0);
  // Stripe's test cards never run in live mode; admin demo stops stay practice lines.
  assert.equal((await T.checkout(db, quote(false), { orderId: ID(3), date: '2027-06-26' }, f)).error, 'invalid');
  const pi4 = await f('POST', 'payment_intents', { amount: '5000' });
  await T.completeCheckout(db, quote(true), { orderId: ID(4), date: '2027-06-26', intentId: 'pi_0' }, async (m, p, ...r) => (m === 'GET' ? { ...pi4, metadata: { book_all_order: ID(4) }, currency: 'cad' } : f(m, p, ...r)));
  assert.equal(db.prepare("SELECT practice FROM banker_bookings WHERE ref = ?").get(`PAY-${ID(4)}-0`).practice, 1);
}));

test('flag off: a live-mode payment is refused and cancelled; line stays practice', () => withEnv({}, async () => {
  const db = new DatabaseSync(':memory:'); B.ensure(db);
  const calls = []; const f = fake(true, calls); const pi = await f('POST', 'payment_intents', { amount: '5000' });
  const bad = await T.completeCheckout(db, quote(false), { orderId: ID(5), date: '2027-06-26', intentId: 'pi_0' }, async (m, p, ...r) => (m === 'GET' ? { ...pi, metadata: { book_all_order: ID(5) }, currency: 'cad' } : f(m, p, ...r)));
  assert.equal(bad.error, 'hold_failed');
}));
