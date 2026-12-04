'use strict';
require('../test-network-guard').install(); // no real network or email from tests
const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');
const B = require('../banker');
const { renderBankerPage } = require('../banker-page');

const NOW = new Date('2026-12-10T18:00:00Z');

test('Banker: the split for each way of booking', () => {
  // We take the payment: 15%, card fee 2.9% + 30¢ out of our side, the rest to the business.
  const d = B.split({ method: 'direct', guest_cents: 10000, rate_bp: 1500, status: 'visited' });
  assert.deepEqual([d.commission, d.card, d.keep, d.business, d.owedToUs], [1500, 320, 1180, 8500, 0]);
  // Their own booking system: 10%, no card fee for us, they owe us; we owe them nothing.
  const r = B.split({ method: 'reseller', guest_cents: 10000, rate_bp: 1000, status: 'visited' });
  assert.deepEqual([r.commission, r.card, r.business, r.owedToUs], [1000, 0, 0, 1000]);
  // Refunded: no commission, nothing to the business, and the card fee is a loss.
  const f = B.split({ method: 'direct', guest_cents: 10000, rate_bp: 1500, status: 'refunded' });
  assert.deepEqual([f.commission, f.business, f.keep], [0, 0, -320]);
});

test('Banker: practice lines, a batch only after the visit, then sent', () => {
  const db = new DatabaseSync(':memory:');
  const bk = B.createBanker(db);
  assert.equal(bk.addPractice(NOW), 8);
  const ready = bk.ready(NOW);
  // Not ready: the refunded one, the two reseller ones, the future visit.
  assert.deepEqual(ready.map((x) => x.business).sort(), ['Practice: Lakeside Wine Tours', 'Practice: Orchard Golf Club', 'Practice: Valley Escape Rooms']);
  const lake = ready.find((x) => x.business === 'Practice: Lakeside Wine Tours');
  assert.equal(lake.count, 2); assert.equal(lake.pay, 54000 - 8100);
  const before = bk.totals(NOW);
  assert.ok(before.held > 0 && before.ready > 0 && before.owedToUs === 900 + 2500);
  const id = bk.approveBatch(NOW);
  assert.ok(id > 0);
  assert.equal(bk.approveBatch(NOW), 0, 'nothing is ready twice');
  assert.equal(bk.totals(NOW).ready, 0);
  assert.equal(bk.totals(NOW).approvedNotSent, before.ready);
  assert.equal(bk.markSent(id), true);
  assert.equal(bk.markSent(id), false, 'a sent batch is not sent again');
  const after = bk.totals(NOW);
  assert.equal(after.sentOut, before.ready);
  assert.equal(after.held, before.held - (54000 + 12000 + 22000), 'sent money is no longer held');
  assert.equal(bk.clearPractice(), 8);
  assert.equal(bk.payouts().length, 0);
});

test('Banker: the page says practice, and never offers to send money', () => {
  const db = new DatabaseSync(':memory:');
  const bk = B.createBanker(db);
  const empty = renderBankerPage({ rows: bk.list(), payouts: bk.payouts(), now: NOW });
  assert.match(empty, /Add practice bookings/);
  bk.addPractice(NOW);
  const html = renderBankerPage({ rows: bk.list(), payouts: bk.payouts(), now: NOW });
  assert.match(html, /Practice mode/);
  assert.match(html, /Approve this batch/);
  assert.match(html, /never moves money/);
  assert.equal(B.mondayOf('2026-12-10'), '2026-12-07');
});

