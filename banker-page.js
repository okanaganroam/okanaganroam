'use strict';
// Owner dashboard: Banker (2026-12-01). See banker.js for the money rules. Plain words first: this page is for someone
// who has never run payouts before. Admin only (signed-in, same-site POST), noindex like every dashboard page.
const { layout } = require('./dashboard-layout');
const { esc, num } = require('./dashboard-page');
const B = require('./banker');

const money = (c) => `${c < 0 ? '−' : ''}CA$${(Math.abs(Math.round(c)) / 100).toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const SITE = { okanagan: 'Okanagan', whistler: 'Whistler' };
const METHOD = { direct: 'We take payment', request: 'Request to book', reseller: 'Their booking system' };
const STATUS = { confirmed: 'Booked (visit coming up)', visited: 'Visited', refunded: 'Refunded', chargeback: 'Chargeback', cancelled: 'Cancelled' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const monthName = (m) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;

const CSS = `<style>
.bk-note{font-weight:800;padding:10px 14px;border-radius:12px;background:var(--good-soft);color:var(--good)}.bk-note.bad{background:var(--warn-soft);color:var(--warn)}
.bk-practice{border:2px dashed var(--warn);background:var(--warn-soft);border-radius:14px;padding:12px 16px;margin:0 0 14px}.bk-practice b{color:var(--warn)}
.bk-steps{margin:6px 0 0;padding-left:20px}.bk-steps li{margin:4px 0}
.bk-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
.bk-row form{display:inline}.bk-btn2{background:none;border:1px solid var(--line);color:var(--ink);border-radius:10px;padding:8px 12px;font:800 .9rem Nunito,system-ui,sans-serif;cursor:pointer}
.card table td.n,.card table th.n{text-align:right;white-space:nowrap}.bk-dim{color:var(--mute)}
.bk-acts{display:flex;gap:6px;flex-wrap:wrap}.bk-acts .bk-btn2{padding:6px 10px;font-size:.8rem;min-height:36px}
.bk-tag{font-size:.75rem;font-weight:800;border-radius:99px;padding:2px 8px;background:var(--line);color:var(--mute);white-space:nowrap}
</style>`;

const NOTICES = {
  test_records_cleared: ['Test orders and cancel links cleared on both sites.', false], test_records_live: ['Not cleared: Book All is live, so these may be real orders.', true],
  practice_added: ['Practice bookings added. Nothing here is real money.', false], practice_cleared: ['Practice bookings cleared.', false],
  statements_sent: ['Statements emailed (test inbox until Book All is live).', false], statements_none: ['No statements were sent (already sent, or no email service).', true],
  missing_email: ['Not approved: a business below has no payout email on file. Add one, then approve.', true],
  approved: ['Batch approved. Now send each payment in Wise, then tap “Mark as sent”.', false], nothing_ready: ['Nothing is ready to pay yet.', true],
  sent: ['Marked as sent.', false], not_found: ['That batch was already sent or is gone.', true],
  wr_unreachable: ['Whistler Roam couldn’t be reached, so nothing changed there. Try again in a minute.', true],
  refunded: ['Marked as refunded. Refund the guest in Stripe if you haven’t yet.', false], chargeback: ['Marked as a chargeback. Answer it in Stripe with the booking details.', false], no_refund: ['That booking can’t be refunded (already refunded or cancelled).', true],
  commission_paid: ['Marked as paid. It’s off the “Owed to us” list.', false], commission_undone: ['Undone: it’s back on the “Owed to us” list.', false],
  commission_none: ['Nothing changed (already marked, or no bookings that month).', true],
};

function post(action, label, extra = '', cls = '', confirmText = '') {
  return `<form method="post" action="/admin/dashboard/banker/${action}"${confirmText ? ` onsubmit="return confirm('${esc(confirmText)}')"` : ''}>${extra}<button type="submit"${cls ? ` class="${cls}"` : ''}>${esc(label)}</button></form>`;
}

function renderBankerPage({ rows, payouts, notice = '', now = new Date(), remote = null, emails = {} }) {
  const t = B.totals(rows, payouts, now);
  const ready = B.batchLines(B.readyToPay(rows, now));
  const missing = B.missingPayoutEmails(B.readyToPay(rows.filter((r) => !r.remote), now), (name) => emails[name]);
  const wrMissing = B.missingPayoutEmails(B.remoteReady(rows, now), (name) => emails[name]);
  const practiceOnly = rows.length > 0 && rows.every((r) => r.practice);
  const n = NOTICES[notice];

  const banner = !rows.length
    ? `<div class="bk-practice"><b>No bookings yet.</b> Real bookings start only after the BC licence answer and the pilot. Until then, add practice bookings to learn how this page works. They are clearly fake and you can clear them any time.<div class="bk-row">${post('practice', 'Add practice bookings')}</div></div>`
    : practiceOnly ? `<div class="bk-practice"><b>Practice mode.</b> Every booking below is fake. No money has moved or will move.<div class="bk-row">${rows.some((r) => String(r.ref || '').startsWith('PRACTICE-')) ? '' : post('practice', 'Add sample bookings')}${post('clear', 'Clear practice bookings', '', 'bk-btn2', 'Remove every practice booking and batch?')}</div></div>` : '';

  const tiles = `<div class="tiles">
    <div class="tile"><p class="t">Guest money we’re holding</p><p class="big">${esc(money(t.held))}</p><p class="why">Paid by guests, not yet sent to the businesses. It isn’t ours.</p></div>
    <div class="tile"><p class="t">Our commission this month</p><p class="big">${esc(money(t.monthCommission))}</p><p class="why">About ${esc(money(t.monthKeep))} after card fees.</p></div>
    <a class="tile" href="#pay"><p class="t">Ready to pay this week</p><p class="big">${esc(money(t.ready))}</p><p class="why">${num(t.readyCount)} booking${t.readyCount === 1 ? '' : 's'} where the visit has happened.</p></a>
