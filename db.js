const { DatabaseSync } = require('node:sqlite');
const path = require('path');
const fs = require('fs');

const DB_DIR = fs.existsSync('/data') ? '/data' : __dirname;
const DB_PATH = path.join(DB_DIR, 'okanagan.db');
const db = new DatabaseSync(DB_PATH);

db.exec(`
CREATE TABLE IF NOT EXISTS venues (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  region TEXT NOT NULL,
  type TEXT NOT NULL,
  cuisine TEXT,
  phone TEXT,
  price INTEGER,
  reviews INTEGER,
  rating REAL,
  description TEXT,
  dog_friendly INTEGER DEFAULT 0,
  vegan INTEGER DEFAULT 0,
  vegetarian INTEGER DEFAULT 0,
  patio INTEGER DEFAULT 0,
  kid_friendly INTEGER DEFAULT 0,
  gluten_free INTEGER DEFAULT 0,
  lake_view INTEGER DEFAULT 0,
  nonalcoholic INTEGER DEFAULT 0,
  sports_tv INTEGER DEFAULT 0,
  live_music INTEGER DEFAULT 0,
  great_groups INTEGER DEFAULT 0,
  happy_hour INTEGER DEFAULT 0,
  hours TEXT,
  description_fr TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_region ON venues(region);
CREATE INDEX IF NOT EXISTS idx_type ON venues(type);
`);

// --- SEO architecture migration (additive, nullable, non-breaking) ---
// Each ADD COLUMN is wrapped individually so re-running this on a DB that
// already has some/all of these columns is always safe (SQLite has no
// native "ADD COLUMN IF NOT EXISTS", so we check pragma table_info first).
const existingCols = db.prepare(`PRAGMA table_info(venues)`).all().map((c) => c.name);
const newColumns = [
  ['address', 'TEXT'],
  ['website', 'TEXT'],
  ['image_url', 'TEXT'],
  ['slug', 'TEXT'],
  ['latitude', 'REAL'],
  ['longitude', 'REAL'],
  ['great_groups', 'INTEGER DEFAULT 0'],
  ['happy_hour', 'INTEGER DEFAULT 0'],
  ['hours', 'TEXT'],
  // Free to visit and Arts & Culture (2026-10-19): researched badges for things to do.
  ['free_entry', 'INTEGER DEFAULT 0'],
  ['arts_culture', 'INTEGER DEFAULT 0'],
  ['description_fr', 'TEXT'],
  // Derived badges (2026-10-11): computed from `hours` by server.js
  // (deriveHoursBadges), never researched or set by hand. Recomputed at
  // startup and on every write of hours or type.
  ['open_early', 'INTEGER DEFAULT 0'],
  ['open_late', 'INTEGER DEFAULT 0'],
];
for (const [col, type] of newColumns) {
  if (!existingCols.includes(col)) {
    db.exec(`ALTER TABLE venues ADD COLUMN ${col} ${type}`);
  }
}

// --- Phase 2.8D: duplicate-resolution infrastructure (additive only) ---
// A single nullable column recording that this venue is a duplicate of
// another, canonical venue. NULL (the default) means "not a duplicate".
// A non-null value is the id of the canonical venue this one should
// redirect to at the HTTP layer.
//
// IMPORTANT: this application's node:sqlite connection enforces foreign
// keys BY DEFAULT (verified directly: a fresh connection's `PRAGMA
// foreign_keys` returns 1, with no explicit pragma set anywhere in this
// file) -- unlike the traditional SQLite C library, whose default is
// off. So the `REFERENCES venues(id)` clause below IS actually enforced:
// SQLite will reject a write whose redirect_to value does not match an
// existing venues.id. The CHECK constraint is enforced independently of
// the foreign_keys pragma and guards against obviously-invalid values
// (zero/negative). Neither mechanism, however, prevents self-redirects,
// redirect chains, or a canonical later becoming someone else's
// duplicate -- those remain the application layer's responsibility,
// enforced explicitly in the write endpoint, not relied upon here.
if (!existingCols.includes('redirect_to')) {
  db.exec(`ALTER TABLE venues ADD COLUMN redirect_to INTEGER REFERENCES venues(id) CHECK (redirect_to IS NULL OR redirect_to > 0)`);
}
// The old index enforced slug uniqueness GLOBALLY across the whole table.
// That was wrong: slugs only need to be unique *within* a region+category,
// because the URL scheme is /region/category/slug — a chain venue with
// locations in two different regions (e.g. "Cactus Club Café" in both
// Kelowna and Vernon) legitimately produces the same base slug in each,
// and that's fine, since the region+category prefix disambiguates the URL.
//
// Safety ordering: create the new composite index FIRST, verify with a
// direct read against sqlite_master that it actually exists, and only
// THEN drop the old global index. This way, if anything ever went wrong
// between these two statements, the database is left with the (overly
// strict but still safe) old index rather than no unique constraint at
// all. Dropping an index only removes a lookup structure, never any row
// data, so this remains safe to run against a database that already has
// the old (incorrectly-scoped) index from a prior deploy attempt — and
// the whole sequence is idempotent (every statement is IF [NOT] EXISTS,
// and the verification check is a plain read).
db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS idx_region_type_slug ON venues(region, type, slug)`);

const newIndexExists = !!db
  .prepare(`SELECT 1 FROM sqlite_master WHERE type = 'index' AND name = 'idx_region_type_slug'`)
  .get();

if (newIndexExists) {
  db.exec(`DROP INDEX IF EXISTS idx_slug`);
} else {
  // Should be unreachable (the CREATE above would throw first if it
  // failed), but if it somehow happened, refuse to drop the old
  // constraint rather than leave the table with no unique index at all.
  console.error('[seo] WARNING: idx_region_type_slug was not found after attempting to create it — leaving the old idx_slug in place rather than dropping it unverified.');
}

// --- Phase 2.2: enrichment infrastructure (additive only) ---
// These four tables exist purely as future-facing infrastructure. Nothing
// in the running application reads from or writes to them yet — no
// routes, no enrichment logic, no automation. Creating them here (at the
// same module-load point as every other schema statement above, which has
// been safe in every deploy so far) does not touch the `venues` table in
// any way: no ALTER, no UPDATE, no data migration. Each statement is
// idempotent (`CREATE TABLE IF NOT EXISTS`), so re-running this on a
// database that already has some or all of these tables is always safe.

db.exec(`
CREATE TABLE IF NOT EXISTS venue_enrichment_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL,
  field_name TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  source TEXT NOT NULL,
  source_ref TEXT,
  confidence TEXT NOT NULL,
  batch_id TEXT,
  auto_accepted INTEGER NOT NULL DEFAULT 0,
  reviewed_by TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_enrichment_log_venue ON venue_enrichment_log(venue_id);
CREATE INDEX IF NOT EXISTS idx_enrichment_log_batch ON venue_enrichment_log(batch_id);
`);

db.exec(`
CREATE TABLE IF NOT EXISTS venue_attribute_status (
  venue_id INTEGER NOT NULL,
  attribute TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'unknown',
  confidence TEXT,
  source TEXT,
  verified_at TEXT,
  PRIMARY KEY (venue_id, attribute)
);
`);

db.exec(`
CREATE TABLE IF NOT EXISTS enrichment_batches (
  batch_id TEXT PRIMARY KEY,
  started_at TEXT DEFAULT CURRENT_TIMESTAMP,
  completed_at TEXT,
  status TEXT NOT NULL DEFAULT 'running',
  venue_count INTEGER,
  source TEXT
);
`);

db.exec(`
CREATE TABLE IF NOT EXISTS venue_source_mapping (
  venue_id INTEGER NOT NULL,
  source TEXT NOT NULL,
  source_ref TEXT NOT NULL,
  last_checked TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (venue_id, source)
);
`);
// PRIMARY KEY (venue_id, source): one venue can be mapped to at most one
// identity per external source, but can independently hold mappings to
// several different sources over time. Critically, this is scoped per
// venue_id (our own internal row id) — so two rows that happen to share a
// name (e.g. "Cactus Club Café" in Kelowna and in Vernon) each get their
// own completely independent row here, mapped to their own distinct
// external identity. Nothing about this table can conflate two locations
// of the same chain, because venue_id is never shared between them.

// --- Phase 1 (Events architecture gate): events table (additive only) ---
// A deliberately separate table from `venues`, per the Phase 1 architecture
// decision: events are time-bound (a start, optionally an end, optionally a
// recurrence description) rather than permanent addressable places, and
// forcing them into `venues` would mean either fake permanent rows for
// one-time events or a pile of nullable event-only columns on every venue.
//
// No `type` column: Phase 1 is Events as a single, undifferentiated concept.
// Sub-categorizing (sporting/festival/live-music/etc.) is explicitly out of
// scope for this phase.
//
// venue_id is a real, enforced foreign key (this connection has
// `PRAGMA foreign_keys` on by default, verified above for `redirect_to`) —
// nullable, because a standalone event (e.g. a running race with no single
// host venue) legitimately has no venue. Unlike `redirect_to`, NULL here is
// the common/default case, not an edge case, so no CHECK constraint forcing
// positivity is applied — any non-null value must still reference a real,
// existing venues.id or the write is rejected by the foreign key itself.
//
// recurrence_rule is a free-text description (e.g. "weekly on Saturdays"),
// not a structured RRULE and not an occurrence generator — per Phase 1
// scope, one row represents one event *series*, and expanding a recurring
// series into individual future occurrence rows/pages is explicitly
// deferred to a later phase.
//
// Region-scoped (not global) slug uniqueness mirrors the venues table's
// own region+type+slug reasoning, simplified to region+slug since events
// have no category taxonomy of their own in this phase.
db.exec(`
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  region TEXT NOT NULL,
  description TEXT,
  start_datetime TEXT NOT NULL,
  end_datetime TEXT,
  recurrence_rule TEXT,
  venue_id INTEGER REFERENCES venues(id),
  website TEXT,
  image_url TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_events_region_slug ON events(region, slug);
