'use strict';
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const T = require('../trip-book-all');
const B = require('../banker');

function fakeStripe(log) {
  return async (m, path, body, key) => {
    log.push([path, body && body.amount, key]);
    if (path === 'payment_intents') return { id: 'pi_1', livemode: false, status: 'requires_capture' };
    if (path.endsWith('/capture')) return { status: 'succeeded', amount_received: 30000 };
    if (path === 'refunds') return { id: 're_' + log.length, object: 'refund', status: 'succeeded' }; // real Stripe refunds have no livemode field
    return {};
  };
}
const q = { guests: 2, date: '2026-12-20', total: 30000, stops: [
  { id: 1, name: 'Snow Tours', site: 'okanagan', item: 'Snowshoe', total: 10000, cancelHours: 48 },
  { id: 2, name: 'Last Minute Spa', site: 'okanagan', item: 'Massage', total: 20000, cancelHours: 168 }] };
const ID = '11111111-2222-3333-4444-555555555555';

test('Cancel: refunds only stops inside their window, once, and tells the business', async () => {
  const db = new DatabaseSync(':memory:'); B.ensure(db);
  const log = [];
  const r = await T.checkout(db, q, { orderId: ID, date: q.date, scenario: 'approve' }, fakeStripe(log));
  assert.equal(r.ok, true); assert.match(r.cancelToken, /^[a-f0-9]{48}$/);
  const now = Date.parse('2026-12-16T12:00:00Z'); // 3.8 days before: Snow Tours (48h) yes, Spa (7 days) no
  const info = T.cancelInfo(db, r.cancelToken, now);
  assert.deepEqual(info.stops.map((s) => s.refundable), [true, false]);
  assert.equal(info.refund, 10000);
  const sent = [];
  const out = await T.cancelOrder(db, r.cancelToken, fakeStripe(log), { now, notify: (i, st) => T.sendCancelEmails(db, i, st, async (m) => sent.push(m), () => 'owner@example.com') });
  assert.equal(out.ok, true); assert.equal(out.amount, 10000); assert.deepEqual(out.kept, ['Last Minute Spa']);
  const refund = log.find((l) => l[0] === 'refunds');
  assert.deepEqual(refund, ['refunds', '10000', `${ID}-refund-0`]);
  assert.equal(db.prepare("SELECT status FROM banker_bookings WHERE ref = ?").get(`PAY-${ID}-0`).status, 'refunded');
  assert.equal(db.prepare("SELECT status FROM banker_bookings WHERE ref = ?").get(`PAY-${ID}-1`).status, 'confirmed');
  assert.equal(sent.length, 1); assert.match(sent[0].subject, /^\[TEST\] Cancelled: Snowshoe/); assert.notEqual(sent[0].to, 'owner@example.com', 'test inbox until live');
  const again = await T.cancelOrder(db, r.cancelToken, fakeStripe(log), { now });
  assert.equal(again.ok, false); assert.equal(again.error, 'outside_window');
  assert.equal(log.filter((l) => l[0] === 'refunds').length, 1, 'no second refund');
  assert.match(T.cancelPage(T.cancelInfo(db, r.cancelToken, now)), /Cancelled and refunded/);
});

test('Cancel: bad or unknown links, live-mode refunds and not-refundable stops are refused', async () => {
  const db = new DatabaseSync(':memory:'); B.ensure(db);
  assert.equal(T.cancelInfo(db, 'nope'), null);
  assert.equal((await T.cancelOrder(db, 'a'.repeat(48), fakeStripe([]))).error, 'not_found');
  assert.match(T.cancelPage(null), /Booking not found/);
  const r = await T.checkout(db, { ...q, stops: [{ ...q.stops[0], cancelHours: 0 }], total: 10000 }, { orderId: ID, date: q.date }, async (m, p) => (p === 'payment_intents' ? { id: 'pi', livemode: false, status: 'requires_capture' } : { status: 'succeeded', amount_received: 10000 }));
  assert.equal((await T.cancelOrder(db, r.cancelToken, fakeStripe([]), { now: Date.parse('2026-12-01T00:00:00Z') })).error, 'outside_window');
  const db2 = new DatabaseSync(':memory:'); B.ensure(db2);
  const r2 = await T.checkout(db2, q, { orderId: ID, date: q.date }, fakeStripe([]));
  const live = async () => ({ object: 'error', status: 'failed' });
  assert.equal((await T.cancelOrder(db2, r2.cancelToken, live, { now: Date.parse('2026-12-01T00:00:00Z') })).error, 'refund_failed');
});

test('Cancel: the guest email carries the link', () => {
  const e = T.guestEmail({ stops: [{ name: 'A', item: 'B', total: 100 }], guests: 1, date: '2026-12-20', total: 100, code: 'ABC', cancelUrl: 'https://okanaganroam.com/book-all/cancel/x' });
  assert.match(e.text, /Need to cancel\? Use this link: https:\/\/okanaganroam\.com\/book-all\/cancel\/x/);
});

