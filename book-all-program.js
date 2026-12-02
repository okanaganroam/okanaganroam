'use strict';
// Book All program checklist (2026-12-01): the steps to one-button booking with commission on both sites, then the
// Banker. Steps live in data/book-all-program.json; Done taps are kept in book_all_done. Shown on the dashboard home
// (Okanagan Roam, covers both sites) under the to-do list.
const fs = require('fs');
const path = require('path');
const { esc } = require('./dashboard-layout');

const FILE = path.join(__dirname, 'data', 'book-all-program.json');
const NOTES = path.join(__dirname, 'data', 'book-all-notes.json');
const ID = /^[a-z0-9-]{1,40}$/;
const SITES = { both: 'Both sites', ok: 'Okanagan', wr: 'Whistler' };
const WHO = { you: 'You', claude: 'Ask Claude' };

function load(file = FILE) {
  try {
    const p = JSON.parse(fs.readFileSync(file, 'utf8'));
    const phases = (Array.isArray(p.phases) ? p.phases : []).filter((x) => x && ID.test(x.id) && x.title && Array.isArray(x.items))
      .map((x) => ({ ...x, items: x.items.filter((i) => i && ID.test(i.id) && i.title).map((i) => ({ ...i, key: `${x.id}.${i.id}` })) }));
    return { title: p.title || 'Book All program', goal: p.goal || '', phases };
  } catch (e) { return { title: 'Book All program', goal: '', phases: [] }; }
}
// Plain-language notes (2026-12-01, Dayton: "super easy for me to know and learn"): a dated log of what happened,
// the words explained, and where each file lives. Newest log entry first.
function loadNotes(file = NOTES) {
  try {
    const n = JSON.parse(fs.readFileSync(file, 'utf8'));
    const ok = (a, ...keys) => (Array.isArray(a) ? a : []).filter((x) => x && keys.every((k) => typeof x[k] === 'string' && x[k]));
    return { log: ok(n.log, 'date', 'title', 'body').sort((a, b) => b.date.localeCompare(a.date)), learn: ok(n.learn, 'word', 'means'), files: ok(n.files, 'name', 'where') };
  } catch (e) { return { log: [], learn: [], files: [] }; }
}
function notesHtml(n = loadNotes()) {
  const nice = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const parts = [];
  if (n.log.length) parts.push(`<details open><summary><span>What's happened so far</span><small>${n.log.length} notes</small></summary><ul>${n.log.map((x) => `<li><div><p style="margin:0"><span class="bap-tag bap-site">${esc(nice(x.date))}</span><b>${esc(x.title)}</b></p><p class="bap-how">${esc(x.body)}</p></div></li>`).join('')}</ul></details>`);
  if (n.learn.length) parts.push(`<details><summary><span>Learn the words</span><small>${n.learn.length}</small></summary><ul>${n.learn.map((x) => `<li><div><p style="margin:0"><b>${esc(x.word)}</b></p><p class="bap-how">${esc(x.means)}</p></div></li>`).join('')}</ul></details>`);
  if (n.files.length) parts.push(`<details><summary><span>Where things are</span><small>${n.files.length}</small></summary><ul>${n.files.map((x) => `<li><div><p style="margin:0"><b>${esc(x.name)}</b></p><p class="bap-how">${esc(x.where)}</p></div></li>`).join('')}</ul></details>`);
  return parts.length ? `<h4 style="margin:16px 0 0">Notes</h4>${parts.join('')}` : '';
}
function ensure(db) { db.exec('CREATE TABLE IF NOT EXISTS book_all_done (id TEXT PRIMARY KEY, done_at TEXT NOT NULL)'); }
function doneMap(db) {
  try { ensure(db); return new Map(db.prepare('SELECT id, done_at FROM book_all_done').all().map((r) => [r.id, r.done_at])); } catch (e) { return new Map(); }
}
function setDone(db, key, done, now = new Date()) {
  if (!load().phases.some((p) => p.items.some((i) => i.key === key))) return false;
  ensure(db);
  if (done) db.prepare('INSERT INTO book_all_done (id, done_at) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET done_at = excluded.done_at').run(key, now.toISOString());
  else db.prepare('DELETE FROM book_all_done WHERE id = ?').run(key);
  return true;
}
// Each phase with its progress; the first unfinished phase is the current one (shown open).
function progress(db, program = load()) {
  const done = doneMap(db);
  const phases = program.phases.map((p) => {
    const items = p.items.map((i) => ({ ...i, done: done.has(i.key), doneAt: done.get(i.key) || null }));
    return { ...p, items, count: items.filter((i) => i.done).length, total: items.length };
  });
  const current = phases.find((p) => p.count < p.total) || null;
  const all = phases.reduce((n, p) => n + p.total, 0), finished = phases.reduce((n, p) => n + p.count, 0);
  return { ...program, phases, current: current && current.id, all, finished };
}

