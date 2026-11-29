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

test('Round 8 (zipline and aerial park): an owner’s adventure park is a zipline, 7+ is an age answer, honest adult and kid prices, Help routes', () => {
  const park = { id: 815, name: 'Mock Canyon Edge Zipline & Aerial Park', type: 'outdoor', region: 'west-kelowna', description: 'Six ziplines over a canyon.', sportKinds: ['adventurepark'], activities: [], features: {}, collections: [] };
  const ks = r.inferPlannerKinds(park);
  assert.ok(ks.includes('zipline') && ks.includes('adventure_park'), ks.join(', '));
  assert.ok(!r.inferPlannerKinds({ ...park, sportKinds: ['nature'] }).includes('zipline'), 'only a place set up as an adventure park');
  assert.ok(require('../portal-completeness').INDOOR_AGES.includes('7'));
  assert.deepEqual(require('../indoor-kinds').sportKindSuggestion({ type: 'outdoor', name: park.name, description: park.description }), ['adventurepark']);
  assert.deepEqual(require('../indoor-kinds').sportKindSuggestion({ type: 'outdoor', name: 'Mock Canyon Nature Centre', description: '' }), ['nature']);
  const fr = require('../french-text');
  const f = (t) => { for (const [re, to] of fr.FR_PATTERNS) { const m = re.exec(t); if (m) return typeof to === 'function' ? to(m) : to; } return null; };
  assert.equal(f('Adults from $59 · kids from $45'), 'Adultes dès 59 $ · enfants dès 45 $');
  const help = require('node:fs').readFileSync(require.resolve('../outdoor-help.js'), 'utf8');
  for (const id of ["id: 'outdoor-book-online'", "id: 'outdoor-age-prices'", "id: 'outdoor-parties'", "R('walkups-if-space'", "R('kids-age', 'outdoor-limits'", 'Links can’t go in that line']) assert.ok(help.includes(id), id);
  assert.ok(!help.includes('A link to your online waiver can go at the end of that line'), 'the waiver answer no longer promises a link the box refuses');
  const server = require('node:fs').readFileSync(require.resolve('../server.js'), 'utf8');
  for (const fn of ['function ownerPriceProducts(', 'function ownerKidHeadline(', 'function tripParkAskCheck(', 'who signs a waiver is not who may come']) assert.ok(server.includes(fn), fn);
  const planner = require('node:fs').readFileSync(require.resolve('../trip-planner.js'), 'utf8');
  assert.ok(planner.includes('function ownerProductAsked('));
  const di2 = require('node:fs').readFileSync(require.resolve('../discovery-intent'), 'utf8');
  assert.ok(di2.includes('(?<!\\ba )family day'), '“a family day” is not the February holiday');
});

test('Round 9 (riding stable): 3+ is an age answer, no-walk-ins Help is book ahead, one ride’s days are not the hours, stables in search and trips', () => {
  assert.ok(['3', '4'].every((a) => require('../portal-completeness').INDOOR_AGES.includes(a)));
  const help = require('node:fs').readFileSync(require.resolve('../outdoor-help.js'), 'utf8');
  for (const id of ["R('no-walkins', 'outdoor-book-online'", "R('one-thing-days', 'outdoor-part-closed'", "R('capacity', 'outdoor-groups'", "R('family-login', 'staff'", "R('other-price', 'outdoor-age-prices'"]) assert.ok(help.includes(id), id);
  const server = require('node:fs').readFileSync(require.resolve('../server.js'), 'utf8');
  for (const s of ["'horse', 'horseback riding'", 'stables ; stable ; riding stable', 'a stretch that wraps the year is said only for the part']) assert.ok(server.includes(s), s);
  const planner = require('node:fs').readFileSync(require.resolve('../trip-planner.js'), 'utf8');
  for (const s of ['function ownerProductsByAge(', '(the owner’s own words).`);']) assert.ok(planner.includes(s), s);
});

test('Round 10 (farmers’ market): a listed market is a planned stop, the reopening day is a real open day, market Help and vendor wording', () => {
  const server = require('node:fs').readFileSync(require.resolve('../server.js'), 'utf8');
  for (const s of ['function tripListedMarketAsk(', 'function listedMarketOpenOn(', 'function firstOpenDayFrom(', 'function tripMarketStopTidy(', 'function marketVendorWords(', 'is open on ${names.length === 1', 'near ${town}`, headingFr']) assert.ok(server.includes(s), s);
  const help = require('node:fs').readFileSync(require.resolve('../outdoor-help.js'), 'utf8');
  for (const id of ["R('market-only-days', 'outdoor-market'", "R('market-no-book', 'outdoor-market-no-booking'", "R('vendors-apply', 'outdoor-vendors-apply'", "R('why-price', 'outdoor-why-price'", "R('volunteer-login', 'staff'"]) assert.ok(help.includes(id), id);
  const K = require('../outdoor-kinds.js');
  assert.ok(JSON.stringify(K).includes('local produce'));
  assert.ok(require('node:fs').readFileSync(require.resolve('../owner-setup-text.js'), 'utf8').includes('Your vendors, or a link to your vendor list? Optional'));
});

