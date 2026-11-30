'use strict';
require('../test-network-guard').install(); // no real network or email from tests
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const todo = require('../dashboard-todo');

function freshDb() {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE dashboard_todo_done (id TEXT PRIMARY KEY, done_at TEXT NOT NULL)');
  return db;
}
const ITEMS = [
  { id: 'late', due: '2026-12-01', who: 'you', title: 'Call SPINCO' },
  { id: 'today', due: '2026-12-06', who: 'you', title: 'Add week 2', command: 'zsh add.sh okanagan_week2' },
  { id: 'soon', due: '2026-12-10', who: 'claude', title: 'Hours re-check', say: 'Start the hours re-check.' },
  { id: 'later', due: '2027-01-03', who: 'you', title: 'Add jan3' },
];
const NOW = new Date('2026-12-06T18:00:00Z'); // Dec 6, 10 AM Pacific

test('groups split by Pacific date: late and today together, then the next 7 days, then later', () => {
  const g = todo.groups(freshDb(), { now: NOW, items: ITEMS });
  assert.equal(g.today, '2026-12-06');
  assert.deepEqual(g.due.map((r) => r.id), ['late', 'today']);
  assert.deepEqual(g.week.map((r) => r.id), ['soon']);
  assert.deepEqual(g.later.map((r) => r.id), ['later']);
});

test('late Pacific evening still counts as that day', () => {
  const g = todo.groups(freshDb(), { now: new Date('2026-12-06T07:30:00Z'), items: ITEMS }); // Dec 5, 11:30 PM Pacific
  assert.equal(g.today, '2026-12-05');
  assert.deepEqual(g.due.map((r) => r.id), ['late']);
});

test('a done item leaves the open lists and shows under done lately', () => {
  const db = freshDb();
  db.prepare('INSERT INTO dashboard_todo_done (id, done_at) VALUES (?, ?)').run('today', NOW.toISOString());
  const g = todo.groups(db, { now: NOW, items: ITEMS });
  assert.deepEqual(g.due.map((r) => r.id), ['late']);
  assert.deepEqual(g.done.map((r) => r.id), ['today']);
  const html = todo.cardHtml(db, { now: NOW, items: ITEMS });
  assert.match(html, /\/admin\/dashboard\/todo\/today\/undo/);
  assert.match(html, /\/admin\/dashboard\/todo\/late\/done/);
});

test('the card shows the command, what to say and the late flag, and escapes text', () => {
  const html = todo.cardHtml(freshDb(), { now: NOW, items: ITEMS.concat([{ id: 'x', due: '2026-12-06', title: '<b>hi</b>' }]) });
  assert.match(html, /Your to-do list/);
  assert.match(html, /zsh add\.sh okanagan_week2/);
  assert.match(html, /Start the hours re-check\./);
  assert.match(html, /was due Tue, Dec 1/);
  assert.match(html, /&lt;b&gt;hi&lt;\/b&gt;/);
  assert.match(html, /Later \(1\)/);
});

test('nothing due says so', () => {
  const html = todo.cardHtml(freshDb(), { now: new Date('2026-11-01T18:00:00Z'), items: ITEMS });
  assert.match(html, /Nothing due today\./);
});

test('the Monday email lists what is late or due this week, and nothing when empty', () => {
  const text = todo.emailText(freshDb(), { now: NOW, items: ITEMS });
  assert.match(text, /YOUR TO-DO THIS WEEK/);
  assert.match(text, /late \(was Tue, Dec 1\): You: Call SPINCO/);
  assert.match(text, /Ask Claude: Hours re-check/);
  assert.doesNotMatch(text, /Add jan3/);
  assert.equal(todo.emailText(freshDb(), { now: NOW, items: [] }), '');
});

test('the real list is valid: unique ids, real dates, who is you or claude', () => {
  const rows = todo.loadItems();
  assert.ok(rows.length >= 5);
  const raw = require('../data/dashboard-todo.json');
  assert.equal(rows.length, raw.length, 'every row has an id, a date and a title');
  assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
  for (const r of rows) {
    assert.ok(!Number.isNaN(Date.parse(r.due)), r.id);
    assert.ok(['you', 'claude'].includes(r.who), r.id);
    assert.match(r.id, /^[A-Za-z0-9_-]{1,80}$/, r.id);
  }
});

test('setDone only accepts ids on the list', () => {
  const db = freshDb();
  const id = todo.loadItems()[0].id;
  assert.equal(todo.setDone(db, 'nope', true), false);
  assert.equal(todo.setDone(db, id, true), true);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM dashboard_todo_done').get().n, 1);
  assert.equal(todo.setDone(db, id, false), true);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM dashboard_todo_done').get().n, 0);
});
