// My bookings page (2026-12-04, my-bookings.js): one page for hotel stays + Book All days. Pure functions, no database.
const test = require('node:test');
const assert = require('node:assert/strict');
const mb = require('../my-bookings');

const REF = 'RB' + 'a'.repeat(18);
const TOK = 'b'.repeat(48);
const DOOR = 'c'.repeat(32);

const deps = {
  venue: (id) => ({ 1: { name: 'Hotel Eldorado', address: '500 Cook Rd, Kelowna', lat: 49.85, lng: -119.48 }, 2: { name: 'Myra Canyon', address: 'Myra Forest Service Rd', lat: null, lng: null } }[id] || null),
  hotelRow: (ref) => (ref === REF ? { ref, status: 'booked', venue_id: 1, hotel_name: 'Hotel Eldorado', arrive: '2027-02-10', leave: '2027-02-12', room: 'King', refundable: 1, free_cancel_until: '2027-02-08 06:59:00', confirmation: 'H123', sandbox: 1 } : null),
  orderInfo: (tok) => (tok === TOK ? { door: DOOR, code: 'ABC123', date: '2027-02-11', guests: 2, stops: [{ id: 2, name: 'Myra Canyon', item: 'Bike tour', ticket: true, ticketId: 7, time: '10:00', qty: 2, cancelled: false }, { id: 3, name: 'Gone Cafe', item: 'Lunch', cancelled: true }] } : null),
  shortCode: () => 'HOTELCD', canCancel: () => true, freeCancelText: () => 'Feb 7, 10:59 PM', calendar: (door) => `<p class="cal"><a class="calb" href="/t/${door}/calendar.ics">Add to calendar</a></p>`,
};

test('parseKeys keeps only well-formed secrets, deduped and capped; never a door code', () => {
  const k = mb.parseKeys({ h: `${REF},${REF},nope,RB123`, b: `${TOK},${DOOR},<script>` });
  assert.deepEqual(k, { hotels: [REF], orders: [TOK] });
  const many = mb.parseKeys({ b: Array.from({ length: 20 }, (_, i) => String(i % 10).repeat(48)).join(',') });
  assert.equal(many.orders.length, 10); // only 10 distinct
  assert.deepEqual(mb.parseKeys({}), { hotels: [], orders: [] });
});

test('collect puts bookings in date order, hotel after the day plans on the same day', () => {
  const items = mb.collect({ hotels: [REF], orders: [TOK] }, deps);
  assert.deepEqual(items.map((i) => i.kind), ['hotel', 'day']); // Feb 10 hotel, Feb 11 day
  const same = mb.collect({ hotels: [REF], orders: [TOK] }, { ...deps, orderInfo: (t) => ({ ...deps.orderInfo(t), date: '2027-02-10' }) });
  assert.deepEqual(same.map((i) => i.kind), ['day', 'hotel']);
  assert.equal(mb.collect({ hotels: ['RB' + 'f'.repeat(18)], orders: [] }, deps).length, 0); // unknown ref: nothing
});

test('page shows codes, directions, tickets, calendar and each booking\'s own see-or-cancel link', () => {
  const keys = { hotels: [REF], orders: [TOK] };
  const html = mb.page(mb.collect(keys, deps), keys, { deps });
  assert.match(html, /My bookings/);
  assert.match(html, /HOTELCD/);
  assert.match(html, /ABC123/);
  assert.match(html, new RegExp(`/trip/hotel/done\\?ref=${REF}`));
  assert.match(html, new RegExp(`/book-all/cancel/${TOK}`));
  assert.match(html, new RegExp(`/t/${DOOR}"`)); // tickets
  assert.match(html, /calendar\.ics/);
  assert.match(html, /destination=49\.85%2C-119\.48/); // hotel directions by pin
  assert.match(html, /destination=Myra%20Canyon%2C%20Myra%20Forest%20Service%20Rd/); // no pin: by name + address
  assert.match(html, /Gone Cafe[\s\S]*Cancelled/);
  assert.match(html, /noindex/);
});

test('empty page offers to plan a trip, in French too', () => {
  const html = mb.page([], { hotels: [], orders: [] }, { fr: true, deps });
  assert.match(html, /Aucune réservation/);
  assert.match(html, /href="\/fr\/trip"/);
});

test('names are escaped', () => {
  const evil = { ...deps, hotelRow: (r) => ({ ...deps.hotelRow(r), hotel_name: '<img src=x onerror=alert(1)>' }) };
  const keys = { hotels: [REF], orders: [] };
  const html = mb.page(mb.collect(keys, evil), keys, { deps: evil });
  assert.ok(!html.includes('<img src=x'));
});
