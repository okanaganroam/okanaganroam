'use strict';
require('../test-network-guard').install(); // no real network or email from tests
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { DatabaseSync } = require('node:sqlite');
const pa = require('../portal-activity');
const siteEvents = require('../site-events');
const { renderPortalPage } = require('../portal-activity-page');

const NOW = new Date('2026-11-05T20:00:00Z');
const req = (ua = 'Mozilla/5.0 (iPhone) Safari', cookie = '', lang = 'en-CA') => ({ headers: { 'user-agent': ua, cookie, ...(lang ? { 'accept-language': lang } : {}) } });
const memDb = () => { const d = new DatabaseSync(':memory:'); d.exec('CREATE TABLE site_event_counts (day TEXT NOT NULL, name TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, name))'); return d; };
function answer(c, r, method, path, code, ip = '5.5.5.5') {
  const res = new EventEmitter(); res.statusCode = code;
  c.watch(r, res, method, path, ip); res.emit('finish');
}

test('classify: every portal page and action maps to one step, anything else to none', () => {
  const cases = [
    ['GET', '/owner/login', 'login_page_view'], ['POST', '/owner/login', 'login'], ['GET', '/fr/owner/login', 'login_page_view'],
    ['GET', '/owner/forgot', 'forgot_page_view'], ['POST', '/owner/forgot', 'forgot_submit'],
    ['GET', '/owner/reset/abc123', 'reset_page_view'], ['POST', '/owner/reset/abc123', 'reset_submit'],
    ['GET', '/owner/link', 'new_link_page_view'], ['POST', '/owner/link', 'new_link_submit'],
    ['GET', '/owner/account', 'account_view'], ['GET', '/owner/account/settings', 'settings_view'],
    ['GET', '/owner/account/venue/12', 'edit_page_view'], ['POST', '/owner/account/venue/12/changes', 'edit_save'],
    ['POST', '/owner/account/venue/12/photos', 'photo_upload'], ['POST', '/owner/account/venue/12/photos/3/main', 'photo_edit'],
    ['POST', '/owner/account/venue/12/photo-position', 'photo_edit'], ['POST', '/owner/account/venue/12/video/start', 'video'],
    ['POST', '/owner/account/venue/12/events', 'event_submit'], ['POST', '/owner/account/venue/12/events/4/cancel', 'event_cancel'],
    ['GET', '/owner/account/venue/12/menu', 'menu_page_view'], ['POST', '/owner/account/venue/12/menu/save', 'menu_edit'],
    ['POST', '/owner/account/password', 'settings_change'], ['POST', '/owner/account/venue/12/logins/3/remove', 'access_change'],
    ['POST', '/owner/logout', 'logout'], ['POST', '/owner/help', 'help_message'],
    ['GET', '/owner/Tok-en_1', 'edit_link_view'], ['POST', '/owner/Tok-en_1/changes', 'edit_link_send'], ['POST', '/owner/Tok-en_1/account', 'create_login'],
    ['GET', '/claim/kelowna/breweries/copper-brewing-co', 'claim_page_view'], ['POST', '/api/claims', 'claim_submit'],
    ['GET', '/owner/logout', null], ['GET', '/kelowna', null], ['DELETE', '/owner/login', null],
  ];
  for (const [m, p, want] of cases) assert.equal(pa.classify(m, p), want, `${m} ${p}`);
  for (const [m, p] of cases) { const k = pa.classify(m, p); if (k && k !== 'login') assert.ok(pa.STEP_KEYS.has(k), k); }
});

test('server steps are counted when answered: success, failure, sign-in outcomes; bots, internal and errors on views are not', () => {
  const db = memDb(); const c = pa.createPortalCounter(db);
  answer(c, req(), 'GET', '/owner/login', 200);
  answer(c, req(), 'POST', '/owner/login', 200);
  answer(c, req(), 'POST', '/owner/login', 401);
  answer(c, req(), 'POST', '/owner/login', 401);
  answer(c, req(), 'POST', '/owner/login', 429);
  answer(c, req(), 'POST', '/owner/account/venue/9/changes', 200);
  answer(c, req(), 'POST', '/owner/account/venue/9/changes', 400);
  answer(c, req(), 'GET', '/owner/account', 302);
  answer(c, req('Googlebot/2.1'), 'GET', '/owner/login', 200);
  answer(c, req(undefined, 'roam_internal=1'), 'GET', '/owner/login', 200);
  const r = c.report(30, new Date()); const by = Object.fromEntries(r.steps.map((s) => [s.key, s])); // the server counts on today's date
  assert.equal(by.login_page_view.n, 1); assert.equal(by.login_success.n, 1); assert.equal(by.login_failed.n, 2); assert.equal(by.login_locked.n, 1);
  assert.equal(by.edit_save.n, 1); assert.equal(by.edit_save.failed, 1); assert.equal(by.account_view.n, 0);
  assert.equal(r.logins_per_day.at(-1).n, 1);
});

