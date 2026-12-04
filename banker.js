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
const STATUSES = ['confirmed', 'visited', 'refunded', 'chargeback', 'cancelled'];
const DISPUTE_FEE = 1500; // Stripe's chargeback fee, CAD cents (lost even if we win it back; refunded if we win)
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
  // 2026-12-04: when a business on its own booking system paid us our 10% for a line (null = still owed). Added in place.
  if (!db.prepare('PRAGMA table_info(banker_bookings)').all().some((c) => c.name === 'commission_paid_at')) db.exec('ALTER TABLE banker_bookings ADD COLUMN commission_paid_at TEXT');
}

// One booking's numbers, in CAD cents.
function split(b) {
  const commission = Math.round((b.guest_cents * b.rate_bp) / 10000);
  const weTakePayment = b.method !== 'reseller';
  const card = weTakePayment ? Math.round((b.guest_cents * CARD_PCT_BP) / 10000) + CARD_FIXED : 0;
  const live = !['refunded', 'chargeback', 'cancelled'].includes(b.status);
  const lostCard = weTakePayment && ['refunded', 'chargeback'].includes(b.status) ? card : 0; // a refund still cost us the card fee
  const dispute = weTakePayment && b.status === 'chargeback' ? DISPUTE_FEE : 0;
  return {
    commission: live ? commission : 0,
    card: weTakePayment && b.status !== 'cancelled' ? card : 0,
    dispute,
    keep: live ? commission - card : -(lostCard + dispute),
    business: weTakePayment && live ? b.guest_cents - commission : 0, // what we owe the business
    owedToUs: !weTakePayment && live && !b.commission_paid_at ? commission : 0, // what a reseller business still owes us
    receivedFromBusiness: !weTakePayment && live && b.commission_paid_at ? commission : 0, // a reseller's 10% that has arrived
    weTakePayment, live,
  };
}

const today = (now = new Date()) => now.toISOString().slice(0, 10);
const mondayOf = (day) => { const d = new Date(day + 'T12:00:00Z'); const w = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - w); return d.toISOString().slice(0, 10); };

// Ready to pay: we took the payment, the visit has happened, it wasn't refunded, and it isn't in a batch yet.
// Whistler Roam's lines (remote) are shown but paid out from their own site, so they never join this site's batches.
const readyToPay = (rows, now) => rows.filter((b) => !b.remote && split(b).weTakePayment && split(b).live && b.visit_date < today(now) && !b.payout_id);
const remoteReady = (rows, now) => rows.filter((b) => b.remote && split(b).weTakePayment && split(b).live && b.visit_date < today(now) && !b.payout_id);