CREATE INDEX IF NOT EXISTS idx_events_start ON events(start_datetime);
CREATE INDEX IF NOT EXISTS idx_events_venue ON events(venue_id);
`);

// --- Phase 2 Sprint 2 (Event Types): nullable events.type (additive) ---
// Same idempotent ALTER TABLE ADD COLUMN pattern already used above for
// venues' incremental columns (address/website/image_url/slug/lat/lng).
// No CHECK constraint — the small, closed taxonomy (sporting/festival/
// concert) is enforced at the application layer only, exactly like
// venues.type. No index: no query pattern anywhere in this codebase
// currently filters or sorts by event type, so an index would be
// speculative rather than justified by an actual read pattern.
const existingEventCols = db.prepare('PRAGMA table_info(events)').all().map((c) => c.name);
// Event prices (2026-10-29): price_kind is 'free', 'donation' or 'paid' (null = the listing doesn't say); price_text
// is what a paid event costs, as shown ("$25", "$15–$40").
const newEventColumns = [
  ['type', 'TEXT'],
  ['price_kind', 'TEXT'],
  ['price_text', 'TEXT'],
  // Several photos per event (2026-11-20): the photos after the main one (image_url), in order, as a JSON array of
  // site paths ("/images/events/foo-800.jpg"). Null = just the main photo.
  ['images_json', 'TEXT'],
];
for (const [col, colType] of newEventColumns) {
  if (!existingEventCols.includes(col)) {
    db.exec(`ALTER TABLE events ADD COLUMN ${col} ${colType}`);
  }
}

// --- What's On, Step 1 (2026-09-22): frozen event schema (additive only) ---
// Implements exactly the schema frozen in the What's On technical design
// (scratchpad/whatson-research/WHATSON_TECHNICAL_DESIGN.md, "DESIGN
// FROZEN — 2026-09-22"). Same guarded ADD COLUMN pattern as above; every
// statement is idempotent, so re-running on a database that already has
// some or all of this is a no-op. Nothing here reads, writes or backfills
// any row: production has 0 events, and the occurrence/category/log
// tables start empty. No application code uses these yet (Step 1 = schema
// only); the What's On page keeps rendering from its empty data source.
//
// Model summary (see the design for the reasoning):
//   - One `events` row per event OR series -- the unit that gets a card and
//     a /:region/events/:slug URL. Its existing start_datetime/end_datetime
//     become the DERIVED local-date-bearing ISO span of all its occurrences
//     (written by the future data layer, never by hand); their first ten
//     characters are the America/Vancouver calendar dates, which is what
//     the expression index below serves for expiry/sitemap checks.
//   - `event_occurrences`: every concrete date the site can filter on, as
//     America/Vancouver civil dates/times (YYYY-MM-DD / HH:MM). This is the
//     ONLY table date-window queries read; no RRULE, no runtime expansion.
//   - `event_categories`: 1-3 stable keys per event (the twelve
//     WHATSON_CATEGORIES keys in server.js), position 0 = primary. The
//     CHECK + UNIQUE make "max three" physically true; the key allowlist
//     itself stays application-enforced, per the no-CHECK taxonomy
//     discipline used for venues.type / events.type / collections.kind.
//   - `event_enrichment_log`: the venue audit log's exact shape keyed by
//     event_id (venue_enrichment_log.venue_id is NOT NULL and is not
//     altered), so the same executor/verification pattern applies.
// Status vocabulary (application-enforced, like every other taxonomy here):
// scheduled | postponed | cancelled ('date_tbc' reserved, rejected in v1).
// A scheduled event must have >= 1 scheduled occurrence -- enforced by the
// future writers, not by the schema (SQLite cannot express it declaratively).
const whatsOnEventCols = db.prepare('PRAGMA table_info(events)').all().map((c) => c.name);
const whatsOnEventColumns = [
  ['status', "TEXT NOT NULL DEFAULT 'scheduled'"],
  ['event_confidence', "TEXT NOT NULL DEFAULT 'medium'"],
  ['source_type', 'TEXT'],
  ['source_name', 'TEXT'],
  ['source_url', 'TEXT'],
  ['source_checked_at', 'TEXT'],
  ['venue_name_text', 'TEXT'],
  ['valley_wide', 'INTEGER NOT NULL DEFAULT 0'],
];
for (const [col, colType] of whatsOnEventColumns) {
  if (!whatsOnEventCols.includes(col)) {
    db.exec(`ALTER TABLE events ADD COLUMN ${col} ${colType}`);
  }
}

db.exec(`
CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
CREATE INDEX IF NOT EXISTS idx_events_end_local ON events(substr(end_datetime, 1, 10));

CREATE TABLE IF NOT EXISTS event_occurrences (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  ends_next_day INTEGER NOT NULL DEFAULT 0,
  all_day INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'scheduled',
  label TEXT,
  source_ref TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  CHECK (end_date >= start_date)
);
CREATE INDEX IF NOT EXISTS idx_occ_dates ON event_occurrences(end_date, start_date);
CREATE INDEX IF NOT EXISTS idx_occ_event_start ON event_occurrences(event_id, start_date);
CREATE UNIQUE INDEX IF NOT EXISTS idx_occ_unique ON event_occurrences(event_id, start_date, COALESCE(start_time, ''));

CREATE TABLE IF NOT EXISTS event_categories (
  event_id INTEGER NOT NULL REFERENCES events(id),
  category_key TEXT NOT NULL,
  position INTEGER NOT NULL CHECK (position IN (0, 1, 2)),
  PRIMARY KEY (event_id, category_key),
  UNIQUE (event_id, position)
);
CREATE INDEX IF NOT EXISTS idx_event_categories_key ON event_categories(category_key, event_id);

CREATE TABLE IF NOT EXISTS event_enrichment_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id),
  occurrence_id INTEGER REFERENCES event_occurrences(id),
  field_name TEXT NOT NULL,
  old_value TEXT,
  new_value TEXT,
  source TEXT NOT NULL,
  source_ref TEXT,
  confidence TEXT NOT NULL,
  batch_id TEXT,
  auto_accepted INTEGER NOT NULL DEFAULT 0,
  reviewed_by TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_event_enrichment_log_event ON event_enrichment_log(event_id);
