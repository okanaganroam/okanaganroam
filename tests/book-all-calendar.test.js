'use strict';
// Book All "Add to calendar" (2026-12-03): every paid booking gets an .ics file behind its ticket code and a Google
// Calendar link. In-memory databases only.
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const T = require('../trip-book-all');
const B = require('../banker');
const TK = require('../tickets');
const D = require('../door');

const NOW = new Date('2026-12-10T18:00:00Z');
const good = { tname: 'Winter Concert', tdate: '2026-12-20', ttime: '19:30', tprice: '35', tseats: '10', tcancel: '2' };
const id = (n) => `11111111-2222-4333-8444-${String(n).padStart(12, '0')}`;
const offers = new Map([[7, { venue_id: 7, paused: 0, terms_accepted_at: '2026-12-01', items: [] }]]);
const venue = (i) => (i === 7 ? { id: 7, name: 'Rotary Hall', site: 'okanagan' } : null);
function fake() {
  const pis = new Map();
  return async (m, p, params) => {
    if (p === 'payment_intents') { const pi = { id: 'pi_' + pis.size, livemode: false, status: 'requires_capture', amount: Number(params.amount) }; pis.set(pi.id, pi); return pi; }
    if (p === 'refunds') return { id: 're_1', object: 'refund', status: 'succeeded' };
    const [, pid, act] = p.split('/'); const pi = pis.get(pid);
    if (act === 'capture') { pi.status = 'succeeded'; pi.amount_received = pi.amount; return pi; }
    if (act === 'cancel') { pi.status = 'canceled'; return pi; }
    throw new Error(p);
  };
}
const place = (s) => (s.id === 7 ? 'Rotary Hall, 1 Main St, Kelowna' : '');
const opts = { origin: 'https://okanaganroam.com', brand: 'Okanagan Roam', place };

async function bookedTicket(guests = 2) {
  const db = new DatabaseSync(':memory:'); B.ensure(db); const book = TK.createTickets(db);
  const a = book.add(7, good, NOW).id;
  const r = await T.checkout(db, T.quote(offers, venue, [], guests, '2026-12-20', book, [a]), { orderId: id(1), date: '2026-12-20' }, fake());
  assert.equal(r.ok, true);
  return { db, token: r.cancelToken, code: D.doorCode(r.cancelToken) };
}

test('Calendar file: a ticket with a time is a 2-hour event in Pacific time, with the place and the ticket link, never the cancel link', async () => {
  const { db, token, code } = await bookedTicket();
  const o = T.orderByDoor(db, code);
  assert.equal(o.code, T.cancelInfo(db, token).code);
  const ics = T.bookingIcs(o, opts);
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/); assert.match(ics, /END:VCALENDAR\r\n$/);
  assert.match(ics, /DTSTART;TZID=America\/Vancouver:20261220T193000/);
  assert.match(ics, /DTEND;TZID=America\/Vancouver:20261220T213000/);
  assert.match(ics, /SUMMARY:Rotary Hall: Winter Concert/);
  assert.match(ics, /LOCATION:Rotary Hall\\, 1 Main St\\, Kelowna/);
  assert.match(ics, new RegExp(`URL:https://okanaganroam.com/t/${code}`));
  assert.match(ics, /Booking code: [0-9A-F]{6}/);
  assert.match(ics, new RegExp(`UID:${id(1)}-0@okanaganroam.com`));
  assert.doesNotMatch(ics, new RegExp(token)); assert.doesNotMatch(ics, /cancel/i);
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, 'lines are folded');
  assert.equal(T.orderByDoor(db, 'f'.repeat(32)), null); assert.equal(T.orderByDoor(db, '../x'), null);
});

test('Calendar file: stops without a time are all-day; cancelled stops are left out; French', () => {
  const order = { orderId: id(2), code: 'ABC123', door: 'a'.repeat(32), date: '2026-12-31', guests: 3, lang: 'fr',
    stops: [{ i: 0, id: 7, name: 'Cave du lac', item: 'Dégustation', total: 9000 }, { i: 1, id: 9, name: 'Gone', item: 'Tour', total: 1000, cancelled: true }] };
  const ics = T.bookingIcs(order, opts);
  assert.match(ics, /DTSTART;VALUE=DATE:20261231/); assert.match(ics, /DTEND;VALUE=DATE:20270101/, 'ends the next day, across the year');
  assert.match(ics, /Code de réservation : ABC123/); assert.match(ics, /3 personnes/);
  assert.doesNotMatch(ics, /Gone/); assert.doesNotMatch(ics, /URL:/, 'no ticket link when there are no tickets');
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 1);
});

