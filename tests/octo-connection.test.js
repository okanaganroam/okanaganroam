'use strict';
// OCTO connection (octo-connection.js), tested against an in-process fake OCTO server that answers in the shapes the official
// mock (github.com/octotravel/octomock) returned on 2026-12-02: prices only with "Octo-Capabilities: octo/pricing", per unit in
// availability.unitPricing; a booking is a hold (POST /bookings with our uuid) then confirm. No network, no database.
// With OCTOMOCK_URL set (the real mock running locally) the last test runs the same flow against it.
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const oc = require('../octo-connection.js');

const PRODUCT = 'prod-1';
let fake, base, bookings, log, failConfirm, rateLimit, unitPricing, slotStatus;

test.before(async () => {
  fake = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      const body = raw ? JSON.parse(raw) : null;
      log.push({ method: req.method, path: req.url, caps: req.headers['octo-capabilities'], auth: req.headers.authorization, body });
      const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
      if (req.method === 'POST' && req.url === '/availability') {
        if (rateLimit > 0) { rateLimit--; return send(429, { error: 'TOO_MANY_REQUESTS', errorMessage: 'slow down' }); }
        const slot = { id: `${body.localDateStart}T10:00:00-08:00`, available: slotStatus !== 'SOLD_OUT', status: slotStatus, vacancies: 6 };
        if (String(req.headers['octo-capabilities'] || '').includes('octo/pricing')) slot.unitPricing = unitPricing;
        return send(200, [slot]);
      }
      if (req.method === 'POST' && req.url === '/bookings') {
        bookings.set(body.uuid, { uuid: body.uuid, status: 'ON_HOLD', body });
        return send(200, { uuid: body.uuid, status: 'ON_HOLD' });
      }
      let m;
      if (req.method === 'GET' && (m = /^\/bookings\/([^/]+)$/.exec(req.url))) { const b = bookings.get(m[1]); return b ? send(200, { uuid: b.uuid, status: b.status }) : send(400, { error: 'INVALID_BOOKING_UUID', errorMessage: 'The uuid was already used, missing or invalid' }); }
      if (req.method === 'POST' && (m = /^\/bookings\/([^/]+)\/confirm$/.exec(req.url))) {
        const b = bookings.get(m[1]); if (!b) return send(400, { error: 'INVALID_BOOKING_UUID' });
        if (failConfirm) return send(422, { error: 'UNPROCESSABLE_ENTITY', errorMessage: 'Cannot confirm' });
        b.status = 'CONFIRMED'; b.contact = body.contact; b.ref = body.resellerReference; return send(200, { uuid: b.uuid, status: b.status });
      }
      if (req.method === 'POST' && (m = /^\/bookings\/([^/]+)\/cancel$/.exec(req.url))) { const b = bookings.get(m[1]); if (!b) return send(400, { error: 'INVALID_BOOKING_UUID' }); b.status = 'CANCELLED'; return send(200, { uuid: b.uuid, status: b.status }); }
      send(404, { error: 'NOT_FOUND' });
    });
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${fake.address().port}`;
});
test.after(() => new Promise((r) => fake.close(r)));
test.beforeEach(() => {
  bookings = new Map(); log = []; failConfirm = false; rateLimit = 0; slotStatus = 'AVAILABLE';
  unitPricing = [{ unitId: 'adult', original: 12000, retail: 12000, net: 10800, includedTaxes: [], currency: 'CAD', currencyPrecision: 2 }];
});

const conn = (extra = {}) => oc.createOctoConnection({ base, key: 'secret-key', product: PRODUCT, ...extra }, { retryMs: 1 });
const GUEST = { name: 'Test Guest', email: 'guest@example.com', phone: '250-555-0100' };

test('quote asks for pricing, reads the per-unit price and multiplies by the party', async () => {
  const q = await conn().quote({ date: '2026-12-20', qty: 3 });
  assert.equal(q.available, true);
  assert.equal(q.total, 36000); // 3 x $120.00, in cents
  assert.equal(q.currency, 'CAD');
  assert.deepEqual(q.token, { product: PRODUCT, option: 'DEFAULT', availabilityId: '2026-12-20T10:00:00-08:00', qty: 3, date: '2026-12-20' });
  const sent = log.find((l) => l.path === '/availability');
  assert.equal(sent.caps, 'octo/pricing');
  assert.equal(sent.auth, 'Bearer secret-key');
  assert.deepEqual(sent.body.units, [{ id: 'adult', quantity: 3 }]);
});

test('one price line per guest is summed; a currency other than CAD, no price or no space is not sold', async () => {
  unitPricing = [{ unitId: 'adult', retail: 10000, currency: 'CAD', currencyPrecision: 2 }, { unitId: 'adult', retail: 8000, currency: 'CAD', currencyPrecision: 2 }];
  assert.equal((await conn().quote({ date: '2026-12-20', qty: 2 })).total, 18000);
  unitPricing = [{ unitId: 'adult', retail: 100, currency: 'EUR', currencyPrecision: 2 }];
  const eur = await conn().quote({ date: '2026-12-20', qty: 1 });
  assert.deepEqual([eur.available, eur.reason, eur.currency], [false, 'currency', 'EUR']);
  unitPricing = undefined;
  assert.equal((await conn().quote({ date: '2026-12-20', qty: 1 })).reason, 'no_price');
  unitPricing = [{ unitId: 'adult', retail: 5000, currency: 'CAD', currencyPrecision: 2 }];
  slotStatus = 'SOLD_OUT';
  assert.equal((await conn().quote({ date: '2026-12-20', qty: 1 })).reason, 'sold_out');
  assert.equal((await conn().quote({ date: 'soon', qty: 1 })).reason, 'invalid');
});

test('book holds with our uuid, then confirms with the guest; a repeat tap finds the same booking', async () => {
  const c = conn();
  const q = await c.quote({ date: '2026-12-20', qty: 2 });
  const a = await c.book({ quote: q, guest: GUEST, ref: 'order-123' });
  assert.equal(a.status, 'confirmed');
  assert.equal(a.id, oc.octoUuid('order-123'));
  assert.match(a.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const held = bookings.get(a.id);
  assert.equal(held.body.unitItems.length, 2);
  assert.equal(held.contact.fullName, 'Test Guest');
  assert.equal(held.contact.emailAddress, 'guest@example.com');
  assert.equal(held.ref, 'order-123');
  const again = await c.book({ quote: q, guest: GUEST, ref: 'order-123' });
  assert.deepEqual(again, a);
  assert.equal(log.filter((l) => l.method === 'POST' && l.path === '/bookings').length, 1); // never booked twice
  assert.equal(await c.status(a.id), 'confirmed');
});

test('a failed confirm releases the hold and says why; cancel releases a booking', async () => {
  const c = conn();
  const q = await c.quote({ date: '2026-12-20', qty: 1 });
  failConfirm = true;
  await assert.rejects(() => c.book({ quote: q, guest: GUEST, ref: 'order-9' }), (e) => e.code === 422 && /Cannot confirm/.test(e.message));
  assert.equal(bookings.get(oc.octoUuid('order-9')).status, 'CANCELLED');
  failConfirm = false;
  const ok = await c.book({ quote: q, guest: GUEST, ref: 'order-10' });
  assert.equal(await c.cancel(ok.id), 'cancelled');
  assert.equal(await c.status(ok.id), 'cancelled');
});

test('a rate-limited reply is retried; an unknown reply status counts as pending; bad accounts are refused', async () => {
  rateLimit = 2;
  assert.equal((await conn().quote({ date: '2026-12-20', qty: 1 })).available, true);
  assert.equal(oc.stateOf('ON_HOLD'), 'pending');
  assert.equal(oc.stateOf('EXPIRED'), 'cancelled');
  assert.equal(oc.stateOf('CONFIRMED'), 'confirmed');
  assert.throws(() => oc.createOctoConnection({ base: 'ventrata' }), /base URL/);
  assert.deepEqual(oc.octoAccountsFromEnv({ ROAM_OCTO_ACCOUNTS: '{"a":{"base":"https://x"}}' }), { a: { base: 'https://x' } });
  assert.deepEqual(oc.octoAccountsFromEnv({ ROAM_OCTO_ACCOUNTS: 'nope' }), {});
});

test('the official octomock accepts the whole flow (only with OCTOMOCK_URL set)', { skip: !process.env.OCTOMOCK_URL }, async () => {
  const mock = process.env.OCTOMOCK_URL.replace(/\/$/, '');
  const products = await (await fetch(mock + '/products')).json();
  const c = oc.createOctoConnection({ base: mock, product: products[0].id, currency: 'EUR' });
  const date = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const q = await c.quote({ date, qty: 2 });
  assert.equal(q.available, true);
  assert.equal(q.total, 2000);
  const ref = 'mock-' + Date.now();
  const b = await c.book({ quote: q, guest: GUEST, ref });
  assert.equal(b.status, 'confirmed');
  assert.deepEqual(await c.book({ quote: q, guest: GUEST, ref }), b);
  assert.equal(await c.cancel(b.id), 'cancelled');
  assert.equal(await c.status(b.id), 'cancelled');
});
