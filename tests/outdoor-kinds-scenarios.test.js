// Codex outdoor rounds 7 to 14 (2026-11-28), as one automatic check: what Build My Trip, search and the cards say about
// one owner-set-up business of each outdoor kind, as its owner left it (tests/outdoor-kinds-fixture.js). Each scenario is
// a request a tester typed and what the answer must (and must never) say. Dates are worked out from today, so the
// scenarios keep meaning "next July" and "next January".
// Runs on a throwaway database (like server.test.js); put okanagan.db back afterwards.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');

const DB_FILE = path.join(__dirname, '..', 'okanagan.db');
for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
process.env.ENRICHMENT_ADMIN_TOKEN = 'outdoor-kinds-scenarios-token';
process.env.TRIP_PLANNER_V3 = 'on';
process.env.DISCOVERY_SEARCH = 'on';
process.env.OUTDOOR_SETUP_KINDS = 'all';
delete process.env.BREVO_API_KEY;
delete process.env.BADGE_REMINDERS;
const app = require('../server.js');
const db = require('../db.js');
const FX = require('./outdoor-kinds-fixture.js');
app.setVenueSubmissionTransport(async () => {});
if (app.setOwnerEmailTransport) app.setOwnerEmailTransport(async () => {});

// The towns the fixtures sit in. The Whistler copy of the site maps them onto its own towns here.
const REGIONS = {};
const TOWN = { farm: 'Lake Country', adventurepark: 'West Kelowna', horse: 'Vernon', market: 'Oliver', nature: 'Osoyoos', waterpark: 'Peachland', skihill: 'Lumby', airsport: 'Coldstream' };

