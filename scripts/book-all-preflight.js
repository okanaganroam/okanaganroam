#!/usr/bin/env node
'use strict';
// Book All preflight (2026-12-03). Checks that every Book All safety rule and feature is still really in the code, so a scripted
// edit that silently didn't apply (it happened once, with the payout email lookup) is caught before launch instead of after.
//   node scripts/book-all-preflight.js            code checks only (offline, nothing is touched)
//   node scripts/book-all-preflight.js --live     also asks both live sites if they are up (healthz + /trip)
// Exit code 0 = all good, 1 = something is missing (each miss is named, with why it matters).
// Run from the repo root. It works on both sites; marker lines that only belong to one site are skipped on the other.

const fs = require('node:fs');
const path = require('node:path');

// [file, text that must be in it, why it matters, only: 'ok' | 'wr' (omit = both sites)]
const MARKERS = [
  ['trip-book-all.js', 'const liveMode = () => process.env.BOOK_ALL_LIVE === \'on\'', 'live keys only work when BOOK_ALL_LIVE is exactly on'],
  ['trip-book-all.js', '(live ? /^(sk|rk)_live_/ : /^(sk|rk)_test_/)', 'a key of the wrong kind is refused in each mode'],
  ['trip-book-all.js', 'pi.livemode !== liveMode()', 'a payment from the wrong Stripe mode is cancelled, not booked'],
  ['trip-book-all.js', '|| liveMode()) return { ok: false, error: \'invalid\' }', 'Stripe test cards never run against a live key'],
  ['trip-book-all.js', 'reserveSeats(db, orderId, q.stops)', 'seats are taken at the card hold, before anything is charged'],
  ['trip-book-all.js', 'releaseSeats(db, info.orderId, s.ticketId)', 'a guest cancel gives the seats back'],
  ['trip-book-all.js', 'async function cancelEvent', 'an organizer can cancel an event and refund everyone'],
  ['trip-book-all.js', 'ticketBook = null, ticketIds', 'tickets are priced from the business\'s own ticket item'],
  ['trip-book-all.js', 'events:ev', 'the trip card sends the events on the plan'],
  ['trip-book-all.js', 'data-ba-day', 'the "Book that day" button for tickets on another day'],
  ['trip-book-all.js', '\'book_all_ticket_seats\'', 'clearing test orders also clears test seat holds'],
  ['tickets.js', 'function createTickets', 'event ticket data and seat counts'],
  ['tickets.js', 'renderSection', 'the Tickets card in the portal'],
  ['get-bookings.js', 'payout_email', 'the "Email for your payments" box saves'],
  ['get-bookings.js', 'extraHtml', 'the portal page can show the Tickets card'],
  ['banker.js', 'missingPayoutEmails', 'a batch is not approved while a business has no payout email', 'ok'],
  ['banker.js', 'recipientEmail', 'the Wise file has a recipient email column', 'ok'],
  ['server.js', 'SELECT payout_email FROM book_all_offers', 'the Banker and Wise file use the email typed in the portal first', 'ok'],
  ['server.js', 'payoutEmailForVenue', 'Whistler sends its payout emails to the Banker', 'wr'],
  ['server.js', 'emails: payoutEmailsFor(lineRows)', 'Whistler\'s lines feed carries the emails', 'wr'],
  ['server.js', 'bookAllTickets, ticketIdsFor(body)', 'the quote API prices tickets for events on the plan'],
  ['server.js', 'const gtTok = getBookings.enabled()', 'the portal routes for adding, removing and cancelling tickets'],
  ['server.js', 'tripBookAll.cancelEvent(', 'the portal "Cancel this event" button refunds'],
  ['server.js', "missing_email", 'both Approve buttons refuse a batch with a missing payout email', 'ok'],
  ['server.js', '/api/admin/book-all/venues', 'the pilot lookup', 'ok'],
  ['banker-page.js', 'wrMissing', 'Whistler\'s Approve button is off while an email is missing', 'ok'],
  ['docs/book-all-launch-day.md', 'Run sheet', 'the launch-day run sheet', 'ok'],
  ['door.js', 'AND used + ? <= ?', 'a ticket can only be let in once (guarded update)'],
  ['door.js', 'if (s.cancelled) return', 'a cancelled ticket is never let in'],
  ['door.js', 's.venueId !== venueId', 'only the venue that sells a ticket can let it in'],
  ['door.js', 'Path=/t; HttpOnly', 'the door phone cookie is only sent to ticket pages'],
  ['qr.js', 'rsRemainder', 'the QR maker is in place'],
  ['server.js', 'bookAllDoor.admit(', 'the ticket page and door list let guests in'],
];