test('Cancel page: deadline shows the last full day', () => {
  const html = T.cancelPage({ code: 'X', date: '2026-12-20', guests: 2, refund: 100, stops: [{ name: 'A', item: 'B', total: 100, refundable: true, until: '2026-12-18T08:00:00.000Z' }] });
  assert.match(html, /Free to cancel until the end of December 17/);
});

test('Cancel policy is shown before paying and in the confirmation (EN + FR)', () => {
  assert.equal(T.policyLine(0), 'Not refundable');
  assert.equal(T.policyLine(24), 'Free to cancel until 1 day before');
  assert.equal(T.policyLine(168, true), 'Annulation gratuite jusqu’à 7 jours avant');
  const q = T.quote(new Map([[5, { items: [{ name: 'Tour', price_cents: 1000, guests: 8, days: ['sun'], times: 'any time' }], terms_accepted_at: 'x', paused: 0, blocked: [], cancel_hours: 72 }]]), (id) => ({ id, name: 'Tours Co' }), [5], 2, '2026-12-20');
  assert.equal(q.stops[0].policy, 'Free to cancel until 3 days before');
  assert.match(T.clientScript(false), /esc\(s\.policy\)/);
  assert.match(T.clientScript(true), /esc\(s\.policyFr\)/);
  assert.match(T.guestEmail({ stops: q.stops, guests: 2, date: '2026-12-20', total: 2000, code: 'X' }).text, /\$20 \(free to cancel until 3 days before\)/);
});

test('French guests get a French confirmation and cancel page', async () => {
  const db = new DatabaseSync(':memory:'); B.ensure(db);
  const r = await T.checkout(db, q, { orderId: ID, date: q.date, lang: 'fr' }, fakeStripe([]));
  const info = T.cancelInfo(db, r.cancelToken, Date.parse('2026-12-16T12:00:00Z'));
  assert.equal(info.lang, 'fr');
  const page = T.cancelPage(info);
  assert.match(page, /<html lang="fr">/);
  assert.match(page, /Annulation gratuite jusqu’à la fin du 17 décembre/);
  assert.match(page, /Annuler et rembourser 100\s\$/);
  assert.match(T.cancelPage(info, { result: { ok: true, amount: 10000, kept: ['Last Minute Spa'] } }), /Annulé\. 100\s\$ vous sera remboursé.*Toujours réservé : Last Minute Spa/);
  assert.match(T.cancelPage(null, { lang: 'fr' }), /Réservation introuvable/);
  const e = T.guestEmail({ lang: 'fr', stops: q.stops, guests: 2, date: '2026-12-20', total: 30000, code: 'ABC', cancelUrl: 'https://okanaganroam.com/book-all/cancel/x' });
  assert.match(e.subject, /^C’est réservé : votre sortie du dimanche 20 décembre 2026 \(ABC\)/);
  assert.match(e.text, /2 personnes, 100\s\$ \(annulation gratuite jusqu’à 2 jours avant\)/);
  assert.match(e.text, /Besoin d’annuler\? Utilisez ce lien : https:\/\/okanaganroam\.com\/book-all\/cancel\/x/);
  assert.match(T.guestEmail({ stops: q.stops, guests: 2, date: '2026-12-20', total: 1, code: 'A' }).subject, /^You’re booked: your Sunday, December 20, 2026 trip/);
  assert.match(T.clientScript(true), /lang:'fr'/);
  assert.match(e.text, /Total payé : 300\s\$/);
  assert.match(T.guestEmail({ stops: q.stops, guests: 2, date: '2026-12-20', total: 1350, code: 'A' }).text, /Total paid: \$13\.50/);
});

test('clearTestRecords wipes test orders and logs, and refuses once Book All is live', () => {
  const { DatabaseSync } = require('node:sqlite');
  const T = require('../trip-book-all');
  const db = new DatabaseSync(':memory:');
  T.ensureOrders(db); T.ensureEmailLog(db);
  db.prepare("INSERT INTO book_all_orders (order_id, token, payment_id, visit_date, guests, stops) VALUES ('o1','t1','pi_1','2026-12-20',2,'[]')").run();
  const prev = process.env.BOOK_ALL_LIVE;
  process.env.BOOK_ALL_LIVE = 'on';
  assert.equal(T.clearTestRecords(db).ok, false);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM book_all_orders').get().n, 1, 'live: nothing deleted');
  delete process.env.BOOK_ALL_LIVE;
  const r = T.clearTestRecords(db);
  assert.equal(r.ok, true);
  assert.equal(r.deleted.book_all_orders, 1);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM book_all_orders').get().n, 0);
  if (prev === undefined) delete process.env.BOOK_ALL_LIVE; else process.env.BOOK_ALL_LIVE = prev;
});

