'use strict';
// Service offers: every case here is SIMULATED with fixtures (no network). The live check of one real operator
// (Cheers! Okanagan Tours) is done by hand against its real pages, not here.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const so = require('../service-offers');

const NOW = '2026-12-01T18:00:00.000Z';
const offer = (extra = {}) => ({ operator: 'Test Tours', product: 'Public wine tour', unit: 'adult', price: { amount: 149, currency: 'CAD', from: true }, duration: { minutes: 210, kind: 'length' },
  booking_url: 'https://book.example/reserve/', status: 'advertised', verified_at: '2026-11-30',
  evidence: [{ type: 'operator-page', url: 'https://op.example/tour', anchor: 'This public wine tour' }, { type: 'checkfront-public', host: 'book.example', item_id: 515 }, { type: 'checkfront-api', host: 'book.example', item_id: 515 }], ...extra });
function make({ offers = { 7: offer() }, cardPrices = {}, now = NOW, secrets = {}, fetchFn } = {}) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'offers-')), 'service-offers.json');
  fs.writeFileSync(file, JSON.stringify({ offers }));
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE price_overrides (venue_id INTEGER PRIMARY KEY, from_price REAL, per TEXT, basis TEXT, hidden INTEGER, decided_at TEXT, reviewer TEXT)');
  db.exec('CREATE TABLE price_checks (venue_id INTEGER PRIMARY KEY, status TEXT, checked_at TEXT, detail TEXT)');
  let clock = now;
  const api = so.createServiceOffers({ db, file, cardPrices, now: () => new Date(clock), secrets, fetchFn, sleep: async () => {} });
  return { api, db, setNow: (t) => { clock = t; } };
}
const page = (amount, extra = {}) => ({ ok: true, amount, unit: 'person', durationMinutes: 210, ...extra });
const booking = (amount, extra = {}) => ({ ok: true, amount, currency: 'CAD', minParty: 1, ...extra });
const down = { ok: false, reason: 'unreachable' };

test('formatDuration keeps halves, ranges and short visits readable in both languages', () => {
  assert.equal(so.formatDuration({ minutes: 210 }), '3½ hours');
  assert.equal(so.formatDuration({ minutes: 210 }, true), '3½ heures');
  assert.equal(so.formatDuration({ minutes: 90 }), '1½ hours');
  assert.equal(so.formatDuration({ minutes: 45 }), '45 min');
  assert.equal(so.formatDuration({ minutes: 135 }), '2¼ hours');
  assert.equal(so.formatDuration({ minutes: 90, max_minutes: 120 }), '1½–2 hours');
  assert.equal(so.formatDuration({ minutes: 60 }), '1 hour');
  assert.equal(so.formatDuration({ min_minutes: 120, max_minutes: 180 }), '2–3 hours');
  assert.equal(so.formatDuration(null), '');
});

test('pickLowest: child prices, deposits, add-ons, discounts and sold-out departures never win', () => {
  const options = [
    { variant: 'Child', amount: 49, unit: 'adult', kind: 'child', available: true },
    { variant: 'Deposit', amount: 25, unit: 'adult', kind: 'deposit', available: true },
    { variant: 'Lunch add-on', amount: 20, unit: 'adult', kind: 'addon', available: true },
    { variant: 'Locals discount', amount: 99, unit: 'adult', kind: 'discount', available: true },
    { variant: '9 AM', amount: 119, unit: 'adult', available: false, durationMinutes: 90 },
    { variant: '2 PM', amount: 149, unit: 'adult', available: true, durationMinutes: 210 },
  ];
  assert.equal(so.pickLowest(options, { unit: 'adult' }).variant, '2 PM');
});

test('pickLowest: a group or vehicle total is never turned into an adult fare, and units stay separate', () => {
  const options = [{ variant: 'Private van', amount: 600, unit: 'vehicle', available: true }, { variant: 'Airport shuttle', amount: 35, unit: 'transfer', available: true }];
  assert.equal(so.pickLowest(options, { unit: 'adult' }), null);
  assert.equal(so.pickLowest(options, { unit: 'vehicle' }).amount, 600);
});