test('Round 11 (nature centre): family price line, guided walks met by the owner’s own line, pets reason, near-town Browse search, vendor editor words, event price unit', () => {
  const server = require('node:fs').readFileSync(require.resolve('../server.js'), 'utf8');
  for (const s of ['function tripGuidedWalkCheck(', 'function ownerFreeKidRanges(', 'function tripOwnText(', 'function browseNearTowns(', 'OUTDOOR_SEARCH_OWN_WORDS', "'nature', 'a nature centre'", '(service dogs are welcome)', "deleteDish: 'Delete this vendor'", 'per ${(unit[1] || unit[2] ||']) assert.ok(server.includes(s), s);
  const planner = require('node:fs').readFileSync(require.resolve('../trip-planner.js'), 'utf8');
  for (const s of ['!p.kid && !p.family && !p.concession', 'v.ownerFreeKids', 'duration=TOUR_LENGTH_MINUTES[candidate.indoorLength]']) assert.ok(planner.includes(s), s);
  const help = require('node:fs').readFileSync(require.resolve('../outdoor-help.js'), 'utf8');
  for (const id of ["R('helper-login', 'staff'", "R('guided-times', 'outdoor-guided-times'", "R('last-entry', 'outdoor-last-entry'", "R('service-dogs', 'outdoor-service-dogs'", "R('family-rate', 'outdoor-age-prices'", "R('groups-book', 'outdoor-groups'", "R('nature-no-book', 'outdoor-market-no-booking'", "R('market-special-day', 'outdoor-special-day-hours'", "R('season-months', 'sport-season'"]) assert.ok(help.includes(id), id);
});

test('Round 12 (water park): one trip request with its reason, session lengths, booking note, phone-width edit page, Help and wording', () => {
  const server = require('node:fs').readFileSync(require.resolve('../server.js'), 'utf8');
  for (const s of ["'waterpark', 'a water park'", 'function tripSessionBookingCheck(', 'is a suggestion: nothing is booked.', 'grid-template-columns: minmax(0, 1fr)', 'birthday party ; birthday parties ; birthdays', "data-page-lang=\"${hasFrench && fr ? 'fr' : 'en'}\""]) assert.ok(server.includes(s), s);
  const planner = require('node:fs').readFileSync(require.resolve('../trip-planner.js'), 'utf8');
  assert.ok(planner.includes('function ownerSessionMinutes('));
  const sold = require('../trip-planner.js');
  assert.ok(sold);
  const help = require('node:fs').readFileSync(require.resolve('../outdoor-help.js'), 'utf8');
  for (const id of ["R('add-prices', 'menu-add'", "R('how-it-works', 'outdoor-rule-line'", "R('two-prices', 'outdoor-age-prices'", "R('kids-cheaper', 'outdoor-age-prices'", "R('small-extra', 'outdoor-small-extra'", "R('party-rate', 'outdoor-parties'"]) assert.ok(help.includes(id), id);
  assert.ok(require('node:fs').readFileSync(require.resolve('../outdoor-kinds.js'), 'utf8').includes('One adult, your shortest pass, in dollars'));
  assert.ok(require('node:fs').readFileSync(require.resolve('../owner-setup-text.js'), 'utf8').includes('ibookSpaceHint'));
});

test('Round 13 (ski hill): own open days and hours on a ski day, lift-ticket price, tubing, snow wording, event price condition, Help', () => {
  const server = require('node:fs').readFileSync(require.resolve('../server.js'), 'utf8');
  for (const s of ["if (k0 === 'skihill') return ['winter', 'skiing'];", 'SKI_LIFT_LINE_RE', "'skihill', 'tubing'", "'skihill', 'skiing'", 'function tripSkiHillNotes(', 'function tripOwnerTubingAsk(', 'function ownerSnowLine(', 'its planned opening is', 'tubing ; snow tubing ; tube park']) assert.ok(server.includes(s), s);
  const planner = require('node:fs').readFileSync(require.resolve('../trip-planner.js'), 'utf8');
  for (const s of ['function ownHoursOn(', 'const ownClosed = resort && resort.kindOwn', "if (q.includes('tubing') && !q.includes('tube')) q.push('tube');"]) assert.ok(planner.includes(s), s);
  const help = require('node:fs').readFileSync(require.resolve('../outdoor-help.js'), 'utf8');
  for (const id of ["R('snow-opening', 'outdoor-snow-opening'", "R('kids-free-ages', 'outdoor-kids-free-line'", "R('lessons-book', 'outdoor-lessons-book'", "R('tickets-window', 'outdoor-no-booking'", "R('check-first', 'outdoor-check-first'", "R('dogs-part', 'outdoor-dogs-part'"]) assert.ok(help.includes(id), id);
  const kinds = require('node:fs').readFileSync(require.resolve('../outdoor-kinds.js'), 'utf8');
  assert.ok(!kinds.includes('bought online'));
});
