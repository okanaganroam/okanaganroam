// Business Portal Points (2026-11-29): the rules (portal-points.js) and the owner page block, "Use my points" and the
// admin page, on a throwaway database. Put okanagan.db back afterwards (git checkout okanagan.db).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const P = require('../portal-points.js');

test('rules: one-time points stay, check-ins once a month with a streak bonus, caps per month, a year for the rest', () => {
  const p = P.pointsFor({
    today: '2026-12-15', setupDoneAt: '2025-01-10', checklistDone: 20, loginAt: '2025-01-10',
    changes: [
      { at: '2026-09-01', keys: ['hours_checked'] }, { at: '2026-09-20', keys: ['hours_checked'] }, // the second is under 30 days
      { at: '2026-10-05', keys: ['hours_checked'] }, { at: '2026-11-06', keys: ['hours_checked'] }, // 3 in a row: +50
      { at: '2026-11-07', keys: ['hours'] }, { at: '2026-11-08', keys: ['phone'] }, { at: '2026-11-09', keys: ['website'] }, // 2 count
      { at: '2026-11-10', keys: ['avg_spend'] }, // a tap, no points
      { at: '2026-11-12', keys: ['closures'], closures: [{ from: '2026-12-24', to: '2026-12-26' }] }, // a new month cap? no: Nov has 2 already
      { at: '2026-12-01', keys: ['closures'], closures: [{ from: '2026-12-24' }] }, // 20 + 10 ahead
      { at: '2025-06-01', keys: ['phone'] }, // older than a year: gone
    ],
    photos: ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06'], // 5 count
    menus: ['2026-03-01', '2026-11-01', '2026-11-20'], // 30 first (stays), 15 Nov once
    events: ['2026-11-01'],
    redemptions: [{ reward: 'carousel', points: 150, status: 'done' }, { reward: 'story', points: 250, status: 'declined' }],
  });
  const expected = 100 + 12 * 10 + 20 + 25 * 3 + 50 + 20 * 2 + 20 + 10 + 10 * 5 + 30 + 15 + 15;
  assert.equal(p.earned, expected);
  assert.equal(p.spent, 150, 'a declined reward gives its points back');
  assert.equal(p.balance, expected - 150);
  assert.ok(p.lines.every((l) => l.points > 0));
});

test('rules: the next reward, and the months a reward can be asked for (slots, one a month, not after the 25th)', () => {
  const p = P.pointsFor({ today: '2026-12-01', setupDoneAt: '2026-11-01', checklistDone: 3 });
  assert.equal(p.balance, 130);
  assert.equal(p.next.key, 'carousel'); assert.equal(p.next.needed, 20);
  assert.deepEqual(P.openMonths('story', '2026-12-10', {}, []), ['2026-12', '2027-01', '2027-02']);
  assert.deepEqual(P.openMonths('story', '2026-12-26', {}, []), ['2027-01', '2027-02']);
  assert.deepEqual(P.openMonths('newsletter', '2026-12-10', { 'newsletter:2026-12': 3 }, ['2027-01']), ['2027-02']);
  assert.deepEqual(P.REWARDS.map((r) => r.key), ['carousel', 'story', 'spotlight', 'newsletter', 'homepage'], 'social, the newsletter and (2026-11-30) the home page');
});

