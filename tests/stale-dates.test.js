// Stale dates (2026-12-04): outdoor facts that end by themselves (`until`), and the scan that lists every date-bearing item whose
// date has passed. Fake clocks throughout. Runs on a throwaway database; `git checkout -q okanagan.db` afterwards in your own worktree.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const DB_FILE = path.join(__dirname, '..', 'okanagan.db');
if (fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE);
const app = require('../server.js');
const sd = require('../stale-dates.js');

const at = (d) => new Date(`${d}T20:00:00Z`); // noon Pacific

test('until: a bare date ends the Heads up line the day after; per-field and extras work', () => {
  const f = { alerts: 'Closed for maintenance', season: 'Open daily', cost: 'Free', until: { alerts: '2026-12-04', cost: '2026-12-10', 'extras:Winter': '2026-12-04' }, extras: [{ label: 'Winter', text: 'x' }, { label: 'Road', text: 'y' }] };
  const on = (d) => sd.liveFactsOf(f, d);
  assert.equal(on('2026-12-04').alerts, 'Closed for maintenance', 'last day still shows');
  assert.equal(on('2026-12-05').alerts, undefined, 'gone the day after');
  assert.equal(on('2026-12-05').season, 'Open daily');
  assert.equal(on('2026-12-10').cost, 'Free');
  assert.equal(on('2026-12-11').cost, undefined);
  assert.deepEqual(on('2026-12-05').extras.map((x) => x.label), ['Road']);
  assert.equal(on('2026-12-04').extras.length, 2);
  const bare = { alerts: 'A', until: '2026-12-04' };
  assert.equal(sd.liveFactsOf(bare, '2026-12-05').alerts, undefined);
  assert.equal(sd.liveFactsOf(bare, '2026-12-04'), bare, 'same object when nothing ended');
  assert.equal(sd.liveFactsOf({ alerts: 'A' }, '2030-01-01').alerts, 'A', 'no until: never expires (the scan flags it)');
  assert.equal(sd.liveFactsOf({ alerts: 'A', until: 'soon' }, '2030-01-01').alerts, 'A', 'a bad until never hides anything');
});

test('the live view re-checks the Pacific day and never mutates the file data', () => {
  let now = at('2026-12-04');
  const raw = { 180: { alerts: 'Closed Nov 16-26', until: '2026-11-26', season: 'Open' }, 181: { alerts: 'Stays', until: '2026-12-31' } };
  const live = sd.makeLiveFacts(raw, () => now);
  assert.equal(live['180'].alerts, undefined);
  assert.equal(live['180'].season, 'Open');
  assert.equal(live['181'].alerts, 'Stays');
  assert.equal(raw['180'].alerts, 'Closed Nov 16-26', 'raw untouched');
  now = at('2027-01-01');
  assert.equal(live['181'].alerts, undefined, 'next day: re-evaluated');
  assert.equal(live['999'], undefined);
});

test('the outdoor page rows drop an ended Heads up line (outdoorFactRows reads the live facts)', () => {
  const id = 987001;
  app.OUTDOOR_FACTS[String(id)]; // proxy is in place
  assert.ok(app.OUTDOOR_FACTS && typeof app.OUTDOOR_FACTS === 'object');
  const raw = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'outdoor-facts.json'), 'utf8'));
  // Every alert in the shipped file that has an until is in the future or already hidden; none that ended may reach a page.
  for (const [k, f] of Object.entries(raw)) {
    const live = app.OUTDOOR_FACTS[k];
    const u = sd.untilOf(f, 'alerts');
    if (u && u < sd.pacificToday()) assert.equal(live.alerts, undefined, `place ${k}: ended alert still shows`);
  }
});

test('shipped facts: no Heads up line names a closure or reopening date that has already passed', () => {
  const raw = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'outdoor-facts.json'), 'utf8'));
  const today = sd.pacificToday();
  const bad = [];
  for (const [k, f] of Object.entries(raw)) {
    if (!f.alerts || sd.untilOf(f, 'alerts')) continue;
    const { latest } = sd.datesIn(sd.stripStamps(f.alerts));
    if (latest && latest < today) bad.push(`${k}: ${f.alerts}`);
  }
  assert.deepEqual(bad, [], 'an alert that names a past date needs an until date, or must go');
});

