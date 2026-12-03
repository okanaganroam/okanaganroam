// Book All "Get bookings" route (2026-12-01): hidden unless BOOK_ALL_PORTAL=on; save, plain errors, bad link, other sites' posts.
// On a throwaway database: put the site's .db back afterwards (git checkout).
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');

const WR = fs.existsSync(path.join(__dirname, '..', 'whistler.db'));
const DB_FILE = path.join(__dirname, '..', WR ? 'whistler.db' : 'okanagan.db');
for (const s of ['', '-wal', '-shm', '-journal']) { try { fs.unlinkSync(DB_FILE + s); } catch (e) { /* not there */ } }
process.env.ENRICHMENT_ADMIN_TOKEN = 'get-bookings-route-test-token';
delete process.env.BREVO_API_KEY;
delete process.env.BOOK_ALL_PORTAL;
const app = require('../server.js');
app.setVenueSubmissionTransport(async () => {});
if (app.setOwnerEmailTransport) app.setOwnerEmailTransport(async () => {});

let srv, base;
const REGION = WR ? 'whistler' : 'kelowna';
const v = () => app.createVenue({ name: 'Get Bookings Fixture Winery', slug: `get-bookings-fixture-${Date.now()}`, region: REGION, type: 'winery', latitude: 50.1, longitude: -122.9, rating: 4.5, reviews: 9, address: '1 Main St', phone: '604-555-0144', website: 'https://example.com', description: 'Fixture for the Get bookings tests.' });
const tokenFor = (id) => app.createOwnerLink(id, { reset: true }).url.split('/owner/')[1];
test.before(async () => { srv = http.createServer(app.server.listeners('request')[0]); await new Promise((r) => srv.listen(0, '127.0.0.1', r)); base = `http://127.0.0.1:${srv.address().port}`; });
test.after(() => srv && srv.close());
const post = (p, body, origin) => fetch(base + p, { method: 'POST', redirect: 'manual', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Origin: origin || base }, body: new URLSearchParams(body).toString() });

test('hidden until BOOK_ALL_PORTAL=on, then save, errors and bad links behave', async () => {
  const t = tokenFor(v().id);
  const off = await fetch(`${base}/owner/${t}/bookings`);
  assert.notEqual(off.status, 200, 'switched off: the screen does not exist');
  process.env.BOOK_ALL_PORTAL = 'on';
  const page = await fetch(`${base}/owner/${t}/bookings`);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /Get bookings/);
  assert.match(html, /Get Bookings Fixture Winery/);
  assert.equal(page.headers.get('x-robots-tag'), 'noindex, nofollow');
  // A plain error, and what they typed stays.
  const bad = await post(`/owner/${t}/bookings`, { name0: 'Tasting', price0: 'free', minutes0: '60', guests0: '8', sat0: 'on', times0: '12:00', terms: 'on' });
  assert.equal(bad.status, 200);
  const badHtml = await bad.text();
  assert.match(badHtml, /Type a price like 45/);
  assert.match(badHtml, /value="Tasting"/);
  // No email on file for this venue, so the payout email is required (plain message, nothing saved).
  const noMail = await post(`/owner/${t}/bookings`, { name0: 'Tasting', price0: '25', minutes0: '45', guests0: '8', sat0: 'on', times0: '12:00, 14:00', terms: 'on' });
  assert.equal(noMail.status, 200); assert.match(await noMail.text(), /Add the email we should send your payments to/);
  // A good save goes back with Saved.
  const ok = await post(`/owner/${t}/bookings`, { name0: 'Tasting', price0: '25', minutes0: '45', guests0: '8', sat0: 'on', times0: '12:00, 14:00', terms: 'on', wise: 'on', payout_email: 'pay@shop.example' });
  assert.equal(ok.status, 303);
  const after = await fetch(base + ok.headers.get('location')).then((r) => r.text());
  assert.match(after, /Saved\. Thank you!/);
  assert.match(after, /value="Tasting"/);
  assert.match(after, /Wise request asked for/);
  // Another site's form, and a wrong link.
  assert.equal((await post(`/owner/${t}/bookings`, { name0: 'X' }, 'https://evil.example')).status, 403);
  assert.equal((await fetch(`${base}/owner/not-a-real-token-123/bookings`)).status, 404);
  // French.
  assert.match(await fetch(`${base}/fr/owner/${t}/bookings`).then((r) => r.text()), /Recevoir des réservations/);
  delete process.env.BOOK_ALL_PORTAL;
});

