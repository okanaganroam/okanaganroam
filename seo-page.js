'use strict';
// Owner dashboard: the SEO page (2026-11-30). One place for the plan, the Jan 31 goals, what Google shows now, what we
// changed and when to judge it, and plain-word help. The plan itself lives in data/seo-plan.json (edit it, not this file).
const fs = require('fs');
const path = require('path');
const { layout, askFor } = require('./dashboard-layout');
const { esc, num, bars, stat, table } = require('./dashboard-page');
const { goalsCard } = require('./whats-changed-page');

function loadPlan(file = path.join(__dirname, 'data', 'seo-plan.json')) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; }
}
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(String(s)) ? `${MONTHS[Number(s.slice(5, 7)) - 1]} ${Number(s.slice(8, 10))}` : esc(s));
const DAY = 86400000;
const daysBetween = (a, b) => Math.round((new Date(`${b}T12:00:00Z`) - new Date(`${a}T12:00:00Z`)) / DAY);
const todayIso = (now) => now.toISOString().slice(0, 10);

// Pure. A change is "ready to judge" once its judge date has come, "waiting" before, "held" while it is not live yet.
function changeStatus(c, now = new Date()) {
  const left = daysBetween(todayIso(now), c.judge);
  if (c.verdict) return { chip: '', label: c.verdict };
  if (c.state === 'held') return { chip: '', label: `Held. Judge ${day(c.judge)}` };
  if (left <= 0) return { chip: 'up', label: 'Ready to judge' };
  return { chip: '', label: `Judge ${day(c.judge)} (${left} day${left === 1 ? '' : 's'})` };
}

function googleCard(sc) {
  if (!sc) return '<p class="empty">Search Console is not connected, so the Google numbers are blank. The steps are on the “How people find us” page.</p>';
  if (sc.error) return `<p class="warn">${esc(sc.error)}</p>`;
  const t = sc.trends;
  if (!t) return '<p class="empty">No Google numbers yet.</p>';
  const c = t.current; const p = t.previous;
  const pct = (a, b) => (b ? `${a >= b ? '+' : ''}${Math.round(((a - b) / b) * 100)}% (was ${num(b)})` : '');
  return `<div class="stats">${stat(c.clicks, 'clicks from Google', pct(c.clicks, p.clicks))}${stat(c.impressions, 'times shown in Google', pct(c.impressions, p.impressions))}</div>
    ${bars(t.daily.map((d) => ({ day: d.day, n: d.impressions })), 'Times shown in Google per day')}
    <p class="empty">${esc(c.start)} to ${esc(c.end)} against the ${num(t.daily.length)} days before. Google’s numbers run about two days behind. Words and pages are on <a href="/admin/dashboard/search">How people find us</a>.</p>`;
}

function renderSeoPage({ goals = null, sc = null, plan = loadPlan(), now = new Date() } = {}) {
  const p = plan || { rules: [], changes: [], roadmap: [], tools: [], glossary: [], indexing: null };
  const idx = p.indexing;
  const body = `
    <div class="card"><h3>Where we are</h3><p>${esc(p.where_we_are || '')}</p></div>
    ${goalsCard(goals)}
    <h2 class="sec">What Google shows now <small>Okanagan Roam</small></h2><div class="card">${googleCard(sc)}
      ${idx ? `<h4>Pages Google has read <small>typed in ${esc(day(idx.as_of))}</small></h4><div class="stats">${stat(idx.indexed, 'on Google')}${stat(idx.waiting, 'found, not read yet')}${stat(idx.sitemap, 'in our sitemap')}</div><p class="empty">${esc(idx.note || '')}</p>` : ''}
    </div>
    <h2 class="sec">What we changed <small>one at a time, so we know what worked</small></h2><div class="card">
      ${table(['Date', 'Site', 'Change', 'Status'], (p.changes || []).map((c) => { const s = changeStatus(c, now); return [esc(day(c.date)), esc(c.site), esc(c.what), `<span class="chip ${s.chip}">${esc(s.label)}</span>`]; }))}
    </div>
    <h2 class="sec">The strategy <small>what we are doing to earn Google’s trust back</small></h2><div class="card">
      ${table(['Step', 'What'], (p.strategy || []).map((x) => [`<b>${esc(x.step)}</b>`, esc(x.what)]))}
      ${(p.not_doing || []).length ? `<h4>What we are not doing</h4><ul>${p.not_doing.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>` : ''}
    </div>
    <h2 class="sec">The plan</h2><div class="card">
      ${table(['When', 'What', 'Who'], (p.roadmap || []).map((r) => [`<b>${esc(r.when)}</b>`, esc(r.what), esc(r.who)]))}
      <h4>The rules we follow <small>so Google doesn’t hit us again</small></h4>
      <ul>${(p.rules || []).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
    </div>
    <h2 class="sec">Your tools</h2><div class="card">
      ${table(['Open', 'What it’s for'], (p.tools || []).map((t) => [`<a href="${esc(t.href)}" target="_blank" rel="noopener">${esc(t.label)} ↗</a>`, esc(t.note)]))}
    </div>
    <h2 class="sec">SEO in plain words</h2><div class="card">
      ${table(['Word', 'What it means'], (p.glossary || []).map((g) => [`<b>${esc(g.word)}</b>`, esc(g.means)]))}
    </div>
    <p class="empty">Plan last updated ${esc(day(p.updated || ''))}. The plan lives in data/seo-plan.json; Claude keeps it current.</p>`;
  return layout({ active: 'seo', title: 'Search (SEO)', ask: askFor('seo'), tells: 'Where we stand in Google, what we changed, and what comes next, in one place.', use: 'Check it after each Search Console read. If a change has “Ready to judge”, tell Claude and we’ll look at it together.', body });
}

module.exports = { renderSeoPage, loadPlan, changeStatus };
