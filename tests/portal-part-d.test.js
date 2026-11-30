// Portal review, part D (2026-11-30; Dayton: "yes do all of part D"): four small additions the testers asked for.
//   1. A "Climbing or bouldering gym" kind for a climbing gym filed under Sports.
//   2. Golf: "9 holes" / "18 holes" under the price box; the page's price line says which round.
//   3. Campgrounds: one Good to know chip for hookups.
//   4. The owner's own price per person on restaurant and pub pages once AVG_SPEND_PUBLIC=1 (never a research estimate).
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
process.env.ENRICHMENT_ADMIN_TOKEN = 'portal-part-d-test-token';
delete process.env.AVG_SPEND_PUBLIC; delete process.env.AVG_SPEND_RESEARCH_PUBLIC; delete process.env.BREVO_API_KEY;
const app = require('../server.js');
const db = require('../db.js');
const IK = require('../indoor-kinds.js');
const SK = require('../sport-kinds.js');
const { openSetup } = require('./setup-sim.js');
app.setVenueSubmissionTransport(async () => {});
if (app.setOwnerEmailTransport) app.setOwnerEmailTransport(async () => {});

const REGION = WR ? 'whistler' : 'kelowna';
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const WK = JSON.stringify(Object.fromEntries(DAYS.map((d) => [d, [['09:00', '20:00']]])));
let n = 0, ipN = 0, srv, base;
const mk = (type, o = {}) => app.createVenue({ name: `Part D Fixture ${++n}`, slug: `part-d-fixture-${n}`, region: REGION, type, latitude: 50.1 + n / 3000, longitude: -122.9, rating: 4.5, reviews: 90,
  address: `${n} Main St`, phone: '604-555-0144', website: 'https://example.com', hours: WK, description: 'A fixture used only by the part D tests.', ...o });
