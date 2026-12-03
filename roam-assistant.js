'use strict';
// Roam assistant connection (2026-12-03, Dayton: "build the roam connection"). A small MCP server at POST /mcp/assistant
// for Grok Bot (or any MCP client) so it can look things up and do the few safe jobs Dayton handed over, WITHOUT the
// admin key:
//   read:  search listings, read one listing, upcoming events, what's waiting in /admin/review
//   write: approve an owner update / owner photo / event submission (the same code as the Approve button), add a
//          temporary closure notice (not on businesses that manage their own listing), and leave a suggested fix for
//          Dayton (it shows on /admin/review under "Assistant suggestions"; nothing on the site changes).
// It never rejects (that emails owners), never deletes, never touches hours, descriptions or prices, and never sees
// anyone's email address. Every call is logged in assistant_actions; writes have a daily cap.
// Off unless ROAM_ASSISTANT_TOKEN is set (its own key: rotating it never touches the admin key). Unset it to switch off.
//
// MCP: Streamable HTTP, JSON responses only (no SSE, no sessions), JSON-RPC 2.0. Methods: initialize, ping,
// tools/list, tools/call; notifications get 202.

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const DAILY_CAPS = { approve_review_item: 40, add_closure_notice: 10, suggest_fix: 150, make_post: 60 };
const RATE_PER_MINUTE = 120;
const MAX_BODY = 64 * 1024;

function ensureTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS assistant_actions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tool TEXT NOT NULL,
      args TEXT,
      ok INTEGER NOT NULL DEFAULT 1,
      summary TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_assistant_actions_created ON assistant_actions(created_at);
    CREATE TABLE IF NOT EXISTS assistant_suggestions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done', 'dismissed')),
      target_kind TEXT NOT NULL CHECK (target_kind IN ('venue', 'event', 'other')),
      target_id INTEGER,
      field TEXT NOT NULL,
      current_value TEXT,
      suggested_value TEXT NOT NULL,
      source_url TEXT NOT NULL,
      note TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      decided_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_assistant_suggestions_status ON assistant_suggestions(status);
  `);
}

const str = (v, max) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
const isHttpsUrl = (u) => { try { return new URL(u).protocol === 'https:'; } catch (e) { return false; } };
const isDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(`${d}T12:00:00Z`));
const dayNum = (d) => Math.round(Date.parse(`${d}T12:00:00Z`) / 86400000);

const TOOLS = [
  {
    name: 'site_info',
    description: 'Which site this is, today\'s local date, and how many writes are left today. Call this first.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'search_listings',
    description: 'Find listings (restaurants, wineries, activities, shops...) by name. Returns id, name, town, kind, address, phone, website and page URL.',
    inputSchema: { type: 'object', properties: {
      query: { type: 'string', description: 'Part of the business name (2+ characters).' },
      town: { type: 'string', description: 'Optional town slug, e.g. "kelowna", "penticton", "whistler".' },
      limit: { type: 'integer', minimum: 1, maximum: 25 },
    }, required: ['query'], additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'get_listing',
    description: 'One listing in full: hours, closures, links, description, and owner_verified (true = the business manages this listing; never suggest changes to its hours or description).',
    inputSchema: { type: 'object', properties: { id: { type: 'integer', minimum: 1 } }, required: ['id'], additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'list_events',
    description: 'Events on the site\'s What\'s On between two dates (default: today to 6 weeks out). Use it to check a new event is not already listed.',
    inputSchema: { type: 'object', properties: {
      from: { type: 'string', description: 'YYYY-MM-DD' }, to: { type: 'string', description: 'YYYY-MM-DD' },
      query: { type: 'string', description: 'Optional words in the event name.' },
      town: { type: 'string' }, limit: { type: 'integer', minimum: 1, maximum: 100 },
    }, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'review_queue',
    description: 'What is waiting in the review queue: owner updates, owner photos and event submissions in full (you may approve these if they look right), plus counts of the kinds only Dayton handles (new venues, claims, menus, visitor tips).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'approve_review_item',
    description: 'Approve ONE waiting item, exactly like Dayton pressing Approve: kind "change" (an owner\'s own update to their listing), "photo" (an owner\'s photo) or "event" (an event submission). Only approve when it is plausible and real: changes make sense for that business; the photo shows the place; the event has a real organizer, date and place, is not spam and not already listed (if the site says it may be a duplicate, leave it for Dayton). Approving emails the owner/organizer that it is live. You cannot reject; leave anything doubtful for Dayton.',
    inputSchema: { type: 'object', properties: {
      kind: { type: 'string', enum: ['change', 'photo', 'event'] },
      id: { type: 'integer', minimum: 1 },
      checked: { type: 'string', description: 'What you checked before approving (one or two sentences, with the source link for events).' },
    }, required: ['kind', 'id', 'checked'], additionalProperties: false },
    annotations: { destructiveHint: false, idempotentHint: true },
  },
  {
    name: 'add_closure_notice',
    description: 'Add a temporary "closed" notice to a listing (e.g. closed for renovations Dec 8-12, closed for a private event, holiday closure). Up to 92 days. Refused for businesses that manage their own listing, and when it would overlap a notice already there. Needs the business\'s own announcement as source_url. Not for permanent closures or season changes: use suggest_fix for those.',
    inputSchema: { type: 'object', properties: {
      venue_id: { type: 'integer', minimum: 1 },
      from: { type: 'string', description: 'First closed day, YYYY-MM-DD.' },
      to: { type: 'string', description: 'Last closed day, YYYY-MM-DD (same as from for one day).' },
      note: { type: 'string', description: 'Short reason shown on the page, e.g. "Closed for renovations". No < > & or brackets.' },
      source_url: { type: 'string', description: 'https link to the business\'s own post/page saying so.' },
    }, required: ['venue_id', 'from', 'to', 'note', 'source_url'], additionalProperties: false },
    annotations: { destructiveHint: false },
  },
  {
    name: 'suggest_fix',
    description: 'Leave a suggested fix for Dayton/Claude to apply: new hours, closed for good, new phone, moved, cancelled event, wrong price, a new event to add... Nothing on the site changes. Always include the source link (the business\'s or organizer\'s own page).',
    inputSchema: { type: 'object', properties: {
      target_kind: { type: 'string', enum: ['venue', 'event', 'other'] },
      target_id: { type: 'integer', minimum: 1, description: 'Listing or event id (omit for "other", e.g. a new event).' },
      field: { type: 'string', description: 'What should change, e.g. "hours", "closed permanently", "phone", "new event".' },
      current_value: { type: 'string', description: 'What the site shows now (optional).' },
      suggested_value: { type: 'string', description: 'What it should say.' },
      source_url: { type: 'string', description: 'https link proving it.' },
      note: { type: 'string' },
    }, required: ['target_kind', 'field', 'suggested_value', 'source_url'], additionalProperties: false },
    annotations: { destructiveHint: false },
  },
  {
    name: 'list_suggestions',
    description: 'Your suggested fixes and whether Dayton has done them yet.',
    inputSchema: { type: 'object', properties: { status: { type: 'string', enum: ['open', 'done', 'dismissed', 'all'] } }, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
];

// deps: { db, siteName, origin, token(), safeTokenEquals, todayLocal, venueListingUrl, venueIsClaimed, listOwnerChanges,
//         listOwnerPhotos, listEventSubmissions, counts(), adminReviewAction(kind, id, action, body),
//         guardedClosureUpdate(id, input, meta), onVenueChanged(id) }
function createAssistant(deps) {
  const { db } = deps;
  ensureTables(db);
  // Extra tool sets (the post maker, 2026-12-03) plug in as { TOOLS, tools }.
  const extras = Array.isArray(deps.extras) ? deps.extras : [];
  const ALL_TOOLS = [...TOOLS, ...extras.flatMap((x) => x.TOOLS)];
  const hits = new Map(); // minute bucket -> count (one caller, so one bucket is enough)

  const log = (tool, args, ok, summary) => {
    try { db.prepare('INSERT INTO assistant_actions (tool, args, ok, summary) VALUES (?, ?, ?, ?)').run(tool, JSON.stringify(args || {}).slice(0, 4000), ok ? 1 : 0, String(summary || '').slice(0, 500)); } catch (e) { /* logging must never break a call */ }
  };
  const usedToday = (tool) => db.prepare("SELECT COUNT(*) AS n FROM assistant_actions WHERE tool = ? AND ok = 1 AND created_at >= datetime('now', '-1 day')").get(tool).n;
  const capLeft = () => Object.fromEntries(Object.entries(DAILY_CAPS).map(([t, cap]) => [t, Math.max(0, cap - usedToday(t))]));

  const venueRow = (id) => db.prepare('SELECT * FROM venues WHERE id = ?').get(id);
  const closuresOf = (id) => {
    try { const r = db.prepare('SELECT closures FROM venue_hours_extra WHERE venue_id = ?').get(id); const c = JSON.parse((r && r.closures) || '[]'); return Array.isArray(c) ? c : []; } catch (e) { return []; }
  };
  const linksOf = (id) => {
    try { return db.prepare('SELECT menu_url, booking_url, instagram_url, facebook_url FROM venue_links WHERE venue_id = ?').get(id) || {}; } catch (e) { return {}; }
  };
  const parseJson = (s) => { try { return s ? JSON.parse(s) : null; } catch (e) { return s; } };
  const eventUrl = (e) => `${deps.origin}/${e.region}/events/${e.slug}`;

  const tools = {
    site_info() {
      return { site: deps.siteName, origin: deps.origin, today: deps.todayLocal(), writes_left_today: capLeft() };
    },

    search_listings(a) {
      const q = str(a.query, 80);
      if (q.length < 2) throw new Error('query needs at least 2 characters');
      const limit = Number.isInteger(a.limit) ? Math.min(25, Math.max(1, a.limit)) : 10;
      const town = str(a.town, 40).toLowerCase();
      const rows = db.prepare(`SELECT id, name, region, type, slug, address, phone, website FROM venues
        WHERE redirect_to IS NULL AND name LIKE ? ${town ? 'AND region = ?' : ''} ORDER BY name LIMIT ?`)
        .all(...[`%${q.replace(/[%_]/g, '')}%`, ...(town ? [town] : []), limit]);
      return { listings: rows.map((v) => ({ id: v.id, name: v.name, town: v.region, kind: v.type, address: v.address, phone: v.phone, website: v.website, url: deps.venueListingUrl(v) })) };
    },

    get_listing(a) {
      const v = venueRow(a.id);
      if (!v) throw new Error('no listing with that id');
      if (v.redirect_to) return { id: v.id, merged_into: v.redirect_to };
      const links = linksOf(v.id);
      return {
        id: v.id, name: v.name, town: v.region, kind: v.type, url: deps.venueListingUrl(v),
        owner_verified: !!deps.venueIsClaimed(v.id),
        address: v.address, phone: v.phone, website: v.website,
        menu_url: links.menu_url || null, booking_url: links.booking_url || null, instagram_url: links.instagram_url || null, facebook_url: links.facebook_url || null,
        hours: parseJson(v.hours), hours_checked_at: v.hours_checked_at || null, open_months: parseJson(v.open_months) || null,
        closures: closuresOf(v.id),
        description: v.description ? String(v.description).slice(0, 1200) : null,
        updated_at: v.updated_at,
      };
    },

    list_events(a) {
      const today = deps.todayLocal();
      const from = isDate(a.from) ? a.from : today;
      const to = isDate(a.to) ? a.to : new Date(Date.parse(`${today}T12:00:00Z`) + 42 * 86400000).toISOString().slice(0, 10);
      const limit = Number.isInteger(a.limit) ? Math.min(100, Math.max(1, a.limit)) : 50;
      const q = str(a.query, 80).replace(/[%_]/g, '');
      const town = str(a.town, 40).toLowerCase();
      const rows = db.prepare(`SELECT id, name, slug, region, start_datetime, end_datetime, status, website, venue_id, venue_name_text FROM events
        WHERE substr(COALESCE(end_datetime, start_datetime), 1, 10) >= ? AND substr(start_datetime, 1, 10) <= ?
        ${q ? 'AND name LIKE ?' : ''} ${town ? 'AND region = ?' : ''} ORDER BY start_datetime LIMIT ?`)
        .all(...[from, to, ...(q ? [`%${q}%`] : []), ...(town ? [town] : []), limit]);
      return { from, to, events: rows.map((e) => ({ id: e.id, name: e.name, town: e.region, starts: e.start_datetime, ends: e.end_datetime, status: e.status, website: e.website, place: e.venue_name_text || null, venue_id: e.venue_id, url: eventUrl(e) })) };
    },

    review_queue() {
      const changes = deps.listOwnerChanges('pending').map((r) => ({ kind: 'change', id: r.id, venue_id: r.venue_id, venue_name: r.venue_name, listing_url: r.listing_url, submitted_at: r.submitted_at || r.created_at, new_values: r.changes, old_values: r.previous }));
      const photos = deps.listOwnerPhotos('pending').map((p) => ({ kind: 'photo', id: p.id, venue_id: p.venue_id, venue_name: p.venue_name, listing_url: p.listing_url, credit: p.credit, preview_url: p.preview_url, submitted_at: p.submitted_at }));
      const events = deps.listEventSubmissions('pending').map((s) => ({ kind: 'event', id: s.id, name: s.name, town: s.region, place: s.venue_name, starts: `${s.start_date}${s.start_time ? ` ${s.start_time}` : ''}`, ends: `${s.end_date}${s.end_time ? ` ${s.end_time}` : ''}`,
        all_day: !!s.all_day, event_url: s.event_url, organizer: s.organizer_name, categories: s.categories, description: s.description ? String(s.description).slice(0, 1200) : '', schedule_notes: s.schedule_notes || null,
        possible_duplicates: (s.possible_existing_events || []).map((d) => ({ event_id: d.event_id, name: d.name })) }));
      return { you_may_approve: { changes, photos, events }, only_dayton: deps.counts() };
    },

    async approve_review_item(a) {
      if (!['change', 'photo', 'event'].includes(a.kind)) throw new Error('kind must be change, photo or event');
      if (!Number.isInteger(a.id) || a.id <= 0) throw new Error('id must be a positive integer');
      if (str(a.checked, 600).length < 10) throw new Error('say what you checked (at least a sentence)');
      if (a.kind === 'event') {
        const s = deps.listEventSubmissions('pending').find((x) => x.id === a.id);
        if (s && (s.possible_existing_events || []).length) return { ok: false, error: 'The site thinks this may already be listed. Leave it for Dayton.' };
      }
      const out = await deps.adminReviewAction(a.kind, a.id, 'approve', {});
      if (out.status !== 200) return { ok: false, error: (out.body && out.body.error) || `refused (${out.status})` };
      return { ok: true, approved: `${a.kind} ${a.id}`, emailed: out.body.emailed };
    },

    add_closure_notice(a) {
      const v = venueRow(a.venue_id);
      if (!v || v.redirect_to) throw new Error('no listing with that id');
      if (deps.venueIsClaimed(v.id)) return { ok: false, error: 'This business manages its own listing. Put it in suggest_fix (or tell Dayton) instead.' };
      if (!isDate(a.from) || !isDate(a.to)) throw new Error('from and to must be YYYY-MM-DD');
      if (a.to < a.from) throw new Error('to is before from');
      const today = deps.todayLocal();
      if (a.to < today) throw new Error('that closure is already over');
      if (dayNum(a.to) - dayNum(a.from) > 92) return { ok: false, error: 'Longer than 92 days: use suggest_fix (it is likely a season change or a permanent closure).' };
      if (dayNum(a.from) - dayNum(today) > 180) return { ok: false, error: 'More than 6 months away: add it closer to the date.' };
      if (!isHttpsUrl(a.source_url)) throw new Error('source_url must be an https link');
      const note = str(a.note, 120);
      if (note.length < 3 || /[<>&()]/.test(note)) throw new Error('note: 3-120 characters, without < > & or brackets');
      const clash = closuresOf(v.id).find((c) => c && c.from <= a.to && (c.to || c.from) >= a.from);
      if (clash) return { ok: false, error: `Overlaps a notice already on the page (${clash.from} to ${clash.to || clash.from}: ${clash.note || 'closed'}). Use suggest_fix.` };
      const r = deps.guardedClosureUpdate(v.id, { from: a.from, to: a.to, note }, { reason: `roam assistant: ${str(a.source_url, 400)}`, batch_id: `assistant-${today}` });
      if (!r.ok) return { ok: false, error: r.detail || r.reason };
      if (r.changed && deps.onVenueChanged) deps.onVenueChanged(v.id);
      return { ok: true, venue: v.name, url: deps.venueListingUrl(v), showing: r.showing || null, closures: r.closures };
    },

    suggest_fix(a) {
      if (!['venue', 'event', 'other'].includes(a.target_kind)) throw new Error('target_kind must be venue, event or other');
      const targetId = Number.isInteger(a.target_id) && a.target_id > 0 ? a.target_id : null;
      if (a.target_kind !== 'other' && !targetId) throw new Error('target_id is required for a venue or event');
      if (a.target_kind === 'venue' && !venueRow(targetId)) throw new Error('no listing with that id');
      if (a.target_kind === 'event' && !db.prepare('SELECT 1 FROM events WHERE id = ?').get(targetId)) throw new Error('no event with that id');
      const field = str(a.field, 80), suggested = str(a.suggested_value, 2000);
      if (!field || !suggested) throw new Error('field and suggested_value are required');
      if (!isHttpsUrl(a.source_url)) throw new Error('source_url must be an https link');
      const dup = db.prepare("SELECT id FROM assistant_suggestions WHERE status = 'open' AND target_kind = ? AND COALESCE(target_id, 0) = ? AND field = ? AND suggested_value = ?")
        .get(a.target_kind, targetId || 0, field, suggested);
      if (dup) return { ok: true, id: dup.id, already_open: true };
      const r = db.prepare('INSERT INTO assistant_suggestions (target_kind, target_id, field, current_value, suggested_value, source_url, note) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(a.target_kind, targetId, field, str(a.current_value, 2000) || null, suggested, str(a.source_url, 600), str(a.note, 1000) || null);
      return { ok: true, id: Number(r.lastInsertRowid) };
    },

    list_suggestions(a) {
      const status = ['open', 'done', 'dismissed', 'all'].includes(a.status) ? a.status : 'open';
      const rows = status === 'all'
        ? db.prepare('SELECT * FROM assistant_suggestions ORDER BY id DESC LIMIT 200').all()
        : db.prepare('SELECT * FROM assistant_suggestions WHERE status = ? ORDER BY id DESC LIMIT 200').all(status);
      return { status, suggestions: rows };
    },
  };

  for (const x of extras) Object.assign(tools, x.tools);

  async function callTool(name, args) {
    const fn = tools[name];
    if (!fn) return { error: `Unknown tool: ${name}` };
    const a = args && typeof args === 'object' && !Array.isArray(args) ? args : {};
    if (DAILY_CAPS[name] && usedToday(name) >= DAILY_CAPS[name]) {
      log(name, a, false, 'daily cap reached');
      return { result: { ok: false, error: `Daily limit for ${name} reached (${DAILY_CAPS[name]}). Put the rest in the report for Dayton.` }, isError: true };
    }
    try {
      const result = await fn(a);
      const ok = !(result && result.ok === false);
      if (DAILY_CAPS[name] || !ok) log(name, a, ok, ok ? JSON.stringify(result).slice(0, 300) : result.error);
      else log(name, a, true, '');
      return { result, isError: !ok };
    } catch (err) {
      log(name, a, false, err.message);
      return { result: { ok: false, error: err.message }, isError: true };
    }
  }

  async function rpc(msg) {
    if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
      return { jsonrpc: '2.0', id: msg && msg.id !== undefined ? msg.id : null, error: { code: -32600, message: 'Invalid Request' } };
    }
    const isNotification = msg.id === undefined || msg.id === null;
    const reply = (result) => ({ jsonrpc: '2.0', id: msg.id, result });
    const fail = (code, message) => ({ jsonrpc: '2.0', id: msg.id, error: { code, message } });
    switch (msg.method) {
      case 'initialize': {
        const asked = msg.params && msg.params.protocolVersion;
        return reply({
          protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: `${deps.siteName} assistant`, version: '1.0.0' },
          instructions: `Tools for ${deps.siteName} (${deps.origin}). Read-only lookups are free to use. Writes are limited: approve only plausible owner updates/photos and real events; closure notices need the business's own announcement; everything else goes in suggest_fix for Dayton.`,
        });
      }
      case 'ping': return isNotification ? null : reply({});
      case 'tools/list': return reply({ tools: ALL_TOOLS });
      case 'tools/call': {
        const p = msg.params || {};
        if (!ALL_TOOLS.some((t) => t.name === p.name)) return fail(-32602, `Unknown tool: ${p.name}`);
        const out = await callTool(p.name, p.arguments);
        return reply({ content: [{ type: 'text', text: JSON.stringify(out.result, null, 1) }], structuredContent: out.result, isError: !!out.isError });
      }
      default:
        if (isNotification) return null; // notifications/initialized, notifications/cancelled ...
        return fail(-32601, `Method not found: ${msg.method}`);
    }
  }

  const send = (res, status, obj) => {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' });
    res.end(obj === undefined ? '' : JSON.stringify(obj));
  };

  // Returns true when it handled the request.
  async function handle(req, res, pathname, method) {
    if (pathname !== '/mcp/assistant') return false;
    const token = deps.token();
    if (!token) { send(res, 503, { error: 'The assistant connection is switched off (ROAM_ASSISTANT_TOKEN is not set).' }); return true; }
    const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
    if (!m || !deps.safeTokenEquals(m[1].trim(), token)) {
      res.writeHead(401, { 'Content-Type': 'application/json', 'WWW-Authenticate': 'Bearer', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ error: 'Unauthorized.' }));
      return true;
    }
    if (method !== 'POST') { res.writeHead(405, { Allow: 'POST', 'Cache-Control': 'no-store' }); res.end(); return true; }
    const minute = Math.floor(Date.now() / 60000);
    for (const k of hits.keys()) if (k !== minute) hits.delete(k);
    hits.set(minute, (hits.get(minute) || 0) + 1);
    if (hits.get(minute) > RATE_PER_MINUTE) { send(res, 429, { error: 'Too many requests; slow down.' }); return true; }
    let raw = '';
    try {
      raw = await new Promise((resolve, reject) => {
        let data = '';
        req.on('data', (c) => { data += c; if (data.length > MAX_BODY) { reject(new Error('too_large')); req.destroy(); } });
        req.on('end', () => resolve(data));
        req.on('error', reject);
      });
    } catch (e) { send(res, 413, { error: 'Request too large.' }); return true; }
    let msg;
    try { msg = JSON.parse(raw); } catch (e) { send(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); return true; }
    if (Array.isArray(msg)) { send(res, 400, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Batches are not supported.' } }); return true; }
    const out = await rpc(msg);
    if (out === null) { send(res, 202); return true; }
    send(res, 200, out);
    return true;
  }

  // For /admin/review: open suggestions, and Done / Dismiss.
  function openSuggestions() {
    return db.prepare("SELECT * FROM assistant_suggestions WHERE status = 'open' ORDER BY id DESC LIMIT 200").all();
  }
  function decideSuggestion(id, action) {
    if (action !== 'done' && action !== 'dismiss') return { status: 400, body: { error: 'Unknown action.' } };
    const r = db.prepare("UPDATE assistant_suggestions SET status = ?, decided_at = datetime('now') WHERE id = ? AND status = 'open'").run(action === 'done' ? 'done' : 'dismissed', id);
    if (!r.changes) return { status: 409, body: { error: 'Already handled.' } };
    return { status: 200, body: { ok: true, emailed: 'not_told' } };
  }

  return { handle, rpc, tools, openSuggestions, decideSuggestion, TOOLS: ALL_TOOLS, DAILY_CAPS };
}

module.exports = { createAssistant, TOOLS, DAILY_CAPS };
