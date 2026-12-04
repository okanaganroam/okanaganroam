// One-day hours (2026-12-03): "closes at 3 PM on Dec 24" for ONE date, shown everywhere hours are read, gone the next day.
// hours.js (pure) first, then the guarded writer, the notice, Build My Trip's week, the structured data and the route.
// Runs on a throwaway database (like server.test.js); the runner puts okanagan.db back afterwards.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');

const DB_FILE = path.join(__dirname, '..', 'okanagan.db');
for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
process.env.ENRICHMENT_ADMIN_TOKEN = 'date-hours-admin-token';
const h = require('../hours.js');
const app = require('../server.js');
const db = require('../db.js');

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const WEEK = Object.fromEntries(DAYS.map((d) => [d, [['10:00', '17:00']]]));
const clock = (date, hhmm) => { const [a, b] = hhmm.split(':').map(Number); return { weekday: h.dateWeekday(date), minutes: a * 60 + b, date }; };
const withDates = (dates, extra = {}) => h.parseHours(JSON.stringify({ ...WEEK, ...extra, _dates: dates }));
const D24 = [{ date: '2026-12-24', hours: [['10:00', '15:00']], note: 'Last tour 2 PM' }];

test('hours.js: on the date the day closes at the one-day time; the day before and after are the usual week', () => {
  const p = withDates(D24);
  assert.equal(h.statusAt(p, clock('2026-12-24', '14:30')).state, 'open');
  const late = h.statusAt(p, clock('2026-12-24', '15:30'));
  assert.equal(late.state, 'closed', 'open under the usual week until 5, but the one-day close is 3');
  assert.equal(h.statusAt(p, clock('2026-12-23', '16:00')).state, 'open');
  assert.equal(h.statusAt(p, clock('2026-12-25', '16:00')).state, 'open');
  const open = h.statusAt(p, clock('2026-12-24', '11:00'));
  assert.deepEqual(open.closesAt, { weekday: 'thu', minutes: 15 * 60 });
  assert.deepEqual(open.dateHours, { date: '2026-12-24', note: 'Last tour 2 PM' });
});

test('hours.js: a one-day time before the usual open (late open) and a plain week with no dates read as before', () => {
  const p = withDates([{ date: '2026-12-24', hours: [['12:00', '17:00']] }]);
  assert.equal(h.statusAt(p, clock('2026-12-24', '11:00')).state, 'closed');
  assert.equal(h.statusAt(p, clock('2026-12-24', '12:30')).state, 'open');
  assert.equal(h.parseHours(JSON.stringify(WEEK)).dates, undefined);
  assert.equal(h.statusAt(h.parseHours(JSON.stringify(WEEK)), clock('2026-12-24', '16:00')).state, 'open');
});

test('hours.js: a closure on the same date still wins; bad entries are ignored', () => {
  const p = withDates(D24, { _closures: [{ from: '2026-12-24', to: '2026-12-24' }] });
  assert.equal(h.statusAt(p, clock('2026-12-24', '11:00')).state, 'closed');
  const bad = withDates([{ date: 'x', hours: [['10:00', '15:00']] }, { date: '2026-12-24', hours: [['nope']] }, { date: '2026-12-24', hours: [] }, null]);
  assert.equal(bad.dates, undefined);
});

test('hours.js: next opening after the early close on the date points at tomorrow, and the browser copy knows the same', () => {
  const p = withDates(D24);
  const s = h.statusAt(p, clock('2026-12-24', '16:00'));
  assert.equal(s.opensAt.date, '2026-12-25');
  assert.match(h.HOURS_CLIENT_SRC, /function dateHoursOn/);
  const vm = require('node:vm'); const ctx = {}; vm.createContext(ctx); vm.runInContext(h.HOURS_CLIENT_SRC, ctx);
  const cp = ctx.parseHours(JSON.stringify({ ...WEEK, _dates: D24 }));
  assert.equal(ctx.statusAt(cp, clock('2026-12-24', '15:30')).state, 'closed');
  assert.equal(ctx.statusAt(cp, clock('2026-12-24', '14:00')).state, 'open');
});

let n = 0;
const mk = (o = {}) => app.createVenue({ name: `Date Hours Fixture ${++n}`, slug: `date-hours-fixture-${n}`, region: 'kelowna', type: 'indoor', latitude: 49.88 + n / 3000, longitude: -119.47,
  rating: 4.4, reviews: 90, address: `${900 + n} Water St, Kelowna`, phone: '250-555-0177', website: 'https://example.com', hours: JSON.stringify(WEEK), description: 'A fixture for one-day hours.', ...o });
