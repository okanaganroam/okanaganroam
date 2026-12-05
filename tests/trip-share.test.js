// Share the trip (2026-12-04, trip-share.js): "Plan a trip like this" on the shared trip page, and "Share this day" on
// booked Book All days (My bookings, the split-pay group page, the "How was it?" emails). The route test runs on a
// throwaway database: put the site's .db back afterwards (git checkout).
'use strict';
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const ts = require('../trip-share');

const TOK = 'b'.repeat(48);
const DOOR = 'c'.repeat(32);

test('partFor puts a time in the planner\'s part of the day', () => {
  assert.equal(ts.partFor(9 * 60), 'morning');
  assert.equal(ts.partFor(12 * 60), 'midday');
  assert.equal(ts.partFor(14 * 60), 'afternoon');
  assert.equal(ts.partFor(17 * 60), 'late');
  assert.equal(ts.partFor(19 * 60 + 30), 'evening');
  assert.equal(ts.partFor(22 * 60), 'night');
  assert.equal(ts.partFor(null), null);
  assert.equal(ts.partFor(-5), null);
});

test('pinParam: planner format, no slot used twice, same trip always the same link', () => {
  const pin = ts.pinParam([{ id: 7, day: 2, time: 19 * 60 }, { id: 12, day: 1, time: null }, { id: 40, day: 1, time: null }]);
  assert.equal(pin, '1-morning:12,1-midday:40,2-evening:7');
  // Two stops at the same time: the second moves to the next free part.
  assert.equal(ts.pinParam([{ id: 1, day: 1, time: 600 }, { id: 2, day: 1, time: 610 }]), '1-morning:1,1-midday:2');
  // Every pin matches the planner's own key format (trip-planner-v3-page.js).
  for (const p of ts.pinParam([{ id: 3, day: 1, time: 1400 }, { id: 4, day: 3, time: 0 }]).split(',')) assert.match(p.split(':')[0], /^[1-7]-(early|morning|midday|afternoon|late|evening|night)$/);
  // Bad ids and days are dropped.
  assert.equal(ts.pinParam([{ id: 'x', day: 1 }, { id: 0, day: 1 }, { id: 5, day: 9 }, { id: 1e10, day: 1 }]), '');
  // At most 28 pins.
  assert.ok(ts.pinParam(Array.from({ length: 60 }, (_, i) => ({ id: i + 1, day: (i % 7) + 1, time: null }))).split(',').length <= 28);
});

test('likeThisUrl opens Build My Trip with the places pinned', () => {
  assert.equal(ts.likeThisUrl([{ id: 12, day: 1 }, { id: 40, day: 1 }, { id: 7, day: 2, time: 1140 }], { town: 'Kelowna' }),
    '/trip?q=2%20days%20in%20Kelowna&days=2&pin=1-morning:12,1-midday:40,2-evening:7');
  assert.equal(ts.likeThisUrl([{ id: 3, day: 1 }], { fr: true, town: 'Penticton' }), `/fr/trip?q=${encodeURIComponent('Une journée à Penticton')}&pin=1-morning:3`);
  assert.equal(ts.likeThisUrl([{ id: 3, day: 1 }]), `/trip?q=${encodeURIComponent('A day in the Okanagan')}&pin=1-morning:3`);
  assert.equal(ts.likeThisUrl([]), '');
});

test('stopsFromShare keeps venues only, with their day and time', () => {
  assert.deepEqual(ts.stopsFromShare(['venue:5', 'event:9', 'venue:abc', 'venue:6'], [1, 1, 1, 2], [600, null, null, 1200]),
    [{ id: 5, day: 1, time: 600 }, { id: 6, day: 2, time: 1200 }]);
});

test('dayShareUrl: places still booked, once each, ticket times, never a code or secret', () => {
  const info = { code: 'ABC123', door: DOOR, stops: [
    { id: 2, name: 'Myra Canyon', ticket: true, time: '10:00', cancelled: false },
    { id: 3, name: 'Gone Cafe', cancelled: true },
    { id: 2, name: 'Myra Canyon again', cancelled: false },
    { id: 8, name: 'Lunch', cancelled: false },
  ] };
  const u = ts.dayShareUrl('https://x.com', info);
  assert.equal(u, 'https://x.com/my-trip?stops=venue:2,venue:8&days=1,1&t=600,');
  assert.doesNotMatch(u, /ABC123|c{32}|b{48}/);
  assert.equal(ts.dayShareUrl('', { stops: [{ id: 4, cancelled: false }] }, true), '/fr/my-trip?stops=venue:4&days=1');
  assert.equal(ts.dayShareUrl('', { stops: [{ id: 4, cancelled: true }] }), '');
  assert.equal(ts.dayShareUrl('', null), '');
});

