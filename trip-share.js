'use strict';
// Share the trip (2026-12-04, idea 7 of the repeat-booking list): a trip people liked spreads to their friends, and a friend
// can start their own trip from it in one tap.
//
// 1. "Plan a trip like this": the shared trip page (/my-trip?stops=…) offers Build My Trip with the same places pinned
//    into the same days and times of day (/trip?q=…&days=…&pin=…), so the friend sees the plan right away, picks their
//    own dates and can book it. Only venue ids, day numbers and times go in the link (the planner's own link format).
// 2. "Share this day": a booked Book All day gives a link to the same public shared trip page with just its places
//    (/my-trip?stops=venue:…&days=…). Never a booking code, a name, an email or any of the guest's secret links.

// The planner's parts of a day (trip-planner-v3-page.js t3StateToQuery KEY), in order.
const PARTS = ['early', 'morning', 'midday', 'afternoon', 'late', 'evening', 'night'];
const ORDER = ['morning', 'midday', 'afternoon', 'evening', 'night', 'late']; // when a stop has no time: its place in the day
const MAX_PINS = 28;
const MAX_DAYS = 7;
// The part of the day for a time (minutes after midnight).
function partFor(min) {
  if (!Number.isInteger(min) || min < 0) return null;
  if (min < 660) return 'morning';
  if (min < 810) return 'midday';
  if (min < 960) return 'afternoon';
  if (min < 1080) return 'late';
  if (min < 1260) return 'evening';
  return 'night';
}

// stops: [{ id, day, time }] (venues only; day 1–7; time in minutes or null) -> 'day-part:id,…' with no slot used twice.
function pinParam(stops) {
  const used = new Set(); const out = []; const nth = {};
  for (const s of stops || []) {
    const id = Number(s.id), day = Number(s.day) || 1;
    if (!Number.isInteger(id) || id < 1 || id >= 1e9 || day < 1 || day > MAX_DAYS || out.length >= MAX_PINS) continue;
    nth[day] = (nth[day] || 0) + 1;
    let part = partFor(s.time) || ORDER[Math.min(nth[day] - 1, ORDER.length - 1)];
    // Taken already: the next free part later in the day, then earlier.
    if (used.has(`${day}-${part}`)) part = [...PARTS.slice(PARTS.indexOf(part) + 1), ...PARTS.slice(0, PARTS.indexOf(part)).reverse()].find((p) => p !== 'early' && !used.has(`${day}-${p}`)) || null;
    if (!part) continue;
    used.add(`${day}-${part}`); out.push(`${day}-${part}:${id}`);
  }
  // In day and part order, so the same trip is always the same link.
  return out.sort((a, b) => (Number(a[0]) - Number(b[0])) || (PARTS.indexOf(a.slice(2).split(':')[0]) - PARTS.indexOf(b.slice(2).split(':')[0]))).join(',');
}

// The request sentence the planner starts from ("A day in Kelowna" / "3 days in Penticton").
function requestText(days, town, fr) {
  const where = town || (fr ? 'l’Okanagan' : 'the Okanagan');
  if (fr) return days > 1 ? `${days} jours à ${where}` : `Une journée à ${where}`;
  return days > 1 ? `${days} days in ${where}` : `A day in ${where}`;
}

// "Plan a trip like this": stops [{ id, day, time }], town of the trip. '' when there is nothing to pin.
function likeThisUrl(stops, { town = '', fr = false, base = '' } = {}) {
  const pin = pinParam(stops);
  if (!pin) return '';
  const days = Math.max(...pin.split(',').map((p) => Number(p[0])));
  return `${base}${fr ? '/fr' : ''}/trip?q=${encodeURIComponent(requestText(days, town, fr))}${days > 1 ? `&days=${days}` : ''}&pin=${encodeURIComponent(pin).replace(/%2C/g, ',').replace(/%3A/g, ':')}`;
}

// The stops of a shared trip link (refs/days/times as the /my-trip page reads them) -> [{ id, day, time }] for venues.
function stopsFromShare(refs, days, times) {
  return (refs || []).map((r, i) => { const m = /^venue:([1-9][0-9]*)$/.exec(r); return m ? { id: Number(m[1]), day: days[i] > 0 ? days[i] : 1, time: times && Number.isInteger(times[i]) ? times[i] : null } : null; }).filter(Boolean);
}

// "Share this day" for a booked Book All day (cancelInfo shape): its places that are still booked, once each, as a
// public shared trip. Event tickets go in as the place only (the shared page never shows a ticket). '' if none.
function dayShareUrl(base, info, fr = false) {
  if (!info || !Array.isArray(info.stops)) return '';
  const seen = new Set();
  const ids = info.stops.filter((s) => !s.cancelled && Number(s.id) > 0 && !seen.has(s.id) && seen.add(s.id)).map((s) => Number(s.id)).slice(0, 20);
  if (!ids.length) return '';
  const t = ids.map((id) => { const st = info.stops.find((s) => Number(s.id) === id && !s.cancelled); const m = st && /^(\d{1,2}):(\d{2})$/.exec(String(st.time || '')); return m ? String(Number(m[1]) * 60 + Number(m[2])) : ''; });
  return `${base}${fr ? '/fr' : ''}/my-trip?stops=${ids.map((id) => `venue:${id}`).join(',')}&days=${ids.map(() => 1).join(',')}${t.some(Boolean) ? `&t=${t.join(',')}` : ''}`;
}

const T = {
  en: { share: 'Share this day', copied: 'Link copied', like: 'Plan a trip like this', own: 'Plan your own trip in one sentence', email: 'Share your day with friends' },
  fr: { share: 'Partager cette journée', copied: 'Lien copié', like: 'Planifier un voyage comme celui-ci', own: 'Planifiez votre propre voyage en une phrase', email: 'Partagez votre journée avec vos amis' },
};
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// A "Share this day" button: the phone's share sheet, else copy the link. `cls` is the page's own button class.
function shareButton(url, { fr = false, cls = 'b g' } = {}) {
  if (!url) return '';
  const L = fr ? T.fr : T.en;
  return `<button type="button" class="${esc(cls)}" data-roam-share="${esc(url)}">${esc(L.share)}</button>`;
}
// One small script per page for every share button on it (absolute link from a relative one).
function shareScript(fr = false) {
  const L = fr ? T.fr : T.en;
  return `<script>(function(){Array.prototype.forEach.call(document.querySelectorAll('[data-roam-share]'),function(b){b.onclick=function(){var u=b.getAttribute('data-roam-share');if(u.charAt(0)==='/')u=location.origin+u;if(navigator.share){navigator.share({url:u}).catch(function(){});return}try{navigator.clipboard.writeText(u).then(function(){b.textContent=${JSON.stringify(L.copied)}},function(){prompt('',u)})}catch(e){prompt('',u)}}})})();</script>`;
}

module.exports = { partFor, pinParam, requestText, likeThisUrl, stopsFromShare, dayShareUrl, shareButton, shareScript, T, PARTS };