test('Banker: refunds, chargebacks, owed back, statement and year summary', () => {
  const db = new DatabaseSync(':memory:');
  const bk = B.createBanker(db);
  bk.addPractice(NOW);
  const id = bk.approveBatch(NOW); bk.markSent(id);
  const lake = bk.list().find((r) => r.business === 'Practice: Lakeside Wine Tours' && r.guest_cents === 36000);
  assert.equal(bk.markRefund(lake.id, 'refunded'), true);
  assert.equal(bk.markRefund(lake.id, 'refunded'), false, 'not twice');
  assert.equal(bk.markRefund(lake.id, 'nonsense'), false);
  assert.equal(bk.totals(NOW).owedBack, 36000 - 5400, 'we paid them, then refunded: they owe it back');
  const month = NOW.toISOString().slice(0, 7);
  const exp = bk.list().filter((r) => r.visit_date.slice(0, 7) === month && B.split(r).weTakePayment && ['refunded', 'cancelled'].includes(r.status));
  assert.ok(exp.length >= 1, 'practice data has a refunded line this month');
  assert.equal(bk.totals(NOW).monthCancelled, exp.length);
  assert.equal(bk.totals(NOW).monthCancelledCents, exp.reduce((a, r) => a + r.guest_cents, 0));
  const cb = B.split({ method: 'direct', guest_cents: 10000, rate_bp: 1500, status: 'chargeback' });
  assert.deepEqual([cb.commission, cb.business, cb.dispute, cb.keep], [0, 0, 1500, -(320 + 1500)]);
  const st = bk.statement('okanagan', 'Practice: Lakeside Wine Tours', NOW.toISOString().slice(0, 7));
  assert.ok(st.lines.length >= 1);
  const y = bk.year(2026, { practice: true });
  assert.ok(y.bookings === 8 && y.refunded >= 36000 + 11000 && y.paidToBusinesses > 0);
  assert.equal(bk.year(2026).bookings, 0, 'practice lines stay out of the real year');
  const csv = B.yearCsv(y);
  assert.match(csv, /^What,Amount \(CAD\)\nBookings,8\n/);
  const html = require('../banker-page').renderBankerPage({ rows: bk.list(), payouts: bk.payouts(), now: NOW });
  assert.match(html, /Owed back by businesses/); assert.match(html, /Monthly statements/); assert.match(html, /for your accountant/); assert.match(html, />Chargeback</);
  assert.match(require('../banker-page').renderStatement(st), /Your share/);
});

test('Banker: Whistler lines show everywhere you read numbers, but never join our batches or get refund buttons', () => {
  const db = new DatabaseSync(':memory:');
  const bk = B.createBanker(db);
  bk.addPractice(NOW);
  const wr = [{ id: 3, site: 'whistler', business: 'Practice: Peak Zipline', method: 'direct', visit_date: '2026-12-05', guest_cents: 20000, rate_bp: 1500, status: 'visited', payout_id: null, practice: 1, ref: 'x' }];
  const rows = B.withRemote(bk.list(), wr);
  const w = rows.find((r) => r.remote);
  assert.deepEqual([w.id, w.site], [-3, 'whistler']);
  assert.ok(!B.readyToPay(rows, NOW).some((r) => r.remote), 'never in our batch');
  assert.equal(B.remoteReady(rows, NOW).length, 1);
  const t = B.totals(rows, bk.payouts(), NOW);
  assert.ok(t.held >= 20000, 'Whistler guest money counts as held');
  const html = require('../banker-page').renderBankerPage({ rows, payouts: bk.payouts(), now: NOW, remote: { error: null, rows: wr } });
  assert.match(html, /Practice: Peak Zipline <span class="bk-tag">Whistler<\/span>/);
  assert.match(html, /Whistler Roam payouts/);
  assert.match(html, /action="\/admin\/dashboard\/banker\/wr\/approve"/);
  const wrRow = html.split('<tr>').find((r) => r.includes('Peak Zipline') && r.includes('We take payment'));
  assert.match(wrRow, /action="\/admin\/dashboard\/banker\/wr\/refund"/, 'a Whistler refund goes to Whistler');
  assert.match(wrRow, /name="id" value="3"/, 'with Whistler’s own id');
  const wrPay = B.remotePayouts([{ id: 7, week_of: '2026-11-30', status: 'approved', practice: 1 }]);
  const html2 = require('../banker-page').renderBankerPage({ rows: B.withRemote(bk.list(), [{ ...wr[0], payout_id: 7 }]), payouts: bk.payouts().concat(wrPay), now: NOW, remote: { error: null, rows: wr } });
  assert.match(html2, /action="\/admin\/dashboard\/banker\/wr\/sent"[\s\S]*?name="id" value="7"/, 'mark a Whistler batch sent with its own id');
  assert.doesNotMatch(html2.split('<h2 class="sec">Batches</h2>')[1].split('</div>')[0], /2026-11-30/, 'Whistler batches are not listed with ours');
  assert.match(require('../banker-page').renderBankerPage({ rows: bk.list(), payouts: [], now: NOW, remote: { error: 'not connected yet: add WHISTLER_ADMIN_TOKEN to this site.', rows: [] } }), /Whistler Roam: not connected yet/);
  assert.equal(B.yearSummary(rows, [], 2026, { practice: true }).bookings, 9);
});

