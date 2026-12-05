'use strict';
// "My bookings" (2026-12-04): one page for everything a guest booked with us, hotel stays and Book All days together,
// in date order, with the address, directions, tickets, calendar buttons, booking codes and each booking's own
// see-or-cancel link.
//
// The page is /trip/bookings?h=<hotel refs>&b=<Book All cancel secrets>. Both keys are the same secrets the guest's
// own confirmation links already carry (the hotel "see or cancel" link and the Book All cancel link), so the combined
// link opens nothing a single booking link doesn't. The ticket/door code is NOT accepted here: venues see that one at
// the door, and it must never lead to a cancel button.
//
// With no keys, the page reads the bookings saved on this phone (localStorage) and reloads itself with them; with keys,
// it saves them, so a link opened on a second phone works there from then on.

const tripShare = require('./trip-share');
const HOTEL_RE = /^RB[0-9a-f]{18}$/;
const ORDER_RE = /^[a-f0-9]{48}$/;
const MAX = 12;

const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const list = (v, re) => [...new Set(String(Array.isArray(v) ? v.join(',') : v || '').split(',').map((s) => s.trim()).filter((s) => re.test(s)))].slice(0, MAX);

function parseKeys(query = {}) {
  return { hotels: list(query.h, HOTEL_RE), orders: list(query.b, ORDER_RE) };
}
function linkFor(keys, fr = false) {
  const q = [];
  if (keys.hotels && keys.hotels.length) q.push(`h=${keys.hotels.join(',')}`);
  if (keys.orders && keys.orders.length) q.push(`b=${keys.orders.join(',')}`);
  return `${fr ? '/fr' : ''}/trip/bookings${q.length ? `?${q.join('&')}` : ''}`;
}

function niceDate(d, fr) {
  try { return new Date(`${d}T12:00:00Z`).toLocaleDateString(fr ? 'fr-CA' : 'en-CA', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }); } catch (e) { return d; }
}
function directions(v) {
  if (!v) return '';
  const dest = v.lat != null && v.lng != null && Number.isFinite(Number(v.lat)) && Number.isFinite(Number(v.lng)) ? `${Number(v.lat)},${Number(v.lng)}` : [v.name, v.address].filter(Boolean).join(', ');
  return dest ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}` : '';
}

// venue(id) -> { name, address, lat, lng } | null; hotelRow(ref) -> hotel_bookings row | null; orderInfo(token) -> Book All
// cancelInfo(); shortCode(row) / canCancel(row) / freeCancelText(gmt, fr) from hotel-book.js; calendar(door) -> buttons html.
function collect(keys, deps) {
  const items = [];
  for (const ref of keys.hotels) {
    const r = deps.hotelRow(ref);
    if (!r || !['booked', 'cancelling', 'cancelled'].includes(r.status)) continue;
    const v = deps.venue(r.venue_id);
    items.push({ kind: 'hotel', date: r.arrive, end: r.leave, ref, row: r, venue: v });
  }
  for (const token of keys.orders) {
    const o = deps.orderInfo(token);
    if (!o) continue;
    items.push({ kind: 'day', date: o.date, token, order: o, stops: o.stops.map((s) => ({ ...s, venue: s.id > 0 ? deps.venue(s.id) : null })) });
  }
  // Date order; on the same day the hotel (where you sleep) comes after the day's plans.
  return items.sort((a, b) => (a.date === b.date ? (a.kind === 'hotel') - (b.kind === 'hotel') : a.date < b.date ? -1 : 1));
}

const T = {
  en: { title: 'My bookings', lead: 'Everything you booked, in one place.', none: 'No bookings on this phone yet.', plan: 'Plan a trip', back: 'Back to my trip',
    copy: 'Copy my bookings link', copied: 'Link copied', keep: 'This link is your key: anyone with it can see and cancel these bookings.', stay: 'Stay', day: 'Booked day',
    nights: (n) => `${n} night${n === 1 ? '' : 's'}`, code: 'Booking code', hotelConf: 'Hotel confirmation', directions: 'Directions', tickets: 'My tickets',
    manageHotel: 'See or cancel', manageDay: 'See or cancel', again: 'Book again', cancelled: 'Cancelled', freeUntil: 'Free cancellation until', nonref: 'Non-refundable',
    people: (n) => `${n} ${n === 1 ? 'person' : 'people'}`, tix: (n) => `${n} ticket${n === 1 ? '' : 's'}`, checkin: 'Check in', checkout: 'Check out', test: 'Test booking' },
  fr: { title: 'Mes réservations', lead: 'Tout ce que vous avez réservé, au même endroit.', none: 'Aucune réservation sur ce téléphone pour l’instant.', plan: 'Planifier un voyage', back: 'Retour à mon voyage',
    copy: 'Copier le lien de mes réservations', copied: 'Lien copié', keep: 'Ce lien est votre clé : toute personne qui l’a peut voir et annuler ces réservations.', stay: 'Séjour', day: 'Journée réservée',
    nights: (n) => `${n} nuit${n > 1 ? 's' : ''}`, code: 'Code de réservation', hotelConf: 'Confirmation de l’hôtel', directions: 'Itinéraire', tickets: 'Mes billets',
    manageHotel: 'Voir ou annuler', manageDay: 'Voir ou annuler', again: 'Réserver à nouveau', cancelled: 'Annulé', freeUntil: 'Annulation gratuite jusqu’au', nonref: 'Non remboursable',
    people: (n) => `${n} personne${n > 1 ? 's' : ''}`, tix: (n) => `${n} billet${n > 1 ? 's' : ''}`, checkin: 'Arrivée', checkout: 'Départ', test: 'Réservation test' },
};
const nightsOf = (a, b) => Math.max(1, Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5));

function hotelCard(it, L, fr, deps) {
  const r = it.row; const v = it.venue; const dir = directions(v || { name: r.hotel_name });
  const cancelled = r.status === 'cancelled';
  const policy = cancelled ? `<span class="bad">${esc(L.cancelled)}</span>`
    : r.refundable && r.free_cancel_until && deps.canCancel(r) ? `<span class="ok">${esc(L.freeUntil)} ${esc(deps.freeCancelText(r.free_cancel_until, fr))}</span>`
      : r.refundable ? '' : `<span>${esc(L.nonref)}</span>`;
  return `<article class="bk${cancelled ? ' gone' : ''}"><p class="when">${esc(niceDate(r.arrive, fr))} → ${esc(niceDate(r.leave, fr))} · ${esc(L.nights(nightsOf(r.arrive, r.leave)))}</p>