${t.owedBack ? `<div class="tile"><p class="t">Owed back by businesses</p><p class="big">${esc(money(t.owedBack))}</p><p class="why">We paid them, then the guest got their money back. Take it off their next payout.</p></div>` : ''}
${t.monthCancelled ? `<div class="tile"><p class="t">Cancelled this month</p><p class="big">${num(t.monthCancelled)}</p><p class="why">${esc(money(t.monthCancelledCents))} went back to guests. We don’t take commission on these.</p></div>` : ''}
    <a class="tile" href="#owed"><p class="t">Owed to us</p><p class="big">${esc(money(t.owedToUs))}</p><p class="why">Commission from businesses that took the payment themselves (FareHarbor, Checkfront, Xola). Not paid yet.</p></a></div>`;

  const how = `<div class="card"><h3>How the money moves <small>for every booking where we take the payment</small></h3>
    <ol class="bk-steps"><li><b>Guest pays us</b> by card. The money lands in Stripe, then our Wise holding balance.</li>
    <li><b>We keep our commission</b> (15%), minus the card fee (about 2.9% + 30¢).</li>
    <li><b>After the visit</b>, the business’s share goes into this week’s batch below.</li>
    <li><b>You approve the batch</b>, send each business its payment in Wise, then tap <b>Mark as sent</b>.</li></ol>
    <p class="empty">Businesses on FareHarbor, Checkfront or Xola take the guest’s payment themselves. We never hold that money; they pay us 10% once a month (the “Owed to us” tile).</p></div>`;

  const payRows = ready.map((x) => `<tr><td>${esc(x.business)} <span class="bk-tag">${esc(SITE[x.site] || x.site)}</span></td><td class="n">${num(x.count)}</td><td class="n">${esc(money(x.guest))}</td><td class="n">${esc(money(x.commission))}</td><td class="n"><b>${esc(money(x.pay))}</b></td></tr>`).join('');
  const wrReady = B.remoteReady(rows, now).reduce((a, r) => a + B.split(r).business, 0);
  const wrNote = remote && remote.error ? `<p class="bk-note bad">Whistler Roam: ${esc(remote.error)}</p>` : '';
  const wrLines = B.batchLines(B.remoteReady(rows, now));
  const wrBatches = payouts.filter((p) => p.remote).map((p) => { const lines = rows.filter((r) => r.payout_id === p.id); const total = lines.reduce((a, r) => a + B.split(r).business, 0);
    return `<tr><td>Week of ${esc(p.week_of)}${p.practice ? ' <span class="bk-tag">practice</span>' : ''}</td><td class="n"><b>${esc(money(total))}</b></td><td>${p.status === 'sent' ? `<span class="bk-dim">Sent ${esc(String(p.sent_at || '').slice(0, 10))}</span>` : post('wr/sent', 'Mark as sent', `<input type="hidden" name="id" value="${p.remote_id}">`, 'bk-btn2', 'Did you send every Whistler payment in this batch in Wise?')}</td></tr>`; }).join('');
  const wrSection = remote && !remote.error ? `<h2 class="sec" id="wrpay">Whistler Roam payouts</h2><div class="card">
    ${wrLines.length ? `<div class="tw"><table><tr><th>Business</th><th class="n">Bookings</th><th class="n">Send them</th></tr>${wrLines.map((x) => `<tr><td>${esc(x.business)}</td><td class="n">${num(x.count)}</td><td class="n"><b>${esc(money(x.pay))}</b></td></tr>`).join('')}</table></div>
    ${wrMissing.length ? `<p class="bk-note bad"><b>No payout email on file for ${wrMissing.length === 1 ? 'this business' : 'these businesses'}:</b> ${wrMissing.map(esc).join(', ')}. The batch can’t be approved until ${wrMissing.length === 1 ? 'it has' : 'each has'} one (they add it in Get bookings on Whistler Roam).</p>` : ''}
    <div class="bk-row">${wrMissing.length ? '<span class="bk-dim">Approve is off until every business above has an email.</span>' : post('wr/approve', `Approve Whistler’s batch (${money(wrReady)})`, '', '', 'Approve Whistler’s batch? You will still send each payment in Wise yourself.')}</div>` : '<p class="empty">Nothing ready on Whistler. A booking becomes ready the day after the visit.</p>'}
    ${wrBatches ? `<div class="tw"><table><tr><th>Batch</th><th class="n">Total</th><th></th></tr>${wrBatches}</table></div>` : ''}</div>` : '';
  const pay = `<h2 class="sec" id="pay">This week’s payouts</h2><div class="card">${wrNote}
    ${missing.length ? `<p class="bk-note bad"><b>No payout email on file for ${missing.length === 1 ? 'this business' : 'these businesses'}:</b> ${missing.map(esc).join(', ')}. The Wise file would have no recipient for ${missing.length === 1 ? 'it' : 'them'}, so the batch can’t be approved yet. Add the business’s email in its owner link, then reload.</p>` : ''}
    ${ready.length ? `<p class="empty">One Wise transfer per business. Approving puts these into a batch; it does not send money.</p>
    <div class="tw"><table><tr><th>Business</th><th class="n">Bookings</th><th class="n">Guests paid</th><th class="n">Our cut</th><th class="n">Send them</th></tr>${payRows}</table></div>
    <div class="bk-row">${missing.length ? '<span class="bk-dim">Approve is off until every business above has an email.</span>' : post('approve', `Approve this batch (${money(t.ready)})`, '', '', 'Approve this batch? You will still send each payment in Wise yourself.')}</div>`
    : '<p class="empty">Nothing ready. A booking becomes ready the day after the visit.</p>'}</div>`;

  // Businesses on their own booking system: what each owes us per month, a Paid button when the money arrives, Undo after.
  const owedRows = B.resellerMonths(rows, { practice: practiceOnly }).map((x) => {
    const hidden = `<input type="hidden" name="site" value="${esc(x.site)}"><input type="hidden" name="business" value="${esc(x.business)}"><input type="hidden" name="month" value="${esc(x.month)}">`;
    const action = x.remote ? 'wr/commission' : 'commission';
    const btn = x.owed > 0
      ? post(action, 'Paid', `${hidden}<input type="hidden" name="paid" value="1">`, 'bk-btn2', `Did ${x.business} pay us ${money(x.owed)} for ${monthName(x.month)}?`)
      : `<span class="bk-dim">Paid ${esc(String(x.paidAt || '').slice(0, 10))}</span> ${post(action, 'Undo', `${hidden}<input type="hidden" name="paid" value="0">`, 'bk-btn2', 'Put this month back on the owed list?')}`;
    return `<tr><td>${esc(x.business)} <span class="bk-tag">${esc(SITE[x.site] || x.site)}</span></td><td style="white-space:nowrap">${esc(monthName(x.month))}</td><td class="n">${num(x.count)}</td><td class="n"><b>${esc(money(x.owed || x.received))}</b></td><td><div class="bk-acts">${btn}</div></td></tr>`;
  }).join('');
  const owed = `<h2 class="sec" id="owed">Businesses that owe us <small>they took the payment, we’re owed 10%</small></h2><div class="card">
    ${owedRows ? `<p class="empty">When a business’s payment arrives, tap <b>Paid</b> for that month. Undo if you tapped the wrong one.</p><div class="tw"><table><tr><th>Business</th><th>Visits in</th><th class="n">Bookings</th><th class="n">Our 10%</th><th></th></tr>${owedRows}</table></div>`
      : '<p class="empty">No bookings through a business’s own booking system yet.</p>'}${t.receivedFromBusinesses ? `<p class="empty">Received so far: <b>${esc(money(t.receivedFromBusinesses))}</b>.</p>` : ''}</div>`;

  const localPayouts = payouts.filter((p) => !p.remote);
  const batchRows = localPayouts.map((p) => {
    const lines = rows.filter((r) => r.payout_id === p.id);
    const total = lines.reduce((a, r) => a + B.split(r).business, 0);
    const action = p.status === 'approved' ? `<a class="bk-btn2" href="/admin/dashboard/banker/wise.csv?id=${p.id}" download>Wise file</a> ` + post('sent', 'Mark as sent', `<input type="hidden" name="id" value="${p.id}">`, 'bk-btn2', 'Did you send every payment in this batch in Wise?') : `<span class="bk-dim">Sent ${esc(String(p.sent_at || '').slice(0, 10))}</span>`;
    return `<tr><td>Week of ${esc(p.week_of)}${p.practice ? ' <span class="bk-tag">practice</span>' : ''}</td><td class="n">${num(new Set(lines.map((r) => r.business)).size)}</td><td class="n"><b>${esc(money(total))}</b></td><td>${p.status === 'sent' ? 'Sent' : 'Approved, not sent'}</td><td>${action}</td></tr>`;
  }).join('');
  const batches = `<h2 class="sec">Batches</h2><div class="card">${localPayouts.length ? `<div class="tw"><table><tr><th>Batch</th><th class="n">Businesses</th><th class="n">Total</th><th>Status</th><th></th></tr>${batchRows}</table></div>` : '<p class="empty">No batches yet.</p>'}</div>`;

  const lineRows = rows.map((r) => { const s = B.split(r); return `<tr><td style="white-space:nowrap">${esc(r.visit_date)}</td><td>${esc(r.business)} <span class="bk-tag">${esc(SITE[r.site] || r.site)}</span></td><td>${esc(METHOD[r.method] || r.method)}</td><td>${esc(STATUS[r.status] || r.status)}</td><td class="n">${esc(money(r.guest_cents))}</td><td class="n">${esc(money(s.commission))}</td><td class="n bk-dim">${s.card ? esc(money(s.card)) : '–'}</td><td class="n">${s.weTakePayment ? esc(money(s.business)) : (s.receivedFromBusiness ? `<span class="bk-dim">paid us ${esc(money(s.receivedFromBusiness))}</span>` : `<span class="bk-dim">they owe us ${esc(money(s.owedToUs))}</span>`)}</td><td>${s.live && s.weTakePayment ? `<div class="bk-acts">${post(r.remote ? 'wr/refund' : 'refund', 'Refund', `<input type="hidden" name="id" value="${r.remote ? r.remote_id : r.id}"><input type="hidden" name="kind" value="refunded">`, 'bk-btn2', 'Mark this booking as refunded? Refund the guest in Stripe too.')}${post(r.remote ? 'wr/refund' : 'refund', 'Chargeback', `<input type="hidden" name="id" value="${r.remote ? r.remote_id : r.id}"><input type="hidden" name="kind" value="chargeback">`, 'bk-btn2', 'Mark this booking as a chargeback?')}</div>` : ''}</td></tr>`; }).join('');
  const all = `<h2 class="sec">Every booking <small>${num(rows.length)}</small></h2><div class="card">${rows.length ? `<div class="tw"><table><tr><th>Visit</th><th>Business</th><th>How</th><th>Status</th><th class="n">Guest paid</th><th class="n">Our cut</th><th class="n">Card fee</th><th class="n">Business gets</th><th></th></tr>${lineRows}</table></div>` : '<p class="empty">Nothing yet.</p>'}</div>`;

  const month = new Date(now).toISOString().slice(0, 7);
  const months = [...new Set(rows.map((r) => r.visit_date.slice(0, 7)))].sort().reverse().slice(0, 6);
  const bizKeys = [...new Map(rows.filter((r) => r.method !== 'reseller').map((r) => [`${r.site}|${r.business}`, r])).values()];
  const stmtRows = months.map((m) => { const list = bizKeys.filter((r) => rows.some((x) => x.site === r.site && x.business === r.business && x.visit_date.slice(0, 7) === m));
    return list.length ? `<tr><td style="white-space:nowrap"><b>${esc(monthName(m))}</b></td><td>${list.map((r) => `<a href="/admin/dashboard/banker/statement?site=${encodeURIComponent(r.site)}&business=${encodeURIComponent(r.business)}&month=${m}">${esc(r.business)}</a>`).join('<br>')}</td></tr>` : ''; }).join('');
  const statements = `<h2 class="sec">Monthly statements <small>one per business, for its records</small></h2><div class="card">${stmtRows ? `<p class="empty">Open one to see what we’ll email that business: every visit, our cut, and what we paid. Nothing is emailed until you tap the button. Until Book All is live, the emails go to the test inbox only, marked [TEST].</p><div class="tw"><table><tr><th>Month</th><th>Business</th></tr>${stmtRows}</table></div><div class="bk-row">${months.length ? `<form method="post" action="/admin/dashboard/banker/statements"><select name="month" aria-label="Month">${months.map((m) => `<option value="${m}">${esc(monthName(m))}</option>`).join('')}</select> <button class="bk-btn2" type="submit" onclick="return confirm('Email this month’s statements? Until Book All is live they go to the test inbox only.')">Email statements</button></form>` : ''}</div>` : '<p class="empty">No statements yet.</p>'}</div>`;
  const year = Number(month.slice(0, 4)); const y = B.yearSummary(rows, payouts, year, { practice: practiceOnly });
  const yr = [['Bookings', String(y.bookings)], ['Guests paid us', money(y.guestPaid)], ['Refunded or charged back', money(y.refunded)], ['Our commission', money(y.commission)], ['Card fees', money(y.cardFees)], ['Chargeback fees', money(y.disputeFees)], ['We kept (commission minus fees)', money(y.kept)], ['Paid out to businesses', money(y.paidToBusinesses)], ['Received from businesses on their own systems', money(y.receivedFromResellers)], ['Still owed by businesses on their own systems', money(y.owedByResellers)]];
  const yearBox = `<h2 class="sec">${year} for your accountant${practiceOnly ? ' <small>practice numbers</small>' : ''}</h2><div class="card"><div class="tw"><table>${yr.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n"><b>${esc(v)}</b></td></tr>`).join('')}</table></div><div class="bk-row"><a class="bk-btn2" href="/admin/dashboard/banker/year.csv?y=${year}${practiceOnly ? '&practice=1' : ''}">Download as a spreadsheet (CSV)</a></div></div>`;
  const testBox = `<div class="bk-practice"><b>Test orders.</b> Practice bookings and cancel-link tests leave old orders and email logs behind. This removes them on both sites. It refuses once Book All is live.<div class="bk-row">${post('test-records', 'Clear test orders', '', 'bk-btn2', 'Delete every test order, cancel link and email log on both sites?')}</div></div>`;
  const body = `${CSS}${n ? `<p class="bk-note${n[1] ? ' bad' : ''}">${esc(n[0])}</p>` : ''}${banner}${tiles}${how}${pay}${wrSection}${owed}${batches}${all}${statements}${yearBox}${testBox}`;
  return layout({
    active: 'banker', title: 'Banker', ask: 'Who do we owe, and what did we earn?',
    tells: 'The money side of Book All on both sites: guest money we hold, our commission, and what each business is owed after its visits.',
    use: 'Once a week, approve the batch, send each business its payment in Wise, then mark the batch as sent. This page never moves money by itself.',
    body,
  });
}

