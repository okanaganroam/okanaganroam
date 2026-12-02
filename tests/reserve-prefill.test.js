'use strict';
// Pre-filled reservation links (reserve-prefill.js): OpenTable and Tock get the trip's date, time and party; every other
// link, and anything with a bad date or time, is left alone. The V4 sheet uses the same functions.
const test = require('node:test');
const assert = require('node:assert/strict');
const rp = require('../reserve-prefill.js');

test('OpenTable: covers and dateTime are set, old ones replaced, other settings kept', () => {
  assert.equal(rp.rpUrl('https://www.opentable.ca/restaurant/profile/1105066', '2026-12-19', 1140, 4), 'https://www.opentable.ca/restaurant/profile/1105066?covers=4&dateTime=2026-12-19T19%3A00');
  const again = rp.rpUrl('https://www.opentable.ca/r/six-degrees-bistro-big-white?covers=2&dateTime=2026-01-01T12%3A00&corrId=x', '2026-12-19', 1140, 4);
  assert.equal(new URL(again).searchParams.get('covers'), '4');
  assert.equal(new URL(again).searchParams.get('dateTime'), '2026-12-19T19:00');
  assert.equal(new URL(again).searchParams.get('corrId'), 'x');
  assert.equal(new URL(rp.rpUrl('https://www.opentable.com/r/x', '2026-12-19', 1140, null)).searchParams.has('covers'), false);
});

test('Tock: a restaurant slug becomes its search page with date, size and time', () => {
  assert.equal(rp.rpUrl('https://www.exploretock.com/hestercreekestatewinery', '2026-12-19', 1140, 4), 'https://www.exploretock.com/hestercreekestatewinery/search?date=2026-12-19&size=4&time=19%3A00');
  assert.equal(rp.rpUrl('https://www.exploretock.com/x/search?date=2026-01-01&size=2', '2026-12-19', 600, 2), 'https://www.exploretock.com/x/search?date=2026-12-19&size=2&time=10%3A00');
  assert.equal(rp.rpUrl('https://www.exploretock.com/x/experience/123/tasting', '2026-12-19', 600, 2), null);
});

test('times go to the nearest quarter hour; bad input and other sites give null', () => {
  assert.equal(new URL(rp.rpUrl('https://www.opentable.ca/r/x', '2026-12-19', 1133, 2)).searchParams.get('dateTime'), '2026-12-19T19:00');
  assert.equal(new URL(rp.rpUrl('https://www.opentable.ca/r/x', '2026-12-19', 1148, 2)).searchParams.get('dateTime'), '2026-12-19T19:15');
  assert.equal(rp.rpUrl('https://www.opentable.ca/r/x', '2026-02-30', 1140, 2), null);
  assert.equal(rp.rpUrl('https://www.opentable.ca/r/x', '2026-12-19', 1440, 2), null);
  assert.equal(rp.rpUrl('https://www.opentable.ca/r/x', '2026-12-19', -5, 2), null);
  assert.equal(rp.rpUrl('https://www.opentable.ca/', '2026-12-19', 1140, 2), null);
  assert.equal(rp.rpUrl('https://www.sevenrooms.com/reservations/x', '2026-12-19', 1140, 2), null);
  assert.equal(rp.rpUrl('http://www.opentable.ca/r/x', '2026-12-19', 1140, 2), null);
  assert.equal(rp.rpUrl('not a link', '2026-12-19', 1140, 2), null);
  assert.equal(new URL(rp.rpUrl('https://www.opentable.ca/r/x', '2026-12-19', 1140, 99)).searchParams.has('covers'), false);
});

test('the line under the step says the party, day and time in English and French', () => {
  assert.equal(rp.rpNote('2026-12-19', 1140, 4, false), 'For 4 · Sat, Dec 19 · 7:00 PM');
  assert.equal(rp.rpNote('2026-12-19', 1140, 4, true), 'Pour 4 · sam. 19 déc. · 19 h');
  assert.equal(rp.rpNote('2026-12-20', 750, null, false), 'Sun, Dec 20 · 12:30 PM');
  assert.equal(rp.rpNote('nope', 750, 2, false), '');
});

test('the V4 page carries the functions and uses them for a venue step\'s link and note', () => {
  const v4 = require('../trip-planner-v4-page.js').V4_CLIENT_SRC;
  assert.match(v4, /function rpUrl\(/);
  assert.doesNotMatch(v4, /__RESERVE_PREFILL_CLIENT__/);
  const page = require('fs').readFileSync(require('path').join(__dirname, '..', 'trip-planner-v4-page.js'), 'utf8');
  assert.match(page, /v4PartyUrl\(step\.url\) : v4ReserveUrl\(step\)/);
  assert.match(v4, /data-v4-reserve=/);
  assert.doesNotThrow(() => new Function(v4));
});