<h2><span class="tag">${esc(L.stay)}</span> ${esc(r.hotel_name)}</h2>
${r.room ? `<p>${esc(r.room)}</p>` : ''}${v && v.address ? `<p class="muted">${esc(v.address)}</p>` : ''}
<p>${esc(L.code)}: <b>${esc(deps.shortCode(r))}</b>${r.confirmation ? ` · ${esc(L.hotelConf)}: <b>${esc(r.confirmation)}</b>` : ''}${r.sandbox ? ` · <span class="muted">${esc(L.test)}</span>` : ''}</p>
${policy ? `<p class="small">${policy}</p>` : ''}
<p class="btns">${!cancelled && dir ? `<a class="b" href="${esc(dir)}" target="_blank" rel="noopener">${esc(L.directions)}</a>` : ''}<a class="b" href="/trip/hotel/done?ref=${esc(it.ref)}">${esc(L.manageHotel)}</a><a class="b" href="${fr ? '/fr' : ''}/trip/again?h=${esc(it.ref)}">${esc(L.again)}</a></p></article>`;
}
function dayCard(it, L, fr, deps) {
  const o = it.order; const live = it.stops.filter((s) => !s.cancelled);
  const stops = it.stops.map((s) => {
    const dir = s.cancelled ? '' : directions(s.venue);
    const who = s.ticket ? L.tix(s.qty || o.guests) : L.people(o.guests);
    return `<li${s.cancelled ? ' class="gone"' : ''}><b>${esc(s.name)}</b>${s.ticket && s.time ? ` · ${esc(s.time)}` : ''}<br><span>${esc(s.item)}, ${esc(who)}</span>${s.cancelled ? ` <span class="bad">${esc(L.cancelled)}</span>` : ''}${s.venue && s.venue.address ? `<br><span class="muted">${esc(s.venue.address)}</span>` : ''}${dir ? `<br><a class="dir" href="${esc(dir)}" target="_blank" rel="noopener">${esc(L.directions)} →</a>` : ''}</li>`;
  }).join('');
  const tickets = live.some((s) => s.ticketId) ? `<a class="b" href="/t/${esc(o.door)}">${esc(L.tickets)}</a>` : '';
  return `<article class="bk${live.length ? '' : ' gone'}"><p class="when">${esc(niceDate(o.date, fr))}</p>
