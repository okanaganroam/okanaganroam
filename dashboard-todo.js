'use strict';
// Dayton's to-do list (2026-11-29): the dated jobs that need him (a command to run, a phone call, a yes) or that he asks
// Claude to start. The list lives in data/dashboard-todo.json; "Done" taps are kept in dashboard_todo_done.
// Shown at the top of the dashboard home (Okanagan Roam, covers both sites) and in the Monday email.
const fs = require('fs');
const path = require('path');
const { esc } = require('./dashboard-layout');

const FILE = path.join(__dirname, 'data', 'dashboard-todo.json');
const ABS = 'https://okanaganroam.com';

function pacificDate(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Vancouver', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
function addDays(ymd, n) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function niceDate(ymd) {
  return new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
}

const YMD = /^\d{4}-\d{2}-\d{2}$/;
// A row is one dated job ({due}) or a repeating one ({repeat: 'weekly' | 'monthly', start, until?}; 2026-11-30, Dayton:
// "a reminder ... when we should do the next research"). A monthly start day is 1 to 28 so every month has it.
const isRepeat = (r) => ['weekly', 'monthly'].includes(r.repeat) && YMD.test(r.start || '') && (r.repeat !== 'monthly' || Number(r.start.slice(8)) <= 28) && (!r.until || YMD.test(r.until));
function loadItems(file = FILE) {
  try {
    const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
    return (Array.isArray(rows) ? rows : []).filter((r) => r && typeof r.id === 'string' && /^[A-Za-z0-9_-]{1,60}$/.test(r.id) && r.title && (YMD.test(r.due || '') || isRepeat(r)));
  } catch (e) { return []; }
}
function addMonths(ymd, n) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
}
// The dates a repeating row falls on, up to (and including) the date `upTo`.
function occurrences(r, upTo) {
  const out = [];
  const end = r.until && r.until < upTo ? r.until : upTo;
  for (let i = 0, d = r.start; d <= end && i < 600; i++, d = r.repeat === 'weekly' ? addDays(r.start, 7 * i) : addMonths(r.start, i)) if (i > 0 || d === r.start) out.push(d);
  return [...new Set(out)];
}
// Each row as the jobs to show: a dated row as itself; a repeating row as ONE job: its latest date so far if not done
// (late ones don't pile up), else its next date. Ids are "<row id>@<date>" so each time is ticked off on its own.
function expand(rows, today, done) {
  const out = [];
  for (const r of rows) {
    if (!isRepeat(r)) { out.push(r); continue; }
    const dates = occurrences(r, addDays(today, 400));
    const past = dates.filter((d) => d <= today), next = dates.find((d) => d > today);
    const last = past[past.length - 1];
    const pick = last && !done.has(`${r.id}@${last}`) ? last : next;
    for (const d of dates) if (done.has(`${r.id}@${d}`)) out.push({ ...r, id: `${r.id}@${d}`, due: d });
    if (pick) out.push({ ...r, id: `${r.id}@${pick}`, due: pick });
  }
  return out;
}

function doneMap(db) {
  try { return new Map(db.prepare('SELECT id, done_at FROM dashboard_todo_done').all().map((r) => [r.id, r.done_at])); } catch (e) { return new Map(); }
}

function setDone(db, id, done, now = new Date()) {
  const [base, date] = String(id).split('@');
  const row = loadItems().find((r) => r.id === base);
  if (!row || (isRepeat(row) ? !(date && occurrences(row, date).includes(date)) : date !== undefined)) return false;
  if (done) db.prepare('INSERT INTO dashboard_todo_done (id, done_at) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET done_at = excluded.done_at').run(id, now.toISOString());
  else db.prepare('DELETE FROM dashboard_todo_done WHERE id = ?').run(id);
  return true;
}

// Groups: due (today or late), this week (next 7 days), later, done in the last 14 days.
function groups(db, { now = new Date(), items = loadItems() } = {}) {
  const today = pacificDate(now);
  const week = addDays(today, 7);
  const done = doneMap(db);
  items = expand(items, today, done);
  const recent = new Date(now.getTime() - 14 * 86400000).toISOString();
  const open = items.filter((r) => !done.has(r.id)).sort((a, b) => a.due.localeCompare(b.due));
  return {
    today,
    due: open.filter((r) => r.due <= today),
    week: open.filter((r) => r.due > today && r.due <= week),
    later: open.filter((r) => r.due > week),
    done: items.filter((r) => done.has(r.id) && done.get(r.id) >= recent).sort((a, b) => done.get(b.id).localeCompare(done.get(a.id))),
  };
}

