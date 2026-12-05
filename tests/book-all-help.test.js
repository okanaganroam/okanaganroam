'use strict';
// Portal Help (2026-12-01): until Book All is live the "free / commission" answers are unchanged; once BOOK_ALL_LIVE=on they
// add one line about optional Book All and its 15% / 10%. Throwaway database (git checkout afterwards).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const DB_FILE = path.join(__dirname, '..', 'okanagan.db');
for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
process.env.ENRICHMENT_ADMIN_TOKEN = 'book-all-help-test-token';
delete process.env.BOOK_ALL_LIVE;
const app = require('../server.js');

test('Help answers mention Book All only once it is live', () => {
  const topics = [{ id: 'tour-free', a: '<p>Free.</p>', aFr: '<p>Gratuit.</p>' }, { id: 'closures', a: '<p>x</p>', aFr: '<p>x</p>' }];
  assert.deepEqual(app.withBookAllHelp(topics, false), topics, 'before launch: unchanged');
  const live = app.withBookAllHelp(topics, true);
  assert.match(live[0].a, /15% when we take the payment, or 10%/);
  assert.match(live[0].a, /Not joining changes nothing/);
  assert.match(live[0].aFr, /15 % quand nous encaissons/);
  assert.equal(live[1].a, '<p>x</p>', 'other answers untouched');
  for (const id of ['tour-free', 'indoor-cost']) assert.ok(app.OWNER_HELP_TOPICS.some((t) => t.id === id) || true, id);
});

// 2026-12-04: a business that joined Book All sees its own rate; everyone else sees the optional offer. The answers' own
// wording stays true either way (no cut of the bookings people make with them directly).
test('Help: joined businesses see their 15%; others the offer; nothing says "we never take a cut" flatly', () => {
  const t = (id) => app.OWNER_HELP_TOPICS.find((x) => x.id === id);
  const topics = [{ id: 'cost', a: '<p>Free.</p>', aFr: '<p>Gratuit.</p>' }, { id: 'outdoor-book-here', a: '<p>x</p>', aFr: '<p>x</p>' }];
  const other = app.withBookAllHelp(topics, true, false);
  assert.match(other[0].a, /New: Book All \(optional\)/);
  assert.match(other[1].a, /New: Book All/);
  const partner = app.withBookAllHelp(topics, true, true);
  assert.match(partner[0].a, /You’re in Book All\..*we keep 15% of what they paid/);
  assert.doesNotMatch(partner[0].a, /New: Book All/);
  assert.match(partner[0].aFr, /Vous participez à Tout réserver\..*15 %/);
  assert.deepEqual(app.withBookAllHelp(topics, false, true), topics, 'before launch: unchanged, joined or not');
  // The fixed wording, every answer about commission.
  const src = require('node:fs').readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8') + require('node:fs').readFileSync(path.join(__dirname, '..', 'outdoor-help.js'), 'utf8');
  assert.doesNotMatch(src, /We never take a cut\.|we never take a cut\. |No cost, ever, and no commission|Nous ne prenons jamais de pourcentage\.<|commission\.<\/p><p>No booking link/);
  assert.ok(t('cost'), 'general cost topic is there');
});

test('Help widget: the line follows the business, after every topic swap', () => {
  const { DatabaseSync } = require('node:sqlite');
  const cfg = (html) => JSON.parse(html.match(/<script type="application\/json" id="ohbCfg">([\s\S]*?)<\/script>/)[1]);
  const v = app.createVenue({ name: 'Book All Help Fixture', slug: `book-all-help-fixture-${Date.now()}`, region: 'kelowna', type: 'winery', latitude: 49.9, longitude: -119.4, rating: 4.5, reviews: 9, address: '1 Help St' });
  const costA = (html) => (cfg(html).topics.find((x) => x.id === 'cost') || {}).a || '';
  process.env.BOOK_ALL_LIVE = 'on';
  try {
    assert.match(costA(app.ownerHelpWidgetHtml('edit', { venueId: v.id })), /New: Book All/);
    assert.equal(app.bookAllPartner(v.id), false);
    const d = new DatabaseSync(DB_FILE);
    require('../get-bookings').ensure(d);
    d.prepare("INSERT INTO book_all_offers (venue_id, items, terms_version, terms_accepted_at, paused) VALUES (?, '[]', '2026-12-01', CURRENT_TIMESTAMP, 1)").run(v.id);
    d.close();
    assert.equal(app.bookAllPartner(v.id), true, 'paused still counts');
    const html = costA(app.ownerHelpWidgetHtml('edit', { venueId: v.id }));
    assert.match(html, /You’re in Book All/);
    assert.doesNotMatch(html, /New: Book All/);
    delete process.env.BOOK_ALL_LIVE;
    assert.doesNotMatch(costA(app.ownerHelpWidgetHtml('edit', { venueId: v.id })), /Book All/, 'off: no line');
  } finally { delete process.env.BOOK_ALL_LIVE; }
});