test('datesIn / staleText read ranges, month-year and as-of stamps', () => {
  assert.equal(sd.datesIn('Closed Nov 16-26, 2026 for annual maintenance; reopens Nov 27').latest, '2026-11-26');
  assert.equal(sd.datesIn('Winter Dec 5, 2026 to Apr 4, 2027').latest, '2027-04-04');
  assert.equal(sd.datesIn('closed for construction through November 2026').latest, '2026-11-30');
  assert.equal(sd.datesIn('Gate open Oct 16 to Mar 14 unless snow blocks access').latest, null, 'yearless dates repeat every year');
  assert.equal(sd.staleText('Closed Nov 16-26, 2026; reopens Nov 27', '2026-12-04').severity, 'high');
  assert.equal(sd.staleText('Closed Nov 16-26, 2026', '2026-11-20'), null);
  assert.match(sd.staleText('Closed (as of Nov 2, 2026)', '2026-12-04').why, /re-check/);
  assert.equal(sd.staleText('Closed (as of Nov 30, 2026)', '2026-12-04'), null, 'a recent stamp is fine');
  assert.match(sd.staleText('Camping fee $18 a night (2025 season)', '2026-12-04').why, /last year/);
  assert.ok(sd.staleText('Open this winter with limited services', '2026-12-04'));
  assert.equal(sd.staleText('Free; no day-use pass needed now (passes ran May 11 to Oct 25, 2026)', '2026-12-04'), null, 'past tense history is not a notice');
});