test('pickLowest: unavoidable fees count toward which option is cheapest', () => {
  const options = [{ variant: 'A', amount: 100, mandatoryFees: 30, unit: 'adult', available: true }, { variant: 'B', amount: 120, unit: 'adult', available: true }];
  assert.equal(so.pickLowest(options).variant, 'B');
});

test('price increase and decrease: the booking page and the operator page agreeing move the price', () => {
  for (const next of [159, 139]) {
    const q = so.decide(offer(), { 'operator-page': page(next), 'checkfront-public': booking(next), 'checkfront-api': { ok: false, reason: 'needs key' } }, null, NOW);
    assert.equal(q.status, 'advertised'); assert.equal(q.amount, next); assert.equal(q.ok_at, NOW);
  }
});

test('the booking system alone may move the price; a web page alone may not', () => {
  const viaBooking = so.decide(offer(), { 'operator-page': down, 'checkfront-public': booking(159) }, null, NOW);
  assert.equal(viaBooking.status, 'advertised'); assert.equal(viaBooking.amount, 159);
  const viaPage = so.decide(offer(), { 'operator-page': page(99), 'checkfront-public': down }, null, NOW);
  assert.equal(viaPage.status, 'check'); assert.equal(viaPage.amount, 149);
});

test('sources that disagree show "Check current price"', () => {
  const q = so.decide(offer(), { 'operator-page': page(149), 'checkfront-public': booking(169) }, null, NOW);
  assert.equal(q.status, 'check'); assert.match(q.problems.join(' '), /disagree/);
});

test('group minimum: the larger minimum party from either source is carried on the quote', () => {
  const q = so.decide(offer(), { 'operator-page': page(149, { minParty: 8 }), 'checkfront-public': booking(149, { minParty: 8 }) }, null, NOW);
  assert.equal(q.min_party, 8);
  const cleared = so.decide(offer({ min_party: 8 }), { 'operator-page': page(149), 'checkfront-public': booking(149, { minParty: 1 }) }, { min_party: 8, amount: 149, status: 'advertised' }, NOW);
  assert.equal(cleared.min_party, null);
});

test('authorised booking system: two variants with different lengths; price and duration come from the same one', () => {
  const api = { ok: true, options: [{ variant: 'Express tasting tour', amount: 99, unit: 'adult', available: true, durationMinutes: 90 }, { variant: 'Classic tour', amount: 149, unit: 'adult', available: true, durationMinutes: 210 }] };
  const q = so.decide(offer(), { 'checkfront-api': api }, null, NOW);
  assert.equal(q.status, 'bookable'); assert.equal(q.amount, 99); assert.equal(q.duration_minutes, 90); assert.equal(q.variant, 'Express tasting tour');
});

test('authorised booking system: a sold-out cheap departure is skipped; everything sold out says so', () => {
  const some = { ok: true, options: [{ variant: '9 AM', amount: 99, unit: 'adult', available: false, durationMinutes: 90 }, { variant: '2 PM', amount: 149, unit: 'adult', available: true, durationMinutes: 210 }] };
  const q = so.decide(offer(), { 'checkfront-api': some }, null, NOW);
  assert.equal(q.amount, 149); assert.equal(q.duration_minutes, 210); assert.equal(q.status, 'bookable');
  const none = { ok: true, options: some.options.map((o) => ({ ...o, available: false })) };
  // Sold out is an answer about chosen dates; with no dates chosen the published rate stays, flagged as having nothing open.
  assert.equal(so.decide(offer(), { 'checkfront-api': none }, null, NOW, { dated: true }).status, 'sold_out');
  const undated = so.decide(offer(), { 'checkfront-api': none }, null, NOW);
  assert.equal(undated.status, 'advertised'); assert.equal(undated.no_open_days, true);
});

