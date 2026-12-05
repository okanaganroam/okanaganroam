'use strict';
// The Food & Drink venue page (English), generalised from Copper Brewing's approved layout. Copper stays the visual
// reference only: everything below is built from the venue's own record, and a section, tab or button appears only
// when there is something real behind it. Copper's own wording lives in data/copper-layout-profile.json (a "profile"),
// which no other venue receives.

// Google-style price levels, the scale the stored 1-4 comes from.
const PRICE_WORDS = { 1: 'inexpensive', 2: 'moderate', 3: 'expensive', 4: 'very expensive' };
function priceLegend(level) {
  const n = Number(level);
  return PRICE_WORDS[n] ? '$'.repeat(n) + ' (' + PRICE_WORDS[n] + ')' : '';
}

// A short opening for the page, from the venue's own description: whole sentences up to about 240 characters.
// `rest` is true when the page holds more than the opening, so the full text goes in an expandable section.
function introFrom(description) {
  const text = String(description || '').replace(/\s+/g, ' ').trim();
  if (!text) return { intro: '', rest: false };
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/);
  let intro = sentences[0];
  for (let i = 1; i < sentences.length && (intro + ' ' + sentences[i]).length <= 240; i++) intro += ' ' + sentences[i];
  if (intro.length > 300) intro = intro.slice(0, 280).replace(/[\s,;:]+\S*$/, '') + '…';
  return { intro, rest: intro !== text };
}

// Up to three menu examples with a price, spread across the menu's sections first, then in menu order.
function pickMenuExamples(sections, wantedNames) {
  const items = (sections || []).flatMap((s) => s.items || []);
  if (Array.isArray(wantedNames) && wantedNames.length) {
    const chosen = wantedNames.map((n) => items.find((it) => String(it.name).toLowerCase() === String(n).toLowerCase())).filter(Boolean);
    if (chosen.length) return chosen;
  }
  const picks = [];
  for (const s of sections || []) {
    const first = (s.items || []).find((it) => String(it.price || '').trim());
    if (first && picks.length < 3) picks.push(first);
  }
  for (const it of items) if (picks.length < 3 && !picks.includes(it)) picks.push(it);
  return picks;
}

// "Menu examples $12-19" from the examples' plain prices, or '' when they have none.
function menuPriceHint(picks, label) {
  const nums = picks.map((it) => (/^\$?\d+(?:\.\d{1,2})?$/.test(String(it.price)) ? Number(String(it.price).replace('$', '')) : NaN)).filter(Number.isFinite);
  if (!nums.length) return '';
  const lo = Math.min(...nums), hi = Math.max(...nums);
  return 'Menu examples ' + label(String(lo)) + (hi !== lo ? '–' + label(String(hi)).replace('$', '') : '');
}

// Amenity highlights wording: only what is recorded. A dog note is shown as the note says it (a patio-only note
// never becomes "dogs allowed"); a gluten-free flag stays "options".
const HIGHLIGHTS = [
  ['dog', '🐾'], ['kid', '🧸'], ['patio', '🌿'], ['lake', '🌅'], ['gluten', '🌾'],
  ['vegan', '🌱'], ['vegetarian', '🥗'], ['music', '🎶'], ['groups', '👥'], ['tv', '📺'], ['nonalc', '🥤'],
];
function highlightsFor(venue, dogNote, profile = {}) {
  const note = dogNote === undefined || dogNote === null ? null : String(dogNote).trim();
  const dogOn = !!venue.dog_friendly || note !== null;
  const short = note ? note.replace(/[.\s]+$/, '') : '';
  const dogText = !dogOn ? '' : note
    ? (short.length <= 48 ? (/^dogs?\b/i.test(short) ? short : 'Dogs: ' + short) : 'Dog policy: see details')
    : 'Dog-friendly';
  const text = {
    dog: dogText, kid: venue.kid_friendly ? 'Kid-friendly' : '', patio: venue.patio ? 'Patio' : '', lake: venue.lake_view ? 'Lake view' : '',
    gluten: venue.gluten_free ? 'Gluten-free options' : '', vegan: venue.vegan ? 'Vegan-friendly' : '', vegetarian: venue.vegetarian ? 'Vegetarian-friendly' : '',
    music: venue.live_music ? 'Live music' : '', groups: venue.great_groups ? 'Great for groups' : '', tv: venue.sports_tv ? 'Sports TV' : '',
    nonalc: venue.nonalcoholic ? 'Non-alcoholic options' : '',
  };
  const keys = Array.isArray(profile.highlightKeys) ? profile.highlightKeys : HIGHLIGHTS.map(([k]) => k);
  const out = [], got = [];
  // profile.highlightFirst: keys that lead (a heated patio, pub test 3 2026-11-10: in November it's the selling point).
  const first = Array.isArray(profile.highlightFirst) ? profile.highlightFirst : [];
  // In the order given (café test 6, 2026-11-12: a café's vegan, vegetarian and gluten-free options lead, in that order).
  const order = first.map((k) => HIGHLIGHTS.find(([h]) => h === k)).filter((x, i, a) => x && a.indexOf(x) === i).concat(HIGHLIGHTS.filter(([k]) => !first.includes(k)));
  for (const [key, icon] of order) {
    if (!keys.includes(key)) continue;
    let label = text[key];
    if (label && profile.highlightLabels && profile.highlightLabels[key]) label = profile.highlightLabels[key];
    if (label) { out.push([icon, label]); got.push(key); }
  }
  // Café test 5 (2026-11-12): vegan or vegetarian options, when set, always make the row (the limit used to cut them).
  // The first of them takes the last place; the limit is unchanged.
  const max = profile.highlightMax || 4;
  const diet = got.findIndex((k) => k === 'vegan' || k === 'vegetarian');
  // profile.returnKeys (bug-check 2026-11-12): the chosen keys instead, so the French café page picks the same four.
  const pick = (arr) => (diet >= max ? arr.slice(0, max - 1).concat([arr[diet]]) : arr.slice(0, max));
  return profile.returnKeys ? pick(got) : pick(out);
}

