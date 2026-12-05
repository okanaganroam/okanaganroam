// Trip reminders (2026-12-04): Book All "today" email on the visit morning, hotel check-in reminder the day before, and
// the My bookings link in every guest email. In-memory database; test inbox only (BOOK_ALL_LIVE is off).
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const tba = require('../trip-book-all');
const hb = require('../hotel-book');

delete process.env.BOOK_ALL_LIVE;
process.env.BOOK_ALL_EMAIL_TEST_TO = 'test-inbox@example.com';
const NOW = Date.parse('2027-02-11T16:00:00Z'); // 8 AM Pacific, Feb 11
const TOK = 'e'.repeat(48);
const place = (id) => ({ 1: { name: 'Quails Gate', address: '3303 Boucherie Rd, West Kelowna', lat: 49.84, lng: -119.57 }, 2: { name: 'Myra Canyon', address: 'Myra FSR', lat: null, lng: null } }[id] || null);

function seedOrder(db, date) {
  tba.ensureOrders(db);
  db.prepare('INSERT INTO book_all_orders (order_id, token, payment_id, visit_date, guests, stops, lang, email) VALUES (?,?,?,?,?,?,?,?)')
    .run('ord1', TOK, 'pi_1', date, 2, JSON.stringify([{ id: 1, name: 'Quails Gate', item: 'Tasting', total: 5000, cancelHours: 48 }, { id: 2, name: 'Myra Canyon', item: 'Bike tour', total: 9000, cancelHours: 48, ticket: true, ticketId: 4, time: '09:30' }]), 'en', 'guest@example.com');
}

test('Book All: the morning-of email lists the day in time order with addresses, directions, tickets and My bookings', async () => {
  const db = new DatabaseSync(':memory:'); seedOrder(db, '2027-02-11');
  const out = []; const send = async (m) => { out.push(m); };
  assert.equal(await tba.sendMorning(db, send, { now: NOW, base: 'https://okanaganroam.com', place: (s) => place(s.id) }), 1);
  assert.equal(await tba.sendMorning(db, send, { now: NOW + 3600e3, base: 'https://okanaganroam.com', place: (s) => place(s.id) }), 0); // once only
  const m = out[0];
  assert.equal(m.to, 'test-inbox@example.com');
  assert.match(m.subject, /^\[TEST\] Today: your trip/);
  assert.ok(m.text.indexOf('09:30 Myra Canyon') < m.text.indexOf('Quails Gate: Tasting')); // timed stop first
  assert.match(m.text, /3303 Boucherie Rd/);
  assert.match(m.text, /destination=49\.84%2C-119\.57/);
  assert.match(m.text, /\/t\/[a-f0-9]{32}/);
  assert.match(m.text, new RegExp(`/trip/bookings\\?b=${TOK}`));
});

test('Book All: no morning email on other days or when everything is cancelled', async () => {
  const db = new DatabaseSync(':memory:'); seedOrder(db, '2027-02-12');
  const send = async () => {};
  assert.equal(await tba.sendMorning(db, send, { now: NOW }), 0);
  db.prepare("UPDATE book_all_orders SET visit_date = '2027-02-11', cancelled = '[0,1]'").run();
  assert.equal(await tba.sendMorning(db, send, { now: NOW }), 0);
});

test('Book All: the day-before reminder now carries the My bookings link', () => {
  const e = tba.guestReminderEmail({ lang: 'en', date: '2027-02-12', code: 'ABC', guests: 2, stops: [{ name: 'X', item: 'Y', cancelled: false }] }, '', 'Okanagan Roam', 'info@okanaganroam.com', '', `https://okanaganroam.com/trip/bookings?b=${TOK}`);
  assert.match(e.text, /Everything you booked, in one place: https:\/\/okanaganroam\.com\/trip\/bookings\?b=e{48}/);
});

function seedHotel(db, arrive, extra = {}) {
  hb.ensure(db);
  const r = { ref: 'RB1234567890abcdef12', venue_id: 1, hotel_name: 'Hotel Eldorado', arrive, leave: '2027-02-14', status: 'booked', email: 'guest@example.com', refundable: 1, free_cancel_until: '2027-02-08 06:59:00', ...extra };
  db.prepare(`INSERT INTO hotel_bookings (ref,venue_id,hotel_id,hotel_name,arrive,leave,rooms,adults,kids,room,total,currency,refundable,free_cancel_until,prebook_id,transaction_id,first_name,last_name,email,lang,sandbox,status,booking_id,confirmation,created_at)
    VALUES (?,?,'h1',?,?,?,1,2,0,'King',400,'CAD',?,?,'p','t','Sam','Lee',?,'en',1,?,'BK99887766','CONF1','2026-12-04')`).run(r.ref, r.venue_id, r.hotel_name, r.arrive, r.leave, r.refundable, r.free_cancel_until, r.email, r.status);
}

test('Hotel: a check-in reminder goes the day before, once, with address, directions, codes and My bookings', async () => {
  const db = new DatabaseSync(':memory:'); seedHotel(db, '2027-02-12');
  const out = []; const send = async (m) => { out.push(m); };
  assert.equal(await hb.sendReminders(db, send, { now: NOW, origin: 'https://okanaganroam.com', venue: place }), 1);
  assert.equal(await hb.sendReminders(db, send, { now: NOW, origin: 'https://okanaganroam.com', venue: place }), 0);
  const m = out[0];
  assert.equal(m.to, 'test-inbox@example.com');
  assert.match(m.subject, /^\[TEST\] Tomorrow: Hotel Eldorado/);
  assert.match(m.text, /Address: 3303 Boucherie Rd/);
  assert.match(m.text, /Directions: https:\/\/www\.google\.com\/maps\/dir/);
  assert.match(m.text, /Booking code: 99887766/);
  assert.match(m.text, /Hotel confirmation: CONF1/);
  assert.doesNotMatch(m.text, /Free cancellation/); // the free-cancel time has passed
  assert.match(m.text, /trip\/bookings\?h=RB1234567890abcdef12/);
});

test('Hotel: no reminder for other days or cancelled stays', async () => {
  const db = new DatabaseSync(':memory:'); seedHotel(db, '2027-02-13');
  const send = async () => {};
  assert.equal(await hb.sendReminders(db, send, { now: NOW }), 0);
  db.prepare("UPDATE hotel_bookings SET arrive = '2027-02-12', status = 'cancelled'").run();
  assert.equal(await hb.sendReminders(db, send, { now: NOW }), 0);
});

test('Hotel: the confirmation email links to My bookings', () => {
  const e = hb.confirmationEmail({ ref: 'RB1234567890abcdef12', lang: 'fr', hotel_name: 'H', arrive: '2027-02-12', leave: '2027-02-14', rooms: 1, total: 1, currency: 'CAD', first_name: 'S', booking_id: 'B1' }, 'Okanagan Roam', 'https://okanaganroam.com');
  assert.match(e.text, /https:\/\/okanaganroam\.com\/fr\/trip\/bookings\?h=RB1234567890abcdef12/);
});
