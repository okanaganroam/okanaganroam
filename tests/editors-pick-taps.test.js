'use strict';
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const se = require('../site-events');
const { createPageStats } = require('../page-stats');

const NOW = new Date('2026-11-30T20:00:00Z');
const req = { headers: { 'user-agent': 'Mozilla/5.0 (iPhone) Safari', cookie: '' } };
const shipped = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'editors-picks.json'), 'utf8'));
const id = shipped.picks[0].id;

function memDb() {
  const d = new DatabaseSync(':memory:');
  d.exec(`CREATE TABLE venues (id INTEGER PRIMARY KEY, name TEXT, region TEXT, type TEXT, slug TEXT, redirect_to INTEGER);
  CREATE TABLE site_event_counts (day TEXT NOT NULL, name TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, name));
  CREATE TABLE page_counts (day TEXT, page TEXT, name TEXT, n INTEGER, PRIMARY KEY (day, page, name));
  CREATE TABLE referral_counts (day TEXT, kind TEXT, source TEXT, page TEXT, n INTEGER);`);
  d.prepare('INSERT INTO venues (id, name, region, type, slug) VALUES (?, ?, ?, ?, ?)').run(id, 'Test Pick', 'kelowna', 'restaurant', 'test-pick');
  return d;
}

test('a tap on a current pick is counted; other ids, other names and bots are not', () => {
  const db = memDb(); const c = se.createCounter(db);
  assert.equal(c.record(req, `editors_pick:${id}`, '2.2.2.2', NOW), true);
  assert.equal(c.record(req, `editors_pick:${id}`, '2.2.2.2', NOW), true);
  assert.equal(c.record(req, 'editors_pick:99999999', '2.2.2.2', NOW), false, 'not one of the picks');
  assert.equal(c.record(req, 'editors_pick:abc', '2.2.2.2', NOW), false);
  assert.equal(c.record({ headers: { 'user-agent': 'Googlebot/2.1' } }, `editors_pick:${id}`, '3.3.3.3', NOW), false);
  assert.equal(db.prepare('SELECT n FROM site_event_counts WHERE name = ?').get(`editors_pick:${id}`).n, 2);
});

test('the dashboard reads taps per business with the first counted day', () => {
  const db = memDb(); const c = se.createCounter(db);
  c.record(req, `editors_pick:${id}`, '4.4.4.4', NOW);
  const r = createPageStats(db).pages(30, 200, NOW).editors_picks;
  assert.equal(r.total, 1); assert.equal(r.picks[0].name, 'Test Pick'); assert.equal(r.picks[0].taps, 1); assert.equal(r.counting_since, '2026-11-30');
});

test('page script: only real taps on a data-pick-id link send editors_pick:<id>', () => {
  const js = se.editorsPickClientJs();
  assert.match(js, /e\.isTrusted/); assert.match(js, /a\[data-pick-id\]/); assert.match(js, /roamCount\('editors_pick:'/);
});

test('homepage pick cards carry their business id', () => {
  const app = require('../server.js');
  const html = app.renderHomeEditorsPicksHTML({ now: new Date('2026-11-30T12:00:00-08:00') });
  if (html) assert.match(html, /class="home-pick-card home-editors-card" href="[^"]+" data-pick-id="\d+"/);
});
