#!/usr/bin/env node
'use strict';
// Weekly stale-date scan (2026-12-04): lists every date-bearing item whose date has passed, on the live site, read only.
//   node scripts/stale-date-scan.js [--site okanagan|whistler|both] [--all] [--json] [--local]
// Token: ENRICHMENT_ADMIN_TOKEN (Okanagan) / WHISTLER_ADMIN_TOKEN (Whistler) in the environment, or `source drafts/get-admin-token.sh`
// first (it exports ROAM_TOKEN for the site you name). --local runs against this checkout's own database and data files instead.
// Exit code 1 when something still showing needs a human (so a scheduled run can flag it).
const path = require('path');
const fs = require('fs');
const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const site = opt('site', 'both');
const SITES = { okanagan: { base: 'https://okanaganroam.com', ua: 'okanaganroam-check/1.0', tokenEnv: ['ENRICHMENT_ADMIN_TOKEN', 'ROAM_TOKEN'] },
  whistler: { base: 'https://whistlerroam.com', ua: 'whistlerroam-check/1.0', tokenEnv: ['WHISTLER_ADMIN_TOKEN', 'ROAM_TOKEN'] } };

async function live(key) {
  const s = SITES[key];
  const token = s.tokenEnv.map((n) => process.env[n]).find(Boolean);
  if (!token) throw new Error(`no admin token for ${key} (set ${s.tokenEnv[0]})`);
  const r = await fetch(`${s.base}/api/admin/stale-dates${flag('all') ? '?all=1' : ''}`, { headers: { Authorization: `Bearer ${token}`, 'User-Agent': s.ua } });
  if (!r.ok) throw new Error(`${key}: HTTP ${r.status}`);
  return r.json();
}
function local() {
  const app = require(path.join(__dirname, '..', 'server.js'));
  const db = require(path.join(__dirname, '..', 'db.js'));
  const facts = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', 'outdoor-facts.json'), 'utf8'));
  const rep = app.staleDates.collect(db, { site: 'local', outdoorFacts: facts, dataDir: path.join(__dirname, '..', 'data'), fs, path });
  if (!flag('all')) rep.items = rep.items.filter((i) => !i.auto);
  setTimeout(() => process.exit(process.exitCode || 0), 200);
  return rep;
}
function print(rep) {
  console.log(`\n== ${rep.site} ${rep.today}: ${rep.counts.needs_action} still showing (${rep.counts.needs_action_high} urgent), ${rep.counts.auto_handled} handled by themselves ==`);
  for (const i of rep.items) {
    console.log(`${i.auto ? '[auto]' : i.severity === 'high' ? '[FIX ]' : '[low ]'} ${i.kind} #${i.venue_id == null ? '-' : i.venue_id} ${i.name || ''}${i.owner_verified ? ' (OWNER-VERIFIED: do not edit)' : ''}`);
    console.log(`        ${i.field || ''}: ${i.text}`);
    console.log(`        why: ${i.why}${i.url ? `  ${i.url}` : ''}`);
    if (!i.auto) console.log(`        do: ${i.action}`);
  }
}
(async () => {
  const reps = [];
  if (flag('local')) reps.push(local());
  else for (const k of site === 'both' ? ['okanagan', 'whistler'] : [site]) { try { reps.push(await live(k)); } catch (e) { console.error(e.message); process.exitCode = 2; } }
  if (flag('json')) console.log(JSON.stringify(reps, null, 1)); else reps.forEach(print);
  if (reps.some((r) => r.counts.needs_action_high)) process.exitCode = process.exitCode || 1;
})();