test('provider outage keeps the last quote, and an expired quote becomes "Check current price" with the duration kept', async () => {
  const { api, db, setNow } = make({ fetchFn: async () => { throw new Error('down'); } });
  db.exec("CREATE TABLE IF NOT EXISTS t (x)");
  const q = await api.refreshOne(7);
  assert.equal(q.amount, 149); assert.equal(q.ok_at, null); assert.ok(q.problems.length >= 2);
  let o = api.get(7);
  assert.equal(o.status, 'advertised'); // still inside the hand verification's lifetime
  assert.equal(api.headline(o, false), 'From $149 CAD / adult · 3½ hours');
  setNow('2027-06-01T18:00:00.000Z');
  o = api.get(7);
  assert.equal(o.status, 'check');
  assert.equal(api.headline(o, false), '3½ hours · Check current price');
  assert.match(api.detailsHtml(7, false), /Check current price →/);
  assert.doesNotMatch(api.cardBoxHtml(7, false), /\$149/);
});

test('missing duration is omitted, never guessed', () => {
  const { api } = make({ offers: { 7: offer({ duration: undefined }) } });
  assert.equal(api.headline(api.get(7), false), 'From $149 CAD / adult');
  assert.doesNotMatch(api.detailsHtml(7, false), /<dt>Duration<\/dt>/);
});

test('selling unit is preserved in the headline', () => {
  const { api } = make({ offers: { 7: offer({ unit: 'vehicle', price: { amount: 600, currency: 'CAD', from: true }, duration: { minutes: 240, kind: 'length' } }) } });
  assert.equal(api.headline(api.get(7), false), 'From $600 CAD / vehicle · 4 hours');
});

test('full refresh through the readers: a live-shaped booking page and operator page produce an advertised quote with the group minimum', async () => {
  const inv = JSON.stringify({ inventory: `<div id="cf-item-data-515" class="cf-item-data"><strong aria-label='Price: $149'>\n $149.00<span class='cf-currency cf-currencydisplay-currency'>CAD</span></strong><em class="cc-parent" aria-hidden="true">From</em></div>` });
  const item = `<option value='518' class='cf-status-danger' data-param-rules='{&quot;placeholder&quot;:{&quot;MIN&quot;:&quot;0&quot;,&quot;MAX&quot;:&quot;0&quot;}}'>Choose<option value='514' class='x' data-param-rules='{&quot;g&quot;:{&quot;MIN&quot;:&quot;8&quot;,&quot;MAX&quot;:&quot;24&quot;}}'>10 AM Public Wine Tour`;
  const html = '<p>Shuttles from $35 per person.</p><h1>Public Wine Tours</h1><p>This public wine tour features 3 wineries. $149 per person Includes: tasting fees, gratuity, and tax Duration: 3.5 hours Departs: 10 AM. In fall the Public Wine Tour has a minimum booking of 8 guests.</p>';
  const fetchFn = async (url) => ({ ok: true, text: async () => (/inventory/.test(url) ? inv : /reserve\/item/.test(url) ? item : html) });
  const { api } = make({ fetchFn });
  const q = await api.refreshOne(7);
  assert.equal(q.status, 'advertised'); assert.equal(q.amount, 149); assert.equal(q.min_party, 8); assert.equal(q.duration_minutes, 210);
  const box = api.cardBoxHtml(7, false);
  assert.match(box, /From \$149 CAD \/ adult · 3½ hours/); assert.match(box, /Minimum 8 guests/); assert.match(box, /Operator-advertised/);
  const details = api.detailsHtml(7, false);
  assert.match(details, /From \$149 CAD \/ adult/); assert.match(details, /3½ hours/); assert.match(details, /Last verified/); assert.match(details, /https:\/\/op\.example\/tour/);
});

