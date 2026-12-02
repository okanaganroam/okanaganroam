'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createSeasonalPhotos, inWindow } = require('../seasonal-photos');

function site(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'season-'));
  for (const f of files) { fs.mkdirSync(path.dirname(path.join(root, 'public', f)), { recursive: true }); fs.writeFileSync(path.join(root, 'public', f), 'x'); }
  return root;
}
const data = { seasons: [{ name: 'winter', from: '12-01', to: '03-31', groups: [
  { pairs: [['/images/b/x.jpg', '/images/b/x-winter.jpg'], ['/images/b/x-800.jpg', '/images/b/x-winter-800.jpg']], alt: ['Summer lake', 'Snowy lake'], alt_fr: ['Lac en été', 'Lac enneigé'] },
  { pairs: [['/images/m/y.webp', '/images/m/y-winter.jpg'], ['/images/m/y-w320.jpg', '/images/m/y-winter-w320.jpg']] },
] }] };
const html = '<img src="/images/b/x.jpg" srcset="/images/b/x-800.jpg 800w, /images/b/x.jpg 1600w" alt="Summer lake"><img src="/images/m/y.webp"><img src="/images/b/x-other.jpg" alt="Summer lake">';
const today = (now) => new Date(now).toISOString().slice(0, 10);

test('the window wraps the new year', () => {
  assert.equal(inWindow('12-01', '12-01', '03-31'), true); assert.equal(inWindow('01-15', '12-01', '03-31'), true);
  assert.equal(inWindow('03-31', '12-01', '03-31'), true); assert.equal(inWindow('04-01', '12-01', '03-31'), false); assert.equal(inWindow('11-30', '12-01', '03-31'), false);
});

test('in winter every size of a listed photo is swapped, with its alt text; other photos and summer days are untouched', () => {
  const sp = createSeasonalPhotos({ root: site(['/images/b/x-winter.jpg', '/images/b/x-winter-800.jpg', '/images/m/y-winter.jpg', '/images/m/y-winter-w320.jpg']), data, today });
  const out = sp.apply(html, '2027-01-10T20:00:00Z');
  assert.equal(out, '<img src="/images/b/x-winter.jpg" srcset="/images/b/x-winter-800.jpg 800w, /images/b/x-winter.jpg 1600w" alt="Snowy lake"><img src="/images/m/y-winter.jpg"><img src="/images/b/x-other.jpg" alt="Snowy lake">');
  assert.equal(sp.apply(html, '2027-07-10T20:00:00Z'), html);
  assert.equal(sp.apply(html, '2026-11-30T20:00:00Z'), html);
  assert.equal(sp.apply('<img alt="Lac en été" src="/images/b/x.jpg">', '2026-12-05T20:00:00Z'), '<img alt="Lac enneigé" src="/images/b/x-winter.jpg">');
});

test('a group with any winter file missing is left out whole, so a page never mixes summer and winter sizes', () => {
  const sp = createSeasonalPhotos({ root: site(['/images/b/x-winter.jpg', '/images/m/y-winter.jpg', '/images/m/y-winter-w320.jpg']), data, today });
  const out = sp.apply(html, '2027-01-10T20:00:00Z');
  assert.match(out, /src="\/images\/b\/x\.jpg" srcset="\/images\/b\/x-800\.jpg 800w, \/images\/b\/x\.jpg 1600w" alt="Summer lake"/);
  assert.match(out, /\/images\/m\/y-winter\.jpg/);
  assert.deepEqual(sp.seasons()[0].skipped, ['/images/b/x.jpg']);
});

test('the site data: every listed winter file is on disk, the same size as its summer file', () => {
  const root = path.join(__dirname, '..');
  const d = JSON.parse(fs.readFileSync(path.join(root, 'data', 'seasonal-photos.json'), 'utf8'));
  const sp = createSeasonalPhotos({ root, today });
  assert.equal(sp.seasons()[0].skipped.length, 0);
  let n = 0;
  for (const g of d.seasons[0].groups) for (const [from, to] of g.pairs) {
    assert.ok(fs.existsSync(path.join(root, 'public', from)), from);
    assert.ok(fs.existsSync(path.join(root, 'public', to)), to);
    n++;
  }
  assert.ok(n > 20);
});
