// One dashboard (2026-11-30; Dayton: "turn the text into buttons… one dashboard… they click in and finish it and then get
// sent back to this dashboard… at the top… an image on how much of their portal is completed and how many points").
//   - a progress ring with the page's % complete and the points, which opens the checklist and points
//   - Weekly events, See your page and More are tiles like the rest; Create a login is a tile-shaped box
//   - a tile opens its setup screen with ?home=1; saved or skipped, it goes back to the edit page with its ✓ line
//   - the More fold works before the setup is done too
// On a throwaway database: put the site's .db back afterwards (git checkout).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');

const WR = fs.existsSync(path.join(__dirname, '..', 'whistler.db'));
const DB_FILE = path.join(__dirname, '..', WR ? 'whistler.db' : 'okanagan.db');
for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
process.env.ENRICHMENT_ADMIN_TOKEN = 'portal-one-dashboard-test-token';
delete process.env.BREVO_API_KEY;
const app = require('../server.js');
const { openSetup } = require('./setup-sim.js');
app.setVenueSubmissionTransport(async () => {});
if (app.setOwnerEmailTransport) app.setOwnerEmailTransport(async () => {});

const REGION = WR ? 'whistler' : 'kelowna';
const WK = JSON.stringify(Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => [d, [['09:00', '20:00']]])));
let n = 0, srv, base;
const mk = (type, o = {}) => app.createVenue({ name: `One Dashboard Fixture ${++n}`, slug: `one-dashboard-fixture-${n}`, region: REGION, type, latitude: 50.1 + n / 3000, longitude: -122.9, rating: 4.5, reviews: 90,
  address: `${n} Main St`, phone: '604-555-0144', website: 'https://example.com', hours: WK, description: 'A fixture used only by the one dashboard tests.', ...o });
const tokenFor = (id) => app.createOwnerLink(id, { reset: true }).url.split('/owner/')[1];
test.before(async () => { srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`; });
test.after(() => srv && srv.close());
const page = (p) => fetch(base + p).then((r) => r.text());

test('the top shows the % complete as a ring and the points; a tap opens the checklist and points', async () => {
  const v = mk('restaurant', { name: 'One Dashboard Grill', cuisine: 'Bistro' });
  const t = tokenFor(v.id);
  const html = await page(`/owner/${t}`);
  const m = /<button type="button" class="op-progress" id="opProgress" data-task="home" data-pct="(\d+)" data-points="(\d+)"/.exec(html);
  assert.ok(m, 'the ring button with its numbers');
  const pct = Number(m[1]);
  assert.ok(pct >= 0 && pct <= 100);
  assert.match(html, new RegExp(`<circle class="op-ring-fg" cx="18" cy="18" r="15.9155" stroke-dasharray="${pct} 100"/>`));
  assert.match(html, new RegExp(`<strong>Your page is ${pct}% complete</strong><span class="op-progress-pts">&#11088; ${m[2]} points</span><small class="op-progress-why">`));
  assert.ok(html.indexOf('id="opProgress"') < html.indexOf('id="opFree"') && html.indexOf('id="opProgress"') < html.indexOf('id="opTasks"'), 'at the top, under the name');
  // The ring and the More tile open the fold (one delegated script, so they work before the setup is done too).
  assert.match(html, /closest\('#opMoreBtn,#opProgress'\)/);
  assert.match(html, /body\.owner-page:not\(\.op-more-open\):not\(\[data-op-task="all"\]\) \.op-extra\{display:none !important\}/);
  assert.doesNotMatch(html, /id="opAllGoodBtn"/, 'before the setup: no confirm button, and the fold still works');
  // French.
  const fr = await page(`/fr/owner/${t}`);
  assert.match(fr, new RegExp(`<strong>Votre fiche est complète à ${pct}[\s\u00a0\u202f]?%</strong>`));
});

test('the text links are tiles: Weekly events, See your page, More; Create a login is tile-shaped', async () => {
  const v = mk('restaurant', { name: 'One Dashboard Bistro', cuisine: 'Bistro' });
  const html = await page(`/owner/${tokenFor(v.id)}`);
  const grid = html.slice(html.indexOf('class="op-task-grid"'), html.indexOf('</section>', html.indexOf('id="opTasks"')));
  assert.match(grid, /<a class="op-task op-nights-link" href="#tours-events">[\s\S]*?<strong>Weekly events<\/strong><span>Days and how often<\/span>/);
  assert.match(grid, /<a class="op-task op-see-page" href="[^"]+">[\s\S]*?<strong>See your page<\/strong><span>What visitors see<\/span>/);
  assert.match(grid, /<button type="button" class="op-task" id="opMoreBtn" aria-expanded="false" aria-controls="opExtra">[\s\S]*?<strong>More<\/strong><span>Checklist, points and stats<\/span>/);
  assert.doesNotMatch(html, /class="op-more-row"|op-all-link op-nights-link/, 'no text links left');
  assert.match(html, /<summary class="op-task"><span class="op-task-text"><strong>Create a login<\/strong><span>30 seconds\. /);
});

