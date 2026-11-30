// Portal review, the small tester notes (2026-11-30; Dayton: "yes fix those small tester notes"). Wording slips and two
// guards, no new fields:
//   - a spa or studio's page label has no rain cloud (it is not a rainy-day backup)
//   - "Ages 18 and up (5+ with an adult)" read as adults only: the youngest age leads
//   - "Menu link" on a place with no menu is its prices link
//   - the month picker opened from the Hours step keeps the Hours header; "Optional: open all year?, …" loses its "?"
//   - a golf course's and a campground's own walk-in question; a booking example without ticket sellers' names
//   - the same setup screen drawn again keeps its scroll position; the thanks after Send changes is brought into view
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
process.env.ENRICHMENT_ADMIN_TOKEN = 'portal-small-notes-test-token';
delete process.env.BREVO_API_KEY;
const app = require('../server.js');
const SK = require('../sport-kinds.js');
const OK_ = require('../outdoor-kinds.js');
app.setVenueSubmissionTransport(async () => {});
if (app.setOwnerEmailTransport) app.setOwnerEmailTransport(async () => {});

const REGION = WR ? 'whistler' : 'kelowna';
const WK = JSON.stringify(Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => [d, [['09:00', '20:00']]])));
let n = 0, ipN = 0, srv, base;
const mk = (type, o = {}) => app.createVenue({ name: `Small Notes Fixture ${++n}`, slug: `small-notes-fixture-${n}`, region: REGION, type, latitude: 50.1 + n / 3000, longitude: -122.9, rating: 4.5, reviews: 90,
  address: `${n} Main St`, phone: '604-555-0144', website: 'https://example.com', hours: WK, description: 'A fixture used only by the small notes tests.', ...o });
const tokenFor = (id) => app.createOwnerLink(id, { reset: true }).url.split('/owner/')[1];
test.before(async () => { srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`; });
test.after(() => srv && srv.close());
const change = (t, changes) => fetch(`${base}/owner/${t}/changes?from=setup`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, 'X-Real-IP': `10.132.0.${++ipN}` },
  body: JSON.stringify({ changes, from_setup: true, note: '', contact_name: '', contact_email: '', company_website: '', started_at: Date.now() - 60000 }) }).then((r) => r.status);
const saved = (st) => assert.ok([200, 201].includes(st), `saved (${st})`);
const page = (v, lang = 'en') => app.renderVenuePage(app.getVenue(v.id), [], [], [], { lang });
const plain = (h) => String(h).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’').replace(/[  ]/g, ' ').replace(/\s+/g, ' ');
const src = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('a spa’s page label has no rain cloud; a museum keeps it', async () => {
  const spa = mk('indoor', { name: 'Small Notes Day Spa', cuisine: 'Spa & sauna' }), mus = mk('indoor', { name: 'Small Notes Museum', cuisine: 'Museum' });
  saved(await change(tokenFor(spa.id), { indoor_info: { kinds: ['spa'], length: '2-3h', book: 'ahead', age: '19' } }));
  saved(await change(tokenFor(mus.id), { indoor_info: { kinds: ['museum'], length: '1-2h', book: 'no', age: 'all' } }));
  const eyebrow = (h) => (/<p class="gb-eyebrow">([\s\S]*?)<\/p>/.exec(h.slice(h.indexOf('id="gbOverview"'))) || [])[1] || '';
  assert.match(eyebrow(page(spa)), /^🧖 /); assert.doesNotMatch(eyebrow(page(spa)), /🌧/);
  assert.match(eyebrow(page(mus)), /^🌧️ /);
});

test('her own "Under 18s come with an adult" from age 5 reads "Ages 5+ (under 18 with an adult)", never "Ages 18 and up"', async () => {
  const v = mk('indoor', { name: 'Small Notes Climbing', cuisine: 'Climbing gym' });
  const t = tokenFor(v.id);
  saved(await change(t, { indoor_info: { kinds: ['climbing'], length: '1-2h', book: 'no', age: '5' } }));
  // Her own Good to know words (the age rule is read from them, never from research).
  saved(await change(t, { visit_rows: { good_to_know: 'Under 18s come with an adult. Lockers available.' } }));
  const en = plain(page(v)), fr = plain(page(v, 'fr'));
  assert.match(en, /Ages 5\+ \(under 18 with an adult\)\./); assert.doesNotMatch(en, /Ages 18 and up/);
  if (/Dès 5 ans|À partir de 18 ans/.test(fr)) { assert.match(fr, /Dès 5 ans \(moins de 18 ans avec un adulte\)\./); assert.doesNotMatch(fr, /À partir de 18 ans/); }
});

test('the classic edit page: a place with no menu has a Prices link; a restaurant keeps its Menu link', async () => {
  const gym = mk('sport', { name: 'Small Notes Gym', cuisine: 'Sports centre' }), grill = mk('restaurant', { name: 'Small Notes Grill', cuisine: 'Bistro' });
  const get = (v) => fetch(`${base}/owner/${tokenFor(v.id)}`).then((r) => r.text());
  const g = await get(gym), r = await get(grill);
  assert.match(g, /<label for="opMenu">Prices link \(optional\)<\/label>/); assert.doesNotMatch(g, /Menu link \(optional\)/);
  assert.match(r, /<label for="opMenu">Menu link \(optional\)<\/label>/);
  // After Send changes, the thanks is brought into view on every kind of page.
  assert.match(g, /getElementById\('opDone'\)\.scrollIntoView\(\{ block: 'center', behavior: 'instant' \}\)/);
  assert.match(r, /getElementById\('opDone'\)\.scrollIntoView\(\{ block: 'center', behavior: 'instant' \}\)/);
  // The description counter in plain words.
  assert.doesNotMatch(g + r, /more characters for your score/);
});

test('the setup’s words: walk-in questions by kind, a plain booking example, a neutral photo line', () => {
  assert.deepEqual(SK.KIND_SETUP_WORDS.golf.ibookQ, ['Can golfers walk on?', 'Peut-on jouer sans heure de départ?']);
  assert.deepEqual(OK_.KIND_SETUP_WORDS.camp.ibookQ, ['Can campers just show up?', 'Peut-on arriver sans réservation?']);
  assert.ok(!SK.KIND_SETUP_WORDS.rink.ibookQ, 'the other kinds keep "Can people just walk in?"');
  assert.match(SK.KIND_SETUP_WORDS.sportother.photosLead[0], /^Your place, and people enjoying it\./);
  const text = src('owner-setup-text.js');
  assert.doesNotMatch(text, /FareHarbor, Eventbrite or tickets page|FareHarbor, Eventbrite ou de billets/);
  assert.match(text, /bookLinkEx: 'your website’s booking or tickets page, or the booking app you use'/);
});

test('the setup script: the same screen keeps its scroll; the Hours month picker keeps the Hours header; no "?," in the Optional line', () => {
  const c = src('owner-setup-client.js');
  assert.match(c, /var keepY = S\.renderedStep === S\.step \? window\.scrollY : null;\n\s+screen\.innerHTML = x;\n\s+wire\(\);\n\s+navSync\(\); S\.renderedStep = S\.step;\n\s+if \(keepY != null && window\.scrollY !== keepY\) window\.scrollTo\(0, keepY\);/);
  assert.match(c, /if \(s === 'closures:months' && S\.openMonthsBack && P1\.indexOf\('hours'\) >= 0\) b = 'hours';/);
  assert.match(c, /String\(T\.labels\[k\]\)\.toLowerCase\(\)\.replace\(\/\\s\*\\\?\$\/, ''\)/);
});
