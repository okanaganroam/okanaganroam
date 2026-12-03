'use strict';
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const T = require('../trip-book-all');
const B = require('../banker');
const TK = require('../tickets');

const NOW = new Date('2026-12-10T18:00:00Z');
const good = { tname: 'Winter Concert', tdate: '2026-12-20', ttime: '19:30', tprice: '35', tseats: '4', tcancel: '2' };
const id = (n) => `11111111-2222-4333-8444-${String(n).padStart(12, '0')}`;
const offers = new Map([[7, { venue_id: 7, paused: 0, terms_accepted_at: '2026-12-01', items: [] }]]);
const venue = (i) => (i === 7 ? { id: 7, name: 'Rotary Hall', site: 'okanagan' } : null);

function setup() { const db = new DatabaseSync(':memory:'); B.ensure(db); const book = TK.createTickets(db); return { db, book }; }
function fake(log = []) {
  const pis = new Map();
  return async (m, path, params) => {
    log.push(`${m} ${path.replace(/pi_\w+/, 'pi')}`);
    if (path === 'payment_intents') { const pi = { id: 'pi_' + pis.size, livemode: false, status: 'requires_capture', amount: Number(params.amount) }; pis.set(pi.id, pi); return pi; }
    if (path === 'refunds') return { id: 're_' + log.length, object: 'refund', status: 'succeeded' };
    const [, pid, act] = path.split('/'); const pi = pis.get(pid);
    if (act === 'cancel') { pi.status = 'canceled'; return pi; }
    if (act === 'capture') { pi.status = 'succeeded'; pi.amount_received = pi.amount; return pi; }
    throw new Error('unexpected ' + path);
  };
}

test('Tickets: validation gives plain reasons and stores clean values', () => {
  assert.equal(TK.validate({ ...good, tname: 'x' }, NOW).error, 'tix_name');
  assert.equal(TK.validate({ ...good, tdate: '2026-12-01' }, NOW).error, 'tix_date', 'past');
  assert.equal(TK.validate({ ...good, tdate: '2026-02-31' }, NOW).error, 'tix_date', 'not a day');
  assert.equal(TK.validate({ ...good, ttime: '25:00' }, NOW).error, 'tix_time');
  assert.equal(TK.validate({ ...good, tprice: 'free' }, NOW).error, 'tix_price');
  assert.equal(TK.validate({ ...good, tseats: '0' }, NOW).error, 'tix_seats');
  assert.equal(TK.validate({ ...good, tcancel: '3' }, NOW).error, 'tix_cancel');
  const v = TK.validate({ ...good, ttime: '9:05', tprice: '$35.50' }, NOW).ticket;
  assert.deepEqual([v.price_cents, v.time, v.seats, v.cancel_days], [3550, '09:05', 4, 2]);
});

test('Tickets: add, list for the venue, take off sale only before anything sells', () => {
  const { db, book } = setup();
  const a = book.add(7, good, NOW); assert.equal(a.ok, true);
  assert.equal(book.forVenue(7, NOW).length, 1); assert.equal(book.forVenue(8, NOW).length, 0);
  assert.equal(book.get(a.id).left, 4);
  db.prepare('INSERT INTO book_all_ticket_seats (order_id, ticket_id, qty) VALUES (?, ?, 2)').run(id(1), a.id);
  assert.equal(book.get(a.id).left, 2);
  assert.equal(book.remove(7, a.id).error, 'tix_sold');
  const b = book.add(7, { ...good, tname: 'Other Night' }, NOW); assert.equal(book.remove(8, b.id).error, 'tix_gone', 'not their ticket');
  assert.equal(book.remove(7, b.id).ok, true); assert.equal(book.forVenue(7, NOW).length, 1);
});

