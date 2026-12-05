'use strict';
// "How was it?" (2026-12-04): the morning after a Book All day or a hotel checkout, one email with one-tap rating links,
// a link to add a photo or tip on each place's page (the moderated visitor tips), and a "plan your next-season trip"
// link. The rating page (/trip/rate) saves the rating and an optional note; a low rating or any note is forwarded to
// the site inbox so Dayton can follow up.
//
// Keys are the guest's own secrets: the Book All cancel key (48 hex) or the hotel ref (RB + 18 hex), the same ones in
// their confirmation emails. Never the ticket/door code.

const ORDER_RE = /^[a-f0-9]{48}$/;
const HOTEL_RE = /^RB[0-9a-f]{18}$/;
const validKey = (k) => ORDER_RE.test(String(k || '')) || HOTEL_RE.test(String(k || ''));
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function ensure(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS trip_ratings (key TEXT PRIMARY KEY, kind TEXT NOT NULL, title TEXT, visit_date TEXT,
    stars INTEGER NOT NULL, note TEXT, lang TEXT NOT NULL DEFAULT 'en', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, told TEXT)`);
}

// Next season, from the visit month: a winter or spring trip comes back in summer, summer in fall, fall in winter.
function nextSeason(date) {
  const m = Number(String(date || '').slice(5, 7)) || 1;
  return m <= 5 && m >= 3 ? 'summer' : (m === 12 || m <= 2) ? 'summer' : m <= 8 ? 'fall' : 'winter';
}
const SEASON = { en: { summer: 'summer', fall: 'fall', winter: 'winter' }, fr: { summer: 'd’été', fall: 'd’automne', winter: 'd’hiver' } };
// "A summer weekend in Kelowna" -> the planner link, which reads ?q= as the trip request.
function nextTrip(base, date, town, fr = false) {
  const s = nextSeason(date);
  const ask = fr ? `Une fin de semaine ${SEASON.fr[s]}${town ? ` à ${town}` : ''}` : `A ${SEASON.en[s]} weekend${town ? ` in ${town}` : ''}`;
  return { label: ask, url: `${base}${fr ? '/fr' : ''}/trip?q=${encodeURIComponent(ask)}` };
}
const rateUrl = (base, key, stars, fr = false) => `${base}${fr ? '/fr' : ''}/trip/rate?k=${key}&s=${stars}`;

// The one-tap block for the emails: three choices (the page lets them pick any of 1-5 after).
function rateLines(base, key, fr) {
  return fr ? [`Comment c’était? Un clic suffit :`, `  J’ai adoré : ${rateUrl(base, key, 5, true)}`, `  C’était bien : ${rateUrl(base, key, 4, true)}`, `  Pas terrible : ${rateUrl(base, key, 2, true)}`]
    : [`How was it? One tap:`, `  Loved it: ${rateUrl(base, key, 5)}`, `  It was good: ${rateUrl(base, key, 4)}`, `  Not great: ${rateUrl(base, key, 2)}`];
}

// The hotel's thank-you, the morning after checkout. venue: { name, address, lat, lng }, link: its page (or '').
function hotelThanksEmail(row, { brand = 'Okanagan Roam', contact = 'info@okanaganroam.com', base = '', link = '', town = '' } = {}) {
  const fr = row.lang === 'fr';
  const next = base ? nextTrip(base, row.arrive, town, fr) : null;
  const lines = fr ? [`Bonjour ${row.first_name},`, '', `Merci d’avoir réservé votre séjour au ${row.hotel_name} avec nous.`, '',
    ...(base ? [...rateLines(base, row.ref, true), ''] : []),
    ...(link ? [`Une photo ou un conseil aide le prochain visiteur : ${link}`, ''] : []),
    ...(next ? [`Vous revenez? Planifiez « ${next.label} » : ${next.url}`, ''] : []),
    ...(base ? [`Réserver le même hôtel à nouveau : ${require('./trip-again').againUrl(base, row.ref, true)}`, ''] : []),
    `Un problème? Répondez à ce courriel ou écrivez à ${contact}.`, '', `Merci,`, brand]
    : [`Hi ${row.first_name},`, '', `Thanks for booking your stay at ${row.hotel_name} with us.`, '',
      ...(base ? [...rateLines(base, row.ref, false), ''] : []),
      ...(link ? [`A photo or tip helps the next visitor: ${link}`, ''] : []),
      ...(next ? [`Coming back? Plan "${next.label}": ${next.url}`, ''] : []),
      ...(base ? [`Book the same hotel again: ${require('./trip-again').againUrl(base, row.ref, false)}`, ''] : []),
      `Something go wrong? Reply to this email or write to ${contact}.`, '', `Thanks,`, brand];
  return { subject: fr ? `Comment était votre séjour au ${row.hotel_name}?` : `How was your stay at ${row.hotel_name}?`, text: lines.join('\n') };
}
const yesterdayPacific = (now = Date.now()) => new Date(now - 8 * 3600e3 - 864e5).toISOString().slice(0, 10);
// venue(id) -> { name, region } | null; link(id, lang) -> page url | null; town(region) -> label
async function sendHotelThanks(db, send, { now = Date.now(), brand = 'Okanagan Roam', contact = 'info@okanaganroam.com', base = '', venue = () => null, link = () => null, town = (r) => r || '', testInbox = '' } = {}) {
  if (!send) return 0;
  require('./hotel-book').ensure(db);
  db.exec('CREATE TABLE IF NOT EXISTS hotel_emails (ref TEXT PRIMARY KEY, sent_to TEXT, status TEXT, at TEXT)');
  const live = process.env.BOOK_ALL_LIVE === 'on', inbox = String(process.env.BOOK_ALL_EMAIL_TEST_TO || testInbox || contact).trim();
  let sent = 0;
  for (const row of db.prepare("SELECT * FROM hotel_bookings WHERE status = 'booked' AND leave = ? AND email IS NOT NULL").all(yesterdayPacific(now))) {
    const key = `${row.ref}:thanks`;
    if (db.prepare('SELECT 1 FROM hotel_emails WHERE ref = ?').get(key)) continue;
    const v = venue(row.venue_id);
    const e = hotelThanksEmail(row, { brand, contact, base, link: link(row.venue_id, row.lang) || '', town: v ? town(v.region) : '' });
    const to = live ? row.email : inbox;
    try { await send({ to, subject: live ? e.subject : `[TEST] ${e.subject}`, text: live ? e.text : `TEST: this would have gone to ${row.email}.\n\n${e.text}`, replyTo: contact }); } catch (err) { continue; }
    db.prepare('INSERT OR IGNORE INTO hotel_emails (ref, sent_to, status, at) VALUES (?, ?, ?, ?)').run(key, to, 'sent', new Date(now).toISOString());
    sent += 1;
  }
  return sent;
}

// What a key points at, for the rating page: { kind, title, date, lang, places: [{ id, name }] } or null.
// Only after the visit has started (a rating before the trip makes no sense) and only for something still booked.
function lookup(db, key, now = Date.now()) {
  const today = new Date(now - 8 * 3600e3).toISOString().slice(0, 10);
  if (HOTEL_RE.test(String(key || ''))) {
    let r = null; try { r = require('./hotel-book').bookingByRef(db, key); } catch (e) { r = null; }
    if (!r || r.status !== 'booked' || r.arrive > today) return null;
    return { kind: 'hotel', title: r.hotel_name, date: r.arrive, lang: r.lang === 'fr' ? 'fr' : 'en', places: [{ id: r.venue_id, name: r.hotel_name }] };
  }
  if (ORDER_RE.test(String(key || ''))) {
    const o = require('./trip-book-all').cancelInfo(db, key, now);
    if (!o || o.date > today) return null;
    const live = o.stops.filter((s) => !s.cancelled);
    if (!live.length) return null;
    return { kind: 'day', title: live.map((s) => s.name).join(', '), date: o.date, lang: o.lang, places: live.filter((s) => s.id > 0).map((s) => ({ id: s.id, name: s.name })) };
  }
  return null;
}

// Save (or change) a rating. Returns { ok, tell } where tell says whether this change should go to the site inbox:
// a rating of 1-2, or a new or changed note.
function save(db, key, stars, note, info, now = Date.now()) {
  ensure(db);
  const s = Math.round(Number(stars));
  if (!validKey(key) || !info || !(s >= 1 && s <= 5)) return { ok: false };
  const n = String(note || '').replace(/\s+/g, ' ').trim().slice(0, 1000);
  const at = new Date(now).toISOString();
  const old = db.prepare('SELECT stars, note, told FROM trip_ratings WHERE key = ?').get(key);
  const keepNote = n || (note == null && old ? old.note || '' : '');
  db.prepare(`INSERT INTO trip_ratings (key, kind, title, visit_date, stars, note, lang, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)
    ON CONFLICT(key) DO UPDATE SET stars = excluded.stars, note = excluded.note, updated_at = excluded.updated_at`)
    .run(key, info.kind, String(info.title).slice(0, 300), info.date, s, keepNote, info.lang, at, at);
  const sig = `${s <= 2 ? 'low' : 'ok'}|${keepNote}`;
  const tell = (s <= 2 || !!keepNote) && (!old || old.told !== sig);
  if (tell) db.prepare('UPDATE trip_ratings SET told = ? WHERE key = ?').run(sig, key);
  return { ok: true, stars: s, note: keepNote, tell };
}
function tellEmail(info, r, brand = 'Okanagan Roam') {
  const what = info.kind === 'hotel' ? `stay at ${info.title}` : `Book All day (${info.title})`;
  return { subject: `Guest rating ${r.stars}/5: ${info.title}`.slice(0, 160),
    text: [`A guest rated their ${what} on ${info.date}: ${r.stars}/5.`, '', r.note ? `Their note: "${r.note}"` : '(No note.)', '', `Language: ${info.lang}`, '', `${brand} trip ratings`].join('\n') };
}

const T = {
  en: { title: 'How was it?', thanks: 'Thank you!', saved: 'Your rating is saved.', stars: 'Your rating', note: 'Anything to tell us? (optional)', send: 'Send', sending: 'Saving…', err: 'That didn’t save. Please try again.',
    photo: 'Add a photo or tip', photoP: 'It helps the next visitor:', next: 'Coming back?', plan: 'Plan', none: 'This link has expired.', home: 'Back to the site', mine: 'All my bookings', again: 'Book it again' },
  fr: { title: 'Comment c’était?', thanks: 'Merci!', saved: 'Votre note est enregistrée.', stars: 'Votre note', note: 'Quelque chose à nous dire? (facultatif)', send: 'Envoyer', sending: 'Enregistrement…', err: 'Ça n’a pas fonctionné. Réessayez.',
    photo: 'Ajouter une photo ou un conseil', photoP: 'Ça aide le prochain visiteur :', next: 'Vous revenez?', plan: 'Planifier', none: 'Ce lien a expiré.', home: 'Retour au site', mine: 'Toutes mes réservations', again: 'Réserver à nouveau' },
};
// links: [{ name, url }] (each place's visitor tips), next: { label, url } | null, saved: the stored rating row | null.
function page({ key, info, stars = 0, fr = false, brand = 'Okanagan Roam', links = [], next = null, saved = null, action = '/api/trip/rate' }) {
  const L = fr ? T.fr : T.en; const P = fr ? '/fr' : '';
  const head = `<!doctype html><html lang="${fr ? 'fr' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(L.title)} · ${esc(brand)}</title><style>
body{margin:0;font:16px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;color:#1b303c;background:#f7f4ec}main{max-width:520px;margin:0 auto;padding:22px 16px 40px}h1{font-size:1.5rem;margin:0 0 4px}.sub{color:#5b6b73;margin:0 0 16px}
.card{background:#fff;border:2px solid #1b303c;border-radius:16px;padding:14px 16px;margin:0 0 14px}.stars{display:flex;gap:6px;margin:6px 0 12px}.stars button{flex:1;font-size:1.7rem;line-height:1;padding:10px 0;border:2px solid #1b303c;border-radius:10px;background:#fff;color:#c9c2b0;cursor:pointer}
.stars button.on{color:#e0a100;background:#fffaf0}textarea{width:100%;box-sizing:border-box;min-height:84px;border:2px solid #9aa5aa;border-radius:10px;padding:10px;font:inherit}label{font-weight:700;display:block;margin:0 0 6px}
.b{display:block;width:100%;box-sizing:border-box;text-align:center;padding:12px;border:2px solid #1b303c;border-radius:10px;background:#1b303c;color:#fff;font:inherit;font-weight:700;text-decoration:none;cursor:pointer;margin:10px 0 0}.b.g{background:#fff;color:#1b303c}
.ok{color:#2f6b4f;font-weight:700}.bad{color:#a33a2a}ul{margin:6px 0 0;padding-left:18px}li{margin:4px 0}a{color:#1b303c}</style></head><body><main>`;
  if (!info) return `${head}<h1>${esc(L.title)}</h1><p>${esc(L.none)}</p><a class="b g" href="${P || '/'}">${esc(L.home)}</a></main></body></html>`;
  const current = stars || (saved && saved.stars) || 0;
  const starBtns = [1, 2, 3, 4, 5].map((n) => `<button type="button" data-s="${n}" aria-label="${n}/5" aria-pressed="${n <= current}"${n <= current ? ' class="on"' : ''}>★</button>`).join('');
  const photo = links.length ? `<div class="card"><b>${esc(L.photo)}</b><p style="margin:4px 0 0">${esc(L.photoP)}</p><ul>${links.map((l) => `<li><a href="${esc(l.url)}">${esc(l.name)}</a></li>`).join('')}</ul></div>` : '';
  const nx = next ? `<div class="card"><b>${esc(L.next)}</b><a class="b g" href="${esc(next.url)}">${esc(L.plan)}: ${esc(next.label)}</a></div>` : '';
  return `${head}<h1>${esc(L.title)}</h1><p class="sub">${esc(info.title)}</p>
<form class="card" id="rt" method="post" action="${esc(action)}"><input type="hidden" name="k" value="${esc(key)}"><input type="hidden" name="s" id="rtS" value="${current || ''}">
<label>${esc(L.stars)}</label><div class="stars" role="group">${starBtns}</div>
<label for="rtN">${esc(L.note)}</label><textarea id="rtN" name="note" maxlength="1000">${esc(saved && saved.note || '')}</textarea>
<button class="b" type="submit">${esc(L.send)}</button><p id="rtOut" aria-live="polite">${saved && !stars ? `<span class="ok">${esc(L.saved)}</span>` : ''}</p></form>${photo}${nx}
<a class="b g" href="${P}/trip/again?${key.startsWith('RB') ? 'h' : 'b'}=${esc(key)}">${esc(L.again)}</a><a class="b g" href="${P}/trip/bookings">${esc(L.mine)}</a></main>
<script>(function(){var f=document.getElementById('rt'),sI=document.getElementById('rtS'),out=document.getElementById('rtOut');
function paint(n){Array.prototype.forEach.call(f.querySelectorAll('[data-s]'),function(b){var on=Number(b.getAttribute('data-s'))<=n;b.className=on?'on':'';b.setAttribute('aria-pressed',on)})}
function save(withNote){var s=Number(sI.value);if(!s)return;out.textContent=${JSON.stringify(L.sending)};var body={k:f.k.value,s:s};if(withNote)body.note=f.note.value;
fetch(f.action,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(body)}).then(function(r){return r.json()}).then(function(j){out.innerHTML=j&&j.ok?'<span class="ok">'+${JSON.stringify(esc(L.thanks + ' ' + L.saved))}+'</span>':'<span class="bad">'+${JSON.stringify(esc(L.err))}+'</span>'}).catch(function(){out.innerHTML='<span class="bad">'+${JSON.stringify(esc(L.err))}+'</span>'})}
Array.prototype.forEach.call(f.querySelectorAll('[data-s]'),function(b){b.onclick=function(){sI.value=b.getAttribute('data-s');paint(Number(sI.value));save(false)}});
f.onsubmit=function(e){e.preventDefault();save(true)};${stars ? 'save(false);' : ''}})();</script></body></html>`;
}

module.exports = { ensure, validKey, nextSeason, nextTrip, rateUrl, rateLines, hotelThanksEmail, sendHotelThanks, yesterdayPacific, lookup, save, tellEmail, page, T };
