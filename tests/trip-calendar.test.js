'use strict';
// Build My Trip "Add to calendar" and the per-day Directions link (2026-12-01). trip-calendar.js turns the stops the page
// sends into one .ics (Pacific time, escaped and folded, bad input dropped); POST /trip/calendar.ics returns it only to
// this site's own pages; the V4 plan view draws a Google Maps link per day and the Share window's calendar button.
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const cal = require('../trip-calendar.js');

process.env.TRIP_PLANNER_V3 = 'on';
const app = require('../server.js');

let base, srv;
test.before(async () => {
  srv = http.createServer((req, res) => app.server.emit('request', req, res));
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${srv.address().port}`;
});
test.after(async () => {
  await new Promise((resolve) => srv.close(resolve));
  try { app.server.close(); } catch (e) { /* not listening */ }
});

const SITE = { origin: 'https://okanaganroam.com', brand: 'Okanagan Roam', now: new Date('2026-12-01T12:00:00Z') };
const unfold = (ics) => ics.replace(/\r\n /g, '');

test('one event per dated stop, in Pacific time, with the stop page and the check-hours note', () => {
  const { count, ics } = cal.buildTripIcs({ title: 'A 2-day Kelowna wine getaway', events: [
    { date: '2026-12-05', start: 660, end: 735, title: 'The Vibrant Vine Winery', location: 'The Vibrant Vine Winery, 3240 Pooley Rd, Kelowna, BC', url: '/kelowna/wineries/the-vibrant-vine-winery' },
    { date: '2026-12-05', start: 1350, end: 1470, title: 'Late show' },
  ] }, SITE);
  assert.equal(count, 2);
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /END:VCALENDAR\r\n$/);
  assert.match(ics, /BEGIN:VTIMEZONE\r\nTZID:America\/Vancouver/);
  const u = unfold(ics);
  assert.match(u, /DTSTART;TZID=America\/Vancouver:20261205T110000\r\nDTEND;TZID=America\/Vancouver:20261205T121500/);
  // An end past midnight lands on the next day.
  assert.match(u, /DTSTART;TZID=America\/Vancouver:20261205T223000\r\nDTEND;TZID=America\/Vancouver:20261206T003000/);
  assert.match(u, /LOCATION:The Vibrant Vine Winery\\, 3240 Pooley Rd\\, Kelowna\\, BC/);
  assert.match(u, /URL:https:\/\/okanaganroam\.com\/kelowna\/wineries\/the-vibrant-vine-winery/);
  assert.match(u, /Check hours before you go\./);
  assert.match(u, /X-WR-CALNAME:A 2-day Kelowna wine getaway/);
  // Every line fits in 75 bytes.
  ics.split('\r\n').forEach((l) => assert.ok(Buffer.byteLength(l) <= 75, l));
});

test('bad input is dropped: impossible dates, times outside the day, no name, other sites\' links', () => {
  const ev = cal.cleanEvents([
    { date: '2026-02-30', start: 600, title: 'x' },
    { date: '2026-12-05', start: 1440, title: 'x' },
    { date: '2026-12-05', start: -5, title: 'x' },
    { date: '2026-12-05', start: 600, title: '   ' },
    { date: '2026-12-05', start: 600.5, title: 'x' },
    { date: '2026-12-05', start: 600, end: 590, title: 'Ok', url: 'https://evil.example/x' },
    { date: '2026-12-05', start: 600, title: 'Ok2', url: '//evil.example/x' },
  ]);
  assert.deepEqual(ev.map((e) => [e.title, e.end, e.path]), [['Ok', 660, ''], ['Ok2', 660, '']]);
  assert.equal(cal.cleanEvents(Array.from({ length: 60 }, () => ({ date: '2026-12-05', start: 600, title: 'x' }))).length, cal.MAX_EVENTS);
  assert.deepEqual(cal.cleanEvents('nope'), []);
});

test('text is escaped, control characters removed, and French plans read in French', () => {
  const { ics } = cal.buildTripIcs({ lang: 'fr', title: 'Notre voyage', events: [{ date: '2026-12-05', start: 600, title: 'A; B, C\\D\nE' }] }, SITE);
  const u = unfold(ics);
  assert.match(u, /SUMMARY:A\\; B\\, C\\\\D E\r\n/);
  assert.match(u, /Heure suggérée par le planificateur de voyage Okanagan Roam/);
  assert.equal(cal.icsFileName('Week-end à Penticton!', 'okanagan-trip'), 'week-end-a-penticton.ics');
  assert.equal(cal.icsFileName('', 'okanagan-trip'), 'okanagan-trip.ics');
});

const postForm = (trip, origin) => fetch(`${base}/trip/calendar.ics`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Mozilla/5.0 (okanaganroam-test)', ...(origin ? { Origin: origin } : {}) },
  body: new URLSearchParams({ trip: typeof trip === 'string' ? trip : JSON.stringify(trip) }),
});

test('POST /trip/calendar.ics returns the file to this site\'s own page only', async () => {
  const trip = { title: 'Wine day', events: [{ date: '2026-12-05', start: 660, end: 735, title: 'Kitsch Wines', url: '/kelowna/wineries/kitsch-wines' }] };
  const ok = await postForm(trip, base);
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get('content-type'), /^text\/calendar/);
  assert.equal(ok.headers.get('content-disposition'), 'attachment; filename="wine-day.ics"');
  assert.equal(ok.headers.get('x-robots-tag'), 'noindex');
  assert.match(await ok.text(), /SUMMARY:Kitsch Wines/);
  assert.equal((await postForm(trip, 'https://another-site.example')).status, 403);
  assert.equal((await postForm({ events: [{ date: 'soon', start: 1, title: 'x' }] }, base)).status, 400);
  assert.equal((await postForm('{not json', base)).status, 400);
  const get = await fetch(`${base}/trip/calendar.ics`, { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 (okanaganroam-test)' } });
  assert.equal(get.status, 302);
  assert.equal(get.headers.get('location'), '/trip');
});

test('the V4 plan view draws a Directions link per day and the Share window\'s calendar button', () => {
  const v4 = require('../trip-planner-v4-page.js').V4_CLIENT_SRC;
  assert.match(v4, /function v4DayDirHtml\(stops, isGone, dayLabel\)/);
  assert.match(v4, /v4DayDirHtml\(d\.stops, function\(s\)\{ return !!state\.removed\[d\.day \+ '-' \+ s\.daypart\]; \}/);
  assert.match(v4, /f\.action = '\/trip\/calendar\.ics'/);
  // Undated plans and dates the planner chose itself get no calendar file.
  assert.match(v4, /tripDates\.assumed\) return out;/);
  const tw = require('../trip-workspace-layout.js').WORKSPACE_CLIENT_SRC;
  assert.match(tw, /v4CalEvents\(\)\.length\?'<button type="button" data-v4-cal>'/);
});