const NOW = new Date('2026-12-20T12:00:00-08:00');
const meta = { reason: 'Venue page: closes 3 pm Dec 24', batch_id: 'dh-test' };

test('guarded writer: validates, writes, logs, shows a notice a week ahead, and is a no-op the second time', () => {
  const v = mk();
  const set = (o, m = meta) => app.guardedDateHoursUpdate(v.id, o, m, NOW);
  assert.equal(set({ date: '2026-12-24', open: '10:00', close: '15:00' }, {}).reason, 'invalid_meta');
  assert.equal(set({ date: '2026-12-32', open: '10:00', close: '15:00' }).reason, 'invalid_date_hours');
  assert.equal(set({ date: '2026-12-19', open: '10:00', close: '15:00' }).reason, 'invalid_date_hours', 'already passed');
  assert.equal(set({ date: '2026-12-24', open: '15:00', close: '10:00' }).reason, 'invalid_date_hours');
  assert.equal(set({ date: '2026-12-24', open: '10:00', close: '25:00' }).reason, 'invalid_date_hours');
  assert.equal(set({ date: '2026-12-24', open: '10:00', close: '15:00', note: 'Cafe (2 PM)' }).reason, 'invalid_date_hours');
  const ok = set({ date: '2026-12-24', open: '10:00', close: '15:00', note: 'Last tour 2 PM' });
  assert.equal(ok.ok, true); assert.equal(ok.changed, true);
  assert.deepEqual(ok.date_hours, [{ date: '2026-12-24', hours: [['10:00', '15:00']], note: 'Last tour 2 PM' }]);
  assert.equal(ok.showing, 'Closes at 3 PM on Dec 24. Last tour 2 PM.');
  assert.equal(set({ date: '2026-12-24', open: '10:00', close: '15:00', note: 'Last tour 2 PM' }).changed, false);
  assert.match(db.prepare("SELECT new_value FROM venue_enrichment_log WHERE venue_id = ? AND field_name = 'hours_dates'").get(v.id).new_value, /15:00/);
  // The notice is in the season map from a week ahead, current on the day, gone the day after.
  assert.equal(app.getSeasonStates(NOW).get(v.id).text, 'Closes at 3 PM on Dec 24. Last tour 2 PM.');
  assert.equal(app.getSeasonStates(NOW).get(v.id).current, false);
  assert.equal(app.getSeasonStates(new Date('2026-12-24T12:00:00-08:00')).get(v.id).current, true);
  assert.equal(app.getSeasonStates(new Date('2026-12-25T12:00:00-08:00')).get(v.id), undefined);
  assert.equal(app.getSeasonStates(new Date('2026-12-10T12:00:00-08:00')).get(v.id), undefined, 'not shown more than a week ahead');
  // Change it: compare-and-set.
  assert.equal(set({ date: '2026-12-24', open: '10:00', close: '14:00', expected_current: { open: '10:00', close: '16:00' } }).reason, 'mismatch');
  assert.equal(set({ date: '2026-12-24', open: '10:00', close: '14:00', expected_current: { open: '10:00', close: '15:00' } }).changed, true);
  assert.equal(set({ date: '2026-12-31', open: '10:00', close: '14:00', expected_current: null }).changed, true);
  assert.equal(set({ date: '2026-12-31', open: '10:00', close: '13:00', expected_current: null }).reason, 'mismatch');
  // Remove one.
  assert.equal(set({ date: '2026-12-24', remove: true }).date_hours.length, 1);
});