const tokenFor = (id) => app.createOwnerLink(id, { reset: true }).url.split('/owner/')[1];
test.before(async () => { srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`; });
test.after(() => srv && srv.close());
const change = (t, changes) => fetch(`${base}/owner/${t}/changes?from=setup`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, 'X-Real-IP': `10.131.0.${++ipN}` },
  body: JSON.stringify({ changes, from_setup: true, note: '', contact_name: '', contact_email: '', company_website: '', started_at: Date.now() - 60000 }) }).then((r) => r.status);
const saved = (st) => assert.ok([200, 201].includes(st), `saved (${st})`);
const page = (v, lang = 'en') => app.renderVenuePage(app.getVenue(v.id), [], [], [], { lang });
const plain = (h) => String(h).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’').replace(/[  ]/g, ' ').replace(/\s+/g, ' ');

test('1. a climbing gym filed under Sports has its own kind: on the list, suggested from its words, its own price words and page category', async () => {
  assert.ok(app.SPORT_KINDS_SHOWN.includes('climbgym'));
  assert.deepEqual(SK.SPORT_KIND_LABELS_OWNER.climbgym, ['Climbing or bouldering gym', 'Salle d’escalade ou de bloc']);
  const v = mk('sport', { name: 'Granite Room Climbing Centre', cuisine: 'Climbing gym' });
  assert.equal(IK.sportKindSuggestion(app.getVenue(v.id))[0], 'climbgym');
  // A free boulder in a park is not a gym.
  assert.notEqual(IK.sportKindSuggestion({ name: 'Pavilion Park Climbing Boulder', cuisine: 'Climbing boulder', type: 'sport' })[0], 'climbgym');
  const t = tokenFor(v.id);
  saved(await change(t, { indoor_info: { kinds: ['climbgym'], length: '1-2h', book: 'no', age: 'all', year: 'all' }, indoor_price: 22 }));
  assert.equal(app.getVenue(v.id).cuisine, 'Climbing gym');
  assert.match(plain(page(v)), /Day passes from \$22\./);
  assert.match(plain(page(v, 'fr')), /Laissez-passer d’un jour à partir de 22 \$\./);
  // Its Good to know chips are a climbing gym's (a waiver, shoes and harnesses), in the setup's own words.
  const T = require('../owner-setup-text.js');
  assert.match(JSON.stringify(T), /Waiver to sign before you climb/); assert.match(JSON.stringify(T), /Décharge à signer avant de grimper/);
});

test('2. golf: 9 holes / 18 holes under the price box; one tap is saved with the price and the page says which round', async () => {
  const v = mk('golf', { name: 'Part D Links Golf Club' });
  const t = tokenFor(v.id);
  saved(await change(t, { indoor_info: { kinds: ['golf'], length: 'half', book: 'busy', age: 'all', year: 'all' } }));
  const sim = await openSetup(base, t, { hash: 'price' });
  assert.match(sim.text(), /Your usual adult green fee, in season: not twilight, junior or replay rates\. Then tap 9 or 18 holes\./);
  assert.ok(sim.has('[data-iholes="9"][aria-pressed="false"]') && sim.has('[data-iholes="18"][aria-pressed="false"]'), 'nothing is picked for her');
  await sim.type('suTprice', '65');
  await sim.click('[data-iholes="18"]');
  assert.ok(sim.has('[data-iholes="18"][aria-pressed="true"]') && sim.has('[data-iholes="9"][aria-pressed="false"]'));
  assert.equal(sim.doc.getElementById('suTprice').value, '65', 'her typed price stays');
  await sim.click('priceSave');
  assert.equal(app.indoorPriceValue(v.id), 65);
  assert.equal(app.venueIndoorInfo(v.id).holes, 18);
  assert.match(plain(page(v)), /Green fees from \$65 \(18 holes\)\./);
  assert.match(plain(page(v, 'fr')), /Droits de jeu à partir de 65 \$ \(18 trous\)\./);
  // Her typed words still win over the tap ("45 for 9 holes").
  const sim2 = await openSetup(base, tokenFor(v.id), { hash: 'price' });
  assert.ok(sim2.has('[data-iholes="18"][aria-pressed="true"]'), 'her answer comes back picked');
  await sim2.type('suTprice', '45 for 9 holes');
  await sim2.click('priceSave');
  assert.equal(app.venueIndoorInfo(v.id).holes, 9);
  assert.match(plain(page(v)), /Green fees from \$45 \(9 holes\)\./);
  // No holes buttons for any other kind.
  const r = mk('sport', { name: 'Part D Ice Centre' });
  const rt = tokenFor(r.id);
  saved(await change(rt, { indoor_info: { kinds: ['rink'], length: '1-2h', book: 'no', age: 'all', year: 'all' } }));
  const rs = await openSetup(base, rt, { hash: 'price' });
  assert.ok(!rs.has('[data-iholes]'), 'an arena has no holes');
  assert.ok(!SK.KIND_SETUP_WORDS.simgolf.holes9 && !SK.KIND_SETUP_WORDS.range.holes9);
});

test('3. campgrounds: a hookups chip in Good to know, English and French', () => {
  const T = require('../owner-setup-text.js');
  const en = JSON.stringify(T.OWNER_SETUP_STRINGS ? T.OWNER_SETUP_STRINGS.en : T), fr = JSON.stringify(T.OWNER_SETUP_STRINGS ? T.OWNER_SETUP_STRINGS.fr : T);
  assert.match(en, /"Book sites ahead for summer weekends","Power and water hookups","Check-in after 2 PM"/);
  assert.match(fr, /"Branchements d’eau et d’électricité","Arrivée après 14 h"/);
});

test('4. the owner’s own price per person shows on a restaurant or pub page once AVG_SPEND_PUBLIC=1; a research estimate never does', async () => {
  const r = mk('restaurant', { name: 'Part D Grill', cuisine: 'Bistro' }), p = mk('pub', { name: 'Part D Public House', cuisine: 'Pub' }), g = mk('restaurant', { name: 'Part D Research Grill', cuisine: 'Bistro' });
  saved(await change(tokenFor(r.id), { avg_spend: 45 }));
  saved(await change(tokenFor(p.id), { avg_spend: 30 }));
  db.prepare('INSERT INTO venue_avg_spend (venue_id, amount, source, info) VALUES (?, ?, ?, ?)').run(g.id, 35, 'research', JSON.stringify({ amount: 35, source: 'research', checked_at: '2026-11-01' }));
  if (app.clearVenueCaches) app.clearVenueCaches();
  const api = (id) => fetch(`${base}/api/venues/${id}`).then((x) => x.json());
  // Off (the default): nothing public.
  assert.doesNotMatch(plain(page(r)), /a person, before tax and tip/);
  assert.equal('avg_spend' in (await api(r.id)), false);
  process.env.AVG_SPEND_PUBLIC = '1';
  try {
    assert.match(page(r), /Price<\/[a-z0-9]+>\s*<[a-z0-9]+[^>]*>About \$45 a person, before tax and tip</);
    assert.match(plain(page(r, 'fr')), /Prix Environ 45 \$ par personne, avant taxes et pourboire/);
    assert.match(plain(page(p)), /Price About \$30 a person, before tax and tip/);
    assert.doesNotMatch(plain(page(g)), /a person, before tax and tip/, 'a research estimate is not shown');
    assert.equal((await api(r.id)).avg_spend.amount, 45);
    assert.equal((await api(g.id)).avg_spend, null, 'the API keeps a research estimate to itself');
    process.env.AVG_SPEND_RESEARCH_PUBLIC = '1';
    assert.equal((await api(g.id)).avg_spend.amount, 35, 'research prices have their own switch');
    assert.doesNotMatch(plain(page(g)), /a person, before tax and tip/, 'still never on the page');
  } finally { delete process.env.AVG_SPEND_PUBLIC; delete process.env.AVG_SPEND_RESEARCH_PUBLIC; }
});
