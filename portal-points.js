// Business Portal Points (Dayton, 2026-11-29; plan: drafts/portal-points/plan.md). Businesses earn points for keeping
// their own page current and redeem them for free, clearly labelled marketing. This module is the rules only: it reads
// what the portal already records (setup progress, the checklist, a login, approved changes, check-ins, photos, price
// lists, events) and never asks the owner for anything new. server.js gathers the rows and draws the block.
//
// Points arrive only for things that are live or approved. One-time points (setup, checklist items, a login, the first
// price list) stay; points for keeping things current last 12 months. Points are never taken away.
'use strict';

const RULES = {
  setup: 100, // the setup essentials finished (once)
  checklistItem: 10, // each checklist item done (once each), up to CHECKLIST_CAP
  login: 20, // a login made (once)
  checkIn: 25, // "These hours are right" (or "Everything's still right" on a page without weekly hours), once every 30 days
  streakBonus: 50, // each 3 check-ins in a row, a month apart
  change: 20, // a real change that is live or approved, 2 a month
  closureAhead: 10, // a closure added at least 7 days before it starts
  photo: 10, // a photo approved, 5 a month
  menuFirst: 30, // the first price list or menu published (once)
  menuUpdate: 15, // a later one published, once a month
  event: 15, // an event approved on What's On, 4 a month
};
const CHECKLIST_CAP = 12;
const MONTH_CAPS = { change: 2, photo: 5, menuUpdate: 1, event: 4 };
const KEEP_DAYS = 365;

// Launch rewards (Dayton, 2026-11-29: "go with your launch suggestion"): social and the newsletter. The guide feature and the
// homepage "Featured partners" row come later. slots: how many of each a month, per site.
const REWARDS = [
  { key: 'carousel', points: 150, slots: 8, en: 'In a themed Instagram and Facebook carousel, tagged', fr: 'Dans un carrousel thématique Instagram et Facebook, identifié' },
  { key: 'story', points: 250, slots: 8, en: 'Your own Instagram and Facebook story', fr: 'Votre propre story Instagram et Facebook' },
  { key: 'spotlight', points: 400, slots: 4, en: 'Your own spotlight post on Instagram and Facebook', fr: 'Votre propre publication vedette sur Instagram et Facebook' },
  { key: 'newsletter', points: 500, slots: 3, en: 'Featured in our Thursday weekend email', fr: 'En vedette dans notre courriel du jeudi pour la fin de semaine' },
  // Home page (2026-11-30, Dayton): a month in the Featured partners row on the home page (server.js renderHomeFeaturedPartnersHTML).
  { key: 'homepage', points: 600, slots: 4, en: 'A month in the Featured partners row on our home page', fr: 'Un mois dans la rangée Partenaires en vedette de notre page d’accueil' },
];
const REWARD_BY_KEY = Object.fromEntries(REWARDS.map((r) => [r.key, r]));

// Saves that are a tap or a list answer, not new information for visitors: no "change" points for these alone. A
// "These hours are right" tap is its own check-in.
const NOT_A_CHANGE_KEYS = new Set(['hours_checked', 'page_checked', 'avg_spend', 'not_offered', 'cuisine', 'cuisines', 'place_type', 'badges_checked', 'owner_contact', 'contact_email', 'unsure']);

const day = (s) => { const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(s || '')); return m ? m[1] : null; };
const month = (d) => String(d).slice(0, 7);
const addDays = (d, n) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);