CREATE INDEX IF NOT EXISTS idx_event_enrichment_log_batch ON event_enrichment_log(batch_id);
`);

// --- Phase 2 Sprint 3 (Hidden Gems): collections + collection_items ------
// (additive only)
//
// Editorial curation deliberately lives in its own pair of tables, kept
// structurally separate from `venues`/`events` — the same "facts vs.
// editorial opinion" principle already applied throughout this project.
// A Hidden Gem is not a fact about a venue (unlike its amenities), so it
// does not become a 13th boolean column on `venues`; it becomes membership
// in an editorial collection instead.
//
// `collections.kind` is a small, closed, application-enforced taxonomy —
// only 'hidden_gem' is used this sprint, following the exact same
// no-CHECK-constraint discipline already used for venues.type/events.type
// (future kinds, e.g. a future Roam Picks collection, can reuse this same
// table without a schema change).
//
// `collection_items.content_type` is likewise a small closed taxonomy —
// only 'venue' is used this sprint (an `events`-referencing collection is
// possible later without any schema change here).
//
// No index on either table: there is no existing query pattern in this
// codebase that would benefit from one yet — both tables are expected to
// stay small, and the one read this sprint actually needs (find all
// hidden-gem venue ids) is a single full scan of a small table, not a
// per-row lookup that would benefit from indexing today. Revisit only if
// a real read pattern justifies it later, per the same discipline already
// applied to events.type.
db.exec(`
CREATE TABLE IF NOT EXISTS collections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  region TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS collection_items (
  collection_id INTEGER NOT NULL REFERENCES collections(id),
  content_type TEXT NOT NULL,
  content_id INTEGER NOT NULL,
  note TEXT,
  position INTEGER,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// Batch A (2026-09-27, P-002): the read pattern the note above anticipated
// now exists. Every collection-membership test is a correlated
// `EXISTS (SELECT 1 FROM collection_items ci ... WHERE ci.content_type =
// 'venue' AND ci.content_id = v.id ...)` evaluated once per venue row, which
// scanned the whole table for each venue. One covering index for that
// lookup (content_type, content_id, then collection_id for the join to
// collections). Index only: no table, column or row changes; IF NOT EXISTS
// makes it safe on every startup and on a database that already has it.
db.exec(`
CREATE INDEX IF NOT EXISTS idx_collection_items_content ON collection_items(content_type, content_id, collection_id);
`);

// --- Phase 2 Sprint 3 Final: Hidden Gems controlled population -----------
// Idempotent data seed, following the exact same "check first, then
// insert only if missing" discipline already used for schema migrations
// above — the difference here is seeding specific *rows*, not columns/
// tables. Safe to run on every app startup:
//   - The collection itself is looked up by its unique slug before any
//     insert, so re-running this never creates a second 'hidden-gems'
//     collection.
//   - Each collection_item is looked up by (collection_id, content_type,
//     content_id) before insert, so re-running never creates duplicate
//     membership rows.
//   - Each target venue_id is confirmed to actually exist AND not be
//     redirected before its collection_item is inserted. This makes the
//     block safe to run unconditionally against any database — including
//     a test suite's freshly-created fixture database, where these
//     specific production venue ids won't exist — without ever creating
//     an orphaned or incorrect membership row there. It also means a
//     venue that were to become redirected in the future simply stops
//     being (re-)seeded here, though — per the approved scope — this
//     block does not remove a membership row that already exists; the
//     existing badge-rendering logic (isVenueHiddenGem/
//     getHiddenGemVenueIds) already excludes redirected venues from
//     display regardless.
const HIDDEN_GEMS_COLLECTION_SLUG = 'hidden-gems';
const HIDDEN_GEMS_MEMBERS = [
  { position: 1, venue_id: 128, note: 'A small-batch gelato stop in Naramata with genuine Italian craft and unusually little visibility for the quality.' },
  { position: 2, venue_id: 100, note: 'A tucked-away Kelowna brewery pairing craft beer with an entirely plant-based kitchen.' },
  { position: 3, venue_id: 685, note: 'A historic Oliver building transformed into a proper gastropub whose food punches well above its modest profile.' },
  { position: 4, venue_id: 47, note: "A family-run organic winery near Enderby offering distinctive blueberry and honey wines away from the Okanagan's main wine routes." },
  { position: 5, venue_id: 816, note: 'A family-run Naramata winery with an unusual gravity-flow design and a reputation as an underrated stop.' },
  { position: 6, venue_id: 1038, note: 'A small Lake Country patisserie led by a pastry chef with Michelin-starred experience and highly distinctive creations.' },
];

let hiddenGemsCollection = db
  .prepare('SELECT id FROM collections WHERE slug = ?')
  .get(HIDDEN_GEMS_COLLECTION_SLUG);

if (!hiddenGemsCollection) {
  const info = db
    .prepare('INSERT INTO collections (slug, kind, title, region) VALUES (?, ?, ?, NULL)')
    .run(HIDDEN_GEMS_COLLECTION_SLUG, 'hidden_gem', 'Hidden Gems');
  hiddenGemsCollection = { id: info.lastInsertRowid };
}

for (const member of HIDDEN_GEMS_MEMBERS) {
  const venue = db
    .prepare('SELECT id FROM venues WHERE id = ? AND redirect_to IS NULL')
    .get(member.venue_id);
  if (!venue) continue; // venue doesn't exist (or is redirected) in this database — skip, don't fabricate membership

  const existingItem = db
    .prepare("SELECT 1 FROM collection_items WHERE collection_id = ? AND content_type = 'venue' AND content_id = ?")
    .get(hiddenGemsCollection.id, member.venue_id);
  if (existingItem) continue; // already seeded — idempotent no-op

  db.prepare(`
    INSERT INTO collection_items (collection_id, content_type, content_id, note, position)
    VALUES (?, 'venue', ?, ?, ?)
  `).run(hiddenGemsCollection.id, member.venue_id, member.note, member.position);
}

// --- Local Favourites collection bootstrap (2026-09-19) ------------------
// Second editorial collection kind, reusing the exact same tables and the
// same find-or-create-by-slug discipline as Hidden Gems above. Deliberately
// seeds NO members: membership for both kinds is now managed through the
// audited POST /admin/collection-membership route in server.js, so adding
// or removing a badge never requires editing application code again. The
// HIDDEN_GEMS_MEMBERS seed above is left exactly as it was.
const LOCAL_FAVOURITES_COLLECTION_SLUG = 'local-favourites';
if (!db.prepare('SELECT id FROM collections WHERE slug = ?').get(LOCAL_FAVOURITES_COLLECTION_SLUG)) {
  db.prepare('INSERT INTO collections (slug, kind, title, region) VALUES (?, ?, ?, NULL)')
    .run(LOCAL_FAVOURITES_COLLECTION_SLUG, 'local_favorite', 'Local Favourites');
}

// --- Advisories collection bootstrap (2026-09-19, Beaches Phase 2) ------
// Third collection kind, same tables and the same find-or-create-by-slug
// discipline as the two editorial kinds above, but operational rather
// than editorial: a member venue currently has a TEMPORARY condition (a
// swimming advisory, a partial wildfire closure, a seasonal restriction)
// whose official wording is carried in collection_items.note. Keeping
// this out of `venues.description` means a venue's permanent facts never
// have to be rewritten when a condition lifts -- membership is simply
// removed through the audited POST /admin/collection-membership route.
// Seeds NO members. server.js excludes this kind from trip "discovery"
// preferences (see NON_DISCOVERY_COLLECTION_KINDS).
const ADVISORIES_COLLECTION_SLUG = 'advisories';
if (!db.prepare('SELECT id FROM collections WHERE slug = ?').get(ADVISORIES_COLLECTION_SLUG)) {
  db.prepare('INSERT INTO collections (slug, kind, title, region) VALUES (?, ?, ?, NULL)')
    .run(ADVISORIES_COLLECTION_SLUG, 'advisory', 'Advisories');
}

// --- Dog Friendly collection bootstrap (2026-09-19, Beaches accuracy pass) --
// Fourth collection kind, same tables and find-or-create-by-slug discipline.
// A member venue officially allows dogs on the beach / in the water; the
// exact restriction (designated area, on-leash, seasonal) is kept in
// collection_items.note. Deliberately separate from the venues.dog_friendly
// amenity boolean, whose per-region counts the frozen homepage embeds.
// Seeds NO members; membership goes through POST /admin/collection-membership.
const DOG_FRIENDLY_COLLECTION_SLUG = 'dog-friendly-beaches';
if (!db.prepare('SELECT id FROM collections WHERE slug = ?').get(DOG_FRIENDLY_COLLECTION_SLUG)) {
  db.prepare('INSERT INTO collections (slug, kind, title, region) VALUES (?, ?, ?, NULL)')
    .run(DOG_FRIENDLY_COLLECTION_SLUG, 'dog_friendly', 'Dog Friendly');
}

// --- Indoor "also good" collection bootstrap (2026-10-11) -----------------
// Venues of OTHER types (arenas, bowling at a brewery, a board-game cafe, a
// supper-club cinema...) that are also good indoor, rainy-day options. They
// keep their own type and pages; membership only lists them in a section of
// the /indoor hub. Seeds NO members; membership goes through
// POST /admin/collection-membership with kind 'indoor_also'.
const INDOOR_ALSO_COLLECTION_SLUG = 'indoor-also';
if (!db.prepare('SELECT id FROM collections WHERE slug = ?').get(INDOOR_ALSO_COLLECTION_SLUG)) {
  db.prepare('INSERT INTO collections (slug, kind, title, region) VALUES (?, ?, ?, NULL)')
    .run(INDOOR_ALSO_COLLECTION_SLUG, 'indoor_also', 'Also good indoors');
}

// --- Tours "also bookable" collection bootstrap (2026-10-11) --------------
// Venues of OTHER types (mostly `outdoor` operators: ATV and snowmobile
// tours, dog sledding, sleigh rides, sailing charters, ballooning, ziplines,
// riding stables...) that are also bookable experiences. They keep their own
// type and pages; membership only lists them in a section of the /tours hub.
// Seeds NO members; membership goes through POST /admin/collection-membership
// with kind 'tours_also'.
const TOURS_ALSO_COLLECTION_SLUG = 'tours-also';
if (!db.prepare('SELECT id FROM collections WHERE slug = ?').get(TOURS_ALSO_COLLECTION_SLUG)) {
  db.prepare('INSERT INTO collections (slug, kind, title, region) VALUES (?, ?, ?, NULL)')
    .run(TOURS_ALSO_COLLECTION_SLUG, 'tours_also', 'Also bookable experiences');
}

// --- Sports "also good for sport" collection bootstrap (2026-10-12) -------
// Venues of OTHER types (a city park with a skate park or courts, a ski
// hill's summer bike park, a golf course with disc golf) that are also good
// places to play. They keep their own type and pages; membership only lists
// them in the "More places to play" section of the /sports hub. Seeds NO
// members; membership goes through POST /admin/collection-membership with
// kind 'sports_also'.
const SPORTS_ALSO_COLLECTION_SLUG = 'sports-also';
if (!db.prepare('SELECT id FROM collections WHERE slug = ?').get(SPORTS_ALSO_COLLECTION_SLUG)) {
  db.prepare('INSERT INTO collections (slug, kind, title, region) VALUES (?, ?, ?, NULL)')
    .run(SPORTS_ALSO_COLLECTION_SLUG, 'sports_also', 'Also good for sport');
}

// --- Dog policy collection bootstrap (2026-10-14) -------------------------
// Where a dog-friendly restaurant, café, brewery or winery actually lets dogs
// go ("Patio only, on leash"), as the venue itself states it. Membership note
// = the visitor-facing rule shown on the /dog-friendly card. Seeds NO members;
// membership goes through POST /admin/collection-membership with kind
// 'dog_policy'. Not a dog beach: beaches keep the 'dog_friendly' collection.
const DOG_POLICY_COLLECTION_SLUG = 'dog-policy';
if (!db.prepare('SELECT id FROM collections WHERE slug = ?').get(DOG_POLICY_COLLECTION_SLUG)) {
  db.prepare('INSERT INTO collections (slug, kind, title, region) VALUES (?, ?, ?, NULL)')
    .run(DOG_POLICY_COLLECTION_SLUG, 'dog_policy', 'Dog rules');
}

// --- Outdoor activity collections bootstrap (2026-09-20, Outdoors Phase 1) --
// Eight activity kinds that classify an `outdoor` venue (and, later, any
// existing venue such as a beach/park) by what a visitor can do there:
// hiking & trails, cycling, viewpoints, nature, winter, camping, water &
// boating, adventure. Same tables and the same find-or-create-by-slug
// discipline as the four kinds above; seeds NO members -- membership goes
// through the audited POST /admin/collection-membership route, so an
// existing venue can be cross-listed into an activity without touching
// its own record. server.js keeps these out of trip "discovery"
// preferences (NON_DISCOVERY_COLLECTION_KINDS).
const ACTIVITY_COLLECTIONS = [
  ['activity-hiking', 'activity_hiking', 'Hiking & Trails'],
  ['activity-cycling', 'activity_cycling', 'Cycling'],
  ['activity-viewpoints', 'activity_viewpoints', 'Viewpoints'],
  ['activity-nature', 'activity_nature', 'Nature'],
  ['activity-winter', 'activity_winter', 'Winter'],
  ['activity-camping', 'activity_camping', 'Camping'],
  ['activity-water', 'activity_water', 'Water Activities'],
  ['activity-adventure', 'activity_adventure', 'Adventure'],
  ['activity-fishing', 'activity_fishing', 'Fishing'],
];
for (const [slug, kind, title] of ACTIVITY_COLLECTIONS) {
  if (!db.prepare('SELECT id FROM collections WHERE slug = ?').get(slug)) {
    db.prepare('INSERT INTO collections (slug, kind, title, region) VALUES (?, ?, ?, NULL)').run(slug, kind, title);
  }
}

// --- Food & Drink category collections (2026-09-24) ---------------------
// Secondary Food & Drink categories. `venues.type` stays the single
// canonical/primary category -- it drives the venue's URL via
// CATEGORY_SLUGS, its breadcrumbs, its schema.org type and the sitemap --
// and these collections carry ONLY the additional categories a venue also
// genuinely belongs to (a brewery that is equally a restaurant, a cafe
// with a real bar upstairs). A venue's effective category set is therefore
// `type` plus any of these memberships.
//
// Same tables, same find-or-create discipline and same audited write path
// (POST /admin/collection-membership) as the activity collections above;
// no new table and no migration. Wineries are deliberately absent: Wine is
// its own section with its own /wineries hub, not a Food & Drink category.
const FD_CATEGORY_COLLECTIONS = [
  ['fd-restaurants', 'fd_restaurants', 'Restaurants'],
  ['fd-cafes', 'fd_cafes', 'Cafés & Coffee'],
  ['fd-pubs', 'fd_pubs', 'Pubs & Bars'],
  ['fd-cocktails', 'fd_cocktails', 'Cocktail Lounges'],
  ['fd-breweries', 'fd_breweries', 'Breweries'],
  ['fd-distilleries', 'fd_distilleries', 'Distilleries'],
];
for (const [slug, kind, title] of FD_CATEGORY_COLLECTIONS) {
  if (!db.prepare('SELECT id FROM collections WHERE slug = ?').get(slug)) {
    db.prepare('INSERT INTO collections (slug, kind, title, region) VALUES (?, ?, ?, NULL)').run(slug, kind, title);
  }
}

// List Your Venue, Phase 1 (2026-09-25): staging table for public venue
// submissions from /list-your-venue. A submission lives here -- and ONLY
// here -- until an admin approves it, at which point the real venue is
// created through server.js's existing createVenue() and its id recorded
// in venue_id. The public form never writes to `venues`. Additive and
// idempotent like every other table above; nothing existing is altered.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  region TEXT NOT NULL,
  description TEXT NOT NULL,
  address TEXT,
  website TEXT,
  phone TEXT,
  cuisine TEXT,
  amenities TEXT NOT NULL DEFAULT '[]',
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  consent INTEGER NOT NULL CHECK (consent = 1),
  consent_version TEXT NOT NULL,
  ip_hash TEXT,
  user_agent TEXT,
  submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  notify_status TEXT NOT NULL DEFAULT 'pending' CHECK (notify_status IN ('pending', 'sent', 'failed')),
  notify_error TEXT,
  notified_at TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT,
  rejection_reason TEXT,
  venue_id INTEGER REFERENCES venues(id)
);
CREATE INDEX IF NOT EXISTS idx_venue_submissions_status ON venue_submissions(status, submitted_at);
`);

// List an Event, Phase 1 (2026-09-25): staging table for public event
// submissions from /list-an-event -- the event counterpart of
// venue_submissions above. A submission stays here until an admin approves
// it; approval creates the real event through server.js's existing
// createEvent() and records its id in event_id. The public form never
// writes to events / event_occurrences / event_categories. Dates and times
// are Okanagan civil values (YYYY-MM-DD / HH:MM), exactly like
// event_occurrences. Additive and idempotent; nothing existing is altered.
db.exec(`
CREATE TABLE IF NOT EXISTS event_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  name TEXT NOT NULL,
  region TEXT NOT NULL,
  categories TEXT NOT NULL,
  description TEXT NOT NULL,
  venue_name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  all_day INTEGER NOT NULL DEFAULT 0 CHECK (all_day IN (0, 1)),
  ends_next_day INTEGER NOT NULL DEFAULT 0 CHECK (ends_next_day IN (0, 1)),
  event_url TEXT NOT NULL,
  organizer_name TEXT NOT NULL,
  schedule_notes TEXT,
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  consent INTEGER NOT NULL CHECK (consent = 1),
  consent_version TEXT NOT NULL,
  ip_hash TEXT,
  user_agent TEXT,
  submitted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  notify_status TEXT NOT NULL DEFAULT 'pending' CHECK (notify_status IN ('pending', 'sent', 'failed')),
  notify_error TEXT,
  notified_at TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT,
  rejection_reason TEXT,
  event_id INTEGER REFERENCES events(id),
  CHECK (end_date >= start_date)
);
CREATE INDEX IF NOT EXISTS idx_event_submissions_status ON event_submissions(status, submitted_at);
`);

// Listing form extras (2026-10-14): optional fields the List Your Venue and
// List an Event forms now ask for. Kept for the reviewer (shown in the
// notification email and the admin list); none is published automatically.
for (const [table, cols] of [
  ['venue_submissions', ['hours_text TEXT', 'happy_hour_text TEXT', 'social_url TEXT', 'submitter_role TEXT']],
  // Pub test 9 (2026-11-10): an owner's event picture, uploaded like an owner photo (image_file on the photo volume,
  // image_key its private preview id), reviewed with the event and used as the event's image once it is approved.
  ['event_submissions', ['price_text TEXT', 'image_link TEXT', 'owner_venue_id INTEGER', 'partner_venue_ids TEXT', 'image_file TEXT', 'image_key TEXT']],
]) {
  const have = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
  for (const col of cols) if (!have.has(col.split(' ')[0])) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col}`);
}

