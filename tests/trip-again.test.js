// Book it again (2026-12-04, trip-again.js): reopen a past Book All day or hotel stay, ready to pay.
const test = require('node:test');
const assert = require('node:assert/strict');
const ag = require('../trip-again');
const mb = require('../my-bookings');
const tba = require('../trip-book-all');

const TOK = 'e'.repeat(48);
const REF = 'RB1234567890abcdef12';
const order = { lang: 'en', guests: 2, date: '2027-01-05', code: 'ABC', door: 'c'.repeat(32), stops: [
  { id: 1, name: 'Quails Gate', item: 'Tasting', cancelled: false },
  { id: 2, name: 'Night market', item: 'Ticket', ticket: true, ticketId: 9, cancelled: false },
  { id: 1, name: 'Quails Gate', item: 'Lunch', cancelled: false },
  { id: 3, name: 'Old Vines', item: 'Dinner', cancelled: true },
] };
const deps = { orderInfo: (k) => (k === TOK ? order : null), hotelRow: (r) => (r === REF ? { status: 'booked', lang: 'en', venue_id: 7, hotel_name: 'Hotel Eldorado', adults: 3, rooms: 1, kids: 0, arrive: '2027-02-12', leave: '2027-02-14' } : null) };

test('next dates: same weekday and length, at least a week out', () => {
  const d = ag.nextDates('2027-02-12', '2027-02-14', Date.parse('2027-03-01T18:00:00Z')); // a Friday, 2 nights; today Mon Mar 1
  assert.deepEqual(d, { arrive: '2027-03-12', leave: '2027-03-14', nights: 2 });
  assert.equal(new Date(`${d.arrive}T12:00:00Z`).getUTCDay(), 5);
});

test('lookup: a Book All day keeps its bookable places once each, without event tickets; never a door code', () => {
  const i = ag.lookup(null, { b: TOK }, deps);
  assert.deepEqual(i.places, [{ id: 1, name: 'Quails Gate' }, { id: 3, name: 'Old Vines' }]);
  assert.equal(ag.lookup(null, { b: 'c'.repeat(32) }, deps), null);
  assert.equal(ag.lookup(null, { h: REF }, deps).stay.name, 'Hotel Eldorado');
  assert.equal(ag.lookup(null, {}, deps), null);
});

test('page: Book All reads the places from the list it draws under; hotel shows the room picker; off falls back to place pages', () => {
  const day = ag.page(ag.lookup(null, { b: TOK }, deps), { bookAll: '<script>/*ba*/</script>' });
  assert.match(day, /<div id="t3Result"><ul class="v4-days"><li data-venue-id="1">Quails Gate<\/li><li data-venue-id="3">Old Vines<\/li><\/ul><\/div>/);
  assert.match(day, /\/\*ba\*\//);
  const off = ag.page(ag.lookup(null, { b: TOK }, deps), { link: (id) => `/p/${id}` });
  assert.match(off, /href="\/p\/1"/); assert.doesNotMatch(off, /t3Result/);
  const stay = ag.page(ag.lookup(null, { h: REF }, deps), { hotel: '<script>/*h*/</script>', now: Date.parse('2027-03-01T18:00:00Z') });
  assert.match(stay, /id="agA" min="[0-9-]+" value="2027-03-12"/);
  assert.match(stay, /<option selected>3<\/option>/); // adults kept
  assert.match(stay, /roamHotel\.box\(\{stayId:7/);
  assert.match(ag.page(null, { fr: true }), /Ce lien a expiré/);
});

test('links: My bookings, the rating page and the thank-you emails offer Book again', () => {
  const keys = { hotels: [REF], orders: [TOK] };
  const mdeps = { venue: () => null, hotelRow: (r) => ({ ...deps.hotelRow(r), ref: r }), orderInfo: deps.orderInfo, shortCode: () => 'X', canCancel: () => false, freeCancelText: () => '', calendar: () => '' };
  const html = mb.page(mb.collect(keys, mdeps), keys, { deps: mdeps });
  assert.match(html, new RegExp(`/trip/again\\?h=${REF}`));
  assert.match(html, new RegExp(`/trip/again\\?b=${TOK}`));
  assert.equal(ag.againUrl('https://x.com', TOK, true), `https://x.com/fr/trip/again?b=${TOK}`);
  const e = tba.thanksEmail({ ...order, i: 0, stops: order.stops.map((s, i) => ({ ...s, i })) }, {}, 'Okanagan Roam', 'info@okanaganroam.com', { again: ag.againUrl('https://okanaganroam.com', TOK) });
  assert.match(e.text, /Book the same day again: https:\/\/okanaganroam\.com\/trip\/again\?b=e{48}/);
  const fb = require('../trip-feedback');
  assert.match(fb.hotelThanksEmail({ ref: REF, lang: 'en', first_name: 'S', hotel_name: 'H', arrive: '2027-02-12' }, { base: 'https://okanaganroam.com' }).text, /Book the same hotel again: https:\/\/okanaganroam\.com\/trip\/again\?h=RB/);
  assert.match(fb.page({ key: REF, info: { kind: 'hotel', title: 'H', date: '2027-02-12', lang: 'en', places: [] } }), /\/trip\/again\?h=RB1234567890abcdef12/);
});