// One business's monthly statement, as the email body would read. Printable.
function renderStatement(st) {
  const rowsHtml = st.lines.map((l) => `<tr><td>${esc(l.visit_date)}</td><td>${esc(STATUS[l.status] || l.status)}</td><td class="n">${esc(money(l.live ? l.guest_cents : 0))}</td><td class="n">${esc(money(l.commission))}</td><td class="n"><b>${esc(money(l.business))}</b></td><td>${esc(l.paid || '')}</td></tr>`).join('');
  const body = `${CSS}<div class="card"><h3>${esc(st.business)} <small>${esc(monthName(st.month))}</small></h3>
    <p class="empty">Hi ${esc(st.business)} team, here are your Book All bookings for ${esc(monthName(st.month))}.</p>
    <div class="tw"><table><tr><th>Visit</th><th>Status</th><th class="n">Guest paid</th><th class="n">Our 15%</th><th class="n">Your share</th><th>Paid</th></tr>${rowsHtml}
    <tr><td colspan="2"><b>Total</b></td><td class="n"><b>${esc(money(st.guest))}</b></td><td class="n"><b>${esc(money(st.commission))}</b></td><td class="n"><b>${esc(money(st.business_cents))}</b></td><td></td></tr></table></div>
    <p class="empty">Questions? Reply to this email. Dayton, Okanagan Roam</p><div class="bk-row"><a class="bk-btn2" href="/admin/dashboard/banker">← Back to Banker</a></div></div>`;
  return layout({ active: 'banker', title: 'Statement', ask: `${st.business}, ${monthName(st.month)}`, tells: 'What this business would get by email for the month.', use: 'Check it before statements are switched on. Nothing is emailed from here.', body });
}

module.exports = { renderBankerPage, renderStatement, NOTICES };