test('Event tickets in the portal: add, list, quote on the date, remove, and the owner can’t touch another venue’s ticket', async () => {
  process.env.BOOK_ALL_PORTAL = 'on'; process.env.TRIP_BOOK_ALL = 'on';
  const a = v(); await new Promise((r) => setTimeout(r, 5)); const b = v(); const ta = tokenFor(a.id); const tb = tokenFor(b.id);
  const offer = { name0: 'Tasting', price0: '25', minutes0: '45', guests0: '8', sat0: 'on', times0: '12:00', terms: 'on', payout_email: 'pay@shop.example' };
  const day = new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10);
  const tix = { tname: 'Route Test Concert', tdate: day, ttime: '19:30', tprice: '35', tseats: '3', tcancel: '2' };
  // Before the business agrees to the terms there is no ticket card and adding is refused.
  assert.doesNotMatch(await fetch(`${base}/owner/${ta}/bookings`).then((r) => r.text()), /Event tickets/);
  const early = await post(`/owner/${ta}/bookings/tickets`, tix); assert.match(early.headers.get('location'), /notice=terms/);
  assert.equal((await post(`/owner/${ta}/bookings`, offer)).status, 303); assert.equal((await post(`/owner/${tb}/bookings`, offer)).status, 303);
  // A bad form gives a plain reason; a good one is listed.
  assert.match((await post(`/owner/${ta}/bookings/tickets`, { ...tix, tprice: 'free' })).headers.get('location'), /notice=tix_price/);
  const added = await post(`/owner/${ta}/bookings/tickets`, tix); assert.equal(added.status, 303); assert.match(added.headers.get('location'), /notice=tix_added/);
  const page = await fetch(base + added.headers.get('location')).then((r) => r.text());
  assert.match(page, /Event tickets/); assert.match(page, /Route Test Concert/); assert.match(page, /0 of 3 sold/); assert.match(page, /Tickets added\./);
  assert.match(await fetch(`${base}/fr/owner/${ta}/bookings`).then((r) => r.text()), /Billets d’événement/);
  const id = Number(/name="id" value="(\d+)"/.exec(page)[1]);
  // The quote prices it from the business's own ticket, only on that date.
  const q = (body) => fetch(`${base}/api/trip/book-all/quote`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify(body) }).then((r) => r.json());
  const hit = await q({ ids: [], tickets: [id], guests: 2, date: day });
  assert.deepEqual([hit.stops.length, hit.stops[0].item, hit.total, hit.stops[0].policy], [1, 'Route Test Concert', 7000, 'Free to cancel until 2 days before']);
  assert.equal((await q({ ids: [], tickets: [id], guests: 2, date: '2030-01-01' })).stops.length, 0);
  assert.equal((await q({ ids: [], tickets: [id], guests: 4, date: day })).soldOut[0], 'Route Test Concert');
  // Another business can't take it off sale.
  await post(`/owner/${tb}/bookings/tickets/remove`, { id: String(id) });
  assert.equal((await q({ ids: [], tickets: [id], guests: 1, date: day })).stops.length, 1, 'still on sale');
  const gone = await post(`/owner/${ta}/bookings/tickets/remove`, { id: String(id) }); assert.match(gone.headers.get('location'), /notice=tix_removed/);
  assert.equal((await q({ ids: [], tickets: [id], guests: 1, date: day })).stops.length, 0, 'off sale');
  assert.equal((await post(`/owner/${ta}/bookings/tickets`, tix, 'https://evil.example')).status, 403);
  delete process.env.BOOK_ALL_PORTAL; delete process.env.TRIP_BOOK_ALL;
});

