// Codex outdoor rounds (2026-11-28): the practice outdoor businesses as their "owners" left them after each round (a
// lavender and petting farm, a zipline and aerial park, a riding stable, a Saturday farmers' market, a desert centre, a
// floating water park, a community ski hill, tandem paragliding), exported to tests/fixtures/outdoor-kinds.json. Placed
// straight into the (throwaway) test database, with a café and a restaurant in each of their towns, for
// tests/outdoor-kinds-scenarios.test.js. `regions` maps a fixture's town to another one (the Whistler copy of the site).
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const ALL = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'outdoor-kinds.json'), 'utf8'));
const WK = (o, c) => JSON.stringify(Object.fromEntries(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((d) => [d, [[o, c]]])));

function place(app, db, F, region) {
  const v = app.createVenue({ ...F.venue, region: region || F.venue.region });
  db.prepare("UPDATE venues SET hours_source = 'venue_owner' WHERE id = ?").run(v.id);
  const ln = F.links || {};
  db.prepare('INSERT INTO venue_links (venue_id, booking_url, menu_url, open_months) VALUES (?, ?, ?, ?)').run(v.id, ln.booking_url || null, ln.menu_url || null, ln.open_months || null);
  db.prepare('INSERT INTO venue_hours_extra (venue_id, seasons, closures) VALUES (?, ?, ?)').run(v.id, (F.hours_extra || {}).seasons || null, (F.hours_extra || {}).closures || null);
  db.prepare('INSERT INTO venue_visit_info (venue_id, info) VALUES (?, ?)').run(v.id, JSON.stringify(F.visit_info));
  db.prepare('INSERT INTO venue_sport_info (venue_id, info) VALUES (?, ?)').run(v.id, JSON.stringify(F.sport_info));
  db.prepare('INSERT INTO venue_owner_features (venue_id, features) VALUES (?, ?)').run(v.id, JSON.stringify(F.owner_features || {}));
  for (const it of F.not_offered || []) db.prepare('INSERT INTO venue_not_offered (venue_id, item) VALUES (?, ?)').run(v.id, it);
  if (F.menu) db.prepare("INSERT INTO venue_menus (venue_id, status, data, submitted_by, submitted_at, published_at, source) VALUES (?, 'published', ?, 'owner-link', datetime('now'), datetime('now'), 'owner')").run(v.id, JSON.stringify(F.menu));
  return v.id;
}

// -> { farm: venue, adventurepark: venue, ... } keyed by the owner's kind.
function placeAll(app, db, regions = {}) {
  const out = {};
  let k = 0;
  for (const F of ALL) {
    const region = regions[F.venue.region] || F.venue.region;
    const id = place(app, db, F, region);
    for (const [type, cuisine, o, c] of [['cafe', 'Coffee', '07:00', '16:00'], ['restaurant', 'Canadian', '11:00', '21:00']]) {
      app.createVenue({ name: `Fixture ${type} ${++k}`, slug: `fixture-${type}-${k}`, region, type, cuisine, hours: WK(o, c), rating: 4.5, reviews: 120, latitude: (F.venue.latitude || 49.9) + 0.004, longitude: (F.venue.longitude || -119.5) + 0.004, address: `${k} Main St`, description: `A ${type} in town.`, website: `https://fixture${k}.example.com/` });
    }
    out[F.key] = id;
  }
  for (const c of ['clearVenueCaches', 'clearHoursExtraCache', 'clearVenueIndoorInfoCache', 'clearVenueOwnerFeaturesCache']) if (app[c]) app[c]();
  // The Plan your visit rows are rewritten from the owner's answers, as a save would (so the test reads today's writer).
  for (const key of Object.keys(out)) { if (app.writeIndoorVisitRows) app.writeIndoorVisitRows(out[key]); if (app.indoorCardPrice) app.indoorCardPrice(out[key]); out[key] = app.getVenue(out[key]); }
  return out;
}

module.exports = { placeAll, ALL };
