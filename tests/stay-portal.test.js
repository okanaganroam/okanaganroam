// The stay portal (2026-11-29): a place to stay's own setup, checklist and points. The owner's answers are taps and
// numbers kept in stay_info (owner_keys); research never replaces them; an Undo puts research's facts back.
// Put okanagan.db back afterwards (git checkout okanagan.db).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const P = require('../places-to-stay.js');

test('rules: the owner’s answers over research, a part taken back, and research kept out of the owner’s facts', () => {
  const research = { max_guests: 4, pets: 'no', check_in: '15:00', kid_friendly: true, confidence: 'high' };
  const r = P.withStayOwnerAnswers(research, { kind: 'motel', max_guests: 6, pets: 'yes', family: 'adults', open_months: [5, 6, 7, 8, 9] }, '2026-11-29', 'hotel');
  assert.equal(r.kind, 'motel');
  assert.equal(r.info.max_guests, 6); assert.equal(r.info.pets, 'yes'); assert.equal(r.info.adults_only, true); assert.equal(r.info.kid_friendly, false);
  assert.deepEqual(r.info.owner_keys, ['kind', 'max_guests', 'pets', 'family', 'open_months']);
  assert.ok(P.validateStayInfo(P.normalizeStayInfo(r.info)).ok);
  assert.deepEqual(P.stayOwnerAnswers(r.info, 'motel'), { kind: 'motel', max_guests: 6, pets: 'yes', family: 'adults', open_months: [5, 6, 7, 8, 9] });
  // Only "sleeps 6" stays the owner's: the rest goes back to what research had.
  const back = P.withStayOwnerAnswers(r.info, { max_guests: 6 }, '2026-11-30', 'motel');
  assert.equal(back.kind, 'hotel'); assert.equal(back.info.pets, 'no'); assert.equal(back.info.kid_friendly, true); assert.equal(back.info.open_months, null);
  // Nothing the owner's any more: exactly research's facts.
  const none = P.withStayOwnerAnswers(back.info, {}, '2026-11-30', 'hotel');
  assert.equal(none.info.max_guests, 4); assert.ok(!('owner_keys' in none.info) && !('research_was' in none.info));
  // New research can't replace an owner's answer, and is remembered for an Undo.
  const kept = P.researchKeepingOwner({ max_guests: 8, pets: 'some', pool: true }, r.info);
  assert.equal(kept.max_guests, 6); assert.equal(kept.pets, 'yes'); assert.equal(kept.pool, true); assert.equal(kept.research_was.max_guests, 8);
  assert.deepEqual(P.cleanStayFact('open_months', [3, 1, 1]), { value: [1, 3] });
  assert.ok(P.cleanStayFact('check_in', '25:00').error && P.cleanStayFact('kind', 'castle').error && P.cleanStayFact('max_guests', 0).error);
  assert.match(P.stayAnswersText({ kind: 'motel', max_guests: 6, price_level: 3 }), /Kind: Motel · Sleeps up to 6 · Typical price \$\$\$/);
});

