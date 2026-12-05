'use strict';
// Split with friends (2026-12-04, trip-split.js): each person in the group pays their own share of a Book All day.
// Dayton's rules: 24 hours to pay (or until 2 days before the trip), all or nothing, equal shares per person.
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const S = require('../trip-split');
const BA = require('../trip-book-all');
const B = require('../banker');
const TK = require('../tickets');

const NOW = Date.parse('2027-01-04T18:00:00Z'); // Monday 10 AM Pacific
const DATE = '2027-01-16'; // a Saturday, 12 days out
const gid = (n) => `11111111-2222-4333-8444-${String(n).padStart(12, '0')}`;
const sid = (n) => `aaaaaaaa-2222-4333-8444-${String(n).padStart(12, '0')}`;
const stop = (id, name, total, extra = {}) => ({ id, name, site: 'okanagan', item: 'Tasting', each: total / 4, total, cancelHours: 48, policy: '', policyFr: '', ...extra });
const quote = (over = {}) => ({ guests: 4, date: DATE, stops: [stop(1, 'Quails Gate', 12000), stop(2, 'Old Vines', 10103)], total: 22103, ...over });

function setup() { const db = new DatabaseSync(':memory:'); B.ensure(db); TK.createTickets(db); return db; }
// A Stripe stand-in: holds (manual capture), reads, captures, cancels and refunds, with a log of every call.
function fake({ failCapture = null, log = [] } = {}) {
  const pis = new Map(); const refunds = [];
  const f = async (m, path, params, key) => {
    log.push(`${m} ${path.replace(/pi_\w+/, 'pi')}`);
    if (path === 'payment_intents') { const pi = { id: 'pi_' + pis.size, livemode: false, currency: 'cad', status: 'requires_capture', amount: Number(params.amount), client_secret: 'sec', metadata: { book_all_group: params['metadata[book_all_group]'], book_all_share: params['metadata[book_all_share]'] } }; pis.set(pi.id, pi); return pi; }
    if (path === 'refunds') { const r = { id: 're_' + refunds.length, object: 'refund', status: 'succeeded', amount: Number(params.amount || 0), pi: params.payment_intent, key }; refunds.push(r); return r; }
    const [, pid, act] = path.split('/'); const pi = pis.get(pid);
    if (!act && m === 'GET') return { ...pi, metadata: { ...pi.metadata } };
    if (act === 'cancel') { pi.status = 'canceled'; return pi; }
    if (act === 'capture') { if (failCapture === pid) throw new Error('declined'); pi.status = 'succeeded'; pi.amount_received = pi.amount; return pi; }
    throw new Error('unexpected ' + path);
  };
  f.pis = pis; f.refunds = refunds; f.log = log;
  return f;
}
// One payer: ask for a hold for `people`, then report it done.
async function pay(db, share, n, people, stripe, email, now = NOW) {
  const i = await S.intent(db, share, { people, shareId: sid(n), now }, stripe);
  if (!i.ok) return i;
  return S.complete(db, share, { shareId: sid(n), email, now }, stripe);
}

test('time to pay: 24 hours, or until 2 days before the trip if that is sooner; refuses a split too close to the trip', () => {
  assert.equal(S.deadlineFor(DATE, NOW), NOW + 24 * 3600e3);
  const soon = Date.parse('2027-01-14T10:00:00Z'); // 2 days and 22 hours before the 16th (Pacific midnight)
  assert.equal(new Date(S.deadlineFor(DATE, soon)).toISOString(), '2027-01-14T08:00:00.000Z');
  const db = setup();
  assert.equal(S.start(db, quote(), { groupId: gid(1), email: 'a@x.com', now: Date.parse('2027-01-14T07:00:00Z') }).error, 'too_close');
  assert.equal(S.start(db, quote({ guests: 1 }), { groupId: gid(1), email: 'a@x.com', now: NOW }).error, 'one_guest');
  assert.equal(S.start(db, quote(), { groupId: gid(1), email: 'nope', now: NOW }).error, 'email');
  const r = S.start(db, quote(), { groupId: gid(1), email: 'a@x.com', now: NOW });
  assert.match(r.share, S.SHARE_RE); assert.match(r.owner, S.OWNER_RE);
  assert.equal(S.start(db, quote(), { groupId: gid(1), email: 'a@x.com', now: NOW }).share, r.share, 'a repeat tap gives the same group');
});

