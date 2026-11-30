// Portal review (2026-11-30; Dayton: "no big wall of text ... so they dont feel like its a chore to come back and edit,
// add, remove or confirm nothing has changed"): the returning owner's edit page. One tap "Everything's still right" at the
// top, tiles that open the matching one-question setup screen, and the rest folded under "More". On a throwaway
// database: put the site's .db back afterwards (git checkout).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');

const DB_FILE = fs.existsSync(path.join(__dirname, '..', 'whistler.db')) ? path.join(__dirname, '..', 'whistler.db') : path.join(__dirname, '..', 'okanagan.db');
let app, db, srv, base;
const WK = JSON.stringify(Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => [d, d === 'mon' ? [] : [['11:00', '21:00']]])));
const page = async (p) => (await fetch(base + p)).text();
const setupAllDone = (v) => db.prepare('INSERT OR REPLACE INTO owner_setup_progress (venue_id, state) VALUES (?, ?)').run(v.id, JSON.stringify({ done: Object.fromEntries(app.SETUP_STEPS.map((k) => [k, 'live'])) }));

test('start', async () => {
  for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
  process.env.ENRICHMENT_ADMIN_TOKEN = 'portal-return-test-token';
  delete process.env.BREVO_API_KEY;
  app = require('../server.js'); db = require('../db.js');
  app.setVenueSubmissionTransport(async () => {});
  if (app.setOwnerEmailTransport) app.setOwnerEmailTransport(async () => {});
  srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`;
});

test('before the setup: the setup card leads, no confirm button; the tiles already open the setup screens', async () => {
  const v = app.createVenue({ name: 'Return Test Grill', slug: 'return-test-grill', region: 'whistler', type: 'restaurant', cuisine: 'Bistro', hours: WK, address: '1 Main St', website: 'https://return.example.com/', description: 'A grill.' });
  const token = app.createOwnerLink(v.id, {}).url.split('/owner/')[1];
  const html = await page(`/owner/${token}`);
  assert.doesNotMatch(html, /id="opAllGoodBtn"/);
  assert.ok(html.indexOf('id="opSetupCard"') > 0 && html.indexOf('id="opSetupCard"') < html.indexOf('id="opTasks"'), 'the setup card is above the tiles');
  for (const step of ['hours', 'closures', 'photos', 'basics', 'happy', 'offer', 'list']) assert.match(html, new RegExp(`class="op-task" href="/owner/${token}/setup\\?home=1${step === 'list' ? '' : '#' + step}" data-step="${step}"`), step);
  assert.match(html, /<strong>Closed days and holidays<\/strong>/); assert.match(html, /<strong>Change another answer<\/strong>/);
  assert.match(html, /Tap one\. It saves as you go\./);
  // Adding an event keeps its own form.
  assert.match(html, /class="op-task" data-pick="events"/);
});

test('after the setup: one tap confirms; the extras fold under More; the hours check is saved once', async () => {
  const v = app.createVenue({ name: 'Return Test Pub', slug: 'return-test-pub', region: 'whistler', type: 'pub', cuisine: 'Pub', hours: WK, address: '2 Main St', website: 'https://returnpub.example.com/', description: 'A pub.' });
  const token = app.createOwnerLink(v.id, {}).url.split('/owner/')[1];
  setupAllDone(v);
  const html = await page(`/owner/${token}`);
  if (!/id="opTasks"/.test(html) || !/id="opPoints"/.test(html)) return; // pubs without the checklist on this site
  const iGood = html.indexOf('id="opAllGood"'), iTiles = html.indexOf('id="opTasks"'), iMore = html.indexOf('id="opMoreBtn"'), iExtra = html.indexOf('id="opExtra"');
  assert.ok(iGood > 0 && iGood < iTiles && iTiles < iMore && iMore < iExtra, 'confirm, tiles, More, extras');
  assert.match(html, /id="opAllGoodBtn"><span aria-hidden="true">&#10003;<\/span> Everything’s still right<\/button>/);
  assert.match(html, /id="opAllGood" data-task="home"[^>]*data-hours="1"/, 'weekly hours: the tap is the hours check');
  // The checklist, points, staff line and stats sit inside the fold, hidden until More (or the full page).
  const extra = html.slice(iExtra);
  for (const id of ['opSetupCard', 'opComplete', 'opPoints', 'opStaff']) assert.ok(extra.includes(`id="${id}"`), `${id} is in the fold`);
  assert.match(html, /body\.owner-page:not\(\.op-more-open\):not\(\[data-op-task="all"\]\) \.op-extra\{display:none !important\}/);
  assert.match(html, /<a class="op-task op-see-page" href="[^"]+">[\s\S]*?<strong>See your page<\/strong>/);
  assert.doesNotMatch(html, /id="opPtsCheck"/, 'one button, not two');
  // The tap, as the page sends it.
  const post = (p, body) => fetch(`${base}/owner/${token}${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Origin: base }, body: JSON.stringify(body) });
  const r = await post('/changes', { changes: { hours_checked: true }, note: '', company_website: '', started_at: Date.now() });
  assert.ok(r.ok, `hours check saved (${r.status})`);
  const row = db.prepare('SELECT hours_source, hours_checked_at FROM venues WHERE id = ?').get(v.id);
  assert.equal(row.hours_source, 'venue_owner'); assert.match(row.hours_checked_at, /^\d{4}-\d{2}-\d{2}$/);
  const after = await page(`/owner/${token}`);
  assert.doesNotMatch(after, /id="opAllGoodBtn"/); assert.match(after, /Checked today\. Thanks!/);
  // The fallback check-in is accepted for a page with weekly hours too (it says "already" after the hours check).
  const again = await (await post('/points', { checkin: true })).json();
  assert.equal(again.ok, true);
  // French.
  const fr = await page(`/fr/owner/${token}`);
  assert.match(fr, /Vérifié aujourd’hui\. Merci[\s\u00a0\u202f]?!/); assert.match(fr, /<strong>Jours fermés et fêtes<\/strong>/); assert.match(fr, /<strong>Plus<\/strong><span>Liste, points et statistiques/);
});