const CSS = `<style>
.bap .bap-bar{height:8px;border-radius:999px;background:rgba(127,127,127,.18);overflow:hidden;margin:6px 0 2px}
.bap .bap-bar span{display:block;height:100%;background:#1f7a4d}
.bap details{border-top:1px solid rgba(127,127,127,.2);padding:8px 0}
.bap summary{cursor:pointer;font-weight:600;display:flex;justify-content:space-between;gap:8px}
.bap summary small{font-weight:400;opacity:.75;white-space:nowrap}
.bap ul{list-style:none;margin:4px 0 0;padding:0}
.bap li{display:flex;gap:12px;justify-content:space-between;align-items:flex-start;padding:8px 0;border-top:1px dashed rgba(127,127,127,.18)}
.bap li.done .bap-title{text-decoration:line-through;opacity:.6}
.bap .bap-how{margin:3px 0 0;font-size:14px;opacity:.85}
.bap .bap-tag{display:inline-block;font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;margin-right:4px;vertical-align:1px}
.bap .bap-you{background:#fde7c4;color:#7a4b00}.bap .bap-claude{background:#dbe8ff;color:#123e8a}.bap .bap-site{background:rgba(127,127,127,.15)}
.bap button{padding:5px 12px;cursor:pointer;white-space:nowrap}
</style>`;

function itemHtml(i) {
  const tags = `<span class="bap-tag bap-${i.who === 'claude' ? 'claude' : 'you'}">${WHO[i.who] || WHO.you}</span><span class="bap-tag bap-site">${SITES[i.site] || SITES.both}</span>`;
  const how = i.how ? `<p class="bap-how">${esc(i.how)}</p>` : '';
  const say = i.say && !i.done ? `<p class="bap-how">Say: <q>${esc(i.say)}</q></p>` : '';
  const action = i.done ? 'undo' : 'done';
  return `<li class="${i.done ? 'done' : ''}"><div><p style="margin:0">${tags}<b class="bap-title">${esc(i.title)}</b></p>${how}${say}</div>`
    + `<form method="post" action="/admin/dashboard/book-all/${encodeURIComponent(i.key)}/${action}"><button type="submit">${i.done ? 'Undo' : 'Done'}</button></form></li>`;
}
function cardHtml(db) {
  const p = progress(db);
  if (!p.phases.length) return '';
  const pct = p.all ? Math.round((100 * p.finished) / p.all) : 0;
  const phases = p.phases.map((ph) => `<details${ph.id === p.current ? ' open' : ''}><summary><span>${esc(ph.title)}</span><small>${ph.count} of ${ph.total}${ph.count === ph.total ? ' ✓' : ''}</small></summary><ul>${ph.items.map(itemHtml).join('')}</ul></details>`).join('');
  return `${CSS}<div class="card bap"><h3>${esc(p.title)}</h3><p class="bap-how">${esc(p.goal)}</p><div class="bap-bar" role="img" aria-label="${pct}% done"><span style="width:${pct}%"></span></div><p class="bap-how">${p.finished} of ${p.all} steps done</p>${phases}${notesHtml()}</div>`;
}

module.exports = { load, loadNotes, notesHtml, progress, setDone, cardHtml, doneMap };