test('equal shares: everyone pays the same, whoever covers the last person pays the leftover cents, and the shares add up', () => {
  assert.equal(S.perPerson(22103, 4), 5525);
  assert.equal(S.shareAmount(22103, 4, 0, 0, 1), 5525);
  assert.equal(S.shareAmount(22103, 4, 0, 0, 2), 11050, 'pay for 2');
  assert.equal(S.shareAmount(22103, 4, 3, 16575, 1), 5528, 'the last share');
  assert.equal(S.shareAmount(22103, 4, 1, 5525, 3), 16578, 'pay the rest');
});

test('all in: holds wait until every person is covered, then every stop is booked and every hold charged at once', async () => {
  const db = setup(); const stripe = fake();
  const { share } = S.start(db, quote(), { groupId: gid(1), lang: 'en', email: 'maya@x.com', now: NOW });
  let r = await pay(db, share, 1, 1, stripe, 'maya@x.com');
  assert.deepEqual([r.ok, r.status, r.left], [true, 'open', 3]);
  r = await pay(db, share, 2, 2, stripe, 'sam@x.com');
  assert.deepEqual([r.ok, r.status, r.left], [true, 'open', 1]);
  assert.equal(stripe.log.filter((l) => l.includes('capture')).length, 0, 'nobody charged yet');
  assert.equal((await S.intent(db, share, { people: 2, shareId: sid(9), now: NOW }, stripe)).error, 'too_many', 'only 1 spot left');
  r = await pay(db, share, 3, 1, stripe, 'jo@x.com');
  assert.equal(r.ok, true); assert.equal(r.status, 'booked'); assert.equal(r.charged, 22103);
  assert.equal(stripe.log.filter((l) => l.includes('capture')).length, 3, 'every hold charged');
  assert.deepEqual([...stripe.pis.values()].map((p) => p.amount_received), [5525, 11050, 5528]);
  const o = db.prepare('SELECT * FROM book_all_orders WHERE order_id = ?').get(gid(1));
  assert.equal(o.payment_id, `group:${gid(1)}`); assert.equal(o.email, 'maya@x.com'); assert.equal(o.guests, 4);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM banker_bookings WHERE ref LIKE ?").get(`PAY-${gid(1)}-%`).n, 2, 'one Banker line per business, as today');
  assert.equal((await S.intent(db, share, { people: 1, shareId: sid(8), now: NOW }, stripe)).error, 'booked');
  assert.deepEqual(S.payers(db, gid(1)).map((p) => p.email), ['sam@x.com', 'jo@x.com'], 'friends only; the organizer gets the normal emails');
});

test('time runs out: every hold is released, nothing is booked, a late payer is let go, the organizer hears once', async () => {
  const db = setup(); const stripe = fake();
  const { share } = S.start(db, quote(), { groupId: gid(2), email: 'maya@x.com', now: NOW });
  await pay(db, share, 1, 1, stripe, 'maya@x.com'); await pay(db, share, 2, 2, stripe, 'sam@x.com');
  await S.intent(db, share, { people: 1, shareId: sid(3), now: NOW }, stripe); // a friend started paying, never finished
  const later = NOW + 25 * 3600e3;
  assert.deepEqual(await S.expire(db, stripe, { now: later }), [gid(2)]);
  assert.deepEqual([...stripe.pis.values()].map((p) => p.status), ['canceled', 'canceled', 'canceled']);
  assert.equal(stripe.log.filter((l) => l.includes('capture')).length, 0, 'nobody charged');
  assert.equal(db.prepare('SELECT COUNT(*) n FROM book_all_orders').get().n, 0);
  assert.equal((await S.complete(db, share, { shareId: sid(3), now: later }, stripe)).error, 'closed');
  const mail = []; const send = async (m) => { mail.push(m); };
  assert.equal(await S.sendClosedEmails(db, send), 1); assert.equal(await S.sendClosedEmails(db, send), 0);
  assert.match(mail[0].subject, /^\[TEST\] Not booked/); assert.match(mail[0].text, /nobody was charged/); assert.match(mail[0].text, /would have gone to maya@x\.com/);
  assert.match(S.page(S.byShare(db, share, later), {}), /Time ran out\. Nothing was booked and nobody was charged\./);
});

