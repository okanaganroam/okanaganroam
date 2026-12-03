// Roam assistant connection (2026-12-03): the MCP endpoint Grok Bot uses with its own key. Checks the key and protocol,
// the read tools, that it never hands out anyone's email, that closure notices are refused for owner-managed listings and
// overlapping notices, that suggestions land on /admin/review and clear with Done, and the daily caps.
// Runs on a throwaway database; `git checkout -q okanagan.db` after.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');

const DB_FILE = path.join(__dirname, '..', 'okanagan.db');
if (fs.existsSync(DB_FILE)) fs.unlinkSync(DB_FILE);
process.env.ENRICHMENT_ADMIN_TOKEN = 'roam-assistant-admin-token';
delete process.env.ROAM_ASSISTANT_TOKEN;
delete process.env.BREVO_API_KEY;
const app = require('../server.js');
const db = require('../db.js');

const KEY = 'roam-assistant-test-key-123';
let srv, base, rpcId = 0;
test.before(async () => { srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`; });
test.after(() => srv.close());

const post = (body, key = KEY, method = 'POST') => fetch(`${base}/mcp/assistant`, {
  method, headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
  body: method === 'POST' ? JSON.stringify(body) : undefined,
});
async function call(name, args = {}) {
  const r = await post({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: args } });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.ok(j.result, JSON.stringify(j));
  return { out: JSON.parse(j.result.content[0].text), isError: j.result.isError };
}

const today = app.todayLocal();
const plus = (d) => app.addLocalDays(today, d);
let n = 0;
const venue = (o = {}) => { n += 1; return app.createVenue({ name: `Assistant Test Cafe ${n}`, slug: `assistant-test-cafe-${n}`, region: 'kelowna', type: 'cafe', latitude: 49.88, longitude: -119.49, address: `${n} Bernard Ave, Kelowna, BC`, phone: '250-555-0100', website: 'https://example.com', description: 'A test cafe.', ...o }); };

test('off without its own key; wrong key refused; POST only', async () => {
  let r = await post({ jsonrpc: '2.0', id: 1, method: 'ping' });
  assert.equal(r.status, 503);
  process.env.ROAM_ASSISTANT_TOKEN = KEY;
  r = await post({ jsonrpc: '2.0', id: 1, method: 'ping' }, 'nope');
  assert.equal(r.status, 401);
  r = await post({ jsonrpc: '2.0', id: 1, method: 'ping' }, process.env.ENRICHMENT_ADMIN_TOKEN);
  assert.equal(r.status, 401, 'the admin key is not the assistant key');
  r = await post(null, KEY, 'GET');
  assert.equal(r.status, 405);
});

test('MCP handshake, tool list, notifications', async () => {
  process.env.ROAM_ASSISTANT_TOKEN = KEY;
  let r = await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } });
  let j = await r.json();
  assert.equal(j.result.protocolVersion, '2025-06-18');
  assert.ok(j.result.capabilities.tools);
  r = await post({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.equal(r.status, 202);
  r = await post({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  j = await r.json();
  const names = j.result.tools.map((t) => t.name).sort();
  assert.deepEqual(names, ['add_closure_notice', 'approve_review_item', 'get_listing', 'get_post', 'list_events', 'list_suggestions', 'make_post', 'review_queue', 'search_listings', 'site_info', 'suggest_fix']);
  assert.ok(!names.some((x) => /delete|reject|remove|hours|price/.test(x)), 'no destructive or hours/price tools');
  r = await post({ jsonrpc: '2.0', id: 3, method: 'nope/what' });
  j = await r.json();
  assert.equal(j.error.code, -32601);
  r = await post([{ jsonrpc: '2.0', id: 4, method: 'ping' }]);
  assert.equal(r.status, 400);
});

test('search and read a listing', async () => {
  process.env.ROAM_ASSISTANT_TOKEN = KEY;
  const v = venue();
  const { out: found } = await call('search_listings', { query: 'Assistant Test Cafe' });
  assert.ok(found.listings.some((x) => x.id === v.id && /okanaganroam\.com\/kelowna\//.test(x.url)));
  const { out: one } = await call('get_listing', { id: v.id });
  assert.equal(one.name, v.name);
  assert.equal(one.owner_verified, false);
  assert.deepEqual(one.closures, []);
  const { out: info } = await call('site_info');
  assert.equal(info.site, 'Okanagan Roam');
  assert.equal(info.today, today);
});

test('closure notice: added once, overlap refused, owner-managed listing refused', async () => {
  process.env.ROAM_ASSISTANT_TOKEN = KEY;
  const v = venue();
  const args = { venue_id: v.id, from: plus(3), to: plus(5), note: 'Closed for renovations', source_url: 'https://www.instagram.com/p/abc/' };
  let { out, isError } = await call('add_closure_notice', args);
  assert.equal(out.ok, true, JSON.stringify(out));
  assert.equal(isError, false);
  assert.equal(out.closures.length, 1);
  ({ out } = await call('add_closure_notice', { ...args, from: plus(4), to: plus(6) }));
  assert.equal(out.ok, false);
  assert.match(out.error, /Overlaps/);
  ({ out } = await call('add_closure_notice', { ...args, from: plus(10), to: plus(200) }));
  assert.equal(out.ok, false, 'over 92 days goes to suggest_fix');
  ({ out } = await call('add_closure_notice', { ...args, from: plus(10), to: plus(11), source_url: 'http://example.com' }));
  assert.equal(out.ok, false);
  ({ out } = await call('add_closure_notice', { ...args, from: plus(10), to: plus(11), note: 'Closed (renos)' }));
  assert.equal(out.ok, false);

  const owned = venue();
  db.exec('PRAGMA foreign_keys = OFF');
  db.prepare('INSERT INTO owner_account_venues (account_id, venue_id) VALUES (999, ?)').run(owned.id);
  ({ out } = await call('add_closure_notice', { ...args, venue_id: owned.id }));
  assert.equal(out.ok, false);
  assert.match(out.error, /manages its own listing/);
  const { out: one } = await call('get_listing', { id: owned.id });
  assert.equal(one.owner_verified, true);
  const logged = db.prepare("SELECT COUNT(*) AS n FROM assistant_actions WHERE tool = 'add_closure_notice'").get().n;
  assert.ok(logged >= 5, 'every write attempt is logged');
});

test('review queue never shows contact emails; a likely duplicate is left for Dayton', async () => {
  process.env.ROAM_ASSISTANT_TOKEN = KEY;
  db.prepare(`INSERT INTO event_submissions (name, region, categories, description, venue_name, start_date, end_date, start_time, event_url, organizer_name, contact_name, contact_email, consent, consent_version)
    VALUES ('Winter Lights Walk', 'kelowna', '["events-festivals"]', 'A lantern walk through the park with music and cocoa.', 'City Park', ?, ?, '18:00', 'https://example.org/lights', 'Kelowna Lights Society', 'Pat Organizer', 'pat.secret@example.org', 1, 'v1')`).run(plus(9), plus(9));
  const { out } = await call('review_queue');
  const text = JSON.stringify(out);
  assert.ok(out.you_may_approve.events.some((e) => e.name === 'Winter Lights Walk'));
  assert.ok(!text.includes('pat.secret@example.org') && !text.includes('Pat Organizer'), 'no contact details');
  assert.ok('new_venues' in out.only_dayton && 'claims' in out.only_dayton);

  let r = await call('approve_review_item', { kind: 'event', id: 999999, checked: 'Organizer page lists it.' });
  assert.equal(r.out.ok, false);
  r = await call('approve_review_item', { kind: 'event', id: 1, checked: 'ok' });
  assert.equal(r.out.ok, false, 'must say what it checked');
  r = await call('approve_review_item', { kind: 'venue', id: 1, checked: 'Looks like a real place.' });
  assert.equal(r.out.ok, false, 'new venues are Dayton\'s');

  const sub = out.you_may_approve.events.find((e) => e.name === 'Winter Lights Walk');
  r = await call('approve_review_item', { kind: 'event', id: sub.id, checked: 'Organizer page https://example.org/lights lists the date and park.' });
  assert.equal(r.out.ok, true, JSON.stringify(r.out));
  assert.equal(db.prepare('SELECT status FROM event_submissions WHERE id = ?').get(sub.id).status, 'approved');
  const { out: ev } = await call('list_events', { query: 'Winter Lights' });
  assert.equal(ev.events.length, 1, 'now on What\'s On');
  r = await call('approve_review_item', { kind: 'event', id: sub.id, checked: 'Organizer page lists it again.' });
  assert.equal(r.out.ok, false, 'already approved');
});

test('suggestions: saved once, shown on the review page, cleared with Done', async () => {
  process.env.ROAM_ASSISTANT_TOKEN = KEY;
  const v = venue();
  const s = { target_kind: 'venue', target_id: v.id, field: 'hours', current_value: 'Mon-Sun 8-4', suggested_value: 'Mon-Fri 7-3, closed weekends', source_url: 'https://example.com/hours' };
  const { out: a } = await call('suggest_fix', s);
  assert.equal(a.ok, true);
  const { out: b } = await call('suggest_fix', s);
  assert.equal(b.already_open, true);
  assert.equal(b.id, a.id);
  const { out: bad } = await call('suggest_fix', { ...s, source_url: 'javascript:alert(1)' });
  assert.equal(bad.ok, false);
  const html = app.renderAdminReviewPage();
  assert.match(html, /Assistant suggestions/);
  assert.match(html, new RegExp(`data-kind="suggestion" data-id="${a.id}"`));
  assert.match(html, /Mon-Fri 7-3, closed weekends/);
  assert.equal(app.roamAssistant.decideSuggestion(a.id, 'done').status, 200);
  assert.equal(app.roamAssistant.decideSuggestion(a.id, 'done').status, 409);
  const { out: list } = await call('list_suggestions', { status: 'done' });
  assert.ok(list.suggestions.some((x) => x.id === a.id));
  assert.doesNotMatch(app.renderAdminReviewPage(), new RegExp(`data-kind="suggestion" data-id="${a.id}"`));
});

test('daily caps stop writes', async () => {
  process.env.ROAM_ASSISTANT_TOKEN = KEY;
  const ins = db.prepare("INSERT INTO assistant_actions (tool, args, ok, summary) VALUES ('approve_review_item', '{}', 1, 'fixture')");
  for (let i = 0; i < app.roamAssistant.DAILY_CAPS.approve_review_item; i++) ins.run();
  const { out, isError } = await call('approve_review_item', { kind: 'change', id: 1, checked: 'Owner changed their phone number.' });
  assert.equal(isError, true);
  assert.match(out.error, /Daily limit/);
});
