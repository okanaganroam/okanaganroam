'use strict';
// Book All event tickets, Phase C (2026-12-03): ticket proof and door check.
// - Each paid order with tickets gets a ticket page, /t/<door code>, with a QR code of its own link. The door code is made from
//   the order's secret cancel token, but the token can't be worked back out of it, so showing the ticket never shows the cancel link.
// - The organizer opens "Door check" from their own portal link. That marks their phone (a cookie for /t only) as this venue's
//   door phone. When they scan a guest's QR with the phone camera, the ticket page shows a big "Let them in" button instead.
// - A ticket can be used once: the count of used seats only goes up inside one guarded UPDATE, so two phones at the door can't
//   both let the same seats in. Groups can arrive in parts (2 of 4 now, 2 later). Cancelled tickets say "Do not let in".
// Hidden with the rest of Book All (BOOK_ALL_PORTAL / TRIP_BOOK_ALL); test inbox and Stripe test mode until BOOK_ALL_LIVE=on.
const crypto = require('crypto');
const qr = require('./qr');

const COOKIE = 'ba_door';
const doorCode = (token) => crypto.createHash('sha256').update(`book-all-door:${token}`).digest('hex').slice(0, 32);
const codeFor = (orderId) => crypto.createHash('sha256').update(orderId).digest('hex').slice(0, 6).toUpperCase();
const pacificToday = (now = Date.now()) => new Date(now - 8 * 3600e3).toISOString().slice(0, 10);

function ensure(db) {
  require('./tickets').ensure(db);
  db.exec(`CREATE TABLE IF NOT EXISTS book_all_ticket_checkins (order_id TEXT NOT NULL, ticket_id INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0, used_at TEXT, PRIMARY KEY (order_id, ticket_id));
    CREATE TABLE IF NOT EXISTS book_all_door_phones (token TEXT PRIMARY KEY, venue_id INTEGER NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);`);
  require('./trip-book-all').ensureOrders(db);
  if (!db.prepare('PRAGMA table_info(book_all_orders)').all().some((c) => c.name === 'door')) db.exec('ALTER TABLE book_all_orders ADD COLUMN door TEXT');
  const set = db.prepare('UPDATE book_all_orders SET door = ? WHERE order_id = ?');
  for (const o of db.prepare('SELECT order_id, token FROM book_all_orders WHERE door IS NULL').all()) set.run(doorCode(o.token), o.order_id);
}

// One order's ticket stops, with how many are used. null if the code is unknown or the order has no tickets.
function ticketInfo(db, code, now = Date.now()) {
  if (!/^[a-f0-9]{32}$/.test(String(code || ''))) return null;
  ensure(db);
  let o; try { o = db.prepare('SELECT * FROM book_all_orders WHERE door = ?').get(code); } catch (e) { return null; }
  if (!o) return null;
  const cancelled = new Set(JSON.parse(o.cancelled || '[]'));
  const stops = JSON.parse(o.stops).map((s, i) => ({ ...s, i })).filter((s) => s.ticketId).map((s) => {
    const t = db.prepare('SELECT venue_id, name, event_date, event_time FROM book_all_tickets WHERE id = ?').get(s.ticketId) || {};
    const c = db.prepare('SELECT used, used_at FROM book_all_ticket_checkins WHERE order_id = ? AND ticket_id = ?').get(o.order_id, s.ticketId) || { used: 0, used_at: null };
    const qty = s.qty || o.guests;
    return { i: s.i, ticketId: s.ticketId, venueId: t.venue_id, name: s.name, item: s.item, time: s.time || t.event_time || '', qty, used: c.used, usedAt: c.used_at, left: Math.max(0, qty - c.used), cancelled: cancelled.has(s.i) };
  });
  if (!stops.length) return null;
  return { orderId: o.order_id, code: codeFor(o.order_id), door: code, date: o.visit_date, today: o.visit_date === pacificToday(now), lang: o.lang === 'fr' ? 'fr' : 'en', stops };
}

