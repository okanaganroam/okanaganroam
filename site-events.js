'use strict';
// Site event counts (2026-11-05): how often features are used, counted on our own server so the owner dashboard can show
// Roam Now (the map), Build My Trip and the rest without Google. Counts only: a day, an event name from the fixed list
// below, and a number. No visitor id, no IP, no search words, no venue, no location, nothing a person typed.
const { isBot, isInternal, dayOf, enabled: demandEnabled } = require('./trip-demand');
const tripFunnel = require('./trip-funnel');
const commissions = require('./commissions');

// Event names the pages already send to Google Analytics, plus page_view:<key> for a few key pages.
const EVENTS = new Set([
  'open_map', 'map_near_me', 'map_filter', 'map_search', 'map_search_empty', 'map_voice_search', 'map_pin', 'map_directions',
  'map_share', 'map_arrived', 'map_outside', 'nearby_click',
  'build_my_trip_click', 'trip_plan_start', 'trip_plan_complete', 'trip_plan_regenerate', 'trip_share', 'add_whole_trip',
  // Build My Trip "Book my trip" (2026-11-20): the step-through started, and every booking done or skipped.
  'book_trip_start', 'book_trip_complete',
  'open_my_trip', 'add_to_trip', 'remove_from_trip', 'shared_trip_view', 'shared_trip_save', 'shared_trip_cta_click',
  'hotel_page_click', 'bio_link_click', 'listing_submit', 'outbound_click', 'search',
  'portal_login_click_menu', 'portal_login_click_venue_page', 'portal_login_click_footer', 'portal_login_click_other', 'portal_claim_click',
  'portal_badge_copy',
  // Which Roam Now filter was turned on (fixed keys; the map sends these when a filter goes on).
  'map_filter:open', 'map_filter:top', 'map_filter:drinks', 'map_filter:food', 'map_filter:coffee', 'map_filter:wine', 'map_filter:beach', 'map_filter:outdoor', 'map_filter:golf', 'map_filter:do', 'map_filter:indoor', 'map_filter:patio', 'map_filter:dogs', 'map_filter:happy', 'map_filter:specials', 'map_filter:nights', 'map_filter:music', 'map_filter:lake', 'map_filter:kids', 'map_filter:veg', 'map_filter:vegan', 'map_filter:gf', 'map_filter:late', 'map_filter:early', 'map_filter:groups', 'map_filter:sports', 'map_filter:nonalc', 'map_filter:free',
  'page_view:home', 'page_view:map', 'page_view:trip', 'page_view:whats_on', 'page_view:browse', 'page_view:hidden_gems',
  // Build My Trip funnel (2026-11-21, trip-funnel.js): bmt:<v4|v3>:<step>, :book:<kind>, :share:<method>.
  ...tripFunnel.NAMES,
  // Commission links (2026-11-21, commissions.js): commission:<program>:<kind of page>, one per tap.
  ...commissions.NAMES,
]);

// Counted by their own page code (roamCount), not through the site-wide list, so pages without them stay unchanged:
// the "Book my trip" steps ship only with Build My Trip's places to stay (TRIP_STAYS / ?stays=1).
// The Build My Trip funnel names too: only the planner page sends them (trip-funnel.js clientScript).
// The commission-link counts too: one small script in the analytics head sends them (commissions.js clientJs).
const SELF_COUNTED = ['book_trip_start', 'book_trip_complete', ...tripFunnel.NAMES, ...commissions.NAMES];

// Editor's Picks taps (2026-11-30, Dayton: how many people click the picks on the homepage). One count per real tap on a pick
// card, named editors_pick:<venue id>; only ids in data/editors-picks.json are accepted (the file is re-read when it changes).
// Counts only: no visitor id, no IP, nothing typed.
const fs = require('fs');
const path = require('path');
const PICKS_FILE = path.join(__dirname, 'data', 'editors-picks.json');
let picksCache = { mtime: 0, ids: new Set() };
function editorsPickIds() {
  try {
    const m = fs.statSync(PICKS_FILE).mtimeMs;
    if (m !== picksCache.mtime) {
      const d = JSON.parse(fs.readFileSync(PICKS_FILE, 'utf8'));
      picksCache = { mtime: m, ids: new Set((d.picks || []).map((p) => Number(p.id)).filter((n) => Number.isInteger(n) && n > 0)) };
    }
  } catch (e) { /* no file: no picks counted */ }
  return picksCache.ids;
}
function isEditorsPickName(name) {
  const m = /^editors_pick:(\d{1,9})$/.exec(String(name || ''));
  return !!m && editorsPickIds().has(Number(m[1]));
}
// The page script (in every page's analytics head right after the commission script): a real tap on a link marked
// data-pick-id sends editors_pick:<id>. The server keeps it only when the id is one of the current picks.
function editorsPickClientJs() {
  return `  // Editor's Picks taps (2026-11-30, site-events.js): one count per tap on a pick card on the homepage. Counts only.
  (function(){
    document.addEventListener('click', function(e){
      try {
        if (!e.isTrusted || !e.target || !e.target.closest) return;
        var a = e.target.closest('a[data-pick-id]'); if (!a) return;
        var id = String(a.getAttribute('data-pick-id') || '');
        if (/^[0-9]{1,9}$/.test(id)) roamCount('editors_pick:' + id);
      } catch (err) { /* counting must never break the site */ }
    }, true);
  })();`;
}

const RATE_PER_HOUR = 400;
const hits = new Map();
function rateLimited(ip, now = Date.now()) {
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3600000);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) for (const [k, times] of hits) if (!times.some((t) => now - t < 3600000)) hits.delete(k);
  return recent.length > RATE_PER_HOUR;
}

function createCounter(db) {
  const up = db.prepare('INSERT INTO site_event_counts (day, name, n) VALUES (?, ?, 1) ON CONFLICT(day, name) DO UPDATE SET n = n + 1');
  function record(req, name, ip, now = new Date()) {
    if (!demandEnabled() || !(EVENTS.has(name) || isEditorsPickName(name)) || isBot(req) || isInternal(req) || rateLimited(ip)) return false;
    up.run(dayOf(now), name);
    return true;
  }
  function summary(days = 30, now = new Date()) {
    const since = dayOf(new Date(now.getTime() - (days - 1) * 86400000));
    const rows = db.prepare('SELECT day, name, n FROM site_event_counts WHERE day >= ?').all(since);
    const totals = {};
    const perDay = {};
    for (const r of rows) { totals[r.name] = (totals[r.name] || 0) + r.n; (perDay[r.name] = perDay[r.name] || new Map()).set(r.day, r.n); }
    return { totals, perDay };
  }
  return { record, summary };
}

module.exports = { EVENTS, SELF_COUNTED, editorsPickIds, isEditorsPickName, editorsPickClientJs, createCounter, rateLimited, RATE_PER_HOUR };