test('a charge fails: the ones already charged are refunded in full and the rest released (still all or nothing)', async () => {
  const db = setup(); const stripe = fake({ failCapture: 'pi_1' });
  const { share } = S.start(db, quote(), { groupId: gid(3), email: 'maya@x.com', now: NOW });
  await pay(db, share, 1, 2, stripe, 'maya@x.com');
  const r = await pay(db, share, 2, 2, stripe, 'sam@x.com');
  assert.equal(r.ok, false); assert.equal(r.error, 'capture_failed');
  assert.deepEqual(stripe.refunds.map((x) => [x.pi, x.amount]), [['pi_0', 0]], 'the first charge refunded in full (no amount = everything)');
  assert.equal(stripe.pis.get('pi_1').status, 'canceled');
  assert.equal(S.byShare(db, share, NOW).status, 'failed');
  assert.equal(db.prepare('SELECT COUNT(*) n FROM book_all_orders').get().n, 0);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM banker_bookings').get().n, 0);
});

test('a payment that is not ours for this share is released and never counted', async () => {
  const db = setup(); const stripe = fake();
  const { share } = S.start(db, quote(), { groupId: gid(4), email: 'maya@x.com', now: NOW });
  await S.intent(db, share, { people: 1, shareId: sid(1), now: NOW }, stripe);
  stripe.pis.get('pi_0').amount = 1; // tampered
  assert.equal((await S.complete(db, share, { shareId: sid(1), now: NOW }, stripe)).error, 'mismatch');
  assert.equal(stripe.pis.get('pi_0').status, 'canceled');
  assert.equal(S.byShare(db, share, NOW).heldPeople, 0);
  assert.equal(S.byShare(db, 'f'.repeat(32), NOW), null);
  assert.equal((await S.intent(db, share, { people: 1, shareId: 'x', now: NOW }, stripe)).error, 'invalid');
});

test('refunds split back to each payer’s own card, to the cent, and a retry never refunds twice', async () => {
  const db = setup(); const stripe = fake();
  const { share } = S.start(db, quote(), { groupId: gid(5), email: 'maya@x.com', now: NOW });
  await pay(db, share, 1, 1, stripe, 'maya@x.com'); await pay(db, share, 2, 2, stripe, 'sam@x.com');
  const done = await pay(db, share, 3, 1, stripe, 'jo@x.com');
  const r = await BA.cancelOrder(db, done.cancelToken, stripe, { now: NOW });
  assert.equal(r.ok, true); assert.equal(r.amount, 22103);
  const byPi = {}; for (const x of stripe.refunds) byPi[x.pi] = (byPi[x.pi] || 0) + x.amount;
  assert.deepEqual(byPi, { pi_0: 5525, pi_1: 11050, pi_2: 5528 }, 'everyone gets back exactly what they paid');
  for (const i of [0, 1]) assert.equal(stripe.refunds.filter((x) => x.key && x.key.includes(`-refund-${i}-`)).reduce((a, x) => a + x.amount, 0), [12000, 10103][i], 'each stop refunded in full');
  const n = stripe.refunds.length;
  assert.equal(await BA.refundStop(db, gid(5), `group:${gid(5)}`, 0, 12000, stripe), true);
  assert.equal(stripe.refunds.length, n, 'nothing sent twice');
  assert.equal(db.prepare("SELECT COUNT(*) n FROM banker_bookings WHERE status = 'refunded'").get().n, 2);
  // splitParts: a payer is never refunded more than they paid, and parts always add up to the stop
  const parts = S.splitParts([{ share_id: 'a', amount: 3334, room: 3334 }, { share_id: 'b', amount: 3333, room: 10 }, { share_id: 'c', amount: 3333, room: 3333 }], 5000, new Map());
  assert.equal(parts.parts.get('b'), 10); assert.equal([...parts.parts.values()].reduce((a, x) => a + x, 0), 5000); assert.equal(parts.short, 0);
});

test('one payer’s refund fails: the stop stays booked, the retry sends only the missing part', async () => {
  const db = setup(); const stripe = fake();
  const { share } = S.start(db, quote({ stops: [stop(1, 'Quails Gate', 22103)] }), { groupId: gid(6), email: 'maya@x.com', now: NOW });
  await pay(db, share, 1, 2, stripe, 'maya@x.com'); await pay(db, share, 2, 2, stripe, 'sam@x.com');
  let calls = 0; const flaky = async (m, p, params, key) => { if (p === 'refunds' && params.payment_intent === 'pi_1' && calls++ === 0) throw new Error('timeout'); return stripe(m, p, params, key); };
  assert.equal(await BA.refundStop(db, gid(6), `group:${gid(6)}`, 0, 22103, flaky), false);
  assert.deepEqual(stripe.refunds.map((x) => [x.pi, x.amount]), [['pi_0', 11050]]);
  assert.equal(await BA.refundStop(db, gid(6), `group:${gid(6)}`, 0, 22103, flaky), true);
  assert.deepEqual(stripe.refunds.map((x) => [x.pi, x.amount]), [['pi_0', 11050], ['pi_1', 11053]]);
});

