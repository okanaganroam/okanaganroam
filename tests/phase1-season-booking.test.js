// Site audit 2026-12-04, Phase 1 item 3 (A4): a place whose notice says "Closed for the season" does not lead with its
// booking button. Pure layout test: no database.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { renderOutdoorLayout } = require('../outdoor-venue-layout');

const base = (advisoryHtml, dict) => renderOutdoorLayout({
  venue: { id: 1, name: 'Fixture Golf', type: 'golf', region: 'kelowna', image_url: null }, escapeHtml: (x) => String(x), regionLabel: 'Kelowna',
  facts: {}, factRows: [], advisoryHtml, t: dict || null, detailRows: '', locationHtml: '', nearbyCards: [], gallery: [], guideLinks: [], categorySlug: 'golf', ctaRowAttrs: '', park: null,
  actions: [
    '<a class="cta" href="https://example.com/dir" data-track="directions">Get Directions</a>',
    '<a class="cta secondary" href="https://example.com/book" data-track="booking" rel="noopener">Book a tee time ↗</a>',
  ],
});
const firstButton = (html) => (/<a class="(cta(?: secondary)?)" href="([^"]+)"[^>]*>([^<]*)<\/a>/.exec(html.slice(html.indexOf('<a class="cta'))) || []);

test('open place: the booking button leads and is solid', () => {
  const html = base('');
  const m = /<a class="cta" href="https:\/\/example\.com\/book"[^>]*>Book a tee time/.exec(html);
  assert.ok(m, 'solid booking button');
  assert.ok(html.indexOf('example.com/book') < html.indexOf('example.com/dir'), 'booking first');
});

test('closed for the season: directions lead, the booking link steps back and says next season', () => {
  const html = base('<div class="venue-advisory"><p class="venue-advisory-text">Closed for the season. The reopening date has not been announced yet.</p></div>');
  assert.ok(html.indexOf('example.com/dir') < html.indexOf('example.com/book'), 'directions first');
  assert.match(html, /<a class="cta secondary" href="https:\/\/example\.com\/book"[^>]*>Check booking for next season ↗/);
  assert.doesNotMatch(html, /Book a tee time/);
});

test('the French page says it in French', () => {
  const html = base('<p class="venue-advisory-text">Fermé pour la saison. La date de réouverture n’a pas été annoncée.</p>', { 'Check booking for next season': 'Voir les réservations pour la saison prochaine' });
  assert.match(html, /Voir les réservations pour la saison prochaine ↗/);
});
