'use strict';
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { DatabaseSync } = require('node:sqlite');
const T = require('../trip-book-all');
const B = require('../banker');
const TK = require('../tickets');
const D = require('../door');
const QR = require('../qr');

const NOW = new Date('2026-12-10T18:00:00Z');
const EVENT_DAY = Date.parse('2026-12-20T20:00:00Z'); // noon Pacific on the event day
const good = { tname: 'Winter Concert', tdate: '2026-12-20', ttime: '19:30', tprice: '35', tseats: '10', tcancel: '2' };
const id = (n) => `11111111-2222-4333-8444-${String(n).padStart(12, '0')}`;
const offers = new Map([[7, { venue_id: 7, paused: 0, terms_accepted_at: '2026-12-01', items: [] }], [8, { venue_id: 8, paused: 0, terms_accepted_at: '2026-12-01', items: [] }]]);
const venue = (i) => (i === 7 ? { id: 7, name: 'Rotary Hall', site: 'okanagan' } : i === 8 ? { id: 8, name: 'Other Hall', site: 'okanagan' } : null);
function fake() {
  const pis = new Map();
  return async (m, p, params) => {
    if (p === 'payment_intents') { const pi = { id: 'pi_' + pis.size, livemode: false, status: 'requires_capture', amount: Number(params.amount) }; pis.set(pi.id, pi); return pi; }
    if (p === 'refunds') return { id: 're_1', object: 'refund', status: 'succeeded' };
    const [, pid, act] = p.split('/'); const pi = pis.get(pid);
    if (act === 'capture') { pi.status = 'succeeded'; pi.amount_received = pi.amount; return pi; }
    if (act === 'cancel') { pi.status = 'canceled'; return pi; }
    throw new Error(p);
  };
}
async function booked(guests = 4) {
  const db = new DatabaseSync(':memory:'); B.ensure(db); const book = TK.createTickets(db);
  const a = book.add(7, good, NOW).id;
  const r = await T.checkout(db, T.quote(offers, venue, [], guests, '2026-12-20', book, [a]), { orderId: id(1), date: '2026-12-20' }, fake());
  assert.equal(r.ok, true);
  return { db, book, a, token: r.cancelToken, code: D.doorCode(r.cancelToken) };
}

test('QR: Reed-Solomon, format and version bits match the standard’s worked examples', () => {
  // ISO/IEC 18004 annex example (version 1-M, "01234567"): 16 data codewords give these 10 error-correction codewords.
  assert.deepEqual(QR.rsRemainder([0x10, 0x20, 0x0c, 0x56, 0x61, 0x80, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11], 10), [0xa5, 0x24, 0xd4, 0xc1, 0xed, 0x36, 0xc7, 0x87, 0x2c, 0x55]);
  assert.equal(QR.formatBits(0), 0b101010000010010); assert.equal(QR.formatBits(1), 0b101000100100101); assert.equal(QR.formatBits(7), 0b100101010100000);
  assert.equal(QR.versionBits(7), 0x07c94); assert.equal(QR.versionBits(10), 0x0a4d3);
  const m = QR.matrix('https://okanaganroam.com/t/0123456789abcdef0123456789abcdef');
  assert.equal(m.length, 33, 'version 4'); assert.equal(QR.matrix('x'.repeat(300)), null, 'too long gives nothing');
  const svg = QR.svg('https://okanaganroam.com/t/abc');
  assert.match(svg, /^<svg [^>]*viewBox="0 0 37 37"/); assert.ok(svg.length < 4000, svg.length); assert.doesNotMatch(svg, /<script|href=/);
});

