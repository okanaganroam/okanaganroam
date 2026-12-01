'use strict';
// Service offers (2026-11-30): one record per bookable service saying what it costs, in what unit, for how long, on what
// evidence, and when that evidence was last confirmed. Cards, the place page, search results and the trip planner all ask
// this module, so a price change reaches every one of them together.
//
// Where an offer comes from, in order:
//   1. An owner's own price (price_overrides, reviewer 'owner') always wins, and a price the reviewer hid stays hidden.
//   2. data/service-offers.json: a hand-mapped offer (operator, product, variant, unit, evidence to re-check).
//   3. data/card-prices.json: the researched "from" price every card already shows. Its source page is re-read weekly by
//      price-check.js; here it is an operator-advertised rate (or "price unverified" when it has no operator page).
//
// What a price may be called:
//   bookable    the booking system confirmed open inventory at this rate for the party and dates asked about
//   advertised  the operator publishes this rate; we could not see open inventory
//   sold_out    the booking system answered for the dates asked about and nothing is open
//   unverified  the figure did not come from the operator's own page or booking system
//   check       the last confirmation is too old or the sources disagree: show "Check current price", never a stale number
//
// Rules this file enforces (see pickLowest and decide):
//   - child prices, deposits, add-ons, restricted discounts and sold-out departures never become the headline price;
//   - a per-vehicle, per-group or rental rate keeps its unit: nothing here divides a group total into an adult fare;
//   - price and duration always describe the same option (the cheapest eligible one carries its own duration);
//   - an unknown duration is omitted, never guessed.

const fs = require('node:fs');
const path = require('node:path');

const STATUSES = ['bookable', 'advertised', 'sold_out', 'unverified', 'check'];
const DEFAULT_CONFIG = {
  window_days: 30, // with no dates chosen: the lowest standard adult rate bookable in this many days
  refresh_hours: { 'checkfront-api': 6, 'checkfront-public': 24, 'operator-page': 168 },
  stale_hours: { 'checkfront-api': 24, 'checkfront-public': 72, 'operator-page': 336, manual: 720 },
  request_gap_ms: 5000,
};
const ADULT_UNITS = new Set(['adult', 'person', 'guest', 'rider', 'player']);

// ---------- words ----------
const FR = {
  From: 'À partir de', 'Check current price': 'Vérifier le prix actuel', 'Price unverified': 'Prix non vérifié',
  'Verified bookable': 'Réservable, vérifié', 'Operator-advertised': 'Tarif affiché par l’exploitant', 'Sold out for these dates': 'Complet à ces dates',
  adult: 'adulte', person: 'personne', guest: 'personne', rider: 'personne', player: 'joueur', vehicle: 'véhicule', group: 'groupe', session: 'séance', hour: 'heure', day: 'jour', rental: 'location', night: 'nuit', round: 'partie', flight: 'palette', tasting: 'dégustation', game: 'partie', race: 'course', lane: 'allée', pot: 'pièce', bucket: 'seau',
  'Price details': 'Détails du prix', Price: 'Prix', Duration: 'Durée', 'Typical visit': 'Visite type', 'Rental period': 'Durée de location', Condition: 'Condition', Departures: 'Départs',
  'What this price is': 'Ce que ce prix représente', Source: 'Source', 'Last verified': 'Dernière vérification', 'Not re-checked yet': 'Pas encore revérifié',
  'Operator’s page': 'Page de l’exploitant', 'Booking page': 'Page de réservation', 'Set by the business': 'Fourni par l’entreprise',
  'Minimum {n} guests': 'Minimum {n} personnes', 'Includes {x}': 'Comprend {x}', 'Taxes extra': 'Taxes en sus', 'Due today: {x}': 'À payer aujourd’hui : {x}',
  'Open departures': 'Départs disponibles', 'None open to book online in the next {n} days. The operator may still take bookings by phone.': 'Aucun départ réservable en ligne dans les {n} prochains jours. L’exploitant peut tout de même accepter des réservations par téléphone.',
  'Check a date': 'Vérifier une date', Date: 'Date', Guests: 'Personnes', Check: 'Vérifier',
  'The lowest standard adult rate we could confirm for the next {n} days, for one adult unless a larger minimum is shown. Child prices, deposits, add-ons and restricted discounts are left out.':
    'Le tarif adulte régulier le plus bas que nous avons pu confirmer pour les {n} prochains jours, pour un adulte sauf si un minimum plus élevé est indiqué. Les tarifs enfants, dépôts, suppléments et rabais restreints sont exclus.',
  'The booking system confirmed open space at this rate.': 'Le système de réservation a confirmé de la disponibilité à ce tarif.',
  'The operator publishes this rate. We could not see open seats, so confirm availability when you book.': 'L’exploitant affiche ce tarif. Nous n’avons pas pu voir les places libres : confirmez la disponibilité à la réservation.',
  'This figure did not come from the operator’s own page or booking system.': 'Ce montant ne provient pas de la page ni du système de réservation de l’exploitant.',
  'Our last confirmation is too old, or the operator’s pages disagree. Check the current price with the operator.': 'Notre dernière confirmation est trop ancienne, ou les pages de l’exploitant se contredisent. Vérifiez le prix actuel auprès de l’exploitant.',
  'Nothing is open for the dates asked about.': 'Rien n’est disponible aux dates demandées.',
  'about {x}': 'environ {x}', hours: 'heures', min: 'min',
};
function T(fr, s, vars) {
  let out = fr && FR[s] != null ? FR[s] : s;
  if (vars) for (const k of Object.keys(vars)) out = out.replace(`{${k}}`, vars[k]);
  return out;
}
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

