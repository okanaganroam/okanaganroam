// "How was it?" (2026-12-04, trip-feedback.js): one-tap rating links, the rating page, the hotel thank-you after checkout,
// and which ratings get forwarded to the site inbox. In-memory database; test inbox only.
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const fb = require('../trip-feedback');
const tba = require('../trip-book-all');
const hb = require('../hotel-book');

delete process.env.BOOK_ALL_LIVE;
process.env.BOOK_ALL_EMAIL_TEST_TO = 'test-inbox@example.com';
const REF = 'RB1234567890abcdef12';
const TOK = 'e'.repeat(48);
const BASE = 'https://okanaganroam.com';

function seedHotel(db, extra = {}) {
  hb.ensure(db);
  const r = { arrive: '2027-02-10', leave: '2027-02-12', status: 'booked', lang: 'en', ...extra };
  db.prepare(`INSERT INTO hotel_bookings (ref,venue_id,hotel_id,hotel_name,arrive,leave,rooms,adults,kids,room,total,currency,refundable,free_cancel_until,prebook_id,transaction_id,first_name,last_name,email,lang,sandbox,status,booking_id,confirmation,created_at)
    VALUES (?,1,'h1','Hotel Eldorado',?,?,1,2,0,'King',400,'CAD',1,NULL,'p','t','Sam','Lee','guest@example.com',?,1,?,'BK1','C1','2026-12-04')`).run(REF, r.arrive, r.leave, r.lang, r.status);
}
function seedOrder(db, date, cancelled = '[]') {
  tba.ensureOrders(db);
  db.prepare('INSERT INTO book_all_orders (order_id, token, payment_id, visit_date, guests, stops, lang, email, cancelled) VALUES (?,?,?,?,?,?,?,?,?)')
    .run('ord1', TOK, 'pi_1', date, 2, JSON.stringify([{ id: 1, name: 'Quails Gate', item: 'Tasting', total: 5000, cancelHours: 48 }]), 'en', 'guest@example.com', cancelled);
}

test('next season: winter and spring trips come back in summer, summer in fall, fall in winter', () => {
  assert.deepEqual(['2027-01-05', '2027-04-01', '2027-07-01', '2027-10-01', '2026-12-20'].map(fb.nextSeason), ['summer', 'summer', 'fall', 'winter', 'summer']);
  const n = fb.nextTrip(BASE, '2027-01-05', 'Kelowna');
  assert.equal(n.label, 'A summer weekend in Kelowna');
  assert.equal(n.url, `${BASE}/trip?q=A%20summer%20weekend%20in%20Kelowna`);
  assert.match(fb.nextTrip(BASE, '2027-07-01', 'Penticton', true).url, /^https:\/\/okanaganroam\.com\/fr\/trip\?q=/);
});