test('browser steps come in through /api/site-event names and show in the report; nothing identifying is stored', () => {
  const db = memDb(); const sc = siteEvents.createCounter(db); const c = pa.createPortalCounter(db);
  assert.equal(sc.record(req(), 'portal_login_click_menu', '6.6.6.6', NOW), true);
  assert.equal(sc.record(req(), 'portal_login_click_venue_page', '6.6.6.6', NOW), true);
  assert.equal(sc.record(req(), 'portal_claim_click', '6.6.6.6', NOW), true);
  assert.equal(sc.record(req(), 'portal_login_click_somewhere', '6.6.6.6', NOW), false);
  const r = c.report(7, NOW); const by = Object.fromEntries(r.steps.map((s) => [s.key, s.n]));
  assert.equal(by.portal_login_click_menu, 1); assert.equal(by.portal_claim_click, 1);
  assert.equal(r.login_clicks_per_day.at(-1).n, 2);
  for (const row of db.prepare('SELECT * FROM site_event_counts').all()) assert.deepEqual(Object.keys(row).sort(), ['day', 'n', 'name']);
});

test('page: renders both sites, groups, failures, and a site that is not connected', () => {
  const db = memDb(); const c = pa.createPortalCounter(db);
  answer(c, req(), 'POST', '/owner/login', 401);
  const html = renderPortalPage({ days: 30, sites: [{ key: 'okanagan', name: 'Okanagan Roam', data: c.report(30, NOW) }, { key: 'whistler', name: 'Whistler Roam', error: 'Not connected yet' }] });
  for (const s of ['Business portal', 'Signing in', 'Inside the portal', 'Sign-in failed', 'Not connected yet', 'Okanagan Roam']) assert.ok(html.includes(s), s);
});

test('link scanners are not counted as owners opening claim pages or edit links', () => {
  pa._resetScanMemory();
  const db = memDb(); const c = pa.createPortalCounter(db);
  const count = () => (db.prepare("SELECT n FROM site_event_counts WHERE name = 'portal:claim_page_view'").get() || { n: 0 }).n;
  // No Accept-Language: not a person's browser.
  answer(c, req('Mozilla/5.0 (Windows NT 10.0) Chrome/140', '', ''), 'GET', '/claim/kelowna/cafes/a', 200, '9.9.9.1');
  assert.equal(count(), 0);
  // One link, once a day: a reload, or a second browser opening the same link, is not counted again.
  answer(c, req(), 'GET', '/claim/kelowna/cafes/b', 200, '9.9.9.2');
  answer(c, req(), 'GET', '/claim/kelowna/cafes/b', 200, '9.9.9.2');
  answer(c, req(), 'GET', '/claim/kelowna/cafes/b', 200, '9.9.9.4');
  assert.equal(count(), 1);
  // The same browser walking through a third different venue is a scanner: not counted.
  answer(c, req(), 'GET', '/claim/kelowna/cafes/c', 200, '9.9.9.2');
  assert.equal(count(), 2, 'a second different page is still fine');
  answer(c, req(), 'GET', '/claim/vernon/cafes/d', 200, '9.9.9.2');
  assert.equal(count(), 2, 'the third different page is not counted');
  // Other steps (login page) are never filtered this way.
  answer(c, req('Mozilla/5.0 (Windows NT 10.0) Chrome/140', '', ''), 'GET', '/owner/login', 200, '9.9.9.3');
  assert.equal((db.prepare("SELECT n FROM site_event_counts WHERE name = 'portal:login_page_view'").get() || { n: 0 }).n, 1);
});

