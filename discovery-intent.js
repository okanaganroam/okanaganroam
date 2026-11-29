// Shared discovery-intent interpreter (Phase 1, 2026-09-25).
//
// Turns a visitor's natural-language request ("restaurants in Whistler",
// "plan 3 days in Squamish with kids", "events this weekend") into a
// validated DiscoveryIntent: a plain object whose every value is drawn from
// Whistler Roam's EXISTING taxonomy -- the region slugs, venue types, the
// badge features (BOOL_FIELDS), the live collection kinds, the outdoor activities,
// the cuisines already in the database, the What's On presets and event
// categories. Hero Search and Build My Trip will both consume this object in
// later phases; nothing consumes it yet.
//
// This module is deliberately PURE: no database, no network, no server
// state. The caller passes in the taxonomy (see buildDiscoveryTaxonomy() in
// server.js), so the module can be tested in isolation and can never reach
// past the values it was given. It never produces a venue id, name, URL,
// price, rating or event -- the only venue it can ever name is an exact
// name match against the taxonomy's own venue list (itself read from the
// database), and it returns that venue's id/region/type/slug, never a URL.
//
// Deterministic by design. A future, optional AI interpreter may produce a
// CANDIDATE intent for requests this parser cannot resolve; that candidate
// must go through validateDiscoveryIntent() below, the same strict local
// validation, before anything trusts it. No AI is called from here.

'use strict';

const SITE = require('./trip-site.js');
const DISCOVERY_INTENT_VERSION = 1;
const DISCOVERY_MAX_TEXT_LENGTH = 500;
const DISCOVERY_MODES = ['find', 'recommend', 'plan', 'events', 'navigate', 'unknown'];
const DISCOVERY_OCCASIONS = ['date_night', 'romantic', 'rainy_day', 'family', 'celebration', 'group_getaway', 'relaxing', 'adventure', 'adults'];
const DISCOVERY_WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const DISCOVERY_DAYPARTS = ['morning', 'afternoon', 'evening'];
const DISCOVERY_MAX_DAYS = 7;
// Editorial collections a visitor can ask for by name. Operational kinds
// (advisory) and structural ones (activity_*, fd_*) are reached through
// other fields (activities, types), never as a "collection" request.
const DISCOVERY_COLLECTION_KINDS = ['hidden_gem', 'local_favorite', 'dog_friendly'];

// Occasions are HEURISTICS, never verified venue attributes: no database
// column says a venue is romantic or indoor. Each one carries the note the
// UI must show so a heuristic is never presented as a fact.
const DISCOVERY_OCCASION_NOTES = {
  date_night: 'Heuristic: ranked for a date night from existing venue types, features and descriptions -- not a verified venue attribute.',
  romantic: 'Heuristic: ranked as romantic from existing venue types, features and descriptions -- not a verified venue attribute.',
  rainy_day: `Heuristic: favours indoor venue types. ${SITE.brand} does not track weather or verify that a venue is indoors.`,
  family: 'Heuristic: favours family-oriented places. Only the kid_friendly badge is a verified venue attribute.',
  celebration: SITE.heuristicNotes.celebration,
  group_getaway: SITE.heuristicNotes.group_getaway,
  relaxing: SITE.heuristicNotes.relaxing,
  adventure: 'Heuristic: favours active outdoor stops (adventure, hiking, cycling, water) -- not a verified venue attribute.',
  adults: SITE.heuristicNotes.adults,
};

// ---------- text normalization ----------