test('Banker: Wise batch file has one row per business, no bank numbers, safe cells', () => {
  const { DatabaseSync } = require('node:sqlite');
  const B = require('../banker');
  const b = B.createBanker(new DatabaseSync(':memory:'));
  b.addPractice(new Date('2026-12-10T12:00:00Z'));
  const id = b.approveBatch(new Date('2026-12-10T12:00:00Z'));
  const p = b.payouts().find((x) => x.id === id);
  const csv = B.wiseBatchCsv(b.list(), p, { 'Practice: Lakeside Wine Tours': 'pay@example.com' });
  const lines = csv.trim().split('\n');
  assert.equal(lines[0], 'name,recipientEmail,paymentReference,receiverType,amountCurrency,amount,sourceCurrency,targetCurrency');
  assert.match(csv, /Practice: Lakeside Wine Tours,pay@example.com,Book All week of 2026-12-07,BUSINESS,CAD,459\.\d\d,CAD,CAD/);
  assert.doesNotMatch(csv, /Checkfront|Xola/, 'businesses on their own systems are not paid by us');
  assert.doesNotMatch(csv, /account|routing|iban|transit/i);
  assert.match(B.wiseBatchCsv([{ ...b.list()[0], business: '=HACK()', payout_id: id, status: 'visited' }], p), /"'=HACK\(\)"/);
});

test('Banker: monthly statement emails go to the test inbox, once per business and month, never to resellers', async () => {
  const { DatabaseSync } = require('node:sqlite');
  const B = require('../banker');
  const db = new DatabaseSync(':memory:');
  const b = B.createBanker(db);
  const now = new Date('2026-12-10T12:00:00Z');
  b.addPractice(now);
  const month = '2026-12';
  const targets = B.statementTargets(b.list(), month);
  assert.ok(targets.length >= 3);
  assert.ok(!targets.some((t) => /Checkfront|Xola/.test(t.business)), 'a business on its own booking system gets no statement');
  const sent = [];
  const send = async (m) => { sent.push(m); };
  const r1 = await B.sendStatements(db, b.list(), b.payouts(), month, { send, addressFor: () => 'owner@example.com', testTo: 'test@example.com' });
  assert.equal(r1.sent, targets.length);
  assert.ok(sent.every((m) => m.to === 'test@example.com' && /^\[TEST\] Your December 2026 Book All statement/.test(m.subject) && /would have gone to owner@example\.com/.test(m.text)));
  assert.match(sent[0].text, /Guests paid \(refunds not counted\): \$/);
  const r2 = await B.sendStatements(db, b.list(), b.payouts(), month, { send, addressFor: () => 'owner@example.com', testTo: 'test@example.com' });
  assert.equal(r2.sent, 0); assert.equal(r2.skipped, targets.length); assert.equal(sent.length, targets.length, 'a second tap sends nothing');
  const db2 = new DatabaseSync(':memory:'); const b2 = B.createBanker(db2); b2.addPractice(now);
  assert.equal(B.statementTargets(b2.list(), month, { live: true }).length, 0, 'practice lines never get a real statement');
  let n = 0; const flaky = async () => { n += 1; if (n === 1) throw new Error('down'); };
  const f1 = await B.sendStatements(db2, b2.list(), b2.payouts(), month, { send: flaky, testTo: 'test@example.com' });
  assert.equal(f1.failed, 1);
  const f2 = await B.sendStatements(db2, b2.list(), b2.payouts(), month, { send: flaky, testTo: 'test@example.com' });
  assert.equal(f2.sent, 1, 'a failed one is retried on the next tap');
  assert.equal((await B.sendStatements(db2, b2.list(), b2.payouts(), month, { testTo: 'x@example.com' })).error, 'no_email_service');
});