test('one-day hours reach Open Now, hours_live, Build My Trip\'s week, the venue page and the structured data; the usual week is back after the date', () => {
  const v = mk();
  assert.equal(app.guardedDateHoursUpdate(v.id, { date: '2026-12-24', open: '10:00', close: '15:00', note: 'Cafe closes 2 PM' }, meta, NOW).ok, true);
  const row = app.getVenue(v.id);
  const live = JSON.parse(row.hours_live);
  assert.deepEqual(live._dates, [{ date: '2026-12-24', hours: [['10:00', '15:00']], note: 'Cafe closes 2 PM' }]);
  assert.deepEqual(row.date_hours.map((d) => d.date), ['2026-12-24']);
  assert.deepEqual(JSON.parse(app.weekJsonOn(row, '2026-12-24')).thu, [['10:00', '15:00']]);
  assert.deepEqual(JSON.parse(app.weekJsonOn(row, '2026-12-25')).fri, [['10:00', '17:00']]);
  assert.deepEqual(JSON.parse(app.weekJsonOn(row, '2026-12-24')).fri, [['10:00', '17:00']], 'only that weekday changes');
  const st = (iso) => h.statusAt(h.parseHours(app.hoursWithExtras(row, new Date(iso))), clock(iso.slice(0, 10), iso.slice(11, 16)));
  assert.equal(st('2026-12-24T15:30:00').state, 'closed');
  assert.equal(st('2026-12-24T14:30:00').state, 'open');
  assert.equal(st('2026-12-25T15:30:00').state, 'open');
  const spec = app.closureSpecialHoursSpecification(v.id, NOW);
  assert.deepEqual(spec, [{ '@type': 'OpeningHoursSpecification', opens: '10:00', closes: '15:00', validFrom: '2026-12-24', validThrough: '2026-12-24' }]);
  const page = app.renderVenuePage(row, [], [], [], { lang: 'en', now: NOW });
  assert.ok(page.includes('Closes at 3 PM on Dec 24. Cafe closes 2 PM.'), 'the notice is on the venue page');
  assert.ok(/"validFrom":"2026-12-24"/.test(page) && /"closes":"15:00"/.test(page), 'in the structured data');
});

test('refused: a day the usual week lists as closed (unless allowed), a listing the business manages, a redirected or missing venue', () => {
  const v = mk({ hours: JSON.stringify({ ...WEEK, thu: [] }) });
  const r = app.guardedDateHoursUpdate(v.id, { date: '2026-12-24', open: '10:00', close: '15:00' }, meta, NOW);
  assert.equal(r.reason, 'invalid_date_hours'); assert.match(r.detail, /allow_closed_day/);
  assert.equal(app.guardedDateHoursUpdate(v.id, { date: '2026-12-24', open: '10:00', close: '15:00', allow_closed_day: true }, meta, NOW).ok, true);
  const c = mk();
  db.prepare("INSERT INTO venue_claims (venue_id, name, email, phone, role, verify_method, status) VALUES (?, 'Owner', 'o@example.com', '250-555-0100', 'owner', 'call', 'approved')").run(c.id);
  assert.equal(app.guardedDateHoursUpdate(c.id, { date: '2026-12-24', open: '10:00', close: '15:00' }, meta, NOW).reason, 'owner_verified');
  assert.equal(app.guardedDateHoursUpdate(99999999, { date: '2026-12-24', open: '10:00', close: '15:00' }, meta, NOW).reason, 'venue_not_found');
});

test('POST /admin/set-date-hours: token, unknown fields, validation, then 200 with what is showing', async () => {
  const v = mk();
  const srv = http.createServer(app.server.listeners('request')[0]);
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const post = (body, token = process.env.ENRICHMENT_ADMIN_TOKEN) => fetch(`${base}/admin/set-date-hours`, { method: 'POST', headers: { 'Content-Type': 'application/json', Connection: 'close', Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
    const date = app.addLocalDays(app.todayLocal(), 3);
    const body = { id: v.id, date, open: '10:00', close: '15:00', reason: 'r', batch_id: 'b' };
    assert.equal((await post(body, 'wrong')).status, 401);
    assert.equal((await post({ ...body, extra: 1 })).status, 400);
    assert.equal((await post({ ...body, reason: undefined })).status, 400);
    assert.equal((await post({ ...body, id: 99999999 })).status, 404);
    const ok = await post(body);
    assert.equal(ok.status, 200);
    const j = await ok.json();
    assert.equal(j.changed, true);
    assert.match(j.showing, /^Closes at 3 PM on /);
    assert.equal((await post({ ...body, close: '16:00', expected_current: { open: '10:00', close: '14:00' } })).status, 409);
    assert.equal((await (await post({ ...body, remove: true })).json()).showing, null);
  } finally { srv.close(); }
});

test('an early close can leave out open: it is the usual opening that weekday; refused when the usual week is closed', () => {
  const v = mk({ hours: JSON.stringify({ ...WEEK, thu: [['09:30', '17:00']], fri: [] }) });
  const r = app.guardedDateHoursUpdate(v.id, { date: '2026-12-24', close: '15:00' }, meta, NOW);
  assert.equal(r.ok, true);
  assert.deepEqual(r.date_hours[0].hours, [['09:30', '15:00']]);
  assert.equal(r.showing, 'Closes at 3 PM on Dec 24.');
  assert.equal(app.guardedDateHoursUpdate(v.id, { date: '2026-12-25', close: '15:00' }, meta, NOW).reason, 'invalid_date_hours');
});
