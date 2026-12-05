'use strict';
const tripShare = require('./trip-share');
// Split with friends (2026-12-04, plan: drafts/book-all-one-button-2026-12-04/split-pay-plan.md). Dayton's choices:
// 24 hours to pay (or until 2 days before the trip if sooner), all or nothing, equal shares per person.
//
// 1. The organizer starts a group from the Book All card: the day's quote is frozen and a
//    share link (/trip/split/<share code>) is made. Event seats are set aside at the first card hold. The organizer also gets a private key (?o=) for "Pay the rest".
// 2. Each friend picks how many people they pay for and their card is HELD for that share (Stripe manual capture).
// 3. When every person is covered, every stop is confirmed and every hold is charged. One Book All order is saved, the
//    same as a single-payer one, with payment_id "group:<id>"; refunds are split back to each payer's own card.
// 4. If time runs out or anything fails, every hold is released: nobody is charged.
// We never hold money: Stripe holds each card until the booking. Test keys only until BOOK_ALL_LIVE=on (trip-book-all.js).

const crypto = require('node:crypto');
const ba = require('./trip-book-all');

const SHARE_RE = /^[a-f0-9]{32}$/;
const OWNER_RE = /^[a-f0-9]{48}$/;
const UUID_RE = /^[a-f0-9-]{36}$/i;
const PAY_HOURS = 24;          // Dayton, Dec 4
const BEFORE_TRIP_HOURS = 48;  // ...or until 2 days before the trip, if that's sooner
const MIN_HOURS = 2;           // a group needs at least this long to be worth starting
const PENDING_MINUTES = 30;    // a share that started paying but never finished stops counting after this

function ensure(db) {
  ba.ensureOrders(db);
  db.exec(`CREATE TABLE IF NOT EXISTS book_all_groups (group_id TEXT PRIMARY KEY, share TEXT NOT NULL UNIQUE, owner TEXT NOT NULL UNIQUE,
    quote TEXT NOT NULL, lang TEXT NOT NULL DEFAULT 'en', deadline TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', error TEXT,
    owner_email TEXT, created_at TEXT NOT NULL, done_at TEXT)`);
  db.exec(`CREATE TABLE IF NOT EXISTS book_all_shares (share_id TEXT PRIMARY KEY, group_id TEXT NOT NULL, people INTEGER NOT NULL, amount INTEGER NOT NULL,
    intent_id TEXT, status TEXT NOT NULL DEFAULT 'pending', email TEXT, lang TEXT NOT NULL DEFAULT 'en', created_at TEXT NOT NULL, slots TEXT NOT NULL DEFAULT '[]')`);
  // One row per refund made to one payer for one stop, so a retry days later never refunds the same part twice.
  db.exec('CREATE TABLE IF NOT EXISTS book_all_share_refunds (order_id TEXT NOT NULL, stop INTEGER NOT NULL, share_id TEXT NOT NULL, amount INTEGER NOT NULL, refund_id TEXT, PRIMARY KEY (order_id, stop, share_id))');
}

const dayStart = (date) => Date.parse(`${date}T08:00:00Z`); // midnight Pacific (standard time), as Book All uses
function deadlineFor(date, now = Date.now()) {
  return Math.min(now + PAY_HOURS * 3600e3, dayStart(date) - BEFORE_TRIP_HOURS * 3600e3);
}

// Shares are equal per person. The group has one "slot" per person; each share claims its slots the moment the payer asks
// to pay (before the card is even shown), so two friends paying at once can never both take the same person or be priced
// off the same count. Every slot is floor(total / guests); the last slot also carries the few leftover cents, so all the
// slots always add up to exactly the total.
const perPerson = (total, guests) => Math.floor(total / guests);
const slotCents = (total, guests, k) => perPerson(total, guests) + (k === guests - 1 ? total - perPerson(total, guests) * guests : 0);
const slotsOf = (s) => { try { return JSON.parse(s.slots || '[]'); } catch (e) { return []; } };
const amountFor = (g, n) => g.free.slice(0, n).reduce((a, k) => a + slotCents(g.q.total, g.q.guests, k), 0);
// (kept for the tests and the page: the price of covering n more people after heldPeople, with the leftover on the last)
function shareAmount(total, guests, heldPeople, heldCents, people) {
  return heldPeople + people >= guests ? total - heldCents : perPerson(total, guests) * people;
}

function groupBy(db, field, value, now = Date.now()) {
  ensure(db);
  const g = db.prepare(`SELECT * FROM book_all_groups WHERE ${field === 'owner' ? 'owner' : 'share'} = ?`).get(value);
  if (!g) return null;
  const q = JSON.parse(g.quote);
  const shares = db.prepare('SELECT * FROM book_all_shares WHERE group_id = ? ORDER BY created_at').all(g.group_id);
  const fresh = (s) => s.status === 'held' || s.status === 'charged' || (s.status === 'pending' && Date.parse(s.created_at) > now - PENDING_MINUTES * 60e3);
  const held = shares.filter((s) => s.status === 'held' || s.status === 'charged');
  const heldPeople = held.reduce((a, s) => a + s.people, 0), heldCents = held.reduce((a, s) => a + s.amount, 0);
  const taken = new Set(shares.filter(fresh).flatMap(slotsOf));
  const free = []; for (let k = 0; k < q.guests; k += 1) if (!taken.has(k)) free.push(k);
  return { ...g, q, shares, heldPeople, heldCents, free, left: Math.max(0, q.guests - heldPeople), open: free.length, expired: g.status === 'open' && Date.parse(g.deadline) <= now };
}
const byShare = (db, code, now) => (SHARE_RE.test(String(code || '')) ? groupBy(db, 'share', code, now) : null);
const byOwner = (db, key, now) => (OWNER_RE.test(String(key || '')) ? groupBy(db, 'owner', key, now) : null);