// --- Golf course data (2026-09-26) -----------------------------------------
// Additive golf_* tables (verified green fees, course profiles, links to
// official course maps), rebuilt from data/golf-course-data.json only when
// that reviewed file changes. Nothing here touches the venues table. The
// require is guarded so a copy of the app without golf-data.js (e.g. the
// isolated homepage tests) starts exactly as before.
// --- Hours provenance (2026-09-26, Open Now Phase 2; additive, nullable) ---
// Where a venue's `hours` value came from and the Okanagan date it was last
// verified, written only by server.js guardedHoursVerifyUpdate() (which also
// logs to venue_enrichment_log). NULL -- every existing row, since nothing is
// backfilled -- means "not yet verified through this system", never
// "verified closed" or "verified correct". Same check-then-ALTER pattern as
// the SEO columns above, so re-running it on any DB is a no-op.
const venueColsForHours = db.prepare(`PRAGMA table_info(venues)`).all().map((c) => c.name);
for (const col of ['hours_source', 'hours_checked_at']) {
  if (!venueColsForHours.includes(col)) {
    db.exec(`ALTER TABLE venues ADD COLUMN ${col} TEXT`);
  }
}

// Happy hour times (2026-10-14): the week the happy hour runs, in the same JSON shape as `hours` (a day with none is
// null), the page it was read on, and the Okanagan date it was checked. Written only by server.js
// guardedHappyHourUpdate(), which logs every change. NULL means not researched yet.
for (const col of ['happy_hour_times', 'happy_hour_source', 'happy_hour_checked_at']) {
  if (!venueColsForHours.includes(col)) {
    db.exec(`ALTER TABLE venues ADD COLUMN ${col} TEXT`);
  }
}

// Happy hour deals (2026-10-26): what is on special, as a JSON list of up to 6 { text, price? } lines
// ("House pints (20 oz)", "$6"), optional French lines in the same shape, the page they were read on (or
// 'venue_owner') and the Okanagan date they were checked. Written only by server.js guardedHappyHourDealsUpdate(),
// which logs every change. NULL means none known. Deals checked more than 120 days ago are hidden everywhere.
for (const col of ['happy_hour_deals', 'happy_hour_deals_fr', 'happy_hour_deals_source', 'happy_hour_deals_checked_at']) {
  if (!venueColsForHours.includes(col)) {
    db.exec(`ALTER TABLE venues ADD COLUMN ${col} TEXT`);
  }
}

// Weekly specials (2026-10-27): the deals tied to a day of the week ("Wing Wednesday: 60¢ wings"), up to 7 per venue.
// days: JSON list of mon..sun; title ≤ 40, deal ≤ 80, price ≤ 20 (optional); kind food | drink | both; start/end
// optional "HH:MM" (end may be 'close'); optional French title/deal; season_from/season_to optional 'MM-DD'; source
// the venue's own http(s) page or 'venue_owner'; checked_at the Okanagan date checked. Written only by server.js
// guardedSpecialsUpdate() (the whole list at once, compare-and-set, logged to venue_enrichment_log). Specials checked
// more than 120 days ago are hidden everywhere. Additive: nothing here touches the venues table.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_specials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  days TEXT NOT NULL,
  title TEXT NOT NULL,
  deal TEXT NOT NULL,
  price TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('food', 'drink', 'both')),
  start_time TEXT,
  end_time TEXT,
  title_fr TEXT,
  deal_fr TEXT,
  season_from TEXT,
  season_to TEXT,
  source TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_venue_specials_venue ON venue_specials(venue_id);
`);

// Weekly nights (2026-10-27): the regular nights a place hosts (trivia Tuesday, karaoke Thursday, open mic, run club),
// up to 7 per venue, the same shape as venue_specials. days: JSON list of mon..sun; kind one of the server.js
// NIGHT_KINDS; title ≤ 40, detail ≤ 80, host ≤ 40, cost ≤ 20 (optional); start/end optional "HH:MM"; frequency weekly |
// biweekly | monthly-1st | monthly-last | monthly-1st-3rd | monthly-2nd-4th; optional French title/detail; source the
// venue's own http(s) page or 'venue_owner'; checked_at the Okanagan date checked. Written only by server.js
// guardedWeeklyNightsUpdate() (the whole list at once, compare-and-set, logged to venue_enrichment_log). Nights checked
// more than 120 days ago are hidden everywhere. Additive: nothing here touches the venues table.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_weekly_nights (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  days TEXT NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  detail TEXT,
  host TEXT,
  cost TEXT,
  frequency TEXT NOT NULL DEFAULT 'weekly',
  title_fr TEXT,
  detail_fr TEXT,
  source TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_venue_weekly_nights_venue ON venue_weekly_nights(venue_id);
`);
// Pub test 7 (2026-11-10): a weekly night may run only part of the year, like a special: season_from / season_to
// 'MM-DD' (every year, may run over New Year), both NULL for all year. Additive.
for (const col of ['season_from', 'season_to']) {
  if (!db.prepare('PRAGMA table_info(venue_weekly_nights)').all().some((c) => c.name === col)) db.exec(`ALTER TABLE venue_weekly_nights ADD COLUMN ${col} TEXT`);
}