// The real check: the Mac's own QR reader (Core Image) reads our codes back. Skipped where there's no Swift (CI, Linux).
test('QR: the Mac’s own QR reader reads every size back exactly', { skip: process.platform !== 'darwin' || !fs.existsSync('/usr/bin/swift') }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qr-'));
  try {
    fs.writeFileSync(path.join(dir, 'd.swift'), 'import Foundation\nimport CoreImage\nfor p in CommandLine.arguments.dropFirst() { let i = CIImage(contentsOf: URL(fileURLWithPath: p))!; let d = CIDetector(ofType: CIDetectorTypeQRCode, context: nil, options: [CIDetectorAccuracy: CIDetectorAccuracyHigh])!; print(d.features(in: i).compactMap { ($0 as? CIQRCodeFeature)?.messageString }.first ?? "NONE") }\n');
    const texts = ['HI', 'https://okanaganroam.com/t/0123456789abcdef0123456789abcdef', 'https://whistlerroam.com/t/fedcba9876543210fedcba9876543210', 'Café crème — billets', 'a'.repeat(120), 'b'.repeat(210)];
    // Each code as a tiny uncompressed grayscale TIFF, 6 pixels per module, which Core Image reads directly.
    const files = texts.map((t, k) => {
      const m = QR.matrix(t); const n = (m.length + 8) * 6; const px = Buffer.alloc(n * n, 255);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.floor(y / 6) - 4; const c = Math.floor(x / 6) - 4; if (r >= 0 && c >= 0 && r < m.length && c < m.length && m[r][c]) px[y * n + x] = 0; }
      const tags = [[256, 4, n], [257, 4, n], [258, 3, 8], [259, 3, 1], [262, 3, 1], [273, 4, 8 + 2 + 10 * 12 + 4], [277, 3, 1], [278, 4, n], [279, 4, n * n], [284, 3, 1]];
      const ifd = Buffer.alloc(2 + tags.length * 12 + 4); ifd.writeUInt16LE(tags.length, 0);
      tags.forEach(([tag, type, val], i) => { const o = 2 + i * 12; ifd.writeUInt16LE(tag, o); ifd.writeUInt16LE(type, o + 2); ifd.writeUInt32LE(1, o + 4); if (type === 3) ifd.writeUInt16LE(val, o + 8); else ifd.writeUInt32LE(val, o + 8); });
      const head = Buffer.from([0x49, 0x49, 42, 0, 8, 0, 0, 0]);
      const f = path.join(dir, `q${k}.tif`); fs.writeFileSync(f, Buffer.concat([head, ifd, px])); return f;
    });
    const out = execFileSync('/usr/bin/swift', [path.join(dir, 'd.swift'), ...files], { encoding: 'utf8', timeout: 120000 }).trim().split('\n');
    assert.deepEqual(out, texts);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('Door code: one per order, made from the cancel token, but never shows the token', async () => {
  const { db, token, code } = await booked();
  assert.match(code, /^[a-f0-9]{32}$/); assert.ok(!token.includes(code) && !code.includes(token.slice(0, 16)));
  assert.equal(T.cancelInfo(db, token).door, code);
  const page = D.ticketPage(D.ticketInfo(db, code), { url: `https://okanaganroam.com/t/${code}` });
  assert.match(page, /<svg class="qr"/); assert.match(page, /Show this code at the door/); assert.match(page, /4 tickets/);
  assert.doesNotMatch(page, new RegExp(token)); assert.doesNotMatch(page, /<script/);
  assert.equal(D.ticketInfo(db, 'f'.repeat(32)), null); assert.equal(D.ticketInfo(db, '../x'), null);
  assert.match(T.cancelPage(T.cancelInfo(db, token)), new RegExp(`href="/t/${code}"`), 'cancel page links to the tickets');
});

test('Door: let in once; groups in parts; never more than bought; only the selling venue', async () => {
  const { db, a, code } = await booked(4);
  assert.equal(D.admit(db, { code, ticketId: a, qty: 4, venueId: 8 }).error, 'not_found', 'another venue’s door phone');
  assert.deepEqual(D.admit(db, { code, ticketId: a, qty: 3, venueId: 7 }), { ok: true, admitted: 3, left: 1 });
  assert.equal(D.admit(db, { code, ticketId: a, qty: 2, venueId: 7 }).error, 'too_many');
  assert.equal(D.admit(db, { code, ticketId: a, qty: 1, venueId: 7 }).left, 0);
  assert.equal(D.admit(db, { code, ticketId: a, qty: 1, venueId: 7 }).error, 'used', 'a second scan is refused');
  assert.equal(D.admit(db, { code, ticketId: a, qty: 0, venueId: 7 }).error, 'qty');
  const page = D.ticketPage(D.ticketInfo(db, code, EVENT_DAY), { doorVenue: 7, now: EVENT_DAY });
  assert.match(page, /Already used at .*: do not let in again/); assert.doesNotMatch(page, /Let them in|Let 1 in/);
  assert.doesNotMatch(page, /not today/);
  const guest = D.ticketPage(D.ticketInfo(db, code), { url: 'https://okanaganroam.com/t/' + code });
  assert.match(guest, /4 tickets · Used/); assert.doesNotMatch(guest, /Let them in|Let 1 in/, 'the guest never sees the button');
});

test('Door: two phones at once can’t both let the last seats in (one guarded update)', async () => {
  const { db, a, code } = await booked(2);
  const r = [D.admit(db, { code, ticketId: a, qty: 2, venueId: 7 }), D.admit(db, { code, ticketId: a, qty: 2, venueId: 7 })];
  assert.deepEqual(r.map((x) => x.ok), [true, false]);
  assert.equal(db.prepare('SELECT used FROM book_all_ticket_checkins').get().used, 2);
});

test('Door: a cancelled ticket says do not let in, and can’t be let in', async () => {
  const { db, a, token, code } = await booked(2);
  await T.cancelOrder(db, token, fake(), { now: NOW.getTime() });
  assert.equal(D.admit(db, { code, ticketId: a, qty: 1, venueId: 7 }).error, 'cancelled');
  assert.match(D.ticketPage(D.ticketInfo(db, code), { doorVenue: 7 }), /Cancelled: do not let in/);
  const guest = D.ticketPage(D.ticketInfo(db, code), { url: 'x' });
  assert.match(guest, /Cancelled and refunded/); assert.doesNotMatch(guest, /<svg/, 'no QR for a cancelled ticket');
  const rows = D.doorList(db, a); assert.equal(rows.length, 1); assert.equal(rows[0].cancelled, true);
});

test('Door page: list, find by code, wrong-day warning, French; door phone cookie only for /t', async () => {
  const { db, a, code } = await booked(3);
  const t = TK.createTickets(db).get(a); const rows = D.doorList(db, a);
  const html = D.doorPage({ ticket: t, rows, action: '/owner/x/bookings/door/1', back: '/owner/x/bookings', now: NOW.getTime() });
  assert.match(html, new RegExp(rows[0].code)); assert.match(html, /How many are here\?<select name="qty"><option value="3">All 3/); assert.match(html, /Let them in/); assert.match(html, /3 to come/); assert.match(html, /not today/);
  assert.doesNotMatch(D.doorPage({ ticket: t, rows, action: 'a', back: 'b', q: 'ZZZZ' }), /Let them in/, 'search filters');
  assert.match(D.doorPage({ ticket: t, rows, action: 'a', back: 'b', q: rows[0].code.slice(-4).toLowerCase(), now: EVENT_DAY }), /Let them in/);
  assert.match(D.doorPage({ ticket: t, rows, action: 'a', back: 'b', lang: 'fr' }), /Laisser entrer<\/button>/);
  const ph = D.rememberPhone(db, 7); assert.equal(D.phoneVenue(db, ph), 7);
  assert.equal(D.phoneVenue(db, D.rememberPhone(db, 8, ph)), 8, 'one phone, the latest venue'); assert.equal(D.phoneVenue(db, 'nope'), null);
  assert.match(D.cookieHeader(ph, true), /Path=\/t; HttpOnly; SameSite=Lax; .*Secure/);
  assert.match(TK.renderSection({ tickets: [{ ...t, sold: 3, left: 7 }], action: '/owner/x/bookings/tickets' }), /href="\/owner\/x\/bookings\/door\/\d+">Door check/);
});

test('Emails: the guest confirmation and the day-before reminder link the tickets; test records clear the check-ins', async () => {
  const g = T.guestEmail({ id: id(5), lang: 'en', code: 'ABC123', date: '2026-12-20', guests: 2, total: 7000, ticketUrl: 'https://okanaganroam.com/t/abc', stops: [{ name: 'Rotary Hall', item: 'Winter Concert', ticket: true, total: 7000, cancelHours: 48 }] });
  assert.match(g.text, /Your tickets \(show the QR code at the door\): https:\/\/okanaganroam\.com\/t\/abc/);
  assert.match(T.guestEmail({ id: id(5), lang: 'fr', code: 'A', date: '2026-12-20', guests: 2, total: 1, ticketUrl: 'u', stops: [] }).text, /Vos billets/);
  assert.doesNotMatch(T.guestEmail({ id: id(5), lang: 'en', code: 'A', date: '2026-12-20', guests: 2, total: 1, stops: [] }).text, /Your tickets/);
  const { db, a, code } = await booked(2);
  db.prepare('UPDATE book_all_orders SET email = ?').run('g@guest.example');
  const sent = [];
  await T.sendReminders(db, async (m) => sent.push(m), () => null, { now: Date.parse('2026-12-19T18:00:00Z'), cancelBase: 'https://okanaganroam.com' });
  assert.match(sent.find((m) => /Tomorrow: your/.test(m.subject)).text, new RegExp(`https://okanaganroam\\.com/t/${code}`));
  D.admit(db, { code, ticketId: a, qty: 1, venueId: 7 });
  T.clearTestRecords(db); assert.equal(db.prepare('SELECT COUNT(*) n FROM book_all_ticket_checkins').get().n, 0);
});