test('Tickets: the portal card is short, has no script, and shows the cancel-event path once something has sold', () => {
  const { db, book } = setup(); const a = book.add(7, good, NOW);
  const html = TK.renderSection({ tickets: book.forVenue(7, NOW), action: '/owner/t/bookings/tickets' });
  assert.match(html, /Winter Concert/); assert.match(html, /0 of 4 sold/); assert.match(html, /Take off sale/); assert.doesNotMatch(html, /<script|onclick/);
  db.prepare('INSERT INTO book_all_ticket_seats (order_id, ticket_id, qty) VALUES (?, ?, 1)').run(id(1), a.id);
  const sold = TK.renderSection({ tickets: book.forVenue(7, NOW), action: '/x', lang: 'fr' });
  assert.match(sold, /Annuler l’événement et rembourser tout le monde/); assert.match(sold, /name="sure" required/); assert.match(sold, /Billets d’événement/);
});

test('Quote: a ticket appears only on its date, at the business’s price, with seats left, for a joined business', () => {
  const { book } = setup(); const a = book.add(7, good, NOW).id;
  const q = T.quote(offers, venue, [], 2, '2026-12-20', book, [a]);
  assert.equal(q.stops.length, 1);
  assert.deepEqual([q.stops[0].name, q.stops[0].item, q.stops[0].total, q.stops[0].cancelHours, q.stops[0].ticketId, q.total], ['Rotary Hall', 'Winter Concert', 7000, 48, a, 7000]);
  assert.equal(T.quote(offers, venue, [], 2, '2026-12-21', book, [a]).stops.length, 0, 'wrong day');
  assert.equal(T.quote(offers, venue, [], 5, '2026-12-20', book, [a]).soldOut[0], 'Winter Concert', 'more guests than seats');
  assert.equal(T.quote(new Map(), venue, [], 2, '2026-12-20', book, [a]).stops.length, 0, 'business not joined');
  assert.equal(T.quote(offers, venue, [], 2, '2026-12-20', book, [a, a, 'x']).stops.length, 1, 'no double, no junk');
  const none = book.add(7, { ...good, tname: 'No Refunds Show', tcancel: '0' }, NOW).id;
  assert.equal(T.quote(offers, venue, [], 1, '2026-12-20', book, [none]).stops[0].policy, 'Not refundable');
});

test('Checkout: seats are taken at the hold; the last seat goes to one guest only; failures give the seats back', async () => {
  const { db, book } = setup(); const a = book.add(7, { ...good, tseats: '3' }, NOW).id;
  const mk = () => T.quote(offers, venue, [], 2, '2026-12-20', book, [a]);
  const log = [];
  const one = await T.checkout(db, mk(), { orderId: id(1), date: '2026-12-20' }, fake(log));
  assert.equal(one.ok, true); assert.equal(book.get(a).left, 1);
  const line = db.prepare('SELECT business, guest_cents, practice FROM banker_bookings WHERE ref = ?').get(`PAY-${id(1)}-0`);
  assert.deepEqual({ ...line }, { business: 'Test: Rotary Hall', guest_cents: 7000, practice: 1 });
  // One seat left, two guests ask: the quote itself says sold out.
  assert.equal(mk().stops.length, 0); assert.equal(mk().soldOut.length, 1);
  // A stale quote (taken before the seats went) is refused at the hold and the hold is cancelled: $0.
  const stale = { ...mk(), stops: [{ id: 7, name: 'Rotary Hall', site: 'okanagan', item: 'Winter Concert', each: 3500, total: 7000, cancelHours: 48, ticket: true, ticketId: a, qty: 2 }], total: 7000, guests: 2 };
  const log2 = []; const r2 = await T.checkout(db, stale, { orderId: id(2), date: '2026-12-20' }, fake(log2));
  assert.deepEqual([r2.ok, r2.error, r2.charged], [false, 'sold_out', 0]); assert.ok(log2.some((l) => l.endsWith('/cancel'))); assert.equal(book.get(a).left, 1);
  // A failing stop gives the seats back.
  const one1 = { ...stale, stops: [{ ...stale.stops[0], qty: 1, total: 3500 }], total: 3500, guests: 1 };
  const r3 = await T.checkout(db, one1, { orderId: id(3), date: '2026-12-20', failStop: 0 }, fake());
  assert.equal(r3.error, 'stop_failed'); assert.equal(book.get(a).left, 1);
});

