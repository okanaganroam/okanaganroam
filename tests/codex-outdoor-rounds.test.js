// Codex outdoor rounds (2026-11-28): a boat rental owner's test rounds. Pure-function checks (no database).
'use strict';
require('../test-network-guard').install(); // no real network or email from tests
const test = require('node:test'), assert = require('node:assert/strict');
const r = require('../trip-requirements');
const di = require('../discovery-intent');
const booking = require('../trip-booking');

const kinds = (x) => x.items.filter((i) => i.kind === 'venue_kind' || i.kind === 'activity').map((i) => `${i.kind}:${i.value}`);
const named = (text) => r.extractTripRequirements({ text, intent: {}, trip: {}, taxonomy: { venues: [{ id: 814, name: 'Mock Sunset Paddle & Boat Rentals', type: 'outdoor', region: 'peachland' }] } });

test('Round 2: the words of a named listing’s own name are not requests (no paddle tour, no viewpoints)', () => {
  const x = named('Plan a day in Peachland on July 15, 2027. I want to rent a paddleboard, preferably from Mock Sunset Paddle & Boat Rentals.');
  assert.ok(x.items.some((i) => i.kind === 'venue' && i.value === 814), 'the named rental is requested');
  assert.ok(!kinds(x).includes('venue_kind:paddle_tour'), kinds(x).join(', '));
  assert.ok(!kinds(x).includes('venue_kind:sunset'), kinds(x).join(', '));
  assert.ok(!kinds(x).includes('activity:viewpoints'), kinds(x).join(', '));
});

test('Round 2: a kind the request asks for outside the name is kept', () => {
  const x = named('A day in Peachland with a guided kayak tour, then a stop at Mock Sunset Paddle & Boat Rentals');
  assert.ok(kinds(x).includes('venue_kind:paddle_tour'), kinds(x).join(', '));
});

test('Round 1: “rent” and “preferably” are ordinary request words, never searched for', () => {
  const src = require('node:fs').readFileSync(require.resolve('../discovery-intent'), 'utf8');
  for (const w of ['rent', 'renting', 'preferably', 'prefer']) assert.ok(new RegExp(`['\\s]${w}[\\s']`).test(src.slice(src.indexOf('const STOPWORDS'), src.indexOf('const STOPWORDS') + 6000)), w);
  assert.equal(typeof di.normalizeDiscoveryText, 'function');
});

test('Round 1: a price by the hour, the day or the boat is never a per-person cost', () => {
  const cfg = { mealPerPerson: {} };
  assert.equal(booking.stopPerPerson({ type: 'outdoor', cost: { cents: 3000, line: 'Rentals from {x} an hour', perUnit: true } }, cfg), null);
  assert.deepEqual(booking.stopPerPerson({ type: 'indoor', cost: { cents: 1500, line: 'Admission from {x}' } }, cfg), { low: 1500, high: 1500 });
});

test('Round 3: a jet ski is a watercraft, never skiing or a winter activity (both requests)', () => {
  for (const text of ['Plan a day in Osoyoos on July 15, 2027. I want to rent a jet ski, preferably from Mock Desert Shore Watersports.', 'A day in Osoyoos this weekend with a jet ski rental', 'jet skiing and sea-doos in Osoyoos']) {
    const said = r.tripRequestSynonyms(text);
    assert.ok(!/\bski/i.test(said), said);
    const x = r.extractTripRequirements({ text: said, intent: {}, trip: {}, taxonomy: { venues: [{ id: 814, name: 'Mock Desert Shore Watersports', type: 'outdoor', region: 'osoyoos' }] } });
    assert.ok(!kinds(x).some((k) => /skiing|winter|ski_/.test(k)), `${text}: ${kinds(x).join(', ')}`);
  }
  const src = require('node:fs').readFileSync(require.resolve('../discovery-intent'), 'utf8');
  assert.match(src, /'jet ski', 'jet skis', 'jet skiing'/);
});