// 1. Start. `q` is the quote the server just made for the organizer's plan (the same one Book All would charge).
function start(db, q, { groupId, lang = 'en', email = null, now = Date.now() } = {}) {
  ensure(db);
  if (!UUID_RE.test(String(groupId || ''))) return { ok: false, error: 'invalid' };
  if (!q || !q.stops || !q.stops.length) return { ok: false, error: 'nothing' };
  if (!(q.guests >= 2)) return { ok: false, error: 'one_guest' };
  const prior = db.prepare('SELECT share, owner FROM book_all_groups WHERE group_id = ?').get(groupId);
  if (prior) return { ok: true, repeat: true, share: prior.share, owner: prior.owner };
  const deadline = deadlineFor(q.date, now);
  if (deadline - now < MIN_HOURS * 3600e3) return { ok: false, error: 'too_close' };
  if (!ba.validEmail(email)) return { ok: false, error: 'email' };
  const share = crypto.randomBytes(16).toString('hex'), owner = crypto.randomBytes(24).toString('hex');
  const keep = { guests: q.guests, date: q.date, total: q.total, demo: !!q.demo, stops: q.stops.map((s) => ({ id: s.id, name: s.name, site: s.site, item: s.item, each: s.each, total: s.total, cancelHours: s.cancelHours, policy: s.policy, policyFr: s.policyFr, ...(s.ticketId ? { ticket: true, ticketId: s.ticketId, qty: s.qty, time: s.time || '' } : {}) })) };
  db.prepare('INSERT INTO book_all_groups (group_id, share, owner, quote, lang, deadline, owner_email, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(groupId, share, owner, JSON.stringify(keep), lang === 'fr' ? 'fr' : 'en', new Date(deadline).toISOString(), ba.validEmail(email) ? String(email).trim() : null, new Date(now).toISOString());
  return { ok: true, share, owner, deadline: new Date(deadline).toISOString() };
}

// 2a. A payer asks to pay for `people` people: an empty manual-capture payment for exactly their share.
async function intent(db, code, { people, shareId, lang = 'en', now = Date.now() }, stripe) {
  const g = byShare(db, code, now);
  if (!g) return { ok: false, error: 'not_found' };
  if (g.status !== 'open' || g.expired) return { ok: false, error: g.status === 'booked' ? 'booked' : 'closed' };
  const n = Number(people);
  if (!Number.isInteger(n) || n < 1 || n > g.open) return { ok: false, error: 'too_many', open: g.open };
  if (!UUID_RE.test(String(shareId || ''))) return { ok: false, error: 'invalid' };
  if (db.prepare('SELECT 1 FROM book_all_shares WHERE share_id = ?').get(shareId)) return { ok: false, error: 'invalid' };
  // Claimed now, in the same step as the count above (nothing waits in between), so nobody else can take these people.
  const slots = g.free.slice(0, n); const amount = amountFor(g, n);
  db.prepare('INSERT INTO book_all_shares (share_id, group_id, people, amount, slots, lang, created_at) VALUES (?,?,?,?,?,?,?)').run(shareId, g.group_id, n, amount, JSON.stringify(slots), lang === 'fr' ? 'fr' : 'en', new Date(now).toISOString());
  let pi;
  try {
    pi = await stripe('POST', 'payment_intents', { amount: String(amount), currency: 'cad', capture_method: 'manual', 'automatic_payment_methods[enabled]': 'true', 'automatic_payment_methods[allow_redirects]': 'never',
      'metadata[book_all_group]': g.group_id, 'metadata[book_all_share]': shareId, description: `Book All group ${ba.codeFor(g.group_id)} (share)` }, `${shareId}-intent`);
  } catch (e) { db.prepare("UPDATE book_all_shares SET status = 'released' WHERE share_id = ?").run(shareId); return { ok: false, error: 'payment_setup' }; }
  db.prepare('UPDATE book_all_shares SET intent_id = ? WHERE share_id = ?').run(pi.id, shareId);
  return { ok: true, clientSecret: pi.client_secret, intentId: pi.id, amount, people: n };
}

const release = (stripe, s) => (s.intent_id ? stripe('POST', `payment_intents/${s.intent_id}/cancel`, null, `${s.share_id}-cancel`).catch(() => {}) : Promise.resolve());

// 2b. The payer's card is on hold. Check it's our payment for this share, mark it held, and book the day if everyone's in.
async function complete(db, code, { shareId, email, now = Date.now(), failStop = -1 }, stripe) {
  const g = byShare(db, code, now);
  if (!g) return { ok: false, error: 'not_found' };
  const s = g.shares.find((x) => x.share_id === shareId);
  if (!s) return { ok: false, error: 'invalid' };
  if (s.status === 'held' || s.status === 'charged') return { ok: true, repeat: true, status: g.status, left: g.left };
  if (!s.intent_id || s.status === 'released') return { ok: false, error: 'closed' };
  if (g.status !== 'open' || g.expired) {
    await release(stripe, s);
    db.prepare("UPDATE book_all_shares SET status = 'released' WHERE share_id = ?").run(shareId);
    return { ok: false, error: g.status === 'booked' ? 'covered' : 'closed' };
  }
  let pi;
  try { pi = await stripe('GET', `payment_intents/${s.intent_id}`); } catch (e) { return { ok: false, error: 'payment_setup' }; }
  const wrong = !pi.metadata || pi.metadata.book_all_share !== shareId || pi.metadata.book_all_group !== g.group_id || pi.amount !== s.amount || pi.currency !== 'cad' || pi.livemode !== ba.liveMode();
  if (wrong || pi.status !== 'requires_capture') {
    if (pi.status !== 'canceled') await release(stripe, s);
    db.prepare("UPDATE book_all_shares SET status = 'released' WHERE share_id = ?").run(shareId);
    return { ok: false, error: wrong ? 'mismatch' : 'card_declined' };
  }
  // Someone else covered these people while this card was being held (a payer who took longer than PENDING_MINUTES can
  // find their spots given away): let this hold go.
  const now2 = byShare(db, code, now);
  const heldSlots = new Set(now2.shares.filter((x) => x.share_id !== shareId && (x.status === 'held' || x.status === 'charged')).flatMap(slotsOf));
  if (now2.status !== 'open' || now2.heldPeople + s.people > now2.q.guests || slotsOf(s).some((k) => heldSlots.has(k))) {
    await release(stripe, s);
    db.prepare("UPDATE book_all_shares SET status = 'released' WHERE share_id = ?").run(shareId);
    return { ok: false, error: 'covered' };
  }
  // Event seats are set aside under the group's id at each hold (the same seats again after the first), so the last friend
  // doesn't find them gone. If they've sold out, nobody is charged.
  if (!ba.reserveSeats(db, g.group_id, g.q.stops)) {
    for (const x of [...g.shares.filter((y) => y.status === 'held'), s]) { await release(stripe, x); db.prepare("UPDATE book_all_shares SET status = 'released' WHERE share_id = ?").run(x.share_id); }
    db.prepare("UPDATE book_all_groups SET status = 'failed', error = 'sold_out', done_at = ? WHERE group_id = ? AND status = 'open'").run(new Date(now).toISOString(), g.group_id);
    return { ok: false, error: 'sold_out' };
  }
  db.prepare("UPDATE book_all_shares SET status = 'held', email = ? WHERE share_id = ?").run(ba.validEmail(email) ? String(email).trim() : null, shareId);
  const after = byShare(db, code, now);
  if (after.heldPeople < after.q.guests) return { ok: true, status: 'open', left: after.left, groupId: g.group_id };
  return finish(db, after, stripe, { now, failStop });
}

// 3. Everyone's held: confirm each stop, then charge every hold. If a charge fails, the ones already charged are refunded
// and the rest released, so the group still ends all or nothing.
async function finish(db, g, stripe, { now = Date.now(), failStop = -1 } = {}) {
  // Claimed in one step, so the timer or a second payer can never book (or expire) the same group at the same time.
  if (db.prepare("UPDATE book_all_groups SET status = 'booking' WHERE group_id = ? AND status = 'open'").run(g.group_id).changes !== 1) return { ok: false, error: 'busy' };
  const held = g.shares.filter((s) => s.status === 'held');
  const fail = async (error) => {
    for (const s of held) {
      const st = db.prepare('SELECT status FROM book_all_shares WHERE share_id = ?').get(s.share_id).status;
      if (st === 'charged') await stripe('POST', 'refunds', { payment_intent: s.intent_id, 'metadata[book_all_group]': g.group_id }, `${s.share_id}-undo`).catch(() => {});
      else await release(stripe, s);
      db.prepare("UPDATE book_all_shares SET status = 'released' WHERE share_id = ?").run(s.share_id);
    }
    ba.releaseSeats(db, g.group_id);
    db.prepare("UPDATE book_all_groups SET status = 'failed', error = ?, done_at = ? WHERE group_id = ?").run(error, new Date(now).toISOString(), g.group_id);
    return { ok: false, error, charged: 0 };
  };
  if (held.reduce((a, s) => a + s.amount, 0) !== g.q.total) return fail('mismatch'); // never charge a group that doesn't add up
  for (const [i, s] of g.q.stops.entries()) if (i === failStop) return fail('stop_failed'); // the real business confirmation plugs in here, as in Book All
  for (const s of held) {
    let cap;
    try { cap = await stripe('POST', `payment_intents/${s.intent_id}/capture`, null, `${s.share_id}-capture`); } catch (e) { return fail('capture_failed'); }
    if (cap.status !== 'succeeded' || cap.amount_received !== s.amount) return fail('capture_failed');
    db.prepare("UPDATE book_all_shares SET status = 'charged' WHERE share_id = ?").run(s.share_id);
  }
  const real = ba.liveMode() && !g.q.demo;
  const ins = db.prepare("INSERT OR IGNORE INTO banker_bookings (site, business, method, visit_date, guest_cents, rate_bp, status, practice, ref) VALUES (?, ?, 'direct', ?, ?, 1500, 'confirmed', ?, ?)");
  g.q.stops.forEach((s, i) => ins.run(s.site, real ? s.name : `Test: ${s.name}`, g.q.date, s.total, real ? 0 : 1, `PAY-${g.group_id}-${i}`));
  const token = ba.saveOrder(db, { orderId: g.group_id, payment: `group:${g.group_id}`, date: g.q.date, guests: g.q.guests, stops: g.q.stops, lang: g.lang });
  if (g.owner_email) db.prepare('UPDATE book_all_orders SET email = ? WHERE order_id = ?').run(g.owner_email, g.group_id);
  db.prepare("UPDATE book_all_groups SET status = 'booked', done_at = ? WHERE group_id = ?").run(new Date(now).toISOString(), g.group_id);
  return { ok: true, status: 'booked', code: ba.codeFor(g.group_id), charged: held.reduce((a, s) => a + s.amount, 0), cancelToken: token, groupId: g.group_id };
}

// 4. Time's up: release every hold and give the seats back. Run from the 15-minute timer (and on any visit to the page).
async function expire(db, stripe, { now = Date.now() } = {}) {
  ensure(db);
  const out = [];
  for (const g of db.prepare("SELECT group_id, share FROM book_all_groups WHERE status = 'open' AND deadline <= ?").all(new Date(now).toISOString())) {
    for (const s of db.prepare("SELECT * FROM book_all_shares WHERE group_id = ? AND status IN ('pending', 'held')").all(g.group_id)) {
      await release(stripe, s);
      db.prepare("UPDATE book_all_shares SET status = 'released' WHERE share_id = ?").run(s.share_id);
    }
    ba.releaseSeats(db, g.group_id);
    db.prepare("UPDATE book_all_groups SET status = 'expired', done_at = ? WHERE group_id = ?").run(new Date(now).toISOString(), g.group_id);
    out.push(g.group_id);
  }
  return out;
}

// Refunds for a group order: each payer gets back their own part of each stop, in proportion to what they paid, to the
// cent: parts are rounded down, the leftover cents go one each to the biggest payers, and no payer is ever refunded more
// than they paid in all. Each part is logged, so a retry (days later) only sends the parts still missing and never sends
// one twice. Returns true when the whole stop is refunded.
function splitParts(shares, stopTotal, done) {
  const total = shares.reduce((a, x) => a + x.amount, 0);
  const left = stopTotal - shares.reduce((a, x) => a + (done.get(x.share_id) || 0), 0);
  const todo = shares.filter((x) => !done.has(x.share_id) && x.room > 0);
  const weight = todo.reduce((a, x) => a + x.amount, 0) || total;
  const parts = new Map(todo.map((x) => [x.share_id, Math.min(x.room, Math.floor(left * x.amount / weight))]));
  let rest = left - [...parts.values()].reduce((a, n) => a + n, 0);
  for (const x of [...todo].sort((p, q) => q.amount - p.amount)) { if (rest <= 0) break; const add = Math.min(rest, x.room - parts.get(x.share_id)); if (add > 0) { parts.set(x.share_id, parts.get(x.share_id) + add); rest -= add; } }
  return { parts, short: rest };
}
async function refundStop(db, order, stopIndex, stopTotal, stripe) {
  ensure(db);
  const shares = db.prepare("SELECT * FROM book_all_shares WHERE group_id = ? AND status = 'charged' ORDER BY created_at").all(order.orderId)
    .map((x) => ({ ...x, room: x.amount - db.prepare('SELECT COALESCE(SUM(amount), 0) n FROM book_all_share_refunds WHERE order_id = ? AND share_id = ?').get(order.orderId, x.share_id).n }));
  if (!shares.length) return false;
  const done = new Map(db.prepare('SELECT share_id, amount FROM book_all_share_refunds WHERE order_id = ? AND stop = ?').all(order.orderId, stopIndex).map((r) => [r.share_id, r.amount]));
  const { parts, short } = splitParts(shares, stopTotal, done);
  let ok = short <= 0;
  for (const x of shares) {
    const part = parts.get(x.share_id) || 0;
    if (part <= 0) continue;
    try {
      const r = await stripe('POST', 'refunds', { payment_intent: x.intent_id, amount: String(part), 'metadata[book_all_order]': order.orderId, 'metadata[stop]': String(stopIndex), 'metadata[book_all_share]': x.share_id }, `${order.orderId}-refund-${stopIndex}-${x.share_id}`);
      if (r.object !== 'refund' || !/^re_/.test(String(r.id)) || !['succeeded', 'pending'].includes(r.status)) { ok = false; continue; }
      db.prepare('INSERT OR IGNORE INTO book_all_share_refunds (order_id, stop, share_id, amount, refund_id) VALUES (?,?,?,?,?)').run(order.orderId, stopIndex, x.share_id, part, r.id);
    } catch (e) { ok = false; }
  }
  return ok;
}

// The payers' emails for a booked group (not the organizer's own, which the order carries), with each payer's language.
function payers(db, groupId) {
  ensure(db);
  const g = db.prepare('SELECT owner_email FROM book_all_groups WHERE group_id = ?').get(groupId);
  const own = g && g.owner_email ? g.owner_email.toLowerCase() : '';
  const seen = new Set([own]);
  return db.prepare("SELECT share_id, email, lang, people, amount FROM book_all_shares WHERE group_id = ? AND status = 'charged' AND email IS NOT NULL ORDER BY created_at").all(groupId)
    .filter((s) => { const k = s.email.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
}

// ---- Emails to the friends who paid (the organizer gets the normal Book All emails, with the cancel link) ----
// Each payer gets the confirmation, the day-before reminder, the morning-of list and the "How was it?" note, in their own
// language. None has the cancel link: their "everything in one place" link is the group page. Test inbox until BOOK_ALL_LIVE.
const groupUrl = (base, share, fr) => `${base}${fr ? '/fr' : ''}/trip/split/${share}`;
async function sendFriendEmails(db, send, { now = Date.now(), base = '', siteName = 'Okanagan Roam', contact = 'info@okanaganroam.com', place = () => null, town = () => '', venueLink = () => null, only = null } = {}) {
  ensure(db); ba.ensureEmailLog(db);
  if (!send || !base) return 0;
  const today = ba.todayPacific(now), tomorrow = ba.tomorrowPacific(now), yesterday = ba.yesterdayPacific(now);
  const groups = only ? db.prepare("SELECT g.group_id, g.share, o.token, o.visit_date FROM book_all_groups g JOIN book_all_orders o ON o.order_id = g.group_id WHERE g.group_id = ? AND g.status = 'booked'").all(only)
    : db.prepare("SELECT g.group_id, g.share, o.token, o.visit_date FROM book_all_groups g JOIN book_all_orders o ON o.order_id = g.group_id WHERE g.status = 'booked' AND o.visit_date >= ?").all(yesterday);
  let sent = 0;
  for (const g of groups) {
    const info0 = ba.cancelInfo(db, g.token, now);
    if (!info0 || !info0.stops.some((x) => !x.cancelled)) continue;
    for (const p of payers(db, g.group_id)) {
      const fr = p.lang === 'fr'; const info = { ...info0, lang: p.lang, siteName };
      const page = groupUrl(base, g.share, fr), tickets = info.stops.some((x) => x.ticketId && !x.cancelled) ? `${base}/t/${info.door}` : '';
      const jobs = [{ role: 'confirm', e: ba.guestEmail({ ...info, lang: p.lang, total: info.stops.reduce((a, x) => a + x.total, 0), bookingsUrl: page, ticketUrl: tickets, calendarUrl: `${base}/t/${info.door}/calendar.ics`, cancelUrl: null }) }];
      if (g.visit_date === tomorrow) jobs.push({ role: 'remind', e: ba.guestReminderEmail(info, '', siteName, contact, tickets, page) });
      if (g.visit_date === today && Date.parse(`${today}T15:00:00Z`) <= now) jobs.push({ role: 'today', e: ba.todayEmail(info, { siteName, contact, place, ticketUrl: tickets, bookingsUrl: page }) });
      if (g.visit_date === yesterday) {
        const links = {}; info.stops.forEach((x) => { links[x.i] = venueLink(x, p.lang) || ''; });
        jobs.push({ role: 'thanks', e: ba.thanksEmail(info, links, siteName, contact, { next: require('./trip-feedback').nextTrip(base, info.date, town(info), fr), share: base ? tripShare.dayShareUrl(base, info, fr) : '' }) });
      }
      for (const j of jobs) {
        const role = `split-${j.role}-${p.share_id}`;
        if (db.prepare('SELECT 1 FROM book_all_emails WHERE order_id = ? AND role = ?').get(g.group_id, role)) continue;
        const live = ba.emailLive(); const to = live ? p.email : String(process.env.BOOK_ALL_EMAIL_TEST_TO || 'info@okanaganroam.com').trim();
        const subject = live ? j.e.subject : `[TEST] ${j.e.subject}`; const text = live ? j.e.text : `TEST: this would have gone to ${p.email}.\n\n${j.e.text}`;
        try { await send({ to, subject, text, replyTo: contact }); } catch (e) { continue; } // retried next check
        db.prepare('INSERT OR IGNORE INTO book_all_emails (order_id, role, intended, sent_to, subject, status) VALUES (?, ?, ?, ?, ?, ?)').run(g.group_id, role, p.email, to, subject, 'sent');
        sent += 1;
      }
    }
  }
  // Payers' addresses are wiped once the thank-you day has come, like the organizer's.
  db.prepare("UPDATE book_all_shares SET email = NULL WHERE email IS NOT NULL AND group_id IN (SELECT order_id FROM book_all_orders WHERE visit_date < ?)").run(today);
  return sent;
}
// The organizer's "nobody was charged" note when time runs out (or a stop couldn't be booked). Once per group.
function closedEmail(g, fr, siteName = 'Okanagan Roam') {
  const day = new Date(g.q.date + 'T12:00:00Z').toLocaleDateString(fr ? 'fr-CA' : 'en-CA', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
  if (fr) return { subject: `Pas réservé : votre sortie du ${day}`, text: ['Bonjour,', '', g.status === 'expired' ? `Le temps est écoulé avant que tout le monde ait payé sa part pour le ${day}.` : `Nous n’avons pas pu réserver la sortie du ${day}.`, 'Rien n’a été réservé et personne n’a été facturé : chaque montant retenu a été libéré.', '', 'Vous pouvez recommencer depuis Planifier mon voyage.', '', 'Merci,', siteName].join('\n') };
  return { subject: `Not booked: your ${day} trip`, text: ['Hi,', '', g.status === 'expired' ? `Time ran out before everyone paid their share for ${day}.` : `We couldn’t book your ${day} trip.`, 'Nothing was booked and nobody was charged: every card hold has been released.', '', 'You can start again from Build My Trip any time.', '', 'Thanks,', siteName].join('\n') };
}
async function sendClosedEmails(db, send, { siteName = 'Okanagan Roam', contact = 'info@okanaganroam.com' } = {}) {
  ensure(db); ba.ensureEmailLog(db);
  if (!send) return 0;
  let sent = 0;
  for (const r of db.prepare("SELECT share FROM book_all_groups WHERE status IN ('expired', 'failed') AND owner_email IS NOT NULL").all()) {
    const g = byShare(db, r.share);
    if (db.prepare("SELECT 1 FROM book_all_emails WHERE order_id = ? AND role = 'split-closed'").get(g.group_id)) continue;
    const e = closedEmail(g, g.lang === 'fr', siteName); const live = ba.emailLive(); const to = live ? g.owner_email : String(process.env.BOOK_ALL_EMAIL_TEST_TO || 'info@okanaganroam.com').trim();
    const subject = live ? e.subject : `[TEST] ${e.subject}`; const text = live ? e.text : `TEST: this would have gone to ${g.owner_email}.\n\n${e.text}`;
    try { await send({ to, subject, text, replyTo: contact }); } catch (e2) { continue; }
    db.prepare('INSERT OR IGNORE INTO book_all_emails (order_id, role, intended, sent_to, subject, status) VALUES (?, ?, ?, ?, ?, ?)').run(g.group_id, 'split-closed', g.owner_email, to, subject, 'sent');
    sent += 1;
  }
  return sent;
}

// ---- The group page: /trip/split/<share code> (anyone in the group), ?o=<owner key> for the organizer ----
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (c, fr) => { const n = (c / 100).toFixed(c % 100 ? 2 : 0); return fr ? n.replace('.', ',') + ' $' : '$' + n; };
const T = {
  en: { title: 'Split the day', paidOf: '{p} of {n} paid', toGo: '{m} to go', by: 'Everyone pays by {t}', each: '{m} per person', for: 'I’m paying for', ppl: (n) => (n === 1 ? '1 person' : n + ' people'),
    email: 'Email', hold: 'Hold my share', note: 'Your card is held, not charged. Everyone is charged only once the whole group has paid. If not, every hold is released and nobody pays.',
    share: 'Send this link to your group', copy: 'Copy link', copied: 'Copied', rest: 'Pay the rest', restNote: 'Cover everyone who hasn’t paid yet.', or: 'or pay with a card',
    held: 'Your share is held.', waiting: 'Waiting for {n} more.', booked: 'You’re booked!', code: 'Booking code', tickets: 'Tickets', cal: 'Add to calendar', manage: 'See or cancel', mine: 'All my bookings',
    expired: 'Time ran out. Nothing was booked and nobody was charged.', failed: 'We couldn’t book this day. Nothing was booked and nobody was charged.', plan: 'Plan a trip', none: 'This link has expired.',
    wait: 'Holding your card…', wrong: 'Something went wrong. Nothing was charged.', declined: 'That card was declined. Nothing was charged.', covered: 'Everyone’s already covered. Your hold was released.',
    full: 'Everyone’s spots are taken or being paid right now.', soldOut: 'Tickets sold out. Nothing was charged.', needEmail: 'Add your email so we can send your booking.', noCard: 'Card payments aren’t open here yet.' },
  fr: { title: 'Partager la journée', paidOf: '{p} sur {n} ont payé', toGo: 'Il reste {m}', by: 'Tout le monde paie d’ici {t}', each: '{m} par personne', for: 'Je paie pour', ppl: (n) => (n === 1 ? '1 personne' : n + ' personnes'),
    email: 'Courriel', hold: 'Retenir ma part', note: 'Votre carte est retenue, pas facturée. Tout le monde n’est facturé qu’une fois que tout le groupe a payé. Sinon, chaque montant retenu est libéré et personne ne paie.',
    share: 'Envoyez ce lien à votre groupe', copy: 'Copier le lien', copied: 'Copié', rest: 'Payer le reste', restNote: 'Payez pour tous ceux qui n’ont pas encore payé.', or: 'ou payez par carte',
    held: 'Votre part est retenue.', waiting: 'Encore {n} à payer.', booked: 'C’est réservé!', code: 'Code de réservation', tickets: 'Billets', cal: 'Ajouter au calendrier', manage: 'Voir ou annuler', mine: 'Toutes mes réservations',
    expired: 'Le temps est écoulé. Rien n’a été réservé et personne n’a été facturé.', failed: 'Nous n’avons pas pu réserver cette journée. Rien n’a été réservé et personne n’a été facturé.', plan: 'Planifier un voyage', none: 'Ce lien a expiré.',
    wait: 'Retenue de votre carte…', wrong: 'Un problème est survenu. Rien n’a été facturé.', declined: 'Cette carte a été refusée. Rien n’a été facturé.', covered: 'Tout le monde est déjà couvert. Votre retenue a été libérée.',
    full: 'Toutes les places sont payées ou en cours de paiement.', soldOut: 'Billets épuisés. Rien n’a été facturé.', needEmail: 'Ajoutez votre courriel pour recevoir votre réservation.', noCard: 'Le paiement par carte n’est pas encore ouvert ici.' },
};
const when = (iso, fr) => new Date(iso).toLocaleString(fr ? 'fr-CA' : 'en-CA', { timeZone: 'America/Vancouver', weekday: 'long', hour: 'numeric', minute: '2-digit' });
const dayName = (d, fr) => new Date(d + 'T12:00:00Z').toLocaleDateString(fr ? 'fr-CA' : 'en-CA', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

// opts: { fr, brand, owner (the organizer's key, when it matched), pk (Stripe publishable key or ''), order: { door, token } once booked }
function page(g, { fr = false, brand = 'Okanagan Roam', owner = '', pk = '', order = null } = {}) {
  const L = fr ? T.fr : T.en; const P = fr ? '/fr' : '';
  const head = '<!doctype html><html lang="' + (fr ? 'fr' : 'en') + '"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>' + esc(L.title) + ' · ' + esc(brand) + '</title><style>'
    + 'body{margin:0;font:16px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;color:#1b303c;background:#f7f4ec}main{max-width:560px;margin:0 auto;padding:22px 16px 40px}h1{font-size:1.5rem;margin:0 0 4px}.sub{color:#5b6b73;margin:0 0 14px}'
    + '.box{background:#fff;border:2px solid #1b303c;border-radius:16px;padding:14px 16px;margin:0 0 14px}.box ul{list-style:none;margin:0;padding:0}.box li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 10px;padding:8px 0;border-bottom:1px solid #e4dfd2}.box li:last-child{border-bottom:0}.box li span{color:#5d6b70;font-size:.9rem}.box li em{grid-row:1/3;grid-column:2;font-style:normal;font-weight:800;align-self:center}'
    + '.bar{height:10px;background:#e4dfd2;border-radius:6px;overflow:hidden;margin:8px 0}.bar i{display:block;height:100%;background:#2f6b4f}.big{font-weight:800;font-size:1.1rem;margin:0}.small{font-size:.85rem;color:#5b6b73;margin:6px 0 0}'
    + 'label{display:flex;align-items:center;gap:8px;font-weight:700;margin:0 0 10px}select,input[type=email]{font:inherit;min-height:44px;padding:6px 10px;border-radius:9px;border:1px solid #9aa5aa;background:#fff;color:#1b303c;flex:1;min-width:0;box-sizing:border-box}'
    + '.b{display:block;width:100%;box-sizing:border-box;text-align:center;min-height:52px;padding:12px;border:2px solid #1b303c;border-radius:12px;background:#1b303c;color:#fff;font:800 1.05rem system-ui,sans-serif;text-decoration:none;cursor:pointer;margin:10px 0 0}.b:disabled{opacity:.6}.b.g{background:#fff;color:#1b303c;min-height:44px;font-size:.95rem}'
    + '.row{display:flex;gap:8px;flex-wrap:wrap}.row .b{flex:1;min-width:130px}.ok{background:#e1f3e8;color:#1a7a4c;border-radius:10px;padding:10px 12px;margin:10px 0 0}.bad{background:#fbeadd;color:#a8460f;border-radius:10px;padding:10px 12px;margin:10px 0 0}.pay{margin:8px 0}.or{text-align:center;color:#5b6b73;font-size:.85rem;margin:6px 0}a{color:#1b303c}'
    + '</style></head><body><main>';
  const tail = '<a class="b g" href="' + P + '/trip/bookings">' + esc(L.mine) + '</a></main>';
  if (!g) return head + '<h1>' + esc(L.title) + '</h1><p>' + esc(L.none) + '</p><a class="b" href="' + P + '/trip">' + esc(L.plan) + '</a>' + tail + '</body></html>';
  const q = g.q;
  const list = '<div class="box"><p class="big">' + esc(dayName(q.date, fr)) + ' · ' + esc(L.ppl(q.guests)) + '</p><ul>' + q.stops.map((x) => '<li><b>' + esc(x.name) + '</b><em>' + money(x.total, fr) + '</em><span>' + esc(x.item) + (x.ticket && x.time ? ' · ' + esc(x.time) : '') + '</span></li>').join('') + '</ul></div>';
  if (g.status === 'booked' && order) {
    const links = (q.stops.some((x) => x.ticket) ? '<a class="b g" href="/t/' + esc(order.door) + '">' + esc(L.tickets) + '</a>' : '') + '<a class="b g" href="/t/' + esc(order.door) + '/calendar.ics">' + esc(L.cal) + '</a>'
      + (owner && order.token ? '<a class="b g" href="/book-all/cancel/' + esc(order.token) + '">' + esc(L.manage) + '</a>' : '')
      + tripShare.shareButton(tripShare.dayShareUrl('', { stops: order.stops || q.stops }, fr), { fr, cls: 'b g' });
    // The organizer's own key goes into their phone's My bookings; friends keep this page.
    const keep = owner && order.token ? '<script>try{var k=JSON.parse(localStorage.getItem("roam:bookings")||"{}");k.b=(k.b||[]).filter(function(x){return x!=="' + order.token + '"}).concat(["' + order.token + '"]).slice(-12);localStorage.setItem("roam:bookings",JSON.stringify(k))}catch(e){}</script>' : '';
    return head + '<h1>' + esc(L.booked) + '</h1><p class="sub">' + esc(L.code) + ': <b>' + esc(codeOf(g.group_id)) + '</b></p>' + list + '<div class="row">' + links + '</div>' + tail + keep + tripShare.shareScript(fr) + '</body></html>';
  }
  if (g.status !== 'open' || g.expired) return head + '<h1>' + esc(L.title) + '</h1>' + list + '<p class="bad">' + esc(g.status === 'failed' ? L.failed : L.expired) + '</p><a class="b" href="' + P + '/trip">' + esc(L.plan) + '</a>' + tail + '</body></html>';
  const leftCents = q.total - g.heldCents;
  const progress = '<div class="box"><p class="big">' + esc(L.paidOf.replace('{p}', g.heldPeople).replace('{n}', q.guests)) + ' · ' + esc(L.toGo.replace('{m}', money(leftCents, fr))) + '</p><div class="bar"><i style="width:' + Math.round(100 * g.heldPeople / q.guests) + '%"></i></div><p class="small">' + esc(L.each.replace('{m}', money(perPerson(q.total, q.guests), fr))) + ' · ' + esc(L.by.replace('{t}', when(g.deadline, fr))) + '</p></div>';
  const shareBox = owner ? '<div class="box"><p class="big">' + esc(L.share) + '</p><div class="row"><button type="button" class="b g" id="spCopy">' + esc(L.copy) + '</button></div></div>' : '';
  // Amount for each choice of people, worked out here so the button shows exactly what the card will be held for.
  const amounts = {}; for (let n = 1; n <= g.open; n += 1) amounts[n] = amountFor(g, n);
  const pay = !g.open ? '<p class="ok">' + esc(L.full) + '</p>' : !pk ? '<p class="bad">' + esc(L.noCard) + '</p>' : '<div class="box"><label>' + esc(L.for) + ' <select id="spN">' + Object.keys(amounts).map((n) => '<option value="' + n + '"' + (owner && Number(n) === g.open && g.heldPeople > 0 ? ' selected' : '') + '>' + esc(L.ppl(Number(n))) + '</option>').join('') + '</select></label>'
    + (owner && g.heldPeople > 0 && g.open > 1 ? '<button type="button" class="b g" id="spRest">' + esc(L.rest) + ' · ' + money(amounts[g.open], fr) + '</button><p class="small">' + esc(L.restNote) + '</p>' : '')
    + '<label>' + esc(L.email) + ' <input type="email" id="spEmail" autocomplete="email" inputmode="email" placeholder="you@example.com"></label><div id="spExpress" class="pay" hidden></div><p class="or" id="spOr" hidden>' + esc(L.or) + '</p><div id="spPay" class="pay"></div>'
    + '<button type="button" class="b" id="spGo">' + esc(L.hold) + ' · <span id="spAmt"></span></button><p class="small">' + esc(L.note) + '</p><div id="spOut" aria-live="polite"></div></div>';
  return head + '<h1>' + esc(L.title) + '</h1>' + progress + list + shareBox + pay + tail + (pk && g.open ? clientScript(g, { fr, pk, amounts, owner }) : owner ? copyScript(g, fr) : '') + '</body></html>';
}
const codeOf = (id) => ba.codeFor(id);
function copyScript(g, fr) {
  const L = fr ? T.fr : T.en;
  return '<script>(function(){var b=document.getElementById("spCopy");if(!b)return;var u=location.origin+"' + (fr ? '/fr' : '') + '/trip/split/' + g.share + '";b.onclick=function(){if(navigator.share){navigator.share({url:u}).catch(function(){});return}try{navigator.clipboard.writeText(u);b.textContent=' + JSON.stringify(L.copied) + '}catch(e){prompt("",u)}}})();</script>';
}
function clientScript(g, { fr, pk, amounts, owner }) {
  const L = fr ? T.fr : T.en;
  const M = {}; for (const k of ['wait', 'wrong', 'declined', 'covered', 'full', 'soldOut', 'needEmail', 'held', 'waiting', 'booked']) M[k] = L[k];
  return (owner ? copyScript(g, fr) : '') + '<script src="https://js.stripe.com/v3/"></script><script>(function(){var A=' + JSON.stringify(amounts) + ',M=' + JSON.stringify(M) + ',SH=' + JSON.stringify(g.share) + ',FR=' + (fr ? 'true' : 'false') + ',busy=false;'
    + 'function money(c){var n=(c/100).toFixed(c%100?2:0);return FR?n.replace(".",",")+" $":"$"+n}function esc(t){return String(t).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;"}[c]})}'
    + 'var sel=document.getElementById("spN"),em=document.getElementById("spEmail"),out=document.getElementById("spOut"),go=document.getElementById("spGo");try{var gu=JSON.parse(localStorage.getItem("roam:guest")||"{}");if(gu.email)em.value=gu.email}catch(e){}'
    + 'em.onchange=function(){try{var gu=JSON.parse(localStorage.getItem("roam:guest")||"{}");gu.email=em.value.trim();localStorage.setItem("roam:guest",JSON.stringify(gu))}catch(e){}};'
    + 'function amt(){return A[sel.value]}function show(){document.getElementById("spAmt").textContent=money(amt());if(els)els.update({amount:amt()});if(ee)ee.update({amount:amt()})}'
    + 'var rest=document.getElementById("spRest");if(rest)rest.onclick=function(){sel.value=String(Object.keys(A).length);show();go.scrollIntoView({block:"center"})};sel.onchange=show;'
    + 'var st=window.Stripe?window.Stripe(' + JSON.stringify(pk) + '):null,els=null,ee=null;'
    + 'if(st){els=st.elements({mode:"payment",amount:amt(),currency:"cad",captureMethod:"manual",locale:FR?"fr":"en"});els.create("payment",{wallets:{applePay:"never",googlePay:"never"}}).mount("#spPay");'
    + 'ee=st.elements({mode:"payment",amount:amt(),currency:"cad",captureMethod:"manual",locale:FR?"fr":"en"});var ece=ee.create("expressCheckout",{buttonType:{applePay:"book",googlePay:"book"},buttonHeight:52,paymentMethods:{applePay:"auto",googlePay:"auto",link:"never",paypal:"never",amazonPay:"never"}});'
    + 'ece.on("ready",function(e){var a=e&&e.availablePaymentMethods&&(e.availablePaymentMethods.applePay||e.availablePaymentMethods.googlePay);document.getElementById("spExpress").hidden=!a;document.getElementById("spOr").hidden=!a});'
    + 'ece.on("click",function(e){if(busy)return;e.resolve({emailRequired:true})});ece.on("confirm",function(e){var m=(e.billingDetails&&e.billingDetails.email)||em.value;if(m){em.value=m;em.onchange()}pay(ee,function(){try{e.paymentFailed({reason:"fail"})}catch(x){}})});ece.mount("#spExpress")}'
    + 'show();'
    + 'function post(u,b){return fetch(u,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(Object.assign({share:SH,lang:FR?"fr":"en"},b))}).then(function(r){return r.json()})}'
    + 'function bad(m){out.innerHTML="<p class=\\"bad\\">"+esc(m)+"</p>"}'
    + 'function pay(E,failed){if(busy||!st||!E){if(failed)failed();return}if(!/^[^\\s@]+@[^\\s@]+\\.[a-z]{2,}$/i.test(em.value.trim())){if(failed)failed();bad(M.needEmail);return}'
    + 'busy=true;go.disabled=true;out.innerHTML="<p>"+esc(M.wait)+"</p>";var sid=(crypto.randomUUID&&crypto.randomUUID())||"00000000-0000-4000-8000-"+String(Date.now()).slice(-12),n=Number(sel.value),it=null;'
    + 'E.submit().then(function(r){if(r.error)throw{msg:r.error.message};return post("/api/trip/split/intent",{people:n,shareId:sid})})'
    + '.then(function(r){if(!r.ok)throw{msg:r.error==="too_many"?M.full:M.wrong};it=r;return st.confirmPayment({elements:E,clientSecret:r.clientSecret,redirect:"if_required",confirmParams:{return_url:location.href}})})'
    + '.then(function(c){if(c.error)throw{msg:c.error.message};return post("/api/trip/split/complete",{shareId:sid,email:em.value.trim()})})'
    + '.then(function(r){if(!r.ok)throw{msg:r.error==="card_declined"?M.declined:r.error==="covered"?M.covered:r.error==="sold_out"?M.soldOut:M.wrong};'
    + 'out.innerHTML="<p class=\\"ok\\"><b>"+esc(r.status==="booked"?M.booked:M.held)+"</b> "+(r.status==="booked"?"":esc(M.waiting.replace("{n}",r.left)))+"</p>";setTimeout(function(){location.reload()},1800)})'
    + '.catch(function(e){if(failed)failed();bad((e&&e.msg)||M.wrong);busy=false;go.disabled=false})}'
    + 'go.onclick=function(){pay(els,null)};'
    + '})();</script>';
}

module.exports = { ensure, deadlineFor, perPerson, slotCents, amountFor, shareAmount, byShare, byOwner, start, intent, complete, finish, expire, refundStop, splitParts, payers, sendFriendEmails, sendClosedEmails, closedEmail, groupUrl, page, T, SHARE_RE, OWNER_RE, PAY_HOURS };
