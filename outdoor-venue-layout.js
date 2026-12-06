// Outdoors and Sports & Recreation pages (2026-11-08): every English page of those two categories uses the layout first
// built for the Kalamalka Lake park page: a photo, the name, a few quick facts, big buttons, section tabs, a "Before you go"
// card and a "Getting there" box. Each section is built from what the place's own listing records and appears only when
// it has something to show. Nothing is written for a place that has no data.
//
// The Kalamalka page keeps its own page-specific content (the mapped route, the two parking entrances), rendered by
// kalamalka-venue-layout.js; this file hands it that one page and builds every other one itself.
'use strict';

// Beaches, golf courses, tours and shops (2026-11-20, batch 2) use the same layout. Their own content -- a course's map, green
// fees and value, a tour's visit details, the editorial "why it's a gem" note, the related and nearby links -- is handed in
// as ready-made blocks (aboutExtraHtml, whyHtml, verifiedHtml, relatedHtml, nearbyHtml) and shown unchanged.
const CATEGORY_ICON = { outdoor: '🌿', sport: '🏅', beach: '🏖️', golf: '⛳', tour: '🧭', shop: '🛍️' };
const CATEGORY_EYEBROW = { outdoor: 'Outdoors', sport: 'Sports & Recreation', beach: 'Beaches', golf: 'Golf', tour: 'Tours & Experiences', shop: 'Shops' };
const NEARBY_HEADING = { beach: 'More to do nearby ✨', golf: 'Near the course ✨', tour: 'Make a day of it ✨', shop: 'More to do nearby ✨' };

