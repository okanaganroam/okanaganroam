# Hours that change on particular dates (set-date-hours / hours-changes)

One tool for holiday early closes and late opens, different hours for a stretch, closures (wildfire, smoke, flood, road
closed) and "closed until further notice". Every reader (cards, venue page, Open Now / Roam Now, the map, Build My Trip,
JSON-LD, the API) reads it through hours.js, so they all agree, and it goes away by itself after its last date.

All routes take the admin bearer token, need `reason` + `batch_id`, and write `venue_enrichment_log` rows
(`hours_dates` / `hours_closures`) under the batch_id. Claimed ("Verified by the business") listings are refused for hours;
closures are not refused but are flagged `claimed: true` in the results.

## One venue
`POST /admin/set-date-hours` `{ id, date | from + to, close, [open], [hours: [["10:00","15:00"]]], note, source_url, remove, expected_current, allow_closed_day, reason, batch_id }`
`POST /admin/set-closure` `{ id, from, to, note, source_url, remove, reason, batch_id }` (dated closures as before)

## Many venues (the usual way)
`POST /admin/hours-changes`, always with `"dry_run": true` first, then again without it:
- items: `{ batch_id, reason, items: [{ id, holiday: "christmas_eve", year: 2026, close: "15:00", note: "Last tour 2 PM", source_url }, ...] }`
- one change for an area: `{ batch_id, reason, selector: { region: "whistler", types: ["restaurant"] }, change: { closed: true, from: "2026-12-20", to: "2026-12-22", note: "Closed due to wildfire", source_url } }`
- no end date: `change: { until_further_notice: true, from: "2026-12-20", note: "Closed due to wildfire", source_url }` (stays until removed with `remove: true`)
- a saved template: `{ batch_id, reason, template: "christmas", year: 2027 }` reads `data/hours-templates/christmas.json` (`{ items: [{ id, holiday, close | open+close | hours | closed, note, source_url }] }`). Holiday names: see `HOLIDAY_KEYS` in server.js. Re-verify each venue's page before re-applying a year; the dry run shows what it would show.
- each venue is reported separately (`ok`, `changed`, `showing`, `reason`); one refusal does not stop the others. Up to 300 per call.

`POST /admin/hours-changes/undo` `{ batch_id, dry_run? }` puts the batch back (a venue changed since is skipped and reported).
`GET /admin/hours-changes` lists every upcoming change, including closures with no end date.

## Wording
Notice on the card and venue page: "Closes at 3 PM on Dec 24. Last tour 2 PM." / "Closes at 3 PM Dec 24–28." / "Open 12 PM–3 PM on Dec 24." / "Closed due to wildfire" (closure note) / "Closed until further notice." Hours notices show a week ahead.

## Not done yet
The source link is stored, audited and in the API but not yet drawn as a link on the venue page. Owners cannot edit these in the portal.