test('Banker: statement email names each line, explains refunds, and reads in French for French businesses', () => {
  const B = require('../banker');
  const mk = (over) => ({ site: 'okanagan', business: 'Lakeside Tasting', method: 'direct', visit_date: '2026-12-18', guest_cents: 10000, rate_bp: 1500, status: 'confirmed', payout_id: null, practice: 0, ref: null, ...over });
  const rows = [mk({}), mk({ visit_date: '2026-12-19', status: 'refunded', guest_cents: 5000 }), mk({ visit_date: '2026-12-20', status: 'chargeback' })];
  const st = B.statement(rows, [], 'okanagan', 'Lakeside Tasting', '2026-12');
  const en = B.statementEmail({ ...st, lines: st.lines.map((l, i) => (i === 0 ? { ...l, item: 'Wine tasting', guests: 2, code: 'ABC123' } : l)) }).text;
  assert.match(en, /- December 18, Wine tasting, 2 guests \(ABC123\): Booked\. Guest paid \$100\.00, our 15% \$15\.00, your share \$85\.00\. Paid after the visit\./);
  assert.match(en, /- December 19: Cancelled or refunded to the guest\. Nothing owed either way\./);
  assert.match(en, /- December 20: The guest’s bank took the payment back/);
  assert.match(en, /Already sent to you: \$0\.00/); assert.match(en, /Still to be paid: \$85\.00/);
  assert.match(en, /Our commission covers the card fees and refunds/);
  const fr = B.statementEmail(st, 'fr');
  assert.equal(fr.subject, 'Votre relevé Book All de décembre 2026');
  assert.match(fr.text, /Bonjour l’équipe de Lakeside Tasting,/); assert.match(fr.text, /18 décembre/); assert.match(fr.text, /100,00\u00a0\$/); assert.match(fr.text, /Reste à payer/);
  assert.doesNotMatch(fr.text, /Guest paid|Booked/);
});

test('Banker: statements go out in the language each business uses', async () => {
  const { DatabaseSync } = require('node:sqlite');
  const B = require('../banker');
  const db = new DatabaseSync(':memory:'); const b = B.createBanker(db); b.addPractice(new Date('2026-12-10T12:00:00Z'));
  const sent = [];
  await B.sendStatements(db, b.list(), b.payouts(), '2026-12', { send: async (m) => sent.push(m), addressFor: () => 'owner@example.com', langFor: (t) => (/Lakeside/.test(t.business) ? 'fr' : 'en'), testTo: 'test@example.com' });
  assert.ok(sent.some((m) => /relevé Book All/.test(m.subject)) && sent.some((m) => /Book All statement/.test(m.subject)));
});

