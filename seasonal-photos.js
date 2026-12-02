'use strict';
// Seasonal photos (2026-12-02): in winter (December 1 to March 31, Pacific date) every page shows a winter photo in place
// of each summer one listed in data/seasonal-photos.json -- the homepage hero, mood tiles, Hidden Gems tiles, town cards,
// the Build My Trip band and the hub banners -- wherever that photo appears.
//
// The data lists groups: every size of one photo (the 1600px banner, its 1200 and 800 copies, the 320 and 480 card
// copies...) with its winter file of exactly the same size. A group is used only when all of its winter files are on
// disk, so a page never mixes a summer size and a winter size of the same picture. The swap works on finished HTML,
// before the image URLs get their ?v= hashes, so every render function stays as it is and the summer pages are unchanged.

const fs = require('node:fs');
const path = require('node:path');

const IMAGE_URL = /\/images\/[A-Za-z0-9._/-]+\.(?:jpe?g|webp|png)/g;

function escapeAttr(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

// '12-01'..'03-31' wraps the new year; '06-01'..'08-31' does not.
function inWindow(mmdd, from, to) { return from <= to ? mmdd >= from && mmdd <= to : mmdd >= from || mmdd <= to; }

function load(root, data) {
  let cfg = data;
  if (!cfg) { try { cfg = JSON.parse(fs.readFileSync(path.join(root, 'data', 'seasonal-photos.json'), 'utf8')); } catch (e) { cfg = { seasons: [] }; } }
  const exists = (u) => { try { return fs.statSync(path.join(root, 'public', u)).isFile(); } catch (e) { return false; } };
  const seasons = [];
  for (const s of cfg.seasons || []) {
    if (!/^\d{2}-\d{2}$/.test(s.from || '') || !/^\d{2}-\d{2}$/.test(s.to || '')) continue;
    const map = new Map(), alts = [], skipped = [];
    for (const g of s.groups || []) {
      const pairs = (g.pairs || []).filter((p) => Array.isArray(p) && p.length === 2);
      if (!pairs.length) continue;
      if (!pairs.every(([, to]) => exists(to))) { skipped.push(pairs[0][0]); continue; }
      for (const [from, to] of pairs) map.set(from, to);
      // alt_fr: the same pair as the French page writes it (french-text.js translates the summer alt there).
      for (const pair of [g.alt, g.alt_fr]) if (Array.isArray(pair) && pair.length === 2) alts.push({ from: new Set(pairs.map((p) => p[0])), old: `alt="${escapeAttr(pair[0])}"`, now: `alt="${escapeAttr(pair[1])}"` });
    }
    seasons.push({ name: String(s.name || ''), from: s.from, to: s.to, map, alts, skipped });
  }
  return seasons;
}

// today: a function that gives the Pacific date as 'YYYY-MM-DD' for a moment (the site's todayLocal).
function createSeasonalPhotos({ root = __dirname, data = null, today } = {}) {
  const seasons = load(root, data);
  const seasonFor = (now) => {
    const ymd = String(today ? today(now) : new Date(now).toISOString().slice(0, 10));
    const mmdd = ymd.slice(5, 10);
    return seasons.find((s) => s.map.size && inWindow(mmdd, s.from, s.to)) || null;
  };
  function apply(html, now = new Date()) {
    if (typeof html !== 'string' || html.indexOf('/images/') === -1) return html;
    const s = seasonFor(now);
    if (!s) return html;
    const used = new Set();
    let out = html.replace(IMAGE_URL, (u) => { const to = s.map.get(u); if (!to) return u; used.add(u); return to; });
    // A banner's alt text describes the summer photo: when that photo was swapped, its alt is swapped too.
    for (const a of s.alts) if ([...a.from].some((u) => used.has(u))) out = out.split(a.old).join(a.now);
    return out;
  }
  return { apply, seasonFor, seasons: () => seasons.map((s) => ({ name: s.name, from: s.from, to: s.to, photos: s.map.size, skipped: s.skipped })) };
}

module.exports = { createSeasonalPhotos, inWindow };
