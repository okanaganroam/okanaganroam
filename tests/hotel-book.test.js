'use strict';
// Hotel booking in Build My Trip (2026-12-04): matching our place to a Nuitée hotel, prices, prebook and book. A fake
// Nuitée only; in-memory databases.
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const H = require('../hotel-book');

const STAY = { id: 42, name: 'Hotel Eldorado Kelowna', lat: 49.8546, lng: -119.4876 };
const hotel = (id, name, dLat = 0) => ({ id, name, latitude: STAY.lat + dLat, longitude: STAY.lng });
const rate = (amount, extra = {}) => ({ name: 'Queen Room', boardName: 'Room Only', boardType: 'RO', retailRate: { total: [{ amount, currency: 'CAD' }], ...(extra.ssp ? { suggestedSellingPrice: [{ amount: extra.ssp, currency: 'CAD' }] } : {}), ...(extra.fees ? { taxesAndFees: extra.fees } : {}) },
  cancellationPolicies: extra.rfn ? { refundableTag: 'RFN', cancelPolicyInfos: [{ cancelTime: '2026-12-18 08:00:00', amount: amount, currency: 'CAD' }] } : { refundableTag: 'NRFN', cancelPolicyInfos: [] } });
const INPUT = { stayId: 42, arrive: '2026-12-20', leave: '2026-12-22', nights: 2, adults: 2, kidAges: [], rooms: 1 };

function withKey(fn) {
  return async () => {
    const was = { ...process.env };
    process.env.TRIP_HOTEL_BOOK = 'on'; process.env.LITEAPI_KEY = 'sand_00000000-1111-2222-3333-444444444444'; delete process.env.BOOK_ALL_LIVE;
    try { await fn(); } finally { for (const k of ['TRIP_HOTEL_BOOK', 'LITEAPI_KEY', 'BOOK_ALL_LIVE']) { if (k in was) process.env[k] = was[k]; else delete process.env[k]; } }
  };
}

test('Switch: needs TRIP_HOTEL_BOOK=on and a key; a live key only once Book All is live', withKey(() => {
  assert.equal(H.enabled(), true); assert.equal(H.sandbox(), true);
  process.env.LITEAPI_KEY = 'prod_abcdefghijklmnop'; assert.equal(H.enabled(), false, 'a live key is ignored before launch');
  process.env.BOOK_ALL_LIVE = 'on'; assert.equal(H.enabled(), true); assert.equal(H.sandbox(), false);
  process.env.TRIP_HOTEL_BOOK = 'yes'; assert.equal(H.enabled(), false);
}));

test('Matching: the same place by name and map spot; never a different hotel next door', () => {
  assert.equal(H.matchHotel(STAY, [hotel('lp1', 'The Eldorado Resort'), hotel('lp2', 'Hotel Eldorado')]).id, 'lp2');
  assert.equal(H.matchHotel(STAY, [hotel('lp3', 'Manteo Resort Waterfront Hotel & Villas')]), null, 'a neighbour is not a match');
  assert.equal(H.matchHotel(STAY, [hotel('lp2', 'Hotel Eldorado', 0.05)]), null, '5 km away is not the same place');
  assert.equal(H.matchHotel({ ...STAY, name: 'Hôtel Château Ste-Claire' }, [hotel('x', 'Hotel Chateau Ste Claire')]).id, 'x', 'accents and punctuation');
  assert.equal(H.matchHotel({ ...STAY, lat: null }, [hotel('lp2', 'Hotel Eldorado')]), null);
});

test('Party: adults spread over the rooms, kids in the first room', () => {
  assert.deepEqual(H.occupancies(2, [], 1), [{ adults: 2 }]);
  assert.deepEqual(H.occupancies(5, [7, 9], 2), [{ adults: 3, children: [7, 9] }, { adults: 2 }]);
  assert.deepEqual(H.occupancies(1, [], 3), [{ adults: 1 }], 'never a room with no adult');
  assert.deepEqual(H.parseRatesInput({ stayId: '42', arrive: '2026-12-20', leave: '2026-12-22', adults: 3, kidAges: [4, 'x', 30] }, '2026-12-04'), { stayId: 42, arrive: '2026-12-20', leave: '2026-12-22', nights: 2, adults: 3, kidAges: [4], rooms: 1 });
  assert.equal(H.parseRatesInput({ stayId: 42, arrive: '2026-12-01', leave: '2026-12-03' }, '2026-12-04'), null, 'past dates');
  assert.equal(H.parseRatesInput({ stayId: 42, arrive: '2026-12-20', leave: '2026-12-20' }, '2026-12-04'), null, 'zero nights');
});