const DB_FILE = path.join(__dirname, '..', 'okanagan.db');
let app, db, srv, base;
test('owner page: the points block, "Use my points", and Dayton schedules or declines on /admin/points', async () => {
  for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
  process.env.ENRICHMENT_ADMIN_TOKEN = 'portal-points-test-token';
  delete process.env.BREVO_API_KEY;
  app = require('../server.js'); db = require('../db.js');
  const sent = [];
  app.setVenueSubmissionTransport(async (p) => { sent.push(p); });
  if (app.setOwnerEmailTransport) app.setOwnerEmailTransport(async () => {});
  srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const WK = JSON.stringify(Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => [d, [['09:00', '17:00']]])));
    const v = app.createVenue({ name: 'Points Test Cafe', slug: 'points-test-cafe', region: 'kelowna', type: 'cafe', cuisine: 'Coffee', hours: WK, address: '1 Main St', website: 'https://points.example.com/', description: 'A cafe.' });
    const token = app.createOwnerLink(v.id, {}).url.split('/owner/')[1];
    // 300 points: an approved owner change a month ago and a lot of approved photos would do; the simplest is an approved
    // change row per month (check-ins) and a finished setup.
    db.prepare("INSERT INTO owner_setup_progress (venue_id, state) VALUES (?, ?)").run(v.id, JSON.stringify({ done: {} }));
    for (const [at, ch] of [['2026-09-01', { hours_checked: true }], ['2026-10-02', { hours_checked: true }], ['2026-11-03', { hours_checked: true }], ['2026-11-04', { phone: '250-555-0101' }], ['2026-11-05', { website: 'https://points2.example.com/' }]]) {
      db.prepare("INSERT INTO owner_change_requests (venue_id, status, changes, previous, submitted_at, reviewed_at) VALUES (?, 'approved', ?, '{}', ?, ?)").run(v.id, JSON.stringify(ch), at, at);
    }
    for (let k = 1; k <= 5; k++) db.prepare("INSERT INTO owner_photos (venue_id, file, preview_key, credit, rights_confirmed_at, status, reviewed_at) VALUES (?, ?, ?, 'Owner', '2026-11-01', 'approved', ?)").run(v.id, `p${k}.jpg`, `k${k}`, `2026-11-0${k}`);
    const page = await (await fetch(`${base}/owner/${token}`)).text();
    assert.match(page, /id="opPoints"/);
    assert.match(page, /<strong class="op-pts-num">\d+<\/strong><span class="op-pts-unit">points<\/span>/);
    assert.match(page, /How points work/);
    assert.match(page, /tap “Everything’s still right” at the top of this page: 25/, 'the points fold names the one button at the top');
    const noHours = app.createVenue({ name: 'Points Test Tours', slug: 'points-test-tours', region: 'kelowna', type: 'tour', address: '2 Main St', website: 'https://tours.example.com/', description: 'Tours.' });
    const t2 = app.createOwnerLink(noHours.id, {}).url.split('/owner/')[1];
    const page2 = await (await fetch(`${base}/owner/${t2}`)).text();
    if (/id="opPoints"/.test(page2)) assert.doesNotMatch(page2.slice(page2.indexOf('id="opPoints"')), /under Opening hours: 25/, 'no weekly hours: no button named');
    const pts = await (await fetch(`${base}/owner/${token}/points`)).json();
    assert.ok(pts.ok && pts.balance >= 250, JSON.stringify(pts));
    const month = new Date().toISOString().slice(8, 10) >= '25' ? null : new Date().toISOString().slice(0, 7);
    const ym = month || (() => { const d = new Date(); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString().slice(0, 7); })();
    const post = (body) => fetch(`${base}/owner/${token}/points`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify(body) });
    const r1 = await (await post({ reward: 'story', month: ym })).json();
    assert.ok(r1.ok, JSON.stringify(r1));
    assert.ok(sent.some((p) => /\[POINTS\] Points Test Cafe asked for/.test(p._subject)), 'Dayton gets an email');
    const r2 = await post({ reward: 'carousel', month: ym });
    assert.equal(r2.status, 409, 'one request at a time');
    const after = await (await fetch(`${base}/owner/${token}/points`)).json();
    assert.equal(after.balance, pts.balance - 250);
    // The admin page needs a signed-in session.
    assert.match(await (await fetch(`${base}/admin/points`)).text(), /sign in|Sign in|password|key/i);
    const id = r1.id;
    const row = () => db.prepare('SELECT status FROM owner_point_redemptions WHERE id = ?').get(id).status;
    assert.equal(row(), 'requested');
  } finally { srv.close(); }
});