// The label of the deals tab and card, from what the venue really has.
function dealsWording(hasDeals, hasNights, nightKinds, type) {
  // Distillery test 1 (2026-11-13): a distillery's are tours and events, not nights; cocktails, not pints.
  if (type === 'distillery') {
    if (hasDeals) return { tab: hasNights ? 'Deals & tours' : 'Deals', heading: hasNights ? 'Deals & good times 🍹' : 'Deals 🍹' };
    return hasNights ? { tab: 'Tours & events', heading: '' } : { tab: '', heading: '' };
  }
  // Cocktail test 1 (2026-11-13): a lounge's are events (DJ, live music), not pub nights or trivia.
  if (type === 'cocktail') {
    if (hasDeals) return { tab: hasNights ? 'Deals & events' : 'Deals', heading: hasNights ? 'Deals & good times 🍸' : 'Deals 🍸' };
    return hasNights ? { tab: 'Events', heading: '' } : { tab: '', heading: '' };
  }
  const trivia = nightKinds.includes('trivia');
  const onlyTrivia = hasNights && nightKinds.length > 0 && nightKinds.every((k) => k === 'trivia');
  // Brewery test 3 (Whistler, 2026-11-16): a brewery's are events (a run club, a tour, a release), the card's own word;
  // pubs keep "nights". Restaurants (2026-11-16) say events too, like their setup and edit page.
  const ev = type === 'brewery' || type === 'restaurant';
  if (hasDeals) return { tab: trivia ? 'Deals & trivia' : hasNights ? (ev ? 'Deals & events' : 'Deals & nights') : 'Deals', heading: hasNights ? 'Deals & good times 🍻' : 'Deals 🍻' };
  if (hasNights) return { tab: onlyTrivia ? 'Trivia' : ev ? 'Weekly events' : 'Weekly nights', heading: '' };
  return { tab: '', heading: '' };
}