const CONTRACTION_WORDS = { d: 'would', re: 'are', ve: 'have', ll: 'will', m: 'am' };
function normalizeDiscoveryText(text) {
  if (typeof text !== 'string') return '';
  return text
    .slice(0, DISCOVERY_MAX_TEXT_LENGTH)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // café -> cafe
    .toLowerCase()
    .replace(/[‘’`]/g, "'")
    // Step 1 (2026-09-29): pronoun contractions and negations are expanded
    // before apostrophes are dropped, so "we'd" never reads as "wed"
    // (Wednesday). Only after a pronoun / auxiliary, so venue names such as
    // "Bless'd" or "Press'd" normalize exactly as before.
    .replace(/\b(i|we|you|they|he|she|it|that|there|who|what)'(d|re|ve|ll|m)\b/g, (m, w, c) => `${w} ${CONTRACTION_WORDS[c]}`)
    .replace(/\bwon't\b/g, 'will not')
    .replace(/\bcan't\b/g, 'can not')
    .replace(/\b(do|does|did|is|are|was|were|could|would|should|have|has|had)n't\b/g, '$1 not')
    .replace(/'s\b/g, 's') // "what's" -> "whats", "joe's" -> "joes"
    .replace(/[-–—_/]/g, ' ') // "dog-friendly" == "dog friendly", "3-day" == "3 day"
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s']/g, ' ')
    .replace(/'/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------- travel noise (2026-11-05) ----------
// Where a visitor is travelling FROM, and how they arrive, say nothing about what to do here ("flying in from Sydney",
// "we land at Kelowna airport", "a 5 hour layover", "couple in our 60s", "free time from 3pm"). They were being searched
// for as places to eat ("Nothing matching 'sydney' was available") and a layover returned no plan at all.
// Only on the visitor's own words, after an exact venue-name match, so "Kelowna Airport" the venue still resolves.
const ORIGIN_PLACES = require('./vocabulary.js').sharedList('originPlaces').map((p) => normalizeDiscoveryText(String(p))).filter(Boolean).sort((a, b) => b.length - a.length);
const ORIGIN_RE = ORIGIN_PLACES.length ? new RegExp(`\\bfrom (?:the )?(?:${ORIGIN_PLACES.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'g') : null;

// "two days Kelowna and one day Vernon", "2 nights Penticton then 2 nights Vernon": one trip of the total length through both towns.
const STAY_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };
function mergeSegmentStays(text) {
  const num = '(\\d|one|two|three|four|five|six|seven)', unit = '(days?|nights?)', place = "((?:[a-z]+ ){0,1}[a-z]+)";
  const re = new RegExp(`\\b${num} ${unit} (?:in |at |around |near )?${place} (?:and|then|followed by|and then|after that|plus) ${num} ${unit} (?:in |at |around |near )?${place}\\b`, 'i');
  return String(text).replace(re, (m, n1, u1, p1, n2, u2, p2) => {
    // A town, not an activity: "2 days in Kelowna and 1 day hiking" is one town and a hike.
    const ACTIVITY = /^(?:hik\w*|bik\w*|cycl\w*|wine\w*|vineyards?|beer|brew\w*|food|golf\w*|beach\w*|lunch|dinner|brunch|breakfast|coffee|cafes?|spa|ski\w*|relax\w*|rest|shopping|sightseeing|exploring|fun|swim\w*|boat\w*|kayak\w*|couple|family|kids|friends|with|for|wineries|winery)$/;
    const town = (w) => { const out = []; for (const x of w.split(' ')) { if (ACTIVITY.test(x)) break; out.push(x); } return out.join(' '); };
    const rest2 = p2; p1 = town(p1); p2 = town(p2);
    if (!p1 || !p2 || p1 === p2) return m;
    const tail = rest2.slice(p2.length);
    const a = STAY_WORDS[n1.toLowerCase()] || Number(n1), b = STAY_WORDS[n2.toLowerCase()] || Number(n2);
    const nights = /^night/i.test(u1) || /^night/i.test(u2);
    const total = nights ? a + b + 1 : a + b;
    if (!(total >= 2 && total <= 7)) return m;
    return `${total} days in ${p1} and ${p2}${tail}`;
  });
}

// Times said plainly: "free between 2 and 5" is from 2pm to 5pm; "home by 6" is by 6pm; "free after 4pm" is after 4pm.
// (Used on the normalised words and on the request's own text.)
function plainClockTimes(text) {
  const clockPart = (h, ap) => (ap ? `${h}${ap}` : (parseInt(h, 10) >= 1 && parseInt(h, 10) <= 8 ? `${h}pm` : `${h}`));
  return String(text)
    .replace(/\b(?:(?:free|available|around|out) )?between (\d{1,2}(?::30| ?30)?) ?(am|pm)? (?:and|to|-) (\d{1,2}(?::30| ?30)?) ?(am|pm)?(?![\d:])/gi, (m, a, ap1, b, ap2) => ` from ${clockPart(a, ap1 || ap2)} to ${clockPart(b, ap2)} `)
    .replace(/\b(home|back|done|finished|finish|return|back at the hotel|back to the hotel) by (\d{1,2}(?::30)?)(?! ?(?:am|pm|a m|p m|o clock|:))\b/gi, (m, w, h) => `${w} by ${clockPart(h, '')}`)
    .replace(/\b(?:free|available) (?=(?:after|before|from|until|till|at|between) \d)/gi, ' ');
}

// A named holiday with a fixed date ("fireworks on Canada Day", "dinner on Valentine's Day") is that date.
function fixedHolidayDates(text, keepName = false) {
  const dateOf = (h) => {
    const k = h.toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ');
    if (k === 'remembrance day') return 'november 11';
    if (k === 'canada day') return 'july 1';
    if (k === 'christmas eve') return 'december 24';
    if (k === 'christmas day') return 'december 25';
    if (k === 'christmas week') return 'december 27'; // Dec 25 itself is mostly closed
    if (k === 'boxing day') return 'december 26';
    if (/^new ?years? ?s? eve$/.test(k)) return 'december 31';
    if (/^new ?years? ?s? day$/.test(k)) return 'january 1';
    if (/^valentines? ?s? day$/.test(k)) return 'february 14';
    return null;
  };
  return String(text).replace(/\b(?:on |for )?(remembrance day|canada day|christmas eve|christmas day|christmas week|boxing day|new[ ’']?years?[ ’']?s? eve|new[ ’']?years?[ ’']?s? day|valentine[ ’']?s? day)(?: week)?(?! (?:long )?weekend)\b/gi, (m, h) => (dateOf(h) ? (keepName ? ` ${h} on ${dateOf(h)} ` : ` on ${dateOf(h)} `) : m)).replace(/\s+/g, ' ');
}

// "in 2 weeks", "in ten days", "a week from Friday" is not read by the date reader; "in N days/weeks" becomes that date.
function plainRelativeDates(text, now = new Date()) {
  // "can't walk much", "bad knees", "limited mobility": step-free access is not listed (it is said so), and trails are out.
  text = String(text).replace(/\b(?:(?:can['’ ]?t|cannot|can not|doesn['’ ]?t|does not|don['’ ]?t|do not|won['’ ]?t) (?:walk|hike) (?:much|far|well|long)|(?:trouble|difficulty|problems?) (?:with )?walking|bad (?:knees|hips|back|legs)|(?:limited|reduced) mobility|mobility (?:issues?|limitations?|problems?|challenges?)|(?:uses|using|with) a (?:walker|cane|rollator)|walks? slowly|slow walkers?)\b/g, ' accessible no hiking ');
  // "an hour to kill", "time to kill", "kill some time": a stretch of free time, not words to search for.
  text = String(text).replace(/\b(an|one|1) hour (?:to|2) kill\b/g, ' 1 hours ').replace(/\b(\d{1,2}|two|three|four|five) hours? (?:to )?kill\b/g, ' $1 hours ').replace(/\b(?:some |a little |a bit of |extra )?time to kill\b|\bkill(?:ing)? (?:some |a little |an? )?(?:time|hour|afternoon|morning|evening)\b/g, ' ');
  // A short layover ("3 hours between flights in Whistler") is a time box too: it was planned as a whole day, 9 AM to dinner.
  text = String(text).replace(/^(\W*(?:(?:we|i)(?: only| just)? (?:have|got) )?(?:about |around )?(?:[1-4]|an?|one|two|three|four) (?:hours?|hrs?))(?: long)? (?:between flights|layover|lay over|stopover)\b/i, '$1');
  // A bare time box ("we have 2 hours in Vernon") with nothing to do in it: a coffee and an easy walk fill it.
  if (/^\W*(?:(?:we|i)(?: only| just)? (?:have|got) )?(?:about |around )?(?:\d{1,2}|an?|one|two|three|four) (?:hours?|hrs?)(?: [a-z]+ [a-z]+)?(?: (?:in|around|near|at|downtown) [a-z ]+?)?(?: (?:tomorrow|today|tonight|right now|this (?:morning|afternoon|evening)|on [a-z]+|at (?:noon|\d{1,2}(?::\d\d)? ?(?:am|pm)?)))*\W*$/i.test(String(text).replace(/\s+/g, ' ').trim()) && !/\b(?:flights?|layover|airport)\b/i.test(text)) {
    // One hour only fits one stop; a coffee and a walk together run well past it.
    text = String(text).replace(/\s+/g, ' ').trim() + (/(?:^|\W)(?:an?|one|1) (?:hours?|hrs?)\b/i.test(text) ? ' a cafe' : ' a cafe and an easy walk');
  }
  // "Thursday to Sunday", "arriving Friday, leaving Monday": a trip of that many days starting on the first weekday.
  {
    const WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const wdRe = '(sunday|monday|tuesday|wednesday|thursday|friday|saturday)';
    const days = (a, b) => ((WD.indexOf(b) - WD.indexOf(a) + 7) % 7) + 1;
    const t0 = String(text);
    if (!/\b\d{1,2}[ -]?(?:days?|nights?)\b/i.test(t0)) {
      text = t0
        .replace(new RegExp('\\b(?:arriv(?:e|es|ing)|land(?:s|ing)?|get(?:ting)? in|check(?:ing)? in|fly(?:ing)? in|coming|visit(?:ing)?)(?: on)? ' + wdRe + '\\b(?:[^.!?]{0,40}?)\\b(?:leav(?:e|es|ing)|depart(?:s|ing)?|fly(?:ing)? out|check(?:ing)? out|head(?:ing)? home|going home|returning|back)(?: on)? ' + wdRe + '\\b', 'gi'),
          (m, a, b) => ` ${days(a.toLowerCase(), b.toLowerCase())} days starting ${a.toLowerCase()} `)
        .replace(new RegExp('(?<!\\bopen )\\b(?:from )?' + wdRe + '(?: night| evening| morning| afternoon)? (?:to|through|thru|until|till) (?:the )?' + wdRe + '\\b', 'gi'),
          (m, a, b) => (a.toLowerCase() === b.toLowerCase() ? m : ` ${days(a.toLowerCase(), b.toLowerCase())} days starting ${a.toLowerCase()} `));
    }
  }
  // "Friday in Penticton, Saturday in Naramata, Sunday brunch in Summerland": one trip through the towns, one day each.
  {
    const WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const seg = '(sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?: night| evening| morning| afternoon)?(?: (?:brunch|lunch|dinner|breakfast))? (?:in|at|around|near) ((?:[a-z]+)(?: (?:[a-z]+))?)';
    const re = new RegExp('\\b' + seg + '(?:,? (?:and |then )?' + seg + ')+', 'gi');
    text = String(text).replace(re, (m) => {
      const parts = [...m.matchAll(new RegExp(seg, 'gi'))].map((x) => ({ d: x[1].toLowerCase(), place: x[2].toLowerCase().trim() }));
      const places = [...new Set(parts.map((x) => x.place))];
      if (parts.length < 2 || places.length < 2) return m;
      const n = ((WD.indexOf(parts[parts.length - 1].d) - WD.indexOf(parts[0].d) + 7) % 7) + 1;
      if (n < parts.length || n > 7) return m;
      return ` ${n} days in ${places.slice(0, -1).join(', ')} and ${places[places.length - 1]} starting ${parts[0].d} `;
    });
  }
  // "one nice dinner and the rest casual": the rest of the trip has no kind of place to look for.
  text = String(text).replace(/\b(?:and |but )?(?:the )?rest (?:is |are |will be |being )?(?:casual|relaxed|easy|simple|low[ -]key|flexible)\b/gi, ' ');
  const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, twelve: 12, fourteen: 14 };
  const M = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  return String(text).replace(/\b(?:in|within) (?:about |around )?(\d{1,2}|one|two|three|four|five|six|seven|ten|twelve|fourteen) (days?|weeks?)(?! (?:ago|away|long|time))\b(?!\s+(?:in|at|around) [a-z]+ (?:for|to))/gi, (m, n, unit) => {
    const count = /^\d/.test(n) ? Number(n) : words[n.toLowerCase()];
    const days = /^week/i.test(unit) ? count * 7 : count;
    if (!(days >= 2 && days <= 31)) return m;
    const d = new Date(now.getTime() - 7 * 3600000 + days * 86400000); // the Okanagan's calendar day
    return ` on ${M[d.getUTCMonth()]} ${d.getUTCDate()} `;
  });
}

// Next occurrence of a Canadian long weekend, as "<month> <d> to <month> <d>" (Saturday to Monday, or the days around the date).
function holidayWeekendDates(name, now = new Date()) {
  const M = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const nthMonday = (y, m, n) => { const d = new Date(Date.UTC(y, m, 1)); d.setUTCDate(1 + ((8 - d.getUTCDay()) % 7) + (n - 1) * 7); return d; };
  const easter = (y) => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451); const mo = Math.floor((h + l - 7 * m + 114) / 31) - 1, da = ((h + l - 7 * m + 114) % 31) + 1; return new Date(Date.UTC(y, mo, da)); };
  const monday = (y) => {
    switch (name) {
      case 'thanksgiving': return nthMonday(y, 9, 2);
      case 'labour day': case 'labor day': return nthMonday(y, 8, 1);
      case 'family day': return nthMonday(y, 1, 3);
      case 'victoria day': { const d = new Date(Date.UTC(y, 4, 24)); d.setUTCDate(24 - ((d.getUTCDay() + 6) % 7)); return d; }
      case 'easter': { const d = easter(y); d.setUTCDate(d.getUTCDate() + 1); return d; }
      case 'remembrance day': return new Date(Date.UTC(y, 10, 11));
      case 'canada day': return new Date(Date.UTC(y, 6, 1));
      default: return null;
    }
  };
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  for (const y of [now.getUTCFullYear(), now.getUTCFullYear() + 1]) {
    const mon = monday(y);
    if (!mon) return null;
    if (mon.getTime() < today) continue;
    // Monday holidays run Saturday to Monday. Canada Day is July 1 and the days that make a break of it (at most four).
    const start = new Date(mon), end = new Date(mon);
    if (name === 'canada day') {
      const w = mon.getUTCDay();
      if (w === 6) end.setUTCDate(end.getUTCDate() + 2);
      else if (w === 0) end.setUTCDate(end.getUTCDate() + 1);
      else if (w === 1) start.setUTCDate(start.getUTCDate() - 2);
      else end.setUTCDate(end.getUTCDate() + Math.min(3, 7 - w));
    } else start.setUTCDate(start.getUTCDate() - 2);
    const f = (d) => `${M[d.getUTCMonth()]} ${d.getUTCDate()}`;
    return ` ${f(start)} to ${f(end)} ${start.getUTCFullYear()} `;
  }
  return null;
}
// Sport test 7 (2026-11-20; "golf on thanksgiving vernon" was no date, though Canada Day was): a Monday holiday named on
// its own (not "... weekend") is the next one's date ("on october 11 2027").
function movingHolidayDate(name, now = new Date()) {
  const w = holidayWeekendDates(name, now);
  const m = w && /(\w+) (\d{1,2}) to (\w+) (\d{1,2}) (\d{4})/.exec(w);
  if (!m) return null;
  // The weekend runs Saturday to Monday: the holiday is its last day (Canada Day keeps its own July 1).
  return name === 'canada day' ? ` on july 1 ${m[5]} ` : ` on ${m[3]} ${m[4]} ${m[5]} `;
}
function movingHolidayDates(text, now = new Date()) {
  return String(text).replace(/\b(?:on |for )?(thanksgiving|labou?r day|victoria day|(?<!\ba )family day|easter monday|bc day|b c day)(?: day| monday)?(?! (?:long )?weekend)\b/g, (m, h) => {
    const k = h === 'labor day' ? 'labour day' : h === 'easter monday' ? 'easter' : h;
    if (k === 'bc day' || k === 'b c day') { const y = now.getUTCFullYear(); for (const yy of [y, y + 1]) { const d = new Date(Date.UTC(yy, 7, 1)); d.setUTCDate(1 + ((8 - d.getUTCDay()) % 7)); if (d.getTime() >= Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())) return ` ${h} on august ${d.getUTCDate()} ${yy} `; } return m; }
    const d = movingHolidayDate(k, now);
    return d ? ` ${h}${d}` : m;
  }).replace(/\s+/g, ' ');
}
function stripTravelNoise(normalized) {
  let s = ` ${mergeSegmentStays(normalized)} `;
  if (ORIGIN_RE) s = s.replace(ORIGIN_RE, ' ');
  // "4 hours between flights, stuck at the airport" is a layover.
  s = s.replace(/\bbetween (?:a |the |my |our )?(?:meetings?|conference|appointments?|work|calls?|sessions?)( (?:in|at) [a-z]+(?: [a-z]+)?)? and (?:my |our |the |a )?(?:flights?|plane|departure)\b/g, ' layover $1 ').replace(/\bbetween (?:my |our |the |two )?(?:flights?|connections?|connecting flights?|planes?)\b/g, ' layover ').replace(/\bstuck\b/g, ' ');
  s = s.replace(/\bsit ?down\b/g, ' ').replace(/\s+/g, ' ');
  const arriving = /\b(?:land|lands|landing|landed|arrive|arrives|arriving|arrived|fly|flying|flight|layover|lay over|stopover|connecting)\b/.test(s);
  if (arriving) {
    // "land at Kelowna airport" is Kelowna; the airport itself is not a thing to search for.
    s = s.replace(/\b(?:international )?airport\b/g, ' ');
    s = s.replace(/\b(?:we|i|they|were|im) (?:will |would |am |are )?(?:land|arrive)\b/g, ' ').replace(/\b(?:landing|landed|arriving|arrived|flying in(?:to)?|fly in(?:to)?|flying to)\b/g, ' ');
  }
  s = s.replace(/\b(\d+(?: and a half)?|an?|one|two|three|four|five|six|seven|eight) hours?(?: long)? (?:lay over|layover|stopover)\b/g, '$1 hours things to do').replace(/\b(?:lay over|layover|stopover)s?\b/g, ' things to do ').replace(/\bfree (?:time|window|hours)\b/g, ' things to do ');
  s = s.replace(/\b(?:a |the |our )?(?:conference|convention|work trip|business trip)\b/g, ' ');
  s = s.replace(/\b(?:solo )?(?:traveller|traveler|tourist)s?\b/g, ' ');
  // Money is no object: an upscale trip ("no" would otherwise read as a refusal of "object").
  s = s.replace(/\b(?:money|cost|price|expense|budget)s? (?:is |are )?no (?:object|issue|concern|problem|limit)\b/g, ' luxury ').replace(/\bno (?:budget|expense) (?:limit|spared)\b/g, ' luxury ');
  // A nap in the middle of the day is a pacing wish, not a place; a named kind of party is a celebration.
  s = s.replace(/\b(?:with |and )?(?:a |an |the )?(?:nap|naps|naptime|nap time)\b(?: in the middle(?: of the day)?| midday| after lunch)?/g, ' ');
  // Tour test 6 (Whistler, 2026-11-17): a kids' birthday party is an activity for kids (it planned only a restaurant as a
  // grown-up celebration): "kids birthday", "birthday party activity for 8-year-olds", « fête d'anniversaire pour enfants ».
  s = s.replace(/\b(?:kids?|children|childs?|toddlers?) ?s? birthday(?: party| parties)?(?: activit(?:y|ies))?\b|\bbirthday (?:party |parties )?(?:activit(?:y|ies) |ideas? |fun )?(?:for|with) (?:the |my |our |a |an |some )?(?:kids?|children|\d+ ?-?(?:year|yr)[- ]?olds?|(?:\d+ )?(?:boys?|girls?)|son|daughter|little ones)\b/g, ' kids activities ');
  s = s.replace(/\b(?:retirement|birthday|farewell|graduation|engagement|office|staff|company|christmas|holiday|going away|baby shower) (?:party|parties|do)\b/g, ' celebration ');
  s = s.replace(/\bschool (?:group|trip|class|field trip)\b/g, ' kids ');
  // "a sunset dinner" is a dinner, not a lookout plus a dinner. Sites with lake-view listings read it as dinner with a lake view;
  // SITE.sunsetDinner says how (a site with almost no lake-view listings would get an empty plan).
  s = s.replace(SITE.sunsetDinner.re, SITE.sunsetDinner.reading);
  // A baby's age in months ("a 6 month old").
  s = s.replace(/\b\d{1,2}[ -]?(?:months?|mos?)[ -]?old\b|\b\d{1,2} months?(?= old| and)\b/g, ' ');
  // Why they want a quiet place is theirs ("to write", "to read").
  s = s.replace(/\b(?:to|and) (?:write|read|work|study|paint|think|journal|recharge)\b/g, ' ').replace(/\b(?:writing|reading|painting) retreat\b/g, ' quiet ');
  s = s.replace(/\b(?:aged?|ages) \d{1,2}(?: (?:and|to|or|through|-) \d{1,2})?\b/g, ' ').replace(/\b\d{1,2} (?:years? old|year olds?|yo)\b/g, ' ');
  // "from the other side of the world" is where they live. "wedding guests" are visitors; "retired" is an age; the lights of
  // a Christmas lights trip are the Christmas events; cherry blossom time is gardens.
  s = s.replace(/\b(?:from )?(?:the )?(?:other|far) side of the (?:world|globe|planet)\b|\bhalf ?way (?:across|around) the (?:world|globe)\b|\bwedding guests?\b/g, ' ');
  s = s.replace(/\b(?:christmas|holiday|xmas) lights?(?: displays?| shows?| festivals?)?\b/g, ' christmas ').replace(/\b(?:cherry |apple |spring )?blossoms?(?: time| season)?\b/g, ' gardens ');
  s = s.replace(/\b(?:retired|retirees?)\b/g, ' seniors ');
  // "in four months" / "in 10 weeks": the month they will be here, so the season rules apply (not today's).
  s = s.replace(/\bin (?:about |around |roughly )?(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|a few|a couple of) (month|months|week|weeks)\b/g, (m, n, unit) => {
    const words = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, 'a few': 3, 'a couple of': 2 };
    const count = /^\d/.test(n) ? Number(n) : words[n];
    const days = /^month/.test(unit) ? count * 30 : count * 7;
    if (!(days > 31)) return m; // within the next month: leave it to the date reader
    const when = new Date(Date.now() + days * 86400000);
    return ` in ${['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'][when.getUTCMonth()]} `;
  });
  // "What's open right now in Vernon" asks for things to do that are open (the hours check does the rest).
  s = s.replace(/\b(?:whats|what is|is anything|anything|what s) open\b/g, ' things to do ');
  // A beer, cider or distillery "tour" is a run of breweries, cideries or distilleries (it picked a farm tour).
  s = s.replace(/\b(?:craft )?(?:beer|brewery|brewpub|brew) (?:tours?|tastings?|hopping|trail)\b/g, ' brewery crawl ').replace(/\b(?:cider|cidery) (?:tours?|trail)\b/g, ' cidery crawl ').replace(/\b(?:distillery|spirits|gin|whisky|whiskey) (?:tours?|trail)\b/g, ' distillery crawl ');
  // "for my sister's wedding" is why they are here; "we have the Friday free" is a day, not a search word.
  s = s.replace(/\bfor (?:my |our |a |the )?(?:\w+s )?wedding\b/g, ' ').replace(/\b(?:have|got) (?:the |a )?(\w+day|weekend|afternoon|morning|evening|day) free\b/g, ' on $1 ');
  // Notes about the person, not places: "remote worker", "solo", "riding", "cold and rainy", "first week of", "bachelor party".
  s = s.replace(/\b(?:remote|digital nomad|freelance) (?:workers?|work|working)\b/g, ' ').replace(/\bsolo\b/g, ' ').replace(/\b(?:bachelor|bachelorette|stag|stagette|hen) (?:party|parties|weekend|trip|do)\b/g, ' celebration ');
  s = s.replace(/\b(?:we )?(?:need|want) (?:to )?(?:go )?riding\b|\briding the\b/g, ' ').replace(/\bcold and (?=rainy|wet)/g, ' ').replace(/\b(?:the )?(?:first|second|third|last) week of\b/g, 'in');
  // Plain talk around the plan: "before our flight", "spending 2 nights", "stopping for lunch", "beginners", fall "colours"; transit means no car; spring break is March.
  s = s.replace(/\b(?:before|until|till) (?:our|my|the|his|her) (?:flight|train|bus|ferry|shuttle|pickup|check in|checkin)\b/g, ' ').replace(/\b(?:spending|staying|stopping|stop)(?: for)?(?= (?:\d|one|two|three|four|five|a |an |the |lunch|dinner|breakfast|coffee))/g, ' ');
  s = s.replace(/\b(?:relying on|rely on|using|taking|by) (?:public )?(?:transit|buses|the bus|bus)\b|\b(?:we )?(?:don t|do not|dont) (?:have a car|drive)\b/g, ' no car ');
  s = s.replace(/\b(?:first time|first timers?|beginners?|newbies?|novices?)\b/g, ' ').replace(/\b(?:fall|autumn) colou?rs?\b|\bcolou?rs\b/g, ' ');
  s = s.replace(/\bspring break(?: week)?\b/g, ' in march ');
  // More plain talk: "Instagrammable" is a view, "locals only / no tourist traps" is hidden gems, a car and a rack, 3 generations, "do together", a snowy day is an indoor day.
  s = s.replace(/\s+/g, " ").replace(/\b(?:most )?(?:instagram(?:m)?able|photogenic|picture perfect)\b/g, ' viewpoints ').replace(/\b(?:locals? only|only locals?|(?:no|not|without|avoid) (?:the )?(?:tourist )?traps?|off the beaten (?:path|track))\b/g, ' hidden gems ');
  s = s.replace(/\b(?:\d|two|three|four|five) generations?\b/g, ' ').replace(/\bdo together\b/g, ' do ').replace(/\b(?:i|we) (?:have|got|bring|are bringing) (?:a|our|my) (?:car|rental|van|suv)(?: with (?:a |our )?(?:bike|roof|bikes) ?racks?)?\b/g, ' ');
  // Sport test 6 (2026-11-20; "cold day, something indoor in Kelowna" left the indoor arena out and noted "cold"): a cold day
  // is an indoor day too.
  s = s.replace(/\b(?:a )?(?:snowy|snowing|snowstorm|stormy|freezing|cold|chilly|frigid|bitter(?:ly)? cold|really cold|very cold) (?:day|days|afternoon|morning|evening|weekend)\b/g, ' a rainy day ');
  // "six year olds", "a group of 6 guys", "bus tour group": ages and head counts, not places.
  s = s.replace(/\b(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen) (?:years? old|year olds?|yo)\b/g, ' kids ');
  s = s.replace(/\b(?:coach|bus|motorcoach) (?:tour )?(?:group|trip)\b/g, ' ');
  s = s.replace(/\b(?:a )?(?:group|party|crew|gang|bunch) of (\d{1,3}|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty) (?:guys|girls|ladies|gals|boys|men|women|people|folks|adults|friends|colleagues|coworkers|seniors|retirees|students|kids|teens|teenagers|members|guests)\b/g, ' $1 friends ');
  s = plainClockTimes(s);
  // Plain phrases: "cheap as possible", "avoid crowds", "exactly 3".
  s = s.replace(/\b(?:as )?cheap(?:ly)? as (?:possible|we can|you can)\b|\bcheapest possible\b/g, ' budget ').replace(/\b(?:avoid(?:ing)?|away from|no|not|without|skip) (?:the )?(?:crowds?|crowded|busy)\b|\buncrowded\b/g, ' quiet ').replace(/\bexactly (?=\d|one|two|three|four|five)/g, ' ');
  // "a family week", "week long", "weeklong", "a fortnight": a week (or two) of the trip.
  s = s.replace(/\b(?:(?:a|our|the|one|1) )?((?:(?:family|beach|wine|summer|winter|ski|relaxing|relaxed|little|whole|full|nice|lovely|great|long|quiet|romantic|fun|adventure|foodie|dream|perfect|first|last) )+)week\b/g, ' a week $1 ').replace(/\bweek ?-?long\b/g, ' a week ').replace(/\b(?:a )?fortnight\b/g, ' two weeks ');
  // "dinner at a Thai restaurant" is one Thai dinner, not a dinner plus a separate Thai restaurant.
  s = s.replace(/\b(dinner|lunch|breakfast|brunch|supper) (?:at|in|from|with) (?:a|an|the|some) (italian|thai|sushi|japanese|chinese|indian|mexican|greek|french|korean|vietnamese|pizza|steak|seafood|vegan|vegetarian|mediterranean|middle eastern|bbq|burger|ramen|tapas)(?: food)? (?:restaurants?|places?|spots?|joints?|eateries|eatery)\b/g, ' $2 $1 ');
  s = s.replace(/\b(dinner|lunch|breakfast|brunch|supper) (?:at|in|from) (?:a|an|the|some) (nice|good|great|fancy|romantic|cozy|casual|local|lovely|decent|quiet|upscale|special|favourite|favorite) (?:restaurants?|places?|spots?)\b/g, ' $2 $1 ');
  s = s.replace(/\b(dinner|lunch|breakfast|brunch|supper) (?:at|in|from) (?:a|an|some) (?:restaurants?|places?|spots?|eateries|eatery)\b/g, ' $1 ');
  // "10 girls", "8 guys", "a crew of 12 ladies": head counts of friends, not places.
  s = s.replace(/\b(\d{1,3}|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty) (?:girls|guys|ladies|gals|boys|women|men)\b/g, ' $1 friends ');
  // "4 players", "a foursome", "one round of golf": party size and golf wording, not places.
  s = s.replace(/\b(\d{1,2}|two|three|four|five|six|eight|ten|twelve) (?:players|golfers)\b/g, ' $1 friends ');
  s = s.replace(/\b(?:a|one|another|the next) rounds? of (drinks?|beers?|cocktails?|wine)\b/g, ' $1 ');
  // Sport test 12 (2026-11-21; "golf … 9 hole after work": "hole" became a word): "9 hole", "9-hole", "nine holes" and
  // "18 holes" are a round's length. With no "golf" in the request, they ask for golf.
  const HOLES_RE = /\b(?:18|eighteen|nine|9)[- ]?holes?\b(?: (?:round|course|game))?/g;
  if (!/\bgolf/.test(s) && HOLES_RE.test(s)) s = s.replace(HOLES_RE, ' golf ');
  if (/\bgolf/.test(s)) {
    // Sport test 7 (2026-11-20): "round of golf then dinner" lost its golf with the words: "of golf" stays golf.
    s = s.replace(/\b(?:(?:a|one|1|two|2) )?rounds?( of golf)?\b(?! of (?:drinks?|beers?|applause))|\b(?:18|eighteen|nine|9)[- ]?holes?\b(?: (?:round|course|game))?|\b(?:foursome|threesome|twosome)\b/g, (m, g) => (g ? ' golf ' : ' '));
  }
  // "no early mornings", "we like to sleep in", "late starts": a slow start, which the planner reads as a relaxed pace.
  s = s.replace(/\b(?:no|nothing|not|avoid|without) (?:any )?early (?:mornings?|starts?|wake ?ups?|alarms?)\b|\b(?:we|i) (?:like|love|want|prefer|need) to sleep in\b|\bsleep(?:ing)? in\b|\blate starts?\b|\b(?:not|aren t|arent) (?:a )?(?:morning|early) (?:person|people|birds?|risers?)\b|\bslow mornings?\b|\b(?:don t|do not) want to (?:get up|wake up|be up) early\b/g, ' relaxed ');
  s = joinOutsidePlaces(s);
  s = plainRelativeDates(s);
  // "two weeks": 14 days (the planner covers seven and says so).
  s = s.replace(/\b(2|3|4|5|two|three|four|five)[ -]weeks?(?: long)?\b(?! (?:from now|ago|away))/g, (m, n, off) => (/\b(?:in|within|after|for the next) $/.test(s.slice(Math.max(0, off - 16), off)) && !/^ (?:in|around|at|for) /.test(s.slice(off + m.length, off + m.length + 5)) ? m : ` ${({ two: 2, three: 3, four: 4, five: 5 }[n] || Number(n)) * 7} days `));
  // A sunrise hike or walk is a morning hike or walk (sunrise itself is not a place).
  s = s.replace(/\bsunrise (hikes?|walks?|runs?|trails?|strolls?|bike rides?|rides?)\b/g, 'morning $1');
  // Holiday weekends become the dates of that long weekend (the next one coming).
  s = s.replace(/\b(canada day|thanksgiving|labou?r day|victoria day|easter|family day|remembrance day)(?: long)? weekend\b/g, (m, h) => holidayWeekendDates(h) || m);
  s = fixedHolidayDates(s, true);
  s = movingHolidayDates(s);
  // "I hate the cold" is a feeling about the weather, not a place.
  s = s.replace(/\b(?:i |we )?(?:hate|dislike|can t stand|cannot stand|do not like|don t like)(?: the)? (?:cold|snow|winter)\b/g, ' ');
  // French (2026-11-06): "nous arrivons de Paris", "un couple dans la soixantaine".
  s = s.replace(/\b(?:nous )?(?:arrivons|atterrissons)\b/g, ' ').replace(/\b(?:dans |a )?la (vingtaine|trentaine|quarantaine|cinquantaine|soixantaine|septantaine)\b/g, (m, w) => (/^(?:soixantaine|septantaine)$/.test(w) ? ' seniors ' : ' '));
  // "a couple in our 60s": an age, not a search word. 60+ reads as seniors.
  s = s.replace(/\b(?:in )?(?:our|my|their) (?:early |late |mid )?(\d0)s\b/g, (m, d) => (Number(d) >= 60 ? ' seniors ' : ' '));
  return s.replace(/\s+/g, ' ').trim();
}

// ---------- vocabulary ----------
// Every table below maps phrases onto values that must ALSO exist in the
// supplied taxonomy -- buildPhraseTable() drops any entry whose target value
// the taxonomy does not contain, so this file can never introduce a value
// the site does not have.

// Town nicknames, multi-town areas, "the whole region" words and places the site does not cover come from
// data/vocabulary/local.json (2026-10-28), so the code has no place names and moves to a new Roam site as is.
const vocabulary = require('./vocabulary.js');
const REGION_EXTRA_ALIASES = vocabulary.localTable('regions');
const REGION_AREAS = vocabulary.localTable('areas');
// Corridor-wide scope: understood, and deliberately means "no region filter".
const VALLEY_WIDE_PHRASES = vocabulary.localList('wideScope');

// Places visitors name that this site does not cover.
const OUTSIDE_PLACES = Object.fromEntries(vocabulary.localList('outsidePlaces').map((p) => [String(p).toLowerCase(), p]));
// A two-word place ("Salmon Arm", "Las Vegas") is matched as one word: its spaces are closed up in the text first.
const OUTSIDE_MULTIWORD = vocabulary.localList('outsidePlaces').filter((p) => /\s/.test(String(p)));
for (const p of OUTSIDE_MULTIWORD) OUTSIDE_PLACES[String(p).toLowerCase().replace(/\s+/g, '')] = p;
function joinOutsidePlaces(text) {
  let out = String(text);
  for (const p of OUTSIDE_MULTIWORD) {
    const re = new RegExp('\\b' + String(p).toLowerCase().split(/\s+/).join('\\s+') + '\\b', 'g');
    out = out.replace(re, String(p).toLowerCase().replace(/\s+/g, ''));
  }
  return out;
}

const TYPE_ALIASES = {
  sport: ['sports and recreation', 'sports venues', 'recreation activities', 'skate park', 'skate parks', 'skatepark', 'skateparks', 'disc golf', 'tennis', 'pickleball', 'bmx'],
  restaurant: ['restaurant', 'restaurants', 'dining', 'dinner', 'lunch', 'eat', 'eating', 'eats', 'food', 'place to eat', 'places to eat', 'somewhere to eat', 'bistro', 'bistros', 'eatery', 'eateries'],
  cafe: ['cafe', 'cafes', 'coffee', 'coffee shop', 'coffee shops', 'espresso'],
  // Nightlife (2026-10-25): a night out is bars and clubs (nightclubs are listed as pubs).
  pub: ['pub', 'pubs', 'bar', 'bars', 'gastropub', 'apres', 'apres ski', 'nightlife', 'night life', 'night out', 'nights out', 'nightclub', 'nightclubs', 'clubbing', 'dance club', 'dance clubs', 'bar hopping', 'bar crawl'],
  cocktail: ['cocktail', 'cocktails', 'cocktail bar', 'cocktail bars', 'cocktail lounge', 'cocktail lounges', 'lounge', 'lounges', 'wine bar', 'wine bars', 'wine lounge'],
  // "Craft beer tour" is a brewery crawl, not a tour company (2026-10-25).
  brewery: ['brewery', 'breweries', 'beer', 'beers', 'craft beer', 'taproom', 'taprooms', 'brewpub', 'brew pub', 'beer tour', 'beer tours', 'brewery tour', 'brewery tours', 'craft beer tour', 'craft beer tours', 'beer crawl', 'brewery crawl', 'brewery hop', 'brewery hopping', 'ale trail', 'cidery', 'cideries', 'cider house', 'cider houses', 'ciders', 'craft cider'],
  distillery: ['distillery', 'distilleries', 'spirits', 'gin', 'whisky', 'whiskey', 'vodka', 'craft spirits'],
  winery: ['wine', 'wines', 'winery', 'wineries', 'vineyard', 'vineyards', 'wine tasting', 'wine tastings', 'tasting room', 'tasting rooms', 'wine tour', 'wine tours', 'wine country'],
  golf: ['golf', 'golfing', 'golf course', 'golf courses', 'tee time', 'tee times', 'driving range', 'mini golf', 'round of golf',
    // Sport test 8 (2026-11-21; "golf no tee time vernon" read "no" as "no golf courses", "walk on golf vernon" read "walk" as
    // hiking): a course you play without booking is still golf. (Phrases with a negation word keep their own meaning.)
    'no tee time', 'no tee times', 'no tee time needed', 'no tee times needed', 'without a tee time', 'without tee times', 'without booking a tee time',
    'walk on golf', 'walk on golf course', 'walk on golf courses', 'walk ons', 'walk ons welcome', 'walk up golf', 'drop in golf', 'golf walk on', 'golf walk ons'],
  beach: ['beach', 'beaches', 'swim', 'swimming', 'swimming spot', 'swimming spots', 'swim spot', 'lake day', 'dog beach', 'dog beaches'],
  outdoor: ['outdoors', 'outdoor', 'park', 'parks', 'outside', 'outdoor activities', 'things to do outside', 'provincial park', 'regional park'],
  // Indoor & Rainy Day (2026-10-11). "indoor", "indoors", "rainy" and "rainy
  // day" stay rainy_day occasion words (OCCASION_ALIASES); the server routes
  // a bare rainy-day request to the /indoor hub instead.
  indoor: ['museum', 'museums', 'escape room', 'escape rooms', 'bowling', 'bowling alley', 'bowling alleys', 'climbing gym', 'climbing gyms', 'bouldering gym', 'bouldering gyms', 'arcade', 'arcades', 'gallery', 'galleries', 'art gallery', 'art galleries', 'theatre', 'theatres', 'theater', 'theaters', 'indoor activities', 'indoor attractions', 'rainy day activities', 'yoga', 'yoga class', 'yoga classes', 'yoga studio', 'yoga studios', 'pilates', 'drop in yoga', 'hot yoga'],
  // Tours & Experiences (2026-10-11). "wine tour(s)" also stays in the
  // winery list: when the taxonomy has the tour type (Hero Search), a phrase
  // listed here belongs to tours alone (tourClaimed, in the phrase table);
  // the trip planner's taxonomy has no tour type, so there it still means
  // wineries. "wine" on its own is untouched.
  tour: ['tour', 'tours', 'wine tour', 'wine tours', 'boat tour', 'boat tours', 'cruise', 'cruises', 'lake cruise', 'lake cruises', 'guided', 'guided tour', 'guided tours', 'experience', 'experiences', 'cooking class', 'cooking classes', 'sleigh ride', 'sleigh rides', 'dog sledding', 'dog sled', 'food tour', 'food tours',
    // Tour test 8 (Whistler, 2026-11-17; a dog-sledding and kennel-tour business): "sled dog tour", "husky sled ride",
    // "mushing", "puppy visit" and "kennel tour" are tours (they read as travelling with a dog, or as nothing).
    'dog sleds', 'dog sled ride', 'dog sled rides', 'dog sled tour', 'dog sled tours', 'sled dog', 'sled dogs', 'sled dog tour', 'sled dog tours', 'sled dog ride', 'sled dog rides',
    'husky', 'huskies', 'husky ride', 'husky rides', 'husky sled ride', 'husky sled rides', 'husky tour', 'husky tours', 'sled ride', 'sled rides', 'dog mushing', 'mushing', 'mush',
    'kennel', 'kennels', 'kennel tour', 'kennel tours', 'kennel visit', 'kennel visits', 'puppy visit', 'puppy visits', 'puppy tour', 'puppy tours',
    // Sea to Sky adventures (2026-10-25).
    'zipline', 'ziplines', 'ziplining', 'zip line', 'zip lines', 'zip lining', 'zip trek', 'bungee', 'bungees', 'bungy', 'bungee jump', 'bungee jumping', 'atv', 'atvs', 'atv tour', 'atv tours', 'rzr', 'off road tour', 'rafting', 'white water rafting', 'whitewater rafting', 'river rafting', 'float plane', 'floatplane', 'seaplane', 'scenic flight', 'scenic flights', 'helicopter tour', 'helicopter tours', 'heli tour', 'heli tours', 'heli skiing', 'heliskiing', 'snowmobile tour', 'snowmobile tours', 'snowmobiling', 'horseback riding', 'horseback ride', 'trail ride', 'trail rides', 'via ferrata', 'adrenaline', 'thrill', 'thrills', 'adventure tour', 'adventure tours'],
  // Sports & Recreation (2026-10-12). Only phrases no other list uses, so
  // nothing existing is hijacked: "golf" stays golf ("disc golf" is the
  // longer phrase), "mountain biking", "bike trails" and "biking" stay the
  // outdoor cycling activity, "skating" stays winter, and "park" stays
  // outdoor. Claimed by the sport type alone when the taxonomy has it
  // (claimedPhrases, in the phrase table); while /sports lists nothing the
  // taxonomy leaves the type out, so these phrases read as before it existed.
  sport: ['sport', 'sports', 'recreation', 'sports and recreation', 'sports and rec', 'skate park', 'skate parks', 'skatepark', 'skateparks', 'skateboarding', 'pump track', 'pump tracks', 'bmx', 'bmx track', 'bmx tracks', 'bike park', 'bike parks', 'disc golf', 'disc golf course', 'disc golf courses', 'frisbee golf', 'pickleball', 'pickleball court', 'pickleball courts', 'tennis', 'tennis court', 'tennis courts', 'beach volleyball', 'volleyball', 'volleyball court', 'volleyball courts', 'basketball court', 'basketball courts'],
  // Shops & Outfitters (2026-10-23). Only phrases no other list uses
  // ("coffee shop" stays cafe as the longer phrase). Claimed by the shop type
  // alone when the taxonomy has it; while /shops lists nothing the taxonomy
  // leaves the type out, so these phrases read as before it existed. French
  // phrases are written without accents (normalizeDiscoveryText strips them).
  shop: ['shop', 'shops', 'store', 'stores', 'outfitter', 'outfitters', 'gear store', 'gear stores', 'gear shop', 'gear shops', 'outdoor store', 'outdoor stores', 'outdoor gear', 'hiking gear', 'camping gear', 'gift shop', 'gift shops', 'boutique', 'boutiques', 'shopping', 'magasin', 'magasins', 'equipement'],
};

const FEATURE_ALIASES = {
  dog_friendly: ['dog friendly', 'dog', 'dogs', 'my dog', 'with my dog', 'with the dog', 'pet friendly', 'pets', 'dogs allowed', 'dog welcome', 'dogs welcome', 'pup', 'puppy', 'dog beach', 'dog beaches',
    // 2026-10-25: "off leash dog park in Penticton" left "off" and "leash" as not understood.
    'off leash', 'off leash dog park', 'off leash dog parks', 'off leash park', 'off leash parks', 'off leash area', 'off leash areas', 'dog park', 'dog parks', 'leash free'],
  // 'young kids', 'little ones' (2026-10-19, round 7): "young" was searched for as a food word.
  kid_friendly: ['kid friendly', 'kids', 'kid', 'with kids', 'with my kids', 'with the kids', 'children', 'child', 'toddler', 'toddlers', 'family friendly', 'young kids', 'young children', 'little kids', 'little ones', 'small kids', 'young family', 'baby', 'babies', 'infant', 'infants', 'stroller', 'pram', 'with a baby', 'grandkids'],
  vegan: ['vegan', 'vegan friendly', 'vegan options', 'plant based'],
  vegetarian: ['vegetarian', 'vegetarian friendly', 'vegetarian options', 'veggie'],
  gluten_free: ['gluten free', 'gf', 'celiac', 'coeliac'],
  patio: ['patio', 'patios', 'outdoor seating', 'outdoor patio'],
    // 2026-10-25: the Lake View badge also covers ocean, river and mountain water views on some sites: "dinner with a view".
    lake_view: ['lake view', 'lake views', 'lakeview', 'view of the lake', 'views of the lake', 'lakeside view', 'with a view', 'with views', 'with a great view', 'with a nice view', 'with great views', 'with nice views', 'with a lake view', 'with lake views', 'a view', 'water view', 'water views', 'ocean view', 'ocean views', 'river view', 'room with a view'],
  nonalcoholic: ['non alcoholic', 'nonalcoholic', 'alcohol free', 'mocktail', 'mocktails', 'zero proof'],
  sports_tv: ['sports tv', 'watch the game', 'watch sports', 'watch the hockey', 'sports bar', 'sports bars'],
  live_music: ['live music', 'live band', 'live bands', 'live entertainment'],
  great_groups: ['great for groups', 'good for groups', 'large group', 'large groups', 'big group', 'big groups', 'group dinner', 'groups'],
  happy_hour: ['happy hour', 'happy hours', 'drink specials'],
  // Derived from stored hours (server.js deriveHoursBadges). "breakfast" and
  // "brunch" stay meal words (TRIP_MEALS), not this badge.
  open_early: ['open early', 'opens early', 'early opening'],
  open_late: ['open late', 'opens late', 'late night', 'late night spot', 'late night spots'],
};

const COLLECTION_ALIASES = {
  hidden_gem: ['hidden gem', 'hidden gems', 'secret spot', 'secret spots', 'off the beaten path', 'local secret', 'local secrets', 'lesser known', 'lesser known places', 'hidden places', 'underrated'],
  local_favorite: ['local favourite', 'local favourites', 'local favorite', 'local favorites', 'where locals go', 'locals favourite', 'locals favorite', 'local spots'],
};

// Sport test 6: the activity phrases search reads as plain words (see the phrase table).
const SEARCH_WORD_NOT_ACTIVITY = new Set(['skating', 'ice skating']);
const ACTIVITY_ALIASES = {
  // 2026-10-14: "a walk" / "a stroll" is a trail or park outing too ("Sunday brunch and a walk" found nothing). Bare
  // "walking" is left out so "walking distance" is never read as a hike.
  hiking: ['hike', 'hikes', 'hiking', 'trail', 'trails', 'walking trail', 'walking trails', 'nature walk', 'nature walks', 'walk', 'walks', 'stroll', 'strolls', 'walking path', 'walking paths'],
  cycling: ['bike', 'bikes', 'biking', 'cycling', 'mountain biking', 'bike trail', 'bike trails', 'bike ride'],
  winter: ['ski', 'skiing', 'snowshoe', 'snowshoeing', 'cross country skiing', 'skating', 'ice skating', 'tubing', 'winter activities'],
  camping: ['camp', 'camping', 'campground', 'campgrounds', 'campsite', 'campsites'],
  nature: ['nature', 'birding', 'bird watching', 'birdwatching', 'wildlife', 'wetland', 'wetlands', 'bear', 'bears', 'bear viewing', 'eagle', 'eagles', 'eagle watching', 'salmon', 'salmon run', 'animals', 'wildlife viewing', 'whales', 'whale watching', 'birds'],
  water: ['paddle', 'paddling', 'paddleboard', 'paddleboarding', 'paddle board', 'sup', 'kayak', 'kayaking', 'canoe', 'canoeing', 'boating', 'boat rental', 'boat rentals',
      // Codex outdoor round 3 (2026-11-28; "rent a jet ski" was read as skiing and winter): personal watercraft are water activities.
      'jet ski', 'jet skis', 'jet skiing', 'jetski', 'jetskis', 'sea doo', 'sea doos', 'seadoo', 'seadoos', 'waverunner', 'waverunners', 'watercraft', 'personal watercraft', 'pontoon', 'pontoons', 'pontoon boat', 'pontoon boats',
      // 2026-10-25: "what to do when it's hot" searched for the word "hot".
      'when it s hot', 'when its hot', 'hot day', 'hot days', 'heat wave', 'heatwave', 'beat the heat', 'cool off', 'cool down'],
  viewpoints: ['viewpoint', 'viewpoints', 'lookout', 'lookouts', 'scenic view', 'scenic views', 'view point', 'views', 'best views', 'great views', 'mountain views', 'scenery', 'scenic', 'see the mountains', 'the mountains', 'panorama', 'panoramic', 'vista', 'vistas', 'photo spots', 'photography', 'photography spots', 'photography spot', 'photo spot', 'photo ops', 'photo op', 'instagram spots', 'instagrammable spots', 'instagrammable', 'scenic spots', 'scenic spot'],
  // Curated lists (2026-10-25): "waterfalls near Whistler" found nothing.
  waterfalls: ['waterfall', 'waterfalls', 'falls', 'cascade', 'cascades'],
  huts: ['hut', 'huts', 'backcountry hut', 'backcountry huts', 'alpine hut', 'alpine huts'],
  adventure: ['zipline', 'ziplining', 'zip line', 'zip lining', 'adventure', 'adventures', 'ropes course'],
  fishing: ['fish', 'fishing'],
};

// Synonyms that point at a cuisine value ONLY if that value is really in
// the database's cuisine list; the cuisine values themselves are added
// verbatim from the taxonomy.
const CUISINE_SYNONYMS = {
  japanese: ['sushi', 'ramen'],
  bbq: ['barbecue', 'bbq'],
  dessert: ['desserts', 'ice cream', 'gelato'],
  steakhouse: ['steak', 'steaks'],
  'bubble tea': ['boba'],
  seafood: ['fish and chips'],
  // The restaurant cuisine list of 2026-11-09 (each only counts once a venue has it).
  'chicken & wings': ['wings', 'chicken wings', 'fried chicken'],
  'poke & hawaiian': ['poke', 'poke bowl', 'poke bowls', 'hawaiian'],
  'spanish & tapas': ['tapas', 'spanish', 'paella'],
  'fish & chips': ['fish and chips', 'fish n chips', 'fish & chips'],
  'noodles & ramen': ['ramen', 'noodles', 'noodle bar', 'noodle house'],
};

const BUDGET_ALIASES = {
  budget: ['cheap', 'inexpensive', 'affordable', 'on a budget', 'low cost', 'budget friendly', 'cheap eats', 'budget', 'low budget', 'tight budget', 'budget conscious', 'cheaper', 'frugal', 'cheap eat',
    // 2026-10-19: free things and students mean a budget trip (they were read as romance or a word to search for).
    'student', 'students', 'student budget', 'for free', 'free things', 'free stuff', 'free things to do', 'free activities', 'free admission', 'free entry', 'mostly free', 'no cost', 'broke'],
  moderate: ['mid range', 'reasonable', 'reasonably priced', 'moderately priced'],
  upscale: ['upscale', 'high end', 'higher end', 'luxury', 'luxurious', 'splurge', 'premium', 'fancy', 'fine dining', 'expensive'],
};

const PACE_ALIASES = {
  relaxed: ['relaxed', 'relaxing', 'easygoing', 'easy going', 'slow', 'slower', 'slow paced', 'slower pace', 'leisurely', 'laid back', 'chill', 'take it easy', 'unhurried', 'easy days', 'easy day', 'nothing too active', 'not too active', 'nothing active', 'nothing strenuous', 'not too strenuous', 'low key', 'lowkey', 'gentle', 'nothing too strenuous'],
  standard: ['balanced', 'moderate pace', 'normal pace', 'standard pace'],
  packed: ['packed', 'action packed', 'jam packed', 'busy', 'full on', 'see as much as possible', 'as much as possible'],
};

const OCCASION_ALIASES = {
  date_night: ['date night', 'date', 'a date', 'date idea', 'date ideas', 'dinner date'],
  romantic: ['romantic', 'romance', 'anniversary', 'honeymoon', 'couples', 'for two'],
  rainy_day: ['rain', 'rains', 'raining', 'rainy', 'rainy day', 'rainy days', 'wet weather', 'indoor', 'indoors', 'inside'],
  family: ['family', 'families', 'with the family', 'family trip', 'family day'],
  celebration: ['birthday', 'birthday dinner', 'birthday weekend', 'celebrate', 'celebration', 'celebrating'],
  group_getaway: ['girls weekend', 'girls trip', 'girls getaway', 'guys weekend', 'guys trip', 'bachelorette', 'bachelor party', 'with friends', 'friends weekend', 'group of friends',
    // Group words without the length word, so "stag weekend" keeps its weekend (2026-10-25).
    'bachelor', 'bachelorette party', 'stag', 'stag do', 'stag party', 'hen do', 'hen party', 'hens', 'bucks', 'lads', 'boys trip', 'friends trip', 'reunion', 'team trip', 'work trip', 'team building'],
  relaxing: ['relaxing getaway', 'relaxing weekend', 'relaxing trip', 'unwind',
    // 2026-10-25: "a quiet weekend away from crowds" searched for the word "crowds".
    'away from crowds', 'away from the crowds', 'avoid crowds', 'avoid the crowds', 'avoiding crowds', 'avoiding the crowds', 'no crowds', 'fewer crowds', 'without crowds', 'without the crowds', 'less crowded', 'not crowded', 'peaceful', 'tranquil', 'slow down', 'recharge'],
  adventure: ['adventure weekend', 'adventure trip', 'adventurous', 'thrill', 'thrills'],
  // Distillery test 2 (2026-11-13): "two adults" is a head count, not an occasion (group size alone never is).
  adults: ['adults only', 'just adults', 'no kids', 'couple', 'a couple', 'just the two of us'],
};
// Occasion phrases that also carry a trip length or pace.
const OCCASION_EXTRAS = {
  'girls weekend': [['length', 2]], 'guys weekend': [['length', 2]], 'friends weekend': [['length', 2]], 'birthday weekend': [['length', 2]],
  'relaxing weekend': [['length', 2], ['pace', 'relaxed']], 'relaxing getaway': [['pace', 'relaxed']], 'relaxing trip': [['pace', 'relaxed']],
  'adventure weekend': [['length', 2]],
  'birthday dinner': [['type', 'restaurant']],
};

// Shared phrases (data/vocabulary/shared.json, 2026-10-28) add to the tables above. A key the site does not have
// (a type, feature or activity it doesn't list) is skipped by buildPhraseTable like any other.
for (const [base, key] of [[TYPE_ALIASES, 'types'], [FEATURE_ALIASES, 'features'], [COLLECTION_ALIASES, 'collections'], [ACTIVITY_ALIASES, 'activities'],
  [CUISINE_SYNONYMS, 'cuisineSynonyms'], [BUDGET_ALIASES, 'budget'], [PACE_ALIASES, 'pace'], [OCCASION_ALIASES, 'occasions']]) {
  // A phrase the site's own table already gives a meaning keeps that meaning ("night out" is pubs on one site).
  const own = new Set(Object.values(base).flat());
  for (const [value, phrases] of Object.entries(vocabulary.sharedTable(key))) {
    if (value.startsWith('_') || !Array.isArray(phrases)) continue;
    if (key === 'occasions' && !DISCOVERY_OCCASIONS.includes(value)) continue;
    base[value] = Array.from(new Set([...(base[value] || []), ...phrases.filter((p) => !own.has(p))]));
  }
}

// Indoor test 4 (2026-11-19; Lauren: "facial in Kelowna" found nothing): each indoor kind's own words (indoor-kinds.js:
// "facial", "couples massage", "bouldering", "lane swim", "tenpin", "learn to curl", "slots") mean an indoor place, the
// same in search and Build My Trip. A phrase another table already gives a meaning keeps it.
{
  const own = new Set(Object.values(TYPE_ALIASES).flat());
  TYPE_ALIASES.indoor = Array.from(new Set([...(TYPE_ALIASES.indoor || []), ...require('./indoor-kinds').INDOOR_TYPE_WORDS.filter((p) => !own.has(p))]));
}

// Event nouns switch the request to mode 'events'. Category words are only
// honoured once the request is about events.
const EVENT_PHRASES = ['event', 'events', 'whats on', 'what is on', 'happening', 'happenings', 'going on', 'things happening', 'festival', 'festivals', 'concert', 'concerts', 'gig', 'gigs', 'live show', 'live shows',
  // 2026-10-19: "a show" or "shows" is a listed performance (bare "show" stays a verb: "show us the best").
  'a show', 'shows', 'magic show', 'drag show', 'theatre show', 'comedy night'];
// Comedy (2026-10-19): an events request whose listings must say so; the word itself stays a search term.
const COMEDY_WORDS = ['comedy', 'comedian', 'comedians', 'improv', 'standup'];
const EVENT_CATEGORY_ALIASES = {
  'events-festivals': ['festival', 'festivals'],
  'live-music': ['concert', 'concerts', 'gig', 'gigs', 'live music'],
  'markets-fairs': ['market', 'markets', 'farmers market', 'farmers markets', 'fair', 'fairs'],
  'family-kids': ['kids', 'family', 'families', 'children'],
  nightlife: ['nightlife'],
  'wineries-wine-events': ['wine', 'wine event', 'wine events', 'wine festival'],
  'food-drink-events': ['food festival', 'food event', 'food events'],
  'arts-culture': ['art', 'arts', 'theatre', 'theater', 'gallery', 'galleries'],
  'sports-recreation': ['race', 'races', 'tournament', 'tournaments'],
  'holiday-seasonal': ['christmas', 'halloween', 'holiday', 'holidays', 'thanksgiving', 'easter',
    // 2026-10-25: "New Year's Eve in Kelowna" searched listings for "new", "years" and "eve".
    'new years eve', 'new year s eve', 'new years', 'new year s', 'new year', 'nye', 'valentines day', 'valentine s day', 'valentines'],
  'workshops-classes': ['workshop', 'workshops', 'class', 'classes'],
  'community-events': ['community event', 'community events'],
};

const WHEN_ALIASES = {
  today: ['today', 'this afternoon', 'this morning'],
  tonight: ['tonight', 'this evening'],
  now: ['right now'],
  tomorrow: ['tomorrow'],
  'this-weekend': ['this weekend', 'this coming weekend', 'on the weekend this week'],
  'this-week': ['this week'],
  'this-month': ['this month'],
};
// A time of day said alongside a day ("tomorrow morning", "Friday night",
// "Saturday afternoon"). Only kept when a day was also given; consumed
// either way so the words never become search terms.
const DAYPART_ALIASES = {
  morning: ['morning', 'in the morning'],
  afternoon: ['afternoon', 'in the afternoon'],
  // Sport test 10 (2026-11-21; "golf after work kelowna" looked for the word "work"): after work is an evening time, as the
  // planner reads it.
  evening: ['evening', 'in the evening', 'night', 'after work', 'right after work', 'straight after work', 'after my shift', 'apres le travail', 'apres le boulot'],
};
const WHEN_PHRASE_DAYPART = { 'this morning': 'morning', 'this afternoon': 'afternoon', tonight: 'evening', 'this evening': 'evening' };
// Which of those resolve onto an existing What's On preset (the rest are
// recorded as-is and resolved by the server in a later phase).
const WHEN_TO_PRESET = { today: 'today', tonight: 'today', now: 'today', 'this-weekend': 'this-weekend', 'this-week': 'this-week', 'this-month': 'this-month' };

// Understood as "the visitor wants suggestions of anything" -- consumed so
// they do not become text terms, but they map to no filter.
const SCOPE_PHRASES = ['things to do', 'something to do', 'what to do', 'stuff to do', 'fun things', 'activities', 'activity', 'attractions', 'places to go', 'places to visit', 'somewhere to go', 'what should i do', 'what can we do', 'what can i do', 'what to see', 'things to see', 'sights', 'sightseeing',
  // Step 1 (2026-09-29): wanting to explore is wanting things to do.
  'explore', 'exploring', 'to explore', 'places to explore', 'somewhere to explore'];

const PLAN_PHRASES = ['plan', 'planning', 'itinerary', 'trip', 'getaway', 'vacation', 'road trip', 'schedule', 'weekend away'];
const RECOMMEND_PHRASES = ['recommend', 'recommendation', 'recommendations', 'suggest', 'suggestion', 'suggestions', 'find me', 'where can i', 'where can we', 'where should i', 'where should we', 'where to get', 'where to find'];
const SUPERLATIVE_PHRASES = ['best', 'top', 'greatest', 'great', 'nicest', 'favourite', 'favorite', 'must see', 'must try', 'top rated', 'highest rated',
  // Step 1 (2026-09-29): "can't miss" / "don't miss" (after contraction expansion).
  'can not miss', 'cannot miss', 'do not miss'];

// Travel-related concepts Whistler Roam knowingly cannot satisfy today.
const UNSUPPORTED_PHRASES = [
  'wheelchair', 'wheelchair accessible', 'wheelchair access', 'accessible', 'accessibility', 'mobility',
  'open now', 'open 24 hours', 'reservation', 'reservations', 'book a table', 'booking',
  'hotel', 'hotels', 'accommodation', 'accommodations', 'lodging', 'airbnb', 'where to stay', 'place to stay',
  'car rental', 'rental car', 'taxi', 'uber', 'shuttle', 'weather', 'forecast',
  'helicopter', 'helicopter tour', 'private jet', 'michelin', 'michelin star',
  'next weekend', 'next week', 'next month', 'last weekend',
];

// Step 1 (2026-09-29): a month or season is understood for TRIP PLANNING
// (plan / recommend requests): the planner uses it for its existing seasonal
// rules and hedged "check before you go" notes. Nothing else can filter by
// month, so for any other request the words are still reported as not
// applied, exactly as before. "may" alone is too ambiguous; only "in may".
const MONTH_ALIASES = {
  1: ['january', 'in january'], 2: ['february', 'in february'], 3: ['march', 'in march'], 4: ['april', 'in april'],
  5: ['in may', 'during may'], 6: ['june', 'in june'], 7: ['july', 'in july'], 8: ['august', 'in august'],
  9: ['september', 'sept', 'in september'], 10: ['october', 'in october'], 11: ['november', 'in november'], 12: ['december', 'in december'],
};
const SEASON_ALIASES = {
  winter: ['winter', 'in winter', 'in the winter', 'this winter', 'wintertime'],
  spring: ['spring', 'in spring', 'in the spring', 'this spring', 'springtime', 'spring break'],
  summer: ['summer', 'in summer', 'in the summer', 'this summer', 'summertime'],
  fall: ['fall', 'in the fall', 'this fall', 'autumn', 'in autumn', 'in the autumn', 'this autumn'],
  off: ['off season', 'offseason', 'off peak', 'shoulder season', 'quiet season'],
};
const MONTH_SEASON = [null, 'winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'fall', 'fall', 'fall', 'winter'];
// Amounts, never occasions: "a couple of hidden gems" is not "a couple".
const QUANTITY_PHRASES = ['a couple of', 'couple of', 'a few', 'a bunch of', 'a handful of'];
// Plan/recommend requests only: lake words are a request for lake time (the
// Lake View badge, beaches and water activities), not food or text terms.
// 2026-10-14: "with a view" is a lake view in the Sea to Sky ("one easy hike with a view", "lunch with a view"); it was a
// description search ("Mentions “view”") that also pulled a second restaurant into day plans.
const LAKE_WORDS = ['lake', 'lakes', 'lakeside', 'lakefront', 'waterfront', 'water', 'view', 'views'];
// Pace words inside a one-day theme ("one relaxed day").
const THEME_PACE_WORDS = { relaxed: 'relaxed', relaxing: 'relaxed', easy: 'relaxed', lazy: 'relaxed', leisurely: 'relaxed', chill: 'relaxed', packed: 'packed', busy: 'packed', full: 'packed' };
// Stage 3.5 (2026-09-29): pace words inside the trip's own length phrase ("3
// relaxed days", "a busy day"). "full" is left out: "a full day" usually
// means a whole day, not a packed one.
const LENGTH_PACE_WORDS = { relaxed: 'relaxed', relaxing: 'relaxed', easy: 'relaxed', lazy: 'relaxed', leisurely: 'relaxed', chill: 'relaxed', packed: 'packed', busy: 'packed' };

const DAY_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, a: 1 };
const LENGTH_PHRASES = [
  { phrase: 'long weekend', days: 3 },
  { phrase: 'weekend', days: 2 },
  // Stage 3.5 D3 (2026-09-30): "weekend away" is also a plan phrase, which
  // claimed "weekend" before its length was read; it is a 2-day trip like
  // "weekend getaway" and "weekend trip" already are.
  { phrase: 'weekend away', days: 2 },
  { phrase: 'day trip', days: 1 },
  { phrase: 'a week', days: 7 },
  { phrase: 'one week', days: 7 },
  { phrase: 'week long', days: 7 },
];
const DAYS_RE = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|a)\s+(?:(?:relaxed|relaxing|easy|packed|busy|full|fun|lazy|leisurely|great|amazing|chill)\s+)?days?\b/g;
const DAYS_NIGHTS_RE = /\b(\d{1,2}|one|two|three|four|five|six|seven)\s+nights?\b/g;

