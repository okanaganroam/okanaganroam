'use strict';
// Owner dashboard, Freshness (2026-12-03): how old the last check is on every listing with hours, and which events still
// need their date confirmed. Read only: it never changes a listing. The same file runs on Okanagan Roam and Whistler Roam;
// each site serves its own report at GET /api/admin/freshness (admin token) and the Okanagan page shows both side by side.
// Listings the business manages itself ("Verified by the business") are only counted, never listed: their hours are theirs.
// "Most visited" = business page views from venue_event_counts (name 'venue_view') over the last 90 days, ties broken by
// link clicks (outbound_click:*).

const OPEN_NOW_DAYS = 180; // same window as OPEN_NOW_MAX_CHECK_AGE_DAYS.food_drink in server.js
const VIEW_DAYS = 90;
const LIST_LIMIT = 150;
const EVENT_LIMIT = 100;
const EVENT_STALE_DAYS = 30;

const DAY = 86400000;
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s) && !Number.isNaN(Date.parse(s.slice(0, 10)));
const dayNum = (s) => Math.round(Date.parse(s.slice(0, 10)) / DAY);
const pacificDay = (d) => new Date(d.getTime() - 8 * 3600000).toISOString().slice(0, 10);

const tableExists = (db, name) => { try { return !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(name); } catch (e) { return false; } };
const hasCol = (db, table, col) => { try { return db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === col); } catch (e) { return false; } };

// -> { age: whole days or null (never / unreadable / in the future), band }
function ageBand(checkedAt, today) {
  if (!isDate(checkedAt)) return { age: null, band: 'never' };
  const age = dayNum(today) - dayNum(checkedAt);
  if (age < 0) return { age: null, band: 'never' };
  const band = age <= 30 ? 'fresh' : age <= 90 ? 'over30' : age <= 180 ? 'over90' : 'over180';
  return { age, band };
}

const BANDS = ['never', 'over180', 'over90', 'over30', 'fresh'];
const emptyBands = () => ({ never: 0, over180: 0, over90: 0, over30: 0, fresh: 0 });

function venuesPart(db, { today, claimedIds, foodDrinkTypes, sinceDay }) {
  const hasHH = hasCol(db, 'venues', 'happy_hour_checked_at') && hasCol(db, 'venues', 'happy_hour_times');
  const rows = db.prepare(`SELECT id, name, region, type, slug, hours_source, hours_checked_at, happy_hour,
      ${hasHH ? 'happy_hour_times, happy_hour_checked_at' : 'NULL AS happy_hour_times, NULL AS happy_hour_checked_at'}
    FROM venues WHERE redirect_to IS NULL AND hours IS NOT NULL AND TRIM(hours) <> '' AND TRIM(hours) <> 'null'`).all();

  const views = new Map(); const clicks = new Map();
  if (tableExists(db, 'venue_event_counts')) {
    for (const r of db.prepare('SELECT venue_id, name, SUM(n) AS n FROM venue_event_counts WHERE day >= ? GROUP BY venue_id, name').all(sinceDay)) {
      if (r.name === 'venue_view') views.set(r.venue_id, r.n);
      else if (String(r.name).startsWith('outbound_click')) clicks.set(r.venue_id, (clicks.get(r.venue_id) || 0) + r.n);
    }
  }

  const bands = emptyBands(); const happyBands = emptyBands();
  const list = []; let ownerManaged = 0; let openNowStale = 0;
  for (const v of rows) {
    if (claimedIds.has(v.id) || v.hours_source === 'venue_owner') { ownerManaged += 1; continue; }
    const h = ageBand(v.hours_checked_at, today);
    bands[h.band] += 1;
    const hasHappy = !!(v.happy_hour_times || v.happy_hour);
    const hh = hasHappy ? ageBand(v.happy_hour_checked_at, today) : null;
    if (hh) happyBands[hh.band] += 1;
    const food = foodDrinkTypes.has(v.type);
    const openNowOut = food && (h.band === 'never' || h.age > OPEN_NOW_DAYS);
    if (openNowOut) openNowStale += 1;
    list.push({
      id: v.id, name: v.name, region: v.region, type: v.type, slug: v.slug || null,
      views: views.get(v.id) || 0, clicks: clicks.get(v.id) || 0,
      hours_age: h.age, hours_band: h.band, hours_source: v.hours_source || null,
      happy_age: hh ? hh.age : null, happy_band: hh ? hh.band : null,
      open_now_blocked: openNowOut,
    });
  }
  // Only places that need a look are worth a row: never checked or older than 30 days; most visited first.
  const needs = list.filter((v) => v.hours_band !== 'fresh' || (v.happy_band && v.happy_band !== 'fresh'));
  needs.sort((a, b) => (b.views - a.views) || (b.clicks - a.clicks) || ((b.hours_age == null ? 9999 : b.hours_age) - (a.hours_age == null ? 9999 : a.hours_age)) || a.name.localeCompare(b.name));
  return { bands, happy_bands: happyBands, total: list.length, owner_managed: ownerManaged, open_now_blocked: openNowStale, needs_check: needs.length, list: needs.slice(0, LIST_LIMIT) };
}