test('event tickets: seats are set aside at the first hold; if they sell out nobody is charged', async () => {
  const db = setup(); const book = TK.createTickets(db); const stripe = fake();
  const t = book.add(7, { tname: 'Winter Concert', tdate: DATE, ttime: '19:30', tprice: '35', tseats: '4', tcancel: '2' }, new Date(NOW));
  const tq = quote({ stops: [stop(7, 'Winter Concert', 14000, { ticket: true, ticketId: t.id, qty: 4, time: '19:30' })], total: 14000 });
  const { share } = S.start(db, tq, { groupId: gid(7), email: 'maya@x.com', now: NOW });
  assert.equal(book.get(t.id).left, 4, 'starting a split ties up nothing');
  await pay(db, share, 1, 1, stripe, 'maya@x.com');
  assert.equal(book.get(t.id).left, 0, 'held for the whole group at the first share');
  // A second group for the same seats finds them gone at its first hold: released, nobody charged.
  const other = S.start(db, tq, { groupId: gid(8), email: 'lee@x.com', now: NOW });
  const r = await pay(db, other.share, 5, 1, stripe, 'lee@x.com');
  assert.equal(r.error, 'sold_out'); assert.equal(stripe.pis.get('pi_1').status, 'canceled'); assert.equal(S.byShare(db, other.share, NOW).status, 'failed');
  await S.expire(db, stripe, { now: NOW + 25 * 3600e3 });
  assert.equal(book.get(t.id).left, 4, 'given back when time runs out');
});

test('friends’ emails: confirmation, reminder, morning-of and thanks, never the cancel link, once each, test inbox', async () => {
  const db = setup(); const stripe = fake();
  const { share } = S.start(db, quote(), { groupId: gid(9), email: 'maya@x.com', now: NOW });
  await pay(db, share, 1, 2, stripe, 'maya@x.com');
  await S.intent(db, share, { people: 2, shareId: sid(2), lang: 'fr', now: NOW }, stripe);
  const done = await S.complete(db, share, { shareId: sid(2), email: 'sam@x.com', now: NOW }, stripe);
  const mail = []; const send = async (m) => { mail.push(m); };
  const base = 'https://okanaganroam.com';
  assert.equal(await S.sendFriendEmails(db, send, { now: NOW, base, only: gid(9) }), 1, 'only Sam: Maya gets the normal emails');
  assert.equal(await S.sendFriendEmails(db, send, { now: NOW, base }), 0, 'once');
  assert.match(mail[0].subject, /^\[TEST\] C’est réservé/, 'in Sam’s own language');
  assert.match(mail[0].text, new RegExp(`${base}/fr/trip/split/${share}`));
  assert.doesNotMatch(mail[0].text, new RegExp(done.cancelToken)); assert.doesNotMatch(mail[0].text, /book-all\/cancel/);
  const at = (d, h) => Date.parse(`${d}T${String(h + 8).padStart(2, '0')}:00:00Z`);
  await S.sendFriendEmails(db, send, { now: at('2027-01-15', 9), base });
  await S.sendFriendEmails(db, send, { now: at('2027-01-16', 7), base });
  await S.sendFriendEmails(db, send, { now: at('2027-01-17', 9), base });
  assert.deepEqual(mail.map((m) => m.subject.replace(/^\[TEST\] /, '').split(' ')[0]), ['C’est', 'C’est', 'Aujourd’hui', 'Comment']);
  for (const m of mail) assert.doesNotMatch(m.text, /book-all\/cancel/);
  await S.sendFriendEmails(db, send, { now: at('2027-01-18', 9), base });
  assert.equal(db.prepare('SELECT COUNT(*) n FROM book_all_shares WHERE email IS NOT NULL').get().n, 0, 'addresses wiped after the visit');
});