// Words that carry no meaning of their own -- never become text terms.
const STOPWORDS = new Set(('a an the and or but of to in on at around near by for from with without into about over under up down out '
  + 'i im me my we us our you your it its is are be was were been being am do does did done doing can could should would will shall may might must '
  + 'want wants wanted like love need needs looking look find finding show give get getting go going going visit visiting see some any somewhere something '
  + 'please thanks thank plan planning where what which who whom how when why there here this that these those just really very so too also '
  + 'good nice fun place places spot spots venue venues area areas town city day days night nights time trip trips weekend lets let us okay ok hi hey '
  + 'if then than else only one ones all more most much many few little lot lots kind sort type types option options idea ideas '
  + 'around tonight today tomorrow while during after before next last then take takes taking bring bringing stay staying '
  + 'whats wanna gonna ive id nearby close near '
  // Round 11 (2026-10-20): "road trip through the Okanagan Valley" -- "through" and "valley" were read as interests.
    + 'through thru valley corridor '
  // 2026-10-25: "with a designated driver" is how people get between wineries, not a kind of place.
  + 'designated driver drivers dd '
  // 2026-10-25: holiday names that are about the date, not the place ("Mother's Day brunch", "Labour Day weekend").
  + 'mothers fathers labour labor '
  // 2026-10-25: "surprise me", "I'm bored", "help me plan a trip" searched listings for those words.
  + 'surprise surprises bored boring help helping recommend recommendations suggest suggestions '
    // 2026-11-05: "starting at 2pm", "arriving Thursday evening, starting Friday" searched for "starting".
  + 'starting start starts users user '
  // Codex outdoor round 1 (2026-11-28): "I want to rent a paddleboard, preferably from Mock Lakeside" planned the
  // rental, then said nothing matching “rent” and “preferably” was available: ordinary request words, not places.
  + 'rent renting preferably prefer prefers preferred ideally hopefully '
  // French search (2026-10-19, round 7): French articles and joiners left in a French request after its words are read
  // in English ("bonhomme de neige" listed 1,650 places, every one with "de" somewhere). "a" (à) is above.
  + 'de du des la le les l d et au aux en '
  // 2026-10-19: times of day are when, not something a listing should mention ("live music in the evenings").
  + 'evening evenings mornings afternoons nightly daily mostly mainly '
  // Step 1 (2026-09-29): verbs, pronouns and filler that were reaching the
  // planner as "food" searches ("Nothing matching explore").
  + 'not have has had coming come them they their explore exploring experience experiences anything everything nothing easy '
  // Stage 3.1 (2026-09-29): conversational filler that reached the planner as
  // unmatched search words ("spend time on the lake", "a mix of activities").
  + 'spend mix '
  // 2026-10-06: "restaurants are fine" and "don't include wineries" -- filler, not search words.
  + 'fine include includes including '
  // Build My Trip quality pass (2026-10-14): who is coming, how a sentence is
  // phrased and how good something should be are not things to search venue
  // descriptions for ("Mentions “mom”", "Nothing matching “uses”", "Mentions
  // “serious”"). Party words with a meaning (kids, dog, couple, girls weekend)
  // are matched as phrases before leftover words are read, so they keep it.
  + 'mom mum mommy mother moms dad daddy father dads parents parent grandma grandpa grandmother grandfather grandparents '
  + 'wife husband hubby partner spouse girlfriend boyfriend fiance fiancee friend friends buddy buddies bestie besties '
  + 'guys gals ladies folks people person persons adult adults sister sisters brother brothers son sons daughter daughters '
  + 'cousin cousins aunt uncle niece nephew students student seniors senior retirees colleagues coworkers team crew gang '
  + 'use uses using used stop stops stopping stopped drive driving drove check checking try trying enjoy enjoying '
  + 'hang hanging wander wandering head heading arrive arriving arrival leave leaving fly flying hit hitting grab grabbing '
  + 'serious seriously great greatest best amazing awesome cool lovely beautiful perfect quick short long big small huge '
  + 'proper decent solid special unique memorable incredible fantastic wonderful gorgeous stunning pretty real true '
  + 'stuff things thing bit while vacation holiday holidays break visitors visitor tourist tourists '
  + 'autumn autumnal season seasonal crawl hop hopping '
  // Counts ("our two kids") are party sizes, not search words.
  + 'two three four five six seven eight nine ten eleven twelve dozen '
  // Teens are read by the planner from the request itself (activities first, no bars).
  + 'teen teens teenager teenagers tween tweens adolescents '
  + 'first ever highlights must musts favourite favorite favourites favorites along beside alongside '
  // 2026-10-18: "a nice dinner each night" put "each" on the plan as a request and matched a garden whose
  // description happened to contain it. Quantity and filler words never become search words.
  + 'each every per both either another other others everyone everybody someone anyone nightly daily maybe perhaps lovely nicer better').split(/\s+/));

