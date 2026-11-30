// The shop portal (2026-11-29): Shops & Outfitters get the setup, the checklist and points. One shop screen (what you
// sell, rentals, repairs) kept in venue_shop_info; the card's kind line follows. Put okanagan.db back afterwards.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const vm = require('node:vm');

const DB_FILE = path.join(__dirname, '..', 'okanagan.db');
for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
process.env.ENRICHMENT_ADMIN_TOKEN = 'shop-portal-test-token';
delete process.env.BREVO_API_KEY;
const app = require('../server.js');
const db = require('../db.js');
app.setVenueSubmissionTransport(async () => {});
if (app.setOwnerEmailTransport) app.setOwnerEmailTransport(async () => {});

test('shop owner flow: setup page, answers live at once, the card line, checklist and points, Undo, refusals, Help', async () => {
  const srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const d = [['09:30', '17:30']];
    const v = app.createVenue({ name: 'Shop Test Outfitters', slug: 'shop-test-outfitters', region: 'vernon', type: 'shop', cuisine: 'Outdoor store', latitude: 50.26, longitude: -119.27, address: '1 Main St, Vernon', phone: '250-555-0100', website: 'https://shoptest.example.com/', description: 'An outdoor store.',
      hours: JSON.stringify({ mon: d, tue: d, wed: d, thu: d, fri: d, sat: d, sun: [] }) });
    const token = app.createOwnerLink(v.id, {}).url.split('/owner/')[1];
    const get = (p) => fetch(base + p).then((r) => r.text());
    let ipN = 0;
    const post = (changes) => fetch(`${base}/owner/${token}/changes?from=setup`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, 'X-Real-IP': `10.8.0.${++ipN}` },
      body: JSON.stringify({ changes, note: '', contact_name: '', contact_email: '', company_website: '', started_at: Date.now() - 5000, from_setup: true }) }).then(async (r) => ({ status: r.status, body: await r.json() }));
    // The owner page and the setup: shop words and steps.
    const edit = await get(`/owner/${token}`);
    assert.match(edit, /id="opPoints"/); assert.match(edit, /About 5 to 10 minutes/); assert.match(edit, /Dog friendly, accessible, parking/);
    assert.doesNotMatch(edit, /Dog friendly, patio, price range/); assert.doesNotMatch(edit, /A photo of your menu/);
    const setup = await get(`/owner/${token}/setup`);
    assert.match(setup, /"shop":true/); assert.match(setup, /"part1":\["basics","hours","closures","shop","photos"\]/); assert.match(setup, /"part2":\["story","instagram","facebook"\]/);
    assert.doesNotMatch(setup, /family bistro/);
    const before = (await (await fetch(`${base}/owner/${token}/points`)).json()).balance;
    // Taps go live at once from the link; the card's kind line follows.
    const a = await post({ shop_facts: { kinds: ['ski', 'outdoor', 'bike'], rentals: true, repairs: false } });
    assert.equal(a.status, 201, JSON.stringify(a.body)); assert.ok(!(a.body.review || []).includes('shop_facts'), 'live, not waiting for review');
    assert.deepEqual(app.shopFactsAnswers(v.id), { kinds: ['outdoor', 'bike', 'ski'], rentals: true, repairs: false });
    assert.equal(db.prepare('SELECT cuisine FROM venues WHERE id = ?').get(v.id).cuisine, 'Outdoor gear · Bikes · Skis and snowboards · Rentals');
    const pub = await get('/vernon/shops/shop-test-outfitters');
    assert.match(pub, /Category/); assert.match(pub, /Outdoor gear · Bikes · Skis and snowboards · Rentals/); assert.doesNotMatch(pub, />Cuisine</);
    assert.equal(app.shopKindLine({ kinds: ['gift', 'book'], repairs: true }, true), 'Cadeaux et artisans locaux · Livres · Réparations');
    assert.match(app.shopKindLine({ kinds: ['book'], rentals: true }, true), /^Livres · Location$/);
    assert.equal(app.shopKindLine({ kinds: ['other'], rentals: true }), '', 'only "Something else": the line it had stays');
    // Refused: four kinds, an unknown kind, a non-boolean, and shop answers on a restaurant.
    assert.equal((await post({ shop_facts: { kinds: ['outdoor', 'bike', 'ski', 'gift'] } })).status, 400);
    assert.equal((await post({ shop_facts: { kinds: ['castle'] } })).status, 400);
    assert.equal((await post({ shop_facts: { rentals: 'yes' } })).status, 400);
    // Checklist and points.
    const edit2 = await get(`/owner/${token}`);
    assert.match(edit2, /What you sell, rentals and repairs/);
    assert.ok((await (await fetch(`${base}/owner/${token}/points`)).json()).balance > before, 'points for the answers');
    // Undo from the review page: the answers go, the old kind line comes back.
    const reqId = db.prepare('SELECT id FROM owner_change_requests WHERE venue_id = ? AND instant = 1 ORDER BY id DESC').get(v.id).id;
    const un = app.undoOwnerInstantChange(reqId, 'tester');
    assert.ok(un.ok, JSON.stringify(un));
    assert.deepEqual(app.shopFactsAnswers(v.id), {});
    assert.equal(db.prepare('SELECT cuisine FROM venues WHERE id = ?').get(v.id).cuisine, 'Outdoor store');
    const rv = app.createVenue({ name: 'Not A Shop', slug: 'not-a-shop', region: 'vernon', type: 'restaurant', address: '2 Main St', description: 'Food.' });
    const rt = app.createOwnerLink(rv.id, {}).url.split('/owner/')[1];
    const rr = await fetch(`${base}/owner/${rt}/changes`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, 'X-Real-IP': '10.8.1.1' }, body: JSON.stringify({ changes: { shop_facts: { rentals: true } }, note: '', contact_name: '', contact_email: '', company_website: '', started_at: Date.now() - 5000 }) });
    assert.equal(rr.status, 400);
    // Help on a shop's pages.
    const helpBot = (html) => {
      const m = /<script type="application\/json" id="ohbCfg">([\s\S]*?)<\/script>\s*<script>([\s\S]*?)<\/script>/.exec(html);
      const stub = () => ({ addEventListener() {}, appendChild() {}, querySelector() { return null; } });
      const ctx = { window: {}, document: { getElementById: (id) => (id === 'ohbCfg' ? { textContent: m[1] } : stub()), createElement: stub, querySelectorAll: () => [] }, setTimeout };
      vm.createContext(ctx); vm.runInContext(m[2], ctx);
      return { best: (q) => ctx.window.__ohbBest(q) };
    };
    const bots = { setup: helpBot(setup), edit: helpBot(edit2), fredit: helpBot(await get(`/fr/owner/${token}`)) };
    const Q = [['edit', 'how do I say we rent gear', ['shop-kind']], ['setup', 'we do bike repairs now', ['shop-kind']], ['edit', 'how do I change what we sell', ['shop-kind']],
      ['edit', 'how do points work', ['points']], ['fredit', 'nous louons des raquettes', ['shop-kind']]];
    const wrong = [];
    for (const [pg, q, want] of Q) { const r = bots[pg].best(q); if (!r || !want.includes(r.id)) wrong.push(`[${pg}] "${q}" -> ${r && r.id}`); }
    assert.deepEqual(wrong, []);
  } finally { srv.close(); }
});

