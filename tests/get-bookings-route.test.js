// Book All "Get bookings" route (2026-12-01): hidden unless BOOK_ALL_PORTAL=on; save, plain errors, bad link, other sites' posts.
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
process.env.ENRICHMENT_ADMIN_TOKEN = 'get-bookings-route-test-token';
delete process.env.BREVO_API_KEY;
delete process.env.BOOK_ALL_PORTAL;
const app = require('../server.js');
app.setVenueSubmissionTransport(async () => {});
if (app.setOwnerEmailTransport) app.setOwnerEmailTransport(async () => {});

let srv, base;
const REGION = WR ? 'whistler' : 'kelowna';
const v = () => app.createVenue({ name: 'Get Bookings Fixture Winery', slug: `get-bookings-fixture-${Date.now()}`, region: REGION, type: 'winery', latitude: 50.1, longitude: -122.9, rating: 4.5, reviews: 9, address: '1 Main St', phone: '604-555-0144', website: 'https://example.com', description: 'Fixture for the Get bookings tests.' });
const tokenFor = (id) => app.createOwnerLink(id, { reset: true }).url.split('/owner/')[1];
test.before(async () => { srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`; });
test.after(() => srv && srv.close());
const post = (p, body, origin) => fetch(base + p, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: origin || base }, body: new URLSearchParams(body).toString() });

test('hidden until BOOK_ALL_PORTAL=on, then save, errors and bad links behave', async () => {
  const t = tokenFor(v().id);
  const off = await fetch(`${base}/owner/${t}/bookings`);
  assert.notEqual(off.status, 200, 'switched off: the screen does not exist');
  process.env.BOOK_ALL_PORTAL = 'on';
  const page = await fetch(`${base}/owner/${t}/bookings`);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /Get bookings/);
  assert.match(html, /Get Bookings Fixture Winery/);
  assert.equal(page.headers.get('x-robots-tag'), 'noindex, nofollow');
  // A plain error, and what they typed stays.
  const bad = await post(`/owner/${t}/bookings`, { name0: 'Tasting', price0: 'free', minutes0: '60', guests0: '8', sat0: 'on', times0: '12:00', terms: 'on' });
  assert.equal(bad.status, 200);
  const badHtml = await bad.text();
  assert.match(badHtml, /Type a price like 45/);
  assert.match(badHtml, /value="Tasting"/);
  // No email on file for this venue, so the payout email is required (plain message, nothing saved).
  const noMail = await post(`/owner/${t}/bookings`, { name0: 'Tasting', price0: '25', minutes0: '45', guests0: '8', sat0: 'on', times0: '12:00, 14:00', terms: 'on' });
  assert.equal(noMail.status, 200); assert.match(await noMail.text(), /Add the email we should send your payments to/);
  // A good save goes back with Saved.
  const ok = await post(`/owner/${t}/bookings`, { name0: 'Tasting', price0: '25', minutes0: '45', guests0: '8', sat0: 'on', times0: '12:00, 14:00', terms: 'on', wise: 'on', payout_email: 'pay@shop.example' });
  assert.equal(ok.status, 303);
  const after = await fetch(base + ok.headers.get('location')).then((r) => r.text());
  assert.match(after, /Saved\. Thank you!/);
  assert.match(after, /value="Tasting"/);
  assert.match(after, /Wise request asked for/);
  // Another site's form, and a wrong link.
  assert.equal((await post(`/owner/${t}/bookings`, { name0: 'X' }, 'https://evil.example')).status, 403);
  assert.equal((await fetch(`${base}/owner/not-a-real-token-123/bookings`)).status, 404);
  // French.
  assert.match(await fetch(`${base}/fr/owner/${t}/bookings`).then((r) => r.text()), /Recevoir des réservations/);
  delete process.env.BOOK_ALL_PORTAL;
});