function renderOutdoorLayout(p) {
  if (p.park) return require('./kalamalka-venue-layout').renderKalamalkaLayout(p);
  const e = p.escapeHtml, v = p.venue, facts = p.facts || {};
  // p.t (2026-11-20): the French page hands in a map of this file's own labels (place-layouts-fr.js).
  const dict = p.t ? Object.assign({}, require('./food-drink-venue-layout-fr'), p.t) : null;
  const T = (label, vars) => { let out = dict && Object.prototype.hasOwnProperty.call(dict, label) ? dict[label] : label; if (vars) for (const k of Object.keys(vars)) out = out.split('{' + k + '}').join(vars[k]); return out; };
  const rows = p.factRows || []; // [[label, html]], from the researched facts (Outdoors only)
  const row = (label) => (rows.find((r) => r[0] === label) || [])[1] || '';
  const external = (url, label, cls = '') => `<a class="${cls}" href="${e(url)}" target="_blank" rel="noopener">${label} ↗</a>`;
  const detail = (label, html) => html ? `<div class="kl-fact-row"><strong>${e(label)}</strong><p>${html}</p></div>` : '';

  // Quick facts: only short, recorded values fit a tile; longer ones are rows in the cards below.
  const tile = (icon, value, label) => value && String(value).length <= 26 ? `<div><span aria-hidden="true">${icon}</span><strong>${e(value)}</strong><small>${e(label)}</small></div>` : '';
  const plain = (html) => String(html || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
  const cost = facts.cost || (v.free_entry ? T('Free') : '');
  const tiles = [
    tile('🎟️', /^free( to visit)?\.?$/i.test(plain(cost)) ? T('Free') : plain(cost), T('To visit')),
    tile('🕒', facts.time_needed, T('Time to allow')),
    tile('🗓️', facts.season, T('Season')),
    tile('🐾', facts.dogs, T('Dogs')),
  ].filter(Boolean).slice(0, 4);

  const heads = rows.find((r) => r[0] === 'Heads up');
  const save = p.actions.filter((a) => /fav-btn|trip-btn/.test(a));
  // A place you book (a tee time, a tour) leads with its booking button.
  // (A walk-in place's booking link, data-book-secondary, like an arena's ice rentals, stays after Website.)
  // Site audit 2026-12-04 (A4, Phase 1 item 3): a place whose notice says "Closed for the season" no longer leads with
  // "Book a tee time". Its booking link steps back to the outline style and reads "Check booking for next season".
  const seasonClosed = /(?:Closed for the season|Ferm(?:é|&eacute;|\u00e9) pour la saison)/i.test(String(p.advisoryHtml || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '));
  const isBooking = (a) => /data-track="booking"/.test(a) && !/data-book-secondary/.test(a);
  const leads = (a) => !seasonClosed && isBooking(a);
  let main = p.actions.filter((a) => !/fav-btn|trip-btn/.test(a)).sort((a, b) => leads(b) - leads(a));
  if (seasonClosed) main = main.map((a) => isBooking(a)
    ? a.replace(/class="cta"/, 'class="cta secondary"').replace(/>([^<]*?)(\s*↗)?<\/a>$/, (m, label, arrow) => `>${T('Check booking for next season')}${arrow || ''}</a>`) : a);
  // Site audit 2026-12-04 (A1): it was a white outline button beside a solid "Get Directions". The booking button is
  // now the solid one and every other button is the outline style.
  if (main.length && leads(main[0])) {
    main = main.map((a, i) => i === 0 ? a.replace(/class="cta secondary"/, 'class="cta"') : a.replace(/class="cta"/, 'class="cta secondary"'));
  }

  // Before you go: the researched facts except the ones shown elsewhere (the notice, the parking box, the source line).
  const shown = (label) => tiles.some((t) => t.includes(`<small>${label}</small>`));
  const beforeRows = rows.filter(([label]) => !['Heads up', 'Parking', 'Checked', 'Cost'].includes(label)
    && !(label === 'Season' && shown(T('Season'))) && !(label === 'Time needed' && shown(T('Time to allow'))) && !(label === 'Dogs' && shown(T('Dogs'))));
  const costRow = rows.find((r) => r[0] === 'Cost' && !/^free( to visit)?\.?$/i.test(plain(r[1])));
  if (costRow) beforeRows.unshift(costRow);
  let host = '';
  try { host = new URL(facts.source_url).hostname.replace(/^www\./, ''); } catch (err) { /* no source */ }
  const source = facts.source_url && facts.checked_at
    ? `<p class="kl-source">${T('Information from {s}, checked {d}', { s: external(facts.source_url, e(host || T('the source'))), d: e(facts.checked_at) })}</p>` : '';
  const before = beforeRows.length
    ? `<section class="kl-card" id="klBefore"><h2>${T('Before you go 🌞')}</h2>${beforeRows.map(([label, html]) => detail(label, html)).join('')}${source}</section>` : '';

  const parking = row('Parking');
  const hasWhere = !!(parking || p.locationHtml || p.detailRows);

  // Site audit 2026-12-04 (Phase 2, C1/C16/F4): the page uses the food & drink page's shell (fd-layout): the same
  // header, action row, section tabs, cards, "Your visit, made easy" side card, "Keep this one handy" card and one
  // "A little more to explore" block. The place's own content (quick facts, Before you go, golf blocks, prices) is unchanged.
  const where = hasWhere
    ? `<div class="venue-section venue-key-info" id="klParking"><h2>${T('Your visit, made easy')}</h2>${parking ? `<p class="kl-parking-note"><strong>${T('Getting there')}</strong> ${parking}</p>` : ''}${p.detailRows || ''}\n</div>` : '';
  const plainDesc = plain(p.descriptionHtml);
  const intro = p.introText || '';
  // The summary shows the short opening (or, with none, the description itself); About holds the full text only when it is longer.
  const fullDesc = intro && plain(intro).length < plainDesc.length - 2 ? (p.descriptionHtml || '') : '';
  const aboutInner = `${fullDesc}${p.aboutExtraHtml || ''}${p.guideLinks || ''}`;
  const about = plain(aboutInner) || /<(img|table|iframe)/.test(aboutInner) ? `<section class="fd-card kl-about" id="klAbout"><h2>${T('About this place')}</h2>${aboutInner}</section>` : '';
  const before2 = before.replace('<section class="kl-card" id="klBefore">', '<section class="fd-card kl-before" id="klBefore">');
  const hours = p.hoursHtml ? `<div class="venue-section venue-hours" id="venueHours">${p.hoursHtml}</div>` : '';
  const prices = p.menuHtml ? `<section class="fd-card kl-prices" id="klPrices">${p.menuHtml}</section>` : '';
  const visit = p.visitHtml ? `<div class="fd-card fd-visit">${p.visitHtml}</div>` : '';

  // The action row: the booking button leads when there is one; otherwise Directions does, then the website. Hours jumps
  // to the side card. Everything else (call, a walk-in place's booking link) is in "Keep this one handy".
  const isDir = (a) => /data-track="directions"/.test(a);
  const isWeb = (a) => /data-track="website"/.test(a) || />\s*Website\b|>\s*Site Web\b/.test(a);
  const lead = main.length && leads(main[0]) ? main[0] : '';
  const dir = main.find(isDir) || '';
  const web = !lead ? main.find((a) => a !== dir && isWeb(a)) || '' : '';
  const second = (a) => a.replace(/class="cta"/, 'class="cta secondary"');
  const actionRow = [lead, lead ? (dir ? second(dir) : '') : dir.replace(/class="cta secondary"/, 'class="cta"'), web ? second(web) : '', hours ? `<a class="cta secondary" href="#venueHours">${T('🕒 Hours')}</a>` : ''].filter(Boolean);
  const rest = main.filter((a) => a !== lead && a !== dir && a !== web);
  const ctaRow = actionRow.length ? `<div class="venue-cta-row"${p.ctaRowAttrs}>${actionRow.join('')}</div>` : '';

  const who = T('this place');
  const hasWeb = main.some(isWeb), hasCall = main.some((a) => /^<a[^>]*href="tel:/.test(a));
  const clauses = [hasWeb ? T('visit their website') : '', hasCall ? T('give them a call') : ''].filter(Boolean);
  const saveText = clauses.length
    ? T('{a}, or save {w} for your next outing.', { a: clauses[0].charAt(0).toUpperCase() + clauses[0].slice(1) + (clauses[1] ? ', ' + clauses[1] : ''), w: who })
    : T('Save {w} for your next outing.', { w: who });
  const saveCard = rest.length || save.length ? `<section class="fd-card fd-save-card"><h2>${T('Keep this one handy 💛')}</h2><p>${saveText}</p>`
    + (rest.length ? `<div class="fd-actions fd-contact-actions"${p.ctaRowAttrs}>${rest.map((a) => a.replace(/class="cta"/, 'class="cta secondary"')).join('')}</div>` : '')
    + (save.length ? `<div class="fd-actions fd-save-actions"${p.ctaRowAttrs}>${save.join('')}</div><p class="fd-save-help"><span>${T('<strong>Favorite</strong> saves {w} for later.', { w: who })}</span> <span>${T('<strong>Add to trip</strong> puts {w} on your trip list.', { w: who })}</span></p>` : '')
    + '</section>' : '';

  const tabs = [about && ['klAbout', T('About')], before && ['klBefore', T('Before you go')], prices && ['klPrices', T('Prices')], where && ['klParking', T('Getting there')], hours && ['venueHours', T('Hours')]].filter(Boolean);
  const nav = tabs.length >= 2
    ? `<nav class="fd-section-nav kl-nav" aria-label="${T('Page sections')}"><a href="#fdOverview" aria-current="location">${T('Overview')}</a>${tabs.map(([id, label]) => `<a href="#${id}">${label}</a>`).join('')}</nav>` : '';

  const fold = (label, html, extra = '') => html ? `<details class="fd-details ${extra}"><summary>${label}</summary>${html}</details>` : '';
  const nearbyList = (cards) => cards.length ? `<ul class="nearby-list">${cards.join('')}</ul>` : '';
  const cards = p.nearbyCards || [];
  const nearby = cards.length || p.relatedHtml || p.nearbyHtml
    ? `<section class="fd-nearby" data-from-venue="${Number(v.id)}"><div class="fd-section-title"><div><div class="fd-eyebrow">${T('While you’re in the neighbourhood')}</div><h2>${T('A little more to explore 🌿')}</h2></div>`
      + `<a href="/${e(v.region)}">${T('Explore {r} →', { r: e(p.regionLabel) })}</a></div>`
      + nearbyList(cards.slice(0, 3)) + fold(T('More nearby places'), nearbyList(cards.slice(3, p.nearbyLimit || 12)) + (p.relatedHtml || '') + (p.nearbyHtml || '')) + '</section>' : '';

  const category = CATEGORY_EYEBROW[v.type] || 'Outdoors';
  const glanceLine = `${CATEGORY_ICON[v.type] || '🌿'} ${p.eyebrowHtml || `${e(category)} · <a href="/${e(v.region)}">${e(p.regionLabel)}</a>`}`;
  return [
    '<div class="fd-layout kl-generic"><div class="fd-content"><section class="fd-summary" id="fdOverview">',
    `<div class="venue-header"><h1 class="venue-desktop-title">${e(v.name)}</h1><p class="venue-at-a-glance">${glanceLine}</p>${p.glanceHtml || ''}${p.openStatusHtml || ''}</div>`,
    p.advisoryHtml || '',
    intro ? `<p class="venue-description">${e(intro)}</p>` : (p.descriptionHtml || ''), p.whyHtml || '',
    ctaRow,
    p.chipsHtml ? `<p class="chips">${p.chipsHtml}</p>` : '',
    tiles.length >= 2 ? `<div class="kl-quick kl-quick-${tiles.length}" aria-label="${T('Quick facts')}">${tiles.join('')}</div>` : '',
    heads ? `<aside class="kl-notice"><strong>${T('🌲 Heads up')}</strong><p>${heads[1]}</p></aside>` : '',
    p.verifiedHtml || '', '</section>',
    nav, about, p.moreHtml || '', before2, prices, visit,
    fold(T('Upcoming events at {x}', { x: e(v.name) }), p.eventsHtml || '', 'fd-card'),
    '</div><aside class="fd-aside">', where, p.locationHtml || '', hours, saveCard, '</aside>',
    p.visitorHtml ? `<div class="fd-after">${p.visitorHtml}</div>` : '', '</div>', nearby,
    p.ownerCtaHtml || '',
    `<p class="kl-update">${T('Spotted something that needs updating?')} <a href="${p.contactHref || '/contact'}" data-contact-open>${T('Suggest an update →')}</a></p>`,
  ].join('\n');
}
module.exports = { renderOutdoorLayout };