test('an operator page is read only beside the named service: a cheaper price elsewhere on the page is ignored', () => {
  const html = '<p>Airport shuttle $35 per person.</p><p>This public wine tour runs daily. $149 per person Duration: 3.5 hours</p>';
  assert.equal(so.readOperatorPage(html, { anchor: 'This public wine tour' }).amount, 149);
  assert.equal(so.readOperatorPage(html, { anchor: 'Helicopter tour' }).ok, false);
});

test('a visitor date check answers bookable or sold out only through the authorised booking system', async () => {
  const body = (status) => JSON.stringify({ item: { name: 'Public Wine Tour', unit: 'D', rate: { status, start_time: 36000, end_time: 48600, summary: { price: { total: '$149.00' } } } } });
  let status = 'AVAILABLE';
  const fetchFn = async (url) => ({ ok: true, text: async () => (/api\/3\.0/.test(url) ? body(status) : '') });
  const withKey = make({ fetchFn, secrets: { 'book.example': 'k' } });
  let q = await withKey.api.quoteFor(7, { date: '2026-12-12', party: 2 });
  assert.equal(q.status, 'bookable'); assert.equal(q.amount, 149); assert.equal(q.durationMinutes, 210);
  status = 'SOLD_OUT';
  q = await withKey.api.quoteFor(7, { date: '2026-12-13', party: 2 });
  assert.equal(q.status, 'sold_out'); assert.equal(q.amount, null);
  const noKey = make({ fetchFn });
  assert.equal((await noKey.api.quoteFor(7, { date: '2026-12-12', party: 2 })).status, 'check');
});

test('owner corrections and hidden prices are respected; researched card prices stay advertised or unverified', () => {
  const cardPrices = { 7: { from: 120, per: 'person', basis: 'Owner price', owner: true }, 8: { from: 30, basis: 'Tasting (30 min)', conf: 'site', source: 'https://w.example/' }, 9: { from: 12, basis: 'Entry', conf: 'listing', source: '' }, 10: { from: 50, basis: 'x', conf: 'site', source: 'https://x.example/' } };
  const { api, db } = make({ cardPrices, offers: { 7: offer(), 10: offer() } });
  db.prepare("INSERT INTO price_overrides (venue_id, reviewer, hidden, decided_at) VALUES (7, 'owner', 0, '2026-11-20')").run();
  db.prepare("INSERT INTO price_overrides (venue_id, reviewer, hidden) VALUES (10, 'dayton', 1)").run();
  assert.equal(api.get(7).origin, 'owner'); assert.equal(api.get(7).amount, 120); assert.equal(api.cardBoxHtml(7, false), '');
  assert.equal(api.get(10), null);
  assert.equal(api.get(8).status, 'advertised'); assert.deepEqual(api.get(8).recordedDuration, { minutes: 30 });
  assert.equal(api.get(9).status, 'unverified');
  assert.equal(api.get(11), null);
});

test('coverage counts every eligible service and says what each one is missing', () => {
  const cardPrices = { 8: { from: 30, basis: 'Tasting (30 min)', conf: 'site', source: 'https://w.example/' }, 9: { from: 12, basis: 'Entry', conf: 'listing', source: '' } };
  const { api } = make({ cardPrices });
  const venues = [{ id: 7, name: 'Test Tours', type: 'tour' }, { id: 8, name: 'Winery', type: 'winery' }, { id: 9, name: 'Gallery', type: 'indoor' }, { id: 12, name: 'Heli Co', type: 'tour' }, { id: 13, name: 'Free Park', type: 'outdoor', free_entry: 1 }, { id: 14, name: 'Cafe', type: 'cafe' }];
  const c = api.coverage(venues);
  assert.equal(c.totals.eligible, 4); assert.equal(c.totals.advertised, 2, JSON.stringify(c.rows)); assert.equal(c.totals.unverified, 1); assert.equal(c.totals.noPrice, 1);
  assert.equal(c.totals.durationVerified, 1); assert.equal(c.totals.durationRecorded, 1);
  assert.match(c.rows.find((r) => r.id === 12).gap, /No price researched/);
});

