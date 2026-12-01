'use strict';
const test = require('node:test');
const assert = require('node:assert');
const th = require('../two-hours');

const venues = { 1: { id: 1, name: 'Cafe One', region: 'kelowna', type: 'cafe', slug: 'cafe-one', image_url: '/images/venues/a.jpg' }, 2: { id: 2, name: 'Lake Walk', region: 'kelowna', type: 'beach', slug: 'lake-walk', image_url: '/images/beaches/venues/b.jpg' }, 3: { id: 3, name: 'Gone', region: 'kelowna', type: 'cafe', slug: 'gone', redirect_to: 9 } };
const deps = (closed = {}) => ({ getVenue: (id) => venues[id] || null, escapeHtml: (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), photoSized: (s) => s, ownPhoto: (s) => /^\/images\//.test(String(s || '')),
  venueHref: (v) => `/${v.region}/x/${v.slug}`, regionLabel: () => 'Kelowna', typeLabel: (v, fr) => (fr ? 'Lieu' : 'Place'), tripQuery: (v) => `${v.name}, Kelowna, BC`, closedReason: (v) => closed[v.id] || '' });
const outing = (extra = {}) => ({ publish: true, title: 'Coffee and a walk', title_fr: 'Un café et une balade', why: 'Close together.', between: 'walk', between_minutes: 13, stops: [{ id: 1, minutes: 40 }, { id: 2, minutes: 50 }], ...extra });

test('a publishable outing builds the card and the dialog, with both stops in order and their trip buttons', () => {
  const r = th.build(outing(), deps());
  assert.ok(r);
  assert.match(r.card, /class="home-pick-card home-editors-card" href="#twoHoursDialog" data-two-hours-open/);
  assert.match(r.card, /Got two hours\?/); assert.match(r.card, /Coffee and a walk/); assert.match(r.card, /Kelowna · <span class="home-en">2 stops<\/span>/);
  assert.ok(r.dialog.indexOf('Cafe One') < r.dialog.indexOf('Lake Walk'));
  assert.deepEqual([...r.dialog.matchAll(/data-trip-ref="venue:(\d+)"/g)].map((m) => m[1]), ['1', '2']);
  assert.match(r.dialog, /Make this my trip/); assert.match(r.dialog, /Then a 13-minute walk/); assert.match(r.dialog, /About 1 hr 43 min in all/);
  assert.match(r.dialog, /<dialog class="two-hours-dialog" id="twoHoursDialog" aria-labelledby="twoHoursTitle">/);
  assert.equal(r.total, 103);
});

test('the time at both stops plus the time between them must fit in two hours', () => {
  assert.equal(th.build(outing({ stops: [{ id: 1, minutes: 60 }, { id: 2, minutes: 50 }] }), deps()), null);
  assert.equal(th.check(outing({ stops: [{ id: 1, minutes: 60 }, { id: 2, minutes: 50 }] }), deps()).reason, 'adds up to 123 minutes, over two hours');
  assert.ok(th.build(outing({ stops: [{ id: 1, minutes: 57 }, { id: 2, minutes: 50 }] }), deps()));
});

test('no publishable outing means no card: unpublished, missing, a stop gone, a stop closed today, the same stop twice', () => {
  assert.equal(th.build(undefined, deps()), null);
  assert.equal(th.build(outing({ publish: false }), deps()), null);
  assert.equal(th.build(outing({ stops: [{ id: 1, minutes: 40 }, { id: 3, minutes: 30 }] }), deps()), null);
  assert.equal(th.build(outing({ stops: [{ id: 1, minutes: 40 }, { id: 1, minutes: 30 }] }), deps()), null);
  assert.equal(th.build(outing({ stops: [{ id: 1, minutes: 40 }] }), deps()), null);
  assert.equal(th.build(outing(), deps({ 1: 'closed all day today' })), null);
  assert.match(th.check(outing(), deps({ 1: 'closed all day today' })).reason, /Cafe One: closed all day today/);
});
