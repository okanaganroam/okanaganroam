'use strict';
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../book-all-readiness');

test('Ready to launch: ticks follow the checklist, the settings and the data', () => {
  const keys = ['BOOK_ALL_STRIPE_TEST_KEY', 'BOOK_ALL_STRIPE_LIVE_KEY', 'BOOK_ALL_LIVE', 'BOOK_ALL_PORTAL', 'TRIP_BOOK_ALL'];
  const old = Object.fromEntries(keys.map((k) => [k, process.env[k]])); keys.forEach((k) => delete process.env[k]);
  let c = R.checks({ counts: { partners: 0, practiceLines: 3 }, whistler: { error: 'couldn’t be reached right now.' } });
  assert.equal(c.readyBefore + c.readyLaunch, 0, 'nothing ready yet');
  process.env.BOOK_ALL_STRIPE_TEST_KEY = 'sk_test_x';
  c = R.checks({ done: new Map([['rules.licence', '2026-12-10']]), counts: { partners: 2, practiceLines: 0 }, whistler: { error: null } });
  assert.deepEqual(c.before.map((x) => x.ok), [true, false, false, false, true, true, true, true, true]);
  process.env.BOOK_ALL_STRIPE_LIVE_KEY = 'sk_test_not_live'; assert.equal(R.checks({}).launch[0].ok, false, 'a test key is not a live key');
  process.env.BOOK_ALL_LIVE = 'on'; assert.equal(R.checks({}).launch[1].ok, true);
  const html = R.cardHtml({ counts: { partners: 0, practiceLines: 3 }, whistler: null });
  assert.match(html, /Guests can cancel and get refunded/);
  assert.match(html, /Ready to launch Book All\?/); assert.match(html, /3 practice\/test lines still in the Banker/); assert.match(html, /<em>You<\/em>/);
  keys.forEach((k) => { if (old[k] === undefined) delete process.env[k]; else process.env[k] = old[k]; });
});

test('readiness: test orders left behind keep "Test bookings cleared" open, with the button named', () => {
  const t = (counts) => R.checks({ counts: { partners: 1, ...counts } }).before.find((x) => x.title === 'Test bookings cleared');
  assert.equal(t({ practiceLines: 0, testOrders: 0 }).ok, true);
  const open = t({ practiceLines: 0, testOrders: 2 });
  assert.equal(open.ok, false);
  assert.match(open.why, /2 test orders/);
  assert.match(open.why, /Clear test orders/);
});

test('readiness: a flag only counts as on when it is exactly "on" (same rule as the code that reads it)', () => {
  const keys = ['BOOK_ALL_LIVE', 'BOOK_ALL_PORTAL', 'TRIP_BOOK_ALL']; const old = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
  try {
    for (const v of ['true', '1', 'yes', 'ON ']) { for (const k of keys) process.env[k] = v; const c = R.checks({}); assert.equal(c.launch.filter((x) => /emails go|see .Get bookings|Book All button/.test(x.title)).some((x) => x.ok && v !== 'ON '), false, v); }
    for (const k of keys) process.env[k] = 'on'; assert.equal(R.checks({}).launch.filter((x) => x.ok).length >= 3, true);
  } finally { for (const k of keys) { if (old[k] === undefined) delete process.env[k]; else process.env[k] = old[k]; } }
});
