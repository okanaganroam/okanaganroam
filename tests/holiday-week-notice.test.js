'use strict';
// Holiday-week line (2026-12-02): from Dec 23 to Jan 2 a food & drink venue page with no notice of its own gets "Holiday
// hours may differ" (English and French); other days, other kinds of place and "Open on holidays" venues get nothing, and
// the line never counts as an advisory (it must not hide Open now).
require('../test-network-guard').install();
const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('../server.js');

const at = (iso) => new Date(iso + 'T20:00:00Z'); // noon Pacific
const place = (o = {}) => ({ id: 987654, type: 'restaurant', region: 'kelowna', slug: 'holiday-test-bistro', name: 'Holiday Test Bistro', redirect_to: null,
  description: 'A test bistro.', address: '1 Main St, Kelowna, BC', phone: null, website: null, hours: JSON.stringify({ mon: [['11:00', '20:00']] }), ...o });

test('the window is Dec 23 to Jan 2 on the page clock', () => {
  for (const d of ['2026-12-23', '2026-12-25', '2026-12-31', '2027-01-01', '2027-01-02']) assert.equal(app.holidayWeekOn(at(d)), true, d);
  for (const d of ['2026-12-22', '2027-01-03', '2026-12-02', '2027-07-01']) assert.equal(app.holidayWeekOn(at(d)), false, d);
});

test('only food & drink places, never redirected ones', () => {
  assert.match(app.holidayWeekNoteFor(place(), at('2026-12-26')), /Holiday hours may differ/);
  assert.equal(app.holidayWeekNoteFor(place({ type: 'beach' }), at('2026-12-26')), undefined);
  assert.equal(app.holidayWeekNoteFor(place({ redirect_to: 5 }), at('2026-12-26')), undefined);
  assert.equal(app.holidayWeekNoteFor(place(), at('2026-12-10')), undefined);
});

test('the venue page shows the line in English and French in the window, and not outside it', () => {
  const inWin = app.renderVenuePage(place(), [], [], [], { now: at('2026-12-26') });
  assert.match(inWin, /Holiday hours may differ from the usual week\. Call or check the business before you go\./);
  assert.match(inWin, /aria-label="Check before you go"/);
  const out = app.renderVenuePage(place(), [], [], [], { now: at('2026-12-10') });
  assert.doesNotMatch(out, /Holiday hours may differ/);
  const fr = app.renderVenuePage(place(), [], [], [], { now: at('2026-12-26'), lang: 'fr' });
  assert.match(fr, /Les horaires des fêtes peuvent différer/);
});