test('Prices: total with included taxes, pay-at-hotel fees listed, free cancellation date, never below the public price', () => {
  const o = H.offerOf({ offerId: 'off1', offerRetailRate: [{ amount: 412.5, currency: 'CAD' }], rates: [rate(412.5, { rfn: true, fees: [{ included: false, description: 'Destination fee', amount: 20, currency: 'CAD' }, { included: true, amount: 40 }] })] });
  assert.deepEqual(o.total, { amount: 412.5, currency: 'CAD' });
  assert.deepEqual(o.atHotel, [{ what: 'Destination fee', amount: 20, currency: 'CAD' }]);
  assert.equal(o.refundable, true); assert.equal(o.freeCancelUntil, '2026-12-18 08:00:00');
  assert.equal(H.offerOf({ offerId: 'off2', rates: [rate(300, { ssp: 350 })] }), null, 'under the suggested selling price');
  const picked = H.pickOffers({ roomTypes: [{ offerId: 'a', rates: [rate(300)] }, { offerId: 'b', rates: [rate(340, { rfn: true })] }, { offerId: 'c', rates: [rate(500, { rfn: true })] }] });
  assert.deepEqual(picked.map((x) => x.offerId), ['a', 'b'], 'cheapest, and cheapest with free cancellation');
  assert.deepEqual(H.pickOffers({ roomTypes: [{ offerId: 'b', rates: [rate(340, { rfn: true })] }] }).map((x) => x.offerId), ['b']);
});

test('Rates: map search finds and remembers the hotel; not listed is remembered too', withKey(async () => {
  const db = new DatabaseSync(':memory:'); const calls = [];
  const call = async (m, url, body) => { calls.push({ url, body });
    if (body.latitude) return { data: [{ hotelId: 'lp2', roomTypes: [{ offerId: 'o1', rates: [rate(410, { rfn: true })] }] }], hotels: [hotel('lp2', 'Hotel Eldorado'), hotel('lp9', 'Some Motel')] };
    return { data: [{ hotelId: 'lp2', roomTypes: [{ offerId: 'o2', rates: [rate(420)] }] }] }; };
  const r = await H.ratesFor(db, STAY, INPUT, call);
  assert.equal(r.hotel.id, 'lp2'); assert.equal(r.offers[0].offerId, 'o1');
  assert.equal(calls[0].body.radius, 1500); assert.equal(calls[0].body.currency, 'CAD'); assert.deepEqual(calls[0].body.occupancies, [{ adults: 2 }]);
  const again = await H.ratesFor(db, STAY, INPUT, call);
  assert.equal(calls[1].body.hotelIds[0], 'lp2', 'second time: straight to the hotel'); assert.equal(again.offers[0].offerId, 'o2');
  const none = await H.ratesFor(db, { ...STAY, id: 43, name: 'Nowhere Lodge' }, INPUT, call);
  assert.deepEqual(none, { none: 'not_listed' });
  const n = calls.length; await H.ratesFor(db, { ...STAY, id: 43, name: 'Nowhere Lodge' }, INPUT, call);
  assert.equal(calls.length, n, '"not listed" is remembered for a week');
  const sold = await H.ratesFor(db, STAY, INPUT, async () => { throw Object.assign(new Error('none'), { code: '2001' }); });
  assert.equal(sold.none, 'no_rooms');
}));

test('Caller: an error inside HTTP 200 is a failure; the key goes in the header only', withKey(async () => {
  let seen;
  const call = H.liteCaller(async (url, init) => { seen = { url, init }; return { ok: true, status: 200, json: async () => ({ error: { code: 2001, message: 'no availability found' } }) }; });
  await assert.rejects(call('POST', `${H.API}/hotels/rates`, { a: 1 }), (e) => e.code === '2001');
  assert.equal(seen.init.headers['X-API-Key'], process.env.LITEAPI_KEY); assert.doesNotMatch(seen.url, /sand_/);
}));

