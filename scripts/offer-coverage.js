'use strict';
// Service-offer coverage from a listings export, for a quick report away from the server (the live version is the
// "Service prices and durations: coverage" section of /admin/review, which also knows the weekly page-check results).
//   node scripts/offer-coverage.js --venues listings.json [--csv gaps.csv]
// listings.json: an array of { id, name, region, type, free_entry, redirect_to, description, cuisine }.
const fs = require('node:fs');
const path = require('node:path');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const file = arg('--venues');
if (!file) { console.error('Usage: node scripts/offer-coverage.js --venues listings.json [--csv gaps.csv]'); process.exit(1); }
const root = path.join(__dirname, '..');
const api = require(path.join(root, 'service-offers.js')).createServiceOffers({ db: null, file: path.join(root, 'data', 'service-offers.json'), cardPrices: JSON.parse(fs.readFileSync(path.join(root, 'data', 'card-prices.json'), 'utf8')) });
let golf = {};
try { golf = JSON.parse(fs.readFileSync(path.join(root, 'data', 'golf-card-prices.json'), 'utf8')); } catch (e) { golf = {}; }
const c = api.coverage(JSON.parse(fs.readFileSync(file, 'utf8')), { otherPrice: (v) => (v.type === 'golf' ? golf[`${v.region}/${v.slug}`] || null : null) });
const byType = {};
for (const r of c.rows) { const t = byType[r.type] = byType[r.type] || { eligible: 0, priced: 0, duration: 0 }; t.eligible++; if (r.price === 'advertised' || r.price === 'bookable') t.priced++; if (r.duration !== 'none') t.duration++; }
const gaps = {};
for (const r of c.rows) if (r.gap) for (const g of r.gap.split('; ')) gaps[g] = (gaps[g] || 0) + 1;
console.log(JSON.stringify({ totals: c.totals, byType, gaps }, null, 1));
const csv = arg('--csv');
if (csv) fs.writeFileSync(csv, 'id,name,region,type,price,duration,update,gap\n' + c.rows.map((r) => [r.id, r.name, r.region, r.type, r.price, r.duration, r.update, r.gap].map((x) => `"${String(x == null ? '' : x).replace(/"/g, '""')}"`).join(',')).join('\n') + '\n');