function renderFoodDrinkVenueLayout(parts) {
  const esc = parts.escapeHtml;
  // parts.t (2026-11-20): the French page hands in a map of this file's own labels (food-drink-venue-layout-fr.js).
  // T(label, { x: ... }) gives the label in the page's language, with its {x} parts filled in.
  const dict = parts.t || null;
  const T = (label, vars) => { let out = dict && Object.prototype.hasOwnProperty.call(dict, label) ? dict[label] : label; if (vars) for (const k of Object.keys(vars)) out = out.split('{' + k + '}').join(vars[k]); return out; };
  const DIET_LABELS = { vegan: 'Vegan', vegetarian: 'Vegetarian', gluten_free: 'Gluten-free', dairy_free: 'Dairy-free', spicy: 'Spicy' };
  const profile = parts.profile || {};
  const venue = parts.venue;
  const name = esc(venue.name);
  const short = profile.shortName ? esc(profile.shortName) : '';
  const fold = (label, html, extra = '') => html
    ? '<details class="fd-details ' + extra + '"><summary>' + label + '</summary>' + html + '</details>' : '';

  // Menu
  const menuExamples = parts.menuPicks.map((item) => {
    const options = [];
    if (/gluten[- ]free.*option/i.test(item.description || '')) options.push(T('Gluten-free option'));
    if (/vegan.*option/i.test(item.description || '')) options.push(T('Vegan option'));
    // Site audit 2026-12-04 (B10): the saved keys (gluten_free, dairy_free…) print as words, not database keys.
    if (!options.length) options.push(...(item.dietary || []).map((d) => DIET_LABELS[d] ? T(DIET_LABELS[d]) : String(d).replace(/_/g, ' ')));
    const price = String(item.price || '').trim() ? '<span>' + esc(parts.formatPrice(item.price)) + '</span>' : '';
    return '<div><strong>' + esc(item.name) + '</strong>' + price
      + (options.length ? '<small>' + esc(options.join(' · ')) + '</small>' : '') + '</div>';
  }).join('');
  // A brewery with no kitchen of its own (parts.menuWords): "Tap list" / "See the tap list" instead of the menu words.
  const mw = parts.menuWords || null;
  const ownMenuLink = parts.menuOwnUrl
    ? '<a class="fd-own-menu" href="' + esc(parts.menuOwnUrl) + '" target="_blank" rel="nofollow noopener">' + (parts.menuHtml ? T('See {x}’s own {m}', { x: short || name, m: mw ? esc(mw.lower) : T('menu') }) : mw ? esc(mw.see) : T('See the menu')) + ' ↗</a>' : '';
  let menu = '';
  if (parts.menuHtml) {
    menu = '<section class="fd-card" id="fdMenu"><div class="fd-section-title"><div>'
      + '<div class="fd-eyebrow">' + esc(T(profile.menuEyebrow || 'A look at the menu')) + '</div><h2>' + T('On the menu 🍽️') + '</h2></div>'
      + (menuExamples ? '<span class="fd-note">' + T('A few menu examples') + '</span>' : '') + '</div>'
      + (menuExamples ? '<div class="fd-menu-picks">' + menuExamples + '</div>' : '')
      + '<a class="fd-full-menu" href="' + esc(parts.menuLink) + '">' + T('See the full menu ({n}) →', { n: esc(parts.menuCountText) }) + '</a>' + ownMenuLink
      + fold(T('More menu details &amp; dietary options'), parts.menuHtml) + '</section>';
  } else if (parts.menuOwnUrl) {
    menu = mw ? '<section class="fd-card" id="fdMenu"><h2>' + esc(mw.label) + ' ' + (parts.menuIcon || '🍺') + '</h2><p>' + T('The latest {m} is on {x}’s own page.', { m: esc(mw.lower), x: short || name }) + '</p>'
      + '<a class="fd-full-menu" href="' + esc(parts.menuOwnUrl) + '" target="_blank" rel="nofollow noopener">' + esc(mw.see) + ' ↗</a></section>'
      : '<section class="fd-card" id="fdMenu"><h2>' + T('Menu &amp; prices 🍽️') + '</h2><p>' + T('The latest menu and prices are on {x}’s own website.', { x: short || name }) + '</p>'
      + '<a class="fd-full-menu" href="' + esc(parts.menuOwnUrl) + '" target="_blank" rel="nofollow noopener">' + T('See the menu') + ' ↗</a></section>';
  }

  // Deals, specials and weekly nights
  // Every venue but Copper shows the page's own deals card (happy hour deals, weekly specials) as it is; Copper keeps its
  // approved arrangement of the same blocks.
  const useCard = typeof parts.dealsCardHtml === 'string';
  const hasDeals = useCard ? !!parts.dealsCardHtml : !!(parts.happyDealsHtml || parts.weeklySpecialsHtml);
  const hasNights = !!parts.weeklyNightsHtml;
  const dealsText = dealsWording(hasDeals, hasNights, parts.nightKinds || [], venue && venue.type);
  const dealsLabel = T(profile.dealsLabel || dealsText.tab);
  let deals = '';
  if ((hasDeals || hasNights) && useCard) {
    deals = '<section class="fd-card fd-deals" id="fdDeals">' + parts.dealsCardHtml + parts.weeklyNightsHtml + '</section>';
  } else if (hasDeals || hasNights) {
    deals = '<section class="fd-card" id="fdDeals">'
      + (dealsText.heading ? '<div class="fd-eyebrow">' + esc(T(profile.dealsEyebrow || (parts.happyDealsHtml ? 'Make a little time for happy hour' : 'This week'))) + '</div><h2>' + esc(T(profile.dealsHeading || dealsText.heading)) + '</h2>' : '')
      + (parts.happyDealsHtml ? '<div id="venueDeals">' + parts.happyDealsHtml + '</div>' : '')
      + fold(T('Weekly food &amp; drink specials'), parts.weeklySpecialsHtml) + parts.weeklyNightsHtml + (parts.extraDealsHtml || '') + '</section>';
  }

  const hours = parts.hoursHtml ? '<div class="venue-section venue-hours" id="venueHours">' + parts.hoursHtml + '</div>' : '';

  // The tabs: only for sections this page really has, and only when there are at least two to move between.
  const tabs = [];
  if (parts.experienceHtml) tabs.push(['fdTastings', T('Tastings')]);
  // Brewery test 1 port (2026-11-16): the section tab says "Tap list" too for a brewery with no kitchen (the button and
  // the card already did).
  if (menu) tabs.push(['fdMenu', mw && !parts.menuHtml ? mw.label : T('Menu')]);
  if (deals) tabs.push(['fdDeals', dealsLabel]);
  if (hours) tabs.push(['venueHours', T('Hours')]);
  const nav = tabs.length >= 2
    ? '<nav class="fd-section-nav" aria-label="' + T('{x} sections', { x: name }) + '"><a href="#fdOverview" aria-current="location">' + T('Overview') + '</a>'
      + tabs.map(([id, label]) => '<a href="#' + id + '">' + esc(label) + '</a>').join('') + '</nav>' : '';

  // Main buttons
  const buttons = [];
  if (parts.primaryActionHtml) buttons.push(parts.primaryActionHtml.replace('class="cta secondary"', 'class="cta fd-menu-button"'));
  // Site audit 2026-12-04 (A2): with a reservation button leading, the menu button is the outline style.
  const menuCls = parts.primaryActionHtml ? 'cta secondary' : 'cta fd-menu-button';
  if (menu) buttons.push(mw && !parts.menuHtml ? '<a class="' + menuCls + '" href="#fdMenu">' + (parts.menuIcon || '🍺') + ' ' + esc(mw.label) + '</a>' : '<a class="' + menuCls + '" href="#fdMenu">' + T('🍽️ Menu &amp; prices') + '</a>');
  // Directions is the main button unless there is a menu button, which leads.
  if (parts.directionsHtml) buttons.push(menu || parts.primaryActionHtml ? parts.directionsHtml.replace('class="cta"', 'class="cta secondary"') : parts.directionsHtml);
  if (hours) buttons.push('<a class="cta secondary" href="#venueHours">' + T('🕒 Hours') + '</a>');
  const ctaRow = buttons.length ? '<div class="venue-cta-row"' + parts.ctaRowAttrs + '>' + buttons.join('') + '</div>' : '';

  const highlights = parts.highlights.length
    ? '<div class="fd-highlights">' + parts.highlights.map(([icon, label]) => '<span>' + icon + ' ' + esc(label) + '</span>').join('') + '</div>' : '';
  // Copper turns its happy hour line into a jump to its deals; every other venue keeps the line as it is, under the open status.
  const happyLink = parts.happyHourHtml && deals && profile.happyHourLink
    ? parts.happyHourHtml.replace('<p class="venue-hh-status"', '<a href="#fdDeals" class="venue-hh-status fd-deal-link"').replace('</p>', ' →</a>')
    : parts.happyHourHtml;

  // Nearby
  const nearbyList = (cards) => cards.length ? '<ul class="nearby-list">' + cards.join('') + '</ul>' : '';
  const nearby = parts.nearbyCards.length || parts.relatedHtml || parts.nearbyHtml
    ? '<section class="fd-nearby" data-from-venue="' + Number(venue.id) + '"><div class="fd-section-title"><div><div class="fd-eyebrow">' + T('While you’re in the neighbourhood') + '</div><h2>' + T('A little more to explore 🌿') + '</h2></div>'
      + '<a href="/' + esc(venue.region) + '">' + T('Explore {r} →', { r: esc(parts.regionLabel) }) + '</a></div>'
      + nearbyList(parts.nearbyCards.slice(0, 3))
      + fold(T('More nearby places'), nearbyList(parts.nearbyCards.slice(3)) + parts.relatedHtml + parts.nearbyHtml) + '</section>' : '';

  // Plan your visit (2026-11-08): its own open card after the menu and deals, not inside "More about" where most
  // visitors never saw it. Same box, same rows: its own "More: ..." line still folds the extra rows in place.
  const visit = parts.visitHtml ? '<div class="fd-card fd-visit">' + parts.visitHtml + '</div>' : '';

  // More about the venue: the full description and everything that is not shown above
  const more = fold(T('More about {x} &amp; all venue features', { x: short || name }),
    parts.descriptionHtml + parts.badgesHtml + parts.dogNoteHtml + (profile.stripVerifiedDate ? parts.verifiedHtml : '') + parts.guideLinks + parts.ownerCtaHtml, 'fd-card');

  // Save and contact
  const contactRow = parts.contactActions.length ? '<div class="fd-actions fd-contact-actions"' + parts.ctaRowAttrs + '>' + parts.contactActions.join('') + '</div>' : '';
  const who = short || T('this place');
  const saveClauses = [parts.hasWebsite ? T('visit their website') : '', parts.hasPhone ? T('give them a call') : ''].filter(Boolean);
  const saveText = saveClauses.length
    ? T('{a}, or save {w} for your next outing.', { a: saveClauses[0].charAt(0).toUpperCase() + saveClauses[0].slice(1) + (saveClauses[1] ? ', ' + saveClauses[1] : ''), w: who })
    : T('Save {w} for your next outing.', { w: who });
  const saveCard = '<section class="fd-card fd-save-card"><h2>' + T('Keep this one handy 💛') + '</h2><p>' + saveText + '</p>'
    + contactRow + (parts.saveActions ? '<div class="fd-actions fd-save-actions"' + parts.ctaRowAttrs + '>' + parts.saveActions + '</div>' : '')
    + (parts.saveActions ? '<p class="fd-save-help"><span id="fdFavoriteHelp">' + T('<strong>Favorite</strong> saves {w} for later.', { w: who }) + '</span><span id="fdTripHelp">' + T('<strong>Add to trip</strong> puts {w} on your trip list.', { w: who }) + '</span></p>' : '')
    + '</section>';

  const keyInfo = parts.detailRows ? '<div class="venue-section venue-key-info"><h2>' + T('Your visit, made easy') + '</h2>' + parts.detailRows + '\n</div>' : '';
  const intro = profile.intro || parts.intro;
  const editorial = parts.editorialHtml ? '<div class="fd-card fd-editorial">' + parts.editorialHtml + '</div>' : '';
  const recognition = parts.recognitionHtml ? '<p class="chips fd-recognition">' + parts.recognitionHtml + '</p>' : '';
  const verifiedInSummary = profile.stripVerifiedDate ? parts.verifiedHtml.replace(/<span class="venue-verified-date">[\s\S]*?<\/span>/, '') : parts.verifiedHtml;
  return [
    '<div class="fd-layout"><div class="fd-content"><section class="fd-summary" id="fdOverview">',
    '<div class="venue-header"><h1 class="venue-desktop-title">' + name + '</h1><p class="venue-at-a-glance">' + parts.atAGlance + '</p>' + parts.openStatusHtml + (profile.happyHourLink ? '' : parts.happyHourHtml) + '</div>',
    recognition, parts.venueAdvisoryHtml || '',
    parts.summaryDescriptionHtml || (intro ? '<p class="venue-description">' + esc(intro) + '</p>' : ''), parts.whyHtml || '',
    ctaRow, parts.summaryChipsHtml || highlights, profile.happyHourLink ? happyLink : '', verifiedInSummary, '</section>',
    nav, parts.experienceHtml || '', menu, deals, ...(visit ? [visit] : []), editorial, more,
    fold(T('Upcoming events at {x}', { x: short || name }), parts.eventsHtml, 'fd-card'), profile.visitorFirst ? parts.visitorHtml : '',
    // The facts (map, phone, hours, save buttons) come before the visitor photos and tips in the page itself, for keyboard
    // and screen reader order (round 9 accessibility rule); Copper keeps its approved order.
    '</div><aside class="fd-aside">', keyInfo, parts.locationHtml, hours, saveCard, '</aside>',
    !profile.visitorFirst && parts.visitorHtml ? '<div class="fd-after">' + parts.visitorHtml + '</div>' : '', '</div>', nearby,
  ].join('\n');
}

module.exports = { renderFoodDrinkVenueLayout, introFrom, pickMenuExamples, menuPriceHint, priceLegend, highlightsFor, dealsWording };