// Let `qty` people in on one ticket. Only the venue that sells it can, only for a ticket still booked, never past the seats bought.
function admit(db, { code, ticketId, qty, venueId, now = Date.now() }) {
  const info = ticketInfo(db, code, now);
  const s = info && info.stops.find((x) => x.ticketId === Number(ticketId));
  if (!s || s.venueId !== venueId) return { ok: false, error: 'not_found' };
  if (s.cancelled) return { ok: false, error: 'cancelled' };
  const n = Math.floor(Number(qty));
  if (!(n >= 1)) return { ok: false, error: 'qty' };
  db.prepare('INSERT OR IGNORE INTO book_all_ticket_checkins (order_id, ticket_id, used) VALUES (?, ?, 0)').run(info.orderId, s.ticketId);
  const r = db.prepare('UPDATE book_all_ticket_checkins SET used = used + ?, used_at = ? WHERE order_id = ? AND ticket_id = ? AND used + ? <= ?')
    .run(n, new Date(now).toISOString(), info.orderId, s.ticketId, n, s.qty);
  if (r.changes !== 1) return { ok: false, error: s.left === 0 ? 'used' : 'too_many', left: s.left };
  return { ok: true, admitted: n, left: s.qty - s.used - n };
}

// Every booking for one event, for the organizer's door list. Cancelled ones stay in the list, marked.
function doorList(db, ticketId) {
  ensure(db);
  let rows = [];
  try { rows = db.prepare('SELECT o.order_id, o.door, s.released FROM book_all_ticket_seats s JOIN book_all_orders o ON o.order_id = s.order_id WHERE s.ticket_id = ? ORDER BY o.created_at').all(Number(ticketId)); } catch (e) { return []; }
  return rows.map((r) => { const info = ticketInfo(db, r.door); const s = info && info.stops.find((x) => x.ticketId === Number(ticketId)); return s ? { code: info.code, door: r.door, qty: s.qty, used: s.used, left: s.left, cancelled: s.cancelled || r.released === 1 } : null; }).filter(Boolean);
}

// The door phone: a random token in a cookie that only /t pages see, linked to one venue. Opening another venue's door check moves it.
function rememberPhone(db, venueId, existing) {
  ensure(db);
  const token = /^[a-f0-9]{48}$/.test(String(existing || '')) ? existing : crypto.randomBytes(24).toString('hex');
  db.prepare('INSERT OR REPLACE INTO book_all_door_phones (token, venue_id) VALUES (?, ?)').run(token, venueId);
  return token;
}
function phoneVenue(db, token) {
  if (!/^[a-f0-9]{48}$/.test(String(token || ''))) return null;
  ensure(db);
  const r = db.prepare('SELECT venue_id FROM book_all_door_phones WHERE token = ?').get(token);
  return r ? r.venue_id : null;
}
const cookieHeader = (token, secure) => `${COOKIE}=${token}; Path=/t; HttpOnly; SameSite=Lax; Max-Age=${60 * 86400}${secure ? '; Secure' : ''}`;

