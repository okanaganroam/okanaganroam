// Points → home page (2026-11-30; Dayton: "Add a home-page reward"): a month in the Featured partners row on the home page
// for 600 points, four a month. The row shows only businesses with a booked spot this month, with their own photo and open;
// it is labelled "Featured partner" and sits apart from Editor's Picks. On a throwaway database.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const WR = fs.existsSync(path.join(__dirname, '..', 'whistler.db'));
const DB_FILE = path.join(__dirname, '..', WR ? 'whistler.db' : 'okanagan.db');
for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
process.env.ENRICHMENT_ADMIN_TOKEN = 'points-homepage-test-token';
delete process.env.BREVO_API_KEY;
const app = require('../server.js');
const db = require('../db.js');
const PP = require('../portal-points.js');
app.setVenueSubmissionTransport(async () => {});
const REGION = WR ? 'whistler' : 'kelowna';
let n = 0;
const mk = (o = {}) => app.createVenue({ name: `Partner Fixture ${++n}`, slug: `partner-fixture-${n}`, region: REGION, type: 'restaurant', cuisine: 'Bistro', latitude: 50.1, longitude: -122.9, address: `${n} Main St`, description: 'A fixture.', image_url: `/images/venues/partner-fixture-${n}.jpg`, ...o });
const NOW = new Date('2026-12-10T12:00:00-08:00');
const book = (v, status, month = '2026-12') => db.prepare('INSERT INTO owner_point_redemptions (venue_id, reward, month, points, status) VALUES (?, ?, ?, ?, ?)').run(v.id, 'homepage', month, 600, status);

test('the reward: 600 points, four a month, after the weekend email', () => {
  const r = PP.REWARD_BY_KEY.homepage;
  assert.ok(r); assert.equal(r.points, 600); assert.equal(r.slots, 4);
  assert.match(r.en, /home page/); assert.match(r.fr, /page d’accueil/);
  assert.equal(PP.REWARDS[PP.REWARDS.length - 1].key, 'homepage');
});

test('the row: booked this month, own photo, labelled Featured partner; nothing when no one is booked', () => {
  assert.equal(app.renderHomeFeaturedPartnersHTML({ now: NOW }), '', 'no row without a booking');
  const a = mk({ name: 'Partner Booked' }), b = mk({ name: 'Partner Asked Only' }), c = mk({ name: 'Partner Next Month' }), d = mk({ name: 'Partner No Photo', image_url: null }), e = mk({ name: 'Partner Done' });
  book(a, 'scheduled'); book(b, 'requested'); book(c, 'scheduled', '2027-01'); book(d, 'scheduled'); book(e, 'done');
  const html = app.renderHomeFeaturedPartnersHTML({ now: NOW });
  assert.match(html, /<section class="discover-section home-row" id="featuredPartners">/);
  assert.match(html, /<span class="home-en">Featured partners<\/span>/);
  assert.match(html, /They earned this spot with points\./);
  assert.match(html, /Partner Booked/); assert.match(html, /Partner Done/, 'still shows after it is marked done, all month');
  assert.doesNotMatch(html, /Partner Asked Only|Partner Next Month|Partner No Photo/);
  assert.equal((html.match(/<span class="home-en">Featured partner<\/span>/g) || []).length, 2, 'every card says Featured partner');
  assert.doesNotMatch(html, /Editor|Never paid/i, 'never dressed as a pick');
});

test('the owner sees it: the points line and How points work name the home page', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.match(src, /Redeem your points for free promotion on our social media, weekend e-mail and home page\./);
  assert.match(src, /the weekend email 500, a month on our home page 600\./);
  assert.match(src, /\$\{editorsPicks\}\\n\$\{featuredPartners\}/, 'right under Editor’s Picks');
});

test('the row shows on the real home page (the simple home page is built from parts), under Editor\u2019s Picks', async () => {
  const http = require('node:http');
  const v = mk({ name: 'Partner On Home' });
  const m = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' }).slice(0, 7);
  book(v, 'scheduled', m);
  const srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  try {
    const html = await fetch(`http://127.0.0.1:${srv.address().port}/`, { headers: { 'User-Agent': 'okanaganroam-check/1.0' } }).then((r) => r.text());
    const at = html.indexOf('id="featuredPartners"');
    assert.ok(at > 0, 'the row is on the home page');
    assert.match(html.slice(at, at + 4000), /Partner On Home/);
    assert.match(html.slice(at, at + 4000), /<span class="home-en">Featured partner<\/span>/);
    const picks = html.indexOf('id="editorsPicks"');
    if (picks > 0) assert.ok(picks < at, 'under Editor\u2019s Picks');
  } finally { srv.close(); }
});
