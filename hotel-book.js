'use strict';
// Hotel booking inside Build My Trip's "Book my trip" sheet (2026-12-04, Dayton: "everything in a one button book
// all"). The stay a plan picked (trip-stays.js) gets a live price for the trip's dates and a "Book this room" button,
// booked through Nuitée Connect (LiteAPI). Nuitée's payment form charges the card, so Nuitée is the merchant of record
// for the room (no BC travel licence needed for us; see drafts/book-all-one-button-2026-12-04).
//
// Switch: TRIP_HOTEL_BOOK=on (exactly) and a key in LITEAPI_KEY. A sandbox key starts with "sand_". A live key is
// only used once BOOK_ALL_LIVE=on; until then a live key is ignored (nothing real can be booked by accident).
//
// Flow (docs.nuitee.com, read 2026-12-04):
//   1. rates   POST https://api.liteapi.travel/v3.0/hotels/rates  (by the stay's map spot; hotels[] come back with it)
//   2. prebook POST https://book.liteapi.travel/v3.0/rates/prebook {offerId, usePaymentSdk:true}
//              -> prebookId, transactionId, secretKey (for Nuitée's payment form)
//   3. the guest pays in Nuitée's form (https://payment-wrapper.liteapi.travel/dist/liteAPIPayment.js)
//   4. book    POST https://book.liteapi.travel/v3.0/rates/book {prebookId, clientReference, holder, guests,
//              payment:{method:'TRANSACTION_ID', transactionId}}
// /hotels/rates can answer HTTP 200 with an `error` object (e.g. 2001 = nothing available): that is a failure.
//
// Pure functions here; server.js passes the database, the stay and fetch. Privacy: only dates, head counts, kid
// ages and the guest's own name and email (at the book step) are ever sent to Nuitée.

const crypto = require('node:crypto');

const API = 'https://api.liteapi.travel/v3.0';
const BOOK = 'https://book.liteapi.travel/v3.0';
// This site's name and public inbox (the same file runs on Okanagan Roam and Whistler Roam).
const SITE_BRAND = (() => { try { return require('./trip-site').brand || 'Okanagan Roam'; } catch (e) { return 'Okanagan Roam'; } })();
const SITE_EMAIL = SITE_BRAND === 'Whistler Roam' ? 'info@whistlerroam.com' : 'info@okanaganroam.com';
const SDK_URL = 'https://payment-wrapper.liteapi.travel/dist/liteAPIPayment.js?v=a1';
const MATCH_KM = 1.5;
const MATCH_TTL_DAYS = 7;

const enabled = () => process.env.TRIP_HOTEL_BOOK === 'on' && !!apiKey();
function apiKey() {
  const k = String(process.env.LITEAPI_KEY || '').trim();
  if (!/^[A-Za-z0-9_-]{10,200}$/.test(k)) return '';
  if (k.startsWith('sand_')) return k;
  return process.env.BOOK_ALL_LIVE === 'on' ? k : '';
}
const sandbox = () => apiKey().startsWith('sand_');