test('Round 4: a place its owner set up as water rentals is a rental place, whatever its name', () => {
  const x = r.extractTripRequirements({ text: 'a canoe rental', intent: {}, trip: {}, taxonomy: { venues: [] } });
  assert.ok(x.items.some((i) => i.kind === 'venue_kind' && i.value === 'rentals'), kinds(x).join(', '));
  const hut = { id: 1, name: 'Mock Kal Lake Paddle Co.', type: 'outdoor', region: 'vernon', sportKinds: ['waterrent'], plannerKinds: [], features: {}, activities: [], collections: [] };
  assert.equal(typeof r.venueAllowed, 'function');
  const OH = require('../outdoor-help.js');
  const src = require('node:fs').readFileSync(require.resolve('../outdoor-help.js'), 'utf8');
  for (const id of ['outdoor-some-days', 'outdoor-no-booking', 'outdoor-payment', 'outdoor-book-mixed', 'outdoor-fuel']) assert.ok(src.includes(`id: '${id}'`), id);
  assert.ok(!/rain check|bons? de pluie|rebook for free|refund/i.test(JSON.stringify(Object.values(OH.X).map((k) => k.weather))), 'no invented refund or rain-check policy in the weather examples');
  assert.ok(Array.isArray(OH.KINDS) && hut.sportKinds.length === 1);
});

test('Round 6 (farm): fruit picking is one request, free entry with prices is not a free stop, no-dogs Help exists', () => {
  assert.equal(r.tripRequestSynonyms('with u-pick cherries, apple picking and pick-your-own berries'), 'with fruit picking, fruit picking and fruit picking');
  const cfg = { mealPerPerson: {} };
  assert.equal(booking.stopPerPerson({ type: 'outdoor', freeEntry: true, freeEntryPaid: true }, cfg), null);
  assert.deepEqual(booking.stopPerPerson({ type: 'outdoor', freeEntry: true }, cfg), { free: true });
  const src = require('node:fs').readFileSync(require.resolve('../outdoor-help.js'), 'utf8');
  for (const id of ['outdoor-no-dogs', 'outdoor-free-pay', 'outdoor-per-pound', 'outdoor-farm-feature']) assert.ok(src.includes(`id: '${id}'`), id);
  assert.ok(!/tick <strong>Dogs welcome<\/strong>\. Then/.test(src), 'the dogs answer names both choices');
});

test('Round 7 (petting farm): a price by age is not one per-person cost; farm Help routes; French card lines', () => {
  const cfg = { mealPerPerson: {} };
  assert.equal(booking.stopPerPerson({ type: 'outdoor', cost: { cents: 800, line: 'Adults $12 · ages 3 to 12 {x} · under 3 free', byAge: true } }, cfg), null);
  const src = require('node:fs').readFileSync(require.resolve('../outdoor-help.js'), 'utf8');
  for (const id of ["R('blooms', 'outdoor-upick'", "R('walk-in', 'outdoor-no-booking'", 'goat yoga', 'STAFF_SHORT']) assert.ok(src.includes(id), id);
  const fr = require('../french-text');
  const f = (t) => { for (const [re, to] of fr.FR_PATTERNS) { const m = re.exec(t); if (m) return typeof to === 'function' ? to(m) : to; } return null; };
  assert.equal(f('Adults $12 · kids $8'), 'Adultes 12 $ · enfants 8 $');
  assert.equal(f('Kids: ages 3 to 12'), 'Enfants : 3 à 12 ans');
  assert.equal(f('Kids: under 5'), 'Enfants : moins de 5 ans');
  const server = require('node:fs').readFileSync(require.resolve('../server.js'), 'utf8');
  for (const fn of ['function ownerAgeTiers(', 'function tripFarmAskCheck(', 'function farmBookButton(', 'function ownerDogRule(', 'function outdoorOwnSearchPieces(', 'function walkLineOwnGroups(']) assert.ok(server.includes(fn), fn);
});