test('Guest cancel gives the seats back; organizer cancel refunds everyone, frees seats, emails guests, ends sales', async () => {
  const { db, book } = setup(); const a = book.add(7, { ...good, tseats: '10' }, NOW).id;
  const mk = (g) => T.quote(offers, venue, [], g, '2026-12-20', book, [a]);
  const f = fake();
  const o1 = await T.checkout(db, mk(2), { orderId: id(1), date: '2026-12-20', lang: 'en' }, f);
  const o2 = await T.checkout(db, mk(3), { orderId: id(2), date: '2026-12-20', lang: 'fr' }, f);
  db.prepare('UPDATE book_all_orders SET email = ? WHERE order_id = ?').run('one@guest.example', id(1));
  db.prepare('UPDATE book_all_orders SET email = ? WHERE order_id = ?').run('deux@guest.example', id(2));
  assert.equal(book.get(a).left, 5);
  // Guest 1 cancels inside the window (two days before): seats return.
  const c = await T.cancelOrder(db, o1.cancelToken, f, { now: Date.parse('2026-12-15T12:00:00Z') });
  assert.equal(c.ok, true); assert.equal(book.get(a).left, 7);
  // Organizer cancels the event: only guest 2 is left to refund; sales end.
  const sent = [];
  const r = await T.cancelEvent(db, a, f, { notify: (done) => T.sendEventCancelEmails(db, done, async (m) => sent.push(m)) });
  assert.deepEqual([r.ok, r.refunded, r.amount, r.failed], [true, 1, 10500, 0]);
  assert.equal(book.get(a).left, 10); assert.equal(book.get(a).active, 0);
  assert.equal(db.prepare("SELECT status FROM banker_bookings WHERE ref = ?").get(`PAY-${id(2)}-0`).status, 'refunded');
  assert.equal(sent.length, 1); assert.match(sent[0].subject, /^\[TEST\] Événement annulé/); assert.match(sent[0].text, /deux@guest\.example/);
  assert.equal(T.quote(offers, venue, [], 1, '2026-12-20', book, [a]).stops.length, 0, 'off sale');
  const again = await T.cancelEvent(db, a, f); assert.equal(again.refunded, 0, 'a second run refunds nothing twice');
  // Emails say tickets, not people.
  const g = T.guestEmail({ id: id(5), lang: 'en', code: 'ABC123', date: '2026-12-20', guests: 2, total: 7000, stops: [{ name: 'Rotary Hall', item: 'Winter Concert', time: '19:30', ticket: true, total: 7000, cancelHours: 48 }] });
  assert.match(g.text, /Winter Concert \(19:30\), 2 tickets, \$70/);
});

test('Failed refund keeps the event cancelled and says how many are left', async () => {
  const { db, book } = setup(); const a = book.add(7, good, NOW).id;
  await T.checkout(db, T.quote(offers, venue, [], 1, '2026-12-20', book, [a]), { orderId: id(1), date: '2026-12-20' }, fake());
  const bad = async () => { throw new Error('down'); };
  const r = await T.cancelEvent(db, a, bad);
  assert.deepEqual([r.ok, r.failed, r.refunded], [false, 1, 0]); assert.equal(book.get(a).active, 0);
  const ok = await T.cancelEvent(db, a, fake()); assert.equal(ok.ok, true); assert.equal(ok.refunded, 1, 'trying again finishes it');
});

test('Trip card script: still valid JavaScript in both languages, reads events from the plan, and offers "book that day"', () => {
  for (const fr of [false, true]) {
    const html = T.clientScript(fr);
    const code = html.replace(/^<script>/, '').replace(/<\/script>$/, '');
    assert.doesNotThrow(() => new Function(code), fr ? 'fr' : 'en');
    assert.match(code, /data-trip-ref\^="event:"/); assert.match(code, /events:ev/); assert.match(code, /data-ba-day/);
    assert.match(code, fr ? /Choisir ce jour/ : /Book that day/);
  }
});