// ---- Pages (phone first, no JavaScript) ----
const TXT = {
  en: { title: 'Your tickets', show: 'Show this code at the door.', code: 'Booking code', tix: (n) => `${n} ticket${n === 1 ? '' : 's'}`, usedAll: 'Used', usedSome: (u, n) => `${u} of ${n} used`,
    cancelled: 'Cancelled and refunded', notFound: 'Ticket not found', notFoundP: 'This ticket link isn’t valid. Check the link in your booking email.',
    door: 'Door check', letIn: (n) => (n > 1 ? 'Let them in' : 'Let 1 in'), howMany: 'How many are here?', all: (n) => `All ${n}`, dont: 'Cancelled: do not let in', allUsed: (t) => `Already used${t ? ` at ${t}` : ''}: do not let in again`, notToday: (d) => `This ticket is for ${d}, not today.`,
    ok: (n, left) => `Done. ${n} let in.${left ? ` ${left} still to come.` : ''}`, err: { used: 'Already used. Nobody else on this ticket.', too_many: 'That’s more than are left on this ticket.', cancelled: 'This ticket was cancelled. Do not let in.', not_found: 'This ticket isn’t for your event.', qty: 'Pick how many.' },
    list: 'Bookings', search: 'Booking code', find: 'Find', none: 'No bookings yet.', back: 'Back to Get bookings', scanTip: 'Tip: scan a guest’s code with this phone’s camera and it opens here with a “Let in” button. This phone is now your door phone for this event’s venue.', left: (n) => `${n} to come`, locale: 'en-CA' },
  fr: { title: 'Vos billets', show: 'Montrez ce code à l’entrée.', code: 'Code de réservation', tix: (n) => `${n} billet${n > 1 ? 's' : ''}`, usedAll: 'Utilisé', usedSome: (u, n) => `${u} sur ${n} utilisés`,
    cancelled: 'Annulé et remboursé', notFound: 'Billet introuvable', notFoundP: 'Ce lien de billet n’est pas valide. Vérifiez le lien dans votre courriel de réservation.',
    door: 'Contrôle à l’entrée', letIn: (n) => (n > 1 ? 'Laisser entrer' : 'Laisser entrer 1'), howMany: 'Combien sont arrivés?', all: (n) => `Les ${n}`, dont: 'Annulé : ne pas laisser entrer', allUsed: (t) => `Déjà utilisé${t ? ` à ${t}` : ''} : ne pas laisser entrer de nouveau`, notToday: (d) => `Ce billet est pour le ${d}, pas aujourd’hui.`,
    ok: (n, left) => `C’est fait. ${n} entré${n > 1 ? 's' : ''}.${left ? ` Encore ${left} à venir.` : ''}`, err: { used: 'Déjà utilisé. Plus personne sur ce billet.', too_many: 'C’est plus que ce qui reste sur ce billet.', cancelled: 'Ce billet a été annulé. Ne pas laisser entrer.', not_found: 'Ce billet n’est pas pour votre événement.', qty: 'Choisissez combien.' },
    list: 'Réservations', search: 'Code de réservation', find: 'Chercher', none: 'Aucune réservation pour le moment.', back: 'Retour à Recevoir des réservations', scanTip: 'Astuce : scannez le code d’un visiteur avec l’appareil photo de ce téléphone; il s’ouvre ici avec un bouton « Laisser entrer ». Ce téléphone est maintenant votre téléphone d’entrée pour ce lieu.', left: (n) => `${n} à venir`, locale: 'fr-CA' },
};
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const niceDate = (d, L) => new Date(d + 'T12:00:00Z').toLocaleDateString(L.locale, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });
const clock = (iso, L) => (iso ? new Date(iso).toLocaleTimeString(L.locale, { hour: 'numeric', minute: '2-digit', timeZone: 'America/Vancouver' }) : '');
const shell = (L, fr, body, title = L.title) => `<!doctype html><html lang="${fr ? 'fr' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title>
<style>body{font:17px/1.5 system-ui,sans-serif;max-width:520px;margin:0 auto;padding:18px;color:#1f2a24}h1{font-size:1.4em;margin:.2em 0}.qr{display:block;margin:14px auto;width:min(80vw,300px);height:auto}.code{font:700 1.6em ui-monospace,monospace;letter-spacing:.12em;text-align:center}.tk{border:1px solid #d8e0db;border-radius:12px;padding:12px;margin:12px 0}.muted{color:#5b6b62}.ok{background:#e6f4ea;padding:12px;border-radius:10px;font-weight:700}.no{background:#fdecea;color:#8a1c12;padding:12px;border-radius:10px;font-weight:700}.warn{background:#fff4d6;padding:10px;border-radius:10px}button{font:inherit;font-weight:700;padding:16px;border:0;border-radius:12px;background:#1f6f43;color:#fff;width:100%;margin-top:8px}select,input{font:inherit;padding:10px;border:1px solid #b9c6be;border-radius:10px;width:100%;box-sizing:border-box}.row{display:flex;gap:8px;align-items:end}.row>*{flex:1}ul{list-style:none;padding:0}li{border-bottom:1px solid #e3e9e5;padding:10px 0}a{color:#1f6f43}</style></head><body>${body}</body></html>`;

// The letting-in form for one ticket: how many (all that are left by default), then one big button.
function admitForm(s, L, action, hidden = '') {
  const opts = Array.from({ length: s.left }, (_, k) => s.left - k).map((n) => `<option value="${n}">${esc(n === s.left ? L.all(n) : String(n))}</option>`).join('');
  return `<form method="post" action="${esc(action)}">${hidden}<input type="hidden" name="ticket" value="${s.ticketId}">${s.left > 1 ? `<label>${esc(L.howMany)}<select name="qty">${opts}</select></label>` : '<input type="hidden" name="qty" value="1">'}<button type="submit">${esc(L.letIn(s.left))}</button></form>`;
}
function stopState(s, L) {
  if (s.cancelled) return `<p class="no">${esc(L.dont)}</p>`;
  if (s.left === 0) return `<p class="no">${esc(L.allUsed(clock(s.usedAt, L)))}</p>`;
  return '';
}

