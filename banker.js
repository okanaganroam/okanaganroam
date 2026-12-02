'use strict';
// Banker (2026-12-01, Dayton): the money side of Book All, on the owner dashboard. One line per booking: what the guest
// paid, our commission, the card fee, and what the business is owed. Weekly payout batches you approve, then send in Wise
// yourself and mark as sent. This page NEVER moves money. Until real bookings exist it runs on practice lines only
// (practice = 1), added and cleared with one tap. Admin only; Okanagan Roam's database holds both sites' lines.
//
// Money rules (docs/book-all-plan.md, Dec 1 decision):
//   - We take the payment (direct, request): 15% commission; the card fee (about 2.9% + 30¢) comes out of our side.
//   - The business takes the payment in its own booking system (reseller: FareHarbor, Checkfront, Xola): 10%,
//     and the business pays us. Nothing of the guest's money is ours to hold or pay out.
//   - A business is paid after the visit, never before; refunded or cancelled bookings are never paid out.

const RATES = { direct: 1500, request: 1500, reseller: 1000 }; // basis points
const METHODS = Object.keys(RATES);
const STATUSES = ['confirmed', 'visited', 'refunded', 'cancelled'];
const SITES = ['okanagan', 'whistler'];
const CARD_PCT_BP = 290; const CARD_FIXED = 30; // Stripe estimate, CAD cents

function ensure(db) {
  db.exec(`
CREATE TABLE IF NOT EXISTS banker_bookings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  site TEXT NOT NULL,
  business TEXT NOT NULL,
  method TEXT NOT NULL,
  visit_date TEXT NOT NULL,
  guest_cents INTEGER NOT NULL,
  rate_bp INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed',
  payout_id INTEGER,
  practice INTEGER NOT NULL DEFAULT 1,
  ref TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS banker_payouts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  week_of TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'approved',
  practice INTEGER NOT NULL DEFAULT 1,
  approved_at TEXT DEFAULT CURRENT_TIMESTAMP,
  sent_at TEXT
);`);
}

// One booking's numbers, in CAD cents.
function split(b) {
  const commission = Math.round((b.guest_cents * b.rate_bp) / 10000);
  const weTakePayment = b.method !== 'reseller';
  const card = weTakePayment ? Math.round((b.guest_cents * CARD_PCT_BP) / 10000) + CARD_FIXED : 0;
  const live = !['refunded', 'cancelled'].includes(b.status);
  return {
    commission: live ? commission : 0,
    card: weTakePayment && b.status !== 'cancelled' ? card : 0, // a refund still cost us the card fee
    keep: live ? commission - card : -card * (b.status === 'refunded' ? 1 : 0),
    business: weTakePayment && live ? b.guest_cents - commission : 0, // what we owe the business
    owedToUs: !weTakePayment && live ? commission : 0, // what a reseller business owes us
    weTakePayment, live,
  };
}

const today = (now = new Date()) => now.toISOString().slice(0, 10);
const mondayOf = (day) => { const d = new Date(day + 'T12:00:00Z'); const w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return d.toISOString().slice(0, 10); };

// Ready to pay: we took the payment, the visit has happened, it wasn't refunded, and it isn't in a batch yet.
const readyToPay = (rows, now) => rows.filter((b) => split(b).weTakePayment && split(b).live && b.visit_date < today(now) && !b.payout_id);

function totals(rows, payouts, now = new Date()) {
  const month = today(now).slice(0, 7);
  const t = { held: 0, monthCommission: 0, monthKeep: 0, ready: 0, readyCount: 0, owedToUs: 0, sentOut: 0, approvedNotSent: 0 };
  const paidStatus = Object.fromEntries(payouts.map((p) => [p.id, p.status]));
  for (const b of rows) {
    const s = split(b);
    if (s.weTakePayment && s.live && paidStatus[b.payout_id] !== 'sent') t.held += b.guest_cents; // guest money still with us
    if (b.visit_date.slice(0, 7) === month) { t.monthCommission += s.commission; t.monthKeep += s.keep; }
    t.owedToUs += s.owedToUs;
    if (b.payout_id && paidStatus[b.payout_id] === 'sent') t.sentOut += s.business;
    if (b.payout_id && paidStatus[b.payout_id] === 'approved') t.approvedNotSent += s.business;
  }
  for (const b of readyToPay(rows, now)) { t.ready += split(b).business; t.readyCount += 1; }
  return t;
}

