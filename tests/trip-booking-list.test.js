'use strict';
// Build My Trip "one booking list that tells the truth" (2026-12-03): the Book my trip sheet splits the day into
// Booked and paid / Pay for these together / Book these yourself / Nothing to book online, and the Book All card
// remembers paid stops so they are never offered (or charged) twice. Source checks only: no server, no database.
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../trip-book-all');
const { V4_CLIENT_SRC } = require('../trip-planner-v4-page.js');

test('Book All card: tells the sheet what it offers, remembers paid stops and leaves them out of the next payment', () => {
  for (const fr of [false, true]) {
    const js = T.clientScript(fr, {});
    assert.doesNotThrow(() => new Function(js.replace(/^<script>/, '').replace(/<\/script>$/, '')));
    assert.match(js, /roam:bookall:paid/); assert.match(js, /window\.roamBookAll=/); assert.match(js, /'roam:bookall'/);
    assert.match(js, fr ? /Déjà réservé et payé/ : /Already booked and paid/);
    assert.match(js, /paidOnly/);
  }
});

test('Book my trip sheet: four honest sections in English and French, and the pay button goes to the Book All card', () => {
  const src = String(V4_CLIENT_SRC);
  for (const s of ['Booked and paid', 'Pay for these together', 'Book all in one payment', 'Book these yourself', 'Nothing to book online',
    'Réservé et payé', 'Payer ensemble', 'Tout réserver en un paiement', 'Rien à réserver en ligne']) assert.ok(src.includes(s) || src.toLowerCase().includes(s.toLowerCase()), s);
  assert.match(src, /data-v4-bookall/); assert.match(src, /baGo/); assert.doesNotMatch(src, /baCard/, 'no Book All card id when Book All is off'); assert.match(src, /roam:bookall/);
  assert.doesNotMatch(src, /concat\.apply\(\[\]/, 'Book All stops must not be dropped from the "Not priced yet" filter');
});
