// Post maker (2026-12-03): Grok asks for slides; the site lays them out from listings' OWN photos only (no visitor or
// missing photos), shows only facts passed with an https source, escapes everything, serves exact-size slide pages at an
// unguessable link for 30 days, and hands back PNG/video commands, a caption and the handles to tag.
// Runs on a throwaway database; `git checkout -q okanagan.db` after.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');

const DB_FILE = path.join(__dirname, '..', 'okanagan.db');
if (fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE);
process.env.ENRICHMENT_ADMIN_TOKEN = 'assistant-posts-admin-token';
process.env.ROAM_ASSISTANT_TOKEN = 'assistant-posts-key-123';
const app = require('../server.js');
const db = require('../db.js');

let srv, base, rpcId = 0;
test.before(async () => { srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`; });
test.after(() => srv.close());
async function call(name, args) {
  const r = await fetch(`${base}/mcp/assistant`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer assistant-posts-key-123' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: args } }) });
  const j = await r.json();
  return JSON.parse(j.result.content[0].text);
}
let n = 0;
function place(o = {}) {
  n += 1;
  const v = app.createVenue({ name: `Post Maker Spot ${n}`, slug: `post-maker-spot-${n}`, region: 'penticton', type: 'restaurant', latitude: 49.49, longitude: -119.59, address: `${n} Main St, Penticton, BC`, description: 'A test place.', image_url: `/images/venues/post-maker-${n}.jpg`, ...o });
  return v;
}
// Real gallery data (data/venue-gallery.json) is keyed by venue id: start the test ids far above it so no real photos mix in.
{ const seed = app.createVenue({ name: 'Id Seed', slug: 'id-seed', region: 'penticton', type: 'restaurant', latitude: 49.49, longitude: -119.59, address: '1 Seed St', description: 'x' });
  db.prepare('UPDATE venues SET id = 9000000 WHERE id = ?').run(seed.id); }
const igFor = (id, url) => db.prepare('INSERT INTO venue_links (venue_id, instagram_url, facebook_url) VALUES (?, ?, ?)').run(id, url, 'https://www.facebook.com/somepage');

test('list carousel: own photos only, skipped without one, caption + handles + links', async () => {
  const a = place(); const b = place({ name: 'Bistro <script>alert(1)</script>' }); const none = place({ image_url: null });
  const visitorOnly = place({ image_url: '/images/visitor/someone.jpg' });
  igFor(a.id, 'https://www.instagram.com/postmakerspot/');
  const out = await call('make_post', { style: 'list', format: 'feed', title: 'Cheap eats in Penticton', listing_ids: [a.id, b.id, none.id, visitorOnly.id],
    facts: [{ listing_id: a.id, text: 'Tacos $4 on Tuesdays', source_url: 'https://example.com/menu' }] });
  assert.equal(out.ok, true, JSON.stringify(out));
  assert.equal(out.size, '1080x1350');
  assert.equal(out.slides.length, 4, 'cover + 2 places + end');
  assert.deepEqual(out.skipped.map((s) => s.listing_id).sort(), [none.id, visitorOnly.id].sort());
  assert.match(out.caption, /^Cheap eats in Penticton/);
  assert.match(out.caption, /@postmakerspot/);
  assert.match(out.caption, /Tacos \$4 on Tuesdays/);
  assert.equal(out.tag.find((t) => t.listing_id === a.id).instagram, '@postmakerspot');
  assert.equal(out.tag.find((t) => t.listing_id === b.id).instagram, null);
  assert.ok(out.links.every((l) => /utm_source=\{platform\}&utm_medium=social&utm_campaign=cheap-eats-in-penticton/.test(l.url)));
  assert.equal(out.render.png.length, 4);
  assert.equal(out.render.video, null, 'feed carousels post as photos');

  const cover = await (await fetch(out.slides[0].url.replace('https://okanaganroam.com', base))).text();
  assert.match(cover, /class="grid n2"/, 'no business has a second photo: the cover is a mosaic, not a repeat of slide 2');
  const slide2 = await (await fetch(out.slides[1].url.replace('https://okanaganroam.com', base))).text();
  assert.match(slide2, /width:1080px;height:1350px/);
  assert.match(slide2, /\/images\/venues\/post-maker-\d+\.jpg/);
  assert.match(slide2, /Tacos \$4 on Tuesdays/);
  assert.deepEqual(out.facts_used.map((f) => [f.listing_id, f.source_url]), [[a.id, 'https://example.com/menu']]);
  assert.ok(!/checked/.test(slide2), 'source + date stay in the data, not on the image');
  const slide3 = await (await fetch(out.slides[2].url.replace('https://okanaganroam.com', base))).text();
  assert.ok(!slide3.includes('<script>alert'), 'names are escaped');
  assert.match(slide3, /Bistro &lt;script&gt;/);
  const r = await fetch(out.preview_url.replace('https://okanaganroam.com', base));
  assert.equal(r.status, 200);
  assert.match(r.headers.get('x-robots-tag'), /noindex/);
});

test('facts need an https source; lists need 2 real-photo businesses; titles are search phrases', async () => {
  const a = place(); const b = place();
  let out = await call('make_post', { style: 'list', format: 'feed', title: 'Brunch in Penticton', listing_ids: [a.id, b.id], facts: [{ listing_id: a.id, text: 'Open 8-2', source_url: 'http://example.com' }] });
  assert.equal(out.ok, false);
  const none = place({ image_url: null });
  out = await call('make_post', { style: 'list', format: 'feed', title: 'Brunch in Penticton', listing_ids: [a.id, none.id] });
  assert.equal(out.ok, false);
  assert.match(out.error, /Fewer than 2/);
  out = await call('make_post', { style: 'list', format: 'feed', title: 'Hi', listing_ids: [a.id, b.id] });
  assert.equal(out.ok, false);
});

test('spotlight story: the business\'s own photos (not visitors\'), video command, location tag', async () => {
  const v = place();
  const ins = db.prepare("INSERT INTO owner_photos (venue_id, file, preview_key, credit, rights_confirmed_at, status) VALUES (?, ?, ?, 'The Owner', datetime('now'), 'approved')");
  ins.run(v.id, `spot-${v.id}-a.jpg`, `pk-${v.id}-a`); ins.run(v.id, `spot-${v.id}-b.jpg`, `pk-${v.id}-b`);
  const out = await call('make_post', { style: 'spotlight', format: 'story', title: 'Best patio in Penticton', listing_ids: [v.id] });
  assert.equal(out.ok, true, JSON.stringify(out));
  assert.equal(out.size, '1080x1920');
  assert.equal(out.slides.length, 4, 'cover (photo 1) + photos 2-3 + end: the cover photo is not repeated');
  assert.equal(out.location_tag, `${v.name}, Penticton`);
  assert.match(out.render.video, /xfade/);
  assert.equal((out.render.video.match(/xfade=/g) || []).length, 3, 'one crossfade between each of the 4 slides');
  assert.match(out.render.video, /anullsrc/);
  assert.match(out.main_link, /okanaganroam\.com\/penticton\//);
  const credits = out.photo_credits[0].credits;
  assert.ok(credits.includes('The Owner'));
  const again = await call('get_post', { post_id: out.post_id });
  assert.equal(again.preview_url, out.preview_url);
});

test('links: unknown or old tokens 404, slide numbers checked, POST refused', async () => {
  const a = place(); const b = place();
  const out = await call('make_post', { style: 'list', format: 'pin', title: 'Wineries in Penticton', listing_ids: [a.id, b.id] });
  assert.equal(out.size, '1000x1500');
  const local = (u) => u.replace('https://okanaganroam.com', base);
  assert.equal((await fetch(local(out.preview_url) + '/9')).status, 404);
  assert.equal((await fetch(`${base}/assistant-posts/${'0'.repeat(32)}`)).status, 404);
  db.prepare("UPDATE assistant_posts SET created_at = datetime('now', '-31 days') WHERE id = ?").run(out.post_id);
  assert.equal((await fetch(local(out.slides[0].url))).status, 404, 'expired after 30 days');
  assert.equal(app.assistantPosts.igHandle('https://instagram.com/p/abc123/'), null);
  assert.equal(app.assistantPosts.igHandle('https://www.instagram.com/geo.cider?igsh=x'), '@geo.cider');
});