function totals(rows, payouts, now = new Date()) {
  const month = today(now).slice(0, 7);
  const t = { held: 0, monthCommission: 0, monthKeep: 0, ready: 0, readyCount: 0, owedToUs: 0, receivedFromBusinesses: 0, sentOut: 0, approvedNotSent: 0, owedBack: 0, monthCancelled: 0, monthCancelledCents: 0 };
  const paidStatus = Object.fromEntries(payouts.map((p) => [p.id, p.status]));
  for (const b of rows) {
    const s = split(b);
    if (s.weTakePayment && s.live && paidStatus[b.payout_id] !== 'sent') t.held += b.guest_cents; // guest money still with us
    if (b.visit_date.slice(0, 7) === month) { t.monthCommission += s.commission; t.monthKeep += s.keep; }
    if (b.visit_date.slice(0, 7) === month && s.weTakePayment && ['refunded', 'cancelled'].includes(b.status)) { t.monthCancelled += 1; t.monthCancelledCents += b.guest_cents; } // cancelled or refunded: money went back to the guest
    t.owedToUs += s.owedToUs; t.receivedFromBusinesses += s.receivedFromBusiness;
    if (b.payout_id && paidStatus[b.payout_id] === 'sent') t.sentOut += s.business;
    if (b.payout_id && paidStatus[b.payout_id] === 'approved') t.approvedNotSent += s.business;
    if (!s.live && s.weTakePayment && b.payout_id && paidStatus[b.payout_id] === 'sent') t.owedBack += b.guest_cents - Math.round((b.guest_cents * b.rate_bp) / 10000); // we paid them, then refunded the guest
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


// One business's month: every visit that month, with the money for each line and the totals (for its statement email).
function statement(rows, payouts, site, business, month) {
  const sent = Object.fromEntries(payouts.map((p) => [p.id, p]));
  const lines = rows.filter((b) => b.site === site && b.business === business && b.visit_date.slice(0, 7) === month)
    .sort((a, b) => a.visit_date.localeCompare(b.visit_date))
    .map((b) => { const s = split(b); const p = b.payout_id && sent[b.payout_id]; return { ...b, ...s, paid: p ? (p.status === 'sent' ? `Sent ${String(p.sent_at || '').slice(0, 10)}` : 'In this week’s batch') : (s.weTakePayment && s.live ? 'Paid after the visit' : '') }; });
  const sum = (k) => lines.reduce((a, l) => a + (l[k] || 0), 0);
  return { site, business, month, lines, guest: lines.filter((l) => l.live).reduce((a, l) => a + l.guest_cents, 0), commission: sum('commission'), business_cents: sum('business'), owedToUs: sum('owedToUs') };
}

// A calendar year for the accountant: money in, money out, what we kept. Practice lines are left out unless asked.
function yearSummary(rows, payouts, year, { practice = false } = {}) {
  const sent = new Set(payouts.filter((p) => p.status === 'sent').map((p) => p.id));
  const t = { year, bookings: 0, guestPaid: 0, refunded: 0, commission: 0, cardFees: 0, disputeFees: 0, kept: 0, paidToBusinesses: 0, owedByResellers: 0, receivedFromResellers: 0 };
  for (const b of rows) {
    if (b.visit_date.slice(0, 4) !== String(year) || (!practice && b.practice)) continue;
    const s = split(b);
    t.bookings += 1;
    if (s.weTakePayment && b.status !== 'cancelled') t.guestPaid += b.guest_cents;
    if (['refunded', 'chargeback'].includes(b.status) && s.weTakePayment) t.refunded += b.guest_cents;
    t.commission += s.commission; t.cardFees += s.card; t.disputeFees += s.dispute; t.kept += s.keep;
    if (b.payout_id && sent.has(b.payout_id)) t.paidToBusinesses += s.business;
    t.owedByResellers += s.owedToUs; t.receivedFromResellers += s.receivedFromBusiness;
  }
  return t;
}
function yearCsv(t) {
  const d = (c) => (c / 100).toFixed(2);
  return ['What,Amount (CAD)', `Bookings,${t.bookings}`, `Guests paid us,${d(t.guestPaid)}`, `Refunded or charged back,${d(t.refunded)}`, `Our commission,${d(t.commission)}`,
    `Card fees,${d(t.cardFees)}`, `Chargeback fees,${d(t.disputeFees)}`, `We kept (commission minus fees),${d(t.kept)}`, `Paid out to businesses,${d(t.paidToBusinesses)}`,
    `Commission received from businesses on their own systems,${d(t.receivedFromResellers || 0)}`, `Commission still owed by businesses on their own systems,${d(t.owedByResellers)}`].join('\n') + '\n';
}

// Real (not practice) businesses in this week's batch that we have no payout email for. The Wise file's recipientEmail would be
// blank for them, so the Banker flags them and refuses to approve until each has one. Practice lines never block.
function missingPayoutEmails(readyRows, emailFor) {
  const names = new Set();
  for (const b of readyRows) if (!b.practice && !String(emailFor(b.business) || '').trim()) names.add(b.business);
  return [...names].sort((a, b) => a.localeCompare(b));
}

// Wise batch file for one approved batch: one row per business, in Wise's batch-payment column names.
// No bank numbers here: each business is matched to a recipient you already saved in Wise (by name, email if known).
function wiseBatchCsv(rows, payout, emails = {}) {
  const q = (v) => { const t = String(v == null ? '' : v).replace(/[\r\n]+/g, ' '); return /^[=+\-@]/.test(t) ? `"'${t.replace(/"/g, '""')}"` : (/[",]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t); };
  const lines = batchLines(rows.filter((r) => r.payout_id === payout.id)).filter((l) => l.pay > 0);
  const out = ['name,recipientEmail,paymentReference,receiverType,amountCurrency,amount,sourceCurrency,targetCurrency'];
  for (const l of lines) out.push([q(l.business), q(emails[l.business] || ''), q(`Book All week of ${payout.week_of}`.slice(0, 35)), 'BUSINESS', 'CAD', (l.pay / 100).toFixed(2), 'CAD', 'CAD'].join(','));
  return out.join('\n') + '\n';
}

// ---- Monthly statement emails (2026-12-01) ----
// One email per business per month, built from statement(). Sent only when you tap "Email statements" on the Banker.
// Until Book All is live (BOOK_ALL_LIVE=on) every one goes to the test inbox marked [TEST]. Logged once per business and
// month, so a second tap never sends twice. Businesses on their own booking system (reseller) pay us, so they get none.
const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const SITE_NAME = { okanagan: 'Okanagan Roam', whistler: 'Whistler Roam' };
const money = (c, fr = false) => { const n = (c / 100).toFixed(2); return fr ? `${n.replace('.', ',')} $` : '$' + n; };
const monthLabel = (m, fr = false) => `${(fr ? MONTHS_FR : MONTHS_EN)[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const dayLabel = (d, fr = false) => { const n = Number(d.slice(8, 10)); const m = (fr ? MONTHS_FR : MONTHS_EN)[Number(d.slice(5, 7)) - 1]; return fr ? `${n} ${m}` : `${m} ${n}`; };
const STATUS_TEXT = { confirmed: 'Booked', visited: 'Visited', refunded: 'Refunded', chargeback: 'Chargeback', cancelled: 'Cancelled' };
// The booking code a guest sees is a hash of the order id; the ledger's ref is "PAY-<order id>-<stop number>" (trip-book-all.js).
const codeFromRef = (ref) => { const m = /^(?:PAY|TRIP)-(.+)-(\d+)$/.exec(String(ref || '')); return m ? { orderId: m[1], i: Number(m[2]), code: require('node:crypto').createHash('sha256').update(m[1]).digest('hex').slice(0, 6).toUpperCase() } : null; };
// Adds what each line was (item, guests, booking code) from the saved order, so a business can match a line to its own books.
function describeLines(db, st) {
  let get = null;
  try { get = db.prepare('SELECT stops, guests FROM book_all_orders WHERE order_id = ?'); } catch (e) { get = null; }
  return { ...st, lines: st.lines.map((l) => {
    const r = codeFromRef(l.ref); if (!r) return l;
    let item = null; let guests = null;
    try { const o = get && get.get(r.orderId); if (o) { const stop = JSON.parse(o.stops)[r.i]; item = stop && stop.item; guests = o.guests; } } catch (e) { /* the line still prints, just without the item */ }
    return { ...l, code: r.code, item, guests };
  }) };
}
const STMT = {
  en: { hi: (n) => `Hi ${n} team,`, intro: (m) => `Here are your Book All bookings for ${m}:`, subject: (m) => `Your ${m} Book All statement`,
    booked: (g, c, y, pct) => `Booked. Guest paid ${g}, our ${pct}% ${c}, your share ${y}.`, refunded: 'Cancelled or refunded to the guest. Nothing owed either way.',
    chargeback: 'The guest’s bank took the payment back (a chargeback). Nothing is owed to you.',
    paid: { sent: (d) => `Sent to you ${d}.`, batch: 'In this week’s payout.', later: 'Paid after the visit.' },
    guests: (n) => `${n} ${n === 1 ? 'guest' : 'guests'}`,
    totals: (g, c, y) => [`Guests paid (refunds not counted): ${g}`, `Our commission: ${c}`, `Your share: ${y}`], sent: (v) => `Already sent to you: ${v}`, left: (v) => `Still to be paid: ${v}`,
    outro: 'Our commission covers the card fees and refunds, so you pay nothing else. Refunded or cancelled bookings are never paid out. Questions? Just reply to this email.', sign: 'Dayton' },
  fr: { hi: (n) => `Bonjour l’équipe de ${n},`, intro: (m) => `Voici vos réservations Book All pour ${m} :`, subject: (m) => `Votre relevé Book All de ${m}`,
    booked: (g, c, y, pct) => `Réservé. Le visiteur a payé ${g}, notre commission de ${pct} % : ${c}, votre part : ${y}.`, refunded: 'Annulé ou remboursé au visiteur. Rien n’est dû de part et d’autre.',
    chargeback: 'La banque du visiteur a repris le paiement (une contestation). Rien ne vous est dû.',
    paid: { sent: (d) => `Envoyé le ${d}.`, batch: 'Dans le paiement de cette semaine.', later: 'Payé après la visite.' },
    guests: (n) => `${n} ${n > 1 ? 'personnes' : 'personne'}`,
    totals: (g, c, y) => [`Payé par les visiteurs (remboursements exclus) : ${g}`, `Notre commission : ${c}`, `Votre part : ${y}`], sent: (v) => `Déjà envoyé : ${v}`, left: (v) => `Reste à payer : ${v}`,
    outro: 'Notre commission couvre les frais de carte et les remboursements, donc vous ne payez rien d’autre. Les réservations remboursées ou annulées ne sont jamais versées. Une question? Répondez simplement à ce courriel.', sign: 'Dayton' },
};
function statementEmail(st, lang = 'en') {
  const fr = lang === 'fr'; const T = STMT[fr ? 'fr' : 'en']; const m = (c) => money(c, fr);
  const site = SITE_NAME[st.site] || 'Okanagan Roam';
  const lines = st.lines.map((l) => {
    const what = [dayLabel(l.visit_date, fr), l.item, l.guests ? T.guests(l.guests) : null].filter(Boolean).join(', ') + (l.code ? ` (${l.code})` : '');
    let note;
    if (l.status === 'chargeback') note = T.chargeback;
    else if (!l.live) note = T.refunded;
    else {
      const p = String(l.paid || '');
      note = `${T.booked(m(l.guest_cents), m(l.commission), m(l.business), Math.round((l.rate_bp || 1500) / 100))} ${p.startsWith('Sent') ? T.paid.sent(p.slice(5)) : p.startsWith('In this') ? T.paid.batch : T.paid.later}`;
    }
    return `- ${what}: ${note}`;
  });
  const sentBack = st.lines.filter((l) => l.live && String(l.paid || '').startsWith('Sent')).reduce((a, l) => a + l.business, 0);
  return { subject: T.subject(monthLabel(st.month, fr)),
    text: [T.hi(st.business), ``, T.intro(monthLabel(st.month, fr)), ``, ...lines, ``,
      ...T.totals(m(st.guest), m(st.commission), m(st.business_cents)), T.sent(m(sentBack)), T.left(m(st.business_cents - sentBack)), ``,
      T.outro, ``, T.sign, site].join('\n') };
}
function ensureStatementLog(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS book_all_statement_emails (site TEXT NOT NULL, business TEXT NOT NULL, month TEXT NOT NULL, intended TEXT, sent_to TEXT, status TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (site, business, month));`);
}
// Which businesses get a statement for this month: ones with a visit that month, paid by us. Practice lines only count
// while Book All isn't live (so you can see how it works), never once it is.
function statementTargets(rows, month, { live = false } = {}) {
  const seen = new Map();
  for (const r of rows) {
    if (r.visit_date.slice(0, 7) !== month || r.method === 'reseller' || (live && r.practice)) continue;
    seen.set(`${r.site}|${r.business}`, { site: r.site, business: r.business });
  }
  return [...seen.values()];
}
async function sendStatements(db, rows, payouts, month, { send, addressFor = () => null, langFor = () => 'en', live = false, testTo = 'info@okanaganroam.com' } = {}) {
  ensureStatementLog(db);
  const out = { sent: 0, skipped: 0, noAddress: 0, failed: 0 };
  if (!send) return { ...out, error: 'no_email_service' };
  for (const t of statementTargets(rows, month, { live })) {
    if (db.prepare('SELECT 1 FROM book_all_statement_emails WHERE site = ? AND business = ? AND month = ?').get(t.site, t.business, month)) { out.skipped += 1; continue; }
    const st = statement(rows.filter((r) => !(live && r.practice)), payouts, t.site, t.business, month);
    const intended = addressFor(t) || null; const e = statementEmail(describeLines(db, st), langFor(t, intended) === 'fr' ? 'fr' : 'en'); const to = live ? intended : testTo;
    const log = (sentTo, status) => db.prepare('INSERT OR IGNORE INTO book_all_statement_emails (site, business, month, intended, sent_to, status) VALUES (?, ?, ?, ?, ?, ?)').run(t.site, t.business, month, intended, sentTo, status);
    if (!to || !/^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[a-z]{2,}$/i.test(to)) { log('', 'no_address'); out.noAddress += 1; continue; }
    try { await send({ to, subject: live ? e.subject : `[TEST] ${e.subject}`, text: live ? e.text : `TEST: this would have gone to ${intended || '(no address on file)'}.\n\n${e.text}`, replyTo: 'info@okanaganroam.com' }); log(to, 'sent'); out.sent += 1; }
    catch (err) { out.failed += 1; } // not logged, so the next tap tries it again
  }
  return out;
}

// Businesses on their own booking system (FareHarbor, Checkfront, Xola) and our 10%: one row per site, business and visit
// month, with what is still owed and what has arrived. Practice lines only when the page is in practice mode.
function resellerMonths(rows, { practice = false } = {}) {
  const by = new Map();
  for (const b of rows) {
    if (b.method !== 'reseller' || (!practice && b.practice)) continue;
    const s = split(b); if (!s.live) continue;
    const month = String(b.visit_date || '').slice(0, 7); const k = `${b.site}|${b.business}|${month}`;
    const x = by.get(k) || { site: b.site, business: b.business, month, remote: !!b.remote, count: 0, owed: 0, received: 0, paidAt: null };
    x.count += 1; x.owed += s.owedToUs; x.received += s.receivedFromBusiness;
    if (b.commission_paid_at && (!x.paidAt || b.commission_paid_at > x.paidAt)) x.paidAt = String(b.commission_paid_at);
    by.set(k, x);
  }
  return [...by.values()].sort((a, b) => (b.owed > 0) - (a.owed > 0) || b.month.localeCompare(a.month) || a.business.localeCompare(b.business));
}

function createBanker(db) {
  ensure(db);
  const list = () => db.prepare('SELECT * FROM banker_bookings ORDER BY visit_date DESC, id DESC').all();
  const payouts = () => db.prepare('SELECT * FROM banker_payouts ORDER BY id DESC').all();
  const hasReal = () => !!db.prepare('SELECT 1 FROM banker_bookings WHERE practice = 0 LIMIT 1').get();

  // Approve this week's batch: every ready line goes into one batch. Returns the batch id, or 0 if nothing was ready.
  // emailFor (optional): business name -> payout email. With it, a batch with a real business missing an email is refused (-1).
  function approveBatch(now = new Date(), emailFor = null) {
    const ready = readyToPay(list(), now);
    if (!ready.length) return 0;
    if (emailFor && missingPayoutEmails(ready, emailFor).length) return -1;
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
    // Skips any sample line already there, so it never doubles up and never touches practice trip bookings (TRIP-/PAY- lines).
    const has = db.prepare('SELECT 1 FROM banker_bookings WHERE ref = ?');
    let added = 0;
    rows.forEach((r, i) => { const ref = `PRACTICE-${i + 1}`; if (has.get(ref)) return; ins.run(r[0], r[1], r[2], r[3], r[4], RATES[r[2]], r[5], ref); added += 1; });
    return added;
  }
  // A refund or a chargeback on one booking (only a live one). If the business was already paid, it shows as owed back.
  function markRefund(id, kind) {
    const n = Number(id);
    if (!Number.isInteger(n) || n <= 0 || !['refunded', 'chargeback'].includes(kind)) return false;
    return db.prepare("UPDATE banker_bookings SET status = ? WHERE id = ? AND status IN ('confirmed', 'visited')").run(kind, n).changes > 0;
  }
  // A business on its own booking system paid us for a month (or undo that): every live line of that business, site and
  // visit month. Returns how many lines changed.
  function markCommissionPaid(site, business, month, paid = true, now = new Date()) {
    const name = String(business || '').trim();
    if (!SITES.includes(site) || !name || name.length > 200 || !/^20\d\d-(0[1-9]|1[0-2])$/.test(String(month || ''))) return 0;
    return db.prepare(`UPDATE banker_bookings SET commission_paid_at = ? WHERE site = ? AND business = ? AND substr(visit_date, 1, 7) = ? AND method = 'reseller'
      AND status IN ('confirmed', 'visited') AND (commission_paid_at IS ${paid ? 'NULL' : 'NOT NULL'})`).run(paid ? now.toISOString() : null, site, name, month).changes;
  }
  function clearPractice() {
    const n = db.prepare('DELETE FROM banker_bookings WHERE practice = 1').run().changes;
    db.prepare('DELETE FROM banker_payouts WHERE practice = 1').run();
    return n;
  }
  return { list, payouts, hasReal, approveBatch, markSent, markRefund, markCommissionPaid, addPractice, clearPractice, statement: (site, business, month) => statement(list(), payouts(), site, business, month), year: (y, o) => yearSummary(list(), payouts(), y, o), totals: (now) => totals(list(), payouts(), now), ready: (now) => batchLines(readyToPay(list(), now)) };
}

// Whistler Roam's lines from its /api/admin/book-all/lines feed, marked remote with ids that can't clash with ours.
function withRemote(local, remoteRows) {
  return local.concat((remoteRows || []).map((r) => ({ ...r, id: -Math.abs(Number(r.id) || 0), remote_id: Number(r.id), remote: true, site: 'whistler', payout_id: r.payout_id ? -Math.abs(r.payout_id) : null })));
}
// Whistler's payout batches, with the same negative ids its lines point to.
const remotePayouts = (list) => (list || []).map((p) => ({ ...p, id: -Math.abs(Number(p.id) || 0), remote_id: Number(p.id), remote: true }));
module.exports = { resellerMonths, missingPayoutEmails, statementEmail, statementTargets, sendStatements, ensureStatementLog, wiseBatchCsv, remotePayouts, withRemote, remoteReady, createBanker, ensure, split, totals, readyToPay, batchLines, mondayOf, statement, yearSummary, yearCsv, RATES, METHODS, STATUSES, SITES, DISPUTE_FEE };