const DB_FILE = path.join(__dirname, '..', 'okanagan.db');
test('owner flow: setup page, answers live at once, the public page, checklist and points, research and Undo', async () => {
  for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
  process.env.ENRICHMENT_ADMIN_TOKEN = 'stay-portal-test-token';
  delete process.env.BREVO_API_KEY;
  const app = require('../server.js'); const db = require('../db.js');
  app.setVenueSubmissionTransport(async () => {});
  if (app.setOwnerEmailTransport) app.setOwnerEmailTransport(async () => {});
  const srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const v = app.createVenue({ name: 'Stay Test Motel', slug: 'stay-test-motel', region: 'penticton', type: 'stay', cuisine: 'hotel', latitude: 49.49, longitude: -119.59, address: '1 Lake Dr, Penticton', phone: '250-555-0100', website: 'https://staytest.example.com/', description: 'A motel by the lake.' });
    db.prepare('INSERT INTO stay_info (venue_id, info_json, updated_at, batch_id) VALUES (?, ?, ?, ?)').run(v.id, JSON.stringify({ max_guests: 4, pets: 'no', pool: true, price_level: 2, check_in: '15:00', check_out: '11:00', confidence: 'medium' }), new Date().toISOString(), 'research-1');
    const token = app.createOwnerLink(v.id, {}).url.split('/owner/')[1];
    let ipN = 0;
    const post = (changes, setup = true) => fetch(`${base}/owner/${token}/changes${setup ? '?from=setup' : ''}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, 'X-Real-IP': `10.9.0.${++ipN}` },
      body: JSON.stringify({ changes, note: '', contact_name: '', contact_email: '', company_website: '', started_at: Date.now() - 5000, ...(setup ? { from_setup: true } : {}) }) }).then(async (r) => ({ status: r.status, body: await r.json() }));
    // The owner page and the setup: stay words, stay steps, research's facts to start from.
    const edit = await (await fetch(`${base}/owner/${token}`)).text();
    assert.match(edit, /id="opStayTile"/); assert.match(edit, /id="opPoints"/); assert.match(edit, /About 5 to 10 minutes/);
    assert.doesNotMatch(edit, /Change my hours/); assert.doesNotMatch(edit, /Dog friendly, patio, price range/);
    const setup = await (await fetch(`${base}/owner/${token}/setup`)).text();
    assert.match(setup, /"stay":true/); assert.match(setup, /"part1":\["basics","stay","staytimes","stayguests","stayrate","photos"\]/);
    assert.match(setup, /"stayKnown":\{[^}]*"max_guests":4/); assert.match(setup, /"stay_facts":\{\}/);
    const before = (await (await fetch(`${base}/owner/${token}/points`)).json()).balance;
    // Taps and numbers go live at once from the link.
    const a = await post({ stay_facts: { kind: 'motel', max_guests: 5 } });
    assert.equal(a.status, 201, JSON.stringify(a.body)); assert.ok(!(a.body.review || []).includes('stay_facts'), 'live, not waiting for review');
    const b = await post({ stay_facts: { pets: 'some', kitchen: 'some', pool: true, hot_tub: false, parking: 'free', accessible: true, family: 'families', check_in: '16:00', check_out: '10:30', min_nights: 2, price_level: 2, open_months: [5, 6, 7, 8, 9, 10] } });
    assert.equal(b.status, 201, JSON.stringify(b.body));
    assert.deepEqual(app.stayOwnerFacts(v.id).open_months, [5, 6, 7, 8, 9, 10]);
    assert.equal(db.prepare('SELECT cuisine FROM venues WHERE id = ?').get(v.id).cuisine, 'motel');
    const pub = await (await fetch(`${base}/penticton/stays/stay-test-motel`)).text();
    for (const words of ['Sleeps up to 5', 'Check-in from 4 pm', 'Minimum 2 nights', 'Pets welcome in some units', 'Accessible rooms', 'Open May–October']) assert.ok(pub.includes(words), `public page: ${words}`);
    // Refused: a wrong value, and the stay answers on a place that isn't a stay.
    assert.equal((await post({ stay_facts: { max_guests: 0 } })).status, 400);
    assert.equal((await post({ stay_facts: { kind: 'castle' } })).status, 400);
    // The checklist counts the owner's answers, and the points follow.
    const edit2 = await (await fetch(`${base}/owner/${token}`)).text();
    assert.match(edit2, /Your stay details/);
    assert.ok((await (await fetch(`${base}/owner/${token}/points`)).json()).balance > before, 'points for the answers');
    assert.match(edit2, /id="opPtsCheck"|Everything’s still right/, 'a stay has no hours button: the check-in tap (once the setup is done)');
    // Research after the owner: her facts stay, the rest updates.
    const up = app.guardedStayInfoUpsert(v.id, { max_guests: 9, pets: 'no', hot_tub: true, bedrooms_max: 2, confidence: 'high' }, { reason: 'test', batch_id: 'research-2' });
    assert.ok(up.found && up.changed);
    const live = app.getStayInfo(v.id).info;
    assert.equal(live.max_guests, 5); assert.equal(live.pets, 'some'); assert.equal(live.hot_tub, false); assert.equal(live.bedrooms_max, 2);
    // Undo of her last save from the review page: those answers go back (research's newest for them).
    const reqId = db.prepare("SELECT id FROM owner_change_requests WHERE venue_id = ? AND instant = 1 ORDER BY id DESC").get(v.id).id;
    const un = app.undoOwnerInstantChange(reqId, 'tester');
    assert.ok(un.ok, JSON.stringify(un));
    const after = app.getStayInfo(v.id).info;
    assert.equal(after.max_guests, 5, 'the first save stays hers'); assert.equal(after.pets, 'no', 'research’s newest answer is back');
    assert.deepEqual(Object.keys(app.stayOwnerFacts(v.id)), ['kind', 'max_guests']);
    // A restaurant can't send stay answers.
    const rv = app.createVenue({ name: 'Not A Stay', slug: 'not-a-stay', region: 'penticton', type: 'restaurant', address: '2 Lake Dr', description: 'Food.' });
    const rt = app.createOwnerLink(rv.id, {}).url.split('/owner/')[1];
    const rr = await fetch(`${base}/owner/${rt}/changes`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, 'X-Real-IP': '10.9.1.1' }, body: JSON.stringify({ changes: { stay_facts: { pets: 'yes' } }, note: '', contact_name: '', contact_email: '', company_website: '', started_at: Date.now() - 5000 }) });
    assert.equal(rr.status, 400);
  } finally { srv.close(); }
});

// Help on a stay's pages: an owner's plain questions land on the stay answers (setup and edit page, EN and FR).
test('Help: a stay owner’s questions land on the stay answers', async () => {
  const vm = require('node:vm');
  const app = require('../server.js');
  const srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  const helpBot = (html) => {
    const m = /<script type="application\/json" id="ohbCfg">([\s\S]*?)<\/script>\s*<script>([\s\S]*?)<\/script>/.exec(html);
    const stub = () => ({ addEventListener() {}, appendChild() {}, querySelector() { return null; } });
    const ctx = { window: {}, document: { getElementById: (id) => (id === 'ohbCfg' ? { textContent: m[1] } : stub()), createElement: stub, querySelectorAll: () => [] }, setTimeout };
    vm.createContext(ctx); vm.runInContext(m[2], ctx);
    return { best: (q) => ctx.window.__ohbBest(q) };
  };
  try {
    const v = app.createVenue({ name: 'Help Test Inn', slug: 'help-test-inn', region: 'penticton', type: 'stay', cuisine: 'inn', latitude: 49.5, longitude: -119.6, address: '3 Lake Dr, Penticton', description: 'An inn.' });
    const token = app.createOwnerLink(v.id, {}).url.split('/owner/')[1];
    const get = (p) => fetch(base + p).then((r) => r.text());
    const bots = { setup: helpBot(await get(`/owner/${token}/setup`)), edit: helpBot(await get(`/owner/${token}`)), frsetup: helpBot(await get(`/fr/owner/${token}/setup`)), fredit: helpBot(await get(`/fr/owner/${token}`)) };
    const Q = [
      ['setup', 'how do I change my check-in time', ['stay-details']], ['edit', 'we changed our checkout to 10am', ['stay-details']], ['edit', 'we allow pets now', ['stay-details']],
      ['setup', 'we put in a hot tub', ['stay-details']], ['edit', 'what price shows on my page', ['stay-price']], ['setup', 'my rates changed', ['stay-price']],
      ['edit', 'how do guests book with me', ['stay-booking']], ['setup', 'do you take a commission on bookings', ['stay-booking', 'cost']], ['edit', 'we close for the winter', ['stay-season']],
      ['edit', 'how do points work', ['points']],
      ['frsetup', 'comment changer mon heure d’arrivée', ['stay-details']], ['fredit', 'nous acceptons les chiens maintenant', ['stay-details']], ['fredit', 'quel prix paraît sur ma page', ['stay-price']],
      ['frsetup', 'comment les clients réservent-ils', ['stay-booking']], ['fredit', 'nous fermons l’hiver', ['stay-season']],
    ];
    const wrong = [];
    for (const [pg, q, want] of Q) { const r = bots[pg].best(q); if (!r || !want.includes(r.id)) wrong.push(`[${pg}] "${q}" -> ${r && r.id}`); }
    assert.deepEqual(wrong, []);
  } finally { srv.close(); }
});

// Codex stay round 1 (2026-11-29).
test('stay round 1: See your page, the story in the setup list, the French check-in label, Help for a fee and for closed months, seasonal minimum in words', async () => {
  const vm = require('node:vm');
  const app = require('../server.js'); const db = require('../db.js');
  const T = require('../trip-stays.js');
  const srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const v = app.createVenue({ name: 'Round One Motel', slug: 'round-one-motel', region: 'penticton', type: 'stay', cuisine: 'motel', latitude: 49.5, longitude: -119.6, address: '4 Lake Dr, Penticton', description: 'A motel.' });
    const token = app.createOwnerLink(v.id, {}).url.split('/owner/')[1];
    const get = (p) => fetch(base + p).then((r) => r.text());
    // 1. "See your page" goes to the stay's own page.
    assert.equal(app.venueListingUrl({ type: 'stay', region: 'penticton', slug: 'round-one-motel' }), 'https://okanaganroam.com/penticton/stays/round-one-motel');
    assert.match(await get(`/owner/${token}`), /href="[^"]*\/penticton\/stays\/round-one-motel"[^>]*>See your page/);
    // 4. A description approved from the edit page answers "Your story" in the setup list; the story example is a stay's.
    assert.ok(!app.setupProgress(v.id).done.story);
    db.prepare("INSERT INTO owner_change_requests (venue_id, status, changes, previous, submitted_at) VALUES (?, 'pending', ?, '{}', datetime('now'))").run(v.id, JSON.stringify({ description: 'A family-run motel across from the beach, with a pool.' }));
    assert.equal(app.setupProgress(v.id).done.story, 'day');
    db.prepare("UPDATE owner_change_requests SET status = 'approved', reviewed_at = datetime('now') WHERE venue_id = ?").run(v.id);
    assert.equal(app.setupProgress(v.id).done.story, 'live');
    const setup = await get(`/owner/${token}/setup`);
    assert.doesNotMatch(setup, /family bistro/); assert.match(setup, /A family-run motel across from the beach\. Ground-floor rooms welcome dogs/);
    // 5. The French check-in label.
    db.prepare("INSERT INTO owner_change_requests (venue_id, status, changes, previous, submitted_at, reviewed_at, reviewed_by) VALUES (?, 'approved', ?, '{}', datetime('now'), datetime('now'), 'owner')").run(v.id, JSON.stringify({ page_checked: app.todayLocal() }));
    const frEdit = await get(`/fr/owner/${token}`);
    assert.doesNotMatch(frEdit, /Page_checked|page_checked</); assert.match(frEdit, /Page confirmée comme toujours exacte/);
    // 3. Help.
    const helpBot = (html) => {
      const m = /<script type="application\/json" id="ohbCfg">([\s\S]*?)<\/script>\s*<script>([\s\S]*?)<\/script>/.exec(html);
      const stub = () => ({ addEventListener() {}, appendChild() {}, querySelector() { return null; } });
      const ctx = { window: {}, document: { getElementById: (id) => (id === 'ohbCfg' ? { textContent: m[1] } : stub()), createElement: stub, querySelectorAll: () => [] }, setTimeout };
      vm.createContext(ctx); vm.runInContext(m[2], ctx);
      return { best: (q) => ctx.window.__ohbBest(q) };
    };
    const bots = { setup: helpBot(setup), edit: helpBot(await get(`/owner/${token}`)), fredit: helpBot(frEdit) };
    const Q = [['edit', 'where do i say dogs are 20 dollars a night', ['stay-fee']], ['setup', 'we charge a pet fee', ['stay-fee']], ['edit', 'how do i close for january and february', ['stay-season']],
      ['setup', 'how do I change my check-in time', ['stay-details']], ['edit', 'what price shows on my page', ['stay-price']], ['edit', 'how do guests book with me', ['stay-booking']], ['edit', 'we close for the winter', ['stay-season']],
      ['fredit', 'où indiquer les frais pour chien', ['stay-fee']], ['fredit', 'nous voulons fermer en janvier', ['stay-season']]];
    const wrong = [];
    for (const [pg, q, want] of Q) { const r = bots[pg].best(q); if (!r || !want.includes(r.id)) wrong.push(`[${pg}] "${q}" -> ${r && r.id}`); }
    assert.deepEqual(wrong, []);
    // 2. A minimum stay said in words for some months: never offered as fitting a shorter trip in those months.
    const words = 'A family-run motel. Two-night minimum in July and August; one night the rest of the year.';
    assert.equal(T.stayFails({ min_nights: 1 }, { months: [7], nights: 1, guests: 2 }, words), 'min_nights');
    assert.equal(T.stayFails({ min_nights: 1 }, { months: [7], nights: 2, guests: 2 }, words), null);
    assert.equal(T.stayFails({ min_nights: 1 }, { months: [11], nights: 1, guests: 2 }, words), null);
    assert.equal(T.stayFails({ min_nights_note: '2 nights on summer weekends' }, { months: [7], nights: 1, guests: 2 }, ''), 'min_nights');
    assert.equal(T.wordsMinNights('Séjour minimum de deux nuits en été.', [8]), 2);
    assert.equal(T.wordsMinNights('Open all year. Two queens in every room.', [7]), 0);
  } finally { srv.close(); }
});

// Final Codex round (2026-11-29).
test('final round: Build My Trip gets a stay’s own words (Christmas minimum), and a description typed after the old one is the rewrite alone', async () => {
  const app = require('../server.js'); const db = require('../db.js');
  const T = require('../trip-stays.js');
  // 2. The reader: holidays are dates, and the clauses after a minimum are minimums too.
  const L = 'An 18-room lodge. Three-night minimum over Christmas and New Year, two nights the rest of winter, and one night in summer. Underground parking is $25 per night.';
  const fails = (arrive, nights) => { const months = []; for (let n = 0; n < nights; n++) { const m = Number(new Date(Date.parse(`${arrive}T12:00:00Z`) + n * 864e5).toISOString().slice(5, 7)); if (!months.includes(m)) months.push(m); } return T.stayFails({ min_nights: 1 }, { months, nights, guests: 4, arrive }, L); };
  assert.equal(fails('2026-12-25', 1), 'min_nights', 'one night over Christmas');
  assert.equal(fails('2026-12-25', 2), 'min_nights'); assert.equal(fails('2026-12-24', 3), null);
  assert.equal(fails('2027-01-15', 1), 'min_nights', 'two nights the rest of winter'); assert.equal(fails('2027-01-15', 2), null);
  assert.equal(fails('2027-07-17', 1), null, 'one night in summer'); assert.equal(fails('2026-12-05', 2), null, 'early December is not Christmas');
  // The candidates Build My Trip picks from carry the stay's own words.
  const v = app.createVenue({ name: 'Final Round Lodge', slug: 'final-round-lodge', region: 'penticton', type: 'stay', cuisine: 'lodge', latitude: 49.5, longitude: -119.6, address: '5 Lake Dr, Penticton', description: L });
  const cand = app.tripStayCandidates().find((c) => c.id === v.id);
  assert.ok(cand && cand.description === L, 'the candidate carries the description');
  assert.equal(T.stayFails(cand.info, { months: [12], nights: 1, guests: 2, arrive: '2026-12-25' }, cand.description), 'min_nights');
  // 1. The rewrite alone.
  const old = 'An independent outdoor store in downtown Squamish. Climbing and hiking gear, and rentals of crash pads and snowshoes.';
  const neu = 'An independent outdoor store in downtown Squamish. Climbing and hiking gear, snowshoe rentals and ski tuning. We no longer rent crash pads.';
  assert.equal(app.ownerDescriptionRewrite(old + neu, old), neu);
  assert.equal(app.ownerDescriptionRewrite(`${old} ${neu}`, old), neu);
  assert.equal(app.ownerDescriptionRewrite(`${old} We also sharpen skates now, all winter long, at the back counter of the shop.`, old), `${old} We also sharpen skates now, all winter long, at the back counter of the shop.`, 'a sentence added on is kept whole');
  assert.equal(app.ownerDescriptionRewrite(neu, old), neu);
  // Through the owner's save: what waits for review is the rewrite alone.
  const srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const s = app.createVenue({ name: 'Final Round Shop', slug: 'final-round-shop', region: 'penticton', type: 'shop', cuisine: 'Outdoor store', latitude: 49.5, longitude: -119.6, address: '6 Lake Dr, Penticton', description: old });
    const token = app.createOwnerLink(s.id, {}).url.split('/owner/')[1];
    const r = await fetch(`${base}/owner/${token}/changes`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base, 'X-Real-IP': '10.7.0.1' }, body: JSON.stringify({ changes: { description: old + neu }, note: '', contact_name: '', contact_email: '', company_website: '', started_at: Date.now() - 5000 }) });
    assert.equal(r.status, 201);
    const sent = JSON.parse(db.prepare("SELECT changes FROM owner_change_requests WHERE venue_id = ? ORDER BY id DESC").get(s.id).changes);
    assert.equal(sent.description, neu);
  } finally { srv.close(); }
});
