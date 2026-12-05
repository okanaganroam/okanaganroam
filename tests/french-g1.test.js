// Site audit G1 (2026-12-05): English UI strings that were left on French pages now have French.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { FR_TEXT, FR_PATTERNS } = require('../french-text');

test('the What’s On and winery UI strings have French', () => {
  for (const k of ['1 · When?', 'Any day', 'More dates', 'More event types', 'Same time next week?', 'Weekly favourites 🎤', 'Planning further ahead? 🗓️', 'How Recommended works', 'Indoors & Cozy', 'Ticketed']) {
    assert.ok(FR_TEXT[k] && FR_TEXT[k] !== k, `French for ${k}`);
  }
});
test('"Season ends Dec 31" and "Header photo: ..." have French patterns', () => {
  const run = (t) => { for (const [re, fn] of FR_PATTERNS) { const m = re.exec(t); if (m) { const r = fn(m, null, {}); if (r != null) return r; } } return null; };
  assert.match(run('Season ends Dec 31'), /^Fin de la saison : 31 déc/);
  assert.equal(run('Header photo: Kelowna: Russ Dionne, CC BY-SA 3.0'), 'Photo d’en-tête : Kelowna: Russ Dionne, CC BY-SA 3.0');
});