test('Practice booking takes seats too: the last seats go once, a repeat tap adds nothing, a sold-out event is refused', () => {
  const { db, book } = setup(); const a = book.add(7, { ...good, tseats: '3' }, NOW).id;
  const mk = (g) => T.quote(offers, venue, [], g, '2026-12-20', book, [a]);
  const r1 = T.bookPractice(db, mk(2), id(1), '2026-12-20');
  assert.equal(r1.ok, true); assert.equal(book.get(a).left, 1);
  assert.equal(T.bookPractice(db, mk(1), id(1), '2026-12-20').repeat, true, 'same order again');
  assert.equal(book.get(a).left, 1, 'a repeat tap takes no more seats');
  const stale = { ...mk(1), stops: [{ id: 7, name: 'Rotary Hall', site: 'okanagan', item: 'Winter Concert', each: 3500, total: 7000, cancelHours: 48, ticket: true, ticketId: a, qty: 2 }], total: 7000, guests: 2 };
  assert.deepEqual(T.bookPractice(db, stale, id(2), '2026-12-20'), { ok: false, error: 'sold_out' });
  assert.equal(db.prepare("SELECT COUNT(*) n FROM banker_bookings WHERE ref LIKE ?").get(`TRIP-${id(2)}-%`).n, 0, 'nothing booked');
  T.clearTestRecords(db); assert.equal(book.get(a).left, 3, 'test records give the seats back');
});

test('How was it: the morning after, once, only for kept stops, test inbox, then the address is wiped', async () => {
  const { db, book } = setup(); const a = book.add(7, good, NOW).id;
  const r = await T.checkout(db, T.quote(offers, venue, [], 2, '2026-12-20', book, [a]), { orderId: id(1), date: '2026-12-20', lang: 'fr' }, fake());
  db.prepare('UPDATE book_all_orders SET email = ? WHERE order_id = ?').run('g@guest.example', id(1));
  const sent = []; const send = async (m) => sent.push(m);
  const opts = { siteName: 'Okanagan Roam', venueLink: (s, lang) => `https://okanaganroam.com${lang === 'fr' ? '/fr' : ''}/kelowna/wineries/rotary#visitor-tips` };
  assert.equal(await T.sendThanks(db, send, { ...opts, now: Date.parse('2026-12-20T20:00:00Z') }), 0, 'not on the visit day');
  const next = Date.parse('2026-12-21T18:00:00Z');
  assert.equal(await T.sendThanks(db, send, { ...opts, now: next }), 1);
  assert.match(sent[0].subject, /^\[TEST\] Comment était votre sortie/); assert.match(sent[0].text, /g@guest\.example/); assert.match(sent[0].text, /\/fr\/kelowna\/wineries\/rotary#visitor-tips/);
  assert.equal(await T.sendThanks(db, send, { ...opts, now: next }), 0, 'once only');
  // A cancelled trip gets no thank-you.
  const r2 = await T.checkout(db, T.quote(offers, venue, [], 1, '2026-12-20', book, [a]), { orderId: id(2), date: '2026-12-20' }, fake());
  db.prepare('UPDATE book_all_orders SET email = ? WHERE order_id = ?').run('h@guest.example', id(2));
  await T.cancelOrder(db, r2.cancelToken, fake(), { now: Date.parse('2026-12-10T12:00:00Z') });
  assert.equal(await T.sendThanks(db, send, { ...opts, now: next }), 0);
  // The hourly check sends the thanks first, then wipes the address.
  const db2 = new DatabaseSync(':memory:'); B.ensure(db2); const book2 = TK.createTickets(db2); const a2 = book2.add(7, good, NOW).id;
  await T.checkout(db2, T.quote(offers, venue, [], 2, '2026-12-20', book2, [a2]), { orderId: id(3), date: '2026-12-20' }, fake());
  db2.prepare('UPDATE book_all_orders SET email = ?').run('i@guest.example');
  const s2 = []; await T.sendReminders(db2, async (m) => s2.push(m), () => null, { now: next, ...opts });
  assert.equal(s2.filter((m) => /How was your/.test(m.subject)).length, 1);
  assert.equal(db2.prepare('SELECT email FROM book_all_orders').get().email, null);
});
