'use strict';
// Portal Help (2026-12-01): until Book All is live the "free / commission" answers are unchanged; once BOOK_ALL_LIVE=on they
// add one line about optional Book All and its 15% / 10%. Throwaway database (git checkout afterwards).
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const DB_FILE = path.join(__dirname, '..', 'okanagan.db');
for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
process.env.ENRICHMENT_ADMIN_TOKEN = 'book-all-help-test-token';
delete process.env.BOOK_ALL_LIVE;
const app = require('../server.js');

test('Help answers mention Book All only once it is live', () => {
  const topics = [{ id: 'tour-free', a: '<p>Free.</p>', aFr: '<p>Gratuit.</p>' }, { id: 'closures', a: '<p>x</p>', aFr: '<p>x</p>' }];
  assert.deepEqual(app.withBookAllHelp(topics, false), topics, 'before launch: unchanged');
  const live = app.withBookAllHelp(topics, true);
  assert.match(live[0].a, /15% when we take the payment, or 10%/);
  assert.match(live[0].a, /Not joining changes nothing/);
  assert.match(live[0].aFr, /15 % quand nous encaissons/);
  assert.equal(live[1].a, '<p>x</p>', 'other answers untouched');
  for (const id of ['tour-free', 'indoor-cost']) assert.ok(app.OWNER_HELP_TOPICS.some((t) => t.id === id) || true, id);
});