test('Book All thank-you: one-tap rating links and the next-season trip', async () => {
  const db = new DatabaseSync(':memory:'); seedOrder(db, '2027-01-05');
  const out = []; const send = async (m) => { out.push(m); };
  const n = await tba.sendThanks(db, send, { now: Date.parse('2027-01-06T18:00:00Z'), base: BASE, town: () => 'Kelowna', venueLink: () => `${BASE}/kelowna/wineries/quails-gate#visitor-tips` });
  assert.equal(n, 1);
  assert.match(out[0].text, new RegExp(`Loved it: ${BASE}/trip/rate\\?k=${TOK}&s=5`));
  assert.match(out[0].text, /Not great: .*&s=2/);
  assert.match(out[0].text, /quails-gate#visitor-tips/);
  assert.match(out[0].text, /Coming back\? Plan "A summer weekend in Kelowna"/);
});

test('hotel thank-you: the morning after checkout, once, not for cancelled stays', async () => {
  const db = new DatabaseSync(':memory:'); seedHotel(db);
  const out = []; const send = async (m) => { out.push(m); };
  const opts = { base: BASE, venue: () => ({ region: 'kelowna' }), town: () => 'Kelowna', link: () => `${BASE}/kelowna/stay/eldorado#visitor-tips` };
  assert.equal(await fb.sendHotelThanks(db, send, { ...opts, now: Date.parse('2027-02-12T18:00:00Z') }), 0, 'not on checkout day');
  assert.equal(await fb.sendHotelThanks(db, send, { ...opts, now: Date.parse('2027-02-13T18:00:00Z') }), 1);
  assert.equal(await fb.sendHotelThanks(db, send, { ...opts, now: Date.parse('2027-02-13T19:00:00Z') }), 0, 'once only');
  assert.equal(out[0].to, 'test-inbox@example.com');
  assert.match(out[0].subject, /^\[TEST\] How was your stay at Hotel Eldorado\?/);
  assert.match(out[0].text, new RegExp(`/trip/rate\\?k=${REF}&s=4`));
  assert.match(out[0].text, /eldorado#visitor-tips/);
  const db2 = new DatabaseSync(':memory:'); seedHotel(db2, { status: 'cancelled' });
  assert.equal(await fb.sendHotelThanks(db2, send, { ...opts, now: Date.parse('2027-02-13T18:00:00Z') }), 0);
});

test('lookup: only after the visit starts, only for something still booked, never a door code', () => {
  const db = new DatabaseSync(':memory:'); seedHotel(db); seedOrder(db, '2027-01-05');
  assert.equal(fb.lookup(db, REF, Date.parse('2027-02-01T18:00:00Z')), null, 'before arrival');
  assert.equal(fb.lookup(db, REF, Date.parse('2027-02-13T18:00:00Z')).title, 'Hotel Eldorado');
  assert.equal(fb.lookup(db, TOK, Date.parse('2027-01-06T18:00:00Z')).kind, 'day');
  assert.equal(fb.lookup(db, 'c'.repeat(32), Date.parse('2027-01-06T18:00:00Z')), null);
  assert.equal(fb.validKey('c'.repeat(32)), false);
});

test('save: change your mind freely; low ratings and notes are forwarded once each', () => {
  const db = new DatabaseSync(':memory:'); seedHotel(db);
  const info = fb.lookup(db, REF, Date.parse('2027-02-13T18:00:00Z'));
  assert.equal(fb.save(db, REF, 9, null, info).ok, false);
  let r = fb.save(db, REF, 5, null, info); assert.equal(r.ok, true); assert.equal(r.tell, false, 'a 5 with no note stays quiet');
  r = fb.save(db, REF, 2, null, info); assert.equal(r.tell, true, 'a low rating is forwarded');
  r = fb.save(db, REF, 2, null, info); assert.equal(r.tell, false, 'not twice');
  r = fb.save(db, REF, 4, 'Great pool, thin walls', info); assert.equal(r.tell, true, 'a note is forwarded');
  r = fb.save(db, REF, 5, null, info); assert.equal(r.note, 'Great pool, thin walls', 'tapping a star keeps the note');
  const row = db.prepare('SELECT stars, note FROM trip_ratings WHERE key = ?').get(REF);
  assert.deepEqual({ ...row }, { stars: 5, note: 'Great pool, thin walls' });
  assert.match(fb.tellEmail(info, r).subject, /Guest rating 5\/5: Hotel Eldorado/);
});

test('rating page: stars, note, photo links, next trip; expired link; escaped', () => {
  const html = fb.page({ key: REF, info: { kind: 'hotel', title: '<b>Hotel</b>', date: '2027-02-10', lang: 'en', places: [] }, stars: 4, links: [{ name: 'Hotel', url: '/x#visitor-tips' }], next: fb.nextTrip('', '2027-02-10', 'Kelowna') });
  assert.match(html, /aria-label="4\/5" aria-pressed="true" class="on"/);
  assert.match(html, /aria-label="5\/5" aria-pressed="false"/);
  assert.match(html, /Add a photo or tip/);
  assert.match(html, /href="\/trip\?q=A%20summer%20weekend%20in%20Kelowna"/);
  assert.match(html, /save\(false\);\}\)\(\);/, 'a tapped star saves from the page itself');
  assert.ok(!html.includes('<b>Hotel</b>'));
  assert.match(fb.page({ key: REF, info: null, fr: true }), /Ce lien a expiré/);
});