// Per business, what the ready lines add up to (one Wise transfer each).
function batchLines(rows) {
  const by = new Map();
  for (const b of rows) { const k = `${b.site}|${b.business}`; const x = by.get(k) || { site: b.site, business: b.business, count: 0, guest: 0, commission: 0, pay: 0 }; const s = split(b); x.count += 1; x.guest += b.guest_cents; x.commission += s.commission; x.pay += s.business; by.set(k, x); }
  return [...by.values()].sort((a, b) => b.pay - a.pay);
}

function createBanker(db) {
  ensure(db);
  const list = () => db.prepare('SELECT * FROM banker_bookings ORDER BY visit_date DESC, id DESC').all();
  const payouts = () => db.prepare('SELECT * FROM banker_payouts ORDER BY id DESC').all();
  const hasReal = () => !!db.prepare('SELECT 1 FROM banker_bookings WHERE practice = 0 LIMIT 1').get();

  // Approve this week's batch: every ready line goes into one batch. Returns the batch id, or 0 if nothing was ready.
  function approveBatch(now = new Date()) {
    const ready = readyToPay(list(), now);
    if (!ready.length) return 0;
    const practice = ready.every((b) => b.practice) ? 1 : 0;
    const id = Number(db.prepare('INSERT INTO banker_payouts (week_of, status, practice) VALUES (?, ?, ?)').run(mondayOf(today(now)), 'approved', practice).lastInsertRowid);
    const set = db.prepare('UPDATE banker_bookings SET payout_id = ? WHERE id = ? AND payout_id IS NULL');
    for (const b of ready) set.run(id, b.id);
    return id;
  }
  // You sent it in Wise: mark the batch as sent (only an approved batch).
  function markSent(id) {
    const n = Number(id);
    if (!Number.isInteger(n) || n <= 0) return false;
    return db.prepare("UPDATE banker_payouts SET status = 'sent', sent_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'approved'").run(n).changes > 0;
  }
  // Practice lines so the page can be learned before any real booking. Dates are around today.
  function addPractice(now = new Date()) {
    const day = (n) => { const d = new Date(now); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
    const rows = [
      ['okanagan', 'Practice: Lakeside Wine Tours', 'direct', day(-9), 18000, 'visited'],
      ['okanagan', 'Practice: Lakeside Wine Tours', 'direct', day(-3), 36000, 'visited'],
      ['okanagan', 'Practice: Valley Escape Rooms', 'direct', day(-5), 12000, 'visited'],
      ['okanagan', 'Practice: Orchard Golf Club', 'request', day(-2), 22000, 'visited'],
      ['okanagan', 'Practice: Orchard Golf Club', 'request', day(-4), 11000, 'refunded'],
      ['okanagan', 'Practice: Kelowna Kayak (Checkfront)', 'reseller', day(-6), 9000, 'visited'],
      ['whistler', 'Practice: Peak Zipline (Xola)', 'reseller', day(-1), 25000, 'visited'],
      ['whistler', 'Practice: Sea to Sky Snowshoe', 'direct', day(4), 16000, 'confirmed'],
    ];
    const ins = db.prepare('INSERT INTO banker_bookings (site, business, method, visit_date, guest_cents, rate_bp, status, practice, ref) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)');
    rows.forEach((r, i) => ins.run(r[0], r[1], r[2], r[3], r[4], RATES[r[2]], r[5], `PRACTICE-${i + 1}`));
    return rows.length;
  }
  function clearPractice() {
    const n = db.prepare('DELETE FROM banker_bookings WHERE practice = 1').run().changes;
    db.prepare('DELETE FROM banker_payouts WHERE practice = 1').run();
    return n;
  }
  return { list, payouts, hasReal, approveBatch, markSent, addPractice, clearPractice, totals: (now) => totals(list(), payouts(), now), ready: (now) => batchLines(readyToPay(list(), now)) };
}

module.exports = { createBanker, ensure, split, totals, readyToPay, batchLines, mondayOf, RATES, METHODS, STATUSES, SITES };