// /t/<code>: the guest sees their QR; the venue's door phone sees "Let N in".
function ticketPage(info, { url = '', doorVenue = null, result = null, lang = 'en', now = Date.now(), calendar = '' } = {}) {
  const L = TXT[(info && info.lang) || lang] || TXT.en; const fr = L === TXT.fr;
  if (!info) return shell(L, fr, `<h1>${esc(L.notFound)}</h1><p>${esc(L.notFoundP)}</p>`);
  const mine = doorVenue != null && info.stops.some((s) => s.venueId === doorVenue);
  const msg = result ? (result.ok ? `<p class="ok">${esc(L.ok(result.admitted, result.left))}</p>` : `<p class="no">${esc(L.err[result.error] || L.err.not_found)}</p>`) : '';
  if (mine) {
    const ours = info.stops.filter((s) => s.venueId === doorVenue);
    const day = info.date === pacificToday(now) ? '' : `<p class="warn">${esc(L.notToday(niceDate(info.date, L)))}</p>`;
    const cards = ours.map((s) => `<div class="tk"><b>${esc(s.item)}</b><br><span class="muted">${esc(L.tix(s.qty))}${s.used ? ` · ${esc(L.usedSome(s.used, s.qty))}` : ''}</span>${stopState(s, L) || admitForm(s, L, '')}</div>`).join('');
    return shell(L, fr, `<h1>${esc(L.door)}</h1><p class="code">${esc(info.code)}</p>${msg}${day}${cards}`, L.door);
  }
  const cards = info.stops.map((s) => `<div class="tk"><b>${esc(s.item)}</b><br>${esc(s.name)} · ${esc(niceDate(info.date, L))}${s.time ? ` · ${esc(s.time)}` : ''}<br><span class="muted">${esc(L.tix(s.qty))}${s.cancelled ? ` · ${esc(L.cancelled)}` : s.used ? ` · ${esc(s.left ? L.usedSome(s.used, s.qty) : L.usedAll)}` : ''}</span></div>`).join('');
  const live = info.stops.some((s) => !s.cancelled);
  return shell(L, fr, `<h1>${esc(L.title)}</h1>${live && url ? `${qr.svg(url, { size: 300, label: L.title }).replace('<svg ', '<svg class="qr" ')}<p style="text-align:center">${esc(L.show)}</p>` : ''}<p class="code">${esc(info.code)}</p>${live ? calendar : ''}${cards}`);
}

// The organizer's door list for one event, reached from their portal link.
function doorPage({ ticket, rows, action, back, lang = 'en', q = '', notice = null, now = Date.now() }) {
  const L = TXT[lang] || TXT.en; const fr = L === TXT.fr;
  const want = String(q || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const list = rows.filter((r) => !want || r.code.includes(want));
  const msg = notice ? (notice.ok ? `<p class="ok">${esc(L.ok(notice.admitted, notice.left))}</p>` : `<p class="no">${esc(L.err[notice.error] || L.err.not_found)}</p>`) : '';
  const day = ticket.event_date === pacificToday(now) ? '' : `<p class="warn">${esc(L.notToday(niceDate(ticket.event_date, L)))}</p>`;
  const items = list.map((r) => {
    const s = { ticketId: ticket.id, qty: r.qty, left: r.left, used: r.used, cancelled: r.cancelled, usedAt: null };
    return `<li><b class="code" style="font-size:1.2em">${esc(r.code)}</b> <span class="muted">${esc(L.tix(r.qty))}${r.used && r.left ? ` · ${esc(L.usedSome(r.used, r.qty))}` : ''}</span>${r.cancelled ? `<p class="no">${esc(L.dont)}</p>` : r.left === 0 ? `<p class="no">${esc(L.usedAll)}</p>` : admitForm(s, L, action, `<input type="hidden" name="code" value="${esc(r.door)}">`)}</li>`;
  }).join('');
  const total = rows.filter((r) => !r.cancelled).reduce((a, r) => a + r.left, 0);
  return shell(L, fr, `<p><a href="${esc(back)}">← ${esc(L.back)}</a></p><h1>${esc(L.door)}: ${esc(ticket.name)}</h1><p class="muted">${esc(niceDate(ticket.event_date, L))}${ticket.event_time ? ` · ${esc(ticket.event_time)}` : ''} · ${esc(L.left(total))}</p>${day}${msg}
<form method="get" class="row"><label>${esc(L.search)}<input name="q" value="${esc(q)}" autocapitalize="characters" autocomplete="off" maxlength="8"></label><button type="submit" style="width:auto;padding:12px 18px">${esc(L.find)}</button></form>
${items ? `<ul>${items}</ul>` : `<p class="muted">${esc(L.none)}</p>`}<p class="muted"><small>${esc(L.scanTip)}</small></p>`, L.door);
}

module.exports = { COOKIE, doorCode, ensure, ticketInfo, admit, doorList, rememberPhone, phoneVenue, cookieHeader, ticketPage, doorPage, TXT };