test('Google Calendar link: one timed event for a single ticket; an all-day event listing every stop otherwise; nothing when all cancelled', async () => {
  const { db, code } = await bookedTicket(4);
  const one = new URL(T.googleCalendarUrl(T.orderByDoor(db, code), opts));
  assert.equal(one.origin + one.pathname, 'https://calendar.google.com/calendar/render');
  assert.equal(one.searchParams.get('dates'), '20261220T193000/20261220T213000');
  assert.equal(one.searchParams.get('ctz'), 'America/Vancouver');
  assert.equal(one.searchParams.get('text'), 'Rotary Hall: Winter Concert');
  assert.equal(one.searchParams.get('location'), 'Rotary Hall, 1 Main St, Kelowna');
  assert.match(one.searchParams.get('details'), /4 tickets \(19:30\)/);
  const two = { orderId: id(3), code: 'XYZ789', door: 'b'.repeat(32), date: '2026-12-20', guests: 2, lang: 'en',
    stops: [{ i: 0, id: 7, name: 'Lakeside', item: 'Tasting', total: 5000 }, { i: 1, id: 8, name: 'Valley', item: 'Tour', total: 8000 }] };
  const u = new URL(T.googleCalendarUrl(two, opts));
  assert.equal(u.searchParams.get('dates'), '20261220/20261221');
  assert.equal(u.searchParams.get('text'), 'Your Okanagan Roam day (XYZ789)');
  assert.match(u.searchParams.get('details'), /- Lakeside: Tasting, 2 people\n- Valley: Tour, 2 people/);
  assert.equal(u.searchParams.get('location'), null);
  assert.equal(T.googleCalendarUrl({ ...two, stops: two.stops.map((s) => ({ ...s, cancelled: true })) }, opts), '');
});

test('Buttons on the ticket page, the cancel page and in the confirmation email', async () => {
  const { db, token, code } = await bookedTicket();
  const o = T.orderByDoor(db, code);
  const btn = T.calendarButtons(o, opts);
  assert.match(btn, new RegExp(`href="/t/${code}/calendar.ics"`)); assert.match(btn, /Add to calendar/); assert.match(btn, /href="https:\/\/calendar\.google\.com/);
  assert.match(btn, /&amp;/, 'the Google link is escaped in HTML');
  assert.match(T.calendarButtons({ ...o, lang: 'fr' }, opts), /Ajouter au calendrier/);
  const guest = D.ticketPage(D.ticketInfo(db, code), { url: `https://okanaganroam.com/t/${code}`, calendar: btn });
  assert.match(guest, /calendar\.ics/);
  const cancel = T.cancelPage(T.cancelInfo(db, token), { calendar: btn });
  assert.match(cancel, /calendar\.ics/); assert.match(cancel, /\.calb\{/);
  const g = T.guestEmail({ id: id(5), lang: 'en', code: 'ABC123', date: '2026-12-20', guests: 2, total: 7000, calendarUrl: `https://okanaganroam.com/t/${code}/calendar.ics`, stops: [{ name: 'Rotary Hall', item: 'Winter Concert', total: 7000, cancelHours: 48 }] });
  assert.match(g.text, new RegExp(`Add it to your calendar: https://okanaganroam.com/t/${code}/calendar.ics`));
  const f = T.guestEmail({ id: id(5), lang: 'fr', code: 'ABC123', date: '2026-12-20', guests: 2, total: 7000, calendarUrl: 'https://okanaganroam.com/t/x/calendar.ics', stops: [{ name: 'A', item: 'B', total: 7000, cancelHours: 48 }] });
  assert.match(f.text, /Ajoutez-le à votre calendrier/);
});

test('Trip page: Apple Pay / Google Pay buttons sit above the card form, ask the wallet for the email, and the card form drops its own wallet tabs', () => {
  for (const fr of [false, true]) {
    const js = T.clientScript(fr, {});
    assert.doesNotThrow(() => new Function(js.replace(/^<script>/, '').replace(/<\/script>$/, '')));
    assert.match(js, /create\('expressCheckout'/); assert.match(js, /emailRequired:true/);
    assert.match(js, /wallets:\{applePay:'never',googlePay:'never'\}/);
    assert.match(js, /link:'never'/); assert.match(js, /paymentFailed/);
    assert.match(js, fr ? /ou payez par carte/ : /or pay with card/);
    assert.match(js, /captureMethod:'manual'/g);
    assert.equal((js.match(/captureMethod:'manual'/g) || []).length, 2, 'both the wallet and the card form only hold the money');
  }
});
