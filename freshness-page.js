'use strict';
// Owner dashboard: how fresh the hours, happy hours and event dates are. Read only (see freshness-data.js).
const { layout, askFor } = require('./dashboard-layout');
const { esc, num, stat, table } = require('./dashboard-page');

const LABEL = { never: 'Never checked', over180: 'Over 180 days', over90: 'Over 90 days', over30: 'Over 30 days', fresh: 'Last 30 days' };
const age = (n, band) => (band === 'never' || n == null ? '<span class="warn">never</span>' : `${num(n)} days`);
const bandTag = (band) => (band === 'fresh' || band === 'never' ? '' : `<small>${esc(LABEL[band].toLowerCase())}</small>`);

// 'west-kelowna' -> 'West Kelowna'
const town = (r) => String(r || '').split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

function bandStats(b) {
  return ['never', 'over180', 'over90', 'over30', 'fresh'].map((k) => stat(b[k], LABEL[k])).join('');
}

function siteCard(g) {
  if (g.error || !g.data) return `<section class="col"><h2>${esc(g.name)}</h2><p class="warn">${esc(g.error || 'No data.')}</p></section>`;
  const d = g.data; const v = d.venues; const e = d.events;
  let html = `<section class="col"><h2>${esc(g.name)} <small>as of ${esc(d.today)}</small></h2><div class="card">`;
  if (!v) html += `<p class="warn">${esc(d.venues_error || 'No listing data.')}</p>`;
  else {
    html += `<h4>Hours: how long since each listing was last checked <small>${num(v.total)} listings with hours</small></h4>
      <div class="stats">${bandStats(v.bands)}</div>
      <p>${num(v.open_now_blocked)} food and drink places are past the ${num(d.open_now_days)}-day Open Now window, so the map shows “hours not verified” for them. ${num(v.owner_managed)} listings are managed by the business itself and are not listed here.</p>
      <h4>Happy hours <small>listings with a happy hour</small></h4><div class="stats">${bandStats(v.happy_bands)}</div>
      <h4>Check these first <small>most visited first: ${esc(d.ranked_by)}; showing ${num(v.list.length)} of ${num(v.needs_check)}</small></h4>
      ${table(['Listing', 'Views', 'Clicks', 'Hours checked', 'Happy hour checked', 'Note'], v.list.map((r) => [
    `<a href="/admin/dashboard/business?q=${encodeURIComponent(r.name)}&site=${esc(g.key)}&id=${r.id}">${esc(r.name)}</a> <small>${esc(town(r.region))}</small>`, num(r.views), num(r.clicks),
    `${age(r.hours_age, r.hours_band)} ${bandTag(r.hours_band)}`, r.happy_band ? `${age(r.happy_age, r.happy_band)} ${bandTag(r.happy_band)}` : '–',
    r.open_now_blocked ? 'Open Now not showing' : ''])) }`;
  }
  html += '<h4>Could not confirm <small>looked and found nothing</small></h4><p class="empty">Not recorded yet: nothing on the site stores a “looked but couldn’t confirm” result, so this list cannot be built. Research findings arrive in the Review inbox instead.</p>';
  if (!e) html += '<h4>Events</h4><p class="empty">No event data.</p>';
  else {
    html += `<h4>Upcoming events with no recent date check <small>${num(e.unconfirmed_count)} of ${num(e.upcoming)} upcoming; “checked” older than ${num(e.stale_days)} days counts</small></h4>
      ${table(['Event', 'Next date', 'Date last checked', 'Confidence'], e.unconfirmed.map((r) => [esc(r.name) + ` <small>${esc(town(r.region))}</small>`, r.on_now ? `On now, until ${esc(r.until)}` : esc(r.next_day), r.checked_age == null ? '<span class="warn">never</span>' : `${num(r.checked_age)} days ago`, esc(r.confidence || '–')]))}
      <h4>Events whose date has passed <small>${num(e.passed_count)} still marked “scheduled”</small></h4>
      ${table(['Event', 'Ended', 'Days ago'], e.passed.map((r) => [esc(r.name) + ` <small>${esc(town(r.region))}</small>`, esc(r.ended), num(r.days_ago)]))}`;
  }
  return `${html}</div></section>`;
}

function renderFreshnessPage({ sites = [] }) {
  return layout({ active: 'freshness', title: 'Freshness', ask: askFor('freshness'),
    tells: 'How long it has been since each listing’s hours and happy hour were last checked, and which upcoming events have no recent date check or have already ended.',
    use: 'Start at the top of “Check these first”: those are the busiest listings with the oldest checks. Nothing here changes a listing; send the names to research, or leave businesses that manage their own listing alone.',
    body: sites.map(siteCard).join('') });
}

module.exports = { renderFreshnessPage };
