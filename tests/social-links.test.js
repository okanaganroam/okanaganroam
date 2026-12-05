// okanaganroam.com/links (2026-10-19): the Instagram bio link page. Pure tests of the post list, plus source checks.
'use strict';
require('../test-network-guard').install(); // no real network or email from tests
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { linksForDay } = require('../social-links.js');

const POSTS = [
  { date: '2026-10-20', title: 'Halloween guide', path: '/guides/halloween-okanagan' },
  { date: '2026-10-22', title: 'Waterfalls', path: '/guides/okanagan-waterfall-walks' },
  { date: '2026-10-21', title: 'Red Rooster', path: '/naramata/wineries/red-rooster-winery' },
  { date: '2026-10-23', title: 'Bad path', path: 'https://example.com/' },
  { date: 'soon', title: 'Bad date', path: '/trip' },
];

test('links: posts up to today, newest first, today flagged; nothing from the future or with a bad path', () => {
  const out = linksForDay(POSTS, '2026-10-22');
  assert.deepEqual(out.map((p) => p.date), ['2026-10-22', '2026-10-21', '2026-10-20']);
  assert.equal(out[0].isToday, true);
  assert.equal(out[1].isToday, false);
  assert.deepEqual(linksForDay(POSTS, '2026-10-19'), []);
  assert.ok(!linksForDay(POSTS, '2026-12-01').some((p) => /example\.com/.test(p.path)));
  assert.equal(linksForDay(POSTS, '2026-12-01', 2).length, 2);
});

test('links (audit B14): a happy-hour guide path with an underscore is accepted, so those posts show on /links', () => {
  const posts = [{ date: '2026-12-03', title: 'Happy hour', path: '/guide/vernon/happy_hour' }];
  assert.equal(linksForDay(posts, '2026-12-03').length, 1);
});

test('links: the data file is valid and every post has a date, title and site path', () => {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'social-links.json'), 'utf8'));
  assert.ok(data.posts.length >= 14);
  for (const p of data.posts) {
    assert.match(p.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(p.path, /^\/[a-z0-9_\-/]*$/, p.path);
    assert.ok(p.title && p.title.trim());
  }
  assert.equal(linksForDay(data.posts, '2099-01-01', 500).length, data.posts.length);
});

test('links: /links is noindex, briefly cached, uses plain internal links and counts clicks', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.ok(src.includes("(pathname === '/links' || pathname === '/links/') && method === 'GET'"));
  assert.ok(src.includes("'X-Robots-Tag': 'noindex', 'Cache-Control': 'public, max-age=300' });\n      return res.end(renderSocialLinksPage());"));
  assert.ok(src.includes("window.trackEvent('bio_link_click'"));
  // The page's list styles stay inside the page body (a bare ul rule opened the header menu on phones).
  assert.ok(!/body\.links-page ul \{/.test(src));
});

test('owner portal (2026-10-19): the Photos section invites a short video by email, in English and French, and the help bot says so', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.ok(src.includes('<p class="op-hint op-video-hint">'));
  assert.ok(src.includes('Have a short video (10&ndash;30 seconds) of your space, a dish or a drink? Email it to <a href="mailto:info@okanaganroam.com">'));
  assert.ok(src.includes('Vous avez une courte vidéo (10 à 30 secondes)'));
  assert.ok(src.includes('A short video (10–30 seconds) of your space or a dish can go to <strong>info@okanaganroam.com</strong>'));
  assert.ok(!/op-video-hint[^\n]*okanaganroam@gmail\.com/.test(src), 'never the Gmail address');
});

test('links (2026-10-19): /links lists Instagram, TikTok and Facebook so visitors from any app can follow the others', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  const start = src.indexOf('function renderSocialLinksPage(');
  const body = src.slice(start, src.indexOf('\nfunction ', start + 10));
  assert.ok(body.includes("url: 'https://www.tiktok.com/@okanaganroam'"));
  assert.ok(body.includes("url: 'https://www.instagram.com/okanaganroam'"));
  assert.ok(body.includes("url: 'https://www.facebook.com/okanaganroam'"));
  assert.ok(body.includes('<h2>Follow along</h2>'));
  assert.ok(body.includes('target="_blank" rel="noopener" data-post-date="social"'));
  assert.ok(body.includes('Instagram, TikTok and Facebook posts'));
});

// In the news (2026-10-21): Facebook/Instagram block news links in Canada, so press stories are linked from /links.
test('links: press stories are https links with a date, source and title, shown under In the news in a new tab', () => {
  const data = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'social-links.json'), 'utf8'));
  assert.ok(Array.isArray(data.press) && data.press.length >= 1);
  for (const p of data.press) {
    assert.match(p.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(p.url, /^https:\/\/[^\s"<>]+$/, p.url);
    assert.ok(p.title && p.title.trim() && p.source);
  }
  assert.ok(data.press.some((p) => p.url.startsWith('https://kelownacapnews.com/2026/10/21/')));
  const src = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8');
  assert.ok(src.includes('<h2>In the news</h2>'));
  assert.ok(src.includes('target="_blank" rel="noopener" data-post-date="press"'));
});