test('Prebook then book: once only, with our reference; a lost answer is retried, a refusal is failed', withKey(async () => {
  const db = new DatabaseSync(':memory:');
  const offer = H.offerOf({ offerId: 'o1', rates: [rate(410, { rfn: true })] });
  const ctx = { stayId: 42, hotel: { id: 'lp2', name: 'Hotel Eldorado' }, offerId: 'o1', offer, input: INPUT, guest: H.parseGuest({ firstName: 'Sam', lastName: 'Lee', email: 'Sam@Example.com' }), lang: 'en' };
  assert.equal(ctx.guest.email, 'sam@example.com'); assert.equal(H.parseGuest({ firstName: '', lastName: 'x', email: 'a@b.co' }), null);
  const pre = await H.prebook(db, ctx, async (m, url, body) => { assert.equal(body.usePaymentSdk, true); return { data: { prebookId: 'pb1', transactionId: 'tr1', secretKey: 'pi_x_secret_y', price: 410, currency: 'CAD' } }; });
  assert.match(pre.ref, /^RB[0-9a-f]{18}$/); assert.equal(pre.secretKey, 'pi_x_secret_y'); assert.equal(pre.sandbox, true); assert.equal(pre.priceChanged, false);
  let books = 0; let sent;
  const ok = async (m, url, body) => { books += 1; sent = body; return { data: { bookingId: 'bk_ABC12345', hotelConfirmationCode: 'H77' } }; };
  const [a, b] = await Promise.all([H.book(db, pre.ref, ok), H.book(db, pre.ref, ok)]);
  assert.equal(books, 1, 'two taps, one booking');
  assert.equal(sent.clientReference, pre.ref); assert.deepEqual(sent.payment, { method: 'TRANSACTION_ID', transactionId: 'tr1' }); assert.equal(sent.holder.email, 'sam@example.com');
  const row = H.bookingByRef(db, pre.ref); assert.equal(row.status, 'booked'); assert.equal(H.shortCode(row), 'ABC12345'); assert.ok(a && b);
  // Lost answer -> stays payable/checkable; refusal -> failed.
  const pre2 = await H.prebook(db, ctx, async () => ({ data: { prebookId: 'pb2', transactionId: 'tr2', secretKey: 's2' } }));
  assert.equal((await H.book(db, pre2.ref, async () => { throw Object.assign(new Error('x'), { code: 'network' }); })).status, 'paying');
  assert.equal((await H.book(db, pre2.ref, async () => { throw Object.assign(new Error('declined'), { code: '4002' }); })).status, 'failed');
  assert.equal(H.bookingByRef(db, '../x'), null);
}));

test('Page: the sheet script is valid, escapes, and only adds the payment form hosts', () => {
  const html = H.clientScript();
  const js = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(js));
  assert.match(js, /window\.roamHotel=\{box:box,paid:paid\}/);
  const csp = H.addCsp("default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self'; connect-src 'self'; frame-src 'self'; form-action 'self'");
  assert.match(csp, /script-src 'self' 'unsafe-inline' https:\/\/payment-wrapper\.liteapi\.travel/);
  assert.match(csp, /frame-src 'self' https:\/\/js\.stripe\.com/);
  assert.match(csp, /form-action 'self'$/, 'nothing else changes');
  const v4 = require('fs').readFileSync(require('path').join(__dirname, '..', 'trip-planner-v4-page.js'), 'utf8');
  assert.match(v4, /window\.roamHotel\.box\(HQ, fr\)/, 'the sheet draws the box');
  assert.match(v4, /x\.kind === 'stay' && HP/, 'a booked stay leaves the tap-to-book list');
});

test('Return page lookup works on a fresh database (no booking made yet)', () => {
  const db = new DatabaseSync(':memory:');
  assert.equal(H.bookingByRef(db, 'RB0123456789abcdef01'), null);
});

test('Margin: 15% unless LITEAPI_MARGIN says otherwise; a few cents under the public price is rounding, not undercutting', withKey(() => {
  assert.equal(H.ratesBody(INPUT, {}).margin, 15);
  process.env.LITEAPI_MARGIN = '20'; assert.equal(H.ratesBody(INPUT, {}).margin, 20);
  process.env.LITEAPI_MARGIN = '90'; assert.equal(H.margin(), 15, 'out of range');
  delete process.env.LITEAPI_MARGIN;
  assert.ok(H.offerOf({ offerId: 'r', rates: [rate(451, { ssp: 451.05 })] }), 'sandbox: 451.00 vs 451.05');
  assert.equal(H.offerOf({ offerId: 'u', rates: [rate(392.21, { ssp: 451.05 })] }), null, 'no margin: undercuts');
}));