test('shareButton escapes the link; the script shares or copies', () => {
  assert.equal(ts.shareButton(''), '');
  const b = ts.shareButton('/my-trip?stops=venue:1&days=1"><script>', { fr: true, cls: 'b' });
  assert.match(b, /Partager cette journée/);
  assert.doesNotMatch(b, /"><script>/);
  assert.match(ts.shareScript(), /navigator\.share/);
  assert.match(ts.shareScript(true), /Lien copié/);
});

test('My bookings: each live Book All day has Share this day, without the cancel secret in it', () => {
  const mb = require('../my-bookings');
  const deps = {
    venue: () => null, hotelRow: () => null, shortCode: () => '', canCancel: () => false, freeCancelText: () => '', calendar: () => '',
    orderInfo: (tok) => (tok === TOK ? { door: DOOR, code: 'ABC123', date: '2027-02-11', guests: 2, stops: [{ id: 2, name: 'Myra Canyon', item: 'Bike tour', ticket: true, ticketId: 7, time: '10:00', qty: 2, cancelled: false }, { id: 5, name: 'Lunch', item: 'Table', cancelled: false }] } : null),
  };
  const keys = { hotels: [], orders: [TOK] };
  const html = mb.page(mb.collect(keys, deps), keys, { deps });
  const share = /data-roam-share="([^"]+)"/.exec(html);
  assert.ok(share, 'share button shown');
  assert.equal(share[1].replace(/&amp;/g, '&'), '/my-trip?stops=venue:2,venue:5&days=1,1&t=600,');
  assert.match(html, /Share this day/);
  assert.match(html, /navigator\.share/);
  // All cancelled: no share button.
  const gone = { ...deps, orderInfo: (t) => { const o = deps.orderInfo(t); return { ...o, stops: o.stops.map((s) => ({ ...s, cancelled: true })) }; } };
  assert.doesNotMatch(mb.page(mb.collect(keys, gone), keys, { deps: gone }), /data-roam-share="/);
});

test('"How was it?" email offers to share the day', () => {
  const ba = require('../trip-book-all');
  const info = { lang: 'en', date: '2027-02-11', code: 'ABC123', stops: [{ i: 0, id: 2, name: 'Myra Canyon', cancelled: false }] };
  const share = ts.dayShareUrl('https://okanaganroam.com', info);
  assert.match(ba.thanksEmail(info, {}, 'Okanagan Roam', 'info@okanaganroam.com', { share }).text, /Share your day with friends: https:\/\/okanaganroam\.com\/my-trip\?stops=venue:2&days=1/);
  assert.match(ba.thanksEmail({ ...info, lang: 'fr' }, {}, 'Okanagan Roam', 'info@okanaganroam.com', { share }).text, /Partagez votre journée avec vos amis : /);
  assert.doesNotMatch(ba.thanksEmail(info, {}).text, /Share your day/);
});

test('split-pay group page: booked day has Share this day', () => {
  const split = require('../trip-split');
  const q = { date: '2027-02-11', guests: 2, total: 10000, currency: 'cad', payment: 'card', stops: [{ id: 2, name: 'Myra Canyon', item: 'Bike tour', total: 10000 }] };
  const g = { group_id: 'g'.repeat(24), share: 'a'.repeat(32), status: 'booked', deadline: Date.now() + 3600e3, open: 0, q };
  const html = split.page(g, { order: { door: DOOR, token: '', stops: [{ id: 2, cancelled: false }] } });
  assert.match(html, /data-roam-share="\/my-trip\?stops=venue:2&amp;days=1"/);
});

// The shared trip page's "Plan a trip like this" button (server route, throwaway database).
const WR = fs.existsSync(path.join(__dirname, '..', 'whistler.db'));
const DB_FILE = path.join(__dirname, '..', WR ? 'whistler.db' : 'okanagan.db');
test('shared trip page: Plan a trip like this pins the same places', async () => {
  for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
  process.env.ENRICHMENT_ADMIN_TOKEN = 'trip-share-test-token';
  delete process.env.BREVO_API_KEY;
  const app = require('../server.js');
  app.setVenueSubmissionTransport(async () => {});
  if (app.setOwnerEmailTransport) app.setOwnerEmailTransport(async () => {});
  const mk = (n) => app.createVenue({ name: `Trip Share Fixture ${n}`, slug: `trip-share-fixture-${n}-${Date.now()}`, region: WR ? 'whistler' : 'kelowna', type: 'restaurant', latitude: 50.1, longitude: -119.4, rating: 4.5, reviews: 9, address: `${n} Main St` });
  const a = mk(1); const b = mk(2);
  const srv = http.createServer(app.server.listeners('request')[0]);
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const html = await (await fetch(`${base}/my-trip?stops=venue:${a.id},venue:${b.id}&days=1,2&t=600,1200`)).text();
    const m = /<a class="mt-btn" id="mtOwn" href="([^"]+)">([^<]+)</.exec(html);
    assert.ok(m, 'button present');
    assert.equal(m[2].trim(), 'Plan a trip like this');
    const href = m[1].replace(/&amp;/g, '&');
    assert.match(href, new RegExp(`^/trip\\?q=2%20days%20in%20[^&]+&days=2&pin=1-morning:${a.id},2-evening:${b.id}$`));
    const fr = await (await fetch(`${base}/fr/my-trip?stops=venue:${a.id}&days=1`)).text();
    assert.match(fr, /Planifier un voyage comme celui-ci/);
    assert.match(fr, new RegExp(`href="/fr/trip\\?q=[^"]*pin=1-morning:${a.id}"`));
    // Nothing shared: the old "plan your own" link.
    const plain = await (await fetch(`${base}/my-trip`)).text();
    assert.doesNotMatch(plain, /Plan a trip like this/);
    // The planner link it gives opens.
    assert.equal((await fetch(base + href)).status, 200);
  } finally { srv.close(); }
});
