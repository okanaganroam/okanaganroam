// Site audit E2 (2026-12-05): the English Build My Trip page loads its main script as a versioned file.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server');

const big = `(function(){ var form = document.getElementById('t3Form'); ${'/* pad */ '.repeat(40000)} })();`;
const page = `<html><body><script>var a = 1;</script><script>${big}</script><script>var z = 2;</script></body></html>`;

test('the English page swaps the big inline script for a versioned file, in the same place', () => {
  const out = app.externalizeTripScript(page, undefined);
  const m = /<script src="\/scripts\/trip-v3\.([0-9a-f]{12})\.js"><\/script>/.exec(out);
  assert.ok(m, 'external tag');
  assert.equal(app.tripV3Scripts.get(m[1]), big);
  assert.ok(out.indexOf('var a = 1;') < m.index && m.index < out.indexOf('var z = 2;'), 'order kept');
  assert.ok(out.length < page.length / 4);
});

test('the French page and small pages keep their inline script', () => {
  assert.equal(app.externalizeTripScript(page, 'fr'), page);
  const small = '<script>var form = document.getElementById(\'t3Form\');</script>';
  assert.equal(app.externalizeTripScript(small, undefined), small);
});