test('Banker: a real business with no payout email blocks approval and is named; practice lines never block', () => {
  const db = new DatabaseSync(':memory:'); const bk = B.createBanker(db);
  const ins = db.prepare("INSERT INTO banker_bookings (site, business, method, visit_date, guest_cents, rate_bp, status, practice, ref) VALUES ('okanagan', ?, 'direct', '2026-12-01', 10000, 1500, 'confirmed', ?, ?)");
  ins.run('Test: Demo Cellar', 1, 'PAY-p-0');
  assert.deepEqual(B.missingPayoutEmails(bk.list(), () => ''), [], 'practice lines never block');
  ins.run('Lakeside Winery', 0, 'PAY-a-0'); ins.run('Valley Tours', 0, 'PAY-b-0');
  const emails = { 'Lakeside Winery': 'owner@lakeside.example' };
  assert.deepEqual(B.missingPayoutEmails(bk.list(), (n) => emails[n]), ['Valley Tours']);
  const html = renderBankerPage({ rows: bk.list(), payouts: [], now: NOW, emails });
  assert.match(html, /No payout email on file for this business:<\/b> Valley Tours/);
  assert.doesNotMatch(html, /Approve this batch \(/);
  assert.equal(bk.approveBatch(NOW, (n) => emails[n]), -1, 'refused, and nothing was batched');
  assert.equal(bk.payouts().length, 0);
  emails['Valley Tours'] = 'hi@valley.example';
  assert.match(renderBankerPage({ rows: bk.list(), payouts: [], now: NOW, emails }), /Approve this batch \(/);
  const id = bk.approveBatch(NOW, (n) => emails[n]); assert.ok(id > 0);
  const csv = B.wiseBatchCsv(bk.list(), bk.payouts().find((p) => p.id === id), emails);
  assert.match(csv, /Lakeside Winery,owner@lakeside\.example,/); assert.match(csv, /Valley Tours,hi@valley\.example,/);
});

test('Banker: Whistler businesses without a payout email are flagged and their Approve button is off', () => {
  const db = new DatabaseSync(':memory:'); const bk = B.createBanker(db);
  const wr = [{ id: 1, site: 'whistler', business: 'Peak Tours', method: 'direct', visit_date: '2026-12-01', guest_cents: 10000, rate_bp: 1500, status: 'confirmed', practice: 0, ref: 'PAY-w-0', payout_id: null }];
  const rows = B.withRemote(bk.list(), wr);
  const html = renderBankerPage({ rows, payouts: [], now: NOW, remote: { error: null, rows: wr }, emails: {} });
  assert.match(html, /No payout email on file for this business:<\/b> Peak Tours/);
  assert.doesNotMatch(html, /Approve Whistler’s batch \(/);
  assert.match(renderBankerPage({ rows, payouts: [], now: NOW, remote: { error: null, rows: wr }, emails: { 'Peak Tours': 'a@peak.example' } }), /Approve Whistler’s batch \(/);
});

test('Banker: with only practice trip bookings, sample bookings can still be added, once, without touching the trip ones', () => {
  const db = new DatabaseSync(':memory:');
  const bk = B.createBanker(db);
  db.prepare("INSERT INTO banker_bookings (site, business, method, visit_date, guest_cents, rate_bp, status, practice, ref) VALUES ('okanagan', 'Practice: Cellar', 'direct', '2026-12-12', 5000, 1500, 'confirmed', 1, 'TRIP-aaaa-0')").run();
  const only = renderBankerPage({ rows: bk.list(), payouts: bk.payouts(), now: NOW });
  assert.match(only, /Add sample bookings/); assert.match(only, /Clear practice bookings/);
  assert.equal(bk.addPractice(NOW), 8); assert.equal(bk.addPractice(NOW), 0, 'a second tap adds nothing');
  assert.equal(bk.list().length, 9); assert.ok(bk.list().some((r) => r.ref === 'TRIP-aaaa-0'), 'the trip booking is kept');
  assert.doesNotMatch(renderBankerPage({ rows: bk.list(), payouts: bk.payouts(), now: NOW }), /Add sample bookings/);
});

test('Banker: a business on its own booking system pays our 10% for a month; Paid takes it off "Owed to us", Undo puts it back', () => {
  const db = new DatabaseSync(':memory:');
  const bk = B.createBanker(db);
  const ins = db.prepare('INSERT INTO banker_bookings (site, business, method, visit_date, guest_cents, rate_bp, status, practice, ref) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)');
  ins.run('okanagan', 'Kelowna Kayak', 'reseller', '2026-11-05', 20000, 1000, 'visited', 'r1');
  ins.run('okanagan', 'Kelowna Kayak', 'reseller', '2026-11-20', 10000, 1000, 'visited', 'r2');
  ins.run('okanagan', 'Kelowna Kayak', 'reseller', '2026-12-02', 5000, 1000, 'visited', 'r3');
  ins.run('okanagan', 'Kelowna Kayak', 'reseller', '2026-11-21', 9000, 1000, 'cancelled', 'r4');
  ins.run('okanagan', 'Lakeside Tours', 'direct', '2026-11-05', 20000, 1500, 'visited', 'd1');
  assert.equal(bk.totals(NOW).owedToUs, 3500);
  let months = B.resellerMonths(bk.list());
  assert.deepEqual(months.map((m) => [m.month, m.count, m.owed]), [['2026-12', 1, 500], ['2026-11', 2, 3000]]);
  // Paid for November: both live November lines, not the cancelled one, not December.
  assert.equal(bk.markCommissionPaid('okanagan', 'Kelowna Kayak', '2026-11', true, NOW), 2);
  assert.equal(bk.markCommissionPaid('okanagan', 'Kelowna Kayak', '2026-11', true, NOW), 0, 'already paid');
  const t = bk.totals(NOW); assert.equal(t.owedToUs, 500); assert.equal(t.receivedFromBusinesses, 3000);
  months = B.resellerMonths(bk.list());
  assert.deepEqual(months.map((m) => [m.month, m.owed, m.received]), [['2026-12', 500, 0], ['2026-11', 0, 3000]], 'still owed first');
  const y = bk.year(2026); assert.equal(y.owedByResellers, 500); assert.equal(y.receivedFromResellers, 3000);
  assert.match(B.yearCsv(y), /Commission received from businesses on their own systems,30\.00/);
  // Bad input changes nothing.
  for (const a of [['moon', 'Kelowna Kayak', '2026-12'], ['okanagan', '', '2026-12'], ['okanagan', 'Kelowna Kayak', '2026-13'], ['okanagan', 'Lakeside Tours', '2026-11']]) assert.equal(bk.markCommissionPaid(...a, true, NOW), 0, a.join(' '));
  // The page: Paid button for December, Undo for November; the Commissions owed list follows.
  const html = renderBankerPage({ rows: bk.list(), payouts: bk.payouts(), now: NOW });
  assert.match(html, /id="owed"/); assert.match(html, /action="\/admin\/dashboard\/banker\/commission"/);
  assert.match(html, />Paid<\/button>/); assert.match(html, />Undo<\/button>/); assert.match(html, /Received so far: <b>CA\$30\.00/);
  assert.equal(require('../commissions-page').bookAllOwed(bk.list(), B.split).total, 500);
  // Undo November.
  assert.equal(bk.markCommissionPaid('okanagan', 'Kelowna Kayak', '2026-11', false, NOW), 2);
  assert.equal(bk.totals(NOW).owedToUs, 3500);
  // A Whistler line posts to Whistler, not here.
  const wr = renderBankerPage({ rows: B.withRemote([], [{ id: 7, business: 'Peak Zipline', method: 'reseller', visit_date: '2026-11-03', guest_cents: 25000, rate_bp: 1000, status: 'visited', practice: 0 }]), payouts: [], now: NOW });
  assert.match(wr, /action="\/admin\/dashboard\/banker\/wr\/commission"/);
});

test('Banker: an older table gets the paid column added in place', () => {
  const db = new DatabaseSync(':memory:');
  db.exec("CREATE TABLE banker_bookings (id INTEGER PRIMARY KEY AUTOINCREMENT, site TEXT NOT NULL, business TEXT NOT NULL, method TEXT NOT NULL, visit_date TEXT NOT NULL, guest_cents INTEGER NOT NULL, rate_bp INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'confirmed', payout_id INTEGER, practice INTEGER NOT NULL DEFAULT 1, ref TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP)");
  B.ensure(db); B.ensure(db);
  assert.ok(db.prepare('PRAGMA table_info(banker_bookings)').all().some((c) => c.name === 'commission_paid_at'));
});