test('Book All business emails read in French for a French business', () => {
  const T = require('../trip-book-all');
  const fr = T.cancelledEmail({ date: '2026-12-18', guests: 2, code: 'ABC123' }, { name: 'Café', item: 'Dégustation', total: 10000 }, 'fr');
  assert.match(fr.subject, /^Annulé : Dégustation le vendredi 18 décembre 2026 \(ABC123\)$/); assert.match(fr.text, /La place est de nouveau libre/);
  const en = T.cancelledEmail({ date: '2026-12-18', guests: 2, code: 'ABC123' }, { name: 'Café', item: 'Tasting', total: 10000 });
  assert.match(en.subject, /^Cancelled: Tasting/);
  const nb = T.businessEmail({ date: '2026-12-18', guests: 2, code: 'ABC123' }, { name: 'Café', item: 'Dégustation', total: 10000 }, 'fr');
  assert.match(nb.subject, /^Nouvelle réservation/); assert.match(nb.text, /Votre part \(après notre 15 %\) : 85\u00a0\$/);
  assert.match(T.businessEmail({ date: '2026-12-18', guests: 2, code: 'ABC123' }, { name: 'Café', item: 'x', total: 10000 }).subject, /^New booking/);
});

test('Reminders: one email per still-booked stop the day before, once, in the business language', async () => {
  const db = new DatabaseSync(':memory:'); B.ensure(db);
  const r = await T.checkout(db, q, { orderId: ID, date: q.date, scenario: 'approve' }, fakeStripe([]));
  assert.equal(r.ok, true);
  assert.equal(T.tomorrowPacific(Date.parse('2026-12-19T20:00:00Z')), '2026-12-20');
  const sent = [];
  const send = async (m) => { sent.push(m); };
  const early = Date.parse('2026-12-18T20:00:00Z');
  assert.equal(await T.sendReminders(db, send, () => 'owner@example.com', { now: early }), 0, 'not the day before');
  const day = Date.parse('2026-12-19T20:00:00Z');
  assert.equal(await T.sendReminders(db, send, () => 'owner@example.com', { now: day, langFor: (s) => (s.name === 'Snow Tours' ? 'fr' : 'en') }), 2);
  assert.ok(sent.every((m) => /^\[TEST\] /.test(m.subject) && m.to !== 'owner@example.com'));
  assert.ok(sent.some((m) => /^\[TEST\] Demain : Snowshoe, 2 personnes/.test(m.subject)) && sent.some((m) => /^\[TEST\] Tomorrow: Massage, 2 guests/.test(m.subject)));
  assert.equal(await T.sendReminders(db, send, () => 'owner@example.com', { now: day }), 0, 'never twice');
  // a cancelled stop gets no reminder
  const db2 = new DatabaseSync(':memory:'); B.ensure(db2);
  const r2 = await T.checkout(db2, q, { orderId: ID, date: q.date, scenario: 'approve' }, fakeStripe([]));
  await T.cancelOrder(db2, r2.cancelToken, fakeStripe([]), { now: Date.parse('2026-12-16T12:00:00Z') });
  assert.equal(await T.sendReminders(db2, async (m) => sent.push(m), () => 'owner@example.com', { now: day }), 1, 'only the stop still booked');
});

test('Reminders: the guest gets one the day before (with the cancel link while a stop is refundable), then the email is wiped', async () => {
  const db = new DatabaseSync(':memory:'); B.ensure(db);
  const r = await T.checkout(db, q, { orderId: ID, date: q.date, scenario: 'approve', lang: 'fr' }, fakeStripe([]));
  await T.sendBookingEmails(db, { id: ID, code: r.code, date: q.date, guests: 2, stops: q.stops, total: q.total, email: 'guest@example.com', lang: 'fr' }, async () => {}, () => null);
  assert.equal(db.prepare('SELECT email FROM book_all_orders WHERE order_id = ?').get(ID).email, 'guest@example.com');
  const sent = [];
  const day = Date.parse('2026-12-17T20:00:00Z'); // visit 12-20 is not tomorrow
  assert.equal(await T.sendReminders(db, async (m) => sent.push(m), () => null, { now: day, cancelBase: 'https://x.test' }), 0);
  const eve = Date.parse('2026-12-19T20:00:00Z');
  await T.sendReminders(db, async (m) => sent.push(m), () => null, { now: eve, cancelBase: 'https://x.test', langFor: () => 'en' });
  const g = sent.find((m) => /C’est demain/.test(m.subject));
  assert.ok(g, 'French guest gets a French reminder'); assert.match(g.text, /would have gone to guest@example\.com/); assert.doesNotMatch(g.text, /book-all\/cancel/, 'both stops are past their free-cancel time the day before');
  const n = sent.length;
  await T.sendReminders(db, async (m) => sent.push(m), () => null, { now: eve, cancelBase: 'https://x.test' });
  assert.equal(sent.length, n, 'never twice');
  const en = T.guestReminderEmail({ lang: 'en', date: q.date, code: 'ABC123', guests: 2, stops: [{ name: 'Snow Tours', item: 'Snowshoe', refundable: true }] }, 'https://x.test/book-all/cancel/t');
  assert.match(en.subject, /^Tomorrow: your /); assert.match(en.text, /https:\/\/x\.test\/book-all\/cancel\/t/);
  await T.sendReminders(db, async () => {}, () => null, { now: Date.parse('2026-12-22T20:00:00Z') });
  assert.equal(db.prepare('SELECT email FROM book_all_orders WHERE order_id = ?').get(ID).email, null, 'wiped after the visit');
});