// Full easy setup (2026-11-09): which steps a restaurant's owner has answered, sent, skipped or left for later, so the
// setup can say "Welcome back" and start at the first open step. One row per venue; state is a small JSON object
// { done: { step: 'live'|'day'|'email'|'skip'|'later' } }. Holds no personal data.
db.exec(`
CREATE TABLE IF NOT EXISTS owner_point_redemptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  reward TEXT NOT NULL,
  month TEXT NOT NULL,
  points INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'scheduled', 'done', 'declined')),
  note TEXT,
  contact_email TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT,
  reviewed_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_owner_point_redemptions_month ON owner_point_redemptions (reward, month, status);
CREATE TABLE IF NOT EXISTS owner_setup_progress (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  state TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

try {
  require('./golf-data.js').initGolfData(db);
} catch (e) {
  if (e.code !== 'MODULE_NOT_FOUND') console.error('[golf-data] not loaded:', e.message);
}

// --- Seasonal status (2026-10-11, additive only) ---
// One optional row per venue recording a seasonal closure the venue itself
// announced: 'closed' (closed for the season now, optionally with a reopening
// date) or 'open_until' (open now, last day of the season known). server.js
// turns it into a dated note (seasonStateOn) that expires on its own, so a
// row can never leave a wrong label on the site. Written only through
// POST /admin/set-season, which audits every change.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_seasons (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  status TEXT NOT NULL CHECK (status IN ('closed', 'open_until')),
  until_date TEXT,
  reopens_date TEXT,
  source_url TEXT NOT NULL,
  checked_at TEXT NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// Owner portal (2026-10-15): one private edit link per venue (only a hash of
// the token is stored; the link itself is shown once when created), and the
// owner's proposed changes, which wait for admin review before anything on
// the venue changes. `changes` and `previous` are JSON objects keyed by field.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_owner_links (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  token_hash TEXT NOT NULL UNIQUE,
  contact_email TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  last_used_at TEXT
);
CREATE TABLE IF NOT EXISTS owner_change_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'superseded')),
  changes TEXT NOT NULL,
  previous TEXT NOT NULL,
  note TEXT,
  contact_name TEXT,
  ip_hash TEXT,
  submitted_at TEXT DEFAULT CURRENT_TIMESTAMP,
  notify_status TEXT,
  notify_error TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT,
  rejection_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_owner_change_requests_status ON owner_change_requests (status, submitted_at);
`);

// Owner photo uploads (2026-10-15). The image files live on the persistent
// volume (server.js OWNER_PHOTO_DIR), not in git; this table tracks them.
// preview_key is an unguessable id for viewing a photo before it is approved.
db.exec(`
CREATE TABLE IF NOT EXISTS owner_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  file TEXT NOT NULL UNIQUE,
  preview_key TEXT NOT NULL UNIQUE,
  width INTEGER,
  height INTEGER,
  bytes INTEGER,
  credit TEXT NOT NULL,
  contact_name TEXT,
  rights_confirmed_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  ip_hash TEXT,
  submitted_at TEXT DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT,
  reviewed_by TEXT,
  rejection_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_owner_photos_venue ON owner_photos (venue_id, status);
`);

// Owner videos (2026-11-05): short clips from owners that Dayton edits into social reels. The file lives in Cloudflare R2
// (object_key), uploaded straight from the owner's browser; this row is the paperwork. status: uploading (permission
// given, file not confirmed yet) -> pending (file is in the bucket, waiting for Dayton) -> approved (OK to use) or
// rejected / removed (file deleted from the bucket).
db.exec(`
CREATE TABLE IF NOT EXISTS owner_videos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  object_key TEXT NOT NULL UNIQUE,
  original_name TEXT,
  content_type TEXT,
  bytes INTEGER,
  duration_s INTEGER,
  credit TEXT NOT NULL,
  contact_name TEXT,
  contact_email TEXT,
  note TEXT,
  rights_confirmed_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'uploading' CHECK (status IN ('uploading', 'pending', 'approved', 'rejected', 'removed')),
  ip_hash TEXT,
  submitted_at TEXT DEFAULT CURRENT_TIMESTAMP,
  uploaded_at TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT,
  rejection_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_owner_videos_venue ON owner_videos (venue_id, status);
`);

// Menus (2026-10-17): an owner photographs their printed menu (or sends a PDF), the server has it read into text,
// the owner checks it and publishes. One row per attempt; the published one is shown on the venue's /menu page.
// status: draft (pages being added) -> reading -> ready (owner checking) -> published, or pending (link-only owner,
// waiting for Dayton) -> published / rejected; help = "Can you do it for me?" (sent to info@). superseded = replaced
// by a newer published menu; removed = taken down by the owner. data is the menu as JSON (sections and items).
// The page files live on the persistent volume (server.js MENU_DIR); preview_key is an unguessable id for viewing one.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_menus (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'reading', 'ready', 'pending', 'published', 'rejected', 'help', 'superseded', 'removed')),
  data TEXT,
  read_error TEXT,
  read_started_at TEXT,
  submitted_by TEXT,
  contact_name TEXT,
  contact_email TEXT,
  help_note TEXT,
  ip_hash TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  submitted_at TEXT,
  published_at TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT,
  rejection_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_venue_menus_venue ON venue_menus (venue_id, status);
CREATE TABLE IF NOT EXISTS venue_menu_files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  menu_id INTEGER NOT NULL REFERENCES venue_menus(id),
  position INTEGER NOT NULL,
  file TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('jpeg', 'pdf')),
  preview_key TEXT NOT NULL UNIQUE,
  bytes INTEGER,
  width INTEGER,
  height INTEGER,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_venue_menu_files_menu ON venue_menu_files (menu_id, position);
CREATE TABLE IF NOT EXISTS menu_reads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL,
  menu_id INTEGER NOT NULL,
  ok INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  model TEXT,
  input_tokens INTEGER,
  output_tokens INTEGER,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// Owner logins (2026-10-15): an owner creates a password from their private
// edit link; one account can manage several venues. Sessions are stored as a
// hash of the cookie value and expire after 30 days.
db.exec(`
CREATE TABLE IF NOT EXISTS owner_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  last_login_at TEXT,
  failed_logins INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT
);
CREATE TABLE IF NOT EXISTS owner_account_venues (
  account_id INTEGER NOT NULL REFERENCES owner_accounts(id),
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  added_at TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (account_id, venue_id)
);
CREATE TABLE IF NOT EXISTS owner_sessions (
  token_hash TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES owner_accounts(id),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT NOT NULL
);
-- Forgot-password links (2026-10-15): one-time, short-lived; only a hash is stored.
CREATE TABLE IF NOT EXISTS owner_password_resets (
  token_hash TEXT PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES owner_accounts(id),
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT NOT NULL,
  used_at TEXT
);
`);

// Owner decision emails (2026-10-15): an owner using only their edit link can
// leave an email on each update or photo so we can tell them the outcome.
// Review edits (2026-10-15): what the owner first sent, kept when the reviewer
// edits an update before approving it.
{
  const cols = db.prepare('PRAGMA table_info(owner_change_requests)').all().map((c) => c.name);
  if (!cols.includes('original_changes')) db.exec('ALTER TABLE owner_change_requests ADD COLUMN original_changes TEXT');
}
for (const table of ['owner_change_requests', 'owner_photos']) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
  if (!cols.includes('contact_email')) db.exec(`ALTER TABLE ${table} ADD COLUMN contact_email TEXT`);
}
// Photo order (2026-10-18): signed-in owners move their photos earlier or later
// with the arrow buttons. NULL = never moved; those follow the ordered ones, oldest first.
{
  const cols = db.prepare('PRAGMA table_info(owner_photos)').all().map((c) => c.name);
  if (!cols.includes('sort_order')) db.exec('ALTER TABLE owner_photos ADD COLUMN sort_order INTEGER');
  // Easy setup (2026-11-09): an owner on the edit link picked this photo as their main one ("Make main photo"). It
  // stays a wish until the photo is approved; approving it then makes it the main photo unless the reviewer says no.
  if (!cols.includes('main_requested')) db.exec('ALTER TABLE owner_photos ADD COLUMN main_requested INTEGER NOT NULL DEFAULT 0');
}
// Event partners (2026-10-19, JoieFarm asked): other listed businesses an owner tagged on their event. The event
// also shows on their venue pages. No foreign keys, so deleting an event or a venue never fails on this table
// (deleteVenue clears its rows; a missing event simply matches nothing).
db.exec(`
CREATE TABLE IF NOT EXISTS event_partner_venues (
  event_id INTEGER NOT NULL,
  venue_id INTEGER NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (event_id, venue_id)
);
CREATE INDEX IF NOT EXISTS idx_event_partner_venues_venue ON event_partner_venues (venue_id);
`);
// Main photo position (2026-10-19, JoieFarm asked): the venue banner crops its main photo to a wide strip, so a
// signed-in owner can slide the photo up or down. pos_y is the CSS object-position height (0 = show the top,
// 100 = the bottom). One row per photo (path without ?v=), so it applies only while that photo is the main one
// and comes back if the owner makes it main again. No row = centred, as before.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_photo_positions (
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  image_path TEXT NOT NULL,
  pos_y INTEGER NOT NULL CHECK (pos_y BETWEEN 0 AND 100),
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_by TEXT,
  PRIMARY KEY (venue_id, image_path)
);
`);

// Owner event changes (2026-10-15): an owner's change to an event that is
// already live waits here for review; approving it updates the event.
db.exec(`
CREATE TABLE IF NOT EXISTS owner_event_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  submission_id INTEGER NOT NULL REFERENCES event_submissions(id),
  event_id INTEGER NOT NULL REFERENCES events(id),
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  data TEXT NOT NULL,
  contact_email TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'superseded')),
  submitted_at TEXT DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT,
  reviewed_by TEXT,
  rejection_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_owner_event_changes_status ON owner_event_changes (status, submitted_at);