const WHO = { you: 'You', claude: 'Ask Claude' };
function itemHtml(r, today, { button = 'done' } = {}) {
  const every = isRepeat(r) ? ` <span class="todo-date">(${r.repeat === 'weekly' ? 'every week' : 'every month'})</span>` : '';
  const late = r.due < today ? ` <span class="todo-late">was due ${esc(niceDate(r.due))}</span>` : '';
  const who = `<span class="todo-who todo-${r.who === 'claude' ? 'claude' : 'you'}">${WHO[r.who] || WHO.you}</span>`;
  const how = r.how ? `<p class="todo-how">${esc(r.how)}</p>` : '';
  const say = r.say ? `<p class="todo-how">Say: <q>${esc(r.say)}</q></p>` : '';
  const cmd = r.command ? `<pre class="todo-cmd">${esc(r.command)}</pre>` : '';
  const action = button === 'done' ? 'done' : 'undo';
  const form = `<form method="post" action="/admin/dashboard/todo/${r.id.split('@').map(encodeURIComponent).join('@')}/${action}"><button type="submit" class="${action === 'done' ? 'todo-btn' : 'todo-undo'}">${action === 'done' ? 'Done' : 'Undo'}</button></form>`;
  return `<li class="todo-item"><div class="todo-main"><p class="todo-title">${who} <b>${esc(r.title)}</b>${every} ${late || `<span class="todo-date">${esc(niceDate(r.due))}</span>`}</p>${how}${say}${cmd}</div>${form}</li>`;
}

const CSS = `<style>
.dtodo .todo-list{list-style:none;margin:6px 0 12px;padding:0}
.dtodo .todo-item{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;padding:10px 0;border-top:1px solid rgba(127,127,127,.2)}
.dtodo .todo-main{min-width:0;flex:1}
.dtodo .todo-title{margin:0}
.dtodo .todo-how{margin:4px 0 0;font-size:14px;opacity:.85}
.dtodo .todo-cmd{margin:6px 0 0;padding:8px;border-radius:6px;background:rgba(127,127,127,.12);font-size:12px;white-space:pre-wrap;word-break:break-all}
.dtodo .todo-who{display:inline-block;font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;margin-right:4px;vertical-align:1px}
.dtodo .todo-you{background:#fde7c4;color:#7a4b00}
.dtodo .todo-claude{background:#dbe8ff;color:#123e8a}
.dtodo .todo-date{font-size:13px;opacity:.7;white-space:nowrap}
.dtodo .todo-late{font-size:13px;color:#b42318;font-weight:600;white-space:nowrap}
.dtodo .todo-btn{padding:6px 14px;font-weight:600;cursor:pointer}
.dtodo .todo-undo{padding:4px 10px;font-size:13px;cursor:pointer}
.dtodo h4{margin:16px 0 0}
.dtodo details summary{cursor:pointer;margin-top:10px;font-weight:600}
</style>`;

function cardHtml(db, opts = {}) {
  const g = groups(db, opts);
  const list = (rows, button) => `<ul class="todo-list">${rows.map((r) => itemHtml(r, g.today, { button })).join('')}</ul>`;
  const parts = [CSS, '<div class="card dtodo"><h3>Your to-do list</h3>'];
  parts.push('<h4>Today</h4>');
  parts.push(g.due.length ? list(g.due) : '<p class="todo-how">Nothing due today.</p>');
  if (g.week.length) parts.push('<h4>Next 7 days</h4>', list(g.week));
  if (g.later.length) parts.push(`<details><summary>Later (${g.later.length})</summary>${list(g.later)}</details>`);
  if (g.done.length) parts.push(`<details><summary>Done lately (${g.done.length})</summary>${list(g.done, 'undo')}</details>`);
  parts.push('</div>');
  return parts.join('');
}

// Monday email lines: what is late or due in the next 7 days.
function emailRows(db, opts = {}) {
  const g = groups(db, opts);
  return g.due.concat(g.week).map((r) => ({ when: r.due < g.today ? `late (was ${niceDate(r.due)})` : niceDate(r.due), who: WHO[r.who] || WHO.you, title: r.title }));
}
function emailText(db, opts = {}) {
  const rows = emailRows(db, opts);
  if (!rows.length) return '';
  return ['', 'YOUR TO-DO THIS WEEK', ...rows.map((r) => `  ${r.when}: ${r.who}: ${r.title}`), `  Tick them off at ${ABS}/admin/dashboard`, ''].join('\n');
}
function emailHtml(db, opts = {}) {
  const rows = emailRows(db, opts);
  if (!rows.length) return '';
  return `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;max-width:640px;margin:16px auto 0;color:#1c1c1c;font-size:14px"><h2 style="margin:0 0 6px">Your to-do this week</h2><table style="border-collapse:collapse;width:100%">${rows.map((r) => `<tr><td style="padding:3px 8px 3px 0;border-bottom:1px solid #eee;white-space:nowrap">${esc(r.when)}</td><td style="padding:3px 8px 3px 0;border-bottom:1px solid #eee;white-space:nowrap">${esc(r.who)}</td><td style="padding:3px 0;border-bottom:1px solid #eee">${esc(r.title)}</td></tr>`).join('')}</table><p><a href="${ABS}/admin/dashboard">Tick them off on the dashboard</a></p></div>`;
}

module.exports = { cardHtml, emailText, emailHtml, groups, setDone, loadItems, pacificDate, isRepeat, occurrences, expand };