// input: {
//   today: 'YYYY-MM-DD',
//   setupDoneAt: date or null, checklistDone: number, loginAt: date or null,
//   changes: [{ at, keys: [...], closures: [{ from }] }]  (live or approved, newest any order)
//   photos: [at...], menus: [at...], events: [at...],
//   redemptions: [{ reward, points, status, at, month }]
// }
// -> { balance, earned, spent, lines: [{ at, points, en, fr, keeps }], next, rewards }
function pointsFor(input) {
  const i = input || {};
  const today = day(i.today) || new Date().toISOString().slice(0, 10);
  const lines = [];
  const add = (at, points, en, fr, keeps) => { if (at && points > 0) lines.push({ at, points, en, fr, keeps: !!keeps }); };
  // One-time points (they stay).
  if (day(i.setupDoneAt)) add(day(i.setupDoneAt), RULES.setup, 'Setup finished', 'Configuration terminée', true);
  const items = Math.max(0, Math.min(CHECKLIST_CAP, Math.floor(Number(i.checklistDone) || 0)));
  if (items) add(day(i.checklistAt) || day(i.setupDoneAt) || today, items * RULES.checklistItem, `${items} checklist item${items === 1 ? '' : 's'} done`, `${items} élément${items === 1 ? '' : 's'} de la liste faits`, true);
  if (day(i.loginAt)) add(day(i.loginAt), RULES.login, 'Login created', 'Compte créé', true);
  // Check-ins: one every 30 days; a streak of 3 in a row (each 25 to 45 days after the last) adds a bonus.
  const changes = (i.changes || []).map((c) => ({ ...c, at: day(c.at) })).filter((c) => c.at).sort((a, b) => a.at.localeCompare(b.at));
  let lastCheck = null, streak = 0;
  for (const c of changes) {
    const keys = Array.isArray(c.keys) ? c.keys : [];
    const checkIn = keys.includes('hours_checked') || keys.includes('page_checked') || (keys.includes('hours') && c.sameHours);
    if (!checkIn) continue;
    if (lastCheck && daysBetween(lastCheck, c.at) < 30) continue;
    streak = lastCheck && daysBetween(lastCheck, c.at) <= 45 ? streak + 1 : 1;
    lastCheck = c.at;
    add(c.at, RULES.checkIn, 'Monthly check-in: your page is up to date', 'Vérification du mois : votre page est à jour');
    if (streak % 3 === 0) add(c.at, RULES.streakBonus, '3 check-ins in a row', '3 vérifications de suite');
  }
  // Real changes: 2 a month; a closure added a week or more ahead earns a bonus.
  const perMonth = {};
  const capped = (kind, at) => { const k = `${kind}:${month(at)}`; perMonth[k] = (perMonth[k] || 0) + 1; return perMonth[k] > MONTH_CAPS[kind]; };
  for (const c of changes) {
    const keys = (Array.isArray(c.keys) ? c.keys : []).filter((k) => !NOT_A_CHANGE_KEYS.has(k));
    if (!keys.length || (keys.length === 1 && keys[0] === 'hours' && c.sameHours)) continue;
    if (capped('change', c.at)) continue;
    add(c.at, RULES.change, 'Your page updated', 'Votre page mise à jour');
    if ((c.closures || []).some((x) => x && day(x.from) && daysBetween(c.at, day(x.from)) >= 7)) add(c.at, RULES.closureAhead, 'Closure added a week ahead', 'Fermeture ajoutée une semaine à l’avance');
  }
  for (const at of (i.photos || []).map(day).filter(Boolean).sort()) if (!capped('photo', at)) add(at, RULES.photo, 'Photo approved', 'Photo approuvée');
  const menus = (i.menus || []).map(day).filter(Boolean).sort();
  menus.forEach((at, n) => { if (n === 0) add(at, RULES.menuFirst, 'Price list published', 'Liste de prix publiée', true); else if (!capped('menuUpdate', at)) add(at, RULES.menuUpdate, 'Price list updated', 'Liste de prix mise à jour'); });
  for (const at of (i.events || []).map(day).filter(Boolean).sort()) if (!capped('event', at)) add(at, RULES.event, 'Event approved on What’s On', 'Événement approuvé dans À l’affiche');
  // Points for keeping things current last a year; one-time points stay.
  const cut = addDays(today, -KEEP_DAYS);
  const live = lines.filter((l) => l.keeps || l.at >= cut);
  const earned = live.reduce((n, l) => n + l.points, 0);
  const spent = (i.redemptions || []).filter((r) => r && r.status !== 'declined').reduce((n, r) => n + (Number(r.points) || 0), 0);
  const balance = Math.max(0, earned - spent);
  const next = REWARDS.find((r) => r.points > balance) || null;
  return { balance, earned, spent, lines: live.sort((a, b) => b.at.localeCompare(a.at)), next: next ? { ...next, needed: next.points - balance } : null, rewards: REWARDS.map((r) => ({ ...r, affordable: r.points <= balance })) };
}

// The months a reward can be asked for: this month (if before the 25th) and the next two, each with a free slot, and
// none in a month the business already has a reward. -> ['YYYY-MM', ...]
function openMonths(rewardKey, today, takenByMonth, ownMonths) {
  const r = REWARD_BY_KEY[rewardKey];
  if (!r) return [];
  const d = day(today), out = [];
  const [y, m] = d.split('-').map(Number);
  for (let k = 0; k < 3; k++) {
    if (k === 0 && Number(d.slice(8, 10)) >= 25) continue;
    const yy = y + Math.floor((m - 1 + k) / 12), mm = ((m - 1 + k) % 12) + 1;
    const key = `${yy}-${String(mm).padStart(2, '0')}`;
    if ((ownMonths || []).includes(key)) continue;
    if (((takenByMonth || {})[`${rewardKey}:${key}`] || 0) >= r.slots) continue;
    out.push(key);
  }
  return out;
}

module.exports = { RULES, REWARDS, REWARD_BY_KEY, CHECKLIST_CAP, MONTH_CAPS, KEEP_DAYS, NOT_A_CHANGE_KEYS, pointsFor, openMonths };
