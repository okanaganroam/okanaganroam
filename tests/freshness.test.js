'use strict';
require('../test-network-guard').install(); // no real network or email from tests
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const { collect, ageBand } = require('../freshness-data');
const { renderFreshnessPage } = require('../freshness-page');
const { NAV } = require('../dashboard-layout');

const NOW = new Date('2026-12-03T20:00:00Z'); // 2026-12-03 in Pacific time
const HOURS = '{"mon":"9-5"}';

function memDb() {
  const d = new DatabaseSync(':memory:');
  d.exec(`CREATE TABLE venues (id INTEGER PRIMARY KEY, name TEXT, region TEXT, type TEXT, slug TEXT, hours TEXT, hours_source TEXT, hours_checked_at TEXT, happy_hour INTEGER, happy_hour_times TEXT, happy_hour_checked_at TEXT, redirect_to INTEGER);
  CREATE TABLE venue_event_counts (day TEXT, venue_id INTEGER, name TEXT, n INTEGER, PRIMARY KEY (day, venue_id, name));
  CREATE TABLE events (id INTEGER PRIMARY KEY, name TEXT, region TEXT, slug TEXT, start_datetime TEXT, end_datetime TEXT, recurrence_rule TEXT, status TEXT DEFAULT 'scheduled', event_confidence TEXT, source_checked_at TEXT);
  CREATE TABLE event_occurrences (id INTEGER PRIMARY KEY, event_id INTEGER, start_date TEXT, end_date TEXT, status TEXT DEFAULT 'scheduled');`);
  const v = d.prepare('INSERT INTO venues (id, name, region, type, hours, hours_source, hours_checked_at, happy_hour, happy_hour_times, happy_hour_checked_at, redirect_to) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
  v.run(1, 'Never Cafe', 'west-kelowna', 'cafe', HOURS, null, null, 0, null, null, null);
  v.run(2, 'Old Pub', 'Kelowna', 'pub', HOURS, 'official_website', '2026-04-01', 1, '{"mon":"3-6"}', '2026-01-01', null); // 246 days
  v.run(3, 'Mid Winery', 'Vernon', 'winery', HOURS, 'official_website', '2026-09-01', 0, null, null, null); // 93 days
  v.run(4, 'Fresh Spot', 'Vernon', 'cafe', HOURS, 'official_website', '2026-11-20', 0, null, null, null);
  v.run(5, 'Owner Place', 'Vernon', 'cafe', HOURS, 'venue_owner', '2026-01-01', 0, null, null, null);
  v.run(6, 'Claimed Place', 'Vernon', 'cafe', HOURS, 'official_website', '2026-01-01', 0, null, null, null);
  v.run(7, 'No Hours', 'Vernon', 'cafe', null, null, null, 0, null, null, null);
  v.run(8, 'Moved', 'Vernon', 'cafe', HOURS, null, null, 0, null, null, 2);
  const c = d.prepare('INSERT INTO venue_event_counts VALUES (?,?,?,?)');
  c.run('2026-12-01', 3, 'venue_view', 500); c.run('2026-12-01', 1, 'venue_view', 20); c.run('2026-12-01', 2, 'venue_view', 20); c.run('2026-12-01', 2, 'outbound_click:website', 4);
  c.run('2026-05-01', 3, 'venue_view', 9999); // outside the 90 days: not counted
  const e = d.prepare('INSERT INTO events (id, name, region, start_datetime, end_datetime, recurrence_rule, status, event_confidence, source_checked_at) VALUES (?,?,?,?,?,?,?,?,?)');
  e.run(1, 'Never Checked Fair', 'Kelowna', '2026-12-20T10:00', '2026-12-20T16:00', null, 'scheduled', 'medium', null);
  e.run(2, 'Recently Checked', 'Kelowna', '2026-12-10T10:00', null, null, 'scheduled', 'high', '2026-11-30');
  e.run(3, 'Old Check', 'Vernon', '2026-12-05T10:00', null, null, 'scheduled', 'low', '2026-09-01');
  e.run(4, 'Already Over', 'Vernon', '2026-11-20T10:00', '2026-11-21T10:00', null, 'scheduled', 'high', '2026-11-01');
  e.run(5, 'Cancelled', 'Vernon', '2026-12-08T10:00', null, null, 'cancelled', 'high', null);
  e.run(7, 'Long Exhibit', 'Vernon', '2026-10-01T10:00', '2027-01-31T17:00', null, 'scheduled', 'high', null);
  e.run(6, 'Weekly Trivia', 'Kelowna', '2026-01-07T19:00', null, 'FREQ=WEEKLY', 'scheduled', 'high', null);
  d.prepare('INSERT INTO event_occurrences (event_id, start_date, end_date) VALUES (?,?,?)').run(6, '2026-12-09', '2026-12-09');
  return d;
}
const opts = { now: NOW, claimedIds: new Set([6]), foodDrinkTypes: new Set(['cafe', 'pub']) };

test('age bands: never, 30, 90, 180', () => {
  assert.equal(ageBand(null, '2026-12-03').band, 'never');
  assert.equal(ageBand('2026-12-31', '2026-12-03').band, 'never'); // a future date is not a check
  assert.equal(ageBand('2026-11-03', '2026-12-03').band, 'fresh'); // 30 days
  assert.equal(ageBand('2026-11-02', '2026-12-03').band, 'over30');
  assert.equal(ageBand('2026-09-04', '2026-12-03').band, 'over30'); // 90 days
  assert.equal(ageBand('2026-09-03', '2026-12-03').band, 'over90');
  assert.equal(ageBand('2026-06-06', '2026-12-03').band, 'over90'); // 180 days
  assert.equal(ageBand('2026-06-05', '2026-12-03').band, 'over180');
});

test('venues: counts per band, owner-managed only counted, ranked by views then clicks', () => {
  const r = collect(memDb(), opts);
  const v = r.venues;
  assert.equal(v.total, 4); // 1,2,3,4; owner/claimed/no hours/redirect left out
  assert.equal(v.owner_managed, 2);
  assert.deepEqual(v.bands, { never: 1, over180: 1, over90: 1, over30: 0, fresh: 1 });
  assert.deepEqual(v.happy_bands, { never: 0, over180: 1, over90: 0, over30: 0, fresh: 0 });
  assert.deepEqual(v.list.map((x) => x.name), ['Mid Winery', 'Old Pub', 'Never Cafe']); // fresh one is not listed
  assert.equal(v.list[0].views, 500); // the 9999 from May is outside 90 days
  assert.equal(v.list[1].clicks, 4); // Old Pub beats Never Cafe on clicks (both 20 views)
  assert.equal(v.open_now_blocked, 2); // Never Cafe + Old Pub are food/drink and past 180; the winery is not
  assert.match(r.ranked_by, /page views/);
  assert.ok(!JSON.stringify(r).includes('9-5'), 'no hours text leaves the report');
  assert.equal(r.could_not_confirm, null);
});

test('events: unconfirmed upcoming, passed but still scheduled; cancelled left out; recurring stays upcoming', () => {
  const e = collect(memDb(), opts).events;
  assert.deepEqual(e.unconfirmed.map((x) => x.name), ['Long Exhibit', 'Old Check', 'Weekly Trivia', 'Never Checked Fair']); // on now first, then soonest
  const ex = e.unconfirmed[0]; assert.equal(ex.on_now, true); assert.equal(ex.next_day, '2026-12-03'); assert.equal(ex.until, '2027-01-31');
  assert.equal(e.unconfirmed[1].on_now, false);
  assert.equal(e.unconfirmed.find((x) => x.name === 'Weekly Trivia').next_day, '2026-12-09');
  assert.deepEqual(e.passed.map((x) => x.name), ['Already Over']);
  assert.equal(e.passed[0].days_ago, 12);
  assert.equal(e.upcoming, 5);
});

test('read only: collect writes nothing', () => {
  const d = memDb();
  const before = JSON.stringify(d.prepare('SELECT * FROM venues').all()) + JSON.stringify(d.prepare('SELECT * FROM events').all());
  collect(d, opts);
  assert.equal(JSON.stringify(d.prepare('SELECT * FROM venues').all()) + JSON.stringify(d.prepare('SELECT * FROM events').all()), before);
});

test('a site without the tables still answers', () => {
  const d = new DatabaseSync(':memory:');
  d.exec('CREATE TABLE venues (id INTEGER PRIMARY KEY, name TEXT, region TEXT, type TEXT, slug TEXT, hours TEXT, hours_source TEXT, hours_checked_at TEXT, happy_hour INTEGER, redirect_to INTEGER)');
  const r = collect(d, opts);
  assert.equal(r.venues.total, 0); assert.equal(r.events, null);
});

test('page: both sites, plain-language lines, nav link, escaped names, noindex', () => {
  const d = memDb();
  d.prepare("UPDATE venues SET name = '<b>Never</b> Cafe' WHERE id = 1").run();
  const html = renderFreshnessPage({ sites: [{ key: 'okanagan', name: 'Okanagan Roam', data: collect(d, opts) }, { key: 'whistler', name: 'Whistler Roam', error: 'Not connected yet' }] });
  assert.match(html, /What this tells you/); assert.match(html, /What to do with it/);
  assert.match(html, /noindex,nofollow/);
  assert.match(html, /href="\/admin\/dashboard\/freshness"/);
  assert.ok(NAV.some((g) => g.items.some((i) => i.key === 'freshness')));
  assert.match(html, /Not connected yet/);
  assert.match(html, /Never checked/); assert.match(html, /Over 180 days/);
  assert.match(html, /&lt;b&gt;Never&lt;\/b&gt; Cafe/);
  assert.doesNotMatch(html, /<b>Never<\/b> Cafe/);
  assert.match(html, /Could not confirm/); assert.match(html, /Already Over/);
  assert.match(html, /On now, until 2027-01-31/);
  assert.doesNotMatch(html, /never<\/span> <small>never/);
  assert.match(html, /<small>West Kelowna<\/small>/);
});