function formatMoney(amount, currency, fr) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '';
  const num = Number.isInteger(n) ? n.toLocaleString('en-CA') : n.toFixed(2);
  const cur = currency ? ` ${currency}` : '';
  return fr ? `${num.replace(/,/g, ' ').replace('.', ',')} $${cur}` : `$${num}${cur}`;
}
// 210 -> "3½ hours"; 90 -> "90 min"; [120,180] -> "2–3 hours"
function formatDuration(d, fr) {
  if (!d) return '';
  const one = (m) => {
    m = Math.round(Number(m));
    if (!Number.isFinite(m) || m <= 0) return null;
    if (m < 60 || (m < 120 && m % 30)) return { n: String(m), u: 'min' };
    const h = m / 60, whole = Math.floor(h), frac = h - whole;
    const f = frac === 0 ? '' : frac === 0.5 ? '½' : frac === 0.25 ? '¼' : frac === 0.75 ? '¾' : null;
    if (f === null) return { n: (fr ? String(Math.round(h * 10) / 10).replace('.', ',') : String(Math.round(h * 10) / 10)), u: 'h' };
    return { n: `${whole || ''}${f}` || '0', u: 'h', single: h === 1 };
  };
  const unit = (x) => (x.u === 'min' ? 'min' : fr ? (x.single ? 'heure' : 'heures') : (x.single ? 'hour' : 'hours'));
  const lo = one(d.minutes != null ? d.minutes : d.min_minutes), hi = d.max_minutes != null ? one(d.max_minutes) : null;
  if (!lo) return '';
  if (hi && hi.n !== lo.n) return lo.u === hi.u ? `${lo.n}–${hi.n} ${unit(hi)}` : `${lo.n} ${unit(lo)}–${hi.n} ${unit(hi)}`;
  return `${lo.n} ${unit(lo)}`;
}
// A duration the researcher wrote into a card price's basis ("approx 4 hrs", "30 min", "2-hour"). Recorded, not re-verified.
function durationFromBasis(basis) {
  const s = String(basis || '');
  let m = /(\d+(?:\.\d+)?)\s*(?:-|–|to)\s*(\d+(?:\.\d+)?)\s*-?\s*(?:hours?|hrs?)\b/i.exec(s);
  if (m) return { min_minutes: Math.round(Number(m[1]) * 60), max_minutes: Math.round(Number(m[2]) * 60) };
  m = /(\d+(?:\.\d+)?)\s*-?\s*(?:hours?|hrs?)\b/i.exec(s);
  if (m) return { minutes: Math.round(Number(m[1]) * 60) };
  m = /(\d{2,3})\s*-?\s*min(?:ute)?s?\b/i.exec(s);
  if (m) return { minutes: Number(m[1]) };
  return null;
}

// ---------- choosing the option to show ----------
// options: [{ variant, amount, currency, unit, kind, available, durationMinutes, minParty, dueToday, mandatoryFees }]
//   kind: 'standard' | 'child' | 'deposit' | 'addon' | 'discount'    available: true | false | null (unknown)
// -> the cheapest eligible option, or null. `unit` asks for a selling unit; adult-type units are interchangeable, any
// other unit must match exactly. Nothing is converted between units.
function pickLowest(options, { unit = 'adult', party = 1, requireAvailable = false } = {}) {
  const wantAdult = ADULT_UNITS.has(unit);
  const ok = (options || []).filter((o) => o && Number.isFinite(Number(o.amount)) && Number(o.amount) > 0
    && (o.kind || 'standard') === 'standard'
    && o.available !== false
    && (!requireAvailable || o.available === true)
    && (wantAdult ? ADULT_UNITS.has(o.unit || 'adult') : o.unit === unit)
    && (!o.maxParty || party <= o.maxParty));
  if (!ok.length) return null;
  ok.sort((a, b) => (Number(a.amount) + Number(a.mandatoryFees || 0)) - (Number(b.amount) + Number(b.mandatoryFees || 0)));
  return ok[0];
}

