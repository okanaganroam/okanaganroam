// Site audit 2026-12-04, Phase 2 item 2 (C1, C16, C18): outdoor-layout pages on the food & drink page's shell.
// Pure layout test: no database.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { renderOutdoorLayout } = require('../outdoor-venue-layout');

const card = (n) => `<li class="nearby-card"><a class="nearby-link" href="/kelowna/beaches/b${n}">Beach ${n}</a></li>`;
const render = (extra = {}) => renderOutdoorLayout({
  venue: { id: 7, name: 'Fixture Tour', type: 'tour', region: 'kelowna', image_url: '/x.jpg' }, escapeHtml: (x) => String(x), regionLabel: 'Kelowna',
  facts: {}, factRows: [], advisoryHtml: '', detailRows: '<div class="detail-row">Address</div>', locationHtml: '', guideLinks: '', categorySlug: 'tours', ctaRowAttrs: '', park: null,
  descriptionHtml: '<p class="venue-description">One. Two.</p>', introText: 'One. Two.', hoursHtml: '<h2>Hours</h2>',
  nearbyCards: [1, 2, 3, 4, 5].map(card), relatedHtml: '<section class="related-section">Related</section>', nearbyHtml: '<section class="nearby-section">Nearby</section>',
  actions: [
    '<a class="cta" href="https://example.com/dir" data-track="directions">Get Directions</a>',
    '<a class="cta secondary" href="https://example.com/site" rel="noopener" target="_blank" data-track="website">Website ↗</a>',
    '<a class="cta secondary" href="tel:+12505550100" data-track="phone">Call</a>',
    '<a class="cta secondary" href="https://example.com/book" data-track="booking" rel="noopener">Book a tour ↗</a>',
    '<button class="card-action fav-btn">Favorite</button>', '<button class="card-action trip-btn">Add to trip</button>',
  ],
  ...extra,
});

test('one nearby block: three cards open, the rest and the older lists folded inside it', () => {
  const html = render();
  assert.equal((html.match(/<section class="fd-nearby"/g) || []).length, 1);
  assert.match(html, /<h2>A little more to explore 🌿<\/h2>/);
  const open = html.slice(html.indexOf('<section class="fd-nearby"'), html.indexOf('<details'));
  assert.equal((open.match(/nearby-card/g) || []).length, 3);
  assert.match(html, /<details class="fd-details "><summary>More nearby places<\/summary>[\s\S]*Beach 5[\s\S]*Related[\s\S]*Nearby<\/section><\/details>/);
});

test('the booking button leads the action row; Directions follows; Call and Favorite are in "Keep this one handy"', () => {
  const html = render();
  const row = /<div class="venue-cta-row">([\s\S]*?)<\/div>/.exec(html)[1];
  assert.match(row, /^<a class="cta" href="https:\/\/example\.com\/book"/);
  assert.match(row, /<a class="cta secondary" href="https:\/\/example\.com\/dir"/);
  assert.match(row, /href="#venueHours"/);
  const save = html.slice(html.indexOf('fd-save-card'));
  assert.match(save, /href="tel:\+12505550100"/);
  assert.match(save, /Website ↗/);
  assert.match(save, /fav-btn/);
  assert.ok(html.indexOf('venue-cta-row') < html.indexOf('fd-section-nav'), 'buttons before the tabs');
});

test('no booking link: Directions leads and the website is beside it', () => {
  const html = render({ actions: [
    '<a class="cta" href="https://example.com/dir" data-track="directions">Get Directions</a>',
    '<a class="cta secondary" href="https://example.com/site" rel="noopener" target="_blank" data-track="website">Website ↗</a>',
  ] });
  const row = /<div class="venue-cta-row">([\s\S]*?)<\/div>/.exec(html)[1];
  assert.match(row, /^<a class="cta" href="https:\/\/example\.com\/dir"[\s\S]*<a class="cta secondary" href="https:\/\/example\.com\/site"/);
});

test('the golf fee table can stack on a phone: every cell says what it is', () => {
  const golf = require('../golf-data');
  if (typeof golf.golfFeesSectionHtml !== 'function') return;
  const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'golf-data.js'), 'utf8');
  for (const label of ['Holes', 'When', 'Price (CAD)']) assert.match(src, new RegExp(`data-label="${label.replace(/[()]/g, '\\$&')}"`));
  const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'public', 'outdoor-venue.css'), 'utf8');
  assert.match(css, /golf-fees-table td::before \{content:attr\(data-label\)/);
});