test('Event tickets in Build My Trip: an event on the plan finds its venue’s ticket for the event date, and says so when it is on another day', async () => {
  process.env.BOOK_ALL_PORTAL = 'on'; process.env.TRIP_BOOK_ALL = 'on';
  const uniq = `Plan Tickets Fixture ${Date.now()}`;
  const ven = app.createVenue({ name: uniq, slug: `plan-tix-${Date.now()}`, region: REGION, type: 'winery', latitude: 50.1, longitude: -122.9, rating: 4.5, reviews: 9, address: '2 Main St', phone: '604-555-0145', website: 'https://example.com', description: 'Fixture for the ticket planning test.' }); const t = tokenFor(ven.id);
  await post(`/owner/${t}/bookings`, { name0: 'Tasting', price0: '25', minutes0: '45', guests0: '8', sat0: 'on', times0: '12:00', terms: 'on', payout_email: 'pay@shop.example' });
  const day = new Date(Date.now() + 12 * 864e5).toISOString().slice(0, 10);
  const ev = app.createEvent({ name: 'Plan Ticket Concert', region: REGION, description: 'A fixture event for the ticket planning test.', source_type: 'official_venue', source_name: 'Fixture', source_url: `https://example.com/plan-tix-${Date.now()}`,
    venue_name_text: ven.name, categories: ['live-music'], occurrences: [{ start_date: day, start_time: '19:00', end_time: '21:00' }] }, { reason: 'ticket fixture', batch_id: 'test-plan-tickets' });
  assert.equal(ev.ok, true, JSON.stringify(ev));
  const evId = ev.event.id;
  const add = await post(`/owner/${t}/bookings/tickets`, { tname: 'Plan Ticket Concert', tdate: day, ttime: '19:00', tprice: '30', tseats: '5', tcancel: '2' });
  assert.match(add.headers.get('location'), /tix_added/);
  const q = (body) => fetch(`${base}/api/trip/book-all/quote`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: base }, body: JSON.stringify(body) }).then((r) => r.json());
  const hit = await q({ ids: [], events: [evId], guests: 2, date: day });
  assert.deepEqual([hit.stops.length, hit.stops[0] && hit.stops[0].item, hit.total], [1, 'Plan Ticket Concert', 6000]);
  const other = await q({ ids: [], events: [evId], guests: 2, date: new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10) });
  assert.deepEqual([other.stops.length, other.elsewhere.map((x) => x.date)], [0, [day]]);
  assert.equal((await q({ ids: [], events: [999999, 'x', -1], guests: 2, date: day })).stops.length, 0, 'unknown events price nothing');
  delete process.env.BOOK_ALL_PORTAL; delete process.env.TRIP_BOOK_ALL;
});

test('Admin pilot lookup: yes/no answers only, admin token required, ambiguous or unknown names say so', async () => {
  process.env.BOOK_ALL_PORTAL = 'on';
  const uniq = `Pilot Lookup Fixture ${Date.now()}`;
  const ven = app.createVenue({ name: uniq, slug: `pilot-lookup-${Date.now()}`, region: REGION, type: 'winery', latitude: 50.1, longitude: -122.9, rating: 4.5, reviews: 9, address: '3 Main St', phone: '604-555-0146', website: 'https://example.com', description: 'Fixture for the pilot lookup test.' });
  const t = tokenFor(ven.id);
  const get = (names, auth = true) => fetch(`${base}/api/admin/book-all/venues?names=${encodeURIComponent(names)}`, { headers: auth ? { Authorization: 'Bearer get-bookings-route-test-token' } : {} });
  assert.equal((await get(uniq, false)).status, 401);
  let r = (await get(`${uniq}|No Such Venue Anywhere`).then((x) => x.json())).venues;
  assert.deepEqual([r[0].match, r[0].joinedBookAll, r[0].emailOnFile, r[0].ticketsOnSale, r[1].match], ['one', false, false, 0, 'none']);
  await post(`/owner/${t}/bookings`, { name0: 'Tasting', price0: '25', minutes0: '45', guests0: '8', sat0: 'on', times0: '12:00', terms: 'on', payout_email: 'pay@shop.example' });
  const body = await get(uniq).then((x) => x.text());
  r = JSON.parse(body).venues;
  assert.deepEqual([r[0].joinedBookAll, r[0].emailOnFile, r[0].portalLink], [true, true, true]);
  assert.doesNotMatch(body, /pay@shop\.example/, 'never returns an address');
  assert.equal((await get('Get Bookings Fixture Winery').then((x) => x.json())).venues[0].match, 'several', 'two venues share this name');
  delete process.env.BOOK_ALL_PORTAL;
});