// ---------- reading the operator's own pages ----------
function htmlText(html) {
  return String(html || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&#0?36;/g, '$').replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;|&#8217;/g, '’').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
}
// An operator page is tied to one service by an `anchor` phrase: only the text within `span` characters after the
// anchor is read, so the lowest dollar figure elsewhere on the page is never picked up.
function readOperatorPage(html, ev) {
  const text = htmlText(html);
  const at = ev.anchor ? text.toLowerCase().indexOf(String(ev.anchor).toLowerCase()) : 0;
  if (at < 0) return { ok: false, reason: 'the service is no longer named on the page' };
  const near = text.slice(at, at + (ev.span || 600));
  const out = { ok: true };
  // The first price after the anchor is this service's headline rate (a child rate or an upgrade listed after it is not read).
  // Some operators write the sign after the number ("120$ CAD", "3295$"): whichever form comes first after the anchor wins.
  const lead = /(?:\$|CAD\s?\$?)\s?(\d{1,3}(?:,\d{3})+|\d{1,5})(\.\d{1,2})?/.exec(near);
  const trail = /(?:^|[^\d.,$])(\d{1,3}(?:,\d{3})+|\d{1,5})(\.\d{1,2})?\s?\$(?!\s?\d)/.exec(near);
  let pm = lead;
  if (trail && (!lead || trail.index < lead.index)) { const at = trail.index + trail[0].indexOf(trail[1]); pm = Object.assign([trail[0].slice(trail[0].indexOf(trail[1])), trail[1], trail[2]], { index: at }); }
  if (pm) {
    out.amount = Number(pm[1].replace(/,/g, '') + (pm[2] || ''));
    const after = near.slice(pm.index + pm[0].length, pm.index + pm[0].length + 30);
    const um = /^\s*(?:CAD\s*)?(?:\+\s*GST\s*)?(?:per|\/|each)?\s*(person|adult|guest|rider|vehicle|group|hour|day)\b/i.exec(after);
    if (um) out.unit = um[1].toLowerCase();
    if (/^\s*(?:CAD\s*)?\+\s*(?:GST|tax)/i.test(after) || /^\s*(?:CAD\s*)?plus (?:GST|tax)/i.test(after)) out.taxExtra = true;
  }
  const dm = /Duration:?\s*(?:approx(?:imately)?\.?\s*)?(\d+(?:\.\d+)?)\s*(hours?|hrs?|minutes?|mins?)/i.exec(near) || /(\d+(?:\.\d+)?)\s*-?\s*(hours?|hrs?)\b/i.exec(near);
  if (dm) out.durationMinutes = Math.round(Number(dm[1]) * (/^h/i.test(dm[2]) ? 60 : 1));
  const mm = /minimum (?:booking )?of (\d{1,2}) (?:guests|people|riders|passengers)/i.exec(near) || /\bMin(?:imum)?\.? (\d{1,2}) (?:-|–|to) Max/i.exec(near);
  if (mm) out.minParty = Number(mm[1]);
  const im = /Includes:?\s*([^.]{4,90}?)(?=\s+(?:Duration|Departs)|\.|$)/i.exec(near);
  if (im) out.includes = im[1].trim();
  if (out.amount == null) return { ok: false, reason: 'no price beside the service name' };
  return out;
}
// Checkfront's public booking page (the operator's own "Book now" list), one item.
function readCheckfrontInventory(json, itemId) {
  let data = json;
  if (typeof json === 'string') { try { data = JSON.parse(json); } catch (e) { return { ok: false, reason: 'the booking page did not answer in the expected form' }; } }
  const inv = String((data && data.inventory) || '');
  const at = inv.indexOf(`id="cf-item-data-${itemId}"`);
  if (at < 0) return { ok: false, reason: 'the product is no longer listed on the booking page' };
  const block = inv.slice(at, at + 6000);
  const pm = /aria-label='Price: [^']*'>\s*\$?([\d,]+(?:\.\d{1,2})?)\s*<span class='cf-currency[^']*'>([A-Z]{3})</.exec(block);
  if (!pm) return { ok: false, reason: 'no price on the booking page for this product' };
  const name = (/class=['"]cf-title['"][^>]*>([^<]+)</.exec(block) || /<h2[^>]*>\s*(?:<[^>]+>\s*)*([^<]+)</.exec(block) || [])[1];
  return { ok: true, amount: Number(pm[1].replace(/,/g, '')), currency: pm[2], from: /<em class="cc-parent"[^>]*>From<\/em>/.test(block), name: name ? name.trim() : null };
}
// The same page's product details: its departures (variants) and the party-size rule the booking form enforces.
function readCheckfrontItem(html) {
  const variants = [];
  const seen = new Set();
  const re = /<option value='(\d+)' class='([^']*)' data-param-rules='([^']*)'>([^<]*)/g;
  let m;
  while ((m = re.exec(String(html || '')))) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    let rules = {};
    try { rules = JSON.parse(m[3].replace(/&quot;/g, '"')); } catch (e) { rules = {}; }
    const first = rules[Object.keys(rules)[0]] || {};
    const min = Number(first.MIN), max = Number(first.MAX);
    if (!(max > 0)) continue; // the "choose a departure" placeholder
    variants.push({ id: Number(m[1]), label: m[4].trim(), minParty: Number.isFinite(min) ? min : null, maxParty: max });
  }
  if (!variants.length) return { ok: false, reason: 'no departures listed for this product' };
  const mins = variants.map((v) => v.minParty).filter((n) => n != null);
  return { ok: true, variants, minParty: mins.length ? Math.min(...mins) : null };
}
// The public booking page's own rate check (what the page asks when a visitor picks a departure and a date range):
// price per guest, open seats per day, the departure's start and end time, and the party-size rule, together.
// -> { ok, options: [{ variant, date, amount, unit, kind, available, durationMinutes, minParty }], fullPaymentDue }
function readCheckfrontRate(json, { param, party = 1 } = {}) {
  let data = json;
  if (typeof json === 'string') { try { data = JSON.parse(json); } catch (e) { return { ok: false, reason: 'the booking page did not answer in the expected form' }; } }
  const item = data && data.item, rate = item && item.rate;
  if (!item || !rate || !rate.dates) return { ok: false, reason: 'no rate returned for this departure' };
  let rules = item.rules; if (typeof rules === 'string') { try { rules = JSON.parse(rules); } catch (e) { rules = {}; } }
  const pr = (rules && rules.param && rules.param[param]) || {};
  const min = Number(pr.MIN) > 1 ? Number(pr.MIN) : null, max = Number(pr.MAX) > 0 ? Number(pr.MAX) : null;
  const options = [];
  for (const [date, day] of Object.entries(rate.dates)) {
    const amount = day && day.price ? Number(param ? day.price[param] : Object.values(day.price)[0]) : NaN;
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const slot = (day.timeslots || [])[0] || {};
    const open = Number(slot.A != null ? slot.A : day.stock && day.stock.A);
    const mins = slot.start_date && slot.end_date && slot.end_date > slot.start_date ? Math.round((slot.end_date - slot.start_date) / 60) : null;
    // 'A' with enough open seats for the party is bookable; 'U' (or no seats) is not; anything else is unknown.
    const available = day.status === 'U' || open === 0 ? false : (day.status === 'A' && Number.isFinite(open) ? open >= Math.max(party, min || 1) : null);
    options.push({ variant: item.name || null, date, amount, currency: (data.locale && data.locale.currency) || 'CAD', unit: 'adult', kind: 'standard', available, durationMinutes: mins, minParty: min, maxParty: max });
  }
  if (!options.length) return { ok: false, reason: 'no priced days returned for this departure' };
  const dep = rules && rules.deposit;
  return { ok: true, options, minParty: min, fullPaymentDue: !!(dep && dep.type === 'P' && Number(dep.amount) === 100) };
}
// Checkfront's authorised API (v3.0, needs the operator's key): one item, rated for a date and party.
// Written from Checkfront's published API description; exercised with fixtures only until an operator shares a key.
function readCheckfrontApiItem(json) {
  let data = json;
  if (typeof json === 'string') { try { data = JSON.parse(json); } catch (e) { return { ok: false, reason: 'the booking system did not answer in the expected form' }; } }
  const item = data && (data.item || (data.items && data.items[Object.keys(data.items)[0]]));
  if (!item || !item.rate) return { ok: false, reason: 'no rate returned for this product' };
  const rate = item.rate, sum = rate.summary || {};
  const total = Number(String((sum.price && (sum.price.total || sum.price.unit)) || '').replace(/[^0-9.]/g, ''));
  const available = /^AVAILABLE$/i.test(String(rate.status || '')) ? true : /^(SOLD_?OUT|UNAVAILABLE|CLOSED)$/i.test(String(rate.status || '')) ? false : null;
  const start = Number(rate.start_time || 0), end = Number(rate.end_time || 0);
  return { ok: true, options: [{ variant: item.name || null, amount: total, currency: (data.currency || item.currency || 'CAD'), unit: item.unit === 'G' ? 'group' : 'adult', kind: 'standard', available, durationMinutes: end > start ? Math.round((end - start) / 60) : null }] };
}

// ---------- deciding what may be shown ----------
// offer: the mapped record.  readings: { 'operator-page': {...}, 'checkfront-public': {...}, 'checkfront-api': {...} }
// previous: the last stored quote (or null).  -> the new quote to store.
function decide(offer, readings, previous, nowIso, { dated = false } = {}) {
  const page = readings['operator-page'], cfp = readings['checkfront-public'], api = readings['checkfront-api'];
  const prev = previous || {};
  const base = { checked_at: nowIso, ok_at: prev.ok_at || null, amount: prev.amount != null ? prev.amount : offer.price && offer.price.amount, currency: prev.currency || (offer.price && offer.price.currency) || 'CAD',
    unit: offer.unit, duration_minutes: prev.duration_minutes != null ? prev.duration_minutes : (offer.duration && offer.duration.minutes) || null, min_party: prev.min_party != null ? prev.min_party : offer.min_party || null,
    status: prev.status || offer.status || 'advertised', problems: [] };
  const answered = [page, cfp, api].filter((r) => r && r.ok);
  for (const [k, r] of Object.entries(readings)) if (r && !r.ok) base.problems.push(`${k}: ${r.reason}`);
  if (!answered.length) return base; // an outage: keep the last quote; staleness turns it into "Check current price"

  // The authorised booking system answers price, inventory and length together.
  if (api && api.ok) {
    const party = Math.max(1, offer.min_party || 1);
    const open = pickLowest(api.options, { unit: offer.unit, party, requireAvailable: true });
    const any = open || pickLowest(api.options, { unit: offer.unit, party });
    if (open) return { ...base, ok_at: nowIso, status: 'bookable', amount: open.amount, currency: open.currency || base.currency, unit: open.unit || offer.unit, duration_minutes: open.durationMinutes || null, min_party: open.minParty || offer.min_party || null, variant: open.variant || null };
    if (api.options && api.options.length && api.options.every((o) => o.available === false)) return dated ? { ...base, ok_at: nowIso, status: 'sold_out' } : { ...base, ok_at: nowIso, status: 'advertised', no_open_days: true };
    if (any) return { ...base, ok_at: nowIso, status: 'advertised', amount: any.amount, duration_minutes: any.durationMinutes || base.duration_minutes };
  }
  // The public booking page's own rate check: open seats, price and length per departure, the same as a visitor sees.
  if (cfp && cfp.ok && cfp.options && cfp.options.length) {
    const party = Math.max(1, offer.min_party || 1, cfp.minParty || 1);
    const open = pickLowest(cfp.options, { unit: offer.unit, party, requireAvailable: true });
    const mins = (cfp.options.find((o) => o.durationMinutes) || {}).durationMinutes || base.duration_minutes;
    const minParty = cfp.minParty || null;
    if (open) return { ...base, ok_at: nowIso, status: 'bookable', amount: open.amount, currency: open.currency || base.currency, duration_minutes: open.durationMinutes || mins, min_party: minParty, variant: open.variant || null, includes: page && page.ok ? page.includes : undefined };
    if (cfp.options.every((o) => o.available === false)) {
      if (dated) return { ...base, ok_at: nowIso, status: 'sold_out', duration_minutes: mins, min_party: minParty };
      // Nothing open in the window: the operator's published rate still stands, as an advertised rate, and we say so.
      const amount = Math.min(...cfp.options.map((o) => o.amount));
      const pageAgrees = !(page && page.ok) || Number(page.amount) === amount;
      return { ...base, ok_at: nowIso, status: pageAgrees ? 'advertised' : 'check', amount: pageAgrees ? amount : base.amount, duration_minutes: mins, min_party: minParty, no_open_days: true,
        includes: page && page.ok ? page.includes : undefined, problems: pageAgrees ? base.problems : [...base.problems, `sources disagree: booking page $${amount}, operator page $${page.amount}`] };
    }
  }
  // The public booking page gives the system's own price and party rule, but not open seats: an advertised rate.
  const amounts = [];
  if (cfp && cfp.ok) amounts.push(['booking page', cfp.amount]);
  if (page && page.ok) amounts.push(['operator page', page.amount]);
  const distinct = [...new Set(amounts.map((a) => a[1]))];
  const out = { ...base };
  if (page && page.ok && page.durationMinutes) out.duration_minutes = page.durationMinutes;
  const mins = [cfp && cfp.ok ? cfp.minParty : null, page && page.ok ? page.minParty : null].filter((n) => n && n > 1);
  out.min_party = mins.length ? Math.max(...mins) : (cfp && cfp.ok && cfp.minParty === 1 ? null : out.min_party);
  if (page && page.ok && page.includes) out.includes = page.includes;
  if (cfp && cfp.ok && cfp.currency) out.currency = cfp.currency;
  if (distinct.length > 1) { out.status = 'check'; out.problems.push(`sources disagree: ${amounts.map((a) => `${a[0]} $${a[1]}`).join(', ')}`); return out; }
  // One source alone may confirm the price already on record. A new price needs the booking system, or both pages agreeing.
  const fresh = distinct[0];
  const changed = Number(fresh) !== Number(base.amount);
  if (changed && !(cfp && cfp.ok)) { out.status = 'check'; out.problems.push(`operator page now shows $${fresh}; waiting for the booking page to confirm`); return out; }
  out.amount = fresh; out.status = 'advertised'; out.ok_at = nowIso;
  return out;
}

// ---------- the store ----------
function loadFile(file) {
  try { const d = JSON.parse(fs.readFileSync(file, 'utf8')); return { config: { ...DEFAULT_CONFIG, ...(d.config || {}), refresh_hours: { ...DEFAULT_CONFIG.refresh_hours, ...((d.config || {}).refresh_hours || {}) }, stale_hours: { ...DEFAULT_CONFIG.stale_hours, ...((d.config || {}).stale_hours || {}) } }, offers: d.offers || {} }; } catch (e) { return { config: DEFAULT_CONFIG, offers: {} }; }
}

function createServiceOffers({ db, file, cardPrices = {}, fetchFn, now = () => new Date(), userAgent = 'roam-offer-check/1.0', secrets = {}, sleep } = {}) {
  const loaded = loadFile(file || path.join(__dirname, 'data', 'service-offers.json'));
  const config = loaded.config, mapped = loaded.offers;
  const wait = sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
  let running = false;
  if (db) {
    db.exec(`CREATE TABLE IF NOT EXISTS service_offer_quotes (
      venue_id INTEGER PRIMARY KEY, status TEXT, amount REAL, currency TEXT, unit TEXT, duration_minutes INTEGER, min_party INTEGER,
      detail TEXT, checked_at TEXT, ok_at TEXT)`);
  }
  const row = (sql, ...args) => { try { return db ? db.prepare(sql).get(...args) : null; } catch (e) { return null; } };
  const quoteOf = (id) => { const r = row('SELECT * FROM service_offer_quotes WHERE venue_id = ?', Number(id)); if (r && r.detail) { try { r.detail = JSON.parse(r.detail); } catch (e) { r.detail = {}; } } return r; };
  const override = (id) => row('SELECT * FROM price_overrides WHERE venue_id = ?', Number(id));
  const checkRow = (id) => row('SELECT status, checked_at, detail FROM price_checks WHERE venue_id = ?', Number(id));
  // Evidence that can actually be read: the authorised booking system counts only once its key is on file.
  const evidenceTypes = (offer) => (offer.evidence || []).filter((e) => e.type !== 'checkfront-api' || secrets[e.host]).map((e) => e.type);
  const primaryType = (offer) => ['checkfront-api', 'checkfront-public', 'operator-page'].find((t) => evidenceTypes(offer).includes(t)) || 'manual';

  // -> the offer as it may be shown right now, or null (no price on record, or hidden by the reviewer).
  function get(venueId) {
    const id = String(venueId);
    const ov = override(id);
    if (ov && ov.hidden) return null;
    const card = cardPrices[id];
    if (ov && ov.reviewer === 'owner' && card) {
      return { venueId: Number(id), origin: 'owner', status: 'advertised', product: card.basis || '', amount: Number(card.from) || null, currency: 'CAD', unit: card.per || null, from: true, label: card.label || null,
        duration: null, sourceLabel: 'Set by the business', sourceUrl: null, verifiedAt: ov.decided_at || null, update: 'owner' };
    }
    const offer = mapped[id];
    if (offer) {
      const q = quoteOf(id) || {};
      const type = primaryType(offer);
      // An automatic confirmation lasts as long as its source allows; a person's confirmation (verified_at) lasts the "manual" time.
      const okAt = q.ok_at || offer.verified_at || null;
      const okTime = okAt ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(okAt) ? `${okAt}T12:00:00-08:00` : okAt).getTime() : NaN;
      const ageH = Number.isFinite(okTime) ? (now().getTime() - okTime) / 3600000 : Infinity;
      const stale = ageH > (q.ok_at ? (config.stale_hours[type] || config.stale_hours.manual) : config.stale_hours.manual);
      let status = q.status || offer.status || 'advertised';
      if (!STATUSES.includes(status)) status = 'unverified';
      if (stale && status !== 'unverified') status = 'check';
      const minutes = q.duration_minutes != null ? q.duration_minutes : (offer.duration && offer.duration.minutes);
      const page = (offer.evidence || []).find((e) => e.type === 'operator-page');
      return { venueId: Number(id), origin: 'mapped', status, operator: offer.operator || null, product: offer.product || '', productFr: offer.product_fr || null, includesFr: (offer.price && offer.price.includes_fr) || null, departuresFr: offer.departures_fr || null, variant: (q.detail && q.detail.variant) || offer.variant || null,
        amount: q.amount != null ? q.amount : (offer.price && offer.price.amount), currency: q.currency || (offer.price && offer.price.currency) || 'CAD', unit: q.unit || offer.unit || 'adult', from: offer.price ? offer.price.from !== false : true,
        includes: (q.detail && q.detail.includes) || (offer.price && offer.price.includes) || null, taxNote: (offer.price && offer.price.tax_note) || null, dueToday: (offer.price && offer.price.due_today) || null,
        duration: minutes ? { minutes, max_minutes: offer.duration && offer.duration.max_minutes, kind: (offer.duration && offer.duration.kind) || 'length' } : (offer.duration && offer.duration.max_minutes ? offer.duration : null),
        minParty: q.min_party != null ? q.min_party : offer.min_party || null, condition: offer.condition || null, conditionFr: offer.condition_fr || null, departures: offer.departures || null,
        sourceLabel: page || type === 'manual' ? 'Operator’s page' : 'Booking page', sourceUrl: (page && page.url) || offer.booking_url || null, bookingUrl: offer.booking_url || (page && page.url) || null,
        verifiedAt: okAt, problems: (q.detail && q.detail.problems) || [], update: type, supportsDates: evidenceTypes(offer).includes('checkfront-api') || (offer.evidence || []).some((e) => e.type === 'checkfront-public' && e.variants && e.variants.length), noOpenDays: !!(q.detail && q.detail.no_open_days) };
    }
    if (!card) return null;
    const n = Number(card.from);
    const hasPage = card.conf === 'site' && /^https:\/\//.test(String(card.source || ''));
    const pc = checkRow(id);
    return { venueId: Number(id), origin: 'card', status: hasPage ? 'advertised' : 'unverified', product: card.basis || '', amount: Number.isFinite(n) && n > 0 ? n : null, currency: 'CAD', unit: card.per || null, from: true, label: card.label || null,
      duration: null, recordedDuration: durationFromBasis(card.basis), sourceLabel: hasPage ? 'Operator’s page' : null, sourceUrl: /^https:\/\//.test(String(card.source || '')) ? card.source : null, bookingUrl: hasPage ? card.source : null,
      verifiedAt: pc && pc.status === 'confirmed' ? pc.checked_at : null, checkStatus: pc ? pc.status : null, conf: card.conf, update: hasPage ? 'operator-page' : 'none' };
  }

  function unitText(o, fr) { return o.unit ? ` / ${T(fr, o.unit)}` : ''; }
  // The one-line headline every surface uses: "From $149 CAD / adult · 3½ hours", or "3½ hours · Check current price".
  function headline(o, fr) {
    // "$25 / hour · 1 hour" says the hour twice: an hourly rate with a one-hour period shows the rate alone.
    const sameHour = o.unit === 'hour' && o.duration && Number(o.duration.minutes) === 60 && !o.duration.max_minutes;
    const dur = sameHour ? '' : formatDuration(o.duration, fr);
    const durText = dur ? (o.duration.kind === 'typical' ? `${T(fr, 'Typical visit')} ${dur}` : dur) : '';
    if (o.status === 'check' || o.amount == null) return [durText, o.label && o.status !== 'check' ? o.label : T(fr, 'Check current price')].filter(Boolean).join(' · ');
    const price = `${o.from ? `${T(fr, 'From')} ` : ''}${formatMoney(o.amount, o.currency, fr)}${unitText(o, fr)}`;
    return [price, durText].filter(Boolean).join(' · ');
  }
  function statusLabel(o, fr) {
    return T(fr, { bookable: 'Verified bookable', advertised: 'Operator-advertised', sold_out: 'Sold out for these dates', unverified: 'Price unverified', check: 'Check current price' }[o.status]);
  }
  function conditionLine(o, fr) {
    const parts = [];
    const c = fr ? (o.conditionFr || o.condition) : o.condition;
    // A condition that already states the minimum ("Minimum 2 adults; ...") is not repeated.
    if (o.minParty && o.minParty > 1 && !/^\s*minimum\b/i.test(c || '')) parts.push(T(fr, 'Minimum {n} guests', { n: o.minParty }));
    if (c) parts.push(parts.length ? c : c.charAt(0).toUpperCase() + c.slice(1));
    return parts.join(' ');
  }
  // The card's price box, for a mapped offer only: other cards keep the box they already have.
  function cardBoxHtml(venueId, fr) {
    const o = get(venueId);
    if (!o || o.origin !== 'mapped') return '';
    // Cards stay compact: the minimum party always shows; a longer condition is left to the place page's price details.
    const full = conditionLine(o, fr), minOnly = o.minParty && o.minParty > 1 ? T(fr, 'Minimum {n} guests', { n: o.minParty }) : '';
    const cond = full.length <= 56 ? full : minOnly;
    return `<div class="fd-price-context fd-offer fd-offer-${o.status}" data-offer-id="${o.venueId}"><strong>${esc(headline(o, fr))}</strong><span>${esc((fr && o.productFr) || o.product)}</span>${cond ? `<span class="fd-offer-cond">${esc(cond)}</span>` : ''}<span class="fd-offer-tag">${esc(statusLabel(o, fr))}</span></div>`;
  }
  function whenText(iso, fr) {
    if (!iso) return T(fr, 'Not re-checked yet');
    const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso);
    const d = new Date(dateOnly ? `${iso}T12:00:00-08:00` : iso);
    if (Number.isNaN(d.getTime())) return T(fr, 'Not re-checked yet');
    if (dateOnly) return d.toLocaleDateString(fr ? 'fr-CA' : 'en-CA', { timeZone: 'America/Vancouver', year: 'numeric', month: 'short', day: 'numeric' });
    return d.toLocaleString(fr ? 'fr-CA' : 'en-CA', { timeZone: 'America/Vancouver', year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + (fr ? ' (heure du Pacifique)' : ' PT');
  }
  // The place page's price details: the same record as the card, with its conditions, source and last verification.
  function detailsHtml(venueId, fr) {
    const o = get(venueId);
    if (!o || (o.amount == null && !o.duration && !o.label)) return '';
    const rows = [];
    const add = (k, v) => { if (v) rows.push(`<div><dt>${esc(T(fr, k))}</dt><dd>${v}</dd></div>`); };
    const priceBits = [];
    if (o.amount != null && o.status !== 'check') priceBits.push(esc(`${o.from ? `${T(fr, 'From')} ` : ''}${formatMoney(o.amount, o.currency, fr)}${unitText(o, fr)}`));
    else if (o.label) priceBits.push(esc(o.label));
    if (o.includes) priceBits.push(esc(T(fr, 'Includes {x}', { x: (fr && o.includesFr) || o.includes })));
    if (o.taxNote) priceBits.push(esc(o.taxNote));
    if (o.dueToday) priceBits.push(esc(T(fr, 'Due today: {x}', { x: formatMoney(o.dueToday, o.currency, fr) })));
    add('Price', priceBits.join('. '));
    const dur = formatDuration(o.duration, fr);
    add(o.duration && o.duration.kind === 'rental' ? 'Rental period' : o.duration && o.duration.kind === 'typical' ? 'Typical visit' : 'Duration', dur ? esc(dur) : '');
    add('Departures', o.departures ? esc((fr && o.departuresFr) || o.departures) : '');
    add('Condition', esc(conditionLine(o, fr)));
    if (o.noOpenDays) add('Open departures', esc(T(fr, 'None open to book online in the next {n} days. The operator may still take bookings by phone.', { n: config.window_days })));
    const why = { bookable: 'The booking system confirmed open space at this rate.', advertised: 'The operator publishes this rate. We could not see open seats, so confirm availability when you book.', unverified: 'This figure did not come from the operator’s own page or booking system.', check: 'Our last confirmation is too old, or the operator’s pages disagree. Check the current price with the operator.', sold_out: 'Nothing is open for the dates asked about.' }[o.status];
    const what = o.origin === 'mapped' ? `${T(fr, 'The lowest standard adult rate we could confirm for the next {n} days, for one adult unless a larger minimum is shown. Child prices, deposits, add-ons and restricted discounts are left out.', { n: config.window_days })} ` : '';
    add('What this price is', esc(what + T(fr, why)));
    const links = [];
    if (o.sourceUrl) links.push(`<a href="${esc(o.sourceUrl)}" target="_blank" rel="nofollow noopener">${esc(T(fr, o.sourceLabel || 'Operator’s page'))}</a>`);
    if (o.bookingUrl && o.bookingUrl !== o.sourceUrl) links.push(`<a href="${esc(o.bookingUrl)}" target="_blank" rel="nofollow noopener">${esc(T(fr, 'Booking page'))}</a>`);
    add('Source', links.length ? links.join(' · ') : o.sourceLabel ? esc(T(fr, o.sourceLabel)) : '');
    add('Last verified', esc(whenText(o.verifiedAt, fr)));
    const form = o.supportsDates ? `<form class="offer-date-check" data-offer-check="${o.venueId}"><label>${esc(T(fr, 'Date'))} <input type="date" name="date" required></label><label>${esc(T(fr, 'Guests'))} <input type="number" name="party" min="1" max="60" value="${o.minParty || 1}" inputmode="numeric"></label><button type="submit">${esc(T(fr, 'Check a date'))}</button><p class="offer-date-result" role="status" aria-live="polite"></p></form>${DATE_SCRIPT}` : '';
    const cta = o.status === 'check' && o.bookingUrl ? `<a class="offer-check-link" href="${esc(o.bookingUrl)}" target="_blank" rel="nofollow noopener">${esc(T(fr, 'Check current price'))} →</a>` : '';
    return `<section class="venue-section offer-details" id="offerDetails" data-offer-status="${o.status}"><div class="offer-head"><div class="offer-line"><strong>${esc(headline(o, fr))}</strong>${o.product ? `<span>${esc((fr && o.productFr) || o.product)}</span>` : ''}</div><span class="offer-status offer-status-${o.status}">${esc(statusLabel(o, fr))}</span></div>${conditionLine(o, fr) ? `<p class="offer-cond">${esc(conditionLine(o, fr))}</p>` : ''}${cta}<details><summary>${esc(T(fr, 'Price details'))}</summary><dl>${rows.join('')}</dl>${form}</details></section>${DETAILS_STYLE}`;
  }

  // ---------- refreshing ----------
  async function fetchText(url, headers = {}, body = null) {
    const f = fetchFn || globalThis.fetch;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const res = await f(url, { method: body ? 'POST' : 'GET', body: body || undefined, headers: { 'User-Agent': userAgent, Accept: 'text/html,application/json', ...(body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}), ...headers }, signal: ctl.signal, redirect: 'follow' });
      if (!res.ok) return { ok: false, reason: `answered ${res.status}` };
      return { ok: true, text: await res.text() };
    } catch (e) { return { ok: false, reason: 'unreachable' }; } finally { clearTimeout(timer); }
  }
  const ymd = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'America/Vancouver' }).replace(/-/g, '');
  async function readEvidence(ev, { date, party } = {}) {
    if (ev.type === 'operator-page') {
      const r = await fetchText(ev.url);
      return r.ok ? readOperatorPage(r.text, ev) : r;
    }
    if (ev.type === 'checkfront-public') {
      const day = date ? String(date).replace(/-/g, '') : ymd(now().getTime() + 86400000);
      const a = await fetchText(`https://${ev.host}/reserve/inventory/?inline=1&item_id=${ev.item_id}&start_date=${day}&end_date=${day}`);
      if (!a.ok) return a;
      const inv = readCheckfrontInventory(a.text, ev.item_id);
      if (!inv.ok) return inv;
      await wait(config.request_gap_ms);
      const b = await fetchText(`https://${ev.host}/reserve/item/?inline=1&item_id=${ev.item_id}&start_date=${day}&end_date=${day}`);
      const item = b.ok ? readCheckfrontItem(b.text) : b;
      const out = { ...inv, minParty: item.ok ? item.minParty : null, variants: item.ok ? item.variants : null };
      // With the departures mapped, ask the page's own rate check about each one: one request covers the whole window.
      if (ev.variants && ev.variants.length) {
        const qty = Math.max(1, party || 1, out.minParty || 1);
        const iso = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
        const from = iso(date ? day : ymd(now())), to = iso(date ? day : ymd(now().getTime() + config.window_days * 86400000));
        const options = [];
        for (const v of ev.variants) {
          await wait(config.request_gap_ms);
          const form = `pg_parent_id=${ev.item_id}&children=${v}&item_id=${v}&start_date=${from}&end_date=${to}&qty=${qty}&ui_date=1&ui_param=1${ev.param ? `&param[${ev.param}]=${qty}` : ''}`;
          const r = await fetchText(`https://${ev.host}/reserve/api/?call=rate`, {}, form);
          const read = r.ok ? readCheckfrontRate(r.text, { param: ev.param, party: qty }) : r;
          if (read.ok) { options.push(...read.options); if (read.minParty) out.minParty = read.minParty; }
        }
        if (options.length) out.options = options;
      }
      return out;
    }
    if (ev.type === 'checkfront-api') {
      const key = secrets[ev.host];
      if (!key) return { ok: false, reason: 'needs the operator’s booking-system key' };
      const start = date ? String(date).replace(/-/g, '') : ymd(now());
      const end = date ? start : ymd(now().getTime() + config.window_days * 86400000);
      const r = await fetchText(`https://${ev.host}/api/3.0/item/${ev.item_id}?start_date=${start}&end_date=${end}&param[${ev.param || 'guests'}]=${Math.max(1, party || 1)}`, { Authorization: `Basic ${key}`, Accept: 'application/json' });
      return r.ok ? readCheckfrontApiItem(r.text) : r;
    }
    return { ok: false, reason: 'unknown evidence type' };
  }
  async function refreshOne(venueId, opts = {}) {
    const offer = mapped[String(venueId)];
    if (!offer || !(offer.evidence || []).length) return null;
    const readings = {};
    for (const ev of offer.evidence) { readings[ev.type] = await readEvidence(ev, opts); await wait(opts.date ? 0 : config.request_gap_ms); }
    const q = decide(offer, readings, opts.date ? null : quoteOf(venueId), now().toISOString(), { dated: !!opts.date });
    if (opts.date) return q; // a visitor's date check is answered, never stored as the headline
    if (db) {
      db.prepare(`INSERT INTO service_offer_quotes (venue_id, status, amount, currency, unit, duration_minutes, min_party, detail, checked_at, ok_at) VALUES (?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(venue_id) DO UPDATE SET status=excluded.status, amount=excluded.amount, currency=excluded.currency, unit=excluded.unit, duration_minutes=excluded.duration_minutes, min_party=excluded.min_party, detail=excluded.detail, checked_at=excluded.checked_at, ok_at=excluded.ok_at`)
        .run(Number(venueId), q.status, q.amount, q.currency, q.unit, q.duration_minutes, q.min_party, JSON.stringify({ problems: q.problems, includes: q.includes || null, variant: q.variant || null, no_open_days: !!q.no_open_days }), q.checked_at, q.ok_at);
    }
    return q;
  }
  // Called from the server's 15-minute timer: refreshes each mapped offer whose last check is older than its source allows.
  async function tick({ force = false, only = null } = {}) {
    if (running) return { skipped: true };
    running = true;
    const done = [];
    try {
      for (const id of Object.keys(mapped)) {
        if (only && !only.includes(String(id))) continue;
        const offer = mapped[id];
        if (!(offer.evidence || []).length) continue;
        const q = quoteOf(id);
        const ageH = q && q.checked_at ? (now().getTime() - new Date(q.checked_at).getTime()) / 3600000 : Infinity;
        if (!force && ageH < (config.refresh_hours[primaryType(offer)] || 168)) continue;
        try { done.push({ id: Number(id), quote: await refreshOne(id) }); } catch (e) { done.push({ id: Number(id), error: String(e.message || e) }); }
      }
    } finally { running = false; }
    return { checked: done.length, done };
  }
  // A booking system's notification names the operator's host: its offers are re-quoted at once.
  function notify(host) {
    const ids = Object.keys(mapped).filter((id) => (mapped[id].evidence || []).some((e) => e.host === host));
    if (ids.length) tick({ force: true, only: ids }).catch(() => {});
    return ids.map(Number);
  }
  // A visitor's own dates and party size: price and inventory are asked for together.
  async function quoteFor(venueId, { date, party } = {}) {
    const o = get(venueId);
    if (!o || o.origin !== 'mapped' || !o.supportsDates) return { status: 'check', bookingUrl: o && o.bookingUrl };
    const q = await refreshOne(venueId, { date, party: Math.max(Number(party) || 1, 1) });
    return { status: q.status, amount: q.status === 'bookable' ? q.amount : null, currency: q.currency, unit: q.unit, durationMinutes: q.duration_minutes, minParty: q.min_party, bookingUrl: o.bookingUrl };
  }

  // ---------- coverage, for the owner ----------
  // venues: [{ id, name, region, type, free_entry, redirect_to, description, cuisine }]
  // otherPrice(v): a price the site already shows from another source (golf green fees from the Plan your visit box).
  function coverage(venues, { tourLength, otherPrice } = {}) {
    const rows = [];
    for (const v of venues || []) {
      if (v.redirect_to) continue;
      const o = get(v.id);
      const text = `${v.name} ${v.cuisine || ''} ${v.description || ''}`;
      const eligible = !!o || (!Number(v.free_entry) && (['tour', 'golf', 'winery', 'indoor', 'sport'].includes(v.type) || (v.type === 'shop' && /\brent(?:al|als|s)?\b/i.test(text)) || (v.type === 'outdoor' && /\b(lesson|rental|guided|admission|lift ticket|zipline|tour)\b/i.test(text))));
      if (!eligible) continue;
      const dur = o && (o.duration ? 'verified' : o.recordedDuration ? 'recorded' : null) || (tourLength && tourLength(v.id) ? 'owner' : null);
      let price = 'none', gap = '';
      const other = !o && otherPrice ? otherPrice(v) : null;
      if (other) { price = 'other'; gap = `Shows “${other}” from its Plan your visit box; not yet a mapped offer with a source to re-check`; }
      else if (!o) gap = 'No price researched yet';
      else if (o.status === 'bookable') price = 'bookable';
      else if (o.status === 'check') { price = 'check'; gap = (o.problems && o.problems[0]) || 'Last confirmation too old'; }
      else if (o.status === 'advertised') {
        price = o.amount != null ? 'advertised' : 'none';
        if (o.amount == null) gap = 'No single starting price (prices vary)';
        else if (o.origin === 'mapped') gap = (mapped[String(v.id)].gap || 'Bookable status needs the operator’s booking-system access');
        else if (o.origin === 'card') gap = o.checkStatus && o.checkStatus !== 'confirmed' ? `Weekly page check: ${o.checkStatus}` : 'Not mapped to a specific product and variant yet';
      } else { price = 'unverified'; gap = o.conf === 'listing' ? 'Price came from a third-party listing, not the operator' : 'No operator page on record to re-check'; }
      if (!dur) gap = gap ? `${gap}; no verified duration` : 'No verified duration';
      rows.push({ id: v.id, name: v.name, region: v.region, type: v.type, price, duration: dur || 'none', origin: o ? o.origin : null, update: o ? o.update : 'none', gap });
    }
    const count = (f) => rows.filter(f).length;
    return { rows, totals: { eligible: rows.length, bookable: count((r) => r.price === 'bookable'), advertised: count((r) => r.price === 'advertised'), unverified: count((r) => r.price === 'unverified'), check: count((r) => r.price === 'check'), noPrice: count((r) => r.price === 'none'), otherSource: count((r) => r.price === 'other'),
      durationVerified: count((r) => r.duration === 'verified'), durationRecorded: count((r) => r.duration === 'recorded'), durationOwner: count((r) => r.duration === 'owner'), durationNone: count((r) => r.duration === 'none'),
      byUpdate: rows.reduce((a, r) => { a[r.update] = (a[r.update] || 0) + 1; return a; }, {}), mapped: count((r) => r.origin === 'mapped') } };
  }

  return { get, headline, statusLabel, conditionLine, cardBoxHtml, detailsHtml, refreshOne, tick, notify, quoteFor, coverage, config, mappedIds: () => Object.keys(mapped).map(Number), isRunning: () => running };
}

