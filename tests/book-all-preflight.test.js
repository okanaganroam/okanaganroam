'use strict';
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const P = require('../scripts/book-all-preflight');

const ROOT = path.join(__dirname, '..');

test('Preflight: this checkout has every Book All marker and the key-mode rule holds', () => {
  const r = P.checkCode(ROOT);
  assert.deepEqual(r.misses, [], JSON.stringify(r.misses, null, 1));
  assert.ok(r.checked >= 25);
});

test('Preflight: a silently dropped line is named, with why it matters', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'preflight-'));
  for (const f of new Set(P.MARKERS.map((m) => m[0]))) { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true }); if (fs.existsSync(path.join(ROOT, f))) fs.copyFileSync(path.join(ROOT, f), path.join(tmp, f)); }
  const f = path.join(tmp, 'trip-book-all.js');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').split('reserveSeats(db, orderId, q.stops)').join('true'));
  const r = P.checkCode(tmp);
  const miss = r.misses.find((m) => m.needle === 'reserveSeats(db, orderId, q.stops)');
  assert.ok(miss, JSON.stringify(r.misses)); assert.match(miss.why, /seats are taken at the card hold/);
  fs.rmSync(tmp, { recursive: true, force: true });
});

test('Preflight: the live check names a site that is down', async () => {
  const down = async (u) => ({ status: u.includes('whistler') && u.endsWith('/trip') ? 503 : 200 });
  const r = await P.checkLive(down);
  assert.equal(r.checked, 4); assert.equal(r.misses.length, 1); assert.match(r.misses[0].why, /Whistler Roam answered 503/);
  assert.deepEqual((await P.checkLive(async () => ({ status: 200 }))).misses, []);
});