test('group page: progress, per-person price, Pay the rest and Copy link for the organizer only; booked view hides cancel from friends', async () => {
  const db = setup(); const stripe = fake();
  const { share, owner } = S.start(db, quote(), { groupId: gid(10), email: 'maya@x.com', now: NOW });
  await pay(db, share, 1, 1, stripe, 'maya@x.com');
  const g = S.byShare(db, share, NOW);
  const friend = S.page(g, { pk: 'pk_test_x' });
  assert.match(friend, /1 of 4 paid · \$165\.78 to go/); assert.match(friend, /\$55\.25 per person/); assert.match(friend, /Everyone pays by Tuesday/);
  assert.doesNotMatch(friend, /id="spRest"|id="spCopy"/); assert.match(friend, /"1":5525,"2":11050,"3":16578/);
  for (const html of [friend, S.page(g, { pk: 'pk_test_x', owner: S.byShare(db, share, NOW).owner, fr: true })]) for (const [, js] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new Function(js); // every script parses
  const org = S.page(g, { pk: 'pk_test_x', owner });
  assert.match(org, /Pay the rest · \$165\.78/); assert.match(org, /Copy link/);
  assert.match(S.page(g, {}), /Card payments aren’t open here yet/);
  await pay(db, share, 2, 3, stripe, 'sam@x.com');
  const o = db.prepare('SELECT token FROM book_all_orders WHERE order_id = ?').get(gid(10));
  const booked = S.byShare(db, share, NOW);
  assert.match(S.page(booked, { order: { door: 'd'.repeat(32), token: '' } }), /You’re booked!/);
  assert.doesNotMatch(S.page(booked, { order: { door: 'd'.repeat(32), token: '' } }), /book-all\/cancel/);
  assert.match(S.page(booked, { owner, order: { door: 'd'.repeat(32), token: o.token } }), new RegExp(`/book-all/cancel/${o.token}`));
  assert.match(S.page(null, { fr: true }), /Ce lien a expiré/);
});

test('Book All card: Split with friends shows only for real card payments and 2+ people', () => {
  const js = BA.clientScript(false);
  assert.match(js, /q\.payment==='card'&&q\.guests>1&&!DEMO\?'<button type="button" class="ba-alt" id="baSplit">/);
  assert.match(js, /post\(API\+'split-start'/);
  assert.match(BA.clientScript(true), /Partager avec des amis/);
});

test('Book All card: the test-mode buttons never take over the Split button (it must not run a practice booking)', () => {
  const js = BA.clientScript(false);
  assert.match(js, /querySelectorAll\('#baCard \.ba-alt\[data-s\]'\)/);
  assert.doesNotMatch(js, /querySelectorAll\('#baCard \.ba-alt'\)/);
});

test('two friends paying at the same moment: each claims different people, and the shares still add up to the total', async () => {
  const db = setup(); const stripe = fake();
  const { share } = S.start(db, quote(), { groupId: gid(11), email: 'maya@x.com', now: NOW });
  await pay(db, share, 1, 1, stripe, 'maya@x.com');
  // Both ask before either is saved as held: the second only gets what the first left.
  const [a, b] = await Promise.all([S.intent(db, share, { people: 2, shareId: sid(2), now: NOW }, stripe), S.intent(db, share, { people: 2, shareId: sid(3), now: NOW }, stripe)]);
  assert.equal(a.ok, true); assert.equal(b.error, 'too_many', 'only one spot was left for the second');
  const c = await S.intent(db, share, { people: 1, shareId: sid(4), now: NOW }, stripe);
  assert.equal(c.amount, 5528, 'the last person carries the leftover cents');
  await S.complete(db, share, { shareId: sid(4), email: 'jo@x.com', now: NOW }, stripe);
  const r = await S.complete(db, share, { shareId: sid(2), email: 'sam@x.com', now: NOW }, stripe);
  assert.equal(r.status, 'booked'); assert.equal(r.charged, 22103);
  assert.equal([1, 2, 3, 4].reduce((acc, k) => acc + S.slotCents(22103, 4, k - 1), 0), 22103);
});

test('a group whose holds do not add up to the total is never charged', async () => {
  const db = setup(); const stripe = fake();
  const { share } = S.start(db, quote(), { groupId: gid(12), email: 'maya@x.com', now: NOW });
  await pay(db, share, 1, 3, stripe, 'maya@x.com');
  await S.intent(db, share, { people: 1, shareId: sid(2), now: NOW }, stripe);
  db.prepare('UPDATE book_all_shares SET amount = amount - 1 WHERE share_id = ?').run(sid(2)); stripe.pis.get('pi_1').amount -= 1; // off by a cent
  const r = await S.complete(db, share, { shareId: sid(2), email: 'sam@x.com', now: NOW }, stripe);
  assert.equal(r.error, 'mismatch');
  assert.equal(stripe.log.filter((l) => l.includes('capture')).length, 0);
  assert.deepEqual([...stripe.pis.values()].map((p) => p.status), ['canceled', 'canceled']);
});