`);

// Restaurant cuisines (2026-11-09): up to 3 food labels and one "kind of place" for a restaurant. venues.cuisine keeps
// the first label (every existing reader keeps working); cuisines is a JSON list of 1-3 labels, the first equal to
// venues.cuisine. Kept off the venues table so the venue API and every list that reads venues stay as they are.
// Written only by server.js writeVenueCuisines() (owner saves) and guardedCuisinesUpdate() (research), both logged.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_cuisines (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  cuisines TEXT,
  place_type TEXT,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// Complete & Verified reminders (2026-11-09): one email per business address per hours-check cycle (cycle_key is the
// hours_checked_at date the reminder was about), so a reminder never goes twice. token_hash is the private one-tap
// "my hours are right" link (only its hash stored), good for 14 days. Opt-outs: addresses that said "no more reminders".
db.exec(`
CREATE TABLE IF NOT EXISTS badge_reminders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  cycle_key TEXT NOT NULL,
  email TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  sent_at TEXT DEFAULT CURRENT_TIMESTAMP,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  UNIQUE (venue_id, cycle_key, email)
);
CREATE TABLE IF NOT EXISTS badge_reminder_optout (
  email TEXT PRIMARY KEY,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// Venue links (2026-10-15): menu, booking and social links an owner sends
// (approved like every owner change). Kept off the venues table so the
// venue API and every list that reads venues stay exactly as they are.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_links (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  menu_url TEXT,
  booking_url TEXT,
  instagram_url TEXT,
  facebook_url TEXT,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);
// The months a seasonal business opens every year, "5-10" (May to October) or "11-4" (winter); NULL = all year.
// Set by the owner (2026-10-17); server.js turns it into the same season notes as venue_seasons.
if (!db.prepare('PRAGMA table_info(venue_links)').all().some((c) => c.name === 'open_months')) {
  db.exec('ALTER TABLE venue_links ADD COLUMN open_months TEXT');
}
// Brewery test 3 (2026-11-13): the owner's own season wins over a researched one. When an owner saves their season
// (open_months, from setup or the portal), the researched venue_seasons row is kept but marked superseded_at, so it
// stops showing; an Undo back to no season clears the mark, and a later POST /admin/set-season writes a fresh row.
// Added once: a row the owner already overrode (their own logged season save, still the one in use, made after the
// row was last set) is marked the same way. Other researched rows are untouched.
if (!db.prepare('PRAGMA table_info(venue_seasons)').all().some((c) => c.name === 'superseded_at')) {
  db.exec('ALTER TABLE venue_seasons ADD COLUMN superseded_at TEXT');
  db.exec(`UPDATE venue_seasons SET superseded_at = CURRENT_TIMESTAMP WHERE venue_id IN (
    SELECT l.venue_id FROM venue_links l JOIN venue_enrichment_log e ON e.venue_id = l.venue_id
    WHERE l.open_months IS NOT NULL AND e.field_name = 'open_months' AND e.source = 'venue_owner' AND e.new_value = l.open_months
      AND e.created_at >= COALESCE(venue_seasons.updated_at, ''))`);
}
// TikTok (pub test 9, 2026-11-10): the owner's TikTok profile, https://www.tiktok.com/@handle. Live straight away like
// Instagram; NULL = none. Additive: older rows read as no TikTok.
if (!db.prepare('PRAGMA table_info(venue_links)').all().some((c) => c.name === 'tiktok_url')) {
  db.exec('ALTER TABLE venue_links ADD COLUMN tiktok_url TEXT');
}

// Visitor photos & tips (2026-10-17, drafts/visitor-photos-tips-plan.md): a
// visitor sends a short tip and/or up to 3 photos for a listing. It stays
// 'unconfirmed' until they click the emailed link (only its hash is kept),
// then 'pending' until Dayton approves it on /admin/review. email is private:
// it is never shown on a page or returned by an API. display_name is the
// first name and last initial the server made from what they typed. Photo
// files live with the owner photos on the persistent volume (server.js
// OWNER_PHOTO_DIR); preview_key is an unguessable id for viewing one before
// it is approved. lang is the page they sent it from ('en' or 'fr'), so the
// emails and the confirm page use their language.
db.exec(`
CREATE TABLE IF NOT EXISTS visitor_contributions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  display_name TEXT NOT NULL,
  email TEXT NOT NULL,
  tip TEXT,
  status TEXT NOT NULL DEFAULT 'unconfirmed' CHECK (status IN ('unconfirmed', 'pending', 'approved', 'rejected', 'removed')),
  confirm_token_hash TEXT UNIQUE,
  confirm_expires_at TEXT,
  confirmed_at TEXT,
  rights_confirmed_at TEXT NOT NULL,
  honesty_confirmed_at TEXT NOT NULL,
  ip_hash TEXT,
  lang TEXT NOT NULL DEFAULT 'en',
  submitted_at TEXT DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT,
  reviewed_by TEXT,
  rejection_reason TEXT,
  reported_count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_visitor_contributions_venue ON visitor_contributions (venue_id, status);
CREATE INDEX IF NOT EXISTS idx_visitor_contributions_status ON visitor_contributions (status, submitted_at);
CREATE INDEX IF NOT EXISTS idx_visitor_contributions_email ON visitor_contributions (email, submitted_at);
CREATE TABLE IF NOT EXISTS visitor_contribution_photos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contribution_id INTEGER NOT NULL REFERENCES visitor_contributions(id),
  file TEXT NOT NULL UNIQUE,
  preview_key TEXT NOT NULL UNIQUE,
  width INTEGER,
  height INTEGER,
  bytes INTEGER,
  made_main_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_visitor_contribution_photos_contribution ON visitor_contribution_photos (contribution_id);
`);

// Notes Dayton sends a visitor about their tip or photo (2026-10-23), from /admin/review or the token API.
// result is what the send returned ('sent', 'failed', 'no_address', 'email_off'); only 'sent' counts
// towards the 3-a-day limit per item. The visitor's address is never copied here.
db.exec(`
CREATE TABLE IF NOT EXISTS visitor_contribution_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contribution_id INTEGER NOT NULL REFERENCES visitor_contributions(id),
  message TEXT NOT NULL,
  sent_by TEXT NOT NULL,
  sent_at TEXT DEFAULT CURRENT_TIMESTAMP,
  result TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_visitor_contribution_notes_contribution ON visitor_contribution_notes (contribution_id, sent_at);
`);

// Edit links survive a re-send (2026-10-18): asking /owner/link for a new link
// no longer kills the one the owner is using. The old link's hash moves to
// prev_token_hash and keeps working until the new link is first opened.
{
  const cols = db.prepare('PRAGMA table_info(venue_owner_links)').all().map((c) => c.name);
  if (!cols.includes('prev_token_hash')) db.exec('ALTER TABLE venue_owner_links ADD COLUMN prev_token_hash TEXT');
  db.exec('CREATE INDEX IF NOT EXISTS idx_venue_owner_links_prev ON venue_owner_links (prev_token_hash)');
  // Portal opens (2026-11-09): when a business first and last opened its private link, and how many times.
  for (const [col, def] of [['first_opened_at', 'TEXT'], ['last_opened_at', 'TEXT'], ['open_count', 'INTEGER NOT NULL DEFAULT 0']]) {
    if (!cols.includes(col)) db.exec(`ALTER TABLE venue_owner_links ADD COLUMN ${col} ${def}`);
  }
}

// Claim this listing (2026-10-18): a business owner with no edit link (no
// email on file, or a changed email) asks to take over their listing. Dayton
// checks it against the phone, website and email we have, then approves it on
// /admin/review, which makes an edit link for the claimant's email. role is
// owner/manager/staff/other; verify_method is how we can check them (call the
// listed number, the website shows their email, a message from the business's
// social account, or other). lang is the page they sent it from.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_claims (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'staff', 'other')),
  email TEXT NOT NULL,
  phone TEXT NOT NULL,
  verify_method TEXT NOT NULL CHECK (verify_method IN ('call', 'website', 'social', 'other')),
  verify_detail TEXT,
  message TEXT,
  lang TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  ip_hash TEXT,
  submitted_at TEXT DEFAULT CURRENT_TIMESTAMP,
  notify_status TEXT,
  notify_error TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT,
  rejection_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_venue_claims_status ON venue_claims (status, submitted_at);
