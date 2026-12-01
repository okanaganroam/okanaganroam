'use strict';
// "Got two hours?" (2026-11-30): one short local outing shown in one Editor's Picks card position on the homepage.
// The outing is editorial content: it lives beside the picks in data/editors-picks.json under "two_hours".
// This file only checks that outing and builds its card and its detail dialog; the server supplies the listings.
//
// An outing is publishable only when:
//   - "publish" is true, it has a title and a "why", and exactly two stops;
//   - both stops are live listings with a page of their own, and neither is closed (season, owner closure, or all day today);
//   - the time at both stops plus the time between them fits in two hours.
// Otherwise build() returns null and the homepage shows its usual Editor's Pick in that position.

const MAX_MINUTES = 120;

function minutesText(mins, fr) {
  const m = Math.round(Number(mins));
  if (m < 60) return fr ? `${m} min` : `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  if (!r) return fr ? `${h} h` : `${h} hr`;
  return fr ? `${h} h ${r}` : `${h} hr ${r} min`;
}

// -> { ok: true, stops, between, total } or { ok: false, reason }
function check(outing, deps) {
  if (!outing || typeof outing !== 'object') return { ok: false, reason: 'no outing in the data file' };
  if (outing.publish !== true) return { ok: false, reason: 'publish is not true' };
  if (!String(outing.title || '').trim() || !String(outing.why || '').trim()) return { ok: false, reason: 'title or why is missing' };
  const list = Array.isArray(outing.stops) ? outing.stops : [];
  if (list.length !== 2) return { ok: false, reason: 'an outing needs exactly two stops' };
  const between = Number(outing.between_minutes);
  if (!Number.isFinite(between) || between < 0) return { ok: false, reason: 'between_minutes is missing' };
  const stops = [];
  for (const s of list) {
    const id = Number(s && s.id), mins = Number(s && s.minutes);
    if (!Number.isInteger(id) || id < 1 || !Number.isFinite(mins) || mins <= 0) return { ok: false, reason: 'a stop needs an id and minutes' };
    let v = null;
    try { v = deps.getVenue(id); } catch (e) { v = null; }
    if (!v || v.redirect_to || !v.slug || !deps.venueHref(v)) return { ok: false, reason: `listing ${id} is not live` };
    if (stops.some((x) => x.v.id === v.id)) return { ok: false, reason: 'the two stops are the same listing' };
    const closed = deps.closedReason ? deps.closedReason(v) : '';
    if (closed) return { ok: false, reason: `${v.name}: ${closed}` };
    stops.push({ v, minutes: mins, tip: String(s.tip || ''), tipFr: String(s.tip_fr || s.tip || '') });
  }
  const total = stops[0].minutes + between + stops[1].minutes;
  if (total > MAX_MINUTES) return { ok: false, reason: `adds up to ${total} minutes, over two hours` };
  return { ok: true, stops, between, total };
}

function build(outing, deps) {
  const c = check(outing, deps);
  if (!c.ok) return null;
  const esc = deps.escapeHtml;
  const bi = (en, fr) => `<span class="home-en">${en}</span><span class="home-fr" lang="fr">${fr}</span>`;
  const { stops, between, total } = c;
  const photoStop = stops[outing.photo_from === 1 ? 0 : 1];
  const photo = outing.photo && deps.ownPhoto(String(outing.photo)) ? String(outing.photo) : (deps.ownPhoto(photoStop.v.image_url) ? photoStop.v.image_url : stops[0].v.image_url);
  if (!deps.ownPhoto(photo)) return null;
  const img = deps.photoSized(photo, 480), big = deps.photoSized(photo, 960);
  const srcset = big !== img ? ` srcset="${esc(img)} 480w, ${esc(big)} 960w" sizes="(max-width: 640px) 72vw, (max-width: 1099px) 23vw, 320px"` : '';
  const towns = [...new Set(stops.map((s) => deps.regionLabel(s.v)))].join(' & ');
  const title = esc(String(outing.title)), titleFr = esc(String(outing.title_fr || outing.title));
  const why = esc(String(outing.why)), whyFr = esc(String(outing.why_fr || outing.why));
  const walk = outing.between === 'drive' ? 'drive' : 'walk';
  const legEn = `${between}-minute ${walk}`, legFr = walk === 'drive' ? `${between} minutes en voiture` : `${between} minutes à pied`;

  const card = `<a class="home-pick-card home-editors-card" href="#twoHoursDialog" data-two-hours-open role="button" aria-haspopup="dialog" aria-controls="twoHoursDialog">
      <span class="home-event-media"><img src="${esc(img)}"${srcset} alt="" width="800" height="533" loading="lazy" decoding="async"></span>
      <span class="home-event-body">
        <span class="home-event-date two-hours-flag">${bi('Got two hours?', 'Deux heures devant vous?')}</span>
        <span class="home-event-name">${bi(title, titleFr)}</span>
        <span class="home-event-place">${esc(towns)} · ${bi('2 stops', '2 arrêts')}</span>
      </span>
    </a>`;

  const stopHtml = (s, i) => {
    const v = s.v, thumb = deps.ownPhoto(v.image_url) ? `<img src="${esc(deps.photoSized(v.image_url, 480))}" alt="" width="96" height="96" loading="lazy" decoding="async">` : '';
    const leg = i === 1 ? `<span class="two-hours-leg">${bi(`Then a ${legEn}`, `Puis ${legFr}`)}</span>` : '';
    const tip = s.tip ? `<span class="two-hours-tip">${bi(esc(s.tip), esc(s.tipFr))}</span>` : '';
    return `<li>${leg}<div class="two-hours-stop">${thumb}<div><a class="two-hours-name" href="${esc(deps.venueHref(v))}">${esc(v.name)}</a><span class="two-hours-meta">${bi(esc(deps.typeLabel(v, false)), esc(deps.typeLabel(v, true)))} · ${bi(`about ${minutesText(s.minutes)}`, `environ ${minutesText(s.minutes, true)}`)}</span>${tip}</div></div><button type="button" class="trip-btn" hidden tabindex="-1" data-trip-name="${esc(v.name)}" data-trip-query="${esc(deps.tripQuery(v))}" data-trip-region="${esc(v.region)}" data-trip-ref="venue:${Number(v.id)}"></button></li>`;
  };
  const totalEn = `About ${minutesText(total)} in all: ${minutesText(stops[0].minutes)} at the first stop, a ${legEn}, then ${minutesText(stops[1].minutes)} at the second.`;
  const totalFr = `Environ ${minutesText(total, true)} en tout : ${minutesText(stops[0].minutes, true)} au premier arrêt, ${legFr}, puis ${minutesText(stops[1].minutes, true)} au second.`;
  const dialog = `<!--two-hours--><dialog class="two-hours-dialog" id="twoHoursDialog" aria-labelledby="twoHoursTitle"><div class="two-hours-inner">
<button type="button" class="two-hours-close" data-two-hours-close aria-label="Close">&times;</button>
<p class="two-hours-kicker">${bi('Got two hours?', 'Deux heures devant vous?')}</p>
<h2 id="twoHoursTitle">${bi(title, titleFr)}</h2>
<p class="two-hours-why">${bi(why, whyFr)}</p>
<ol class="two-hours-stops">${stops.map(stopHtml).join('')}</ol>
<p class="two-hours-total">${bi(esc(totalEn), esc(totalFr))}</p>
<div class="two-hours-actions"><button type="button" class="two-hours-add" data-two-hours-add autofocus>${bi('Make this my trip', 'En faire mon itinéraire')}</button><a class="two-hours-view" href="/my-trip" data-two-hours-view hidden>${bi('View my trip →', 'Voir mon itinéraire →')}</a></div>
<p class="two-hours-status" role="status" aria-live="polite" data-two-hours-status></p>
</div></dialog>${STYLE}${SCRIPT}<!--/two-hours-->`;
  return { card, dialog, ids: stops.map((s) => s.v.id), total };
}

const STYLE = `<style id="two-hours-style">
#homeSimple .two-hours-flag{display:inline-flex;align-items:center;gap:6px;font-weight:800;color:#7A5200}
#homeSimple .two-hours-flag::before{content:"";width:8px;height:8px;border-radius:50%;background:#d9a441;flex:none}
.two-hours-dialog{width:min(520px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow-y:auto;padding:0;border:0;border-radius:20px;background:#fbf7ee;color:#142c38;box-shadow:0 24px 70px rgba(10,16,28,.35)}
.two-hours-dialog::backdrop{background:rgba(10,16,28,.55)}
.two-hours-inner{position:relative;padding:24px 22px 20px;display:flex;flex-direction:column;gap:12px}
.two-hours-close{position:absolute;top:10px;right:10px;width:44px;height:44px;border:0;border-radius:50%;background:#efe7d6;color:#142c38;font-size:24px;line-height:1;cursor:pointer}
.two-hours-close:hover{background:#e6dcc6}
.two-hours-kicker{margin:0;padding-right:48px;font-size:13px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#7A5200}
.two-hours-dialog h2{margin:0;padding-right:40px;font-family:Fraunces,Georgia,serif;font-size:clamp(24px,6vw,30px);line-height:1.12;font-weight:600;color:#142c38;text-wrap:balance}
.two-hours-why{margin:0;font-size:16px;line-height:1.5;color:#33474f}
.two-hours-stops{list-style:none;margin:4px 0 0;padding:0;display:flex;flex-direction:column;gap:10px;counter-reset:stop}
.two-hours-stops li{counter-increment:stop;display:flex;flex-direction:column;gap:10px}
.two-hours-stop{display:flex;gap:12px;align-items:flex-start;padding:12px;border-radius:14px;background:#fff;border:1px solid #e8dfcc}
.two-hours-stop img{width:72px;height:72px;border-radius:10px;object-fit:cover;flex:none}
.two-hours-stop>div{min-width:0;display:flex;flex-direction:column;gap:3px}
.two-hours-name{font-weight:800;font-size:17px;line-height:1.25;color:#142c38;text-decoration:underline;text-decoration-color:#d9a441;text-underline-offset:3px;padding:4px 0}
.two-hours-name::before{content:counter(stop) ". "}
.two-hours-meta{font-size:14px;color:#55676e}
.two-hours-tip{font-size:14.5px;line-height:1.45;color:#33474f}
.two-hours-leg{align-self:flex-start;margin-left:14px;padding:4px 10px;border-left:2px dashed #d9a441;font-size:14px;font-weight:700;color:#7A5200}
.two-hours-total{margin:0;font-size:14.5px;line-height:1.45;color:#55676e}
.two-hours-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.two-hours-add{min-height:48px;padding:12px 22px;border:0;border-radius:999px;background:#142c38;color:#fff;font:inherit;font-size:16px;font-weight:800;cursor:pointer}
.two-hours-add:hover{background:#0d2029}
.two-hours-view{display:inline-flex;align-items:center;min-height:48px;padding:0 6px;font-weight:800;color:#142c38}
.two-hours-status{margin:0;min-height:1.4em;font-size:14.5px;font-weight:700;color:#1d6b45}
.two-hours-dialog :focus-visible{outline:3px solid #d9a441;outline-offset:2px}
.two-hours-dialog .trip-btn{display:none!important}
.two-hours-dialog .home-fr{display:none}
html[lang="fr"] .two-hours-dialog .home-en{display:none}
html[lang="fr"] .two-hours-dialog .home-fr{display:inline}
</style>`;

// Opening uses the native dialog, so the browser traps focus, closes on Escape and returns focus to the card.
// "Make this my trip" presses the dialog's own (hidden) Add to Trip buttons, in order: the same buttons every
// card uses, so the trip, its 30-stop limit and its duplicate check stay in one place. A stop already in the
// trip is never pressed, because pressing it again would take it out.
const SCRIPT = `<script id="two-hours-script">(function(){
var d=document.getElementById('twoHoursDialog');if(!d)return;
var fr=function(){return document.documentElement.lang==='fr';};
var say=function(en,f){var s=d.querySelector('[data-two-hours-status]');if(s)s.textContent=fr()?f:en;};
function sync(){if(typeof window.__syncTripButtons==='function')window.__syncTripButtons();}
function close(){if(typeof d.close==='function')d.close();else d.removeAttribute('open');}
document.addEventListener('click',function(e){
 var t=e.target;if(!t||!t.closest)return;
 var opener=t.closest('[data-two-hours-open]');
 if(opener){e.preventDefault();say('','');var view=d.querySelector('[data-two-hours-view]');if(view){view.hidden=true;view.setAttribute('href',fr()?'/fr/my-trip':'/my-trip');}
  if(typeof d.showModal==='function'){if(!d.open)d.showModal();}else d.setAttribute('open','');
  if(typeof window.trackEvent==='function')window.trackEvent('two_hours_open',{});return;}
 if(t.closest('[data-two-hours-close]')||t===d){close();return;}
 if(t.closest('[data-two-hours-add]')){
  var btns=[].slice.call(d.querySelectorAll('.trip-btn')),added=0,had=0;sync();
  window.__roamTripSource='two_hours';
  try{btns.forEach(function(b){if(b.classList.contains('in-trip')){had++;return;}b.click();sync();if(b.classList.contains('in-trip'))added++;});}finally{window.__roamTripSource=null;}
  var view2=d.querySelector('[data-two-hours-view]');
  if(added+had===btns.length){if(view2)view2.hidden=false;
   if(!added)say('Both stops are already in your trip.','Les deux arrêts sont déjà dans votre itinéraire.');
   else if(had)say('Added 1 stop. The other was already in your trip.','1 arrêt ajouté. L’autre y était déjà.');
   else say('Added both stops to your trip, in order.','Les deux arrêts ont été ajoutés, dans l’ordre.');}
  else say('Your trip is full, so not every stop could be added.','Votre itinéraire est plein : impossible d’ajouter tous les arrêts.');
  if(typeof window.trackEvent==='function')window.trackEvent('two_hours_add',{added:added});}
});
})();</script>`;

module.exports = { build, check, minutesText, MAX_MINUTES };