test('a tile opens its screen and comes back here once it is saved, with its ✓ line at the top', async () => {
  const v = mk('restaurant', { name: 'One Dashboard Diner', cuisine: 'Diner' });
  const t = tokenFor(v.id);
  const html = await page(`/owner/${t}`);
  assert.match(html, new RegExp(`class="op-task" href="/owner/${t}/setup\\?home=1#basics" data-step="basics"`));
  assert.match(html, /<p class="op-flash" id="opFlash" role="status" data-task="home" hidden><\/p>/);
  // From a tile: saved, it goes back to the edit page, and the ✓ line waits for it there.
  const s = await openSetup(base, t, { hash: 'basics', search: '?home=1' });
  assert.match(s.doc.getElementById('suProgText').textContent, /^Address, phone and website$/, 'the screen’s name, not "Step 1 of 8"');
  await s.click('basicsOk');
  assert.equal(String(s.window.location.href), `/owner/${t}`, 'back on the edit page');
  const key = Object.keys(s.session._all ? s.session._all() : {}).find((k) => k.startsWith('opFlash:'));
  const flash = s.session.getItem(`opFlash:/owner/${t}`);
  assert.match(String(flash || ''), /^✓ Saved\. /, `its ✓ line (${key || 'none'})`);
  // Skipped from a tile: back too.
  const k = await openSetup(base, t, { hash: 'photos', search: '?home=1' });
  await k.click('skip:photos');
  assert.equal(String(k.window.location.href), `/owner/${t}`);
  // Without ?home=1 the setup carries on to the next question, as before.
  const g = await openSetup(base, t, { hash: 'basics' });
  await g.click('basicsOk');
  assert.notEqual(String(g.window.location.href), `/owner/${t}`);
  assert.doesNotMatch(g.screen(), /Is this your address/, 'moved on to the next question');
});

test('Complete & Verified lift: a small step up in our Recommended order, never past a much better rated place; the dashboard says so', async () => {
  const a = mk('restaurant', { name: 'Lift Test Alpha', cuisine: 'Bistro', rating: 4.5, reviews: 200 });
  const b = mk('restaurant', { name: 'Lift Test Bravo', cuisine: 'Bistro', rating: 4.5, reviews: 200 });
  const top = mk('restaurant', { name: 'Lift Test Top', cuisine: 'Bistro', rating: 4.8, reviews: 400 });
  const row = (v) => app.getVenue(v.id);
  try {
    app.setCompleteVerifiedIdsForTest(new Set());
    const base = app.foodDrinkRecommendedScore(row(b));
    assert.equal(app.foodDrinkRecommendedScore(row(a)), base, 'the same without the badge');
    app.setCompleteVerifiedIdsForTest(new Set([b.id]));
    const lifted = app.foodDrinkRecommendedScore(row(b));
    assert.ok(Math.abs(lifted - base - 0.12) < 1e-9, `lifted by 0.12 (${lifted - base})`);
    assert.ok(lifted > app.foodDrinkRecommendedScore(row(a)), 'ahead of a place rated the same');
    assert.ok(lifted < app.foodDrinkRecommendedScore(row(top)), 'never past a much better rated place');
    // The dashboard tells an owner what 100% gets them.
    const html = await page(`/owner/${tokenFor(a.id)}`);
    assert.match(html, /<span class="op-progress-badge is-off"><small>Get this badge on your card and page when your page is 100% complete\. Complete pages show higher in searches\.<\/small><span class="chip complete-verified-badge">/, 'the words first, then the badge');
    assert.match(html, /Earn points by keeping your page up to date\. Redeem your points for free promotion on our social media, weekend e-mail and home page\./);
    assert.match(html, /class="chip complete-verified-badge"/);
    // Until it's earned the badge glows and shines (2026-11-30), and keeps still for reduced motion.
    assert.match(html, /\.op-progress-badge\.is-off \.chip\{position:relative;overflow:hidden;opacity:\.92;animation:opBadgeGlow/);
    assert.match(html, /@keyframes opBadgeShine/);
    assert.match(html, /@media \(prefers-reduced-motion:reduce\)\{body\.owner-page \.op-progress-badge\.is-off \.chip\{animation:none\}/);
  } finally { app.resetCompleteVerifiedCache(); }
});

test('My listings: the whole business card opens its dashboard; + Add another business opens in view', async () => {
  const v = mk('restaurant', { name: 'Listings Card Grill', cuisine: 'Bistro' });
  const r = await fetch(`${base}/owner/${tokenFor(v.id)}/account`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', Origin: base }, body: JSON.stringify({ email: 'listings-card@example.test', password: 'listings-card-pass-1' }) });
  assert.ok(r.ok, `login made (${r.status})`);
  const cookie = (r.headers.get('set-cookie') || '').split(';')[0];
  assert.ok(cookie, 'signed in');
  const html = await fetch(`${base}/owner/account`, { headers: { Cookie: cookie } }).then((x) => x.text());
  assert.match(html, /<li class="op-venue"><a class="op-venue-open" href="\/owner\/account\/venue\/\d+"><span class="op-venue-text"><strong>Listings Card Grill<\/strong>/);
  assert.match(html, /<p class="op-venue-more"><a href="[^"]+">View your page<\/a> &middot; /);
  assert.doesNotMatch(html, /Edit listing, events &amp; photos/);
  assert.match(html, /<details class="op-login" id="opAddAnother">/);
  assert.match(html, /d\.addEventListener\('toggle', function\(\)\{ if \(!d\.open\) return;/);
});