let srv, base, V;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// "Saturday July 17, 2027": the first such weekday on or after the 10th of the next such month that is still ahead.
function on(month, weekday) {
  const now = new Date(), m = MONTHS.indexOf(month), w = DAYS.indexOf(weekday);
  let y = now.getFullYear();
  if (new Date(Date.UTC(y, m, 10)) <= now) y += 1;
  const d = new Date(Date.UTC(y, m, 10, 12));
  while (d.getUTCDay() !== w) d.setUTCDate(d.getUTCDate() + 1);
  return `${weekday} ${month} ${d.getUTCDate()}, ${y}`;
}
async function plan(text) {
  const r = await fetch(`${base}/api/trip/plan`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'okanaganroam-check/1.0' }, body: JSON.stringify({ text }) });
  return r.json();
}
const stopsOf = (p) => [...(p.days || []).flatMap((d) => d.stops || []), ...((p.itinerary && p.itinerary.stops) || []), ...((p.outing && p.outing.stops) || [])].filter((s) => s && s.venue);
function about(p, v) {
  const s = stopsOf(p).find((x) => x.venue.id === v.id) || null;
  const row = s ? (p.schedule || []).find((r) => r.venueId === v.id) || null : null;
  const cost = s && s.venue.cost ? String(s.venue.cost.line || '').replace('{x}', `$${(s.venue.cost.cents / 100).toFixed(0)}`) : '';
  const said = [p.summary, ...(p.warnings || []), ...(p.notes || []), ...((p.requirementResults || []).map((r) => `${r.status}: ${r.reason || ''}`)), ...(s ? [cost, ...(s.caveats || [])] : [])].join('\n');
  return { stop: s, row, cost, said };
}
// { text, kind, in: true | false, says: [regex], never: [regex], check: (a, p) => void }
async function run(sc) {
  const p = await plan(sc.text), a = about(p, V[sc.kind]);
  assert.equal(!!a.stop, sc.in, `${sc.text}\n  ${sc.in ? 'should plan' : 'should leave out'} ${V[sc.kind].name}\n${a.said}`);
  for (const re of sc.says || []) assert.match(a.said, re, `${sc.text}\n${a.said}`);
  for (const re of sc.never || []) assert.doesNotMatch(a.said, re, `${sc.text}\n${a.said}`);
  if (sc.check) sc.check(a, p);
}
const plain = (h) => String(h).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&middot;/g, '·').replace(/&#39;|&rsquo;/g, '’').replace(/\s+/g, ' ');
const getText = (p) => fetch(base + p, { headers: { 'User-Agent': 'okanaganroam-check/1.0' } }).then((r) => r.text());

test.before(async () => {
  srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`;
  V = FX.placeAll(app, db, REGIONS);
});
test.after(() => srv && srv.close());

test('zipline and aerial park: the asked product and price, and the age reason when left out', async () => {
  const town = TOWN.adventurepark;
  await run({ kind: 'adventurepark', in: true, text: `A day in ${town} on ${on('July', 'Saturday')} with ziplining`, says: [/Zipline tour/], never: [/Nothing matching/] });
  await run({ kind: 'adventurepark', in: false, text: `A day in ${town} on ${on('July', 'Saturday')} with ziplining and my 5 year old`, says: [/is for ages 7 and up/] });
});

test('riding stable: a family’s price lines, the dog reason and the closed weekday', async () => {
  const town = TOWN.horse;
  await run({ kind: 'horse', in: true, text: `A day in ${town} on ${on('June', 'Saturday')} with horseback riding for 2 adults and kids aged 5 and 9`, says: [/Pony ride/, /trail ride/i] });
  await run({ kind: 'horse', in: false, text: `A day in ${town} in June with my dog and horseback riding`, says: [/dogs/] });
  await run({ kind: 'horse', in: false, text: `A day in ${town} on ${on('June', 'Tuesday')} with horseback riding`, says: [/closed on Tuesdays/] });
});

test('farmers’ market: a planned stop on its own day, the Saturday-only reason, the leash note', async () => {
  const town = TOWN.market;
  await run({ kind: 'market', in: true, text: `Plan a day in ${town} on ${on('July', 'Saturday')} with a farmers market and lunch`, says: [/Free to visit/], never: [/Not met: market/, /No matching event/] });
  await run({ kind: 'market', in: false, text: `Plan a day in ${town} on ${on('July', 'Wednesday')} with a farmers market`, says: [/open on Saturdays only/] });
  await run({ kind: 'market', in: true, text: `A day in ${town} in July with my dog and a farmers market`, says: [/leash/, /runs on Saturdays/] });
});

test('nature centre: the family price line, guided walk times, the pets reason', async () => {
  const town = TOWN.nature;
  await run({ kind: 'nature', in: true, text: `A day in ${town} on ${on('July', 'Saturday')} with a nature centre for 2 adults and kids aged 4 and 9`, says: [/Adult admission: \$12/, /under 6 free/, /Family/], never: [/Seniors/, /Nothing matching/],
    check: (a) => assert.equal(a.row.endMinutes - a.row.startMinutes, 60, 'the owner said up to 1 hour') });
  await run({ kind: 'nature', in: true, text: `A day in ${town} on ${on('July', 'Saturday')} with a guided walk`, says: [/Guided walks at 10 AM and 2 PM/, /a suggestion, not a booking/], never: [/No tours/, /Not met: tour/] });
  await run({ kind: 'nature', in: false, text: `A day in ${town} in July with my dog and a nature centre`, says: [/No pets because of wildlife[^\n]*\(service dogs are welcome\)/], never: [/Nothing matching/] });
});

test('water park: the age and dog reasons, a session length it sells, how to book, the adult rule once', async () => {
  const town = TOWN.waterpark;
  await run({ kind: 'waterpark', in: false, text: `A day in ${town} on ${on('July', 'Saturday')} with a water park and my 4 year old`, says: [/is for ages 6 and up/], never: [/Nothing matching/] });
  await run({ kind: 'waterpark', in: false, text: `A day in ${town} in July with my dog and a water park`, says: [/No dogs on the dock/], never: [/service dogs/] });
  await run({ kind: 'waterpark', in: true, text: `Plan a day in ${town} on ${on('July', 'Saturday')} with the ${V.waterpark.name} and lunch.`, says: [/Book ahead on their own booking page/, /Walk-ups only if space/, /Sessions start on the hour/, /nothing is booked/],
    check: (a) => assert.equal(a.row.endMinutes - a.row.startMinutes, 60, 'a one-hour session, which it sells') });
  await run({ kind: 'waterpark', in: true, text: `A day in ${town} on ${on('July', 'Saturday')} with a water park for 2 adults and kids aged 8 and 11`, says: [/Kids 6 to 12/],
    check: (a) => assert.equal((a.stop.caveats || []).filter((c) => /under 10/i.test(c)).length, 1, 'the under-10 adult rule once') });
});

test('ski hill: its own open days and hours, lift ticket prices, tubing, night skiing, the snow line', async () => {
  const town = TOWN.skihill;
  await run({ kind: 'skihill', in: false, text: `A ski day in ${town} on ${on('January', 'Tuesday')}`, says: [/open Thursday to Sunday/], never: [/No ski hill could be fitted/] });
  await run({ kind: 'skihill', in: true, text: `A ski day in ${town} on ${on('January', 'Saturday')} for 2 adults and kids aged 4 and 10`, says: [/Adult day lift ticket: \$49/, /Kids 6 to 12 lift ticket: \$29/, /under 6 free/], never: [/Tube park/, /No ski hill could be fitted/, /unmet: /],
    check: (a) => assert.equal(a.row.startMinutes, 570, 'the hill opens at 9:30') });
  await run({ kind: 'skihill', in: true, text: `Plan a ski day in ${town} on ${on('January', 'Saturday')} at ${V.skihill.name} with lunch.`, says: [/Adults \$49 · ages 6 to 12 \$29 · under 6 free/], never: [/from \$20/] });
  await run({ kind: 'skihill', in: true, text: `A day in ${town} on ${on('January', 'Saturday')} with tubing`, says: [/Tube park, 2 hours: \$20/] });
  await run({ kind: 'skihill', in: true, text: `Night skiing in ${town} on ${on('January', 'Friday')}`, says: [/Night skiing Fridays 5 PM to 9 PM/, /daytime ski day/] });
  await run({ kind: 'skihill', in: false, text: `A day in ${town} in July with skiing`, says: [/closed for the season/, /snow permitting/] });
});

test('search: each business is found by its own kind’s words, with its price', async () => {
  for (const [q, kind, price] of [['ski hill lumby', 'skihill', /Adults \$49/], ['water park peachland', 'waterpark', /Adults from \$28/], ['farmers market oliver', 'market', /Free/], ['nature centre osoyoos', 'nature', /Adults \$12/]]) {
    const t = plain(await getText(`/search?q=${encodeURIComponent(q)}`));
    assert.ok(t.includes(V[kind].name), `${q}: ${V[kind].name}`);
    assert.match(t.slice(t.indexOf(V[kind].name), t.indexOf(V[kind].name) + 400), price, q);
  }
});

test('air sports: found for paragliding, how to book with the deposit, flight times, the age, dog and weight lines', async () => {
  const town = TOWN.airsport;
  await run({ kind: 'airsport', in: true, text: `A day in ${town} on ${on('July', 'Saturday')} with paragliding`, says: [/Book ahead on their own booking page/, /\$50 deposit/, /Flights at 9 AM, 11 AM, 2 PM and 5 PM/, /Nothing is booked|nothing is booked/], never: [/Nothing matching/, /No paragliding could be fitted/, /unmet: /] });
  await run({ kind: 'airsport', in: true, text: `Plan a day in ${town} on ${on('July', 'Saturday')} with ${V.airsport.name} and lunch.`, says: [/\$50 deposit/] });
  await run({ kind: 'airsport', in: false, text: `A day in ${town} on ${on('July', 'Saturday')} with paragliding and my 6 year old`, says: [/is for ages 8 and up/], never: [/Nothing matching paragliding/] });
  await run({ kind: 'airsport', in: false, text: `A day in ${town} in July with my dog and paragliding`, says: [/No dogs at the launch/], never: [/Nothing matching paragliding/] });
  await run({ kind: 'airsport', in: true, text: `A day in ${town} on ${on('July', 'Saturday')} with paragliding for someone who weighs 120 kg`, says: [/Weight limit: “Passengers 30–110 kg/], never: [/“kg”/, /“weighs”/] });
  await run({ kind: 'airsport', in: false, text: `A day in ${town} on ${on('January', 'Saturday')} with paragliding`, says: [/closed for the season/] });
  // The next town over: named as the closest, under its own town.
  await run({ kind: 'airsport', in: false, text: `A day in Vernon on ${on('July', 'Saturday')} with paragliding`, says: [/the closest is Fixture Blue Sky Tandem Paragliding in Coldstream/], never: [/Nothing matching paragliding/] });
});

test('something else outdoors (paintball): asked for by its own word, with its age, weekday and season reasons; never a free walk', async () => {
  const town = 'Kelowna';
  await run({ kind: 'outdoorother', in: true, text: `A day in ${town} on ${on('July', 'Saturday')} with paintball`, says: [/Walk-ons welcome Saturday and Sunday/, /Groups of 8 or more book ahead/] });
  await run({ kind: 'outdoorother', in: false, text: `A day in ${town} on ${on('July', 'Saturday')} with paintball and my 8 year old`, says: [/is for ages 10 and up/], never: [/Nothing matching/, /take a walk at Fixture Ridgeline/] });
  await run({ kind: 'outdoorother', in: false, text: `A day in ${town} on ${on('July', 'Wednesday')} with paintball`, says: [/open Saturday and Sunday then/, /Weekdays are by group booking only/, /Nothing is booked/], never: [/Nothing matching/, /take a walk at Fixture Ridgeline/] });
  await run({ kind: 'outdoorother', in: false, text: `A day in ${town} in January with paintball`, says: [/closed for the season/] });
});

test('paragliding: a passenger outside the owner’s weight limit is never marked as matched', async () => {
  const p = await plan(`A day in ${TOWN.airsport} on ${on('July', 'Saturday')} with paragliding for someone who weighs 120 kg`);
  const a = about(p, V.airsport);
  assert.match(a.said, /A 120 kg passenger is outside it/);
  assert.ok(!(p.requirementResults || []).some((r) => r.status === 'satisfied' && r.kind === 'venue_kind'), JSON.stringify(p.requirementResults));
});

test('public page: the owner’s own booking lines and scoped dog line, not a wider one', async () => {
  const t = plain(await getText(`/kelowna/outdoors/${V.outdoorother.slug}`));
  assert.match(t, /Booking Walk-ons welcome Saturday and Sunday[^.]*\. [^.]*book/);
  assert.doesNotMatch(t, /no need to book/);
  assert.match(t, /No dogs on the fields/);
  assert.doesNotMatch(t, /No dogs \(service dogs welcome\)/);
});