const DETAILS_STYLE = `<style id="offer-details-style">
.offer-details{margin:14px 0;padding:16px 18px;border-radius:16px;background:#f6f1e6;border:1px solid #e6dcc6;color:#142c38}
.offer-details .offer-head{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:flex-start;justify-content:space-between}
.offer-details .offer-line{display:flex;flex-direction:column;gap:2px;min-width:0}
.offer-details .offer-line strong{font-size:19px;line-height:1.25}
.offer-details .offer-line span{font-size:15px;color:#55676e}
.offer-status{display:inline-block;padding:5px 11px;border-radius:999px;font-size:13px;font-weight:800;white-space:nowrap;background:#e9e2d0;color:#4a4636}
.offer-status-bookable{background:#dcefe3;color:#17553a}
.offer-status-check,.offer-status-sold_out{background:#f6e2c9;color:#7a4a00}
.offer-details .offer-cond{margin:10px 0 0;font-weight:800;color:#7a4a00}
.offer-details .offer-check-link{display:inline-flex;align-items:center;min-height:44px;margin-top:8px;font-weight:800;color:#142c38}
.offer-details details{margin-top:10px}
.offer-details summary{display:inline-flex;align-items:center;min-height:44px;cursor:pointer;font-weight:800;color:#142c38}
.offer-details dl{margin:6px 0 0;display:grid;gap:10px}
.offer-details dl div{display:grid;grid-template-columns:minmax(110px,30%) 1fr;gap:10px}
.offer-details dt{font-weight:800;font-size:14px;color:#55676e}
.offer-details dd{margin:0;font-size:15px;line-height:1.45;overflow-wrap:anywhere}
.offer-details dd a{color:#142c38;font-weight:700}
.offer-date-check{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;margin-top:14px}
.offer-date-check label{display:flex;flex-direction:column;gap:4px;font-size:14px;font-weight:800}
.offer-date-check input{min-height:44px;padding:8px 10px;border:1px solid #cdbf9f;border-radius:10px;font:inherit;font-size:16px;background:#fff}
.offer-date-check button{min-height:44px;padding:8px 18px;border:0;border-radius:999px;background:#142c38;color:#fff;font:inherit;font-weight:800;cursor:pointer}
.offer-date-result{flex-basis:100%;margin:0;font-weight:700}
@media (max-width:520px){.offer-details dl div{grid-template-columns:1fr;gap:2px}}
</style>`;
const DATE_SCRIPT = `<script>(function(){document.addEventListener('submit',function(e){var f=e.target.closest&&e.target.closest('[data-offer-check]');if(!f)return;e.preventDefault();
var out=f.querySelector('.offer-date-result'),fr=document.documentElement.lang==='fr';out.textContent=fr?'Vérification…':'Checking…';
fetch('/api/offers/'+f.getAttribute('data-offer-check')+'/quote?date='+encodeURIComponent(f.date.value)+'&party='+encodeURIComponent(f.party.value)).then(function(r){return r.json();}).then(function(q){
if(q.status==='bookable')out.textContent=(fr?'Disponible : ':'Available: ')+'$'+q.amount+' '+(q.currency||'')+' / '+(q.unit||'');
else if(q.status==='sold_out')out.textContent=fr?'Complet à ces dates.':'Sold out for these dates.';
else out.textContent=fr?'Vérifiez le prix actuel auprès de l’exploitant.':'Check the current price with the operator.';
}).catch(function(){out.textContent=fr?'Vérifiez le prix actuel auprès de l’exploitant.':'Check the current price with the operator.';});});})();</script>`;

module.exports = { createServiceOffers, pickLowest, decide, formatDuration, formatMoney, durationFromBasis, readOperatorPage, readCheckfrontInventory, readCheckfrontItem, readCheckfrontRate, readCheckfrontApiItem, STATUSES, DEFAULT_CONFIG };