CREATE INDEX IF NOT EXISTS idx_venue_claims_venue ON venue_claims (venue_id, status);
`);

// Seasonal hours and special closures (2026-10-18), set by owners on their edit page. Kept off the venues table so
// hours research that rewrites venues.hours never wipes them. seasons: JSON list of
// { from: 'MM-DD', to: 'MM-DD', label, hours: { mon: [["10:00","16:00"]], ... } } (every year; may run over New
// Year). closures: JSON list of { from: 'YYYY-MM-DD', to: 'YYYY-MM-DD', note }. server.js hoursWithExtras() hands
// them to hours.js with the weekly hours.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_hours_extra (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  seasons TEXT,
  closures TEXT,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);
// Indoor test 11 (2026-11-19; Kim, a science centre closed Sundays and Mondays but open on long-weekend Mondays): the usual
// week's own "Open on holidays" (the same choice a stretch of other hours stores as holidays: true). 1 = on.
if (!db.prepare('PRAGMA table_info(venue_hours_extra)').all().some((c) => c.name === 'holidays')) db.exec('ALTER TABLE venue_hours_extra ADD COLUMN holidays INTEGER');
// One-day hours (2026-12-03): JSON list of { date: 'YYYY-MM-DD', hours: [["10:00","15:00"]], note } -- an early close or a
// late open on ONE date (Dec 24), set with POST /admin/set-date-hours. hours.js reads it for that date only.
if (!db.prepare('PRAGMA table_info(venue_hours_extra)').all().some((c) => c.name === 'date_hours')) db.exec('ALTER TABLE venue_hours_extra ADD COLUMN date_hours TEXT');

// Plan your visit (2026-10-29): what a visitor needs before driving out, from the venue's own site -- for a winery its
// tastings (price, booking), extras, group rule, on-site restaurant and winter hours. info: canonical JSON
// { rows: [{ label, text, venue_id?, url? }], booking_url, source_url, checked_at }; server.js guardedVisitInfoUpdate.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_visit_info (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  info TEXT NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// Average spend per person (2026-11-08): one main + one non-alcoholic drink, whole dollars. Stored only; nothing shows
// it publicly until AVG_SPEND_PUBLIC=1. source 'research' (menu price research) or 'owner' (the owner's own number,
// which research never overwrites). info: canonical JSON { amount, source, source_url, basis, checked_at };
// server.js guardedAvgSpendUpdate.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_avg_spend (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  amount INTEGER NOT NULL,
  source TEXT NOT NULL,
  info TEXT NOT NULL,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// "We don't have one" (2026-11-08): items of the owner portal's completeness list that the owner told us their place
// does not offer (no happy hour, no Instagram, no takeout...). Owner portal only: nothing public reads it. It counts the
// item as done in their score, and our research never adds that item back while it is here. server.js venueNotOffered.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_not_offered (
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  item TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (venue_id, item)
);
`);

// Instant owner edits (2026-10-18): a signed-in owner's hours, season, phone, description, badges, happy hour and
// price range go live at once. The row is still written to owner_change_requests (status 'approved', instant = 1,
// reviewed_by 'owner:<email>') as the audit trail, with what it replaced in `previous`; undo_meta keeps the hours
// provenance it replaced, and undone_at / undone_by record an Undo from /admin/review.
{
  const cols = db.prepare('PRAGMA table_info(owner_change_requests)').all().map((c) => c.name);
  for (const [name, type] of [['instant', 'INTEGER NOT NULL DEFAULT 0'], ['undo_meta', 'TEXT'], ['undone_at', 'TEXT'], ['undone_by', 'TEXT']]) {
    if (!cols.includes(name)) db.exec(`ALTER TABLE owner_change_requests ADD COLUMN ${name} ${type}`);
  }
}

// French portal (2026-10-18): the language of the page an owner sent something from ('fr', or NULL for English), so
// the email telling them it was approved or not is in that language.
for (const t of ['owner_change_requests', 'owner_photos', 'event_submissions', 'owner_event_changes', 'venue_menus']) {
  const cols = db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
  if (cols.length && !cols.includes('lang')) db.exec(`ALTER TABLE ${t} ADD COLUMN lang TEXT`);
}

// Portal polish (2026-10-18): owner_accounts.lang is the language of the portal page the owner last signed in or made
// their login from ('fr' or 'en'), so the access emails ("new login added", "access removed") reach them in it.
// owner_change_requests.undo_reason is the reason Dayton gave when undoing an instant change (shown to the owner).
{
  const acc = db.prepare('PRAGMA table_info(owner_accounts)').all().map((c) => c.name);
  if (acc.length && !acc.includes('lang')) db.exec('ALTER TABLE owner_accounts ADD COLUMN lang TEXT');
  const ocr = db.prepare('PRAGMA table_info(owner_change_requests)').all().map((c) => c.name);
  if (ocr.length && !ocr.includes('undo_reason')) db.exec('ALTER TABLE owner_change_requests ADD COLUMN undo_reason TEXT');
}

// French advisories (2026-10-19, round 7): collection_items.note_fr is the French wording of a note (today only shown
// for 'advisory' notes, on /fr pages). NULL means no French yet; the French page then uses a known-phrasing fallback.
{
  const ci = db.prepare('PRAGMA table_info(collection_items)').all().map((c) => c.name);
  if (ci.length && !ci.includes('note_fr')) db.exec('ALTER TABLE collection_items ADD COLUMN note_fr TEXT');
}

// Removed places (2026-10-19, round 8): one row per listing deleted from the site, so its old address answers
// 410 "This place has closed" with similar places nearby instead of a plain 404. server.js deleteVenue() writes a row
// in the same transaction as the delete; a place listed again under the same address simply shows again (the venue
// lookup comes first). Seeded with the listings removed on 2026-10-19, before this table existed.
db.exec(`
CREATE TABLE IF NOT EXISTS removed_venues (
  region TEXT NOT NULL,
  type TEXT NOT NULL,
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  venue_id INTEGER,
  removed_at TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (region, type, slug)
);
`);
{
  const seed = db.prepare('INSERT OR IGNORE INTO removed_venues (region, type, slug, name, latitude, longitude, venue_id, removed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
  for (const r of [
    ['kelowna', 'restaurant', 'the-hot-box', 'The Hot Box', 49.86252, -119.49419, 691],
    ['kelowna', 'restaurant', 'tori-dori-japanese-chicken-grill', 'TORI DORI Japanese Chicken & Grill', 49.89384, -119.48411, 644],
    ['okanagan-falls', 'winery', 'ramification-cellars', 'Ramification Cellars', 49.2840843, -119.5231704, 862],
    ['osoyoos', 'restaurant', 'canco-gas-station-curries-more', 'Canco Gas Station - Curries & More', 49.0367792, -119.4773783, 120],
    ['penticton', 'cafe', 'south-main-market', 'South Main Market', 49.4629215, -119.5789237, 1626],
    ['penticton', 'restaurant', 'queen-city-eats', 'Queen City Eats', null, null, 531],
    ['west-kelowna', 'restaurant', 'beef-broccoli', 'Beef Broccoli', 49.8345156, -119.6186746, 915],
    ['kelowna', 'restaurant', 'misato-s-kitchen', "Misato's Kitchen", 49.885222, -119.493323, 901],
  ]) seed.run(...r, '2026-10-19');
}

// Build My Trip demand log (Stage 1, 2026-11-05). Anonymous: one row per
// day + rotating visitor hash + venue + kind, so we can count how many
// different visitors were shown / added a business. No IP, name or email.
db.exec(`
CREATE TABLE IF NOT EXISTS trip_demand_events (
  day TEXT NOT NULL,
  visitor TEXT NOT NULL,
  venue_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (day, visitor, venue_id, kind)
);
CREATE INDEX IF NOT EXISTS idx_trip_demand_venue ON trip_demand_events (venue_id, kind, day);
`);

// Site event counts (2026-11-05): per day, how often each fixed-list feature event happened. Counts only, no visitor id.
db.exec(`
CREATE TABLE IF NOT EXISTS site_event_counts (
  day TEXT NOT NULL,
  name TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, name)
);
`);

// Business activity counts (2026-11-05): per day and business, page views and link clicks. Counts only, no visitor id.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_event_counts (
  day TEXT NOT NULL,
  venue_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, venue_id, name)
);
`);

// Event click sheet (2026-11-05): per day and event, page views and clicks by item. Counts only, no visitor id.
db.exec(`
CREATE TABLE IF NOT EXISTS event_click_counts (
  day TEXT NOT NULL,
  event_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event_id, name)
);
`);

// The Monday "what changed" email (2026-11-06): one row per Monday so it is sent once.
db.exec(`
CREATE TABLE IF NOT EXISTS digest_log (
  week TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  result TEXT NOT NULL DEFAULT 'pending',
  sent_at TEXT
);
`);

// Dayton's dashboard to-do list (2026-11-29): which items in data/dashboard-todo.json he tapped Done on.
db.exec(`
CREATE TABLE IF NOT EXISTS dashboard_todo_done (
  id TEXT PRIMARY KEY,
  done_at TEXT NOT NULL
);
`);

// Daily tracking-health check (2026-11-06): one row per day so an outage email is sent once.
db.exec(`
CREATE TABLE IF NOT EXISTS health_alert_log (
  day TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  result TEXT NOT NULL DEFAULT 'pending',
  signature TEXT
);
`);

// Broken pages (2026-11-06): per day, who asked (visitor / crawler / probe), the missing address and where the link was. Counts only.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_arrival_points (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venue_id INTEGER NOT NULL REFERENCES venues(id),
  file TEXT NOT NULL,
  preview_key TEXT NOT NULL UNIQUE,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  device_lat REAL,
  device_lng REAL,
  accuracy_m REAL,
  distance_m INTEGER,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'replaced')),
  review_reasons TEXT,
  submitted_by TEXT,
  submitted_at TEXT DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT,
  reviewed_by TEXT,
  rejection_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_arrival_venue ON venue_arrival_points (venue_id, status);
`);

db.exec(`
CREATE TABLE IF NOT EXISTS page_counts (
  day TEXT NOT NULL,
  page TEXT NOT NULL,
  name TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, page, name)
);
`);

db.exec(`
CREATE TABLE IF NOT EXISTS not_found_counts (
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  path TEXT NOT NULL,
  ref TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, path, ref)
);
`);

// What people search for on our own site (2026-11-06): per day, where (site / trip), cleaned words and found-or-not. Counts only.
db.exec(`
CREATE TABLE IF NOT EXISTS search_term_counts (
  day TEXT NOT NULL,
  source TEXT NOT NULL,
  term TEXT NOT NULL,
  found INTEGER NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, source, term, found)
);
`);

// How people find us (2026-11-06): per day, kind (visit / ai_fetch / crawl), source and page. Counts only, no visitor id.
db.exec(`
CREATE TABLE IF NOT EXISTS referral_counts (
  day TEXT NOT NULL,
  kind TEXT NOT NULL,
  source TEXT NOT NULL,
  page TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, source, page)
);
`);

