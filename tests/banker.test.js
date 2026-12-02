'use strict';
require('../test-network-guard').install(); // no real network or email from tests
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const B = require('../banker');
const { renderBankerPage } = require('../banker-page');

const NOW = new Date('2026-12-10T18:00:00Z');

test('Banker: the split for each way of booking', () => {
  // We take the payment: 15%, card fee 2.9% + 30¢ out of our side, the rest to the business.
  const d = B.split({ method: 'direct', guest_cents: 10000, rate_bp: 1500, status: 'visited' });
  assert.deepEqual([d.commission, d.card, d.keep, d.business, d.owedToUs], [1500, 320, 1180, 8500, 0]);
  // Their own booking system: 10%, no card fee for us, they owe us; we owe them nothing.
  const r = B.split({ method: 'reseller', guest_cents: 10000, rate_bp: 1000, status: 'visited' });
  assert.deepEqual([r.commission, r.card, r.business, r.owedToUs], [1000, 0, 0, 1000]);
  // Refunded: no commission, nothing to the business, and the card fee is a loss.
  const f = B.split({ method: 'direct', guest_cents: 10000, rate_bp: 1500, status: 'refunded' });
  assert.deepEqual([f.commission, f.business, f.keep], [0, 0, -320]);
});

test('Banker: practice lines, a batch only after the visit, then sent', () => {
  const db = new DatabaseSync(':memory:');
  const bk = B.createBanker(db);
  assert.equal(bk.addPractice(NOW), 8);
  const ready = bk.ready(NOW);
  // Not ready: the refunded one, the two reseller ones, the future visit.
  assert.deepEqual(ready.map((x) => x.business).sort(), ['Practice: Lakeside Wine Tours', 'Practice: Orchard Golf Club', 'Practice: Valley Escape Rooms']);
  const lake = ready.find((x) => x.business === 'Practice: Lakeside Wine Tours');
  assert.equal(lake.count, 2); assert.equal(lake.pay, 54000 - 8100);
  const before = bk.totals(NOW);
  assert.ok(before.held > 0 && before.ready > 0 && before.owedToUs === 900 + 2500);
  const id = bk.approveBatch(NOW);
  assert.ok(id > 0);
  assert.equal(bk.approveBatch(NOW), 0, 'nothing is ready twice');
  assert.equal(bk.totals(NOW).ready, 0);
  assert.equal(bk.totals(NOW).approvedNotSent, before.ready);
  assert.equal(bk.markSent(id), true);
  assert.equal(bk.markSent(id), false, 'a sent batch is not sent again');
  const after = bk.totals(NOW);
  assert.equal(after.sentOut, before.ready);
  assert.equal(after.held, before.held - (54000 + 12000 + 22000), 'sent money is no longer held');
  assert.equal(bk.clearPractice(), 8);
  assert.equal(bk.payouts().length, 0);
});

test('Banker: the page says practice, and never offers to send money', () => {
  const db = new DatabaseSync(':memory:');
  const bk = B.createBanker(db);
  const empty = renderBankerPage({ rows: bk.list(), payouts: bk.payouts(), now: NOW });
  assert.match(empty, /Add practice bookings/);
  bk.addPractice(NOW);
  const html = renderBankerPage({ rows: bk.list(), payouts: bk.payouts(), now: NOW });
  assert.match(html, /Practice mode/);
  assert.match(html, /Approve this batch/);
  assert.match(html, /never moves money/);
  assert.equal(B.mondayOf('2026-12-10'), '2026-12-07');
});