<h2><span class="tag">${esc(L.day)}</span> ${esc(L.code)} ${esc(o.code)}</h2><ul>${stops}</ul>
${live.length ? deps.calendar(o.door) : ''}<p class="btns">${tickets}<a class="b" href="/book-all/cancel/${esc(it.token)}">${esc(L.manageDay)}</a>${live.length ? tripShare.shareButton(tripShare.dayShareUrl('', { stops: it.stops }, fr), { fr, cls: 'b' }) : ''}${it.stops.some((s) => s.id > 0 && !s.ticket && !s.ticketId) ? `<a class="b" href="${fr ? '/fr' : ''}/trip/again?b=${esc(it.token)}">${esc(L.again)}</a>` : ''}</p></article>`;
}

// The phone keeps the keys in three places: the hotel sheet's booked list, Book All's paid list, and this page's own list.
function phoneScript(keys, fr) {
  return `<script>(function(){var H=/^RB[0-9a-f]{18}$/,B=/^[a-f0-9]{48}$/,url=${JSON.stringify(keys)};
function rd(k){try{var a=JSON.parse(localStorage.getItem(k)||'null');return a}catch(e){return null}}
var h=[],b=[];function add(a,v,re){if(re.test(v||'')&&a.indexOf(v)<0)a.push(v)}
url.hotels.forEach(function(v){add(h,v,H)});url.orders.forEach(function(v){add(b,v,B)});
(rd('roam:hotel:paid')||[]).forEach(function(p){if(p&&p.status!=='failed')add(h,p.ref,H)});
(rd('roam:bookall:paid')||[]).forEach(function(p){if(p)add(b,p.manage,B)});
var s=rd('roam:bookings')||{};(s.h||[]).forEach(function(v){add(h,v,H)});(s.b||[]).forEach(function(v){add(b,v,B)});
h=h.slice(-${MAX});b=b.slice(-${MAX});try{localStorage.setItem('roam:bookings',JSON.stringify({h:h,b:b}))}catch(e){}
if(h.length+b.length>url.hotels.length+url.orders.length){var q=[];if(h.length)q.push('h='+h.join(','));if(b.length)q.push('b='+b.join(','));location.replace(location.pathname+'?'+q.join('&'));return}
var c=document.getElementById('bkCopy');if(c)c.onclick=function(){var u=location.href;var done=function(){c.textContent=${JSON.stringify(fr ? T.fr.copied : T.en.copied)}};
if(navigator.share&&/Mobi|Android|iPhone/i.test(navigator.userAgent)){navigator.share({title:document.title,url:u}).catch(function(){})}else if(navigator.clipboard){navigator.clipboard.writeText(u).then(done,function(){prompt('',u)})}else prompt('',u)};
})();</script>`;
}

function page(items, keys, { fr = false, brand = 'Okanagan Roam', deps } = {}) {
  const L = fr ? T.fr : T.en;
  const body = items.length ? items.map((it) => (it.kind === 'hotel' ? hotelCard(it, L, fr, deps) : dayCard(it, L, fr, deps))).join('')
    : `<p class="empty">${esc(L.none)}</p><p class="btns"><a class="b main" href="${fr ? '/fr' : ''}/trip">${esc(L.plan)}</a></p>`;
  return `<!doctype html><html lang="${fr ? 'fr' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(L.title)} · ${esc(brand)}</title><style>
body{margin:0;font:16px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;color:#1b303c;background:#f7f4ec}main{max-width:560px;margin:0 auto;padding:18px 16px 40px}
h1{font-size:1.5rem;margin:0 0 2px}.lead{margin:0 0 14px;color:#5b6b73}.bk{background:#fff;border:2px solid #1b303c;border-radius:16px;padding:14px 16px;margin:0 0 14px}
.bk.gone{opacity:.6;border-color:#9aa5aa}.when{margin:0;font-weight:800;color:#2f6b4f}.when::first-letter{text-transform:uppercase}.bk h2{font-size:1.15rem;margin:2px 0 6px}.tag{display:inline-block;font-size:.72rem;font-weight:800;text-transform:uppercase;letter-spacing:.04em;background:#1b303c;color:#fff;border-radius:6px;padding:2px 6px;vertical-align:2px}
.bk p{margin:0 0 6px}.bk ul{list-style:none;margin:0 0 8px;padding:0}.bk li{padding:8px 0;border-bottom:1px solid #e4dfd2}.bk li.gone{opacity:.6}.muted{color:#5b6b73}.small{font-size:.9rem}.ok{color:#2f6b4f}.bad{color:#a33a2a;font-weight:700}
.dir{color:#1b303c;font-weight:700}.btns,.cal{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0 0}.b,.calb{flex:1;min-width:130px;text-align:center;padding:12px;border:2px solid #1b303c;border-radius:10px;color:#1b303c;font-weight:700;text-decoration:none;background:#fff;font:inherit;font-weight:700;cursor:pointer}
.b.main{background:#1b303c;color:#fff}.keep{font-size:.85rem;color:#5b6b73;margin:6px 0 0}.empty{margin:20px 0}
</style></head><body><main><h1>${esc(L.title)}</h1><p class="lead">${esc(L.lead)}</p>${body}
${items.length ? `<p class="btns"><button type="button" class="b" id="bkCopy">${esc(L.copy)}</button><a class="b" href="${fr ? '/fr' : ''}/trip">${esc(L.back)}</a></p><p class="keep">${esc(L.keep)}</p>` : ''}
</main>${phoneScript(keys, fr)}${items.some((it) => it.kind !== 'hotel') ? tripShare.shareScript(fr) : ''}</body></html>`;
}

// The shared guest details (2026-12-04): name and email asked once per phone, then filled in on every booking form.
const GUEST_KEY = 'roam:guest';

module.exports = { parseKeys, linkFor, collect, page, directions, HOTEL_RE, ORDER_RE, GUEST_KEY, T };
