'use strict';
require('../test-network-guard').install(); // no real network or email from tests
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const G = require('../get-bookings');

const good = { name0: 'Wine tasting for 4', price0: '45', minutes0: '60', guests0: '8', fri0: 'on', sat0: 'on', times0: '12:00, 15:00', terms: 'on' };

test('Get bookings: a good line saves; empty spare lines are skipped', () => {
  const v = G.validate({ ...good, name1: '', price1: '' });
  assert.equal(v.ok, true);
  assert.deepEqual(v.offer.items, [{ name: 'Wine tasting for 4', price_cents: 4500, minutes: 60, guests: 8, days: ['fri', 'sat'], times: '12:00,15:00' }]);
  assert.equal(G.validate({ ...good, times0: 'Any time' }).offer.items[0].times, 'any time');
});

test('Get bookings: plain reasons for bad input, and terms are required', () => {
  assert.equal(G.validate({ ...good, price0: 'free' }).error, 'price');
  assert.equal(G.validate({ ...good, price0: '0' }).error, 'price');
  assert.equal(G.validate({ ...good, minutes0: '5' }).error, 'minutes');
  assert.equal(G.validate({ ...good, guests0: '0' }).error, 'guests');
  assert.equal(G.validate({ ...good, fri0: '', sat0: '' }).error, 'days');
  assert.equal(G.validate({ ...good, times0: 'noon' }).error, 'times');
  assert.equal(G.validate({ terms: 'on' }).error, 'none');
  assert.equal(G.validate({ ...good, terms: '' }).error, 'terms');
  assert.equal(G.validate({ ...good, name0: '<script>x' }).offer.items[0].name, 'script x', 'no tags stored');
});

test('Get bookings: save keeps the first acceptance date and the Wise request', () => {
  const db = new DatabaseSync(':memory:');
  const o = G.createOffers(db);
  assert.equal(o.save(7, { ...good, wise: 'on' }).ok, true);
  const first = o.get(7);
  assert.equal(first.terms_version, G.TERMS_VERSION);
  assert.equal(first.wise_request, 1);
  db.prepare("UPDATE book_all_offers SET terms_accepted_at = '2026-12-01 10:00:00' WHERE venue_id = 7").run();
  assert.equal(o.save(7, { ...good, price0: '50', paused: 'on' }).ok, true); // wise not ticked again
  const second = o.get(7);
  assert.equal(second.items[0].price_cents, 5000);
  assert.equal(second.terms_accepted_at, '2026-12-01 10:00:00', 'same terms: first acceptance date kept');
  assert.equal(second.wise_request, 1, 'a Wise request is never un-asked');
  assert.equal(second.paused, 1);
});

test('Get bookings: the page never asks for bank numbers, and is hidden by default', () => {
  const html = G.renderPage({ venueName: 'Test Winery', offer: null, action: '/owner/x/bookings', back: '/owner/x' });
  assert.match(html, /secure Wise request/);
  assert.doesNotMatch(html, /name="(account|transit|institution|routing|iban|bank)/i);
  assert.match(G.renderPage({ venueName: 'T', offer: null, action: 'a', back: 'b', lang: 'fr' }), /Recevoir des réservations/);
  assert.match(G.renderPage({ venueName: 'T', offer: null, action: 'a', back: 'b', notice: 'terms', form: { ...good, terms: '' } }), /Tick “I agree”/);
  const old = process.env.BOOK_ALL_PORTAL; delete process.env.BOOK_ALL_PORTAL;
  assert.equal(G.enabled(), false);
  process.env.BOOK_ALL_PORTAL = 'on'; assert.equal(G.enabled(), true);
  if (old === undefined) delete process.env.BOOK_ALL_PORTAL; else process.env.BOOK_ALL_PORTAL = old;
});

test('Get bookings: blocked dates parse, save and close the day', () => {
  assert.deepEqual(G.parseBlocked('2026-12-25\n2026-12-24 to 2027-01-02, 2027-02-14..2027-02-15'), [['2026-12-25', '2026-12-25'], ['2026-12-24', '2027-01-02'], ['2027-02-14', '2027-02-15']]);
  for (const bad of ['2026-02-30', 'Christmas', '2027-01-05 to 2027-01-01', '2026-01-01 to 2027-06-01']) assert.equal(G.parseBlocked(bad), null, bad);
  assert.equal(G.validate({ ...good, blocked: 'next week' }).error, 'blocked');
  const db = new DatabaseSync(':memory:'); const o = G.createOffers(db);
  o.save(9, { ...good, blocked: '2027-07-03' });
  const offer = o.get(9);
  assert.deepEqual(offer.blocked, [['2027-07-03', '2027-07-03']]);
  assert.equal(G.openOn(offer, '2027-07-03'), false, 'blocked Saturday');
  assert.equal(G.openOn(offer, '2027-07-10'), true, 'open Saturday');
  assert.equal(G.openOn(offer, '2027-07-07'), false, 'a Wednesday it does not run');
  assert.match(G.renderPage({ venueName: 'T', offer, action: 'a', back: 'b' }), /2027-07-03<\/textarea>/);
});

test('Get bookings: payout email is checked, required only when nothing else is on file, and kept when left empty later', () => {
  const db = new DatabaseSync(':memory:'); const o = G.createOffers(db);
  assert.equal(G.validate({ ...good, payout_email: 'nope' }).error, 'email');
  assert.equal(G.validate({ ...good, payout_email: ' Me@Shop.Example ' }).offer.payEmail, 'me@shop.example');
  assert.equal(o.save(1, good, { requireEmail: true }).error, 'email_needed');
  assert.equal(o.save(1, good, { requireEmail: false }).ok, true, 'optional when an email is already on file');
  assert.equal(o.get(1).payout_email, null);
  assert.equal(o.save(1, { ...good, payout_email: 'pay@shop.example' }, { requireEmail: true }).offer.payout_email, 'pay@shop.example');
  assert.equal(o.save(1, good).offer.payout_email, 'pay@shop.example', 'an empty box later does not erase it');
  const html = G.renderPage({ venueName: 'X', offer: o.get(1), action: '/a', back: '/b' });
  assert.match(html, /name="payout_email"[^>]*value="pay@shop\.example"/);
  assert.match(G.renderPage({ venueName: 'X', offer: null, action: '/a', back: '/b', knownEmail: 'k@x.example' }), /value="k@x\.example"/);
  assert.match(G.renderPage({ venueName: 'X', offer: null, action: '/a', back: '/b', lang: 'fr' }), /Courriel pour vos paiements/);
});