// Restore missing public visitor pins from the venues' official directions.
const fillVisitorPin = db.prepare(`
  UPDATE venues
  SET address = ?, latitude = ?, longitude = ?, updated_at = CURRENT_TIMESTAMP
  WHERE region = ? AND slug = ? AND redirect_to IS NULL
    AND (latitude IS NULL OR longitude IS NULL OR (latitude = 0 AND longitude = 0))
`);
// https://roomandpillarspa.com/pages/contact-us
fillVisitorPin.run('Unit 100, 1546 Harvey Ave', 49.8822793, -119.464409, 'kelowna', 'room-and-pillar-spa');
// https://okanaganwarriors.ca/qa/
fillVisitorPin.run('Marron Valley Road', 49.3943595, -119.6916885, 'penticton', 'okanagan-warriors-adventure');

// "Type it up for me" for more than menus (2026-11-09): happy hour and weekly specials sent from the setup as a file,
// a photo or a website address are kept as their own venue_menus row (help_kind 'happy_hour' | 'specials'), so they
// never mix with the venue's menu pages. NULL = a menu, as before.
if (!db.prepare('PRAGMA table_info(venue_menus)').all().some((c) => c.name === 'help_kind')) {
  db.exec('ALTER TABLE venue_menus ADD COLUMN help_kind TEXT');
}

// Researched menus (Dayton, 2026-11-16): a menu typed up from the venue's own website by us, not the owner. source
// 'owner' (default, every menu before this) | 'research'; source_url = the venue's menu page; source_checked_at = the
// day we checked it; owner_confirmed_at = when the owner tapped "This is right". A research menu that the owner has not
// confirmed is noindex and left out of the sitemap, and never makes the venue "Verified by the business".
{
  const cols = db.prepare('PRAGMA table_info(venue_menus)').all().map((c) => c.name);
  if (!cols.includes('source')) db.exec("ALTER TABLE venue_menus ADD COLUMN source TEXT NOT NULL DEFAULT 'owner'");
  if (!cols.includes('source_url')) db.exec('ALTER TABLE venue_menus ADD COLUMN source_url TEXT');
  if (!cols.includes('source_checked_at')) db.exec('ALTER TABLE venue_menus ADD COLUMN source_checked_at TEXT');
  if (!cols.includes('owner_confirmed_at')) db.exec('ALTER TABLE venue_menus ADD COLUMN owner_confirmed_at TEXT');
}

// Owner-only restaurant features (Dayton, 2026-11-09): six yes/no answers only the business gives (never researched):
// local_drinks, heated_patio, wheelchair_accessible, locally_owned, takes_reservations, takeout. Kept in their own table
// so the venues row, the public API and the badge guide pages don't change. features: JSON { key: true }.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_owner_features (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  features TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// Pub answers only the business gives (Dayton, 2026-11-10; never researched): when the kitchen closes, who's welcome
// (adults only / minors with an adult until a time / all ages) and which sports are shown on how many TVs.
// info: JSON { kitchen: { mode, closes, note }, minors: { policy, until, note }, sports: { list, tvs } } (keys optional).
db.exec(`
CREATE TABLE IF NOT EXISTS venue_pub_info (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  info TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// Café answers only the business gives (Dayton, 2026-11-10; never researched): what they serve, dietary details,
// staying a while (seats, laptops, outlets, quiet), ordering (online link, pre-orders), coffee, and the "sells out
// early" tip. info: JSON { serves, diet, stay, order, coffee, sellout, year } (keys optional). Additive: a café with no
// row reads and shows exactly as before.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_cafe_info (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  info TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);
// Winery answers only the business gives (Dayton, 2026-11-12; never researched): food here (and a restaurant with no page
// of its own), tasting fee and whether it is waived with a purchase, how people visit, groups and tour buses, the
// off-season answer (all year / seasonal / by appointment, with the walk-in season) and up to two experiences.
// info: JSON (keys optional). Additive: a winery with no row reads and shows exactly as before.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_winery_info (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  info TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);
// Brewery answers only the business gives (Dayton, 2026-11-12; drafts/brewery-portal-2026-11-12/SPEC-breweries.md; never
// researched): food here, outside food, the kitchen close time, the flight price and "no flights", the to-go chips and
// who's welcome (the pub answer's shape). info: JSON (keys optional). Additive: a brewery with no row reads as before.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_brewery_info (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  info TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);
// Tour answers only the operator gives (Dayton, 2026-11-16: "build the tours setup"; never researched): the kinds of tour,
// how long, how far ahead to book, who can come, a private tour price, the season answer and the price per person.
// info: JSON (keys optional). Additive: a tour with no row reads and shows exactly as before.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_tour_info (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  info TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);
// Indoor places' answers only the owner gives (2026-11-19, the indoor easy setup; never researched): the kinds of place,
// a typical visit, walk-ins or book ahead, who can come, the season answer and the adult price (or free / by donation).
// Shops & Outfitters (2026-11-29, the shop portal): the owner's own answers ({ kinds, rentals, repairs, cuisine_was }).
// Owner-only, never researched. Additive: a shop with no row reads and shows exactly as before.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_shop_info (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  info TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);
// info: JSON (keys optional). Additive: an indoor place with no row reads and shows exactly as before.
db.exec(`
CREATE TABLE IF NOT EXISTS venue_indoor_info (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  info TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
-- Sports & recreation and golf (2026-11-20, the sport easy setup): the same answers for types 'sport' and 'golf'
-- (server.js venueIndoorInfo reads both tables; writeVenueIndoorInfo writes a sport or golf listing's here). Owner-only.
CREATE TABLE IF NOT EXISTS venue_sport_info (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  info TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);
// Owner events sent without a start time (2026-11-11): the occurrence says "Time to be confirmed" only when this flag is
// set on approval. Other untimed occurrences (imports, exhibitions) stay date-only, as before.
if (!db.prepare('PRAGMA table_info(event_occurrences)').all().some((c) => c.name === 'time_tbc')) {
  db.exec('ALTER TABLE event_occurrences ADD COLUMN time_tbc INTEGER NOT NULL DEFAULT 0');
}

// "This weekend" email list (2026-11-16, weekend-email.js): one row per address (stored lower-case). Double opt-in: an
// address gets the digest only after confirmed_at is set from the emailed link; unsubscribed_at stops it for good (a new
// sign-up must confirm again). weekend_email_sends has one row per weekend (its Friday) and subscriber, written before
// the email goes out, so nobody gets the same weekend twice.
db.exec(`
CREATE TABLE IF NOT EXISTS weekend_email_subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  lang TEXT NOT NULL DEFAULT 'en',
  source TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  confirm_token TEXT UNIQUE,
  confirm_sent_at TEXT,
  confirmed_at TEXT,
  unsubscribe_token TEXT NOT NULL UNIQUE,
  unsubscribed_at TEXT,
  last_sent_at TEXT,
  last_sent_weekend TEXT
);
CREATE TABLE IF NOT EXISTS weekend_email_sends (
  weekend TEXT NOT NULL,
  subscriber_id INTEGER NOT NULL REFERENCES weekend_email_subscribers(id),
  status TEXT NOT NULL,
  error TEXT,
  attempted_at TEXT DEFAULT CURRENT_TIMESTAMP,
  sent_at TEXT,
  PRIMARY KEY (weekend, subscriber_id)
);
`);

// The weekend email sends itself (2026-11-21, weekend-email-auto.js; only with WEEKEND_EMAIL_AUTO=on): one row per weekend
// (its Friday). preview_state / send_state are claimed with conditional UPDATEs so the Wednesday preview, the Thursday
// send and any "not sent because..." note each happen once, across ticks, restarts and servers. held_at: the admin's hold.
db.exec(`
CREATE TABLE IF NOT EXISTS weekend_email_auto (
  weekend TEXT PRIMARY KEY,
  held_at TEXT,
  held_by TEXT,
  preview_state TEXT,
  preview_at TEXT,
  send_state TEXT,
  send_attempts INTEGER NOT NULL DEFAULT 0,
  claimed_at TEXT,
  sent_at TEXT,
  decided_at TEXT,
  note_state TEXT,
  detail TEXT
);
`);

// Temporary items that end by themselves (2026-11-21): an advisory (collection_items.until_date, 'YYYY-MM-DD', the last
// day it shows, Pacific) and temporary hours (venue_hours_extra.temp_hours, JSON { until, hours, regular, ... }: the
// regular week the venue goes back to after `until`). server.js expireTemporaryItems() applies them; see there.
if (!db.prepare('PRAGMA table_info(collection_items)').all().some((c) => c.name === 'until_date')) db.exec('ALTER TABLE collection_items ADD COLUMN until_date TEXT');
if (!db.prepare('PRAGMA table_info(venue_hours_extra)').all().some((c) => c.name === 'temp_hours')) db.exec('ALTER TABLE venue_hours_extra ADD COLUMN temp_hours TEXT');

// Stay info (2026-11-20, places-to-stay.js): one JSON object of extra facts per place to stay (type 'stay'), in the
// shape of drafts/stays-2026-11/stay-info-schema.md. Written only through POST /admin/stay-info (validated there, one
// venue_enrichment_log row per change); batch_id is the research batch that last wrote it.
db.exec(`
CREATE TABLE IF NOT EXISTS stay_info (
  venue_id INTEGER PRIMARY KEY REFERENCES venues(id),
  info_json TEXT NOT NULL,
  updated_at TEXT,
  batch_id TEXT
);
`);

// Commission earnings (2026-11-21, commissions-page.js): what each affiliate program says we earned, typed in by hand on
// /admin/dashboard/commissions (no partner sends it to us). One line per month, program and site; saving the same three
// again replaces the line. amount_cents in the currency given (CAD or USD). Admin only; nothing about visitors.
db.exec(`
CREATE TABLE IF NOT EXISTS commission_earnings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  month TEXT NOT NULL,
  program TEXT NOT NULL,
  site TEXT NOT NULL,
  bookings INTEGER,
  amount_cents INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'CAD',
  status TEXT NOT NULL DEFAULT 'pending',
  note TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (month, program, site)
);
`);

module.exports = db;
