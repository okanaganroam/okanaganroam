'use strict';
// Book All event tickets, Phase A (2026-12-02). A business that has joined Book All ("Get bookings", terms accepted) can add a
// ticket item for ONE dated event: name, date, time, price, seats, cancel rule. Guests buy it in the same Book All checkout
// (trip-book-all.js reads this table). Seats are counted in book_all_ticket_seats and taken at the card hold, so two guests
// can't take the last seat. Prices come only from here, never from our event listings. Hidden with the portal (BOOK_ALL_PORTAL).

const CANCEL_DAYS = [0, 1, 2, 7]; // 0 = no refunds, shown beside the price
const MAX_TICKETS_PER_VENUE = 30;

function ensure(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS book_all_tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT, venue_id INTEGER NOT NULL, name TEXT NOT NULL, event_date TEXT NOT NULL, event_time TEXT NOT NULL DEFAULT '',
    price_cents INTEGER NOT NULL, seats INTEGER NOT NULL, cancel_days INTEGER NOT NULL DEFAULT 2, active INTEGER NOT NULL DEFAULT 1, created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE INDEX IF NOT EXISTS idx_book_all_tickets_venue ON book_all_tickets(venue_id, event_date);
    CREATE TABLE IF NOT EXISTS book_all_ticket_seats (order_id TEXT NOT NULL, ticket_id INTEGER NOT NULL, qty INTEGER NOT NULL, released INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (order_id, ticket_id));`);
}

const realDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d;
const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const pacificToday = (now = new Date()) => new Date(now.getTime() - 8 * 3600e3).toISOString().slice(0, 10);

function validate(form, now = new Date()) {
  const f = form || {};
  const name = clean(f.tname, 80); if (name.length < 3) return { ok: false, error: 'tix_name' };
  const date = clean(f.tdate, 10); if (!realDay(date) || date < pacificToday(now) || (Date.parse(date) - now.getTime()) / 864e5 > 400) return { ok: false, error: 'tix_date' };
  const time = clean(f.ttime, 5); if (time && !/^([01]?\d|2[0-3]):[0-5]\d$/.test(time)) return { ok: false, error: 'tix_time' };
  const price = clean(f.tprice, 10).replace(/[$,\s]/g, ''); if (!/^\d{1,4}(\.\d{1,2})?$/.test(price) || Number(price) <= 0) return { ok: false, error: 'tix_price' };
  const seats = clean(f.tseats, 5); if (!/^\d{1,4}$/.test(seats) || Number(seats) < 1) return { ok: false, error: 'tix_seats' };
  const days = f.tcancel === undefined || f.tcancel === '' ? 2 : Number(f.tcancel); if (!CANCEL_DAYS.includes(days)) return { ok: false, error: 'tix_cancel' };
  return { ok: true, ticket: { name, date, time: time ? time.padStart(5, '0') : '', price_cents: Math.round(Number(price) * 100), seats: Number(seats), cancel_days: days } };
}

function createTickets(db) {
  ensure(db);
  const sold = (id) => (db.prepare('SELECT COALESCE(SUM(qty), 0) n FROM book_all_ticket_seats WHERE ticket_id = ? AND released = 0').get(id) || {}).n || 0;
  const withLeft = (t) => (t ? { ...t, sold: sold(t.id), left: Math.max(0, t.seats - sold(t.id)) } : null);
  return {
    sold, ensure: () => ensure(db),
    get: (id) => withLeft(db.prepare('SELECT * FROM book_all_tickets WHERE id = ?').get(Number(id))),
    forVenue: (venueId, now = new Date()) => db.prepare('SELECT * FROM book_all_tickets WHERE venue_id = ? AND active = 1 AND event_date >= ? ORDER BY event_date, event_time, id').all(venueId, pacificToday(now)).map(withLeft),
    add(venueId, form, now = new Date()) {
      const v = validate(form, now); if (!v.ok) return v;
      if (db.prepare('SELECT COUNT(*) n FROM book_all_tickets WHERE venue_id = ? AND active = 1 AND event_date >= ?').get(venueId, pacificToday(now)).n >= MAX_TICKETS_PER_VENUE) return { ok: false, error: 'tix_many' };
      const t = v.ticket;
      const id = Number(db.prepare('INSERT INTO book_all_tickets (venue_id, name, event_date, event_time, price_cents, seats, cancel_days) VALUES (?, ?, ?, ?, ?, ?, ?)').run(venueId, t.name, t.date, t.time, t.price_cents, t.seats, t.cancel_days).lastInsertRowid);
      return { ok: true, id };
    },
    // Taking a ticket off sale is only allowed while nothing has sold; after that, "Cancel event" refunds everyone.
    remove(venueId, id) {
      const t = db.prepare('SELECT * FROM book_all_tickets WHERE id = ? AND venue_id = ?').get(Number(id), venueId); if (!t) return { ok: false, error: 'tix_gone' };
      if (sold(t.id) > 0) return { ok: false, error: 'tix_sold' };
      db.prepare('UPDATE book_all_tickets SET active = 0 WHERE id = ?').run(t.id); return { ok: true };
    },
    stop: (id) => db.prepare('UPDATE book_all_tickets SET active = 0 WHERE id = ?').run(Number(id)),
  };
}

const T = {
  title: ['Event tickets', 'Billets d’événement'],
  help: ['Selling tickets to one dated event? Add it here. Guests buy in the same Book All checkout, and you get the same share.', 'Vous vendez des billets pour un événement à une date précise? Ajoutez-le ici. Les visiteurs achètent dans le même paiement Book All, et vous recevez la même part.'],
  name: ['Event name', 'Nom de l’événement'], date: ['Date', 'Date'], time: ['Start time (optional)', 'Heure de début (facultatif)'], price: ['Price per ticket ($)', 'Prix par billet ($)'], seats: ['Seats', 'Places'],
  cancel: ['Refunds', 'Remboursements'], cancelOpts: [['No refunds', 'Up to 1 day before', 'Up to 2 days before', 'Up to 7 days before'], ['Aucun remboursement', 'Jusqu’à 1 jour avant', 'Jusqu’à 2 jours avant', 'Jusqu’à 7 jours avant']],
  add: ['Add tickets', 'Ajouter les billets'], none: ['No tickets on sale.', 'Aucun billet en vente.'], soldOf: (a, b) => [`${a} of ${b} sold`, `${a} sur ${b} vendus`],
  door: ['Door check (scan tickets)', 'Contrôle à l’entrée (scanner les billets)'],
  remove: ['Take off sale', 'Retirer de la vente'], cancelEvent: ['Cancel this event and refund everyone', 'Annuler l’événement et rembourser tout le monde'],
  sure: ['Yes, cancel it and refund every ticket', 'Oui, annuler et rembourser chaque billet'], noRefunds: ['No refunds', 'Aucun remboursement'], refundTo: (d) => [`Refunds up to ${d} day${d > 1 ? 's' : ''} before`, `Remboursable jusqu’à ${d} jour${d > 1 ? 's' : ''} avant`],
};
const ERR = {
  tix_name: ['Give the event a name.', 'Donnez un nom à l’événement.'], tix_date: ['Pick a date from today on, within the next year.', 'Choisissez une date à partir d’aujourd’hui, d’ici un an.'],
  tix_time: ['Start time looks like 19:30.', 'L’heure ressemble à 19:30.'], tix_price: ['Type a price like 25 or 25.50.', 'Inscrivez un prix comme 25 ou 25,50.'], tix_seats: ['Seats is a number, 1 or more.', 'Le nombre de places est de 1 ou plus.'],
  tix_cancel: ['Pick a refund choice.', 'Choisissez une option de remboursement.'], tix_many: ['That’s the most events we can list at once. Remove one that’s done first.', 'C’est le maximum d’événements en même temps. Retirez-en un d’abord.'],
  tix_gone: ['That event is already gone.', 'Cet événement n’existe plus.'], tix_sold: ['Tickets have sold, so it can’t just come off sale. Use “Cancel this event” to refund everyone.', 'Des billets sont vendus : utilisez « Annuler l’événement » pour tout rembourser.'],
  tix_cancelled: ['Event cancelled. Every ticket is being refunded and guests are emailed.', 'Événement annulé. Chaque billet est remboursé et les visiteurs sont avisés.'], tix_cancel_failed: ['We couldn’t refund everyone right now. Nothing was lost; try again in a minute.', 'Nous n’avons pas pu tout rembourser maintenant. Réessayez dans une minute.'],
  tix_added: ['Tickets added.', 'Billets ajoutés.'], tix_removed: ['Taken off sale.', 'Retiré de la vente.'],
};
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (c) => '$' + (c / 100).toFixed(c % 100 ? 2 : 0);
const noticeText = (code, fr) => (ERR[code] ? ERR[code][fr ? 1 : 0] : '');

// The "Event tickets" card for the Get bookings page: short, phone first, no JavaScript.
function renderSection({ tickets, action, lang = 'en', notice = '' }) {
  const i = lang === 'fr' ? 1 : 0; const fr = i === 1;
  const when = (t) => `${new Date(t.event_date + 'T12:00:00Z').toLocaleDateString(fr ? 'fr-CA' : 'en-CA', { month: 'short', day: 'numeric', timeZone: 'UTC' })}${t.event_time ? ' ' + t.event_time : ''}`;
  const rule = (t) => (t.cancel_days ? T.refundTo(t.cancel_days)[i] : T.noRefunds[i]);
  const list = (tickets || []).map((t) => `<li><b>${esc(t.name)}</b><br><small>${esc(when(t))} · ${esc(money(t.price_cents))} · ${esc(T.soldOf(t.sold, t.seats)[i])} · ${esc(rule(t))}</small>${t.sold > 0 ? `<br><a class="gb-door" href="${esc(String(action).replace(/\/tickets$/, '/door/'))}${t.id}">${esc(T.door[i])}</a>` : ''}
    ${t.sold > 0 ? `<form method="post" action="${esc(action)}/cancel"><input type="hidden" name="id" value="${t.id}"><label class="gb-check"><input type="checkbox" name="sure" required>${esc(T.sure[i])}</label><button type="submit" class="gb-danger">${esc(T.cancelEvent[i])}</button></form>`
      : `<form method="post" action="${esc(action)}/remove"><input type="hidden" name="id" value="${t.id}"><button type="submit" class="gb-link">${esc(T.remove[i])}</button></form>`}</li>`).join('');
  const msg = notice && ERR[notice] ? `<p class="note${/_added$|_removed$|_cancelled$/.test(notice) ? '' : ' bad'}">${esc(ERR[notice][i])}</p>` : '';
  return `<div class="card" id="tickets"><h2>${esc(T.title[i])}</h2><p class="mute">${esc(T.help[i])}</p>${msg}
${list ? `<ul class="gb-tix">${list}</ul>` : `<p class="mute">${esc(T.none[i])}</p>`}
<form method="post" action="${esc(action)}"><label>${esc(T.name[i])}<input name="tname" maxlength="80" required></label>
<div class="gb-3"><label>${esc(T.date[i])}<input type="date" name="tdate" required></label><label>${esc(T.time[i])}<input type="time" name="ttime"></label><label>${esc(T.price[i])}<input name="tprice" inputmode="decimal" required></label></div>
<div class="gb-3"><label>${esc(T.seats[i])}<input name="tseats" inputmode="numeric" required></label><label>${esc(T.cancel[i])}<select name="tcancel">${CANCEL_DAYS.map((d, k) => `<option value="${d}"${d === 2 ? ' selected' : ''}>${esc(T.cancelOpts[i][k])}</option>`).join('')}</select></label></div>
<button type="submit">${esc(T.add[i])}</button></form></div>`;
}

module.exports = { CANCEL_DAYS, ensure, validate, createTickets, renderSection, noticeText, pacificToday, ERR };