// ---------- polarity (Stage 3.1, 2026-09-29) ----------
// A negation word that no phrase claims ("not", "no", "nothing", "without",
// "except", "excluding", "other than", "anything but") negates what follows it
// in its own clause: every phrase and every leftover word up to the first
// clause break ("but", "and", "plus", ...), the next negation, the first
// unrecognised word (itself negated -- "not too far from Whistler" negates only
// "far", never Whistler), or NEGATION_MAX_SPAN words. "or"/"nor" continue the
// list ("no breweries or pubs"). "not only" / "not just" is not a negation.
// Phrases that contain a negation word are matched first and keep their own
// meaning ("no kids", "can't miss" -> "can not miss", "non alcoholic").
const NEGATION_TRIGGERS = [['anything', 'but'], ['other', 'than'], ['not'], ['no'], ['nothing'], ['without'], ['except'], ['excluding'], ['avoid'], ['avoiding'], ['skip'], ['skipping']];
// "avoid" and "skip" (2026-11-24: "we would like to avoid wineries" planned "wineries" and searched for the word
// "avoid"): they rule out only what the site knows by name (a kind of place, a badge, a town...), never a leftover word
// ("avoid long drives" reads as it always did).
const NEGATION_SOFT = new Set(['avoid', 'avoiding', 'skip', 'skipping']);
const NEGATION_SKIP_AFTER = new Set(['only', 'just']);
const NEGATION_CONTINUE = new Set(['or', 'nor']);
const NEGATION_BREAKS = new Set(['but', 'and', 'plus', 'also', 'then', 'though', 'however', 'yet', 'so', 'because', 'while', 'instead', 'rather']);
const NEGATION_MAX_SPAN = 6;
// Words left out when a negated clause is reported back to the visitor.
const NEGATION_DISPLAY_FILLER = new Set(['want', 'wants', 'wanted', 'need', 'needs', 'like', 'looking', 'anything', 'something', 'any', 'really', 'too', 'very', 'do', 'does', 'did', 'have', 'has', 'had', 'the', 'a', 'an']);
// Fields a negated phrase is recorded under in intent.excluded.
const EXCLUDED_LIST_FIELDS = { region: 'regions', type: 'types', feature: 'features', collection: 'collections', activity: 'activities', cuisine: 'cuisines' };

// Excluded CONCEPTS (2026-10-06). Some things a visitor rules out are not a
// category, a feature or a place name: "we don't drink alcohol", "no booze",
// "we're sober". The phrases below carry the refusal themselves (they are
// matched, longest first, before any bare negation word can claim them), and
// each records a concept id in intent.excluded.concepts. discovery-search.js
// CONCEPT_PRIMARY_TYPES says which venues a concept rules out; the planner and
// /search both read it through exclusionPlan(). Words are written the way
// normalizeDiscoveryText() leaves them ("don't" -> "do not").
const CONCEPT_ALIASES = {
  alcohol: [
    'do not drink alcohol', 'does not drink alcohol', 'dont drink alcohol', 'doesnt drink alcohol',
    'do not drink', 'does not drink', 'dont drink', 'doesnt drink', 'none of us drink', 'no one drinks', 'nobody drinks',
    'not drinking alcohol', 'not drinking', 'no drinking', 'no alcohol', 'no booze', 'no liquor',
    'without alcohol', 'without booze', 'without drinking', 'avoid alcohol', 'avoid drinking', 'skip alcohol', 'skip the alcohol',
    'not interested in alcohol', 'not interested in drinking', 'no interest in alcohol', 'not into drinking', 'not a drinker',
    'non drinker', 'non drinkers', 'nondrinker', 'nondrinkers', 'sober', 'teetotal', 'teetotaler', 'teetotalers', 'teetotaller', 'teetotallers',
    // "alcohol free" alone is the badge ("alcohol free restaurants"); said about
    // the trip itself it is a refusal.
    'alcohol free activities', 'alcohol free activity', 'alcohol free trip', 'alcohol free day', 'alcohol free weekend',
    'alcohol free itinerary', 'alcohol free vacation', 'alcohol free getaway', 'alcohol free things to do', 'alcohol free fun',
    'alcohol free experiences', 'non alcoholic activities', 'non alcoholic trip',
    // Other ways of saying it (2026-10-06, follow-up).
    'alcohol is not our thing', 'alcohol is not my thing', 'alcohol is not for us', 'alcohol is not for me',
    'nobody wants alcohol', 'no one wants alcohol', 'nobody wants to drink', 'no one wants to drink',
    'do not want alcohol', 'does not want alcohol', 'do not want any alcohol', 'do not want booze', 'do not need alcohol',
    'do not want to drink', 'does not want to drink',
    'not into alcohol', 'not into booze',
    'no wine or beer', 'no beer or wine', 'no wine and beer', 'no beer and wine',
    'no wine beer or spirits', 'no wine or beer or spirits', 'no beer wine or spirits',
  ],
};
// "alcohol free" is a venue badge ("alcohol free restaurants") unless it is
// said about the trip itself ("alcohol free, Whistler"). It is the badge when a
// venue or drink word sits right after it or shortly before it.
const ALCOHOL_FREE_BADGE_AFTER = new Set(['restaurant', 'restaurants', 'cafe', 'cafes', 'bar', 'bars', 'pub', 'pubs', 'lounge', 'lounges', 'place', 'places', 'spot', 'spots',
  'venue', 'venues', 'patio', 'patios', 'eatery', 'eateries', 'bistro', 'bistros', 'dining', 'food', 'menu', 'menus', 'option', 'options', 'drink', 'drinks', 'beverage', 'beverages',
  'beer', 'beers', 'wine', 'wines', 'cocktail', 'cocktails', 'mocktail', 'mocktails', 'spirits', 'coffee', 'tea']);
const ALCOHOL_FREE_BADGE_BEFORE = new Set(['restaurant', 'restaurants', 'cafe', 'cafes', 'bar', 'bars', 'pub', 'pubs', 'lounge', 'lounges', 'place', 'places', 'spot', 'spots',
  'venue', 'venues', 'patio', 'patios', 'eatery', 'eateries', 'bistro', 'bistros', 'menu', 'menus']);
function isTripLevelAlcoholFree(hit, tokens) {
  if (hit.phrase !== 'alcohol free') return false;
  if (ALCOHOL_FREE_BADGE_AFTER.has(tokens[hit.end])) return false;
  for (let k = Math.max(0, hit.start - 6); k < hit.start; k++) if (ALCOHOL_FREE_BADGE_BEFORE.has(tokens[k])) return false;
  return true;
}
// Words that stand for an excluded concept itself: with the refusal recorded,
// none may remain as a positive search term (see the guard at the end of
// interpretDiscoveryQuery). discovery-search.js keeps the same list for the
// planner; a test pins the two together.
const CONCEPT_STRAY_WORDS = Object.freeze({
  alcohol: Object.freeze(['alcohol', 'alcohols', 'alcoholic', 'booze', 'boozy', 'liquor', 'liquors', 'drink', 'drinks', 'drinking', 'drinker', 'drinkers', 'nobody']),
});
function withoutConceptStrays(terms, excluded) {
  const concepts = excluded && Array.isArray(excluded.concepts) ? excluded.concepts : [];
  if (!concepts.length) return terms;
  const strays = new Set(concepts.flatMap((c) => CONCEPT_STRAY_WORDS[c] || []));
  return terms.filter((t) => (typeof t === 'string' ? !strays.has(t) : !!t.cuisine || !strays.has(t.term)));
}
// "we don't drink coffee" is not a refusal of alcohol.
const NON_ALCOHOLIC_DRINK_WORDS = new Set(['coffee', 'coffees', 'tea', 'teas', 'water', 'milk', 'soda', 'sodas', 'pop', 'juice', 'juices', 'smoothie', 'smoothies', 'caffeine', 'coke']);

// Is this refusal ("does not drink") said of only some of the party? The words just before it name one or a few people
// ("one person", "only one of us", "two of the guys", "my wife", "our friend Sam", "he"), or it is "a / one / our / the
// non drinker". "We", "none of us", "nobody" and a bare refusal stay the whole trip's.
const PART_OF_PARTY_BEFORE_RE = /(?:^| )(?:(?:only |just |but )?(?:one|1|two|2|three|3|four|4|a couple|a few|some|half)(?: (?:of (?:us|them|the \w+|our \w+|my \w+)|persons?|people|friends?|guests?|adults?|members?|guys?|girls?|ladies|women|men|travell?ers?|kids?))?(?: in (?:our|the) (?:group|party))?|(?:my|our|his|her) (?:wife|husband|partner|spouse|friend|buddy|mom|mother|dad|father|sister|brother|son|daughter|boyfriend|girlfriend|fiance|fiancee|colleague|coworker|boss|driver|uncle|aunt|cousin|grandma|grandpa|grandmother|grandfather)(?: \w+)?|he|she|who|that|the driver|designated driver|une? (?:personne|ami|amie)|une? de nous|l une? de nous|ma femme|mon mari|mon ami|mon amie)$/;
const PART_OF_PARTY_NOUN_BEFORE_RE = /(?:^| )(?:one|1|a|an|our|the|for the|for our|two|2|three|3)$/;
function isPartOfParty(tokens, m) {
  if (!Number.isInteger(m.start)) return false;
  const before = tokens.slice(Math.max(0, m.start - 7), m.start).filter((w) => w && w !== '\u0000').join(' ').replace(/ (?:is|are|was|were|will be|stays?|remains?|est|sont)(?: an?| the| une?)?$/, '');
  if (/^non ?drinkers?|^nondrinkers?|^teetotal/.test(m.phrase)) return PART_OF_PARTY_NOUN_BEFORE_RE.test(before) || PART_OF_PARTY_BEFORE_RE.test(before);
  // The trip planner rewrites "my wife" to "my partner and I" before reading; a singular verb ("does not drink") after
  // it is still about the one person.
  if (/^does(?:nt)?\b/.test(m.phrase) && /(?:^| )(?:my|our) partner and i$/.test(before)) return true;
  if (/\b(?:we|none of us|nobody|no one|all of us|everyone|everybody)$/.test(before)) return false;
  return PART_OF_PARTY_BEFORE_RE.test(before);
}

function emptyExcluded() {
  return { regions: [], types: [], features: [], collections: [], activities: [], cuisines: [], textTerms: [], budget: null, phrases: [] };
}

// tokens: the (masked) token list; accepted/claimed: matchPhrases() output.
// -> { negatedHits: Set<hit>, negatedTokens: Set<index> (unrecognised words),
//      triggerTokens: Set<index>, clauses: [{ start, end }] }
function findNegations(tokens, accepted, claimed) {
  const hitAt = new Map();
  for (const h of accepted) for (let k = h.start; k < h.end; k++) hitAt.set(k, h);
  const triggerAt = (i) => {
    for (const words of NEGATION_TRIGGERS) {
      let ok = i + words.length <= tokens.length;
      for (let j = 0; ok && j < words.length; j++) if (tokens[i + j] !== words[j] || claimed[i + j]) ok = false;
      if (ok) return words.length;
    }
    return 0;
  };
  const out = { negatedHits: new Set(), negatedTokens: new Set(), triggerTokens: new Set(), clauses: [] };
  for (let i = 0; i < tokens.length; i++) {
    const n = triggerAt(i);
    if (!n || NEGATION_SKIP_AFTER.has(tokens[i + n])) continue;
    const soft = n === 1 && NEGATION_SOFT.has(tokens[i]);
    let k = i + n;
    let last = -1;
    // After the first negated item the clause only continues across an
    // explicit "or"/"nor" list ("no breweries or pubs"); "no golf, relaxed
    // pace" keeps the pace.
    let listOpen = true;
    while (k < tokens.length && k - (i + n) < NEGATION_MAX_SPAN) {
      const tok = tokens[k];
      if (tok === '\u0000' || NEGATION_BREAKS.has(tok) || triggerAt(k)) break;
      if (NEGATION_CONTINUE.has(tok)) { listOpen = true; k++; continue; }
      if (claimed[k]) {
        const hit = hitAt.get(k);
        // "don't recommend wineries": the verb is not what is ruled out, the
        // thing after it is. (Other claimed words keep the rule below.)
        if (hit.assign.length && hit.assign.every((a) => a.field === 'recommend')) { k = hit.end; continue; }
        if (!listOpen) break;
        out.negatedHits.add(hit);
        last = hit.end - 1;
        listOpen = false;
        k = hit.end;
        continue;
      }
      if (STOPWORDS.has(tok) || /^\d+(?:st|nd|rd|th)?$/.test(tok) || tok.length < 2) { k++; continue; }
      if (listOpen && !soft) { out.negatedTokens.add(k); last = k; }
      break;
    }
    if (last < 0) continue;
    for (let j = i; j < i + n; j++) out.triggerTokens.add(j);
    out.clauses.push({ start: i, end: last + 1 });
    i = last;
  }
  return out;
}

// ---------- table construction ----------

function uniq(list) { return Array.from(new Set(list)); }

// [{ phrase, assign: [{ field, value }] }] -- every value checked against the
// taxonomy, every phrase normalized the same way as the input.
// Types whose aliases, when the taxonomy has the type, belong to it alone.
const CLAIMING_TYPES = ['tour', 'sport', 'shop'];
// Indoor test 10 (2026-11-19, the vocabulary audit): phrases that Sports & Recreation, beaches or golf own which also name
// an indoor kind (indoor-kinds.js: a pool, a climbing gym, a karting place, a spa's hot tub; mini golf stays golf). They mean
// both: the other type keeps its places and the indoor places of that kind are added. (Build My Trip leaves out the
// beaches for "swim" outside the lake season: trip-planner.js.)
const ALSO_INDOOR_PHRASES = ['swimming pool', 'swimming pools', 'aquatic centre', 'aquatic center', 'aquatic centres', 'aquatic centers', 'rec centre', 'rec center', 'rec centres', 'rec centers',
  'recreation centre', 'recreation center', 'swim', 'swimming', 'go karts', 'go karting', 'karting', 'climbing wall', 'climbing walls',
  'hot tub', 'hot tubs', 'sauna', 'saunas', 'steam room', 'wave pool', 'leisure pool', 'indoor pool', 'indoor pools'];
const ALSO_INDOOR_SEARCH_ONLY = new Set(['swim', 'swimming', 'go karts', 'go karting', 'karting', 'climbing wall', 'climbing walls']);
function buildPhraseTable(taxonomy) {
  const t = normalizeTaxonomy(taxonomy);
  const entries = new Map();
  const add = (phrase, field, value) => {
    const p = normalizeDiscoveryText(phrase);
    if (!p) return;
    if (!entries.has(p)) entries.set(p, []);
    const list = entries.get(p);
    if (!list.some((a) => a.field === field && a.value === value)) list.push({ field, value });
  };

  for (const slug of t.regions) {
    add(slug.replace(/-/g, ' '), 'region', slug);
    if (t.regionLabels[slug]) add(t.regionLabels[slug], 'region', slug);
    for (const extra of REGION_EXTRA_ALIASES[slug] || []) add(extra, 'region', slug);
  }
  // An area that covers several towns ("the South Okanagan") is each of them (local.json, 2026-10-28).
  for (const [phrase, slugs] of Object.entries(REGION_AREAS)) if (Array.isArray(slugs)) for (const slug of slugs) if (t.regions.includes(slug)) add(phrase, 'region', slug);
  for (const p of VALLEY_WIDE_PHRASES) add(p, 'scope', 'valley');
  for (const [concept, phrases] of Object.entries(CONCEPT_ALIASES)) for (const p of phrases) add(p, 'concept', concept);
  // Tours & Experiences (2026-10-11): with the tour type present, its phrases
  // ("wine tour") are claimed by it alone rather than shared with wineries.
  // Sports & Recreation (2026-10-12) claims its phrases the same way.
  const claimedPhrases = new Map();
  for (const owner of CLAIMING_TYPES) if (t.types.includes(owner)) for (const p of TYPE_ALIASES[owner]) claimedPhrases.set(normalizeDiscoveryText(p), owner);
  for (const [type, phrases] of Object.entries(TYPE_ALIASES)) if (t.types.includes(type)) for (const p of phrases) {
    const owner = claimedPhrases.get(normalizeDiscoveryText(p));
    if (owner && owner !== type) continue;
    add(p, 'type', type);
  }
  // Indoor test 10 (2026-11-19; Sandra's Vernon Aquatic Centre: "swimming pool Vernon" listed disc golf and BMX, and
  // Build My Trip sent it to beaches): a phrase another type owns that also names an indoor kind means that type AND
  // indoor places (an outdoor pool on Sports & Recreation, the indoor pool too).
  // Build My Trip (taxonomy.planner) reads only the pool, hot tub and sauna ones this way: its own kinds read the others
  // ("climbing wall", "go karting" find the places that say so), and a summer "swim" stays the beaches.
  if (t.types.includes('indoor')) for (const p of ALSO_INDOOR_PHRASES) if (!(taxonomy && taxonomy.planner) || !ALSO_INDOOR_SEARCH_ONLY.has(p)) add(p, 'type', 'indoor');
  for (const [feature, phrases] of Object.entries(FEATURE_ALIASES)) if (t.features.includes(feature)) for (const p of phrases) add(p, 'feature', feature);
  for (const [kind, phrases] of Object.entries(COLLECTION_ALIASES)) if (t.collections.includes(kind)) for (const p of phrases) add(p, 'collection', kind);
  // Sport test 6 (2026-11-20; "skating with kids kelowna" found 0 places and "skating in july" showed an indoor arena "Open
  // now"): in search, "skating" and "ice skating" are the words they are (an arena's "Arena & skating", an outdoor rink's
  // own words, with "skate" and "rink" as their synonyms), never the outdoor Winter activity, which an arena is not in.
  // Build My Trip (taxonomy.planner) keeps reading them as before: its rink kind plans arenas and outdoor rinks.
  for (const [slug, phrases] of Object.entries(ACTIVITY_ALIASES)) if (t.activities.includes(slug)) for (const p of phrases) {
    if (!(taxonomy && taxonomy.planner) && SEARCH_WORD_NOT_ACTIVITY.has(p)) continue;
    add(p, 'activity', slug);
  }
  const typeWords = new Set(Object.values(TYPE_ALIASES).flat().map(normalizeDiscoveryText));
  for (const cuisine of t.cuisines) if (!typeWords.has(normalizeDiscoveryText(cuisine))) add(cuisine, 'cuisine', cuisine);
  for (const [cuisine, phrases] of Object.entries(CUISINE_SYNONYMS)) if (t.cuisines.includes(cuisine)) for (const p of phrases) add(p, 'cuisine', cuisine);
  for (const [budget, phrases] of Object.entries(BUDGET_ALIASES)) if (t.budgets.includes(budget)) for (const p of phrases) add(p, 'budget', budget);
  if (t.types.includes('restaurant')) add('fine dining', 'type', 'restaurant');
  for (const [pace, phrases] of Object.entries(PACE_ALIASES)) if (t.paces.includes(pace)) for (const p of phrases) add(p, 'pace', pace);
  for (const [occasion, phrases] of Object.entries(OCCASION_ALIASES)) for (const p of phrases) add(p, 'occasion', occasion);
  for (const [phrase, extras] of Object.entries(OCCASION_EXTRAS)) for (const [field, value] of extras) {
    if (field === 'pace' && !t.paces.includes(value)) continue;
    if (field === 'type' && !t.types.includes(value)) continue;
    add(phrase, field, value);
  }
  for (const p of EVENT_PHRASES) add(p, 'event', true);
  for (const [cat, phrases] of Object.entries(EVENT_CATEGORY_ALIASES)) if (t.eventCategories.includes(cat)) for (const p of phrases) {
    add(p, 'eventCategory', cat);
    // "wine events", "food festival", "farmers market": the category phrase is
    // itself an event request (markets and fairs exist only as What's On events,
    // never as a venue type).
    if (/\b(events?|festivals?|concerts?|gigs?|markets?|fairs?)\b/.test(p)) add(p, 'event', true);
  }
  for (const [when, phrases] of Object.entries(WHEN_ALIASES)) for (const p of phrases) add(p, 'when', when);
  for (const day of DISCOVERY_WEEKDAYS) add(day, 'when', day);
  for (const [part, phrases] of Object.entries(DAYPART_ALIASES)) for (const p of phrases) add(p, 'daypart', part);
  for (const p of SCOPE_PHRASES) add(p, 'scope', 'anything');
  for (const p of PLAN_PHRASES) add(p, 'plan', true);
  for (const p of RECOMMEND_PHRASES) add(p, 'recommend', true);
  for (const p of SUPERLATIVE_PHRASES) add(p, 'superlative', true);
  for (const p of UNSUPPORTED_PHRASES) add(p, 'unsupported', p);
  for (const { phrase, days } of LENGTH_PHRASES) add(phrase, 'length', days);
  for (const [month, phrases] of Object.entries(MONTH_ALIASES)) for (const p of phrases) add(p, 'month', Number(month));
  for (const [season, phrases] of Object.entries(SEASON_ALIASES)) for (const p of phrases) add(p, 'season', season);
  for (const p of QUANTITY_PHRASES) add(p, 'quantity', true);
  // Combined phrases that carry two meanings at once.
  if (t.types.includes('pub') && t.features.includes('sports_tv')) { add('sports bar', 'type', 'pub'); add('sports bars', 'type', 'pub'); }
  if (t.types.includes('beach')) { add('dog beach', 'type', 'beach'); add('dog beaches', 'type', 'beach'); }
  if (t.types.includes('restaurant')) { add('dinner date', 'type', 'restaurant'); }
  // "food and drink" is the whole Food & Drink family; "drinks" the bar side of it.
  for (const type of ['restaurant', 'cafe', 'pub', 'cocktail', 'brewery', 'distillery']) if (t.types.includes(type)) { add('food and drink', 'type', type); add('food and drinks', 'type', type); }
  // Distillery test 2 (Whistler, 2026-11-16): a distillery pours cocktails in its own lounge, so "dog-friendly drinks" plans
  // one too (hers was only an optional "Another listing" under pubs and cocktail lounges).
  for (const type of ['pub', 'cocktail', 'distillery']) if (t.types.includes(type)) { add('drinks', 'type', type); add('a drink', 'type', type); }

  // Stage 3.1 (2026-09-29): plural-tolerant aliases. A single-word alias for a
  // type, feature, collection, activity or cuisine also matches its plural
  // ("dinner" -> "dinners", "pizza" -> "pizzas", "lunch" -> "lunches") --
  // never the other way round, never a multi-word phrase, and never a word
  // that is already a phrase with its own meaning.
  for (const [phrase, assign] of Array.from(entries.entries())) {
    const plural = pluralOf(phrase);
    if (!plural || entries.has(plural) || !assign.every((a) => PLURAL_FIELDS.has(a.field))) continue;
    if (assign.some((a) => a.field === 'cuisine') && !PLURAL_CUISINE_NOUNS.has(phrase)) continue;
    entries.set(plural, assign.map((a) => ({ ...a })));
  }
  // Stage 3.2 (2026-09-29): possessive place names. Normalization turns
  // "Squamish's" into "squamishs"; it means the region itself. Only for phrases
  // that mean a region and nothing else, never over an existing phrase; a
  // name already ending in s ("Squamish'") normalizes to itself.
  for (const [phrase, assign] of Array.from(entries.entries())) {
    if (phrase.endsWith('s') || !assign.length || !assign.every((a) => a.field === 'region')) continue;
    if (!entries.has(`${phrase}s`)) entries.set(`${phrase}s`, assign.map((a) => ({ ...a })));
  }

  return Array.from(entries.entries()).map(([phrase, assign]) => ({ phrase, words: phrase.split(' '), assign }));
}