test('why a step failed (2026-11-14): a fixed code from the status and the flagged field names, counted next to the failed total, shown on the page', () => {
  assert.equal(pa.whyCode(401, { ok: false, error: 'typed text is never used' }), 'wrong_email_or_password');
  assert.equal(pa.whyCode(400, { ok: false, errors: { contact_name: 'Please add your name', event_date: 'x' } }), 'form_problem:contact_name+event_date');
  assert.equal(pa.whyCode(400, { errors: { 'Bad Key!': 'x' } }), 'form_problem');
  assert.equal(pa.whyCode(502, null), 'server_error');
  assert.equal(pa.whyCode(418, null), 'status_418');
  assert.equal(pa.safeWhy('form_problem:contact_name+event_date'), 'form_problem:contact_name+event_date');
  assert.equal(pa.safeWhy('someone@example.com'), 'other');
  const db = memDb(); const c = pa.createPortalCounter(db);
  const fail = (path, code, why) => { const res = new EventEmitter(); res.statusCode = code; if (why) res.portalWhy = why; c.watch(req(), res, 'POST', path, '6.6.6.6'); res.emit('finish'); };
  fail('/owner/login', 401, 'wrong_email_or_password');
  fail('/owner/login', 401); // no helper ran: the status alone gives the code
  fail('/owner/Tok-en_1/events', 400, 'form_problem:contact_name');
  fail('/owner/Tok-en_1/events', 400, 'form_problem:contact_name');
  fail('/owner/Tok-en_1/events', 400, 'sneaky text with spaces and a@b.com');
  const r = c.report(30, NOW);
  const by = Object.fromEntries(r.steps.map((s) => [s.key, s]));
  assert.equal(by.login_failed.n, 2);
  assert.deepEqual(by.login_failed.why, [{ why: 'wrong_email_or_password', n: 2 }]);
  assert.equal(by.event_submit.failed, 3);
  assert.deepEqual(by.event_submit.why, [{ why: 'form_problem:contact_name', n: 2 }, { why: 'other', n: 1 }]);
  const html = renderPortalPage({ days: 30, sites: [{ name: 'Okanagan Roam', data: r }] });
  assert.match(html, /wrong email or password ×2/);
  assert.match(html, /a form field needed fixing \(contact name\) ×2/);
  assert.doesNotMatch(html, /sneaky|a@b\.com/);
});

test('reset and new-link form posts without Accept-Language (scripts, not the page) are not counted (2026-11-22)', () => {
  const db = memDb(); const c = pa.createPortalCounter(db);
  const n = (name) => (db.prepare('SELECT SUM(n) AS n FROM site_event_counts WHERE name = ?').get(name).n || 0);
  answer(c, req(undefined, '', ''), 'POST', '/owner/forgot', 200, '7.7.7.1');
  answer(c, req(undefined, '', ''), 'POST', '/fr/owner/link', 200, '7.7.7.2');
  assert.equal(n('portal:forgot_submit'), 0, 'a scripted reset post is not counted');
  assert.equal(n('portal:new_link_submit'), 0, 'a scripted new-link post is not counted');
  answer(c, req(), 'POST', '/owner/forgot', 200, '7.7.7.3');
  answer(c, req(), 'POST', '/owner/link', 200, '7.7.7.4');
  assert.equal(n('portal:forgot_submit'), 1, 'a post from the page is counted');
  assert.equal(n('portal:new_link_submit'), 1);
  // Other posts are unchanged: sign-in without Accept-Language still counts.
  answer(c, req(undefined, '', ''), 'POST', '/owner/login', 401, '7.7.7.5');
  assert.equal(n('portal:login_failed'), 1);
});

test('page (2026-11-23): Complete & Verified count and the almost-there list with what is missing', () => {
  const db = memDb(); const c = pa.createPortalCounter(db);
  const completeness = { managed: 9, verified: 2, paused: 1, near_max: 5,
    verified_list: [{ name: 'Origin Wines', url: '/naramata/wineries/origin-wines', type: 'winery' }],
    near: [{ id: 7, name: 'Cafe & Co', url: '/kelowna/cafes/cafe-co', type: 'cafe', pct: 92, left: 2, missing: ['Add your hours', 'Link to your menu, or snap a photo of it'], has_login: true, has_email: false }] };
  const html = renderPortalPage({ days: 30, sites: [{ key: 'okanagan', name: 'Okanagan Roam', data: { ...c.report(30, NOW), completeness } }, { key: 'whistler', name: 'Whistler Roam', data: c.report(30, NOW) }] });
  for (const s of ['Complete &amp; Verified', 'Almost there', '92%', 'Add your hours', 'Link to your menu', 'has a login', 'https://okanaganroam.com/naramata/wineries/origin-wines', 'Cafe &amp; Co', 'doesn’t send the Complete &amp; Verified numbers yet']) assert.ok(html.includes(s), s);
});
