'use strict';
// "Book it again" (2026-12-04): one page that reopens a past booking ready to pay. A Book All day lists the same places
// with the Book All checkout right under them (pick a date, pay); a hotel stay shows the same hotel's live rooms for
// new dates. Reached from My bookings, the rating page and the "How was it?" email: /trip/again?b=<key> or ?h=<ref>.
// Keys are the guest's own secrets (never the door code). Ticketed event stops are left out: those dates have passed.

const ORDER_RE = /^[a-f0-9]{48}$/;
const HOTEL_RE = /^RB[0-9a-f]{18}$/;
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ymd = (ms) => new Date(ms).toISOString().slice(0, 10);
const dayMs = (d) => Date.parse(`${d}T12:00:00Z`);

// The new dates for a hotel stay: the same weekday and length, at least a week from today.
function nextDates(arrive, leave, now = Date.now()) {
  const nights = Math.max(1, Math.round((dayMs(leave) - dayMs(arrive)) / 864e5));
  const want = new Date(dayMs(arrive)).getUTCDay();
  let t = dayMs(ymd(now - 8 * 3600e3)) + 7 * 864e5;
  while (new Date(t).getUTCDay() !== want) t += 864e5;
  return { arrive: ymd(t), leave: ymd(t + nights * 864e5), nights };
}

// What to rebook: { kind: 'day', places: [{ id, name }] } or { kind: 'hotel', stay: { id, name, adults, rooms, kidAges } }.
function lookup(db, query, deps) {
  const b = String(query.b || ''), h = String(query.h || '');
  if (ORDER_RE.test(b)) {
    const o = deps.orderInfo(b);
    if (!o) return null;
    const seen = new Set();
    const places = o.stops.filter((s) => s.id > 0 && !s.ticketId && !s.ticket && !seen.has(s.id) && seen.add(s.id)).map((s) => ({ id: s.id, name: s.name }));
    return places.length ? { kind: 'day', key: b, lang: o.lang, guests: o.guests, places } : null;
  }
  if (HOTEL_RE.test(h)) {
    const r = deps.hotelRow(h);
    if (!r || !['booked', 'cancelled'].includes(r.status)) return null;
    return { kind: 'hotel', key: h, lang: r.lang === 'fr' ? 'fr' : 'en', stay: { id: r.venue_id, name: r.hotel_name, adults: r.adults, rooms: r.rooms, kids: r.kids, arrive: r.arrive, leave: r.leave } };
  }
  return null;
}

const T = {
  en: { title: 'Book it again', day: 'Same places, new date. Pick a day below and book them all in one go.', stay: 'Same hotel, new dates.', arrive: 'Arrive', leave: 'Leave', adults: 'Adults', rooms: 'Rooms', see: 'See rooms', page: 'The hotel’s page',
    none: 'This link has expired.', plan: 'Plan a trip', mine: 'All my bookings', off: 'Booking isn’t open for these places right now. Their pages:', bad: 'Pick a leave date after the arrive date.' },
  fr: { title: 'Réserver à nouveau', day: 'Les mêmes endroits, une nouvelle date. Choisissez un jour ci-dessous et réservez tout d’un coup.', stay: 'Le même hôtel, de nouvelles dates.', arrive: 'Arrivée', leave: 'Départ', adults: 'Adultes', rooms: 'Chambres', see: 'Voir les chambres', page: 'La page de l’hôtel',
    none: 'Ce lien a expiré.', plan: 'Planifier un voyage', mine: 'Toutes mes réservations', off: 'La réservation n’est pas ouverte pour ces endroits en ce moment. Leurs pages :', bad: 'Choisissez un départ après l’arrivée.' },
};

