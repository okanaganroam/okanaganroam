// Audit B10 (2026-12-05): two bare prices in a menu line ("20.75 / 27.75", half / full) each show the dollar sign.
// Runs on a throwaway database (like server.test.js); put okanagan.db back afterwards.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const DB_FILE = path.join(__dirname, '..', 'okanagan.db');
for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
process.env.ENRICHMENT_ADMIN_TOKEN = 'menu-two-prices-admin-token';
delete process.env.BREVO_API_KEY;
const app = require('../server.js');

test('two bare prices each get a dollar sign; one price and other lines are unchanged', () => {
  assert.equal(app.menuPriceLabel('20.75 / 27.75'), '$20.75 / $27.75');
  assert.equal(app.menuPriceLabel('15/19'), '$15 / $19');
  assert.equal(app.menuPriceLabel('$9 / $11'), '$9 / $11');
  assert.equal(app.menuPriceLabel('20.75 / 27.75', 'fr'), '20,75 $ / 27,75 $');
  assert.equal(app.menuPriceLabel('18'), '$18');
  assert.equal(app.menuPriceLabel('free'), 'Free');
  assert.equal(app.menuPriceLabel('75 / 45 child'), menuPriceLabelUnchanged('75 / 45 child'));
});
function menuPriceLabelUnchanged(p) { return app.menuPriceLabel(p); }