test('a mapped card box carries its listing id, so a French list page can rebuild it in French from the same record', () => {
  const { api } = make({ offers: { 7: offer({ product_fr: 'Visite de vignobles publique', min_party: 8, condition: 'in fall and winter', condition_fr: 'en automne et en hiver' }) } });
  assert.match(api.cardBoxHtml(7, false), /^<div class="fd-price-context fd-offer fd-offer-advertised" data-offer-id="7">/);
  const fr = api.cardBoxHtml(7, true);
  assert.match(fr, /À partir de 149 \$ CAD \/ adulte · 3½ heures/); assert.match(fr, /Visite de vignobles publique/); assert.match(fr, /Minimum 8 personnes en automne et en hiver/); assert.match(fr, /Tarif affiché par l’exploitant/);
});

test('coverage: a price shown from another source (a golf green fee) is counted apart from "no price"', () => {
  const { api } = make({ offers: {} });
  const c = api.coverage([{ id: 20, name: 'Fairway', type: 'golf', region: 'kelowna', slug: 'fairway' }, { id: 21, name: 'Links', type: 'golf', region: 'kelowna', slug: 'links' }], { otherPrice: (v) => (v.slug === 'fairway' ? 'From $39' : null) });
  assert.equal(c.totals.otherSource, 1); assert.equal(c.totals.noPrice, 1);
  assert.match(c.rows.find((r) => r.id === 20).gap, /From \$39/);
});

test('wording: an hourly rate does not repeat its hour, and a condition that states the minimum is not doubled', () => {
  const { api } = make({ offers: { 7: offer({ unit: 'hour', price: { amount: 25, currency: 'CAD', from: true }, duration: { minutes: 60, kind: 'rental' } }), 8: offer({ min_party: 2, condition: 'Minimum 2 adults; child rate $39' }), 9: offer({ min_party: 8, condition: 'in fall and winter' }), 10: offer({ condition: 'wine trail chosen by the operator' }) } });
  assert.equal(api.headline(api.get(7), false), 'From $25 CAD / hour');
  assert.equal(api.conditionLine(api.get(8), false), 'Minimum 2 adults; child rate $39');
  assert.equal(api.conditionLine(api.get(9), false), 'Minimum 8 guests in fall and winter');
  assert.equal(api.conditionLine(api.get(10), false), 'Wine trail chosen by the operator');
});

test('the reader understands a price written with the sign after the number, and the encoded dollar sign', () => {
  assert.equal(so.readOperatorPage('<p>Yurt night tour 120$ CAD (per person) or 650$ CAD (private). Duration: 2 hours</p>', { anchor: 'Yurt night tour' }).amount, 120);
  assert.equal(so.readOperatorPage('<p>Simply Sipping &#036; 169 Per Person (+ GST)</p>', { anchor: 'Simply Sipping' }).amount, 169);
  const r = so.readOperatorPage('<p>Classic tour $149 per person, kids 99$</p>', { anchor: 'Classic tour' });
  assert.equal(r.amount, 149); assert.equal(r.unit, 'person');
});


// The public booking page's rate check, shaped like a real answer (one departure, two days).
const rateAnswer = (days) => JSON.stringify({ locale: { currency: 'CAD' }, item: { item_id: 514, name: '10 AM Public Wine Tour', rules: JSON.stringify({ param: { guests: { MIN: '8', MAX: '24' } }, deposit: { amount: 100, type: 'P' } }),
  rate: { status: 'CLOSED', dates: Object.fromEntries(days.map(([d, status, open]) => [d, { status, price: { guests: 149 }, timeslots: [{ status, start_time: '10:00', end_time: '13:30', A: open, start_date: 1000000, end_date: 1000000 + 210 * 60 }], stock: { A: open } }])) } } });

