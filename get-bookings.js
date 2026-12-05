'use strict';
// Business portal: "Get bookings" (2026-12-01, Book All). A business with no partner booking system lists what visitors can
// book through Book All, accepts the partner terms with one tick, and asks for a secure Wise request for payouts.
// HIDDEN until launch: the route only exists when BOOK_ALL_PORTAL=on (server.js). Nothing here takes payment, and bank
// details are never collected on our site: the business types them into Wise itself.

const MAX_ITEMS = 10;
const TERMS_VERSION = '2026-12-01';
const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

function ensure(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS book_all_offers (
  venue_id INTEGER PRIMARY KEY,
  items TEXT NOT NULL DEFAULT '[]',
  terms_version TEXT,
  terms_accepted_at TEXT,
  wise_request INTEGER NOT NULL DEFAULT 0,
  paused INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);`);
  // Blocked dates (2026-12-01): JSON list of [from, to] date ranges (inclusive). Added to older tables too.
  if (!db.prepare('PRAGMA table_info(book_all_offers)').all().some((c) => c.name === 'blocked')) db.exec("ALTER TABLE book_all_offers ADD COLUMN blocked TEXT NOT NULL DEFAULT '[]'");
  // Payout email (2026-12-02): where Wise sends this business's payments and secure request. Optional unless nothing else is on file.
  if (!db.prepare('PRAGMA table_info(book_all_offers)').all().some((c) => c.name === 'payout_email')) db.exec('ALTER TABLE book_all_offers ADD COLUMN payout_email TEXT');
  // Free cancellation window (2026-12-01): hours before the visit day a guest can still cancel for a full refund.
  if (!db.prepare('PRAGMA table_info(book_all_offers)').all().some((c) => c.name === 'cancel_hours')) db.exec('ALTER TABLE book_all_offers ADD COLUMN cancel_hours INTEGER NOT NULL DEFAULT 48');
}

// "Dec 24, 2026-12-25 to 2027-01-02" style text -> [[from, to], ...] or null if any part isn't a real date.
const realDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d;
function parseBlocked(text) {
  const parts = String(text || '').split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean);
  if (parts.length > 60) return null;
  const out = [];
  for (const p of parts) {
    const m = /^(\d{4}-\d{2}-\d{2})(?:\s*(?:to|\.\.|–|-)\s*(\d{4}-\d{2}-\d{2}))?$/.exec(p);
    if (!m || !realDay(m[1]) || (m[2] && !realDay(m[2]))) return null;
    const to = m[2] || m[1];
    if (to < m[1] || (Date.parse(to) - Date.parse(m[1])) / 864e5 > 366) return null;
    out.push([m[1], to]);
  }
  return out;
}
const blockedText = (ranges) => (ranges || []).map(([a, b]) => (a === b ? a : `${a} to ${b}`)).join('\n');
// Can a visitor book this offer on this day? Not paused, agreed, the day is one it runs, and not blocked.
function openOn(offer, day) {
  if (!offer || offer.paused || !offer.terms_accepted_at || !realDay(day)) return false;
  if ((offer.blocked || []).some(([a, b]) => day >= a && day <= b)) return false;
  const dow = DAYS[(new Date(day + 'T12:00:00Z').getUTCDay() + 6) % 7];
  return (offer.items || []).some((i) => i.days.includes(dow));
}

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// The posted form -> { ok, offer } or { ok: false, error }. Rows with no name are skipped (empty spare rows).
const CANCEL_HOURS = [0, 24, 48, 72, 168];
function validate(form) {
  const items = [];
  for (let i = 0; i < MAX_ITEMS; i += 1) {
    const name = clean(form[`name${i}`], 80);
    if (!name) continue;
    const price = clean(form[`price${i}`], 12).replace(/[$,\s]/g, '');
    if (!/^\d{1,5}(\.\d{1,2})?$/.test(price) || Number(price) <= 0) return { ok: false, error: 'price', row: i };
    const minutes = clean(form[`minutes${i}`], 4);
    if (!/^\d{1,4}$/.test(minutes) || Number(minutes) < 10 || Number(minutes) > 1440) return { ok: false, error: 'minutes', row: i };
    const guests = clean(form[`guests${i}`], 3);
    if (!/^\d{1,3}$/.test(guests) || Number(guests) < 1 || Number(guests) > 500) return { ok: false, error: 'guests', row: i };
    const days = DAYS.filter((d) => form[`${d}${i}`] === 'on');
    if (!days.length) return { ok: false, error: 'days', row: i };
    const times = clean(form[`times${i}`], 60);
    if (!/^(\d{1,2}:\d{2}(\s*,\s*\d{1,2}:\d{2})*|any time)$/i.test(times)) return { ok: false, error: 'times', row: i };
    items.push({ name, price_cents: Math.round(Number(price) * 100), minutes: Number(minutes), guests: Number(guests), days, times: times.toLowerCase() === 'any time' ? 'any time' : times.replace(/\s+/g, '') });
  }
  if (!items.length) return { ok: false, error: 'none' };
  if (form.terms !== 'on') return { ok: false, error: 'terms' };
  const blocked = parseBlocked(form.blocked);
  if (!blocked) return { ok: false, error: 'blocked' };
  const cancelHours = CANCEL_HOURS.includes(Number(form.cancel_hours)) ? Number(form.cancel_hours) : 48;
  const payEmail = clean(form.payout_email, 120).toLowerCase();
  if (payEmail && !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(payEmail)) return { ok: false, error: 'email' };
  return { ok: true, offer: { items, blocked, cancelHours, payEmail, wise: form.wise === 'on', paused: form.paused === 'on' } };
}

function createOffers(db) {
  ensure(db);
  const get = (venueId) => { const r = db.prepare('SELECT * FROM book_all_offers WHERE venue_id = ?').get(venueId); return r ? { ...r, items: JSON.parse(r.items || '[]'), blocked: JSON.parse(r.blocked || '[]') } : null; };
  // opts.requireEmail: true when no other email is on file for this business, so the payout email can't be left empty.
  function save(venueId, form, opts = {}) {
    const v = validate(form || {});
    if (!v.ok) return v;
    if (opts.requireEmail && !v.offer.payEmail) return { ok: false, error: 'email_needed' };
    db.prepare(`INSERT INTO book_all_offers (venue_id, items, terms_version, terms_accepted_at, wise_request, paused, blocked, cancel_hours, payout_email) VALUES (?, ?, ?, CURRENT_TIMESTAMP, ?, ?, ?, ?, ?)
      ON CONFLICT(venue_id) DO UPDATE SET items = excluded.items, terms_version = excluded.terms_version,
      terms_accepted_at = COALESCE(CASE WHEN book_all_offers.terms_version = excluded.terms_version THEN book_all_offers.terms_accepted_at END, CURRENT_TIMESTAMP),
      wise_request = MAX(book_all_offers.wise_request, excluded.wise_request), paused = excluded.paused, blocked = excluded.blocked, cancel_hours = excluded.cancel_hours, payout_email = COALESCE(excluded.payout_email, book_all_offers.payout_email), updated_at = CURRENT_TIMESTAMP`)
      .run(venueId, JSON.stringify(v.offer.items), TERMS_VERSION, v.offer.wise ? 1 : 0, v.offer.paused ? 1 : 0, JSON.stringify(v.offer.blocked), v.offer.cancelHours, v.offer.payEmail || null);
    return { ok: true, offer: get(venueId) };
  }
  return { get, save, list: () => db.prepare('SELECT * FROM book_all_offers ORDER BY updated_at DESC').all().map((r) => ({ ...r, items: JSON.parse(r.items || '[]'), blocked: JSON.parse(r.blocked || '[]') })) };
}

// ---- The page (English and French, short, phone first) ----
const T = {
  cancel: ['Free cancellation', 'Annulation gratuite'],
  cancelHelp: ['Guests who cancel before this get a full refund. After it, no refund.', 'Les visiteurs qui annulent avant ce délai sont remboursés en entier. Après, aucun remboursement.'],
  cancelOpts: [['Not refundable', 'Up to 24 hours before', 'Up to 48 hours before', 'Up to 72 hours before', 'Up to 7 days before'], ['Non remboursable', 'Jusqu’à 24 heures avant', 'Jusqu’à 48 heures avant', 'Jusqu’à 72 heures avant', 'Jusqu’à 7 jours avant']],
  title: ['Get bookings', 'Recevoir des réservations'],
  intro: ['Visitors who plan a trip on our site can book you in the same checkout. You get the booking by email, and we pay you weekly after each visit.', 'Les visiteurs qui planifient un voyage sur notre site peuvent vous réserver dans le même paiement. Vous recevez la réservation par courriel, et nous vous payons chaque semaine après chaque visite.'],
  what: ['What visitors can book', 'Ce que les visiteurs peuvent réserver'],
  whatHelp: ['One line per thing you sell, like “Wine tasting for 4” or “Escape room, 1 hour”. Leave spare lines empty.', 'Une ligne par chose que vous vendez, comme « Dégustation pour 4 » ou « Salle d’évasion, 1 heure ». Laissez les lignes en trop vides.'],
  name: ['Name', 'Nom'], price: ['Price per person ($)', 'Prix par personne ($)'], minutes: ['Length (minutes)', 'Durée (minutes)'], guests: ['Max guests', 'Maximum de personnes'],
  days: ['Days', 'Jours'], times: ['Start times', 'Heures de début'], timesHelp: ['Like 10:00, 14:00, or “any time”', 'Par ex. 10:00, 14:00, ou « any time »'],
  terms: ['The deal', 'L’entente'],
  termsList: [['We take the guest’s payment and keep 15%. No monthly fee, nothing up front.', 'Each week, we pay you the rest for visits that already happened, with a statement email.', 'Your own cancellation policy applies. If a guest cancels within it, we refund them and nothing is owed.', 'You can pause or leave any time. Paying partners are never moved up in our trip suggestions.'],
    ['Nous encaissons le paiement du client et gardons 15 %. Aucuns frais mensuels, rien à l’avance.', 'Chaque semaine, nous vous versons le reste pour les visites déjà faites, avec un courriel de relevé.', 'Votre propre politique d’annulation s’applique. Si un client annule dans ce délai, nous le remboursons et rien n’est dû.', 'Vous pouvez faire une pause ou quitter en tout temps. Les partenaires ne sont jamais avantagés dans nos suggestions.']],
  accept: ['I agree to the deal above', 'J’accepte l’entente ci-dessus'],
  fullDeal: ['Read the full partner agreement', 'Lire l’entente de partenariat complète'],
  pay: ['Getting paid', 'Recevoir vos paiements'],
  payHelp: ['We pay through Wise. We never ask for bank numbers here: tick below and Wise emails you a secure link to add them yourself.', 'Nous payons par Wise. Nous ne demandons jamais vos numéros bancaires ici : cochez ci-dessous et Wise vous enverra un lien sécurisé pour les ajouter vous-même.'],
  payEmail: ['Email for your payments', 'Courriel pour vos paiements'], payEmailHelp: ['Wise and our weekly statements go here.', 'Wise et nos relevés hebdomadaires y sont envoyés.'],
  wise: ['Send me the secure Wise request', 'Envoyez-moi la demande Wise sécurisée'],
  wiseSent: ['Wise request asked for. Watch for an email from Wise.', 'Demande Wise envoyée. Surveillez un courriel de Wise.'],
  pause: ['Pause bookings for now', 'Suspendre les réservations pour l’instant'],
  closed: ['Days you can’t take bookings', 'Jours sans réservations'],
  closedHelp: ['Holidays, private events or full days. One per line, like 2026-12-25, or a range like 2026-12-24 to 2027-01-02.', 'Congés, événements privés ou jours complets. Un par ligne, comme 2026-12-25, ou une période comme 2026-12-24 to 2027-01-02.'],
  save: ['Save', 'Enregistrer'], saved: ['Saved. Thank you!', 'Enregistré. Merci!'], back: ['Back to your page', 'Retour à votre page'],
};
const ERR = {
  email: ['That email doesn’t look right. Check it and save again.', 'Ce courriel ne semble pas valide. Vérifiez-le et enregistrez.'], email_needed: ['Add the email we should send your payments to.', 'Ajoutez le courriel où envoyer vos paiements.'],
  price: ['Type a price like 45 or 45.50.', 'Inscrivez un prix comme 45 ou 45,50.'], minutes: ['Length is in minutes, from 10 to 1440.', 'La durée est en minutes, de 10 à 1440.'],
  guests: ['Max guests is a number from 1 to 500.', 'Le maximum est un nombre de 1 à 500.'], days: ['Pick at least one day.', 'Choisissez au moins un jour.'],
  times: ['Start times look like 10:00, 14:00 (or type “any time”).', 'Les heures ressemblent à 10:00, 14:00 (ou « any time »).'],
  blocked: ['Write closed days like 2026-12-25, or 2026-12-24 to 2027-01-02 (up to a year each).', 'Écrivez les jours comme 2026-12-25, ou 2026-12-24 to 2027-01-02 (un an maximum).'],
  none: ['Add at least one thing visitors can book.', 'Ajoutez au moins une chose à réserver.'], terms: ['Tick “I agree” to turn on bookings.', 'Cochez « J’accepte » pour activer les réservations.'],
};
const DAY_LABEL = { mon: ['Mon', 'lun'], tue: ['Tue', 'mar'], wed: ['Wed', 'mer'], thu: ['Thu', 'jeu'], fri: ['Fri', 'ven'], sat: ['Sat', 'sam'], sun: ['Sun', 'dim'] };
const escapeHtml = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function renderPage({ venueName, offer, action, back, lang = 'en', notice = '', form = null, knownEmail = '', extraHtml = '' }) {
  const L = (k) => (Array.isArray(T[k]) ? T[k][lang === 'fr' ? 1 : 0] : k);
  const fr = lang === 'fr';
  const items = form ? null : (offer && offer.items) || [];
  const rows = Math.max(3, Math.min(MAX_ITEMS, (items ? items.length : 0) + 1));
  const val = (i, k) => (form ? form[`${k}${i}`] || '' : items && items[i] ? ({ name: items[i].name, price: (items[i].price_cents / 100).toFixed(2).replace(/\.00$/, ''), minutes: items[i].minutes, guests: items[i].guests, times: items[i].times }[k] ?? '') : '');
  const dayOn = (i, d) => (form ? form[`${d}${i}`] === 'on' : !!(items && items[i] && items[i].days.includes(d)));
  const row = (i) => `<fieldset class="gb-item"><legend>${i + 1}</legend>
    <label>${L('name')}<input name="name${i}" maxlength="80" value="${escapeHtml(val(i, 'name'))}"></label>
    <div class="gb-3"><label>${L('price')}<input name="price${i}" inputmode="decimal" value="${escapeHtml(val(i, 'price'))}"></label>
    <label>${L('minutes')}<input name="minutes${i}" inputmode="numeric" value="${escapeHtml(val(i, 'minutes'))}"></label>
    <label>${L('guests')}<input name="guests${i}" inputmode="numeric" value="${escapeHtml(val(i, 'guests'))}"></label></div>
    <div class="gb-days" role="group" aria-label="${L('days')}">${DAYS.map((d) => `<label class="gb-day"><input type="checkbox" name="${d}${i}"${dayOn(i, d) ? ' checked' : ''}><span>${DAY_LABEL[d][fr ? 1 : 0]}</span></label>`).join('')}</div>
    <label>${L('times')}<input name="times${i}" maxlength="60" placeholder="${escapeHtml(L('timesHelp'))}" value="${escapeHtml(val(i, 'times'))}"></label></fieldset>`;
  const accepted = offer && offer.terms_accepted_at && !form;
  const err = ERR[notice] ? ERR[notice][fr ? 1 : 0] : '';
  return `<!doctype html><html lang="${fr ? 'fr' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${escapeHtml(L('title'))}</title>
<style>:root{--ink:#1b303c;--mute:#5d6b70;--line:#e4dfd2;--bg:#f5f2ea;--card:#fffdf8;--good:#1a7a4c;--goods:#e1f3e8;--warn:#a8460f;--warns:#fbeadd}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Nunito,system-ui,sans-serif}main{max-width:620px;margin:0 auto;padding:18px 16px 48px}
h1{font-size:1.5rem;margin:6px 0}h2{font-size:1.1rem;margin:0 0 6px}.mute{color:var(--mute);font-size:.92rem;margin:0 0 10px}.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin:14px 0}
select{font:inherit;font-weight:600;padding:10px;border:1px solid var(--line);border-radius:9px;width:100%;min-height:44px;background:#fff}
textarea{font:inherit;font-weight:600;padding:9px 10px;border:1px solid var(--line);border-radius:9px;width:100%;min-height:88px;background:#fff}
label{display:flex;flex-direction:column;gap:3px;font-weight:700;font-size:.85rem;margin:6px 0}input:not([type=checkbox]){font:inherit;font-weight:600;padding:9px 10px;border:1px solid var(--line);border-radius:9px;min-height:44px;background:#fff;width:100%}
.gb-item{border:1px solid var(--line);border-radius:12px;padding:8px 12px 10px;margin:10px 0}.gb-item legend{font-weight:800;color:var(--mute);padding:0 4px}
.gb-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.gb-days{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 2px}
.gb-day{flex-direction:row;margin:0}.gb-day input{position:absolute;opacity:0}.gb-day span{display:inline-flex;align-items:center;justify-content:center;min-width:46px;min-height:44px;padding:8px 6px;border:1px solid var(--line);border-radius:99px;font-weight:800;font-size:.85rem;background:#fff}
.gb-day input:checked+span{background:var(--ink);color:#fff;border-color:var(--ink)}.gb-day input:focus-visible+span{outline:2px solid var(--ink);outline-offset:2px}
.gb-terms{margin:6px 0 10px;padding-left:20px}.gb-terms li{margin:4px 0}.gb-check{flex-direction:row;align-items:center;gap:10px;font-size:1rem;min-height:44px}.gb-check input{width:22px;height:22px}.gb-door{display:inline-block;margin-top:6px;font-weight:700}
button{width:100%;min-height:52px;border:0;border-radius:12px;background:var(--ink);color:#fff;font:800 1.05rem Nunito,system-ui,sans-serif;cursor:pointer}
.note{font-weight:800;padding:10px 14px;border-radius:12px;background:var(--goods);color:var(--good)}.note.bad{background:var(--warns);color:var(--warn)}a.back{display:inline-block;margin-top:14px;font-weight:800;color:var(--ink)}
.gb-tix{list-style:none;padding:0}.gb-tix li{margin:12px 0;padding:10px 0;border-top:1px solid var(--line)}.gb-link{background:none;border:0;color:#b4452f;text-decoration:underline;padding:6px 0;width:auto;min-height:44px;font:inherit}.gb-danger{background:#b4452f;margin-top:8px}
@media (max-width:420px){.gb-3{grid-template-columns:1fr 1fr}.gb-3 label:last-child{grid-column:1/-1}}</style></head><body><main>
<h1>${escapeHtml(L('title'))}</h1><p class="mute">${escapeHtml(venueName)}</p>
${notice === 'saved' ? `<p class="note">${escapeHtml(L('saved'))}</p>` : err ? `<p class="note bad">${escapeHtml(err)}</p>` : ''}
<p>${escapeHtml(L('intro'))}</p>
<form method="post" action="${escapeHtml(action)}">
<div class="card"><h2>${escapeHtml(L('what'))}</h2><p class="mute">${escapeHtml(L('whatHelp'))}</p>${Array.from({ length: rows }, (_, i) => row(i)).join('')}</div>
<div class="card"><h2>${escapeHtml(L('cancel'))}</h2><p class="mute">${escapeHtml(L('cancelHelp'))}</p><select name="cancel_hours" aria-label="${escapeHtml(L('cancel'))}">${CANCEL_HOURS.map((h, k) => { const cur = Number(form ? form.cancel_hours : (offer && offer.cancel_hours != null ? offer.cancel_hours : 48)); return `<option value="${h}"${cur === h ? ' selected' : ''}>${escapeHtml(L('cancelOpts')[k])}</option>`; }).join('')}</select></div>
<div class="card"><h2>${escapeHtml(L('closed'))}</h2><p class="mute">${escapeHtml(L('closedHelp'))}</p><textarea name="blocked" rows="3" aria-label="${escapeHtml(L('closed'))}">${escapeHtml(form ? form.blocked || '' : blockedText(offer && offer.blocked))}</textarea></div>
<div class="card"><h2>${escapeHtml(L('terms'))}</h2><ul class="gb-terms">${T.termsList[fr ? 1 : 0].map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul><p class="gb-more"><a href="${fr ? '/fr' : ''}/book-all/partners" target="_blank" rel="noopener">${escapeHtml(L('fullDeal'))}</a></p>
<label class="gb-check"><input type="checkbox" name="terms"${accepted || (form && form.terms === 'on') ? ' checked' : ''}>${escapeHtml(L('accept'))}</label></div>
<div class="card"><h2>${escapeHtml(L('pay'))}</h2><p class="mute">${escapeHtml(L('payHelp'))}</p>
<label class="gb-field">${escapeHtml(L('payEmail'))}<input type="email" name="payout_email" maxlength="120" autocomplete="email" value="${escapeHtml(form && form.payout_email != null ? form.payout_email : ((offer && offer.payout_email) || knownEmail || ''))}"></label><p class="mute">${escapeHtml(L('payEmailHelp'))}</p>
${offer && offer.wise_request ? `<p class="note">${escapeHtml(L('wiseSent'))}</p>` : `<label class="gb-check"><input type="checkbox" name="wise"${form && form.wise === 'on' ? ' checked' : ''}>${escapeHtml(L('wise'))}</label>`}
<label class="gb-check"><input type="checkbox" name="paused"${(form ? form.paused === 'on' : offer && offer.paused) ? ' checked' : ''}>${escapeHtml(L('pause'))}</label></div>
<button type="submit">${escapeHtml(L('save'))}</button></form>
${extraHtml}
<a class="back" href="${escapeHtml(back)}">← ${escapeHtml(L('back'))}</a></main></body></html>`;
}

const enabled = () => String(process.env.BOOK_ALL_PORTAL || '').toLowerCase() === 'on';

module.exports = { CANCEL_HOURS, createOffers, validate, renderPage, enabled, ensure, parseBlocked, openOn, MAX_ITEMS, TERMS_VERSION };
