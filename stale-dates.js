'use strict';
// Stale dates (2026-12-04, Dayton: "we need this site to be 100% accurate"). Two jobs, one file, the same file on Okanagan
// Roam and Whistler Roam:
//
// 1. Outdoor facts that end by themselves. data/outdoor-facts.json rows (alerts, cost, parking, season, ...) used to have no
//    end date, so "Closed Nov 16-26 for maintenance" kept showing for ever. A place can now carry
//      "until": "2026-12-04"                      -> its Heads up (alerts) line shows through that day (Pacific), then is gone
//      "until": { "alerts": "2026-12-04", "season": "2027-04-30", "extras:Winter": "2027-03-31" }  -> per field
//    The last day is inclusive, like every other `until` on the site. makeLiveFacts() wraps the facts so every reader (the
//    Good to Know box, the trip planner, search, JSON-LD) sees the same thing with no deploy and no script.
//
// 2. A scan that lists every date-bearing item whose date has passed (collect(), GET /api/admin/stale-dates,
//    scripts/stale-date-scan.js), read only. It never changes a listing. Listings the business manages itself
//    ("Verified by the business") are listed with owner_verified: true so nobody edits their hours or description.

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12 };
const MONTH_RE = '(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sept?(?:ember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';

const tzFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver', year: 'numeric', month: '2-digit', day: '2-digit' });
const pacificToday = (now = new Date()) => tzFmt.format(now);
const isIsoDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;
const iso = (y, m, d) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const lastDayOfMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const addDays = (s, n) => new Date(Date.parse(`${s}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

// ---------- 1. outdoor facts that end by themselves ----------
// `until` of one field of one place: a date string, or null. A bare string applies to the Heads up line (alerts).
function untilOf(facts, field) {
  const u = facts && facts.until;
  if (typeof u === 'string') return field === 'alerts' && isIsoDate(u) ? u : null;
  if (u && typeof u === 'object' && !Array.isArray(u)) return isIsoDate(u[field]) ? u[field] : null;
  return null;
}
const ended = (until, today) => !!until && until < today;
// A copy of one place's facts without what has ended on `today` (the same object when nothing has).
function liveFactsOf(f, today) {
  if (!f || typeof f !== 'object' || !f.until) return f;
  let out = null;
  const drop = (k) => { if (!out) out = { ...f }; delete out[k]; };
  for (const k of Object.keys(f)) {
    if (k === 'until' || k === 'extras' || k === 'extras_until') continue;
    if (ended(untilOf(f, k), today)) drop(k);
  }
  if (Array.isArray(f.extras)) {
    const kept = f.extras.filter((x) => !(x && x.label && ended(untilOf(f, `extras:${x.label}`), today)));
    if (kept.length !== f.extras.length) { if (!out) out = { ...f }; out.extras = kept; }
  }
  return out || f;
}
// The whole facts file as an object that hides ended fields. `now` is injectable (a function) for tests.
function makeLiveFacts(raw, nowFn = () => new Date()) {
  let cacheDay = null; const cache = new Map();
  return new Proxy(raw || {}, {
    get(target, prop, recv) {
      const v = Reflect.get(target, prop, recv);
      if (typeof prop !== 'string' || !v || typeof v !== 'object' || !v.until) return v;
      const today = pacificToday(nowFn());
      if (today !== cacheDay) { cache.clear(); cacheDay = today; }
      if (!cache.has(prop)) cache.set(prop, liveFactsOf(v, today));
      return cache.get(prop);
    },
  });
}

// ---------- 2. the scan ----------
// Every explicit date in a text, as { date: 'YYYY-MM-DD' (the last day it names), year }. Dates with no year ("Nov 1 to Mar 31",
// "Oct 16 to Mar 14") repeat every year, so they are never stale; "Nov 16-26, 2026", "Dec 5, 2026 to Apr 4, 2027" and
// "closed for construction through November 2026" are.
function datesIn(text) {
  const s = String(text || '');
  const found = [];
  const add = (y, m, d) => { if (m >= 1 && m <= 12 && d >= 1 && d <= lastDayOfMonth(y, m)) found.push(iso(y, m, d)); };
  // Month D[-D2 | to [Month2] D2], YYYY  (the year at the end covers both ends)
  const range = new RegExp(`${MONTH_RE}\\.? (\\d{1,2})(?:(?:st|nd|rd|th))?(?:\\s*(?:-|–|—|to|through)\\s*(?:${MONTH_RE}\\.? )?(\\d{1,2}))?,? (20\\d\\d)`, 'gi');
  let m;
  while ((m = range.exec(s))) {
    const y = Number(m[5]);
    const m1 = MONTHS[m[1].toLowerCase()]; const d1 = Number(m[2]);
    add(y, m1, d1);
    if (m[4]) add(y, m[3] ? MONTHS[m[3].toLowerCase()] : m1, Number(m[4]));
  }
  // Month YYYY  (the month's last day)
  const mon = new RegExp(`${MONTH_RE}\\.? (20\\d\\d)\\b`, 'gi');
  while ((m = mon.exec(s))) { const y = Number(m[2]); const mm = MONTHS[m[1].toLowerCase()]; add(y, mm, lastDayOfMonth(y, mm)); }
  // ISO dates
  for (const x of s.match(/\b20\d\d-\d{2}-\d{2}\b/g) || []) if (isIsoDate(x)) found.push(x);
  // Month D without a year, directly followed by ", YYYY" is handled above; a 4-digit year alone in "(2025 season" / "2025 rate"
  const years = [...s.matchAll(/\b(20\d\d)\b(?!-\d)/g)].map((y) => Number(y[1]));
  return { dates: found.sort(), latest: found.length ? found.sort()[found.length - 1] : null, years };
}
const URGENT_RE = /\b(closed|closure|clos(?:es|ing)|reopen|re-open|reopens|reopening|opens|opening|until|through|construction|maintenance|washed out|waiting for snow|not yet|moved to|postpone|cancel|detour|damaged|no access|out of service|temporar)/i;
const RELATIVE_RE = /\b(this (?:winter|summer|fall|autumn|spring|season|year|weekend|month)|next (?:winter|summer|fall|spring|month|year)|right now|currently|for now|at the moment|as of (?:now|today)|tonight|coming soon|new for 20\d\d)\b/i;
const AS_OF_RE = /\b(?:as of|posted|seen|checked|since|from)\b/i;

const hasTable = (db, t) => { try { return !!db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t); } catch (e) { return false; } };
const hasCol = (db, t, c) => { try { return db.prepare(`PRAGMA table_info(${t})`).all().some((x) => x.name === c); } catch (e) { return false; } };
const clip = (s, n = 220) => { const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

// Is a free-text value stale on `today`? -> { why, date, severity } or null.
// severity: 'high' = it says something is closed / reopening / limited and the date has gone by; 'low' = a past date in a
// description of history ("passes ran May 11 to Oct 25, 2026"), a relative phrase, or a last-year price.
const STAMP_RE = new RegExp(`(?:(?:as of|checked|posted|seen|noticed?(?: on site)?|advisory|notice|since|from)[ ,:]*(?:BC Parks |on |the )?|\\()${MONTH_RE}\\.? \\d{1,2},? 20\\d\\d\\)?`, 'gi');
function stripStamps(s, into = []) { return String(s).replace(STAMP_RE, (m) => { const d = datesIn(m).latest; if (d) into.push(d); return ' '; }); }
const HISTORY_RE = /\b(ran|was needed|were needed|reopened|opened in|none needed after)\b/i; // past tense: a fact about last season, not a notice
const STAMP_DAYS = 21; // a status "as of" a date is only a fact about that day; older than this it is shown as needing a re-check
function staleText(text, today, { alwaysUrgent = false } = {}) {
  const s = String(text || '');
  if (!s) return null;
  // "(as of Nov 30, 2026)", "(notice on site Nov 2, 2026)", "since Aug 21, 2026": when the status was seen, not when it ends
  const stamps = [];
  const bare = stripStamps(s, stamps);
  const { latest, years } = datesIn(bare);
  const thisYear = Number(today.slice(0, 4));
  const urgent = alwaysUrgent || URGENT_RE.test(s);
  if (latest && latest < today) return !urgent && HISTORY_RE.test(s) ? null : { why: `names ${latest}, which has passed`, date: latest, severity: urgent ? 'high' : 'low' };
  if (!latest && stamps.length) {
    const newest = stamps.sort()[stamps.length - 1];
    const age = daysBetween(newest, today);
    if (age > STAMP_DAYS) return { why: `status as of ${newest} is ${age} days old: re-check it`, date: newest, severity: urgent ? 'high' : 'low' };
  }
  if (!latest && !stamps.length && years.length && Math.max(...years) === thisYear - 1 && /\b(season|rates?|prices?|fees?|dates?|passes|hours|schedule)\b/i.test(s)) return { why: `only gives last year's (${Math.max(...years)}) dates or prices`, date: null, severity: 'low' };
  if (RELATIVE_RE.test(s)) return { why: `says "${(s.match(RELATIVE_RE) || [''])[0]}", which goes out of date`, date: null, severity: 'low' };
  return null;
}

// collect(db, { site, today, outdoorFacts, claimedIds, dataDir, fs, path }) -> { site, today, counts, items: [...] }
// item: { kind, severity, venue_id, name, url, field, text, date, why, auto, action, owner_verified }
//   auto: true  = the site already hides it (or the sweep removes it) by itself; listed so the data can be tidied
//   auto: false = it is still showing today and needs a human (or a script) to fix it
function collect(db, opts = {}) {
  const today = opts.today || pacificToday();
  const claimed = opts.claimedIds || new Set();
  const siteBase = opts.siteBase || '';
  const items = [];
  const venueCache = new Map();
  const venue = (id) => {
    if (!venueCache.has(id)) { let v = null; try { v = db.prepare('SELECT id, name, slug, region, type, hours_source FROM venues WHERE id = ?').get(id) || null; } catch (e) { v = null; } venueCache.set(id, v); }
    return venueCache.get(id);
  };
  const push = (o) => {
    const v = o.venue_id != null ? venue(o.venue_id) : null;
    const owner = !!(v && (claimed.has(v.id) || v.hours_source === 'venue_owner'));
    items.push({ kind: o.kind, severity: o.severity || 'high', venue_id: o.venue_id == null ? null : o.venue_id, name: v ? v.name : (o.name || null),
      url: o.url || (v && v.slug && v.region && siteBase ? `${siteBase}/${v.region}/${v.type === 'outdoor' ? 'outdoors' : v.type}/${v.slug}` : null),
      field: o.field || null, text: clip(o.text), date: o.date || null, why: o.why, auto: !!o.auto, action: o.action, owner_verified: owner });
  };

  // a. outdoor facts (raw file: the scan has to see what the live proxy hides)
  const facts = opts.outdoorFacts || {};
  for (const [id, f] of Object.entries(facts)) {
    if (!f || typeof f !== 'object') continue;
    const vid = Number(id);
    const fields = [...['alerts', 'cost', 'parking', 'dogs', 'washrooms', 'accessibility', 'season', 'time_needed'].map((k) => [k, f[k]]),
      ...(Array.isArray(f.extras) ? f.extras.filter((x) => x && x.label).map((x) => [`extras:${x.label}`, x.text]) : [])];
    for (const [k, text] of fields) {
      if (!text) continue;
      const until = untilOf(f, k);
      if (until) {
        if (until < today) push({ kind: 'outdoor_fact_ended', severity: 'low', venue_id: vid, field: k, text, date: until, why: `until ${until} has passed`, auto: true, action: 'already hidden on the site; delete the line from data/outdoor-facts.json' });
        continue; // has an end date: it takes care of itself
      }
      const st = staleText(text, today, { alwaysUrgent: k === 'alerts' });
      if (st) push({ kind: 'outdoor_fact', severity: st.severity, venue_id: vid, field: k, text, date: st.date, why: st.why, auto: false, action: k === 'alerts' ? 'remove it, or give it an "until" date' : 'rewrite without the dated part, or give it an "until" date' });
      else if (k === 'alerts' && f.checked_at) {
        const c = datesIn(f.checked_at).latest;
        if (c && daysBetween(c, today) > 30) push({ kind: 'outdoor_fact', severity: 'low', venue_id: vid, field: k, text, date: c, why: `Heads up line with no end date, last checked ${c}`, auto: false, action: 're-check the operator page; give it an "until" date or remove it' });
      }
    }
  }

  // b. venue descriptions and happy hour text
  if (hasTable(db, 'venues')) {
    const cols = ['description', 'description_fr', 'happy_hour_times', 'happy_hour_deals', 'happy_hour_deals_fr'].filter((c) => hasCol(db, 'venues', c));
    if (cols.length) {
      let rows = [];
      try { rows = db.prepare(`SELECT id, ${cols.join(', ')} FROM venues WHERE redirect_to IS NULL`).all(); } catch (e) { rows = []; }
      for (const r of rows) for (const c of cols) {
        const st = staleText(r[c], today);
        if (st) push({ kind: c.startsWith('happy_hour') ? 'happy_hour_text' : 'venue_description', severity: st.severity, venue_id: r.id, field: c, text: r[c], date: st.date, why: st.why, auto: false, action: 'rewrite without the dated part (owner-verified listings: tell the owner, do not edit)' });
      }
    }
  }

  // c. "Plan your visit" rows
  if (hasTable(db, 'venue_visit_info')) {
    let boxes = [];
    try { boxes = db.prepare('SELECT venue_id, info FROM venue_visit_info').all(); } catch (e) { boxes = []; }
    for (const b of boxes) {
      let info = null;
      try { info = JSON.parse(b.info); } catch (e) { continue; }
      for (const row of (info && info.rows) || []) {
        if (!row || !row.text) continue;
        if (row.until) {
          if (row.until < today) push({ kind: 'visit_row_ended', severity: 'high', venue_id: b.venue_id, field: row.label, text: row.text, date: row.until, why: `until ${row.until} has passed but the row is still stored (the 5-minute sweep removes it)`, auto: true, action: 'check that the expiry sweep is running' });
          continue;
        }
        const st = staleText(`${row.label || ''}: ${row.text}`, today);
        if (st) push({ kind: 'visit_row', severity: st.severity, venue_id: b.venue_id, field: row.label, text: row.text, date: st.date, why: st.why, auto: false, action: 'remove the row or set an until date (POST /admin/set-visit-info)' });
      }
    }
  }

  // d. season notices
  if (hasTable(db, 'venue_seasons')) {
    let rows = [];
    try { rows = db.prepare('SELECT * FROM venue_seasons WHERE superseded_at IS NULL').all(); } catch (e) { rows = []; }
    for (const s of rows) {
      const seen = s.checked_at ? String(s.checked_at).slice(0, 10) : null;
      if (s.status === 'open_until' && s.until_date && s.until_date < today) push({ kind: 'season', severity: 'low', venue_id: s.venue_id, field: 'open_until', text: `open until ${s.until_date}`, date: s.until_date, why: 'last day of the season has passed (the notice stops showing by itself)', auto: true, action: 'confirm the new season dates, or leave it closed' });
      if (s.status === 'closed' && s.reopens_date && s.reopens_date < today) push({ kind: 'season', severity: 'high', venue_id: s.venue_id, field: 'closed', text: `closed, reopens ${s.reopens_date}`, date: s.reopens_date, why: `reopening date ${s.reopens_date} has passed; the site shows "Reopening" for a few days, then nothing`, auto: true, action: 'confirm it reopened and set its hours' });
      if (s.status === 'closed' && !s.reopens_date && seen && daysBetween(seen, today) > 60) push({ kind: 'season', severity: 'low', venue_id: s.venue_id, field: 'closed', text: `closed, no reopening date (checked ${seen})`, date: seen, why: `closed with no reopening date, last checked ${daysBetween(seen, today)} days ago`, auto: false, action: 're-check the venue and add the reopening date' });
    }
  }

  // e. hours: temporary hours, closures, one-day / dated hours
  if (hasTable(db, 'venue_hours_extra')) {
    const dh = hasCol(db, 'venue_hours_extra', 'date_hours');
    const th = hasCol(db, 'venue_hours_extra', 'temp_hours');
    let rows = [];
    try { rows = db.prepare(`SELECT venue_id, closures, ${dh ? 'date_hours' : 'NULL AS date_hours'}, ${th ? 'temp_hours' : 'NULL AS temp_hours'} FROM venue_hours_extra`).all(); } catch (e) { rows = []; }
    const parse = (j) => { try { const x = JSON.parse(j); return Array.isArray(x) ? x : []; } catch (e) { return []; } };
    for (const r of rows) {
      for (const c of parse(r.closures)) {
        const to = c.to || null;
        if (!to) { const from = c.from || null; if (from && daysBetween(from, today) > 45) push({ kind: 'closure', severity: 'high', venue_id: r.venue_id, field: 'closure (open-ended)', text: `${c.note || 'closed'} (since ${from})`, date: from, why: `open-ended closure, ${daysBetween(from, today)} days old`, auto: false, action: 're-check that it is still closed' }); continue; }
        if (to < today) push({ kind: 'closure_past', severity: 'low', venue_id: r.venue_id, field: 'closure', text: `${c.note || 'closed'} ${c.from || ''} to ${to}`, date: to, why: 'closure is over (never shown after its last day)', auto: true, action: 'none needed; tidy when convenient' });
      }
      for (const d of parse(r.date_hours)) if ((d.to || d.from) && (d.to || d.from) < today) push({ kind: 'date_hours_past', severity: 'low', venue_id: r.venue_id, field: 'dated hours', text: `${d.from}${d.to && d.to !== d.from ? ` to ${d.to}` : ''}: ${JSON.stringify(d.hours)} ${d.note || ''}`, date: d.to || d.from, why: 'dated hours are over (only ever read for their own dates)', auto: true, action: 'none needed; tidy when convenient' });
      if (r.temp_hours) { let t = null; try { t = JSON.parse(r.temp_hours); } catch (e) { t = null; } if (t && t.until && t.until < today) push({ kind: 'temp_hours', severity: 'high', venue_id: r.venue_id, field: 'temporary hours', text: `until ${t.until}`, date: t.until, why: 'temporary hours should have reverted', auto: true, action: 'check that the expiry sweep is running' }); }
    }
  }

  // f. advisories (collection notes)
  if (hasTable(db, 'collection_items') && hasCol(db, 'collection_items', 'until_date')) {
    let rows = [];
    try { rows = db.prepare(`SELECT ci.content_id AS id, c.kind AS kind, ci.note AS note, ci.until_date AS until FROM collection_items ci JOIN collections c ON c.id = ci.collection_id WHERE ci.content_type = 'venue'`).all(); } catch (e) { rows = []; }
    for (const r of rows) {
      if (r.until) { if (r.until < today) push({ kind: 'advisory_ended', severity: 'high', venue_id: r.id, field: r.kind, text: r.note, date: r.until, why: `until ${r.until} has passed but the advisory is still stored`, auto: true, action: 'check that the expiry sweep is running' }); continue; }
      const st = staleText(r.note, today, { alwaysUrgent: true });
      if (st && st.date) push({ kind: 'advisory', severity: 'high', venue_id: r.id, field: r.kind, text: r.note, date: st.date, why: st.why, auto: false, action: 'remove it (POST /admin/collection-membership remove) or set an until date' });
    }
  }

  // g. events
  if (hasTable(db, 'events')) {
    let rows = [];
    try {
      rows = db.prepare(`SELECT e.id, e.name, e.region, e.slug, e.start_datetime, e.end_datetime, e.status,
        (SELECT COUNT(*) FROM event_occurrences o WHERE o.event_id = e.id) AS occ,
        (SELECT COUNT(*) FROM event_occurrences o WHERE o.event_id = e.id AND o.status = 'scheduled' AND o.end_date >= ?) AS upcoming
        FROM events e WHERE e.status = 'scheduled'`).all(today);
    } catch (e) { rows = []; }
    let archived = 0;
    for (const e of rows) {
      const end = String(e.end_datetime || e.start_datetime || '').slice(0, 10);
      if (e.occ > 0 ? e.upcoming === 0 : (end && end < today)) {
        archived++;
        if (archived <= 25) push({ kind: 'event_over', severity: 'low', venue_id: null, name: e.name, url: siteBase ? `${siteBase}/events/${e.region}/${e.slug}` : null, field: 'event', text: `${e.name} (ended ${end || 'earlier'})`, date: end || null, why: 'event is over: not listed as upcoming (listings only show dates that have not ended)', auto: true, action: 'none needed' });
      }
    }
    if (archived > 25) items.push({ kind: 'event_over', severity: 'low', venue_id: null, name: null, url: null, field: 'event', text: `... and ${archived - 25} more ended events (not listed)`, date: null, why: 'ended events are not shown as upcoming', auto: true, action: 'none needed', owner_verified: false });
  }

  // h. guides and town pages (static text)
  if (opts.fs && opts.path && opts.dataDir) {
    for (const sub of ['guides', 'towns']) {
      const dir = opts.path.join(opts.dataDir, sub);
      let names = [];
      try { names = opts.fs.readdirSync(dir).filter((n) => n.endsWith('.json')); } catch (e) { names = []; }
      for (const n of names) {
        let txt = '';
        try { txt = opts.fs.readFileSync(opts.path.join(dir, n), 'utf8'); } catch (e) { continue; }
        let obj = null; try { obj = JSON.parse(txt); } catch (e) { continue; }
        const strings = [];
        (function walk(x, key) { if (typeof x === 'string') { if (!/^(?:https?:|\/|[a-z0-9-]+$)/i.test(x) && !/(?:^|_)(?:published|modified|updated|checked|date)/.test(key || '')) strings.push(x); } else if (Array.isArray(x)) x.forEach((y) => walk(y, key)); else if (x && typeof x === 'object') Object.entries(x).forEach(([k, y]) => walk(y, k)); })(obj, '');
        for (const s of strings) {
          const st = staleText(s, today);
          if (st) push({ kind: 'page_text', severity: st.severity, venue_id: null, name: `${sub}/${n}`, field: sub, text: s, date: st.date, why: st.why, auto: false, action: `edit data/${sub}/${n}` });
        }
      }
    }
  }

  const order = { high: 0, low: 1 };
  items.sort((a, b) => (a.auto === b.auto ? 0 : a.auto ? 1 : -1) || order[a.severity] - order[b.severity] || String(a.kind).localeCompare(String(b.kind)) || (a.venue_id || 0) - (b.venue_id || 0));
  const counts = { total: items.length, needs_action: items.filter((i) => !i.auto).length, needs_action_high: items.filter((i) => !i.auto && i.severity === 'high').length, auto_handled: items.filter((i) => i.auto).length, owner_verified: items.filter((i) => i.owner_verified).length };
  return { site: opts.site || null, today, counts, items };
}

module.exports = { stripStamps, pacificToday, untilOf, liveFactsOf, makeLiveFacts, datesIn, staleText, collect, isIsoDate };