test('public booking page rate check: open seats for the whole party make it bookable, with the length from the departure times', () => {
  const r = so.readCheckfrontRate(rateAnswer([['20261205', 'U', 0], ['20261206', 'A', 12], ['20261207', 'A', 5]]), { param: 'guests', party: 8 });
  assert.equal(r.ok, true); assert.equal(r.minParty, 8); assert.equal(r.fullPaymentDue, true);
  assert.deepEqual(r.options.map((o) => o.available), [false, true, false]); // 5 open seats cannot take a party of 8
  assert.equal(r.options[1].durationMinutes, 210); assert.equal(r.options[1].amount, 149);
  const q = so.decide(offer(), { 'checkfront-public': { ok: true, amount: 149, currency: 'CAD', minParty: 8, options: r.options } }, null, NOW);
  assert.equal(q.status, 'bookable'); assert.equal(q.amount, 149); assert.equal(q.duration_minutes, 210); assert.equal(q.min_party, 8);
});

test('public booking page rate check: nothing open in the window stays an advertised rate and says so; a chosen date reads sold out', () => {
  const r = so.readCheckfrontRate(rateAnswer([['20261205', 'U', 0], ['20261206', 'U', 0]]), { param: 'guests', party: 8 });
  const reading = { 'operator-page': { ok: true, amount: 149, durationMinutes: 210, minParty: 8 }, 'checkfront-public': { ok: true, amount: 149, currency: 'CAD', minParty: 8, options: r.options } };
  const q = so.decide(offer(), reading, null, NOW);
  assert.equal(q.status, 'advertised'); assert.equal(q.no_open_days, true); assert.equal(q.amount, 149); assert.equal(q.min_party, 8);
  assert.equal(so.decide(offer(), reading, null, NOW, { dated: true }).status, 'sold_out');
  const split = so.decide(offer(), { ...reading, 'operator-page': { ok: true, amount: 139 } }, null, NOW);
  assert.equal(split.status, 'check');
});

test('full flow through the public booking page: the place page says no departures are open online, and a date check answers sold out', async () => {
  const inv = JSON.stringify({ inventory: `<div id="cf-item-data-515" class="cf-item-data"><strong aria-label='Price: $149'>\n $149.00<span class='cf-currency cf-currencydisplay-currency'>CAD</span></strong></div>` });
  const item = `<option value='514' class='x' data-param-rules='{&quot;guests&quot;:{&quot;MIN&quot;:&quot;8&quot;,&quot;MAX&quot;:&quot;24&quot;}}'>10 AM Public Wine Tour`;
  const html = '<p>This public wine tour features 3 wineries. $149 per person Duration: 3.5 hours</p>';
  const posts = [];
  const fetchFn = async (url, opts) => { if (opts.method === 'POST') posts.push(String(opts.body)); return { ok: true, text: async () => (/call=rate/.test(url) ? rateAnswer([['20261205', 'U', 0]]) : /inventory/.test(url) ? inv : /reserve\/item/.test(url) ? item : html) }; };
  const o = offer({ min_party: 8 }); o.evidence[1] = { type: 'checkfront-public', host: 'book.example', item_id: 515, variants: [514, 512], param: 'guests' };
  const { api } = make({ offers: { 7: o }, fetchFn });
  const q = await api.refreshOne(7);
  assert.equal(q.status, 'advertised'); assert.equal(q.no_open_days, true); assert.equal(posts.length, 2); assert.match(posts[0], /children=514&item_id=514&start_date=2026-12-01&end_date=2026-12-31&qty=8/);
  assert.match(api.detailsHtml(7, false), /None open to book online in the next 30 days/);
  assert.match(api.detailsHtml(7, false), /data-offer-check="7"/);
  assert.equal((await api.quoteFor(7, { date: '2026-12-05', party: 8 })).status, 'sold_out');
});