// opts: { fr, brand, bookAll: Book All client script or '', hotel: hotel client script or '', link(id) -> place page or null, now }
function page(info, { fr = false, brand = 'Okanagan Roam', bookAll = '', hotel = '', link = () => null, now = Date.now() } = {}) {
  const L = fr ? T.fr : T.en; const P = fr ? '/fr' : '';
  const head = `<!doctype html><html lang="${fr ? 'fr' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(L.title)} · ${esc(brand)}</title><style>
body{margin:0;font:16px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;color:#1b303c;background:#f7f4ec}main{max-width:560px;margin:0 auto;padding:22px 16px 40px}h1{font-size:1.5rem;margin:0 0 4px}.sub{color:#5b6b73;margin:0 0 14px}
.v4-days{list-style:none;margin:0;padding:0;background:#fff;border:2px solid #1b303c;border-radius:16px}.v4-days li{padding:12px 16px;border-bottom:1px solid #e4dfd2;font-weight:700}.v4-days li:last-child{border-bottom:0}
.stay{background:#fff;border:2px solid #1b303c;border-radius:16px;padding:14px 16px}.row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}.row>label{min-width:0}.row input{-webkit-appearance:none;appearance:none}.row label{font-size:.85rem;font-weight:700}.row input,.row select{display:block;width:100%;min-width:0;max-width:100%;background:#fff;color:#1b303c;box-sizing:border-box;padding:10px;border:2px solid #9aa5aa;border-radius:10px;font:inherit;margin-top:4px}
.t3-btn,.b{display:block;width:100%;box-sizing:border-box;text-align:center;padding:12px;border:2px solid #1b303c;border-radius:10px;background:#1b303c;color:#fff;font:inherit;font-weight:700;text-decoration:none;cursor:pointer;margin:12px 0 0}.t3-book-link,.b.g{display:block;width:100%;box-sizing:border-box;text-align:center;padding:10px;border:2px solid #1b303c;border-radius:10px;background:#fff;color:#1b303c;font:inherit;font-weight:700;cursor:pointer;margin:8px 0 0;text-decoration:none}
.rh-box{margin-top:12px}.rh-off{display:flex;gap:10px;padding:10px 0;border-bottom:1px solid #e4dfd2}.rh-off small{display:block;color:#5d6b70}.rh-small{font-size:.85rem;color:#5b6b73}.rh-warn{color:#a33a2a}.rh-form input{display:block;width:100%;box-sizing:border-box;padding:10px;border:2px solid #9aa5aa;border-radius:10px;font:inherit;margin:4px 0 8px}.rh-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
a{color:#1b303c}</style></head><body><main>`;
  const tail = `<a class="b g" href="${P}/trip/bookings">${esc(L.mine)}</a></main>`;
  if (!info) return `${head}<h1>${esc(L.title)}</h1><p>${esc(L.none)}</p><a class="b" href="${P}/trip">${esc(L.plan)}</a>${tail}</body></html>`;
  if (info.kind === 'day') {
    const list = `<ul class="v4-days">${info.places.map((p) => `<li data-venue-id="${Number(p.id)}">${esc(p.name)}</li>`).join('')}</ul>`;
    if (!bookAll) {
      const links = info.places.map((p) => ({ name: p.name, url: link(p.id) })).filter((x) => x.url);
      return `${head}<h1>${esc(L.title)}</h1><p class="sub">${esc(L.off)}</p><ul>${links.map((x) => `<li><a href="${esc(x.url)}">${esc(x.name)}</a></li>`).join('')}</ul><a class="b" href="${P}/trip">${esc(L.plan)}</a>${tail}</body></html>`;
    }
    // Book All reads the places from #t3Result .v4-days [data-venue-id] and draws its card right under the list.
    return `${head}<h1>${esc(L.title)}</h1><p class="sub">${esc(L.day)}</p><div id="t3Result">${list}</div>${tail}${bookAll}</body></html>`;
  }
  const s = info.stay; const d = nextDates(s.arrive, s.leave, now);
  if (!hotel) {
    const url = link(s.id);
    return `${head}<h1>${esc(L.title)}</h1><p class="sub">${esc(L.off)}</p>${url ? `<ul><li><a href="${esc(url)}">${esc(s.name)}</a></li></ul>` : ''}<a class="b" href="${P}/trip">${esc(L.plan)}</a>${tail}</body></html>`;
  }
  const opt = (n, sel) => `<option${n === sel ? ' selected' : ''}>${n}</option>`;
  const min = ymd(Date.now() - 8 * 3600e3 + 864e5);
  return `${head}<h1>${esc(L.title)}</h1><p class="sub">${esc(L.stay)}</p><div class="stay"><b>${esc(s.name)}</b>
<div class="row" style="margin-top:10px"><label>${esc(L.arrive)}<input type="date" id="agA" min="${min}" value="${d.arrive}"></label><label>${esc(L.leave)}<input type="date" id="agL" min="${min}" value="${d.leave}"></label>
<label>${esc(L.adults)}<select id="agN">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => opt(n, Math.min(8, Math.max(1, s.adults || 2)))).join('')}</select></label><label>${esc(L.rooms)}<select id="agR">${[1, 2, 3, 4].map((n) => opt(n, Math.min(4, Math.max(1, s.rooms || 1)))).join('')}</select></label></div>
<button type="button" class="b" id="agGo">${esc(L.see)}</button><p class="rh-warn" id="agBad" hidden>${esc(L.bad)}</p><div id="agBox"></div>${link(s.id) ? `<a class="b g" href="${esc(link(s.id))}">${esc(L.page)}</a>` : ''}</div>${tail}${hotel}
<script>(function(){var go=document.getElementById('agGo'),box=document.getElementById('agBox');
function show(){var a=document.getElementById('agA').value,l=document.getElementById('agL').value,bad=document.getElementById('agBad');if(!a||!l||l<=a){bad.hidden=false;return}bad.hidden=true;
if(!window.roamHotel)return;box.innerHTML=window.roamHotel.box({stayId:${Number(s.id)},arrive:a,leave:l,adults:Number(document.getElementById('agN').value),kidAges:[],rooms:Number(document.getElementById('agR').value)},${fr ? 'true' : 'false'})}
go.onclick=show;show()})();</script></body></html>`;
}

const againUrl = (base, key, fr = false) => (ORDER_RE.test(key) ? `${base}${fr ? '/fr' : ''}/trip/again?b=${key}` : HOTEL_RE.test(key) ? `${base}${fr ? '/fr' : ''}/trip/again?h=${key}` : '');

module.exports = { nextDates, lookup, page, againUrl, T };