// A small caller: (method, url, body, timeoutMs) -> parsed JSON. Throws { code, message } on any failure, including
// an `error` object inside an HTTP 200.
function liteCaller(fetchImpl = fetch) {
  return async (method, url, body, timeoutMs = 15000) => {
    const key = apiKey(); if (!key) throw Object.assign(new Error('hotel booking is not set up'), { code: 'off' });
    let r;
    try {
      r = await fetchImpl(url, { method, headers: { 'X-API-Key': key, accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(timeoutMs) });
    } catch (e) { throw Object.assign(new Error('Nuitée did not answer'), { code: 'network' }); }
    let j = null; try { j = await r.json(); } catch (e) { /* not JSON */ }
    if (!j) throw Object.assign(new Error(`Nuitée answered ${r.status}`), { code: String(r.status) });
    if (j.error) throw Object.assign(new Error(String(j.error.message || j.error.description || 'Nuitée error')), { code: String(j.error.code || r.status) });
    if (!r.ok) throw Object.assign(new Error(`Nuitée answered ${r.status}`), { code: String(r.status) });
    return j;
  };
}

// ---- Matching our place to a Nuitée hotel ----
const STOP = new Set(['the', 'hotel', 'inn', 'motel', 'resort', 'suites', 'suite', 'lodge', 'and', 'by', 'at', 'of', 'kelowna', 'penticton', 'vernon', 'whistler', 'bc', 'okanagan', 'a', 'an', 'spa', 'collection', 'ascend', 'wyndham', 'ihg', 'hilton', 'marriott', 'choice', 'trademark', 'le', 'la', 'l', 'des', 'du', 'de']);
const words = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
function nameScore(a, b) {
  const A = new Set(words(a).filter((w) => !STOP.has(w))), B = new Set(words(b).filter((w) => !STOP.has(w)));
  if (!A.size || !B.size) return words(a).join(' ') === words(b).join(' ') ? 1 : 0;
  let both = 0; for (const w of A) if (B.has(w)) both += 1;
  return both / Math.max(A.size, B.size);
}
function km(a, b) {
  const R = 6371, rad = (d) => d * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
// The Nuitée hotel that is this place: a name that matches (most of the distinctive words) and close by.
// hotels: [{ id, name, latitude, longitude }]. -> { id, name, score, km } or null.
function matchHotel(stay, hotels) {
  if (!stay || !Number.isFinite(stay.lat) || !Number.isFinite(stay.lng) || !Array.isArray(hotels)) return null;
  let best = null;
  for (const h of hotels) {
    if (!h || typeof h.id !== 'string' || !h.name) continue;
    const d = Number.isFinite(h.latitude) && Number.isFinite(h.longitude) ? km({ lat: stay.lat, lng: stay.lng }, { lat: h.latitude, lng: h.longitude }) : null;
    if (d === null || d > MATCH_KM) continue;
    const s = nameScore(stay.name, h.name);
    if (s < 0.6) continue;
    // Ties on the distinctive words go to the name closest in full ("Hotel Eldorado" over "The Eldorado Resort").
    const A = new Set(words(stay.name)), B = new Set(words(h.name)); let both = 0; for (const w of A) if (B.has(w)) both += 1;
    const rank = s + 0.1 * (both / Math.max(A.size, B.size, 1)) - d / 10;
    if (!best || rank > best.rank) best = { id: h.id, name: String(h.name), score: Math.round(s * 100) / 100, km: Math.round(d * 100) / 100, rank };
  }
  if (!best) return null;
  delete best.rank; return best;
}

// ---- Party -> occupancies ----
// adults spread over the rooms as evenly as possible (never a room with 0 adults); kids in the first room.
function occupancies(adults, kidAges, rooms) {
  const a = Number.isInteger(adults) && adults >= 1 ? Math.min(adults, 16) : 2;
  const n = Math.max(1, Math.min(Number.isInteger(rooms) ? rooms : 1, a, 8));
  const out = [];
  for (let i = 0; i < n; i += 1) out.push({ adults: Math.floor(a / n) + (i < a % n ? 1 : 0) });
  const kids = (Array.isArray(kidAges) ? kidAges : []).filter((x) => Number.isInteger(x) && x >= 0 && x <= 17).slice(0, 8);
  if (kids.length) out[0].children = kids;
  return out;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const nightsOf = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
// The visitor's request, checked. -> { stayId, arrive, leave, adults, kidAges, rooms } or null.
function parseRatesInput(raw, today) {
  if (!raw || typeof raw !== 'object') return null;
  const stayId = Number(raw.stayId), arrive = String(raw.arrive || ''), leave = String(raw.leave || '');
  if (!Number.isInteger(stayId) || stayId <= 0 || !ISO.test(arrive) || !ISO.test(leave)) return null;
  const n = nightsOf(arrive, leave);
  if (!(n >= 1 && n <= 30) || (today && arrive < today)) return null;
  const adults = Number(raw.adults);
  const kidAges = Array.isArray(raw.kidAges) ? raw.kidAges.map(Number).filter((x) => Number.isInteger(x) && x >= 0 && x <= 17).slice(0, 8) : [];
  const rooms = Number(raw.rooms);
  return { stayId, arrive, leave, nights: n, adults: Number.isInteger(adults) && adults >= 1 && adults <= 16 ? adults : 2, kidAges, rooms: Number.isInteger(rooms) && rooms >= 1 && rooms <= 8 ? rooms : 1 };
}

const money = (x) => (x && Number.isFinite(Number(x.amount)) ? { amount: Math.round(Number(x.amount) * 100) / 100, currency: String(x.currency || 'CAD') } : null);
const first = (arr) => (Array.isArray(arr) && arr.length ? arr[0] : null);
// One offer, cleaned for the page. Never below the hotel's public price (Nuitée's SSP rule for public sites):
// an offer under its suggested selling price is left out.
function offerOf(rt) {
  if (!rt || typeof rt.offerId !== 'string' || !Array.isArray(rt.rates) || !rt.rates.length) return null;
  const total = money(first(rt.offerRetailRate)) || (() => {
    const parts = rt.rates.map((r) => money(first(r.retailRate && r.retailRate.total))); if (parts.some((p) => !p)) return null;
    return { amount: Math.round(parts.reduce((t, p) => t + p.amount, 0) * 100) / 100, currency: parts[0].currency };
  })();
  if (!total) return null;
  const ssp = rt.rates.map((r) => money(first(r.retailRate && r.retailRate.suggestedSellingPrice))).filter(Boolean);
  if (ssp.length === rt.rates.length && ssp.reduce((t, p) => t + p.amount, 0) > total.amount + Math.max(0.5, total.amount * 0.002)) return null; // (rounding: Nuitée's own prices at a 15% margin sit a few cents under)
  const r0 = rt.rates[0];
  const atHotel = [];
  for (const r of rt.rates) for (const f of (r.retailRate && Array.isArray(r.retailRate.taxesAndFees) ? r.retailRate.taxesAndFees : [])) {
    if (f && f.included === false && Number.isFinite(Number(f.amount))) atHotel.push({ what: String(f.description || 'Taxes and fees').slice(0, 80), amount: Math.round(Number(f.amount) * 100) / 100, currency: String(f.currency || total.currency) });
  }
  const cp = r0.cancellationPolicies || {};
  const refundable = cp.refundableTag === 'RFN';
  // Free until the first penalty's time (the earliest cancelTime), when refundable.
  const times = (Array.isArray(cp.cancelPolicyInfos) ? cp.cancelPolicyInfos : []).map((p) => String(p && p.cancelTime || '')).filter((t) => /^\d{4}-\d{2}-\d{2}/.test(t)).sort();
  return {
    offerId: rt.offerId, room: String(r0.name || 'Room').slice(0, 120), board: String(r0.boardName || '').slice(0, 60), boardType: String(r0.boardType || ''),
    rooms: rt.rates.length, total, atHotel, refundable, freeCancelUntil: refundable && times.length ? times[0] : null,
  };
}
// The offers worth showing: the cheapest one with free cancellation and the cheapest one overall (one when they are
// the same), cheapest first. -> [offer, ...] (0-2).
function pickOffers(hotelData) {
  const offers = (hotelData && Array.isArray(hotelData.roomTypes) ? hotelData.roomTypes : []).map(offerOf).filter(Boolean).sort((a, b) => a.total.amount - b.total.amount);
  if (!offers.length) return [];
  const cheapest = offers[0], free = offers.find((o) => o.refundable);
  return free && free !== cheapest ? [free, cheapest].sort((a, b) => a.total.amount - b.total.amount) : [cheapest];
}

// Our margin on each room, in percent (LITEAPI_MARGIN, 0-40; default 15). Sent with every search, so the price shown
// and charged already includes it. Nuitée's rule: never below the hotel's public price (the SSP), which a margin under
// about 15% would break; those rooms are then simply not shown.
function margin() { const m = Number(process.env.LITEAPI_MARGIN); return Number.isFinite(m) && m >= 0 && m <= 40 ? m : 15; }
function ratesBody(input, at, extra = {}) {
  return { margin: margin(), occupancies: occupancies(input.adults, input.kidAges, input.rooms), currency: 'CAD', guestNationality: 'CA', checkin: input.arrive, checkout: input.leave, timeout: 8, roomMapping: true, maxRatesPerHotel: 5, ...at, ...extra };
}

// ---- Storage ----
const ENSURED = new WeakSet();
function ensure(db) {
  if (ENSURED.has(db)) return;
  ENSURED.add(db);
  db.exec(`CREATE TABLE IF NOT EXISTS hotel_match (
    venue_id INTEGER PRIMARY KEY, hotel_id TEXT, hotel_name TEXT, score REAL, checked_at TEXT NOT NULL)`);
  db.exec(`CREATE TABLE IF NOT EXISTS hotel_bookings (
    ref TEXT PRIMARY KEY, venue_id INTEGER NOT NULL, hotel_id TEXT NOT NULL, hotel_name TEXT NOT NULL,
    arrive TEXT NOT NULL, leave TEXT NOT NULL, rooms INTEGER NOT NULL, adults INTEGER NOT NULL, kids INTEGER NOT NULL,
    room TEXT, total REAL NOT NULL, currency TEXT NOT NULL, refundable INTEGER NOT NULL, free_cancel_until TEXT,
    prebook_id TEXT NOT NULL, transaction_id TEXT NOT NULL, first_name TEXT, last_name TEXT, email TEXT,
    lang TEXT NOT NULL DEFAULT 'en', sandbox INTEGER NOT NULL, status TEXT NOT NULL, booking_id TEXT, confirmation TEXT,
    error TEXT, created_at TEXT NOT NULL, booked_at TEXT)`);
  // Cancelling (2026-12-04): what Nuitée refunded and kept, and when. Added to older tables in place.
  const cols = new Set(db.prepare('PRAGMA table_info(hotel_bookings)').all().map((c) => c.name));
  for (const [c, t] of [['refund_amount', 'REAL'], ['cancel_fee', 'REAL'], ['cancelled_at', 'TEXT']]) if (!cols.has(c)) db.exec(`ALTER TABLE hotel_bookings ADD COLUMN ${c} ${t}`);
}
function cachedMatch(db, venueId, now) {
  const row = db.prepare('SELECT hotel_id, hotel_name, score, checked_at FROM hotel_match WHERE venue_id = ?').get(venueId);
  if (!row) return undefined;
  if (Date.parse(row.checked_at) < now.getTime() - MATCH_TTL_DAYS * 86400000) return undefined;
  return row.hotel_id ? { id: row.hotel_id, name: row.hotel_name, score: row.score } : null;
}
function saveMatch(db, venueId, m, now) {
  db.prepare('INSERT INTO hotel_match (venue_id, hotel_id, hotel_name, score, checked_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(venue_id) DO UPDATE SET hotel_id = excluded.hotel_id, hotel_name = excluded.hotel_name, score = excluded.score, checked_at = excluded.checked_at')
    .run(venueId, m ? m.id : null, m ? m.name : null, m ? m.score : null, now.toISOString());
}

// Live rooms for our stay. stay: { id, name, lat, lng }. -> { hotel: {id,name}, offers: [...], nights } or
// { none: 'not_listed' | 'no_rooms' }. A match found by the map search is remembered for a week (also "not listed").
async function ratesFor(db, stay, input, call, now = new Date()) {
  ensure(db);
  let m = cachedMatch(db, stay.id, now);
  let byMap = null;
  if (m === undefined) {
    byMap = await call('POST', `${API}/hotels/rates`, ratesBody(input, { latitude: stay.lat, longitude: stay.lng, radius: 1500 }, { limit: 60 }));
    m = matchHotel(stay, byMap.hotels || []);
    saveMatch(db, stay.id, m, now);
  }
  if (!m) return { none: 'not_listed' };
  let data = byMap && Array.isArray(byMap.data) ? byMap.data.find((d) => d && d.hotelId === m.id) : null;
  if (!data) {
    try {
      const j = await call('POST', `${API}/hotels/rates`, ratesBody(input, { hotelIds: [m.id] }));
      data = Array.isArray(j.data) ? j.data.find((d) => d && d.hotelId === m.id) : null;
    } catch (e) { if (e.code === '2001') return { none: 'no_rooms', hotel: { id: m.id, name: m.name } }; throw e; }
  }
  const offers = pickOffers(data);
  return offers.length ? { hotel: { id: m.id, name: m.name }, offers, nights: input.nights } : { none: 'no_rooms', hotel: { id: m.id, name: m.name } };
}

const NAME_RE = /^[\p{L}][\p{L}' .-]{0,59}$/u;
const EMAIL_RE = /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[a-z]{2,24}$/i;
function parseGuest(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const firstName = String(raw.firstName || '').trim(), lastName = String(raw.lastName || '').trim(), email = String(raw.email || '').trim().toLowerCase();
  if (!NAME_RE.test(firstName) || !NAME_RE.test(lastName) || !EMAIL_RE.test(email)) return null;
  return { firstName, lastName, email };
}

// Prebook the chosen offer for Nuitée's payment form and remember it. -> { ref, secretKey, total, sandbox }.
async function prebook(db, ctx, call, now = new Date()) {
  ensure(db);
  const j = await call('POST', `${BOOK}/rates/prebook`, { offerId: ctx.offerId, usePaymentSdk: true }, 120000);
  const d = j && j.data;
  if (!d || typeof d.prebookId !== 'string' || typeof d.transactionId !== 'string' || typeof d.secretKey !== 'string') throw Object.assign(new Error('Nuitée did not hold the room'), { code: 'prebook' });
  const total = money({ amount: d.price != null ? d.price : ctx.offer.total.amount, currency: d.currency || ctx.offer.total.currency });
  const ref = `RB${crypto.randomBytes(9).toString('hex')}`;
  db.prepare(`INSERT INTO hotel_bookings (ref, venue_id, hotel_id, hotel_name, arrive, leave, rooms, adults, kids, room, total, currency, refundable, free_cancel_until,
    prebook_id, transaction_id, first_name, last_name, email, lang, sandbox, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(ref, ctx.stayId, ctx.hotel.id, ctx.hotel.name, ctx.input.arrive, ctx.input.leave, ctx.input.rooms, ctx.input.adults, ctx.input.kidAges.length, ctx.offer.room,
      total.amount, total.currency, ctx.offer.refundable ? 1 : 0, ctx.offer.freeCancelUntil, d.prebookId, d.transactionId, ctx.guest.firstName, ctx.guest.lastName, ctx.guest.email,
      ctx.lang === 'fr' ? 'fr' : 'en', sandbox() ? 1 : 0, 'paying', now.toISOString());
  return { ref, secretKey: d.secretKey, total, sandbox: sandbox(), priceChanged: Math.abs(total.amount - ctx.offer.total.amount) > 0.01 };
}

const bookingByRef = (db, ref) => (/^RB[0-9a-f]{18}$/.test(String(ref || '')) ? (ensure(db), db).prepare('SELECT * FROM hotel_bookings WHERE ref = ?').get(ref) || null : null);

// After Nuitée's form: book once (clientReference = our ref, so a second try never books twice). -> the row.
async function book(db, ref, call, now = new Date()) {
  ensure(db);
  const row = bookingByRef(db, ref);
  if (!row) return null;
  if (row.status === 'booked' || row.status === 'failed') return row;
  // Only one request books: mark it before calling.
  const claimed = db.prepare("UPDATE hotel_bookings SET status = 'booking' WHERE ref = ? AND status = 'paying'").run(ref).changes;
  if (!claimed) return bookingByRef(db, ref);
  try {
    const guest = { firstName: row.first_name, lastName: row.last_name, email: row.email };
    const j = await call('POST', `${BOOK}/rates/book`, { prebookId: row.prebook_id, clientReference: row.ref, holder: guest,
      guests: Array.from({ length: row.rooms }, (_, i) => ({ occupancyNumber: i + 1, ...guest })), payment: { method: 'TRANSACTION_ID', transactionId: row.transaction_id } }, 120000);
    const d = j && j.data;
    if (!d || !d.bookingId) throw Object.assign(new Error('no booking id'), { code: 'book' });
    db.prepare("UPDATE hotel_bookings SET status = 'booked', booking_id = ?, confirmation = ?, booked_at = ?, error = NULL WHERE ref = ?")
      .run(String(d.bookingId), String(d.hotelConfirmationCode || d.supplierBookingId || ''), now.toISOString(), ref);
  } catch (e) {
    // A lost answer is not a failure: leave it 'booking' to be checked again (same clientReference) instead of
    // telling the guest it failed. A clear refusal is 'failed'; Nuitée releases the card hold in 1-2 business days.
    const lost = e.code === 'network' || /^5\d\d$/.test(String(e.code));
    db.prepare(`UPDATE hotel_bookings SET status = ?, error = ? WHERE ref = ?`).run(lost ? 'paying' : 'failed', `${e.code}: ${String(e.message).slice(0, 200)}`, ref);
  }
  return bookingByRef(db, ref);
}

// ---- Cancelling (2026-12-04) ----
// Nuitée's cancel times are GMT ("2027-02-10 06:59:00" = Feb 9, 10:59 PM in BC). A guest can cancel from our page only
// while the booking is refundable and the free time hasn't passed, with an hour to spare so a late tap never costs them.
// After that (or for a non-refundable rate) the page says so and gives the hotel's confirmation instead.
const CANCEL_SPARE_MS = 60 * 60000;
function deadlineMs(s) {
  const m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2})(?::(\d{2}))?)?/.exec(String(s || ''));
  if (!m) return NaN;
  return Date.parse(`${m[1]}T${m[2] || '00:00'}:${m[3] || '00'}Z`);
}
function freeCancelText(s, fr) {
  const t = deadlineMs(s); if (!Number.isFinite(t)) return '';
  return new Date(t).toLocaleString(fr ? 'fr-CA' : 'en-CA', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Vancouver' });
}
const canCancel = (row, now = new Date()) => !!(row && row.status === 'booked' && row.booking_id && row.refundable && Number.isFinite(deadlineMs(row.free_cancel_until))
  && now.getTime() < deadlineMs(row.free_cancel_until) - CANCEL_SPARE_MS);

// Cancel with Nuitée (PUT /bookings/{id}; asking twice gives the same answer). Only one request cancels: the row is
// claimed first. -> the row (status 'cancelled' with refund and fee), or the row unchanged with .cancelError set.
async function cancel(db, ref, call, now = new Date()) {
  ensure(db);
  const row = bookingByRef(db, ref);
  if (!row) return null;
  if (row.status === 'cancelled') return row;
  if (!canCancel(row, now)) return { ...row, cancelError: 'not_free' };
  if (!db.prepare("UPDATE hotel_bookings SET status = 'cancelling' WHERE ref = ? AND status = 'booked'").run(ref).changes) return bookingByRef(db, ref);
  try {
    const j = await call('PUT', `${BOOK}/bookings/${encodeURIComponent(row.booking_id)}`, undefined, 60000);
    const d = j && j.data;
    if (!d || !/^CANCELLED/.test(String(d.status || ''))) throw Object.assign(new Error(`status ${d && d.status}`), { code: 'cancel' });
    db.prepare("UPDATE hotel_bookings SET status = 'cancelled', refund_amount = ?, cancel_fee = ?, cancelled_at = ?, error = NULL WHERE ref = ?")
      .run(Number(d.refund_amount) || 0, Number(d.cancellation_fee) || 0, now.toISOString(), ref);
    return bookingByRef(db, ref);
  } catch (e) {
    db.prepare("UPDATE hotel_bookings SET status = 'booked', error = ? WHERE ref = ?").run(`cancel ${e.code}: ${String(e.message).slice(0, 200)}`, ref);
    return { ...bookingByRef(db, ref), cancelError: 'partner' };
  }
}

// ---- Confirmation email (test inbox with [TEST] until BOOK_ALL_LIVE=on, like Book All) ----
const fmtMoney = (n, cur, fr) => (fr ? `${Number(n).toFixed(2).replace('.', ',')} $` : `$${Number(n).toFixed(2)}`) + (cur && cur !== 'CAD' ? ` ${cur}` : '');
function niceDate(iso, fr) { const d = new Date(`${String(iso).slice(0, 10)}T12:00:00Z`); return d.toLocaleDateString(fr ? 'fr-CA' : 'en-CA', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }); }
const manageUrl = (row, origin) => (origin && /^https?:\/\/[^/\s]+$/.test(origin) ? `${origin}/trip/hotel/done?ref=${row.ref}` : '');
function confirmationEmail(row, brand = SITE_BRAND, origin = '') {
  const fr = row.lang === 'fr', code = shortCode(row), n = nightsOf(row.arrive, row.leave), manage = manageUrl(row, origin);
  const subject = fr ? `Réservé : ${row.hotel_name}, ${niceDate(row.arrive, true)} (${code})` : `Booked: ${row.hotel_name}, ${niceDate(row.arrive, false)} (${code})`;
  const lines = fr ? [
    `Bonjour ${row.first_name},`, '', `Votre séjour est réservé.`, '',
    `${row.hotel_name}`, `${niceDate(row.arrive, true)} au ${niceDate(row.leave, true)} (${n} nuit${n > 1 ? 's' : ''}), ${row.rooms} chambre${row.rooms > 1 ? 's' : ''}`, row.room ? `Chambre : ${row.room}` : '',
    `Payé : ${fmtMoney(row.total, row.currency, true)}`, `Code de réservation : ${code}`, row.confirmation ? `Confirmation de l’hôtel : ${row.confirmation}` : '',
    row.refundable && row.free_cancel_until ? `Annulation gratuite jusqu’au ${freeCancelText(row.free_cancel_until, true)} (heure du Pacifique).` : (row.refundable ? '' : 'Non remboursable.'),
    manage ? `Voir ou annuler votre réservation : ${manage}` : '', manage ? `Toutes vos réservations au même endroit : ${manage.replace(/\/trip\/hotel\/done\?ref=/, '/fr/trip/bookings?h=')}` : '', '',
    `Le paiement a été traité par Nuitée Connect (LiteAPI), notre partenaire hôtelier.`, '', `${brand}`,
  ] : [
    `Hi ${row.first_name},`, '', `Your stay is booked.`, '',
    `${row.hotel_name}`, `${niceDate(row.arrive, false)} to ${niceDate(row.leave, false)} (${n} night${n > 1 ? 's' : ''}), ${row.rooms} room${row.rooms > 1 ? 's' : ''}`, row.room ? `Room: ${row.room}` : '',
    `Paid: ${fmtMoney(row.total, row.currency, false)}`, `Booking code: ${code}`, row.confirmation ? `Hotel confirmation: ${row.confirmation}` : '',
    row.refundable && row.free_cancel_until ? `Free cancellation until ${freeCancelText(row.free_cancel_until, false)} (Pacific time).` : (row.refundable ? '' : 'Non-refundable.'),
    manage ? `See or cancel your booking: ${manage}` : '', manage ? `Everything you booked, in one place: ${manage.replace(/\/trip\/hotel\/done\?ref=/, '/trip/bookings?h=')}` : '', '',
    `Payment was handled by Nuitée Connect (LiteAPI), our hotel booking partner.`, '', `${brand}`,
  ];
  return { subject, text: lines.filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n') };
}
async function sendConfirmation(db, row, send, opts = {}) {
  if (!row || row.status !== 'booked' || !send) return false;
  db.exec('CREATE TABLE IF NOT EXISTS hotel_emails (ref TEXT PRIMARY KEY, sent_to TEXT, status TEXT, at TEXT)');
  if (db.prepare('SELECT 1 FROM hotel_emails WHERE ref = ?').get(row.ref)) return false;
  const live = process.env.BOOK_ALL_LIVE === 'on', inbox = String(process.env.BOOK_ALL_EMAIL_TEST_TO || opts.testInbox || SITE_EMAIL).trim();
  const e = confirmationEmail(row, opts.brand, opts.origin); const to = live ? row.email : inbox;
  let status = 'sent';
  try { await send({ to, subject: live ? e.subject : `[TEST] ${e.subject}`, text: live ? e.text : `TEST: this would have gone to ${row.email}.\n\n${e.text}`, replyTo: opts.replyTo || SITE_EMAIL }); } catch (err) { status = 'failed'; }
  db.prepare('INSERT OR IGNORE INTO hotel_emails (ref, sent_to, status, at) VALUES (?, ?, ?, ?)').run(row.ref, to, status, new Date().toISOString());
  return status === 'sent';
}

function cancellationEmail(row, brand = SITE_BRAND) {
  const fr = row.lang === 'fr', code = shortCode(row), cur = row.currency;
  const fee = Number(row.cancel_fee) || 0, back = Number(row.refund_amount) || 0;
  const subject = fr ? `Annulé : ${row.hotel_name}, ${niceDate(row.arrive, true)} (${code})` : `Cancelled: ${row.hotel_name}, ${niceDate(row.arrive, false)} (${code})`;
  const lines = fr ? [`Bonjour ${row.first_name},`, '', `Votre séjour au ${row.hotel_name} (${niceDate(row.arrive, true)} au ${niceDate(row.leave, true)}) est annulé.`, '',
    `Remboursement : ${fmtMoney(back, cur, true)}${fee ? ` (frais d’annulation : ${fmtMoney(fee, cur, true)})` : ''}, sur la carte utilisée pour payer.`, `Code de réservation : ${code}`, '',
    `Le remboursement est fait par Nuitée Connect (LiteAPI), notre partenaire hôtelier.`, '', `${brand}`]
    : [`Hi ${row.first_name},`, '', `Your stay at ${row.hotel_name} (${niceDate(row.arrive, false)} to ${niceDate(row.leave, false)}) is cancelled.`, '',
      `Refund: ${fmtMoney(back, cur, false)}${fee ? ` (cancellation fee: ${fmtMoney(fee, cur, false)})` : ''}, to the card you paid with.`, `Booking code: ${code}`, '',
      `The refund is made by Nuitée Connect (LiteAPI), our hotel booking partner.`, '', `${brand}`];
  return { subject, text: lines.join('\n') };
}
async function sendCancellation(db, row, send, opts = {}) {
  if (!row || row.status !== 'cancelled' || !send) return false;
  db.exec('CREATE TABLE IF NOT EXISTS hotel_emails (ref TEXT PRIMARY KEY, sent_to TEXT, status TEXT, at TEXT)');
  const key = `${row.ref}:cancel`;
  if (db.prepare('SELECT 1 FROM hotel_emails WHERE ref = ?').get(key)) return false;
  const live = process.env.BOOK_ALL_LIVE === 'on', inbox = String(process.env.BOOK_ALL_EMAIL_TEST_TO || opts.testInbox || SITE_EMAIL).trim();
  const e = cancellationEmail(row, opts.brand); const to = live ? row.email : inbox;
  let status = 'sent';
  try { await send({ to, subject: live ? e.subject : `[TEST] ${e.subject}`, text: live ? e.text : `TEST: this would have gone to ${row.email}.\n\n${e.text}`, replyTo: opts.replyTo || SITE_EMAIL }); } catch (err) { status = 'failed'; }
  db.prepare('INSERT OR IGNORE INTO hotel_emails (ref, sent_to, status, at) VALUES (?, ?, ?, ?)').run(key, to, status, new Date().toISOString());
  return status === 'sent';
}

// Day-before check-in reminder (2026-12-04): the morning before arrival, one short email with the address, directions,
// codes and the guest's "My bookings" link. Once per booking (key <ref>:remind), test inbox until BOOK_ALL_LIVE=on.
const tomorrowPacific = (now = Date.now()) => new Date(now - 8 * 3600e3 + 864e5).toISOString().slice(0, 10);
function reminderEmail(row, { brand = SITE_BRAND, origin = '', venue = null, now = Date.now() } = {}) {
  const fr = row.lang === 'fr', code = shortCode(row), n = nightsOf(row.arrive, row.leave);
  const dir = require('./my-bookings').directions(venue || { name: row.hotel_name });
  const ok = origin && /^https?:\/\/[^/\s]+$/.test(origin);
  const mine = ok ? `${origin}${fr ? '/fr' : ''}/trip/bookings?h=${row.ref}` : '';
  const free = row.refundable && row.free_cancel_until && canCancel(row, new Date(now)) ? freeCancelText(row.free_cancel_until, fr) : '';
  const subject = fr ? `C’est demain : ${row.hotel_name} (${code})` : `Tomorrow: ${row.hotel_name} (${code})`;
  const lines = fr ? [
    `Bonjour ${row.first_name},`, '', `Un petit rappel : vous arrivez demain au ${row.hotel_name}.`, '',
    `${niceDate(row.arrive, true)} au ${niceDate(row.leave, true)} (${n} nuit${n > 1 ? 's' : ''})`, row.room ? `Chambre : ${row.room}` : '',
    venue && venue.address ? `Adresse : ${venue.address}` : '', dir ? `Itinéraire : ${dir}` : '', '',
    `Code de réservation : ${code}`, row.confirmation ? `Confirmation de l’hôtel : ${row.confirmation}` : '',
    free ? `Annulation gratuite jusqu’au ${free} (heure du Pacifique) : ${manageUrl(row, origin)}` : '', '',
    mine ? `Toutes vos réservations au même endroit : ${mine}` : '', '', `Bon séjour!`, `${brand}`,
  ] : [
    `Hi ${row.first_name},`, '', `A quick reminder: you check in at ${row.hotel_name} tomorrow.`, '',
    `${niceDate(row.arrive, false)} to ${niceDate(row.leave, false)} (${n} night${n > 1 ? 's' : ''})`, row.room ? `Room: ${row.room}` : '',
    venue && venue.address ? `Address: ${venue.address}` : '', dir ? `Directions: ${dir}` : '', '',
    `Booking code: ${code}`, row.confirmation ? `Hotel confirmation: ${row.confirmation}` : '',
    free ? `Free cancellation until ${free} (Pacific time): ${manageUrl(row, origin)}` : '', '',
    mine ? `Everything you booked, in one place: ${mine}` : '', '', `Enjoy your stay!`, `${brand}`,
  ];
  return { subject, text: lines.filter((l, i, a) => l !== '' || (i > 0 && a[i - 1] !== '')).join('\n') };
}
// venue(id) -> { name, address, lat, lng } | null
async function sendReminders(db, send, { now = Date.now(), brand = SITE_BRAND, origin = '', venue = () => null, testInbox = '', replyTo = '' } = {}) {
  if (!send) return 0;
  ensure(db);
  db.exec('CREATE TABLE IF NOT EXISTS hotel_emails (ref TEXT PRIMARY KEY, sent_to TEXT, status TEXT, at TEXT)');
  const live = process.env.BOOK_ALL_LIVE === 'on', inbox = String(process.env.BOOK_ALL_EMAIL_TEST_TO || testInbox || SITE_EMAIL).trim();
  let sent = 0;
  for (const row of db.prepare("SELECT * FROM hotel_bookings WHERE status = 'booked' AND arrive = ? AND email IS NOT NULL").all(tomorrowPacific(now))) {
    const key = `${row.ref}:remind`;
    if (db.prepare('SELECT 1 FROM hotel_emails WHERE ref = ?').get(key)) continue;
    const e = reminderEmail(row, { brand, origin, venue: venue(row.venue_id), now }); const to = live ? row.email : inbox;
    try { await send({ to, subject: live ? e.subject : `[TEST] ${e.subject}`, text: live ? e.text : `TEST: this would have gone to ${row.email}.\n\n${e.text}`, replyTo: replyTo || SITE_EMAIL }); } catch (err) { continue; } // retried next check
    db.prepare('INSERT OR IGNORE INTO hotel_emails (ref, sent_to, status, at) VALUES (?, ?, ?, ?)').run(key, to, 'sent', new Date(now).toISOString());
    sent += 1;
  }
  return sent;
}

const shortCode = (row) => (row && row.booking_id ? String(row.booking_id).replace(/[^A-Za-z0-9]/g, '').slice(-8).toUpperCase() : '');


// ---------- In the page (the Book my trip sheet) ----------
// window.roamHotel.box(q, fr) -> the stay's live-room box as HTML, drawn from what is already known (so the sheet can be
// drawn again at any time); it asks the server once per stay, dates and party and fills the box in place.
// window.roamHotel.paid(stayId, arrive, leave) -> the booking the return page saved, or null.
// Content-Security-Policy hosts for Nuitée's payment form (it loads Stripe's).
const CSP_HOSTS = {
  script: 'https://payment-wrapper.liteapi.travel https://*.liteapi.travel https://js.stripe.com https://*.js.stripe.com',
  style: 'https://payment-wrapper.liteapi.travel https://*.liteapi.travel',
  connect: 'https://payment-wrapper.liteapi.travel https://*.liteapi.travel https://api.stripe.com https://*.stripe.com',
  frame: 'https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com https://*.stripe.com https://*.liteapi.travel',
};
const addCsp = (csp) => String(csp)
  .replace(/script-src ([^;]*)/, (m, v) => `script-src ${v} ${CSP_HOSTS.script}`)
  .replace(/style-src ([^;]*)/, (m, v) => `style-src ${v} ${CSP_HOSTS.style}`)
  .replace(/connect-src ([^;]*)/, (m, v) => `connect-src ${v} ${CSP_HOSTS.connect}`)
  .replace(/frame-src ([^;]*)/, (m, v) => `frame-src ${v} ${CSP_HOSTS.frame}`);

const CLIENT_T = {
  en: { loading: 'Checking rooms for your dates…', night: 'night', nightsW: 'nights', manage: 'See or cancel this booking', mine: 'All my bookings', free: 'Free cancellation until', nonref: 'No refund if cancelled', atHotel: 'Paid at the hotel:',
    book: 'Book this room', or: 'Or', first: 'First name', last: 'Last name', email: 'Email for the confirmation', go: 'Continue to payment', back: 'Back', holding: 'Holding your room…',
    by: 'Booked and charged by Nuitée, our hotel partner. A second charge on your card, apart from any Book All payment.', test: 'Test mode: card 4242 4242 4242 4242, any future date, any CVC. Nothing real is booked.',
    sold: 'That room just went. Here are the rooms left:', expired: 'Prices changed. Here are the latest:', err: 'We couldn’t reach the hotel system. Use the links below.', guest: 'Please fill in your name and a valid email.',
    booked: 'Booked ✓', code: 'Booking code', roomsW: 'rooms', priceNew: 'The price changed to', pay: 'Pay securely' },
  fr: { loading: 'Recherche des chambres pour vos dates…', night: 'nuit', nightsW: 'nuits', manage: 'Voir ou annuler cette réservation', mine: 'Toutes mes réservations', free: 'Annulation gratuite jusqu’au', nonref: 'Non remboursable', atHotel: 'Payé à l’hôtel :',
    book: 'Réserver cette chambre', or: 'Ou', first: 'Prénom', last: 'Nom', email: 'Courriel pour la confirmation', go: 'Continuer vers le paiement', back: 'Retour', holding: 'Réservation de la chambre…',
    by: 'Réservé et facturé par Nuitée, notre partenaire hôtelier. Un second débit sur votre carte, à part de tout paiement Tout réserver.', test: 'Mode essai : carte 4242 4242 4242 4242, une date future, n’importe quel CVC. Rien de réel n’est réservé.',
    sold: 'Cette chambre vient de partir. Voici les chambres restantes :', expired: 'Les prix ont changé. Voici les plus récents :', err: 'Le système de l’hôtel ne répond pas. Utilisez les liens ci-dessous.', guest: 'Indiquez votre nom et un courriel valide.',
    booked: 'Réservé ✓', code: 'Code de réservation', roomsW: 'chambres', priceNew: 'Le prix est maintenant de', pay: 'Paiement sécurisé' },
};
function clientScript() {
  const T = CLIENT_T;
  return `<style>
  .rh-box{margin:10px 0 4px;padding:12px 14px;border:1px solid #d9d4c7;border-radius:14px;background:#fff}
  .rh-box p{margin:0 0 6px}.rh-load{color:#555}.rh-off{display:flex;gap:10px;align-items:flex-start;margin:0 0 8px}.rh-off input{margin-top:4px}
  .rh-off strong{font-size:1.05rem}.rh-off small,.rh-small{display:block;color:#555;font-size:.85rem}.rh-ok{color:#1d6b3a}.rh-warn{color:#9a3412}
  .rh-form label{display:block;font-size:.85rem;margin:6px 0 2px}.rh-form input{width:100%;box-sizing:border-box;padding:10px;border:1px solid #bbb;border-radius:10px;font-size:16px}
  .rh-row{display:flex;gap:8px}.rh-row>div{flex:1}.rh-btns{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}.rh-pay{margin-top:10px;min-height:40px}
  .rh-done{border-color:#1d6b3a;background:#f2faf4}
  .rh-pay .lp-submit-button{display:block;width:100%;margin-top:12px;background:#16233a;color:#fff;border:0;border-radius:999px;padding:14px 20px;font:inherit;font-weight:700;font-size:1rem;cursor:pointer}.rh-pay .lp-submit-button:disabled{opacity:.6}
  .rh-pay #st-error-message{color:#9a3412;margin-top:8px}
</style><script>(function(){
  var T=${JSON.stringify(T).replace(/</g, '\\u003c')};
  var cache={},ui={},PAID='roam:hotel:paid',GK='roam:guest',SDK=null;
  function guest(){try{var g=JSON.parse(localStorage.getItem(GK)||'{}');return g&&typeof g==='object'?g:{}}catch(e){return{}}}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function money(a,fr){var n=Number(a.amount||0),s=(n%1?n.toFixed(2):n.toFixed(0));return fr?s.replace('.',',')+'\\u00a0$':'$'+s}
  function day(x,fr){var m=/^(\\d{4})-(\\d{2})-(\\d{2})(?:[ T](\\d{2}):(\\d{2}))?/.exec(x||'');if(!m)return x||'';try{if(m[4]){return new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5])).toLocaleDateString(fr?'fr-CA':'en-CA',{month:'short',day:'numeric',timeZone:'America/Vancouver'})}return new Date(+m[1],+m[2]-1,+m[3]).toLocaleDateString(fr?'fr-CA':'en-CA',{month:'short',day:'numeric'})}catch(e){return x.slice(0,10)}}
  function keyOf(q){return [q.stayId,q.arrive,q.leave,q.adults,(q.kidAges||[]).join(','),q.rooms].join('|')}
  function paidAll(){try{var a=JSON.parse(localStorage.getItem(PAID)||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}}
  function paid(stayId,arrive,leave){return paidAll().filter(function(p){return p&&p.status==='booked'&&String(p.stayId)===String(stayId)&&p.arrive===arrive&&p.leave===leave})[0]||null}
  function post(path,body){return fetch('/api/trip/hotel/'+path,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(body)}).then(function(r){return r.json().catch(function(){return{ok:false,error:'partner'}}).then(function(j){j._s=r.status;return j})})}
  function load(q,k){cache[k]={st:'loading'};post('rates',q).then(function(j){
    if(j&&j.ok&&j.offers&&j.offers.length){cache[k]={st:'ok',offers:j.offers,hotel:j.hotel,nights:j.nights,sandbox:!!j.sandbox};ui[k]=ui[k]||{step:'offers'};if(!ui[k].pick||!j.offers.some(function(o){return o.offerId===ui[k].pick}))ui[k].pick=j.offers[0].offerId}
    else cache[k]={st:j&&j.none?'none':'err'};paint(k)}).catch(function(){cache[k]={st:'err'};paint(k)})}
  function inner(k){var c=cache[k],u=ui[k]||{},q=u.q,fr=u.fr,t=T[fr?'fr':'en'];if(!c||c.st==='loading')return '<p class="rh-load" role="status">'+esc(t.loading)+'</p>';
    if(c.st==='none')return '';if(c.st==='err')return '<p class="rh-small">'+esc(t.err)+'</p>';
    var note=u.note?'<p class="rh-warn" role="alert">'+esc(u.note)+'</p>':'';
    if(u.step==='paying')return note+'<p class="rh-small">'+esc(t.by)+'</p>'+(c.sandbox?'<p class="rh-small">'+esc(t.test)+'</p>':'')+'<div class="rh-pay" id="rhPay" data-rh-pay></div><div class="rh-btns"><button type="button" class="t3-book-link" data-rh-back>'+esc(t.back)+'</button></div>';
    var o=c.offers.filter(function(x){return x.offerId===u.pick})[0]||c.offers[0];
    if(u.step==='form'||u.step==='holding'){var g=u.guest||guest();return note+'<p><strong>'+esc(money(o.total,fr))+'</strong> · '+esc(o.room)+'</p><div class="rh-form"><div class="rh-row"><div><label for="rhFirst">'+esc(t.first)+'</label><input id="rhFirst" autocomplete="given-name" value="'+esc(g.firstName||'')+'"></div><div><label for="rhLast">'+esc(t.last)+'</label><input id="rhLast" autocomplete="family-name" value="'+esc(g.lastName||'')+'"></div></div><label for="rhEmail">'+esc(t.email)+'</label><input id="rhEmail" type="email" autocomplete="email" inputmode="email" value="'+esc(g.email||'')+'"></div><div class="rh-btns"><button type="button" class="t3-btn t3-book-main" data-rh-go'+(u.step==='holding'?' disabled':'')+'>'+esc(u.step==='holding'?t.holding:t.go)+'</button><button type="button" class="t3-book-link" data-rh-back>'+esc(t.back)+'</button></div><p class="rh-small">'+esc(t.by)+'</p>'}
    var nights=c.nights||1;
    return note+c.offers.map(function(x,i){var line=[nights+' '+(nights===1?t.night:t.nightsW),q&&q.rooms>1?q.rooms+' '+t.roomsW:'',x.room+(x.board&&!/room only/i.test(x.board)?' · '+x.board:'')].filter(Boolean).join(' · ');
      var canc=x.refundable&&x.freeCancelUntil?'<small class="rh-ok">'+esc(t.free+' '+day(x.freeCancelUntil,fr))+'</small>':'<small>'+esc(t.nonref)+'</small>';
      var fees=(x.atHotel||[]).length?'<small>'+esc(t.atHotel+' '+x.atHotel.map(function(f){return f.what+' '+money(f,fr)}).join(', '))+'</small>':'';
      return '<label class="rh-off"><input type="radio" name="rhPick" value="'+esc(x.offerId)+'" data-rh-pick'+(x.offerId===o.offerId?' checked':'')+'><span><strong>'+esc(money(x.total,fr))+'</strong> <small>'+esc(line)+'</small>'+canc+fees+'</span></label>'}).join('')
      +'<div class="rh-btns"><button type="button" class="t3-btn t3-book-main" data-rh-book>'+esc(t.book+' · '+money(o.total,fr))+'</button></div>'+(c.sandbox?'<p class="rh-small">'+esc(t.test)+'</p>':'')}
  function paint(k){var els=document.querySelectorAll('[data-rh-box]');for(var i=0;i<els.length;i++)if(els[i].getAttribute('data-rh-box')===k){var h=inner(k);if(!h){els[i].hidden=true;els[i].innerHTML='';continue}els[i].hidden=false;
    // The card form, once mounted, is moved (not redrawn) when the sheet is drawn again.
    if(ui[k]&&ui[k].step==='paying'&&ui[k].node&&els[i].contains(ui[k].node))continue;
    els[i].innerHTML=h;if(ui[k]&&ui[k].step==='paying'&&ui[k].node){var slot=els[i].querySelector('[data-rh-pay]');if(slot)slot.parentNode.replaceChild(ui[k].node,slot)}}}
  function box(q,fr){if(!q||!q.stayId||!q.arrive||!q.leave)return '';var k=keyOf(q),p=paid(q.stayId,q.arrive,q.leave),t=T[fr?'fr':'en'];
    if(p)return '<div class="rh-box rh-done" data-rh-paid><p><strong>'+esc(t.booked)+'</strong> '+esc(p.hotel)+' · '+esc(money({amount:p.total},fr))+'</p><p class="rh-small">'+esc(t.code+': '+p.code)+(p.refundable&&p.freeCancelUntil?' · '+esc(t.free+' '+day(p.freeCancelUntil,fr)):'')+'</p>'+(/^RB[0-9a-f]{18}$/.test(p.ref||'')?'<p class="rh-small"><a href="/trip/hotel/done?ref='+p.ref+'" target="_blank" rel="noopener">'+esc(t.manage)+'</a> · <a href="'+(fr?'/fr':'')+'/trip/bookings" target="_blank" rel="noopener">'+esc(t.mine)+'</a></p>':'')+'</div>';
    ui[k]=ui[k]||{step:'offers'};ui[k].q=q;ui[k].fr=!!fr;if(!cache[k])load(q,k);
    setTimeout(function(){paint(k)},0);
    var h=inner(k);return '<div class="rh-box" data-rh-box="'+esc(k)+'"'+(h?'':' hidden')+'>'+h+'</div>'}
  function boxKey(el){var b=el.closest('[data-rh-box]');return b?b.getAttribute('data-rh-box'):null}
  function loadSdk(src){return SDK||(SDK=new Promise(function(ok,no){if(window.LiteAPIPayment)return ok();var s=document.createElement('script');s.src=src;s.async=true;s.onload=function(){ok()};s.onerror=function(){SDK=null;no(new Error('sdk'))};document.head.appendChild(s)}))}
  document.addEventListener('change',function(e){var r=e.target.closest&&e.target.closest('[data-rh-pick]');if(!r)return;var k=boxKey(r);if(k&&ui[k]){ui[k].pick=r.value;ui[k].note='';paint(k)}});
  document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-rh-book],[data-rh-back],[data-rh-go]');if(!b)return;var k=boxKey(b);if(!k||!ui[k])return;var u=ui[k],t=T[u.fr?'fr':'en'];
    if(b.hasAttribute('data-rh-book')){u.step='form';u.note='';paint(k);var f=document.getElementById('rhFirst');if(f)try{f.focus()}catch(err){}return}
    if(b.hasAttribute('data-rh-back')){u.step='offers';u.note='';u.node=null;paint(k);return}
    var g={firstName:(document.getElementById('rhFirst')||{}).value||'',lastName:(document.getElementById('rhLast')||{}).value||'',email:(document.getElementById('rhEmail')||{}).value||''};u.guest=g;
    if(!g.firstName.trim()||!g.lastName.trim()||!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(g.email.trim())){u.note=t.guest;paint(k);return}
    try{var sg=guest();sg.firstName=g.firstName.trim();sg.lastName=g.lastName.trim();sg.email=g.email.trim();localStorage.setItem(GK,JSON.stringify(sg))}catch(err){}
    u.step='holding';u.note='';paint(k);
    post('hold',Object.assign({},u.q,{offerId:u.pick,guest:g,lang:u.fr?'fr':'en'})).then(function(j){
      if(!j||!j.ok){if(j&&(j.error==='sold_out'||j.error==='expired')){u.step='offers';u.note=j.error==='sold_out'?t.sold:t.expired;delete cache[k];u.pick=null;load(u.q,k);return}u.step='form';u.note=t.err;paint(k);return}
      try{sessionStorage.setItem('roam:hotel:back',location.pathname+location.search)}catch(err){}
      u.step='paying';u.note=j.priceChanged?t.priceNew+' '+money({amount:j.total},u.fr):'';paint(k);
      var slot=document.querySelector('[data-rh-box="'+k.replace(/"/g,'')+'"] [data-rh-pay]');if(slot)u.node=slot;
      return loadSdk(j.sdk).then(function(){new window.LiteAPIPayment({publicKey:j.sandbox?'sandbox':'live',targetElement:'#rhPay',secretKey:j.secretKey,returnUrl:j.returnUrl,submitButton:{text:t.pay}}).handlePayment()});
    }).catch(function(){u.step='form';u.note=t.err;paint(k)})});
  window.roamHotel={box:box,paid:paid};
})();</script>`;
}

module.exports = {
  clientScript, addCsp, CSP_HOSTS,
  API, BOOK, SDK_URL, MATCH_KM, margin, enabled, apiKey, sandbox, liteCaller,
  nameScore, matchHotel, occupancies, parseRatesInput, offerOf, pickOffers, ratesBody, parseGuest,
  ensure, cachedMatch, saveMatch, ratesFor, prebook, book, bookingByRef, cancel, canCancel, deadlineMs, freeCancelText, cancellationEmail, sendCancellation, manageUrl, shortCode, nightsOf, confirmationEmail, sendConfirmation, fmtMoney, reminderEmail, sendReminders, tomorrowPacific,
};