// Help's "How does Set up your page work?" says a stay's and a shop's own time (5 to 10 minutes), never the restaurant's.
test('Help: the setup answer for a stay and a shop says 5 to 10 minutes', async () => {
  const srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    for (const [type, slug, extra] of [['shop', 'time-test-shop', {}], ['stay', 'time-test-stay', { cuisine: 'motel', latitude: 50.2, longitude: -119.2 }]]) {
      const v = app.createVenue({ name: `Time Test ${type}`, slug, region: 'vernon', type, address: '9 Main St, Vernon', description: 'A test.', ...extra });
      const token = app.createOwnerLink(v.id, {}).url.split('/owner/')[1];
      for (const p of [`/owner/${token}`, `/owner/${token}/setup`]) {
        const html = await (await fetch(base + p)).text();
        const m = /<script type="application\/json" id="ohbCfg">([\s\S]*?)<\/script>/.exec(html);
        const topics = JSON.parse(m[1]).topics;
        const easy = topics.filter((t) => t.id === 'easy-setup');
        assert.equal(easy.length, 1, `${type} ${p}: one setup answer`);
        assert.match(easy[0].a, /About 5 to 10 minutes/, `${type} ${p}`);
        assert.doesNotMatch(JSON.stringify(topics), /About 10 minutes\./, `${type} ${p}: the restaurant time line is nowhere in Help`);
      }
    }
  } finally { srv.close(); }
});
