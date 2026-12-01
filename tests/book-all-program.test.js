'use strict';
require('../test-network-guard').install(); // no real network or email from tests
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const bap = require('../book-all-program');

test('Book All program: every step has a valid id, owner and site', () => {
  const p = bap.load();
  assert.ok(p.phases.length >= 6);
  const keys = new Set();
  for (const ph of p.phases) for (const i of ph.items) {
    assert.ok(['you', 'claude'].includes(i.who), i.key);
    assert.ok(['both', 'ok', 'wr'].includes(i.site), i.key);
    assert.ok(!keys.has(i.key), 'duplicate ' + i.key); keys.add(i.key);
  }
});

test('Book All program: Done and Undo move progress and the open phase', () => {
  const db = new DatabaseSync(':memory:');
  const first = bap.load().phases[0];
  assert.equal(bap.progress(db).current, first.id);
  for (const i of first.items) assert.equal(bap.setDone(db, i.key, true), true);
  const p = bap.progress(db);
  assert.equal(p.finished, first.items.length);
  assert.notEqual(p.current, first.id, 'the next phase opens once the first is finished');
  assert.equal(bap.setDone(db, first.items[0].key, false), true);
  assert.equal(bap.progress(db).current, first.id);
  assert.equal(bap.setDone(db, 'rules.not-a-step', true), false);
});

test('Book All program: the card escapes text and links each step to its own Done form', () => {
  const db = new DatabaseSync(':memory:');
  const html = bap.cardHtml(db);
  assert.match(html, /Book All program/);
  assert.match(html, /action="\/admin\/dashboard\/book-all\/rules\.licence\/done"/);
  assert.match(html, /0 of \d+ steps done/);
  assert.doesNotMatch(html, /<script/i);
});

test('Book All notes: log newest first, words and files listed, text escaped', () => {
  const n = bap.loadNotes();
  assert.ok(n.log.length && n.learn.length && n.files.length);
  for (let i = 1; i < n.log.length; i++) assert.ok(n.log[i - 1].date >= n.log[i].date);
  const html = bap.notesHtml({ log: [{ date: '2026-12-01', title: '<b>x</b>', body: 'a & b' }], learn: [{ word: 'Chargeback', means: 'm' }], files: [{ name: 'List', where: 'drafts/x.csv' }] });
  assert.match(html, /What's happened so far/); assert.match(html, /Learn the words/); assert.match(html, /Where things are/);
  assert.match(html, /&lt;b&gt;x&lt;\/b&gt;/); assert.doesNotMatch(html, /<b>x<\/b>/);
  assert.match(bap.cardHtml(new (require('node:sqlite').DatabaseSync)(':memory:')), /Learn the words/);
});