const PLURAL_FIELDS = new Set(['type', 'feature', 'collection', 'activity', 'cuisine']);
// Cuisine values are mostly adjectives whose plural is a nationality
// ("italians", "americans") -- never a food request -- so only these food
// nouns get a plural. Each must still exist in the taxonomy to be matched.
const PLURAL_CUISINE_NOUNS = new Set(['pizza', 'soup', 'gelato', 'boba', 'ramen', 'sushi', 'burger', 'taco', 'noodle', 'sandwich', 'dumpling', 'crepe', 'bagel', 'donut', 'waffle', 'pie']);
// The plural of a single normalized word, or null when it is not a safe
// candidate (several words, already ends in s, an -ing word, very short, or
// has digits).
function pluralOf(word) {
  if (!/^[a-z]{3,}$/.test(word) || word.endsWith('s') || word.endsWith('ing')) return null;
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`;
  if (/(ch|sh|x|z)$/.test(word)) return `${word}es`;
  return `${word}s`;
}

function normalizeTaxonomy(taxonomy) {
  const t = taxonomy || {};
  const regionLabels = t.regionLabels || {};
  const regions = Array.isArray(t.regions) ? t.regions.slice() : Object.keys(regionLabels);
  return {
    regions,
    regionLabels,
    types: Array.isArray(t.types) ? t.types.slice() : [],
    features: Array.isArray(t.features) ? t.features.slice() : [],
    collections: (Array.isArray(t.collections) ? t.collections : []).filter((k) => DISCOVERY_COLLECTION_KINDS.includes(k)),
    activities: Array.isArray(t.activities) ? t.activities.slice() : [],
    cuisines: (Array.isArray(t.cuisines) ? t.cuisines : []).map((c) => String(c).toLowerCase().trim()).filter(Boolean),
    budgets: Array.isArray(t.budgets) ? t.budgets.slice() : [],
    paces: Array.isArray(t.paces) ? t.paces.slice() : [],
    datePresets: Array.isArray(t.datePresets) ? t.datePresets.slice() : [],
    eventCategories: Array.isArray(t.eventCategories) ? t.eventCategories.slice() : [],
    venues: Array.isArray(t.venues) ? t.venues : [],
  };
}

// ---------- matching ----------

// All phrase occurrences over the token list, then a greedy longest-first
// selection so "whistler village" wins over "whistler" and "this weekend" wins
// over "weekend"; no token is claimed by two phrases.
function matchPhrases(tokens, table) {
  const hits = [];
  for (const entry of table) {
    const n = entry.words.length;
    for (let i = 0; i + n <= tokens.length; i++) {
      let ok = true;
      for (let j = 0; j < n; j++) if (tokens[i + j] !== entry.words[j]) { ok = false; break; }
      if (ok) hits.push({ start: i, end: i + n, phrase: entry.phrase, assign: entry.assign });
    }
  }
  hits.sort((a, b) => (b.end - b.start) - (a.end - a.start) || a.start - b.start);
  const claimed = new Array(tokens.length).fill(false);
  const accepted = [];
  for (const h of hits) {
    let free = true;
    for (let k = h.start; k < h.end; k++) if (claimed[k]) { free = false; break; }
    if (!free) continue;
    for (let k = h.start; k < h.end; k++) claimed[k] = true;
    accepted.push(h);
  }
  accepted.sort((a, b) => a.start - b.start);
  return { accepted, claimed };
}

function wordToNumber(word) {
  if (/^\d+$/.test(word)) return parseInt(word, 10);
  return Object.prototype.hasOwnProperty.call(DAY_WORDS, word) ? DAY_WORDS[word] : null;
}

// Trip length. "3 days", "three relaxed days", "a 3 day trip", "2 nights"
// (nights + 1 days). Returns every length mention with its token span.
function findLengths(normalized) {
  const out = [];
  const tokenStart = (charIndex) => (normalized.slice(0, charIndex).match(/\S+/g) || []).length;
  let m;
  DAYS_RE.lastIndex = 0;
  while ((m = DAYS_RE.exec(normalized)) !== null) {
    const n = wordToNumber(m[1]);
    if (n === null) continue;
    const start = tokenStart(m.index);
    out.push({ start, end: start + m[0].split(' ').length, days: n, phrase: m[0] });
  }
  DAYS_NIGHTS_RE.lastIndex = 0;
  while ((m = DAYS_NIGHTS_RE.exec(normalized)) !== null) {
    const n = wordToNumber(m[1]);
    if (n === null) continue;
    const start = tokenStart(m.index);
    out.push({ start, end: start + m[0].split(' ').length, days: n + 1, phrase: m[0] });
  }
  // 2026-10-14: "a beach day", "a wine day", "a day out" are one-day plans. Only the word "day" (or "day out") is
  // claimed, so "beach" and "wine" are still read as what the day is for.
  // Round 8 (2026-10-19): with or without "a" -- "Squamish brewery day", "vegan food day in Whistler" -- and for food and
  // tasting days too. "X day" is one day, never a list of places.
  // Round 14 (2026-10-20): "dog-friendly day in Pemberton" too (it gave an Ideas list).
  const THEMED_DAY_RE = /\b(?:beach|lake|wine|winery|tasting|ski|golf|hiking|family|fun|lazy|chill|girls|guys|brewery|patio|museum|budget|cheap|student|food|foodie|eating|vegan|vegetarian|shopping|outdoor|outdoors|adventure|arts?|culture|kids?|date|romantic|cider|coffee|cafe|brunch|lunch|snow|snowshoe|bike|biking|cycling|paddle|water|farm|market|picnic|dog friendly|dog|dogs|pet friendly) (day)\b(?! (?:passes?|tickets?|trips? (?:to|from)|use|camps?|spas?))|\b(day) out\b/g;
  // "A rainy day in Pemberton", "rainy day in Squamish" too, but not "coffee and dinner on a rainy day" (the weather on
  // an outing) or "rainy day ideas".
  const RAINY_DAY_RE = /(?<!\b(?:on|for|if|in case of) (?:a |one )?)\b(?:(?:a|one) rainy (day)\b(?! (?:backups?|plans?|options?|activit\w*|ideas?|spots?|places?|things?))|rainy (day) (?=in |at |around ))/g;
  for (const re of [THEMED_DAY_RE, RAINY_DAY_RE]) while ((m = re.exec(normalized)) !== null) {
    const at = m.index + m[0].lastIndexOf('day');
    const start = tokenStart(at);
    if (out.some((o) => start >= o.start && start < o.end)) continue;
    const dayOut = re === THEMED_DAY_RE && !!m[2];
    out.push({ start, end: start + (dayOut ? 2 : 1), days: 1, phrase: dayOut ? 'day out' : 'day' });
  }
  return out;
}

// Exact venue-name match against the taxonomy's own venue list: the WHOLE
// request is a venue name, optionally with a region word before or after it
// ("rainbow park whistler"), or (Stage 3.2) a unique name core ("sea to sky gondola").
// Never a fuzzy match.
function matchExactVenue(normalized, t, index) {
  if (!t.venues.length || !normalized) return { venue: null, ambiguity: null };
  const strip = (s) => s.replace(/^the /, '');
  const byName = new Map();
  for (const v of t.venues) {
    if (!v || !Number.isInteger(v.id) || typeof v.name !== 'string') continue;
    const key = strip(normalizeDiscoveryText(v.name));
    if (!key) continue;
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(v);
  }
  const q = strip(normalized);
  const pick = (list, phrase) => (list.length === 1
    ? { venue: { id: list[0].id, region: list[0].region, type: list[0].type, slug: list[0].slug }, ambiguity: null }
    : { venue: null, ambiguity: { phrase, field: 'exactVenue', options: list.map((v) => v.id) } });
  // French search (2026-10-19, round 7): one everyday word ("market", "marché" read as market) never jumps straight
  // to the one place named with it (The Market at Whistler); it is searched like any other word, that place first.
  // A distinctive one-word name ("Wildling") and every longer full name still go to the place.
  if (byName.has(q) && !genericOneWordName(q, index)) return pick(byName.get(q), q);
  // name + region (either order) narrows a chain / repeated park name.
  for (const slug of t.regions) {
    const labels = uniq([slug.replace(/-/g, ' '), normalizeDiscoveryText(t.regionLabels[slug] || '')].filter(Boolean));
    for (const label of labels) {
      for (const candidate of [q.endsWith(` ${label}`) ? q.slice(0, -label.length - 1) : null, q.startsWith(`${label} `) ? q.slice(label.length + 1) : null]) {
        if (!candidate) continue;
        const list = (byName.get(strip(candidate)) || []).filter((v) => v.region === slug);
        if (list.length) return pick(list, q);
      }
    }
  }
  // Stage 3.2: the name without its generic ending ("howe sound" for
  // "Howe Sound Brewing"). Only after the full name, only a name core of
  // two or more words that exactly one venue has, that is not also a phrase
  // with its own meaning, and that no other venue's name contains (a brand
  // family such as "50th parallel" is never narrowed to one of its venues).
  // Anything else is left exactly as before: no match, no ambiguity.
  const coreId = index ? index.cores.get(q) : undefined;
  const core = coreId === undefined ? null : t.venues.find((v) => v && v.id === coreId);
  if (core) return pick([core], q);
  return { venue: null, ambiguity: null };
}

// ---------- Stage 3.2 (2026-09-29): closed-vocabulary corrections ----------
//
// A misspelled word is corrected ONLY onto a word of the site's own closed
// vocabulary -- a region name or a single-word type / feature / collection /
// activity / cuisine alias -- and only when the correction is small, unique
// and not a real word:
//   - words under 5 letters, and every word the interpreter already knows (a
//     phrase word, stopword, negation or trip word, a word in a venue name)
//     are never corrected: exact always wins;
//   - the first letter must match;
//   - 5-7 letters: one inserted, dropped or swapped (adjacent) letter, never
//     a substituted one -- substitutions turn real words into other real
//     words ("chile" -> "child", "steam" -> "steak", "parts" -> "parks");
//   - 8+ letters: up to two such edits, where a substitution may only swap
//     one vowel for another ("vegeterian", "distillary");
//   - never the plural/singular of a non-region target: Stage 3.1's plural
//     policy decides those ("italians" is not a cuisine);
//   - never a word on the reviewed NEVER_CORRECT list below;
//   - never when the closest targets mean different things.
// Venue-name words and description text are never correction targets.
// Corrections run after exact venue matching and before phrase matching and
// polarity, so "not wineris" is an excluded winery exactly like "not
// wineries". Each one is reported in intent.corrections as { from, to,
// field }; the visitor's own text is kept by every caller.

const CORRECTION_FIELDS = new Set(['region', 'type', 'feature', 'collection', 'activity', 'cuisine']);
const CORRECTION_VOWELS = 'aeiouy';
const CORRECTION_MIN_LENGTH = 5;
// Real words within reach of a target, reviewed in the Stage 3.2 preflight
// against a 228k-word English dictionary and the site's own venue and event
// text: never corrected.
const NEVER_CORRECT = new Set([
  // dictionary words a visitor could plausibly type
  'america', 'americana', 'indiana', 'piazza', 'bleach', 'breach', 'breeches', 'brewer', 'campaign', 'composite',
  'flashing', 'flushing', 'koran', 'lunge', 'longe', 'lounger', 'outsider', 'padding', 'streak', 'tumbling', 'whisk',
  'toddle', 'germane', 'germanic', 'polis', 'celia', 'blinking', 'circling', 'skidding', 'skinning', 'boasting',
  'bloating', 'exacting', 'easting', 'divining', 'bridging', 'westland',
  // 2026-11-05: "shopping" was read as the typo "sipping" (a winery) while the shops list is empty.
  'shopping',
  // real words used in the site's own venue / event text
  'badly', 'drinking', 'eater', 'finishing', 'olive', 'outsized', 'polished', 'skipping', 'skirting', 'trial',
  // implementation review of the site's own text: a correction would change
  // the meaning ("trailers" are RVs, not hiking trails)
  'americas', 'boosting', 'defining', 'trailers',
  // final safety review: a food, another cuisine, a name -- never a gluten-free
  // filter, Japanese food or a common name
  'celeriac', 'javanese', 'olivier',
]);
// Venue-name endings that are generic, not part of the name ("Winery").
const NAME_CORE_GENERIC = new Set(['winery', 'wineries', 'wines', 'wine', 'estate', 'estates', 'vineyard', 'vineyards', 'cellars', 'cellar',
  'restaurant', 'cafe', 'coffee', 'brewing', 'brewery', 'company', 'co', 'distillery', 'distilling', 'distillers', 'pub', 'bar', 'grill',
  'kitchen', 'and', 'the', 'ltd', 'inc', 'bistro', 'eatery', 'lounge', 'taproom', 'tasting', 'room', 'family', 'farm', 'farms']);

// French search (2026-10-19, round 7): one-word names that are also everyday words. A request that is only one of
// these words (with or without "the") is a search, not the name of one place.
const GENERIC_ONE_WORD_NAMES = new Set(['market', 'markets', 'marketplace', 'kitchen', 'bistro', 'cafe', 'coffee', 'bakery', 'deli', 'diner', 'eatery',
  'grill', 'pub', 'tavern', 'lounge', 'bar', 'saloon', 'cantina', 'taproom', 'brewery', 'winery', 'cidery', 'distillery', 'vineyard', 'cellar', 'cellars',
  'estate', 'farm', 'farmstead', 'orchard', 'garden', 'gardens', 'ranch', 'lodge', 'inn', 'hotel', 'resort', 'spa', 'beach', 'park', 'trail', 'trails',
  'lake', 'creek', 'falls', 'canyon', 'mountain', 'forest', 'lookout', 'marina', 'pier', 'wharf', 'dock', 'pizza', 'pizzeria', 'sushi', 'taco', 'tacos',
  'noodle', 'noodles', 'burger', 'burgers', 'ramen', 'pho', 'bbq', 'steakhouse', 'smokehouse', 'creamery', 'gelato', 'juice', 'tea', 'wine', 'beer',
  'cider', 'patio', 'terrace', 'rooftop', 'local', 'commons', 'social', 'station', 'hub', 'junction', 'corner', 'table', 'pantry', 'provisions',
  'harvest', 'golf', 'arena', 'museum', 'gallery', 'theatre', 'theater', 'library', 'zoo', 'pool', 'rink', 'tour', 'tours', 'bowling', 'brunch',
  'breakfast', 'lunch', 'dinner', 'restaurant', 'food', 'snacks', 'dessert', 'desserts', 'pastry', 'bread', 'chocolate', 'cheese', 'icecream']);
function genericOneWordName(q, index) {
  if (!q || q.includes(' ')) return false;
  return GENERIC_ONE_WORD_NAMES.has(q) || NAME_CORE_GENERIC.has(q) || !!(index && index.phrases && index.phrases.has(q));
}

// Edit distance with adjacent transpositions; a substitution costs 1 only
// between two vowels when allowed, otherwise it is not an option. Stops as
// soon as the distance must exceed `max`.
function correctionDistance(a, b, max, vowelSubstitution) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev2 = null;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const x = a[i - 1], y = b[j - 1];
      const sub = x === y ? 0 : (vowelSubstitution && CORRECTION_VOWELS.includes(x) && CORRECTION_VOWELS.includes(y) ? 1 : Infinity);
      let d = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + sub);
      if (prev2 && i > 1 && j > 1 && x === b[j - 2] && a[i - 2] === y) d = Math.min(d, prev2[j - 2] + 1);
      row.push(d);
      if (d < rowMin) rowMin = d;
    }
    if (rowMin > max) return max + 1;
    prev2 = prev;
    prev = row;
  }
  return prev[b.length];
}

// The single-word aliases written in this file's tables, plus the taxonomy's
// own region and cuisine names: the only possible correction targets
// (generated plurals and possessives are exact aliases, never targets).
function correctionSourceWords(t) {
  const words = new Set();
  const addWords = (list) => { for (const p of list) { const n = normalizeDiscoveryText(p); if (n && !n.includes(' ')) words.add(n); } };
  // The tour aliases (2026-10-11) only when the taxonomy has the type, so a
  // taxonomy without it ("tour" is left out while /tours lists nothing, and
  // always for the trip planner) corrects exactly as before the type existed.
  const typeAliases = Object.fromEntries(Object.entries(TYPE_ALIASES).filter(([type]) => !CLAIMING_TYPES.includes(type) || t.types.includes(type)));
  for (const table of [typeAliases, FEATURE_ALIASES, COLLECTION_ALIASES, ACTIVITY_ALIASES, CUISINE_SYNONYMS, REGION_EXTRA_ALIASES]) addWords(Object.values(table).flat());
  addWords(VALLEY_WIDE_PHRASES);
  addWords(t.regions.map((r) => r.replace(/-/g, ' ')));
  addWords(Object.values(t.regionLabels));
  addWords(t.cuisines);
  return words;
}

// Everything derived from the taxonomy that correction and name-core
// matching need, built once per distinct taxonomy (the server rebuilds an
// identical taxonomy on every request) and kept for the next call.
const DISCOVERY_INDEX_CACHE = [];
const DISCOVERY_INDEX_CACHE_SIZE = 4;
const validVenue = (v) => v && Number.isInteger(v.id) && typeof v.name === 'string';
// The index depends only on the vocabulary lists and on each venue's id and
// name, so a cached index is reused only when those are exactly the same (a
// direct comparison, no copy of the venue list). Region, type and slug are
// always read from the current taxonomy, never from the cache.
function discoveryIndex(taxonomy, t) {
  const vocabKey = JSON.stringify([!!(taxonomy && taxonomy.planner), t.regions, t.regionLabels, t.types, t.features, t.collections, t.activities, t.cuisines, t.budgets, t.paces, t.datePresets, t.eventCategories]);
  for (let k = 0; k < DISCOVERY_INDEX_CACHE.length; k++) {
    const e = DISCOVERY_INDEX_CACHE[k];
    if (e.vocabKey !== vocabKey) continue;
    let j = 0, same = true;
    for (const v of t.venues) {
      if (!validVenue(v)) continue;
      if (j >= e.ids.length || e.ids[j] !== v.id || e.names[j] !== v.name) { same = false; break; }
      j++;
    }
    if (same && j === e.ids.length) return e.value;
  }
  const venues = t.venues.filter(validVenue);
  const value = buildDiscoveryIndex(taxonomy, t, venues);
  DISCOVERY_INDEX_CACHE.unshift({ vocabKey, ids: venues.map((v) => v.id), names: venues.map((v) => v.name), value });
  DISCOVERY_INDEX_CACHE.length = Math.min(DISCOVERY_INDEX_CACHE.length, DISCOVERY_INDEX_CACHE_SIZE);
  return value;
}

function buildDiscoveryIndex(taxonomy, t, venues) {
  const table = buildPhraseTable(taxonomy);
  const phrases = new Set(table.map((e) => e.phrase));
  // Words the interpreter already understands or the site already uses in a
  // venue name: never corrected.
  const known = new Set(STOPWORDS);
  for (const e of table) for (const w of e.words) known.add(w);
  const addKnown = (list) => { for (const p of list) for (const w of normalizeDiscoveryText(String(p)).split(' ')) if (w) known.add(w); };
  addKnown(NEGATION_TRIGGERS.flat());
  addKnown([...NEGATION_SKIP_AFTER, ...NEGATION_CONTINUE, ...NEGATION_BREAKS, ...NEGATION_DISPLAY_FILLER]);
  addKnown(LAKE_WORDS);
  addKnown(Object.keys(THEME_PACE_WORDS));
  addKnown(Object.keys(DAY_WORDS));
  addKnown(TRIP_EVENT_KINDS.flatMap((k) => k.phrases));
  addKnown(Object.keys(TRIP_MEALS));
  addKnown(Object.values(TRIP_DAYPARTS).flat());
  addKnown([...TRIP_DOG_PARTY, ...TRIP_KID_PARTY, ...TRIP_LIST_JOINERS, ...TRIP_DETERMINERS, ...TRIP_CLAUSE_BREAKS, ...TRIP_ROUTE_FILLER]);
  const strip = (s) => s.replace(/^the /, '');
  const fullNames = venues.map((v) => ({ v, name: strip(normalizeDiscoveryText(v.name)) })).filter((x) => x.name);
  for (const { name } of fullNames) for (const w of name.split(' ')) known.add(w);

  // Correction targets.
  const sources = correctionSourceWords(t);
  const targets = new Map();
  for (const e of table) {
    if (e.words.length !== 1 || e.phrase.length < CORRECTION_MIN_LENGTH || !sources.has(e.phrase)) continue;
    if (!e.assign.every((a) => CORRECTION_FIELDS.has(a.field) || (a.field === 'scope' && a.value === 'valley'))) continue;
    targets.set(e.phrase, {
      key: e.assign.map((a) => `${a.field}:${a.value}`).sort().join('|'),
      field: uniq(e.assign.map((a) => a.field)).join('+'),
      region: e.assign.every((a) => a.field === 'region' || a.field === 'scope'),
    });
  }

  // Name cores eligible for an exact match (see matchExactVenue).
  const coreOf = (name) => { const w = name.split(' '); while (w.length > 1 && NAME_CORE_GENERIC.has(w[w.length - 1])) w.pop(); return w.join(' '); };
  const byCore = new Map();
  for (const x of fullNames) { const c = coreOf(x.name); if (!byCore.has(c)) byCore.set(c, []); byCore.get(c).push(x); }
  const byWord = new Map();
  for (const x of fullNames) for (const w of new Set(x.name.split(' '))) { if (!byWord.has(w)) byWord.set(w, []); byWord.get(w).push(x); }
  const cores = new Map();
  for (const [c, list] of byCore) {
    if (list.length !== 1 || !c.includes(' ') || c === list[0].name || phrases.has(c)) continue;
    const padded = ` ${c} `;
    if ((byWord.get(c.split(' ')[0]) || []).some((x) => x !== list[0] && ` ${x.name} `.includes(padded))) continue;
    cores.set(c, list[0].v.id);
  }
  return { targets, known, cores, phrases };
}

// Corrects each word it can; returns the words (corrected in place) and
// the corrections made, in order.
function correctDiscoveryTokens(tokens, index) {
  const corrections = [];
  const out = tokens.map((w) => {
    if (w.length < CORRECTION_MIN_LENGTH || !/^[a-z]+$/.test(w) || index.known.has(w) || index.targets.has(w) || NEVER_CORRECT.has(w)) return w;
    const short = w.length <= 7;
    const max = short ? 1 : 2;
    let best = max + 1;
    let hits = [];
    for (const [target, meta] of index.targets) {
      if (target[0] !== w[0]) continue;
      if (!meta.region && (pluralOf(target) === w || pluralOf(w) === target)) continue;
      const d = correctionDistance(w, target, max, !short);
      if (d > max) continue;
      if (d < best) { best = d; hits = [[target, meta]]; } else if (d === best) hits.push([target, meta]);
    }
    if (!hits.length || new Set(hits.map((h) => h[1].key)).size > 1) return w;
    hits.sort((a, b) => a[0].length - b[0].length || (a[0] < b[0] ? -1 : 1));
    corrections.push({ from: w, to: hits[0][0], field: hits[0][1].field });
    return hits[0][0];
  });
  return { tokens: out, corrections };
}

// ---------- the interpreter ----------

function clearVenueFields(intent) {
  intent.types = [];
  intent.features = [];
  intent.collections = [];
  intent.activities = [];
  intent.cuisines = [];
  intent.party = { kids: false, dog: false };
  intent.structure = null;
}

function emptyIntent() {
  return {
    version: DISCOVERY_INTENT_VERSION,
    mode: 'unknown',
    regions: [],
    types: [],
    features: [],
    collections: [],
    activities: [],
    cuisines: [],
    textTerms: [],
    budget: null,
    when: null,
    days: null,
    pace: null,
    party: { kids: false, dog: false },
    occasion: null,
    eventCategories: [],
    structure: null,
    superlative: false,
    exactVenue: null,
    foodTerms: [],
    eventPlanning: false,
    // Step 1 (2026-09-29), trip planning only: the month (1-12) and season the
    // visitor named, per-day themes ("one relaxed day with a lake
    // experience") and a request for lake time. Additive fields.
    month: null,
    season: null,
    dayThemes: [],
    lake: false,
    // Stage 3.1 (2026-09-29): what the visitor said they do NOT want
    // ("not breweries", "not in Whistler", "nothing fancy" -> budget
    // 'upscale'). Additive; never also present in the positive fields. Not
    // yet applied by search, routing or the planner, so each clause is also
    // listed in `unsupported` (reported as not applied, never dropped).
    excluded: emptyExcluded(),
    // Stage 3.2 (2026-09-29): misspellings corrected onto the site's closed
    // vocabulary, as { from, to, field } -- "squamsh" -> "squamish" (region).
    // Additive; the request text itself is never changed.
    corrections: [],
    matched: [],
    unsupported: [],
    ambiguities: [],
    conflicts: [],
    heuristics: [],
    needs: [],
    confidence: 'low',
    source: 'deterministic',
  };
}

// Type -> the daypart it naturally belongs to, for ordered multi-part
// requests ("a romantic winery and dinner").
const TYPE_DAYPART = { cafe: 'morning', winery: 'afternoon', golf: 'morning', beach: 'afternoon', outdoor: 'morning', indoor: 'afternoon', tour: 'afternoon', sport: 'afternoon', shop: 'afternoon', brewery: 'afternoon', distillery: 'afternoon', restaurant: 'evening', pub: 'evening', cocktail: 'evening' };

function interpretDiscoveryQuery(text, taxonomy, options) {
  const opts = options || {};
  const t = normalizeTaxonomy(taxonomy);
  const table = opts.phraseTable || buildPhraseTable(taxonomy);
  const intent = emptyIntent();
  // A lone "$" ("$ restaurants") is the budget price level; "$$$"/"$$$$" are upscale (2026-10-18).
  const priced = typeof text === 'string' ? text.replace(/(^|[\s(])\${3,4}(?=[\s),.!?]|$)/g, '$1 upscale ').replace(/(^|[\s(])\$(?=[\s),.!?]|$)/g, '$1 cheap ') : text;
  const normalized = normalizeDiscoveryText(priced);
  if (!normalized) return finalizeIntent(intent, t);

  // 1. An exact venue name wins outright (the full name, then a unique
  // name core); always before any correction.
  const index = discoveryIndex(taxonomy, t);
  const exact = matchExactVenue(normalized, t, index);
  if (exact.venue) {
    intent.exactVenue = exact.venue;
    intent.mode = 'navigate';
    intent.matched.push({ phrase: normalized, field: 'exactVenue', value: exact.venue.id });
    return finalizeIntent(intent, t);
  }
  if (exact.ambiguity) intent.ambiguities.push(exact.ambiguity);

  // 1b. Stage 3.2: closed-vocabulary corrections ("squamsh" -> "squamish").
  // Everything below reads the corrected words; the corrections are listed.
  const fixed = correctDiscoveryTokens(stripTravelNoise(normalized).split(' '), index);
  intent.corrections = fixed.corrections;
  // "Pizzeria" is a pizza place (2026-10-19); listings say "pizza".
  const tokens = fixed.tokens.map((w) => (w === 'pizzeria' || w === 'pizzerias' ? 'pizza' : w));
  // 2. Trip lengths claim their tokens first ("3 relaxed days").
  const lengths = findLengths(tokens.join(' '));
  const preClaimed = new Array(tokens.length).fill(false);
  for (const l of lengths) for (let k = l.start; k < l.end && k < tokens.length; k++) preClaimed[k] = true;
  // 3. Phrase matching over the remaining tokens.
  const masked = tokens.map((tok, i) => (preClaimed[i] ? '\u0000' : tok));
  const matchedPhrases = matchPhrases(masked, table);
  const claimed = matchedPhrases.claimed;
  // Sport test 4 (2026-11-20; "junior golf camp penticton" read as Camping and found nothing): "camp" beside golf, junior,
  // kids, summer, day, a sport or lessons is a camp people sign up for, never camping (the word is still used up).
  const CAMP_KIND_WORDS = new Set(['golf', 'junior', 'juniors', 'kids', 'kid', 'children', 'youth', 'summer', 'day', 'spring', 'winter', 'hockey', 'ski', 'skate', 'skating', 'tennis', 'pickleball', 'soccer', 'basketball', 'sport', 'sports', 'swim', 'bike', 'bmx', 'art', 'arts', 'dance', 'music', 'theatre', 'lesson', 'lessons', 'clinic', 'break', 'pd', 'march']);
  const sportCamp = (h) => h.assign.some((a) => a.field === 'activity' && a.value === 'camping') && /^camps?$/.test(h.phrase)
    && [masked[h.start - 2], masked[h.start - 1], masked[h.end], masked[h.end + 1]].some((w) => CAMP_KIND_WORDS.has(w));
  const accepted = withoutNameDogHits(matchedPhrases.accepted.filter((h) => !sportCamp(h)), masked, t);
  // 3b. Stage 3.1: polarity. Negated phrases and words go to intent.excluded,
  // never to the positive fields below.
  const neg = findNegations(masked, accepted, claimed);
  const isNegated = (hit) => neg.negatedHits.has(hit);

  const flags = { event: false, plan: false, recommend: false, scopeAnything: false };
  // "3 wineries a day" is a count per day, not a trip length or a day of its own (2026-10-18).
  const perDayCount = (l) => l.phrase === 'a day' && l.start >= 2 && /^(?:[1-9]|one|two|three|four|five|six|seven|eight|nine)$/.test(tokens[l.start - 2] || '');
  const lengthMentions = lengths.filter((l) => !perDayCount(l)).map((l) => ({ days: l.days, phrase: l.phrase, start: l.start }));
  const budgetMentions = [], paceMentions = [], occasionMentions = [], whenMentions = [], daypartMentions = [], conceptMentions = [];
  const monthMentions = [], seasonMentions = [];
  const eventCats = [];
  const orderedTypes = [];

  for (const hit of accepted) {
    if (isNegated(hit)) {
      for (const { field, value } of hit.assign) {
        if (EXCLUDED_LIST_FIELDS[field]) intent.excluded[EXCLUDED_LIST_FIELDS[field]].push(value);
        else if (field === 'budget') intent.excluded.budget = value;
        // Any other negated meaning (an occasion, a date, a pace...) is simply
        // not applied; its clause is still reported below.
      }
      continue;
    }
    for (const { field, value } of hit.assign) {
      switch (field) {
        case 'region': intent.regions.push(value); break;
        case 'type': intent.types.push(value); orderedTypes.push({ type: value, start: hit.start }); break;
        case 'feature':
          // "alcohol free, Whistler" is the visitor's trip, not a venue badge.
          if (value === 'nonalcoholic' && isTripLevelAlcoholFree(hit, tokens)) { conceptMentions.push({ value: 'alcohol', start: hit.start, end: hit.end, phrase: hit.phrase }); continue; }
          intent.features.push(value); break;
        case 'collection': intent.collections.push(value); break;
        case 'activity': intent.activities.push(value); break;
        case 'cuisine': intent.cuisines.push(value); break;
        case 'concept': conceptMentions.push({ value, start: hit.start, end: hit.end, phrase: hit.phrase }); break;
        case 'budget': budgetMentions.push({ value, start: hit.start, phrase: hit.phrase }); break;
        case 'pace': paceMentions.push({ value, start: hit.start, phrase: hit.phrase }); break;
        case 'occasion': occasionMentions.push({ value, start: hit.start, phrase: hit.phrase }); break;
        case 'when': whenMentions.push({ value, start: hit.start, phrase: hit.phrase }); break;
        case 'daypart': daypartMentions.push({ value, start: hit.start, phrase: hit.phrase }); break;
        case 'event': flags.event = true; break;
        case 'eventCategory': eventCats.push(value); break;
        case 'plan': flags.plan = true; break;
        case 'recommend': flags.recommend = true; break;
        case 'superlative': intent.superlative = true; break;
        case 'scope': if (value === 'anything') flags.scopeAnything = true; break;
        case 'length': lengthMentions.push({ days: value, phrase: hit.phrase, start: hit.start }); break;
        case 'month': monthMentions.push({ value, start: hit.start, phrase: hit.phrase }); break;
        case 'season': seasonMentions.push({ value, start: hit.start, phrase: hit.phrase }); break;
        case 'quantity': break; // "a couple of": an amount, never an occasion
        case 'unsupported': intent.unsupported.push(value); break;
        default: break;
      }
      intent.matched.push({ phrase: hit.phrase, field, value });
    }
  }
  for (const l of lengths) intent.matched.push({ phrase: l.phrase, field: 'days', value: l.days });
  // Stage 3.5: the length phrase claims its pace word ("3 relaxed days"), so
  // the word is read here as a pace mention. A one-day theme inside a longer
  // trip ("one relaxed day") starts a theme window below, so its mention is
  // left to that day exactly as before.
  for (const l of lengths) {
    const word = l.phrase.split(' ').find((x) => LENGTH_PACE_WORDS[x]);
    if (word && t.paces.includes(LENGTH_PACE_WORDS[word])) paceMentions.push({ value: LENGTH_PACE_WORDS[word], start: l.start, phrase: l.phrase });
  }

  // 4. Leftover meaningful words become text terms (e.g. "poutine"). They
  // are the visitor's own words, searched later against venue text; never
  // generated here.
  for (let i = 0; i < tokens.length; i++) {
    if (preClaimed[i] || claimed[i] || neg.triggerTokens.has(i)) continue;
    const w = tokens[i];
    if (STOPWORDS.has(w) || /^\d+(?:st|nd|rd|th)?$/.test(w) || w.length < 2) continue;
    if (neg.negatedTokens.has(i)) intent.excluded.textTerms.push(w);
    else intent.textTerms.push(w);
  }

  // 5. Single-valued fields: the last mention wins; disagreements are
  // recorded as conflicts rather than silently resolved.
  const lastOf = (field, mentions) => {
    const values = uniq(mentions.map((m) => m.value));
    if (values.length > 1) intent.conflicts.push({ field, values });
    return mentions.length ? mentions.slice().sort((a, b) => a.start - b.start)[mentions.length - 1].value : null;
  };
  // Step 1 (2026-09-29): a one-day mention inside a longer trip ("a 3-day
  // trip ... one relaxed day with a nice lake experience", "plan 2 days, one
  // of them on the lake") is a DAY THEME, never the trip length. Its window
  // runs from the mention to the next theme (at most 8 words), and what is
  // said inside it (pace, types, activities, lake) belongs to that day.
  const longest = lengthMentions.reduce((m, l) => Math.max(m, l.days), 0);
  const themeAnchors = [];
  if (longest > 1) {
    for (const l of lengths) if (l.days === 1 && /^(one|a)\b/.test(l.phrase) && !perDayCount(l)) themeAnchors.push({ start: l.start, end: l.end, phrase: l.phrase });
    for (let i = 0; i + 2 < tokens.length; i++) {
      if (tokens[i] === 'one' && tokens[i + 1] === 'of' && ['them', 'those', 'the'].includes(tokens[i + 2])) {
        const end = tokens[i + 2] === 'the' && tokens[i + 3] === 'days' ? i + 4 : i + 3;
        themeAnchors.push({ start: i, end, phrase: tokens.slice(i, end).join(' ') });
      }
    }
    themeAnchors.sort((a, b) => a.start - b.start);
  }
  const themeWindows = themeAnchors.map((a, k) => ({ ...a, to: Math.min(a.end + 8, k + 1 < themeAnchors.length ? themeAnchors[k + 1].start : tokens.length, tokens.length) }));
  const inTheme = (start) => themeWindows.find((w) => start >= w.start && start < w.to) || null;
  for (const w of themeWindows) {
    const theme = { phrase: w.phrase, pace: null, types: [], activities: [], features: [], lake: false };
    const adjective = w.phrase.split(' ').find((x) => THEME_PACE_WORDS[x]);
    if (adjective && t.paces.includes(THEME_PACE_WORDS[adjective])) theme.pace = THEME_PACE_WORDS[adjective];
    for (const hit of accepted) {
      if (hit.start < w.end || hit.start >= w.to || isNegated(hit)) continue;
      for (const { field, value } of hit.assign) {
        if (field === 'pace' && !theme.pace) theme.pace = value;
        else if (field === 'type' && !theme.types.includes(value)) theme.types.push(value);
        else if (field === 'activity' && !theme.activities.includes(value)) theme.activities.push(value);
        else if (field === 'feature' && !theme.features.includes(value)) theme.features.push(value);
      }
    }
    for (let k = w.end; k < w.to; k++) if (LAKE_WORDS.includes(tokens[k]) && !claimed[k] && !neg.negatedTokens.has(k)) theme.lake = true;
    if (theme.features.includes('lake_view')) theme.lake = true;
    intent.dayThemes.push(theme);
  }
  // A type named ONLY inside day themes ("one day of golf") belongs to those
  // days; named anywhere else too, it is a whole-trip interest as before.
  for (const theme of intent.dayThemes) {
    theme.scopedTypes = theme.types.filter((ty) => !accepted.some((hit) => !isNegated(hit) && !inTheme(hit.start) && hit.assign.some((a) => a.field === 'type' && a.value === ty)));
  }
  const themedPace = (m) => !inTheme(m.start);

  intent.budget = lastOf('budget', budgetMentions);
  intent.pace = lastOf('pace', paceMentions.filter(themedPace));
  // "a romantic weekend for two ... a couple of hidden gems": adults is the
  // weakest occasion, so any other named occasion wins over it.
  // 2026-10-19: "for two students", "for two friends" is a head count, not romance; and on a budget trip the weak
  // romance words ("for two", "couples") don't make it a romantic outing.
  const PEOPLE_AFTER_TWO = /^(?:students?|friends?|kids?|children|adults|people|guys|girls|teens?|teenagers|families|couples|days?|nights?|buddies|sisters|brothers|moms|dads|seniors)$/;
  const weakRomance = (m) => m.value === 'romantic' && (m.phrase === 'for two' || m.phrase === 'couples');
  for (let k = occasionMentions.length - 1; k >= 0; k--) {
    const m = occasionMentions[k];
    if (m.phrase === 'for two' && PEOPLE_AFTER_TWO.test(tokens[m.start + 2] || '')) occasionMentions.splice(k, 1);
    else if (weakRomance(m) && budgetMentions.some((b) => b.value === 'budget')) occasionMentions.splice(k, 1);
  }
  const occasionPool = occasionMentions.some((m) => m.value !== 'adults') ? occasionMentions.filter((m) => m.value !== 'adults') : occasionMentions;
  const occasion = lastOf('occasion', occasionPool);
  intent.occasion = occasion;
  const anchorStarts = new Set(themeAnchors.map((a) => a.start));
  // "A 3-day wine weekend" is 3 days: a counted length wins over the bare word "weekend" (2026-10-18).
  const countedLength = lengthMentions.some((l) => /\bdays?\b/.test(l.phrase) && l.days > 1);
  const lengthDays = lastOf('days', lengthMentions.filter((l) => !anchorStarts.has(l.start) && !(countedLength && /^weekend$/.test(l.phrase))).map((l) => ({ value: l.days, start: l.start })));
  const month = lastOf('month', monthMentions);
  const season = lastOf('season', seasonMentions);
  if (month) intent.month = month;
  if (season || month) intent.season = season || MONTH_SEASON[month];
  if (lengthDays !== null) {
    if (lengthDays >= 1 && lengthDays <= DISCOVERY_MAX_DAYS) intent.days = lengthDays;
    // 2026-11-05: "10 days" used to fall back to a ONE-day plan. Plan the longest trip we do (a week) and say so.
    else if (lengthDays > DISCOVERY_MAX_DAYS && lengthDays <= 60) { intent.days = DISCOVERY_MAX_DAYS; intent.unsupported.push(`${lengthDays} days (the planner covers up to ${DISCOVERY_MAX_DAYS}, so this is the first ${DISCOVERY_MAX_DAYS})`); }
    else intent.unsupported.push(`${lengthDays} days (the planner covers 1-${DISCOVERY_MAX_DAYS})`);
  }
  const whenValue = lastOf('when', whenMentions);
  if (whenValue) {
    if (DISCOVERY_WEEKDAYS.includes(whenValue)) intent.when = { weekday: whenValue };
    else if (WHEN_TO_PRESET[whenValue] && t.datePresets.includes(WHEN_TO_PRESET[whenValue])) {
      intent.when = { preset: WHEN_TO_PRESET[whenValue] };
      if (whenValue === 'tonight') intent.when.daypart = 'evening';
      if (whenValue === 'now') intent.when.now = true; // "right now": the current Sea to Sky time
    } else if (whenValue === 'tomorrow') intent.when = { relative: 'tomorrow' };
    else intent.unsupported.push(whenValue);
  }
  // The time of day: from the day phrase itself ("this afternoon") or a
  // separate word next to it ("Friday night"). Never guessed without a day.
  if (intent.when) {
    const lastWhen = whenMentions.slice().sort((a, b) => a.start - b.start)[whenMentions.length - 1];
    const fromPhrase = lastWhen && WHEN_PHRASE_DAYPART[lastWhen.phrase];
    // 2026-11-05: "dinner for 6 in Vernon tomorrow" listed a café that closes at 2:30 PM. A dated meal is that part of the day.
    const mealPart = /\b(?:dinner|supper)\b/.test(normalized) ? 'evening' : /\b(?:breakfast|brunch)\b/.test(normalized) ? 'morning' : /\blunch\b/.test(normalized) ? 'afternoon' : null;
    const part = fromPhrase || lastOf('daypart', daypartMentions) || mealPart;
    if (part && DISCOVERY_DAYPARTS.includes(part) && !intent.when.now) intent.when.daypart = part;
  }

  // 6. Deduplicate multi-valued fields, preserving first-mention order.
  for (const key of ['regions', 'types', 'features', 'collections', 'activities', 'cuisines', 'textTerms', 'unsupported']) intent[key] = uniq(intent[key]);

  // 6a. Stage 3.1: exclusions. A value is never both wanted and excluded: if
  // the visitor said both ("wineries ... but not wineries") it is a conflict
  // and the positive reading is dropped. Each negated clause is reported as
  // not applied (unsupported) until search, routing and the planner apply
  // exclusions -- so nothing is silently ignored and no page is offered that
  // would show what the visitor ruled out.
  const ex = intent.excluded;
  for (const key of ['regions', 'types', 'features', 'collections', 'activities', 'cuisines', 'textTerms']) {
    ex[key] = uniq(ex[key]);
    const both = intent[key].filter((v) => ex[key].includes(v));
    if (both.length) {
      intent.conflicts.push({ field: `excluded.${key}`, values: both });
      intent[key] = intent[key].filter((v) => !both.includes(v));
    }
  }
  if (ex.budget && intent.budget === ex.budget) {
    intent.conflicts.push({ field: 'excluded.budget', values: [ex.budget] });
    intent.budget = null;
  }
  // 6a'. Excluded concepts ("we don't drink alcohol"). Recorded only when
  // present, so every other intent keeps exactly the excluded shape it had.
  for (const m of conceptMentions) {
    if (NON_ALCOHOLIC_DRINK_WORDS.has(tokens[m.end])) continue;
    // Group preferences (2026-11-22; "6 friends: two wineries... One person does not drink" planned no wineries for all
    // six): a refusal said of SOME of the party (one person, my wife, two of us) is that person's need, not the trip's.
    // It is recorded as intent.partySome (the planner looks for a non-alcoholic option) and rules nothing out.
    if (m.value === 'alcohol' && isPartOfParty(tokens, m)) {
      if (!intent.partySome) intent.partySome = [];
      if (!intent.partySome.some((x) => x.concept === 'alcohol')) intent.partySome.push({ concept: 'alcohol', phrase: m.phrase });
      intent.matched.push({ phrase: m.phrase, field: 'party.some', value: 'alcohol' });
      continue;
    }
    if (!ex.concepts) ex.concepts = [];
    if (!ex.concepts.includes(m.value)) ex.concepts.push(m.value);
    intent.matched.push({ phrase: m.phrase, field: 'excluded.concept', value: m.value });
  }
  for (const c of neg.clauses) {
    // The visitor's own words, minus verb filler: "don't want anything
    // fancy" is reported as "not fancy", "breweries but not in Whistler" as
    // "not in whistler".
    const phrase = masked.slice(c.start, c.end).filter((w, k) => w !== '\u0000' && (k === 0 || !NEGATION_DISPLAY_FILLER.has(w))).join(' ');
    if (!phrase) continue;
    if (!ex.phrases.includes(phrase)) ex.phrases.push(phrase);
    if (!intent.unsupported.includes(phrase)) intent.unsupported.push(phrase);
  }

  // 6a. A well-known place outside the Sea to Sky ("a weekend in Vancouver") is reported as not covered, never searched
  // for as a word (2026-10-14: it showed as an interest chip and the plan quietly moved to Whistler).
  // Sea to Sky (2026-10-25): "from Vancouver to Squamish" or "Vancouver to Whistler" is where the trip starts, not a
  // place to plan in, so it is not reported as left out.
  const SOUTH_START_RE = SITE.southGateway ? SITE.southGateway.startRe : null;
  intent.fromSouth = !!SOUTH_START_RE && SOUTH_START_RE.test(normalized);
  if (intent.fromSouth) intent.textTerms = intent.textTerms.filter((x) => !['land', 'landing', 'fly', 'flying', 'arrive', 'arriving', 'coming', 'driving', 'heading', 'yvr', 'airport'].includes(x));
  for (const w of intent.textTerms.filter((x) => OUTSIDE_PLACES[x])) {
    intent.textTerms = intent.textTerms.filter((x) => x !== w);
    if (intent.fromSouth && OUTSIDE_PLACES[w] === SITE.southGateway.gatewayCity) continue;
    if (!intent.unsupported.includes(OUTSIDE_PLACES[w])) intent.unsupported.push(OUTSIDE_PLACES[w]);
  }

  // 6a2. Search gaps (2026-10-18): a badge word that is also a stored cuisine on live ("vegan") is the badge alone.
  // Read as both, the search wanted the cuisine AND the badge, and found 2 of the 224 Vegan-Friendly places.
  const featurePhrases = new Set(intent.matched.filter((m) => m.field === 'feature').map((m) => m.phrase));
  const badgeCuisines = intent.matched.filter((m) => m.field === 'cuisine' && featurePhrases.has(m.phrase));
  if (badgeCuisines.length) {
    intent.matched = intent.matched.filter((m) => !badgeCuisines.includes(m));
    const still = new Set(intent.matched.filter((m) => m.field === 'cuisine').map((m) => m.value));
    intent.cuisines = intent.cuisines.filter((c) => still.has(c) || !badgeCuisines.some((m) => m.value === c));
  }

  // 6b. The visitor's own food words, kept for display: "sushi" stays
  // "sushi" even though it matches the Japanese cuisine internally.
  for (const m of intent.matched) if (m.field === 'cuisine' && !intent.foodTerms.some((f) => f.term === m.phrase)) intent.foodTerms.push({ term: m.phrase, cuisine: m.value });
  for (const w of intent.textTerms) if (!intent.foodTerms.some((f) => f.term === w)) intent.foodTerms.push({ term: w, cuisine: null });

  // 7. Party + collection combinations derived from what was actually said.
  intent.party.kids = intent.features.includes('kid_friendly');
  intent.party.dog = intent.features.includes('dog_friendly');
  if (intent.party.dog && intent.types.includes('beach') && t.collections.includes('dog_friendly') && !intent.collections.includes('dog_friendly')) {
    intent.collections.push('dog_friendly');
  }

  // 2026-10-14: "Halloween things to do" or "Christmas in Pemberton" is about that holiday's listed events, unless a kind
  // of place or a trip length was asked for.
  if (!flags.event && eventCats.includes('holiday-seasonal') && /\b(?:halloween|christmas|xmas|new years?(?: s)?(?: eve)?|nye|valentines?(?: s)?(?: day)?)\b/.test(normalized) && !intent.types.length && !lengthMentions.length && !flags.plan) flags.event = true;
  if (tokens.some((w) => COMEDY_WORDS.includes(w)) && !intent.types.length) {
    flags.event = true;
    intent.textTerms = intent.textTerms.filter((w) => !COMEDY_WORDS.includes(w) && w !== 'stand');
    intent.textTerms.push('comedy');
  }
  // 8a. Round 11 (2026-10-20): two towns joined by "to" and nothing else ("Squamish to Pemberton", « de Squamish à
  // Pemberton (en voiture) ») is a road trip, planned with the default length; "by car", "drive" are part of that request.
  const ROUTE_WORDS = ['car', 'drive', 'driving', 'voiture'];
  if (!flags.event && !flags.plan && !lengthMentions.length && intent.regions.length === 2 && !intent.types.length && !intent.features.length
    && !intent.collections.length && !intent.activities.length && !intent.cuisines.length && !occasion && intent.textTerms.every((w) => ROUTE_WORDS.includes(w))) {
    const label = (r) => normalizeDiscoveryText(String((t.regionLabels || {})[r] || r).replace(/-/g, ' '));
    const [a, b] = intent.regions.map(label);
    const joined = new RegExp(`\\b(?:${a} (?:to|down to|up to) ${b}|${b} (?:to|down to|up to) ${a})\\b`).test(normalized);
    if (joined) {
      flags.plan = true;
      intent.roadTrip = true;
      intent.textTerms = intent.textTerms.filter((w) => !ROUTE_WORDS.includes(w));
      intent.foodTerms = intent.foodTerms.filter((f) => f.cuisine || !ROUTE_WORDS.includes(f.term));
    }
  }
  // 8. Mode.
  if (flags.event) {
    intent.mode = 'events';
    intent.eventCategories = uniq(eventCats);
    intent.eventPlanning = flags.plan;
  } else if (flags.plan || lengthMentions.length > 0) {
    intent.mode = 'plan';
  } else if (flags.recommend || intent.superlative || occasion === 'date_night' || occasion === 'romantic') {
    intent.mode = 'recommend';
  } else if (intent.regions.length || intent.types.length || intent.features.length || intent.collections.length
    || intent.activities.length || intent.cuisines.length || intent.textTerms.length || occasion || flags.scopeAnything
    || intent.budget || intent.when || intent.pace || (intent.excluded.concepts && intent.excluded.concepts.length)) {
    intent.mode = 'find';
  }
  // 8c. Round 11 (2026-10-20): an open road trip ("road trip through the Sea to Sky") with no town and no length runs the
  // corridor south to north, Squamish to Pemberton; the planner gives it its default length.
  if (intent.mode === 'plan' && !intent.regions.length && !lengthMentions.length && !intent.days && /\broad ?trips?\b/.test(normalized)
    && SITE.openRoadTrip.every((r) => (t.regions || []).includes(r)) && !intent.types.length && !intent.activities.length) {
    intent.regions = SITE.openRoadTrip.slice();
    intent.roadTrip = true;
    intent.openRoadTrip = true;
  }
  // A drive up from Vancouver with stops ("Vancouver to Whistler road trip", "stops along the way") runs the corridor
  // from its south end at Britannia Beach to the town named.
  if (intent.fromSouth && intent.regions.length === 1 && intent.regions[0] !== SITE.gatewayRegion && /\b(?:road ?trips?|drive|driving|by car|stops?|stop at|on the way|along the way|scenic)\b/.test(normalized)
    && (t.regions || []).includes(SITE.gatewayRegion)) {
    intent.regions = [SITE.gatewayRegion, intent.regions[0]];
    intent.roadTrip = true;
    intent.textTerms = intent.textTerms.filter((w) => !['way', 'stops', 'stop', 'along', 'road', 'trip', 'drive', 'driving', 'scenic', 'car', 'by'].includes(w));
    if (intent.mode === 'find') intent.mode = 'plan'; // a drive up with stops is a plan, not a list
    intent.foodTerms = (intent.foodTerms || []).filter((f) => f.cuisine || !['way', 'stops', 'stop', 'along', 'road', 'trip', 'drive', 'driving', 'scenic', 'car', 'by'].includes(f.term));
  }
  // Outside an events request, event category words are just words; inside
  // one, venue fields are dropped -- events never select venues.
  if (intent.mode !== 'events') intent.eventCategories = [];
  else clearVenueFields(intent);

  // 8b. Step 1 (2026-09-29): what only trip planning can use. For a plan or
  // recommendation, lake words ask for lake time and a month/season shapes
  // the seasonal notes. For anything else nothing can apply them, so they
  // stay listed as not applied (a month exactly as before) and the lake
  // words stay the visitor's own search words.
  // Round 10 (2026-10-19): "3 days in Whistler in November with shows" is a trip too (an events request with a length).
  // Whistler Roam (2026-10-25): Build My Trip applies a month or season to every kind of answer ("things to do in Squamish
  // in November", "golf in January"), so the trip planner asks for the planning reading (options.tripPlanner).
  const planning = !!opts.tripPlanner || intent.mode === 'plan' || intent.mode === 'recommend' || (intent.mode === 'events' && Number.isInteger(intent.days) && intent.days > 0);
  // 2026-11-05: in Build My Trip a clock time ("dinner at 7pm", "free time from 3pm to 7pm", "lunch at noon") is read from the request by the
  // trip requirements; it is never a search word ("7pm", "pm", "noon").
  if (opts.tripPlanner) {
    const clockWord = (w) => /^\d{1,2}(?::?[0-5]\d)?(?:am|pm)$|^(?:am|pm|noon|midday|midnight)$/.test(String(w));
    intent.textTerms = intent.textTerms.filter((w) => !clockWord(w));
    intent.foodTerms = intent.foodTerms.filter((f) => f.cuisine || !clockWord(f.term));
    intent.unsupported = intent.unsupported.filter((w) => !clockWord(w));
  }
  if (planning) {
    const lakeTerms = intent.textTerms.filter((w) => LAKE_WORDS.includes(w));
    if (lakeTerms.length) {
      for (let i = 0; i < tokens.length; i++) if (LAKE_WORDS.includes(tokens[i]) && !claimed[i] && !preClaimed[i] && !inTheme(i) && !neg.negatedTokens.has(i)) intent.lake = true;
      intent.textTerms = intent.textTerms.filter((w) => !LAKE_WORDS.includes(w));
      intent.foodTerms = intent.foodTerms.filter((f) => f.cuisine || !LAKE_WORDS.includes(f.term));
    }
  } else if (monthMentions.length || seasonMentions.length) {
    // Exactly the previous reading for everything else: a month name
    // (except "may") is reported as not applied; "in may" and season words
    // are the visitor's own words again, in their original order.
    const PREVIOUSLY_UNSUPPORTED_MONTHS = ['january', 'february', 'march', 'april', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    const released = new Set();
    for (const hit of accepted) {
      if (isNegated(hit) || !hit.assign.some((a) => a.field === 'month' || a.field === 'season')) continue;
      const monthWord = hit.phrase.split(' ').find((w) => PREVIOUSLY_UNSUPPORTED_MONTHS.includes(w));
      if (monthWord) { if (!intent.unsupported.includes(monthWord)) intent.unsupported.push(monthWord); continue; }
      for (let k = hit.start; k < hit.end; k++) released.add(k);
    }
    if (released.size) {
      const terms = [];
      for (let i = 0; i < tokens.length; i++) {
        if (preClaimed[i] || (claimed[i] && !released.has(i)) || neg.triggerTokens.has(i) || neg.negatedTokens.has(i)) continue;
        const w = tokens[i];
        if (STOPWORDS.has(w) || /^\d+(?:st|nd|rd|th)?$/.test(w) || w.length < 2) continue;
        terms.push(w);
      }
      intent.textTerms = uniq(terms).filter((w) => !intent.excluded.textTerms.includes(w));
      intent.foodTerms = intent.foodTerms.filter((f) => f.cuisine);
      for (const w of intent.textTerms) if (!intent.foodTerms.some((f) => f.term === w)) intent.foodTerms.push({ term: w, cuisine: null });
    }
    intent.month = null;
    intent.season = null;
    intent.dayThemes = [];
  } else {
    intent.dayThemes = [];
  }
  if (!intent.dayThemes.length) intent.dayThemes = [];

  // 9. Ordered multi-part request ("a romantic winery and dinner").
  if (intent.mode === 'recommend' && orderedTypes.length >= 2) {
    const seen = new Set();
    intent.structure = orderedTypes
      .filter((o) => (seen.has(o.type) ? false : seen.add(o.type)))
      .map((o) => ({ types: [o.type], daypart: TYPE_DAYPART[o.type] || 'afternoon' }));
  }

  // 10. Heuristic notes -- occasions are never verified attributes.
  if (occasion && DISCOVERY_OCCASION_NOTES[occasion]) intent.heuristics.push({ field: 'occasion', value: occasion, note: DISCOVERY_OCCASION_NOTES[occasion] });
  if (intent.budget) intent.heuristics.push({ field: 'budget', value: intent.budget, note: 'Budget ranks venues with a known price; venues without price data are never excluded and their price is never inferred.' });

  // Structural guard (2026-10-06, follow-up): an excluded concept wins over
  // anything the parser left behind. However the refusal was worded, the words
  // that stand for the thing refused never remain as positive search terms.
  intent.textTerms = withoutConceptStrays(intent.textTerms, intent.excluded);
  intent.foodTerms = withoutConceptStrays(intent.foodTerms, intent.excluded);
  // Planner-only subtype intent. Search keeps its existing category behavior.
  if (planning && intent.types.some(type => type === 'indoor' || type === 'tour')) {
    const req = require('./trip-requirements').extractTripRequirements({ text, intent, taxonomy });
    intent.plannerKinds = req.items.filter(i => i.kind === 'venue_kind').map(i => i.value);
  }
  return finalizeIntent(intent, t);
}

// Needs + confidence, recomputed locally for every intent (including any
// future AI candidate): never taken on trust.
function finalizeIntent(intent, t) {
  intent.needs = [];
  const valleyWide = intent.matched.some((m) => m.field === 'scope' && m.value === 'valley');
  if (intent.mode === 'plan') {
    // "the Sea to Sky" is an explicit, valley-wide answer to "where?".
    if (!intent.regions.length && !valleyWide) intent.needs.push('region');
    if (intent.days === null) intent.needs.push('days');
  }
  if (intent.mode === 'recommend' && intent.structure && intent.structure.length >= 2 && !intent.regions.length) intent.needs.push('region');

  const structured = intent.regions.length + intent.types.length + intent.features.length + intent.collections.length
    + intent.activities.length + intent.cuisines.length + intent.eventCategories.length
    + (intent.occasion ? 1 : 0) + (intent.when ? 1 : 0) + (intent.days !== null ? 1 : 0) + (intent.pace ? 1 : 0)
    + (intent.budget ? 1 : 0) + (intent.exactVenue ? 1 : 0) + (intent.mode === 'events' ? 1 : 0)
    + (intent.matched.some((m) => m.field === 'scope') ? 1 : 0);
  const issues = intent.needs.length + intent.ambiguities.length + intent.conflicts.length + intent.unsupported.length;

  if (intent.mode === 'unknown' || (!structured && intent.textTerms.length === 0)) intent.confidence = 'low';
  else if (intent.textTerms.length > 2) intent.confidence = 'low';
  else if (issues > 0 || intent.textTerms.length > 0) intent.confidence = 'medium';
  else intent.confidence = 'high';
  return intent;
}

// ---------- validation (the future AI boundary) ----------
//
// Accepts an UNTRUSTED candidate intent -- e.g. from a future AI parser --
// and returns only what the local taxonomy and the visitor's own text
// support. Anything else is dropped and listed in `rejected`:
//   - keys outside the schema (ids, urls, prices, ratings, venues, events...)
//   - enum values outside the taxonomy
//   - regions / text terms / cuisines with no supporting words in the text
//   - exactVenue (only the deterministic name match may ever set it)
// Mode is kept only if it is a known mode; confidence, needs and
// heuristics are recomputed locally.
const INTENT_KEYS = new Set(Object.keys(emptyIntent()));

function validateDiscoveryIntent(candidate, taxonomy, text) {
  const t = normalizeTaxonomy(taxonomy);
  const rejected = [];
  const out = emptyIntent();
  out.source = 'ai';
  const normalized = normalizeDiscoveryText(text || '');
  const tokens = new Set(normalized.split(' ').filter(Boolean));
  const hasPhrase = (phrase) => { const p = normalizeDiscoveryText(phrase); return !!p && ` ${normalized} `.indexOf(` ${p} `) !== -1; };

  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    rejected.push({ field: '*', reason: 'not_an_object' });
    return { intent: finalizeIntent(out, t), rejected };
  }
  for (const key of Object.keys(candidate)) if (!INTENT_KEYS.has(key)) rejected.push({ field: key, reason: 'unknown_field' });

  const list = (v) => (Array.isArray(v) ? v : []);
  const keepEnum = (field, values, allowed) => {
    const kept = [];
    for (const v of list(values)) {
      if (typeof v === 'string' && allowed.includes(v)) { if (!kept.includes(v)) kept.push(v); } else rejected.push({ field, value: v, reason: 'not_in_taxonomy' });
    }
    return kept;
  };

  if (typeof candidate.mode === 'string' && DISCOVERY_MODES.includes(candidate.mode) && candidate.mode !== 'navigate') out.mode = candidate.mode;
  else if (candidate.mode !== undefined) rejected.push({ field: 'mode', value: candidate.mode, reason: 'not_allowed' });

  // Regions need textual evidence: a region the visitor never mentioned is
  // exactly the kind of hallucination this boundary exists to stop.
  for (const r of keepEnum('regions', candidate.regions, t.regions)) {
    const aliases = [r.replace(/-/g, ' '), t.regionLabels[r] || '', ...(REGION_EXTRA_ALIASES[r] || [])].filter(Boolean);
    if (aliases.some(hasPhrase)) out.regions.push(r); else rejected.push({ field: 'regions', value: r, reason: 'not_in_text' });
  }
  out.types = keepEnum('types', candidate.types, t.types);
  out.features = keepEnum('features', candidate.features, t.features);
  out.collections = keepEnum('collections', candidate.collections, t.collections);
  out.activities = keepEnum('activities', candidate.activities, t.activities);
  for (const c of keepEnum('cuisines', candidate.cuisines, t.cuisines)) {
    const words = [c, ...(CUISINE_SYNONYMS[c] || [])];
    if (words.some(hasPhrase)) out.cuisines.push(c); else rejected.push({ field: 'cuisines', value: c, reason: 'not_in_text' });
  }
  for (const term of list(candidate.textTerms)) {
    const n = typeof term === 'string' ? normalizeDiscoveryText(term) : '';
    if (n && n.split(' ').every((w) => tokens.has(w))) { if (!out.textTerms.includes(n)) out.textTerms.push(n); } else rejected.push({ field: 'textTerms', value: term, reason: 'not_in_text' });
  }
  out.eventCategories = keepEnum('eventCategories', candidate.eventCategories, t.eventCategories);
  if (candidate.budget != null) { if (t.budgets.includes(candidate.budget)) out.budget = candidate.budget; else rejected.push({ field: 'budget', value: candidate.budget, reason: 'not_in_taxonomy' }); }
  if (candidate.pace != null) { if (t.paces.includes(candidate.pace)) out.pace = candidate.pace; else rejected.push({ field: 'pace', value: candidate.pace, reason: 'not_in_taxonomy' }); }
  if (candidate.occasion != null) { if (DISCOVERY_OCCASIONS.includes(candidate.occasion)) out.occasion = candidate.occasion; else rejected.push({ field: 'occasion', value: candidate.occasion, reason: 'not_in_taxonomy' }); }
  if (candidate.days != null) {
    if (Number.isInteger(candidate.days) && candidate.days >= 1 && candidate.days <= DISCOVERY_MAX_DAYS) out.days = candidate.days;
    else rejected.push({ field: 'days', value: candidate.days, reason: 'out_of_range' });
  }
  if (candidate.when != null) {
    const w = candidate.when;
    const ok = w && typeof w === 'object' && !Array.isArray(w) && Object.keys(w).every((k) => ['preset', 'weekday', 'relative', 'daypart', 'now'].includes(k))
      && (w.now === undefined || (w.now === true && w.preset === 'today'))
      && (w.preset === undefined || t.datePresets.includes(w.preset))
      && (w.weekday === undefined || DISCOVERY_WEEKDAYS.includes(w.weekday))
      && (w.relative === undefined || w.relative === 'tomorrow')
      && (w.daypart === undefined || DISCOVERY_DAYPARTS.includes(w.daypart))
      && (w.preset !== undefined || w.weekday !== undefined || w.relative !== undefined);
    if (ok) out.when = { ...w }; else rejected.push({ field: 'when', value: w, reason: 'invalid' });
  }
  // Step 1 (2026-09-29): a month/season needs its own words in the text; day
  // themes and lake time come only from the deterministic reading.
  if (candidate.month != null) {
    const m = candidate.month;
    if (Number.isInteger(m) && MONTH_ALIASES[m] && MONTH_ALIASES[m].some(hasPhrase)) out.month = m;
    else rejected.push({ field: 'month', value: m, reason: 'not_in_text' });
  }
  if (candidate.season != null) {
    const s = candidate.season;
    if (typeof s === 'string' && SEASON_ALIASES[s] && SEASON_ALIASES[s].some(hasPhrase)) out.season = s;
    else if (out.month && s === MONTH_SEASON[out.month]) out.season = s;
    else rejected.push({ field: 'season', value: s, reason: 'not_in_text' });
  }
  if (out.month && !out.season) out.season = MONTH_SEASON[out.month];
  if (Array.isArray(candidate.dayThemes) && candidate.dayThemes.length) rejected.push({ field: 'dayThemes', reason: 'deterministic_only' });
  // Stage 3.1: exclusions come only from the deterministic reading.
  if (candidate.excluded && typeof candidate.excluded === 'object'
    && Object.values(candidate.excluded).some((v) => (Array.isArray(v) ? v.length : v != null))) rejected.push({ field: 'excluded', reason: 'deterministic_only' });
  if (candidate.lake === true) rejected.push({ field: 'lake', reason: 'deterministic_only' });
  if (Array.isArray(candidate.corrections) && candidate.corrections.length) rejected.push({ field: 'corrections', reason: 'deterministic_only' });
  if (candidate.party && typeof candidate.party === 'object') {
    out.party.kids = candidate.party.kids === true && out.features.includes('kid_friendly');
    out.party.dog = candidate.party.dog === true && out.features.includes('dog_friendly');
  }
  out.superlative = candidate.superlative === true;
  if (Array.isArray(candidate.structure)) {
    const steps = [];
    for (const step of candidate.structure) {
      const types = step && Array.isArray(step.types) ? step.types.filter((x) => out.types.includes(x)) : [];
      if (types.length && DISCOVERY_DAYPARTS.includes(step.daypart)) steps.push({ types, daypart: step.daypart }); else rejected.push({ field: 'structure', value: step, reason: 'invalid' });
    }
    out.structure = steps.length ? steps : null;
  }
  if (candidate.exactVenue != null) rejected.push({ field: 'exactVenue', value: candidate.exactVenue, reason: 'only_deterministic_name_match' });
  for (const u of list(candidate.unsupported)) {
    const n = typeof u === 'string' ? normalizeDiscoveryText(u) : '';
    if (n && n.split(' ').every((w) => tokens.has(w))) { if (out.unsupported.length < 10 && !out.unsupported.includes(n)) out.unsupported.push(n); } else rejected.push({ field: 'unsupported', value: u, reason: 'not_in_text' });
  }
  if (out.mode === 'events') {
    for (const key of ['types', 'features', 'collections', 'activities', 'cuisines']) if (out[key].length) rejected.push({ field: key, value: out[key], reason: 'events_never_select_venues' });
    clearVenueFields(out);
  } else out.eventCategories = [];
  if (out.occasion && DISCOVERY_OCCASION_NOTES[out.occasion]) out.heuristics.push({ field: 'occasion', value: out.occasion, note: DISCOVERY_OCCASION_NOTES[out.occasion] });
  if (out.budget) out.heuristics.push({ field: 'budget', value: out.budget, note: 'Budget ranks venues with a known price; venues without price data are never excluded and their price is never inferred.' });
  // Display food words only from validated, visitor-supported values.
  out.foodTerms = [...out.cuisines.map((c) => ({ term: c, cuisine: c })), ...out.textTerms.map((w) => ({ term: w, cuisine: null }))];
  if (candidate.foodTerms !== undefined && !Array.isArray(candidate.foodTerms)) rejected.push({ field: 'foodTerms', reason: 'invalid' });
  return { intent: finalizeIntent(out, t), rejected };
}

// ---------- Build My Trip: multi-part requests (2026-09-26) ----------
//
// interpretTripComponents(text, taxonomy, baseIntent) splits a request into
// itinerary COMPONENTS for the trip planner only -- interpretDiscoveryQuery()
// and everything /api/discover returns are unchanged. "cafes and beaches" is a
// cafe part and a beach part; "dinner and a hockey game" is a dinner part and
// an event part. No part is ever required to satisfy another part.
//
// Constraint scoping, deterministic:
//   - party words ("with my dog", "with the kids", "family") apply to every
//     venue part (events are never checked for dogs or kids);
//   - an adjective before a list ("dog friendly cafes and beaches") applies to
//     each bare noun joined by and/or, and stops at a determiner ("dog
//     friendly cafes and a winery" -> the cafes only);
//   - an adjective after a list ("cafes and beaches that are dog friendly")
//     applies to the venue parts of that list.
// Routes: "from X to Y", "between X and Y", "on the way to Y". Places that are
// not Whistler Roam regions are reported as unknown, never guessed.
//
// Returns { multi, components, route, regions, party, when, unknownPlaces }.
// multi is true only for a find/events request with two or more parts, or a
// route with at least one part; everything else keeps today's planner path.
const TRIP_EVENT_KINDS = [
  { kind: 'hockey', phrases: ['ice hockey game', 'ice hockey games', 'ice hockey match', 'ice hockey', 'hockey game', 'hockey games', 'hockey match', 'hockey night', 'junior hockey', 'hockey'], category: 'sports-recreation', terms: ['hockey'], noun: 'hockey game' },
  { kind: 'concert', phrases: ['concert', 'concerts', 'gig', 'gigs', 'live show', 'live shows'], category: 'live-music', terms: [], noun: 'concert' },
  { kind: 'live-music', phrases: ['live music', 'live band', 'live bands'], category: 'live-music', terms: [], noun: 'live music', venueFeature: 'live_music' },
  { kind: 'festival', phrases: ['festival', 'festivals'], category: 'events-festivals', terms: [], noun: 'festival' },
  { kind: 'market', phrases: ['farmers market', 'farmers markets', 'market', 'markets'], category: 'markets-fairs', terms: [], noun: 'market' },
  { kind: 'show', phrases: ['theatre', 'theater', 'theatre show', 'play'], category: 'arts-culture', terms: [], noun: 'show' },
  // 2026-10-19: "a comedy show" is an event that says comedy; "dinner and a show" is any listed performance.
  { kind: 'comedy', phrases: ['comedy show', 'comedy shows', 'comedy night', 'comedy', 'stand up comedy', 'standup comedy', 'improv', 'comedian', 'comedians'], category: null, terms: ['comedy'], noun: 'comedy show' },
  { kind: 'performance', phrases: ['a show', 'the show', 'shows', 'magic show', 'drag show'], category: null, terms: [], noun: 'show' },
  { kind: 'event', phrases: ['event', 'events', 'whats on', 'something happening', 'something on'], category: null, terms: [], noun: 'event' },
];
const TRIP_MEALS = {
  breakfast: { types: ['cafe', 'restaurant'], daypart: 'morning' },
  brunch: { types: ['cafe', 'restaurant'], daypart: 'morning' },
  lunch: { types: ['restaurant'], daypart: 'midday' },
  dinner: { types: ['restaurant'], daypart: 'evening' },
  supper: { types: ['restaurant'], daypart: 'evening' },
};
const TRIP_DAYPARTS = {
  morning: ['in the morning', 'this morning', 'morning'],
  afternoon: ['during the day', 'in the day', 'daytime', 'in the daytime', 'by day', 'in the afternoon', 'this afternoon', 'afternoon'],
  evening: ['at night', 'in the evening', 'this evening', 'evening', 'night', 'tonight'],
};
const TRIP_DOG_PARTY = ['dog', 'dogs', 'my dog', 'with my dog', 'with the dog', 'pup', 'puppy', 'pets'];
// Tour test 8 (Whistler, 2026-11-17): a dog word inside a listing's own name ("Callaghan Sled Dogs on February 3") is the
// name, not a dog in the party: it planned dog-friendly spots and left the named place out. The token positions of the
// dog words of every listing name (at least two words, up to its last dog word) found in the request.
const NAME_DOG_WORDS = new Set(['dog', 'dogs', 'doggy', 'doggie', 'pup', 'pups', 'puppy', 'puppies']);
const DOG_NAMES_CACHE = new WeakMap();
function dogNamePrefixes(t) {
  const venues = Array.isArray(t.venues) ? t.venues : [];
  if (DOG_NAMES_CACHE.has(venues)) return DOG_NAMES_CACHE.get(venues);
  const out = [];
  for (const v of venues) {
    if (!v || typeof v.name !== 'string') continue;
    const words = normalizeDiscoveryText(v.name).split(' ').filter(Boolean);
    let last = -1;
    words.forEach((w, k) => { if (NAME_DOG_WORDS.has(w)) last = k; });
    if (last >= 1) out.push(words.slice(0, last + 1));
  }
  DOG_NAMES_CACHE.set(venues, out);
  return out;
}
function dogWordsInNames(tokens, t) {
  const out = new Set();
  for (const name of dogNamePrefixes(t)) {
    for (let i = 0; i + name.length <= tokens.length; i++) {
      if (name.every((w, k) => tokens[i + k] === w)) name.forEach((w, k) => { if (NAME_DOG_WORDS.has(w)) out.add(i + k); });
    }
  }
  return out;
}
// A dog-friendly hit that lies wholly on a name's dog words is dropped (the words stay claimed).
function withoutNameDogHits(accepted, tokens, t) {
  const inName = dogWordsInNames(tokens, t);
  if (!inName.size) return accepted;
  return accepted.filter((hit) => {
    if (!hit.assign.some((a) => a.field === 'feature' && a.value === 'dog_friendly')) return true;
    for (let k = hit.start; k < hit.end; k++) if (!inName.has(k)) return true;
    return false;
  });
}
const TRIP_KID_PARTY = ['kids', 'kid', 'with kids', 'with my kids', 'with the kids', 'children', 'child', 'toddler', 'toddlers', 'young kids', 'young children', 'little kids', 'little ones', 'small kids', 'baby', 'babies', 'infant', 'with a baby', 'grandkids'];
const TRIP_LIST_JOINERS = new Set(['and', 'or']);
const TRIP_DETERMINERS = new Set(['a', 'an', 'the', 'some', 'one']);
const TRIP_CLAUSE_BREAKS = new Set(['then', 'after', 'afterwards', 'before', 'later', 'also', 'plus', 'followed']);
const TRIP_ROUTE_FILLER = new Set(['driving', 'drive', 'heading', 'head', 'going', 'travelling', 'traveling', 'down', 'up', 'south', 'north', 'and', 'then', 'all', 'the', 'way', 'road', 'trip', 'on', 'over']);
// The generic "activities" part: family-oriented places for a family request.
const TRIP_ACTIVITY_TYPES = { family: ['beach', 'outdoor'], any: ['outdoor', 'beach'] };

function tripPhraseTable(taxonomy) {
  const t = normalizeTaxonomy(taxonomy);
  const byPhrase = new Map(buildPhraseTable(taxonomy).map((e) => [e.phrase, { phrase: e.phrase, words: e.words, assign: e.assign.slice() }]));
  const add = (phrase, field, value) => {
    const p = normalizeDiscoveryText(phrase);
    if (!p) return;
    if (!byPhrase.has(p)) byPhrase.set(p, { phrase: p, words: p.split(' '), assign: [] });
    const e = byPhrase.get(p);
    if (!e.assign.some((a) => a.field === field && a.value === value)) e.assign.push({ field, value });
  };
  for (const k of TRIP_EVENT_KINDS) for (const p of k.phrases) add(p, 'tripEvent', k.kind);
  for (const meal of Object.keys(TRIP_MEALS)) if (TRIP_MEALS[meal].types.every((ty) => t.types.includes(ty))) {
    add(meal, 'tripMeal', meal);
    // Stage 3.1: "nice dinners", "two lunches" are the same meal parts.
    add(pluralOf(meal), 'tripMeal', meal);
  }
  // 2026-11-05: "a birthday dinner, then drinks" -- the birthday dinner is a dinner, so what follows it comes after it.
  if (byPhrase.has('birthday dinner') && TRIP_MEALS.dinner && TRIP_MEALS.dinner.types.every((ty) => t.types.includes(ty))) add('birthday dinner', 'tripMeal', 'dinner');
  for (const [part, phrases] of Object.entries(TRIP_DAYPARTS)) for (const p of phrases) add(p, 'tripDaypart', part);
  return Array.from(byPhrase.values());
}

// Sea to Sky (2026-10-25): visitors drive up from Vancouver. A start south of the corridor ("from Vancouver to
// Whistler", "Vancouver to Squamish") is the corridor's south end, so the route takes in the Highway 99 stops.
const SOUTH_OF_CORRIDOR = new Set(SITE.southGateway ? SITE.southGateway.outsidePlaces : []);
const CORRIDOR_SOUTH_END = SITE.southGateway ? SITE.southGateway.southEnd : null;
function findTripRoute(tokens, regionPhrase) {
  const place = (words) => {
    for (let n = Math.min(3, words.length); n >= 1; n--) {
      const p = words.slice(0, n).join(' ');
      if (regionPhrase.has(p)) return { slug: regionPhrase.get(p), used: n };
      if (SOUTH_OF_CORRIDOR.has(p)) return { slug: CORRIDOR_SOUTH_END, used: n, outside: true };
    }
    return null;
  };
  const unknownWord = (words) => {
    const w = words.filter((x) => !STOPWORDS.has(x) && !TRIP_ROUTE_FILLER.has(x));
    return w.length ? w.slice(0, 2).join(' ') : null;
  };
  const toTarget = (at) => {
    const hit = place(tokens.slice(at, at + 3));
    if (hit) return { slug: hit.slug, end: at + hit.used, unknown: null };
    const u = unknownWord(tokens.slice(at, at + 2));
    return { slug: null, end: at + (u ? u.split(' ').length : 0), unknown: u };
  };
  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i];
    if (w === 'from' || w === 'between') {
      const joiner = w === 'from' ? 'to' : 'and';
      const origin = place(tokens.slice(i + 1, i + 4));
      let j = -1;
      const scanFrom = i + 1 + (origin ? origin.used : 1);
      for (let k = scanFrom; k < Math.min(tokens.length, scanFrom + 4); k++) {
        if (tokens[k] === joiner) { j = k; break; }
        if (!TRIP_ROUTE_FILLER.has(tokens[k])) break;
      }
      if (j === -1) continue;
      const originUnknown = origin ? null : unknownWord(tokens.slice(i + 1, j));
      const target = toTarget(j + 1);
      if (!origin && !target.slug) continue; // e.g. "between meals and ..." -- not a route
      return { from: origin ? origin.slug : null, to: target.slug, unknown: [originUnknown, target.unknown].filter(Boolean), start: i, end: Math.max(target.end, j + 1), via: w === 'from' ? 'from_to' : 'between' };
    }
    // "Vancouver to Whistler" with no "from".
    if (i === 0 || !['from', 'between', 'to'].includes(tokens[i - 1])) {
      const origin = place(tokens.slice(i, i + 3));
      if (origin && origin.outside && tokens[i + origin.used] === 'to') {
        const target = toTarget(i + origin.used + 1);
        if (target.slug && target.slug !== origin.slug) return { from: origin.slug, to: target.slug, unknown: [], start: i, end: target.end, via: 'from_to' };
      }
    }
    if (w === 'way' && tokens[i + 1] === 'to' && ['the', 'our', 'my', 'your'].includes(tokens[i - 1]) && ['on', 'along'].includes(tokens[i - 2])) {
      const target = toTarget(i + 2);
      return { from: null, to: target.slug, unknown: target.unknown ? [target.unknown] : [], start: i - 2, end: Math.max(target.end, i + 2), via: 'way_to' };
    }
  }
  return null;
}

function interpretTripComponents(text, taxonomy, baseIntent) {
  const t = normalizeTaxonomy(taxonomy);
  const base = baseIntent || interpretDiscoveryQuery(text, taxonomy);
  const out = { multi: false, components: [], route: null, regions: [], party: { dog: false, kids: false }, when: base.when || null, unknownPlaces: [] };
  // Step 1 (2026-09-29): a comma or semicolon separates parts like "and"
  // does ("coffee, a beach afternoon, a winery and dinner"). Normalization
  // drops punctuation, so the separator is made a word first.
  const normalized = stripTravelNoise(normalizeDiscoveryText(typeof text === 'string' ? text.replace(/\s*[,;]\s*/g, ' and ') : text));
  // A planning verb does not turn dinner plus an event into a full-day trip.
  // Explicit day counts continue through the day planner.
  const shortEventOuting = base.mode === 'plan' && !base.days
    && /\b(?:dinner|supper|lunch|brunch|breakfast)\b/.test(normalized)
    && /\b(?:hockey|concerts?|live music|festivals?|events?|markets?)\b/.test(normalized);
  if (!normalized || base.exactVenue || (!['find', 'events'].includes(base.mode) && !shortEventOuting)) return out;
  // Stage 3.2: the same corrections as the base request, word for word.
  const tokens = correctDiscoveryTokens(normalized.split(' '), discoveryIndex(taxonomy, t)).tokens;
  const table = tripPhraseTable(taxonomy);
  const regionPhrase = new Map();
  for (const e of table) for (const a of e.assign) if (a.field === 'region' && !regionPhrase.has(e.phrase)) regionPhrase.set(e.phrase, a.value);

  const route = findTripRoute(tokens, regionPhrase);
  if (route) out.unknownPlaces = route.unknown.slice();
  const masked = tokens.map((tok, i) => (route && i >= route.start && i < route.end ? '\u0000' : tok));
  const tripMatched = matchPhrases(masked, table);
  const tripClaimed = tripMatched.claimed;
  const allAccepted = withoutNameDogHits(tripMatched.accepted, masked, t);
  // Stage 3.1: a negated part ("a winery, no breweries, and dinner") is never
  // a trip component; the base intent already reports its clause.
  const negT = findNegations(masked, allAccepted, tripClaimed);
  const accepted = allAccepted.filter((hit) => !negT.negatedHits.has(hit));
  // Step 1 (2026-09-29): the visitor's own words no part could use ("a lake
  // walk"), so the planner can name them instead of dropping them silently.
  out.leftoverTerms = uniq(tokens.filter((w, i) => masked[i] !== '\u0000' && !tripClaimed[i] && !negT.triggerTokens.has(i) && !negT.negatedTokens.has(i) && !STOPWORDS.has(w)
    && !TRIP_ROUTE_FILLER.has(w) && !TRIP_LIST_JOINERS.has(w) && !/^\d+(?:st|nd|rd|th)?$/.test(w) && w.length >= 2));
  const eventKinds = Object.fromEntries(TRIP_EVENT_KINDS.map((k) => [k.kind, k]));
  const fieldsOf = (hit, f) => hit.assign.filter((a) => a.field === f).map((a) => a.value);
  const createsComponent = (hit) => ['type', 'activity', 'tripEvent', 'tripMeal', 'cuisine'].some((f) => fieldsOf(hit, f).length)
    || fieldsOf(hit, 'scope').includes('anything');
  const between = (a, b) => tokens.slice(a, b).filter((x) => x !== '\u0000');

  const comps = [];
  let pending = [];          // pre-modifiers waiting for the next part
  let distribute = null;     // pre-modifiers that continue across a bare and/or list
  let listStart = 0;         // first part of the current coordinated list
  let lastEnd = -1;
  let pendingDaypart = null;
  let pendingCuisines = null; // Stage 3.5 D4: "italian" waiting for its "dinner"
  const applyMod = (c, m) => {
    if (c.kind !== 'venue') return;
    if (m.field === 'dog') c.dog = true;
    else if (m.field === 'feature' && !c.features.includes(m.value)) c.features.push(m.value);
    else if (m.field === 'collection' && !c.collections.includes(m.value)) c.collections.push(m.value);
  };
  const newComp = (hit, spec) => {
    const gap = lastEnd < 0 ? [] : between(lastEnd, hit.start);
    // A new part needs an and/or/then between it and the previous one;
    // "rotary beach park" or "creek park waterfall trail" is ONE place.
    const prev = comps[comps.length - 1];
    if (prev && prev.kind === 'venue' && (spec.kind || 'venue') === 'venue' && !prev.meal && !spec.meal && !prev.generic && !spec.generic
      && !gap.some((x) => TRIP_LIST_JOINERS.has(x) || TRIP_CLAUSE_BREAKS.has(x))) {
      for (const ty of spec.types || []) if (!prev.types.includes(ty)) prev.types.push(ty);
      for (const a of spec.activities || []) if (!prev.activities.includes(a)) prev.activities.push(a);
      for (const q of spec.cuisines || []) if (!prev.cuisines.includes(q)) prev.cuisines.push(q);
      lastEnd = hit.end;
      return prev;
    }
    const c = { kind: 'venue', types: [], activities: [], features: [], collections: [], cuisines: [], dog: false, kids: false, meal: null, daypart: null, event: null, generic: false, phrase: hit.phrase, ...spec };
    if (gap.some((x) => TRIP_CLAUSE_BREAKS.has(x)) || gap.some((x) => !TRIP_LIST_JOINERS.has(x) && !TRIP_DETERMINERS.has(x) && !STOPWORDS.has(x))) listStart = comps.length;
    if (pending.length) { for (const m of pending) applyMod(c, m); distribute = pending; pending = []; }
    else if (distribute && gap.length && gap.every((x) => TRIP_LIST_JOINERS.has(x))) { for (const m of distribute) applyMod(c, m); }
    else distribute = null;
    if (pendingDaypart && !c.daypart) { c.daypart = pendingDaypart; pendingDaypart = null; }
    comps.push(c);
    lastEnd = hit.end;
    return c;
  };
  const modifier = (hitIndex, m) => {
    const hit = accepted[hitIndex];
    const next = accepted.slice(hitIndex + 1).find(createsComponent);
    if (next && between(hit.end, next.start).every((x) => !TRIP_LIST_JOINERS.has(x) && !TRIP_CLAUSE_BREAKS.has(x) && !['that', 'which', 'are', 'is'].includes(x))) { pending.push(m); return; }
    // "a winery with live music": a with/has phrase belongs to the nearest
    // part; "cafes and beaches that are dog friendly" to the whole list.
    const venueList = comps.slice(listStart).filter((c) => c.kind === 'venue');
    const list = ['with', 'has', 'have', 'featuring', 'offering'].includes(tokens[hit.start - 1]) ? venueList.slice(-1) : venueList;
    if (list.length) for (const c of list) applyMod(c, m);
    else pending.push(m);
  };

  for (let h = 0; h < accepted.length; h++) {
    const hit = accepted[h];
    const tripEvent = fieldsOf(hit, 'tripEvent')[0];
    const meal = fieldsOf(hit, 'tripMeal')[0] || (TRIP_MEALS[hit.phrase] ? hit.phrase : null);
    const types = fieldsOf(hit, 'type');
    const features = fieldsOf(hit, 'feature');
    const regions = fieldsOf(hit, 'region');
    if (regions.length) { out.regions.push(...regions); continue; }
    if (fieldsOf(hit, 'occasion').includes('family')) out.party.kids = true;
    if (tripEvent) {
      const k = eventKinds[tripEvent];
      const prevWord = tokens[hit.start - 1];
      const nextHit = accepted[h + 1];
      const beforeVenue = nextHit && nextHit.start === hit.end && fieldsOf(nextHit, 'type').length; // "live music bars"
      if (k.venueFeature && (beforeVenue || (['with', 'has', 'have', 'featuring'].includes(prevWord) && comps.some((c) => c.kind === 'venue')))) {
        modifier(h, { field: 'feature', value: k.venueFeature });
        continue;
      }
      // Unclaimed words immediately before the event kind name the requested artist.
      // Stop at understood components so dinner/location words cannot become names.
      const nameTerms = [];
      for (let n = hit.start - 1; n >= 0; n--) {
        if (out.leftoverTerms.includes(tokens[n])) nameTerms.unshift(tokens[n]);
        else if (tokens[n] === 'and' && nameTerms.length && out.leftoverTerms.includes(tokens[n - 1])) continue;
        else break;
      }
      if (['by', 'with', 'featuring'].includes(tokens[hit.end])) {
        for (let n = hit.end + 1; n < tokens.length; n++) {
          if (out.leftoverTerms.includes(tokens[n])) nameTerms.push(tokens[n]);
          else if (tokens[n] === 'and' && nameTerms.length && out.leftoverTerms.includes(tokens[n + 1])) continue;
          else break;
        }
      }
      newComp(hit, { kind: 'event', event: { kind: k.kind, category: k.category && t.eventCategories.includes(k.category) ? k.category : null, terms: uniq([...k.terms, ...nameTerms]), ...(nameTerms.length ? {nameTerms} : {}), noun: k.noun, venueFeature: k.venueFeature || null } });
      out.leftoverTerms = out.leftoverTerms.filter(w => !nameTerms.includes(w));
      continue;
    }
    // 2026-10-25: "cheap eats and a hike" -- "cheap eats" is a budget word AND a place to eat; it was read only as
    // the budget, so the food part was dropped and the plan became a list of trails.
    if (!meal && !types.length && fieldsOf(hit, 'budget').length && /\beats?\b/.test(hit.phrase)) {
      // A bite in the day ("cheap eats and a hike"), unless the request is for the evening (an untimed restaurant
      // part is planned as dinner, and many cheap spots close mid-afternoon).
      const evening = tokens.some((w) => ['tonight', 'evening', 'night', 'dinner', 'supper', 'late'].includes(w));
      newComp(hit, { types: ['restaurant', 'cafe'].filter((ty) => t.types.includes(ty)), ...(evening ? {} : { daypart: 'midday' }) });
      continue;
    }
    if (meal) {
      const c = newComp(hit, { types: TRIP_MEALS[meal].types.filter((ty) => t.types.includes(ty)), meal, daypart: TRIP_MEALS[meal].daypart });
      if (pendingCuisines) { for (const q of pendingCuisines) if (!c.cuisines.includes(q)) c.cuisines.push(q); pendingCuisines = null; }
      continue;
    }
    if (types.length) {
      const c = newComp(hit, { types: uniq(types) });
      if (features.includes('dog_friendly')) c.dog = true; // "dog beach"
      continue;
    }
    const activities = fieldsOf(hit, 'activity');
    // Water, adventure and wildlife parts (2026-10-25: "kayak and SUP in Squamish") include the lakes listed as beaches and
    // the outfitters listed as tours.
    if (activities.length) { const acts = uniq(activities); newComp(hit, { types: acts.includes('water') ? ['outdoor', 'beach', 'tour'] : acts.some((a) => a === 'adventure' || a === 'nature') ? ['outdoor', 'tour'] : ['outdoor'], activities: acts }); continue; }
    const cuisines = fieldsOf(hit, 'cuisine');
    if (cuisines.length) {
      // Stage 3.5 D4 (2026-09-30): a cuisine right before a restaurant meal
      // ("italian dinner", "mexican lunch") is that one meal, not a second
      // restaurant part. Only lunch and dinner, and only when the two words
      // are adjacent; breakfast, brunch and supper (which a one-part request
      // would search for as a word) and forms like "sushi for dinner" are
      // unchanged.
      const next = accepted[h + 1];
      const nextMeal = next && next.start === hit.end ? (fieldsOf(next, 'tripMeal')[0] || (TRIP_MEALS[next.phrase] ? next.phrase : null)) : null;
      if (nextMeal === 'lunch' || nextMeal === 'dinner') { pendingCuisines = uniq(cuisines); continue; }
      const prev = comps[comps.length - 1];
      if (prev && prev.kind === 'venue' && prev.types.includes('restaurant') && between(lastEnd, hit.start).length <= 1) { prev.cuisines.push(...cuisines); continue; }
      // Ice cream and dessert are usually a cafe or shop stop, not only a restaurant (2026-10-14).
      newComp(hit, { types: cuisines.every((q) => ['dessert', 'bakery', 'bubble tea', 'ice cream', 'gelato', 'desserts'].includes(q)) ? ['cafe', 'restaurant'] : ['restaurant'], cuisines: uniq(cuisines) });
      continue;
    }
    if (fieldsOf(hit, 'scope').includes('anything')) { newComp(hit, { types: [], generic: true }); continue; }
    const daypart = fieldsOf(hit, 'tripDaypart')[0] || fieldsOf(hit, 'daypart')[0];
    if (daypart && !fieldsOf(hit, 'when').length) {
      const prev = comps[comps.length - 1];
      if (prev && !prev.daypartFromText) { prev.daypart = daypart; prev.daypartFromText = true; } else pendingDaypart = daypart;
      continue;
    }
    if (features.length) {
      for (const f of features) {
        if (f === 'dog_friendly') { if (TRIP_DOG_PARTY.includes(hit.phrase)) out.party.dog = true; else modifier(h, { field: 'dog' }); }
        else if (f === 'kid_friendly') { if (TRIP_KID_PARTY.includes(hit.phrase)) out.party.kids = true; else modifier(h, { field: 'feature', value: 'kid_friendly' }); }
        else modifier(h, { field: 'feature', value: f });
      }
      continue;
    }
    for (const c of fieldsOf(hit, 'collection')) modifier(h, { field: 'collection', value: c });
  }

  // "things to do" alone is not a part; with another part it is the
  // (family-oriented, when a family was mentioned) activities part.
  let parts = comps.filter((c) => !c.generic || comps.some((o) => !o.generic));
  for (const c of parts) if (c.generic) c.types = out.party.kids ? TRIP_ACTIVITY_TYPES.family.filter((ty) => t.types.includes(ty)) : TRIP_ACTIVITY_TYPES.any.filter((ty) => t.types.includes(ty));
  // One part per venue type group: "coffee and a cafe" is one cafe part.
  const seen = new Map();
  parts = parts.filter((c) => {
    if (c.kind !== 'venue' || c.generic || c.meal || c.activities.length || c.cuisines.length) return true;
    const key = c.types.slice().sort().join(',');
    if (!seen.has(key)) { seen.set(key, c); return true; }
    const keep = seen.get(key);
    keep.dog = keep.dog || c.dog;
    for (const f of c.features) if (!keep.features.includes(f)) keep.features.push(f);
    for (const k of c.collections) if (!keep.collections.includes(k)) keep.collections.push(k);
    return false;
  });
  // Restaurant test 3 (Whistler, 2026-11-15): "Family dinner … at 5:30pm, somewhere kids eat free" planned dinner and then a
  // second "restaurants" stop ("eat" was a part of its own). A plain eating word ("eat", "food", "a restaurant") next to the
  // one meal asked for is that meal, not another stop; the trip stays a plan of that meal.
  {
    const meals = parts.filter((c) => c.kind === 'venue' && c.meal);
    if (meals.length === 1) {
      const meal = meals[0];
      const before = parts.length;
      parts = parts.filter((c) => {
        if (c === meal || c.kind !== 'venue' || c.meal || c.generic || c.activities.length || c.cuisines.length) return true;
        if (!/^(?:eat|eats|eating|food|restaurants?|a restaurant|somewhere to eat|place to eat|a place to eat)$/.test(String(c.phrase || ''))) return true;
        if (!c.types.length || !c.types.every((ty) => meal.types.includes(ty))) return true;
        if (c.daypart && meal.daypart && c.daypart !== meal.daypart) return true;
        meal.dog = meal.dog || c.dog;
        for (const f of c.features) if (!meal.features.includes(f)) meal.features.push(f);
        for (const k of c.collections) if (!meal.collections.includes(k)) meal.collections.push(k);
        return false;
      });
      if (parts.length < before && parts.length === 1) out.foldedMeal = true;
    }
  }
  for (const c of parts) {
    if (c.kind !== 'venue') continue;
    if (out.party.dog) c.dog = true;
    if (out.party.kids) c.kids = true;
  }
  for (const c of parts) delete c.daypartFromText;
  if (shortEventOuting && (!parts.some(c => c.kind === 'event') || !parts.some(c => c.kind === 'venue' && c.meal))) return { multi:false, components:[], route:null, regions:[], party:{dog:false,kids:false}, when:base.when || null, unknownPlaces:[] };
  if (shortEventOuting && parts.some(c=>['dinner','supper'].includes(c.meal)) && ['date_night','romantic'].includes(base.occasion)) out.outingOccasion = base.occasion;
  // 2026-10-14: "a walk by the lake", "a lake walk": the lake describes the walk, it is not a word left over.
  const lakeWords = ['lake', 'lakeside', 'lakefront', 'lakeshore', 'waterfront'];
  const walkPart = parts.find((c) => c.kind === 'venue' && ((c.activities || []).includes('hiking') || c.types.includes('outdoor')));
  if (walkPart && (out.leftoverTerms || []).some((w) => lakeWords.includes(w))) {
    walkPart.lake = true;
    out.leftoverTerms = out.leftoverTerms.filter((w) => !lakeWords.includes(w));
  }
  // Build My Trip fixes (2026-11-18): on a site whose places list "Lake" as their kind (Whistler: "Lake", "Lake trail"), the
  // lake in "a lake walk" was read as a kind of food, so the walk was planned as "Lake restaurants" (Cheakamus Lake under
  // a restaurant label). A walk part whose only food word is a lake word is that walk by the lake.
  else if (walkPart && !walkPart.meal && (walkPart.cuisines || []).length && walkPart.cuisines.every((q) => lakeWords.includes(String(q).toLowerCase()))) {
    walkPart.lake = true;
    walkPart.cuisines = [];
    if (walkPart.types.includes('outdoor') || (walkPart.activities || []).includes('hiking')) walkPart.types = walkPart.types.filter((t) => t !== 'restaurant');
    if (!walkPart.types.length) walkPart.types = ['outdoor'];
  }
  // 2026-10-14: a "brewery crawl", "pub crawl" or "wine hop" is three stops of that kind in a row, not a list.
  // Round 14 (2026-10-20): "cafe hopping" too (a dated "cafe hopping in Whistler" gave an Ideas list, not a plan).
  const CRAWL_TYPES = ['brewery', 'pub', 'winery', 'cocktail', 'distillery', 'cafe'];
  // Round 15b (2026-10-20): "beer tasting in Squamish on Sunday" (or "wine tastings") is a tasting day too, not an Ideas list.
  const TASTING_TYPES = ['winery', 'brewery', 'distillery'];
  if (parts.length === 1 && parts[0].kind === 'venue' && !parts[0].meal && parts[0].types.length && parts[0].types.every((ty) => CRAWL_TYPES.includes(ty))
    && (/\b(?:crawl|crawls|hop|hopping)\b/.test(normalized)
      || (parts[0].types.every((ty) => TASTING_TYPES.includes(ty)) && /\b(?:tasting|tastings)\b/.test(normalized)))) {
    parts = [parts[0], JSON.parse(JSON.stringify(parts[0])), JSON.parse(JSON.stringify(parts[0]))];
    out.crawl = true;
  }
  // Planner (2026-10-27): "wine and dinner in West Kelowna on Saturday" had one winery before dinner. Wine asked for in
  // general ("wine", "wineries", "wine tastings") with a meal is two tastings; "a winery", "one tasting" or "a glass of
  // wine" stays one. The second is marked extraTasting: it is left out quietly when it cannot be timed.
  if (!out.crawl && parts.length === 2) {
    const wi = parts.findIndex((c) => c.kind === 'venue' && !c.meal && c.types.length === 1 && c.types[0] === 'winery' && !(c.activities || []).length);
    const meal = parts.find((c) => c.kind === 'venue' && ['dinner', 'supper', 'lunch'].includes(c.meal));
    if (wi >= 0 && meal && /\b(?:wine|wines|wineries|vineyards|wine tastings?|tastings|winery hopping)\b/.test(normalized)
      && !/\b(?:a|an|one|1|single)\s+(?:winery|vineyard|wine tasting|tasting|tasting room|glass of wine|glass|bottle of wine|bottle)\b|\bglass of wine\b|\bwine (?:bar|list|pairing)\b/.test(normalized)) {
      const extra = { ...JSON.parse(JSON.stringify(parts[wi])), extraTasting: true };
      parts = parts.slice(0, wi + 1).concat(extra, parts.slice(wi + 1));
    }
  }
  // "lunch then a walk", "a winery then lunch": the visitor gave an order, so the planner keeps it (not the usual
  // walk-in-the-morning, tasting-in-the-afternoon order).
  if (parts.length >= 2 && /\b(?:and then|then|afterwards|after that|followed by|before heading to)\b/.test(normalized)) parts = parts.map((c, i) => {
      if (c.kind !== 'venue') return c;
      const prev = parts[i - 1], next = parts[i + 1];
      let daypart = c.daypart;
      // Around a meal the neighbours fall on the right side of it: before lunch is the morning, after it the afternoon.
      if (!daypart && !c.meal) {
        if (next && next.kind === 'venue' && next.meal === 'lunch') daypart = 'morning';
        else if (prev && prev.kind === 'venue' && prev.meal === 'lunch') daypart = 'afternoon';
        else if (next && next.kind === 'venue' && ['dinner', 'supper'].includes(next.meal)) daypart = 'afternoon';
      }
      return { ...c, sequenced: true, ...(daypart ? { daypart } : {}) };
    });
  out.components = parts;
  out.regions = uniq(out.regions);
  if (route && (route.from || route.to)) out.route = { from: route.from, to: route.to, via: route.via };
  const venueParts = parts.filter((c) => c.kind === 'venue').length;
  if (base.mode === 'events' && venueParts === 0) return { ...out, multi: false };
  out.multi = out.route || out.foldedMeal ? parts.length >= 1 : parts.length >= 2;
  return out;
}

module.exports = {
  plainRelativeDates,
  fixedHolidayDates,
  plainClockTimes,
  mergeSegmentStays,
  holidayWeekendDates,
  OUTSIDE_PLACE_NAMES: Object.values(OUTSIDE_PLACES),
  DISCOVERY_INTENT_VERSION,
  DISCOVERY_NEVER_CORRECT: Object.freeze(Array.from(NEVER_CORRECT)),
  DISCOVERY_MAX_TEXT_LENGTH,
  DISCOVERY_MODES,
  DISCOVERY_OCCASIONS,
  DISCOVERY_OCCASION_NOTES,
  DISCOVERY_COLLECTION_KINDS,
  DISCOVERY_CONCEPT_STRAY_WORDS: CONCEPT_STRAY_WORDS,
  normalizeDiscoveryText,
  buildPhraseTable,
  interpretDiscoveryQuery,
  validateDiscoveryIntent,
  interpretTripComponents,
};