function eventsPart(db, { today }) {
  if (!tableExists(db, 'events')) return null;
  const cols = ['status', 'source_checked_at', 'event_confidence'].every((c) => hasCol(db, 'events', c));
  if (!cols) return null;
  const occ = tableExists(db, 'event_occurrences');
  // Last day an event still runs: the latest scheduled occurrence, else its own end/start date.
  const rows = db.prepare(`SELECT e.id, e.name, e.region, e.slug, e.status, e.event_confidence, e.source_checked_at, e.recurrence_rule,
      substr(e.start_datetime, 1, 10) AS start_day,
      COALESCE(${occ ? "(SELECT MAX(o.end_date) FROM event_occurrences o WHERE o.event_id = e.id AND o.status = 'scheduled')," : ''} substr(COALESCE(e.end_datetime, e.start_datetime), 1, 10)) AS last_day,
      ${occ ? "(SELECT MIN(o.start_date) FROM event_occurrences o WHERE o.event_id = e.id AND o.status = 'scheduled' AND o.end_date >= ?)" : 'NULL'} AS next_day
    FROM events e WHERE COALESCE(e.status, 'scheduled') = 'scheduled'`).all(...(occ ? [today] : []));
  const unconfirmed = []; const passed = []; let upcoming = 0;
  for (const e of rows) {
    const last = e.last_day;
    if (!isDate(last)) continue;
    if (last < today && !e.recurrence_rule) {
      passed.push({ id: e.id, name: e.name, region: e.region, slug: e.slug, ended: last, days_ago: dayNum(today) - dayNum(last) });
      continue;
    }
    upcoming += 1;
    const c = ageBand(e.source_checked_at, today);
    if (c.band === 'never' || c.age > EVENT_STALE_DAYS) {
      const next = e.next_day || (e.start_day >= today ? e.start_day : today);
      unconfirmed.push({ id: e.id, name: e.name, region: e.region, slug: e.slug, next_day: next < today ? today : next, on_now: next <= today, until: last, checked_age: c.age, confidence: e.event_confidence || null });
    }
  }
  unconfirmed.sort((a, b) => String(a.next_day).localeCompare(String(b.next_day)) || a.name.localeCompare(b.name));
  passed.sort((a, b) => a.days_ago - b.days_ago);
  return { upcoming, stale_days: EVENT_STALE_DAYS, unconfirmed_count: unconfirmed.length, unconfirmed: unconfirmed.slice(0, EVENT_LIMIT), passed_count: passed.length, passed: passed.slice(0, EVENT_LIMIT) };
}

// db: this site's database. claimedIds: Set of venue ids the business manages (server.js claimedVenueIds()).
// foodDrinkTypes: Set of venue types the Open Now window applies to.
function collect(db, { site = 'site', now = new Date(), claimedIds = new Set(), foodDrinkTypes = new Set() } = {}) {
  const today = pacificDay(now);
  const sinceDay = pacificDay(new Date(now.getTime() - (VIEW_DAYS - 1) * DAY));
  const out = { site, generated_at: now.toISOString(), today, open_now_days: OPEN_NOW_DAYS, view_days: VIEW_DAYS, ranked_by: `business page views in the last ${VIEW_DAYS} days, then link clicks` };
  try { out.venues = venuesPart(db, { today, claimedIds, foodDrinkTypes, sinceDay }); } catch (e) { out.venues = null; out.venues_error = 'Could not read the listings.'; }
  try { out.events = eventsPart(db, { today }); } catch (e) { out.events = null; }
  // "Could not confirm": no site records a "looked, found nothing" result yet (research findings arrive as review items), so this stays empty on purpose.
  out.could_not_confirm = null;
  return out;
}

module.exports = { collect, ageBand, BANDS, OPEN_NOW_DAYS };