function detectSite(root) { return fs.existsSync(path.join(root, 'banker-page.js')) ? 'ok' : 'wr'; }

function checkCode(root = process.cwd()) {
  const site = detectSite(root); const misses = []; let checked = 0;
  const cache = new Map();
  const read = (f) => { if (!cache.has(f)) { try { cache.set(f, fs.readFileSync(path.join(root, f), 'utf8')); } catch (e) { cache.set(f, null); } } return cache.get(f); };
  for (const [file, needle, why, only] of MARKERS) {
    if (only && only !== site) continue;
    checked += 1;
    const text = read(file);
    if (text === null) { misses.push({ file, why: `${why} (file is missing)` }); continue; }
    if (!text.includes(needle)) misses.push({ file, needle, why });
  }
  // Behaviour smoke: the key rules still hold when the code is actually loaded (not just present as text).
  try {
    const keep = { ...process.env };
    const T = require(path.join(root, 'trip-book-all.js'));
    delete process.env.BOOK_ALL_LIVE; process.env.BOOK_ALL_STRIPE_TEST_KEY = 'sk_test_x'; process.env.BOOK_ALL_STRIPE_LIVE_KEY = 'sk_live_y';
    const off = T.stripeKey();
    process.env.BOOK_ALL_LIVE = 'on'; const on = T.stripeKey();
    process.env.BOOK_ALL_LIVE = 'yes'; const loose = T.stripeKey();
    for (const k of ['BOOK_ALL_LIVE', 'BOOK_ALL_STRIPE_TEST_KEY', 'BOOK_ALL_STRIPE_LIVE_KEY']) { if (keep[k] === undefined) delete process.env[k]; else process.env[k] = keep[k]; }
    checked += 1;
    if (off !== 'sk_test_x' || on !== 'sk_live_y' || loose !== 'sk_test_x') misses.push({ file: 'trip-book-all.js', why: 'key mode rule broke: test key only with the flag off, live key only when it is exactly "on"' });
    for (const fn of ['quote', 'checkout', 'completeCheckout', 'cancelOrder', 'cancelEvent', 'reserveSeats', 'sendReminders']) { checked += 1; if (typeof T[fn] !== 'function') misses.push({ file: 'trip-book-all.js', why: `${fn} is not exported` }); }
  } catch (e) { misses.push({ file: 'trip-book-all.js', why: `could not load: ${e.message}` }); }
  return { site, checked, misses };
}

async function checkLive(fetchImpl = fetch) {
  const sites = [['Okanagan Roam', 'https://okanaganroam.com', 'okanaganroam-check/1.0'], ['Whistler Roam', 'https://whistlerroam.com', 'whistlerroam-check/1.0']];
  const misses = [];
  for (const [name, base, ua] of sites) for (const p of ['/healthz', '/trip']) {
    try { const r = await fetchImpl(base + p, { headers: { 'User-Agent': ua }, signal: AbortSignal.timeout(15000) }); if (r.status !== 200) misses.push({ file: base + p, why: `${name} answered ${r.status}` }); } catch (e) { misses.push({ file: base + p, why: `${name} did not answer` }); }
  }
  return { checked: sites.length * 2, misses };
}

async function main() {
  const code = checkCode(process.cwd());
  let all = code.misses; let n = code.checked;
  if (process.argv.includes('--live')) { const live = await checkLive(); all = all.concat(live.misses); n += live.checked; }
  for (const m of all) console.log(`MISSING  ${m.file}${m.needle ? `  [${m.needle.slice(0, 60)}]` : ''}\n         ${m.why}`);
  console.log(all.length ? `\n${all.length} of ${n} checks FAILED (${code.site === 'ok' ? 'Okanagan' : 'Whistler'} code).` : `All ${n} Book All checks passed (${code.site === 'ok' ? 'Okanagan' : 'Whistler'} code).`);
  process.exit(all.length ? 1 : 0);
}

module.exports = { MARKERS, checkCode, checkLive, detectSite };
if (require.main === module) main();