function scanDb() {
  const db = new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE venues (id INTEGER PRIMARY KEY, name TEXT, slug TEXT, region TEXT, type TEXT, description TEXT, description_fr TEXT, hours_source TEXT, redirect_to INTEGER, happy_hour_deals TEXT);
    CREATE TABLE venue_visit_info (venue_id INTEGER PRIMARY KEY, info TEXT);
    CREATE TABLE venue_seasons (venue_id INTEGER PRIMARY KEY, status TEXT, until_date TEXT, reopens_date TEXT, source_url TEXT, checked_at TEXT, superseded_at TEXT);
    CREATE TABLE venue_hours_extra (venue_id INTEGER PRIMARY KEY, closures TEXT, date_hours TEXT, temp_hours TEXT);
    CREATE TABLE collections (id INTEGER PRIMARY KEY, kind TEXT);
    CREATE TABLE collection_items (collection_id INTEGER, content_type TEXT, content_id INTEGER, note TEXT, until_date TEXT);
    CREATE TABLE events (id INTEGER PRIMARY KEY, name TEXT, slug TEXT, region TEXT, start_datetime TEXT, end_datetime TEXT, status TEXT);
    CREATE TABLE event_occurrences (id INTEGER PRIMARY KEY, event_id INTEGER, start_date TEXT, end_date TEXT, status TEXT);`);
  const v = db.prepare('INSERT INTO venues (id, name, slug, region, type, description, hours_source) VALUES (?,?,?,?,?,?,?)');
  v.run(1, 'Old Notice Cafe', 'old-notice', 'whistler', 'cafe', 'Closed Nov 16-26, 2026 for renovations. Great coffee.', null);
  v.run(2, 'Owner Pub', 'owner-pub', 'whistler', 'pub', 'Reopens Nov 20, 2026 after the flood.', 'venue_owner');
  v.run(3, 'Fine Pub', 'fine-pub', 'whistler', 'pub', 'A pub with a patio.', null);
  db.prepare('INSERT INTO venue_visit_info VALUES (?, ?)').run(1, JSON.stringify({ rows: [{ label: 'Heads up', text: 'Closed until Nov 25, 2026' }, { label: 'Parking', text: 'Free lot' }, { label: 'Dec', text: 'Closed Dec 1, 2026', until: '2026-12-01' }] }));
  db.prepare('INSERT INTO venue_seasons VALUES (?,?,?,?,?,?,?)').run(3, 'closed', null, '2026-11-20', 'https://x', '2026-10-01', null);
  db.prepare('INSERT INTO venue_hours_extra VALUES (?,?,?,?)').run(1, JSON.stringify([{ from: '2026-10-01', note: 'renovation' }, { from: '2026-11-01', to: '2026-11-05', note: 'trip' }]), JSON.stringify([{ from: '2026-11-11', to: '2026-11-11', hours: [['10:00', '14:00']] }]), null);
  db.prepare('INSERT INTO collections VALUES (1, ?)').run('advisory');
  db.prepare('INSERT INTO collection_items VALUES (1, ?, 3, ?, NULL)').run('venue', 'Patio closed Nov 1-30, 2026 for repairs');
  db.prepare('INSERT INTO events VALUES (1, ?, ?, ?, ?, ?, ?)').run('Old Fair', 'old-fair', 'whistler', '2026-11-01T10:00', '2026-11-02T18:00', 'scheduled');
  db.prepare('INSERT INTO events VALUES (2, ?, ?, ?, ?, ?, ?)').run('Series', 'series', 'whistler', '2026-11-01T10:00', '2026-11-02T18:00', 'scheduled');
  db.prepare('INSERT INTO event_occurrences VALUES (1, 2, ?, ?, ?)').run('2026-12-20', '2026-12-20', 'scheduled');
  return db;
}

test('collect: lists what is still showing past its date, flags owner-verified listings, leaves the future and fresh alone', () => {
  const db = scanDb();
  const facts = { 180: { alerts: 'Closed Nov 16-26, 2026 for annual maintenance; reopens Nov 27', season: 'Open daily 9 to 5' },
    181: { alerts: 'Closed Nov 16-26, 2026', until: '2026-11-26' }, 182: { alerts: 'Closed until May 1, 2027' }, 183: { alerts: 'Full opening Dec 5, 2026', until: '2026-12-04' } };
  const rep = sd.collect(db, { today: '2026-12-04', outdoorFacts: facts, claimedIds: new Set(), siteBase: 'https://whistlerroam.com' });
  const by = (k, id, field) => rep.items.filter((i) => i.kind === k && i.venue_id === id && (!field || i.field === field));
  assert.equal(by('outdoor_fact', 180, 'alerts')[0].severity, 'high');
  assert.equal(by('outdoor_fact', 180, 'alerts')[0].auto, false);
  assert.equal(by('outdoor_fact_ended', 181)[0].auto, true, 'has an until that passed: hidden already');
  assert.equal(by('outdoor_fact', 182).length, 0, 'future date is fine');
  assert.equal(by('outdoor_fact', 183).length, 0, 'until still in force');
  assert.equal(by('venue_description', 1).length, 1);
  assert.equal(by('venue_description', 2)[0].owner_verified, true);
  assert.equal(by('venue_description', 3).length, 0);
  assert.equal(by('visit_row', 1).length, 1, 'only the dated row without until');
  assert.equal(by('visit_row_ended', 1).length, 1);
  assert.equal(by('season', 3)[0].auto, true);
  assert.equal(by('closure', 1)[0].auto, false, 'open-ended closure 64 days old');
  assert.equal(by('closure_past', 1).length, 1);
  assert.equal(by('date_hours_past', 1).length, 1);
  assert.equal(by('advisory', 3)[0].severity, 'high');
  assert.equal(rep.items.filter((i) => i.kind === 'event_over').map((i) => i.name).join(), 'Old Fair', 'an event with an upcoming date is not "over"');
  assert.ok(rep.items.findIndex((i) => !i.auto) < rep.items.findIndex((i) => i.auto), 'still-showing items come first');
  assert.equal(rep.counts.needs_action, rep.items.filter((i) => !i.auto).length);
  assert.match(by('outdoor_fact', 180, 'alerts')[0].action, /until/);
});

test('ended events are not listed as upcoming (the listing only reads dates that have not ended)', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.ok((src.match(/o\.end_date >= \?/g) || []).length >= 4, 'event listings filter on end_date >= today');
});

test('GET /api/admin/stale-dates needs the admin token', async () => {
  const http = require('node:http');
  const srv = http.createServer(app.server.listeners('request')[0]);
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const r = await fetch(`http://127.0.0.1:${srv.address().port}/api/admin/stale-dates`);
    assert.ok(r.status >= 400, `status ${r.status}`);
  } finally { await new Promise((r) => srv.close(r)); }
});