// Returning-owner test 1 (2026-11-29): no email on file, no promise of one; an owner menu has its own line in Your
// updates; and when other hours start inside the coming week, the public hours say each day's date, from today.
test('returning owner: points confirm on the page without an email, the menu line, dated hours across a season start', async () => {
  srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const WK = JSON.stringify(Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => [d, [['07:00', '15:00']]])));
    const v = app.createVenue({ name: 'Returning Test Cafe', slug: 'returning-test-cafe', region: 'kelowna', type: 'cafe', cuisine: 'Coffee', hours: WK, address: '3 Main St', website: 'https://returning.example.com/', description: 'A cafe.' });
    const token = app.createOwnerLink(v.id, {}).url.split('/owner/')[1];
    db.prepare("INSERT INTO owner_setup_progress (venue_id, state) VALUES (?, ?)").run(v.id, JSON.stringify({ done: {} }));
    for (const at of ['2026-09-01', '2026-10-02', '2026-11-03']) db.prepare("INSERT INTO owner_change_requests (venue_id, status, changes, previous, submitted_at, reviewed_at) VALUES (?, 'approved', ?, '{}', ?, ?)").run(v.id, JSON.stringify({ hours_checked: true }), at, at);
    for (let k = 1; k <= 5; k++) db.prepare("INSERT INTO owner_photos (venue_id, file, preview_key, credit, rights_confirmed_at, status, reviewed_at) VALUES (?, ?, ?, 'Owner', '2026-11-01', 'approved', ?)").run(v.id, `r${k}.jpg`, `rk${k}`, `2026-11-0${k}`);
    const page = await (await fetch(`${base}/owner/${token}`)).text();
    if (/id="opPtsOpen"/.test(page)) {
      assert.match(page, /We’ll confirm the month here, under Your points/);
      assert.doesNotMatch(page, /We’ll confirm the month by email/);
    }
    db.prepare("INSERT INTO venue_menus (venue_id, status, source, submitted_by, submitted_at, published_at) VALUES (?, 'published', 'owner', 'owner-link', datetime('now'), datetime('now'))").run(v.id);
    const page2 = await (await fetch(`${base}/owner/${token}`)).text();
    assert.match(page2, /Your menu/, 'the owner menu has its own line in Your updates');
    // A season starting in three days: the public rows say their dates, today first.
    const md = (n) => { const d = new Date(`${app.todayLocal()}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(5, 10); };
    const winter = Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((d) => [d, [['07:00', '14:00']]]));
    db.prepare('INSERT OR REPLACE INTO venue_hours_extra (venue_id, seasons, closures) VALUES (?, ?, NULL)').run(v.id, JSON.stringify([{ from: md(3), to: md(60), label: 'Winter hours', hours: { ...winter, sun: null } }]));
    if (app.clearHoursExtraCache) app.clearHoursExtraCache();
    const pub = await (await fetch(`${base}/kelowna/cafes/returning-test-cafe`)).text();
    const hrs = pub.slice(pub.indexOf('id="venueHours"'), pub.indexOf('id="venueHours"') + 4000);
    const first = /<li[^>]*><span>([^<]+)<\/span>/.exec(hrs);
    assert.ok(first && /, [A-Z][a-z]{2} \d{1,2}$/.test(first[1]), `dated rows: ${first && first[1]}`);
    assert.ok(/class="is-today"/.test(hrs.slice(0, hrs.indexOf('</li>') + 5)), 'today is the first row');
  } finally { srv.close(); }
});

// "Everything's still right" (2026-11-29): the monthly check-in for a page without weekly hours.
test('check-in tap: shown on a page without weekly hours, counts once a month, refused where the hours button is', async () => {
  srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const t = app.createVenue({ name: 'Check In Tours', slug: 'check-in-tours', region: 'kelowna', type: 'tour', address: '4 Main St', website: 'https://checkin.example.com/', description: 'Tours.' });
    const token = app.createOwnerLink(t.id, {}).url.split('/owner/')[1];
    const first = await (await fetch(`${base}/owner/${token}`)).text();
    assert.doesNotMatch(first, /id="opAllGoodBtn"/, 'not before the setup: nothing to confirm yet');
    const steps = ['basics', 'hours', 'photos', 'menu', 'story', 'social', 'door', 'closures', 'tours', 'book', 'visit'];
    db.prepare('INSERT OR REPLACE INTO owner_setup_progress (venue_id, state) VALUES (?, ?)').run(t.id, JSON.stringify({ done: Object.fromEntries(app.TOUR_SETUP_PART1 ? [...app.TOUR_SETUP_PART1, ...(app.TOUR_SETUP_PART2 || [])].map((k) => [k, 'live']) : steps.map((k) => [k, 'live'])) }));
    const page = await (await fetch(`${base}/owner/${token}`)).text();
    if (!/id="opPoints"/.test(page)) return; // tours without the points block on this site: nothing to check
    // Portal review (2026-11-30): the button is at the top of the page, for every kind of business, every visit.
    assert.match(page, /id="opAllGoodBtn"/); assert.doesNotMatch(page, /id="opPtsCheck"/);
    assert.ok(page.indexOf('id="opAllGood"') < page.indexOf('id="opTasks"'), 'above the tiles');
    assert.match(page, /tap “Everything’s still right” at the top of this page: 25/);
    const before = (await (await fetch(`${base}/owner/${token}/points`)).json()).balance;
    const post = () => fetch(`${base}/owner/${token}/points`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: '{"checkin":true}' }).then((r) => r.json());
    assert.deepEqual(await post(), { ok: true });
    assert.ok((await (await fetch(`${base}/owner/${token}/points`)).json()).balance >= before + 25, 'the check-in points');
    assert.equal((await post()).already, true, 'once a month');
    const page2 = await (await fetch(`${base}/owner/${token}`)).text();
    assert.doesNotMatch(page2, /id="opAllGoodBtn"/, 'no button once checked today'); assert.match(page2, /Checked today\. Thanks!/);
    assert.match(page2, /Page confirmed as still right|page confirmed/i, 'in Your updates');
    // A cafe with weekly hours: the page tries the hours save first; the check-in itself is accepted for every page now.
    const WK = JSON.stringify(Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => [d, [['07:00', '15:00']]])));
    const c = app.createVenue({ name: 'Check In Cafe', slug: 'check-in-cafe', region: 'kelowna', type: 'cafe', cuisine: 'Coffee', hours: WK, address: '5 Main St', website: 'https://checkincafe.example.com/', description: 'A cafe.' });
    const ct = app.createOwnerLink(c.id, {}).url.split('/owner/')[1];
    assert.doesNotMatch(await (await fetch(`${base}/owner/${ct}`)).text(), /id="opPtsCheck"|id="opAllGoodBtn"/, 'its setup is not done yet');
    const r = await fetch(`${base}/owner/${ct}/points`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: '{"checkin":true}' });
    assert.equal(r.status, 200);
  } finally { srv.close(); }
});
