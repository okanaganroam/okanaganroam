// Book All terms pages (2026-12-05, book-all-terms.js): guest terms, refund policy, partner agreement, EN + FR, hidden
// with the rest of Book All. The route test runs on a throwaway database: put the site's .db back afterwards (git checkout).
'use strict';
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const terms = require('../book-all-terms');

test('the three pages render in English and French, with the decided rules', () => {
  for (const fr of [false, true]) {
    for (const page of terms.PAGES) {
      const html = terms.render(page, { fr });
      assert.match(html, new RegExp(`<html lang="${fr ? 'fr' : 'en'}"`));
      assert.match(html, /<meta name="robots" content="noindex">/);
      assert.match(html, /info@okanaganroam\.com/);
      assert.doesNotMatch(html, /\{(brand|email|statement|company|refunds)\}/, 'every placeholder filled');
      assert.doesNotMatch(html, /CHECK/);
    }
  }
  const p = terms.render('partners');
  assert.match(p, /keep 15%/); assert.match(p, /pay us 10%/);
  assert.match(p, /never higher than the price on your own website/, 'price match');
  assert.match(p, /really didn’t get the experience/, 'chargebacks');
  assert.match(p, /we charge no commission on it/, 'business-cancelled stop');
  const g = terms.render('terms');
  assert.match(g, /1618843 B\.C\. Ltd\./);
  assert.match(g, /OKANAGAN ROAM/);
  assert.match(g, /href="\/book-all\/refunds"/);
  assert.match(terms.render('terms', { fr: true }), /href="\/fr\/book-all\/refunds"/);
  assert.match(terms.render('refunds'), /To cancel only one stop, write to/);
  assert.match(terms.render('terms', { site: 'whistler' }), /Whistler Roam[\s\S]*WHISTLER ROAM[\s\S]*info@whistlerroam\.com/);
  assert.equal(terms.render('nope'), '');
  assert.deepEqual(terms.match('/fr/book-all/partners'), { page: 'partners', fr: true });
  assert.deepEqual(terms.match('/book-all/terms/'), { page: 'terms', fr: false });
  assert.equal(terms.match('/book-all/other'), null);
});

test('links: the Book All card, the confirmation email and Get bookings point to the pages', () => {
  const ba = require('../trip-book-all');
  assert.match(ba.clientScript(false), /href="\/book-all\/terms"[^>]*>'\+esc\(T\.terms\)/);
  assert.match(ba.clientScript(true), /href="\/fr\/book-all\/refunds"/);
  const order = { code: 'ABC123', date: '2027-02-11', guests: 2, total: 5000, stops: [{ name: 'X', item: 'Tasting', total: 5000, cancelHours: 48 }], cancelUrl: `https://okanaganroam.com/book-all/cancel/${'a'.repeat(48)}` };
  assert.match(ba.guestEmail(order).text, /Refund policy: https:\/\/okanaganroam\.com\/book-all\/refunds/);
  { assert.match(ba.guestEmail({ ...order, lang: 'fr' }).text, /Politique de remboursement : https:\/\/okanaganroam\.com\/fr\/book-all\/refunds/);
  }
  const src = fs.readFileSync(path.join(__dirname, '..', 'trip-book-all.js'), 'utf8');
  assert.match(src, /`Refund policy: \$\{String\(order\.cancelUrl\)/);
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'get-bookings.js'), 'utf8'), /\/book-all\/partners/);
});

const WR = fs.existsSync(path.join(__dirname, '..', 'whistler.db'));
const DB_FILE = path.join(__dirname, '..', WR ? 'whistler.db' : 'okanagan.db');
test('routes: 404 while Book All is off, then the pages in English and French', async () => {
  for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
  process.env.ENRICHMENT_ADMIN_TOKEN = 'book-all-terms-test-token';
  delete process.env.BREVO_API_KEY;
  for (const k of ['TRIP_BOOK_ALL', 'BOOK_ALL_PORTAL', 'BOOK_ALL_LIVE']) delete process.env[k];
  const app = require('../server.js');
  app.setVenueSubmissionTransport(async () => {});
  if (app.setOwnerEmailTransport) app.setOwnerEmailTransport(async () => {});
  const srv = http.createServer(app.server.listeners('request')[0]);
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    assert.equal((await fetch(`${base}/book-all/terms`)).status, 404, 'hidden while off');
    process.env.BOOK_ALL_PORTAL = 'on';
    for (const [p, re] of [['/book-all/terms', /Book All: terms for guests/], ['/book-all/refunds', /Book All: refund policy/], ['/book-all/partners', /Book All: partner agreement/],
      ['/fr/book-all/terms', /Tout réserver : conditions pour les visiteurs/], ['/fr/book-all/partners', /entente de partenariat/]]) {
      const r = await fetch(base + p);
      assert.equal(r.status, 200, p);
      assert.equal(r.headers.get('x-robots-tag'), 'noindex', p);
      assert.match(await r.text(), re, p);
    }
  } finally { srv.close(); for (const k of ['TRIP_BOOK_ALL', 'BOOK_ALL_PORTAL', 'BOOK_ALL_LIVE']) delete process.env[k]; }
});