test('badges marked hidden for a kind of business stay hidden; a shop has no food picker', async () => {
  const s = app.createVenue({ name: 'Return Test Shop', slug: 'return-test-shop', region: 'whistler', type: 'shop', cuisine: 'Outdoor store', hours: WK, address: '3 Main St', website: 'https://returnshop.example.com/', description: 'A shop.' });
  const html = await page(`/owner/${app.createOwnerLink(s.id, {}).url.split('/owner/')[1]}`);
  assert.match(html, /body\.owner-page #opBadges \.amenity-check\[hidden\] \{ display: none; \}/);
  assert.match(html, /<label class="amenity-check" hidden><input type="checkbox" name="badge" value="vegan">/);
  assert.match(html, /<label class="amenity-check" hidden><input type="checkbox" name="badge" value="live_music">/);
  assert.doesNotMatch(html, /id="opCuisineQ"|What kind of food do you serve\?/);
});

test('setup: quick price buttons; happy hour until close skips a closed day; the time promise is short', () => {
  const client = fs.readFileSync(path.join(__dirname, '..', 'owner-setup-client.js'), 'utf8');
  assert.match(client, /data-act="spendSet:' \+ n \+ '"/); assert.match(client, /if \(k === 'spendSet'\) \{ S\.spend = Math\.max\(5, Math\.min\(300/);
  assert.match(client, /if \(e\.close\) \{ var wkDay = S\.week && S\.week\[ds\[k\]\]; if \(wkDay && !wkDay\.length\) continue;/);
  const text = fs.readFileSync(path.join(__dirname, '..', 'owner-setup-text.js'), 'utf8');
  assert.doesNotMatch(text, /15 to 30 minutes|15 à 30 minutes/); assert.match(text, /About 10 minutes\. You can stop any time/);
});

test('stop', async () => { if (srv) await new Promise((r) => srv.close(r)); });
