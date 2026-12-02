'use strict';
// Book All in Build My Trip (2026-12-01). HIDDEN: only when TRIP_BOOK_ALL=on, or for a signed-in admin with ?bookAll=1.
// A small script watches the finished plan (#t3Result) and adds one card under the stops: the stops that can be booked
// through Book All (businesses that joined on the portal's "Get bookings" screen: terms accepted, not paused), the
// total for the party, and one button. PRACTICE ONLY: booking records practice lines in the Banker; no card, no email,
// nothing is sent to the business. Real payments wait for the BC licence answer.

const crypto = require('node:crypto');

const enabledFor = (query, isAdmin) => String(process.env.TRIP_BOOK_ALL || '').toLowerCase() === 'on' || (String((query && query.bookAll) || '') === '1' && !!isAdmin);

// The stops in a plan that can be booked: one offer line each (the first thing the business sells).
function quote(offers, venuesById, ids, guests, date) {
  const g = Number.isInteger(guests) && guests >= 1 && guests <= 12 ? guests : 2;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) ? String(date) : new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const seen = new Set(); const stops = []; const closed = [];
  for (const raw of Array.isArray(ids) ? ids.slice(0, 20) : []) {
    const id = Number(raw);
    if (!Number.isInteger(id) || seen.has(id)) continue;
    seen.add(id);
    const o = offers.get(id); const v = venuesById(id);
    if (!o || !v || o.paused || !o.terms_accepted_at || !o.items.length) continue;
    if (!require('./get-bookings').openOn(o, day)) { closed.push(v.name); continue; } // closed or not running that day
    const item = o.items[0];
    if (item.guests < g) continue; // too many people for this one
    stops.push({ id, name: v.name, site: v.site || 'okanagan', item: item.name, each: item.price_cents, total: item.price_cents * g });
  }
  return { guests: g, date: day, stops, closed, total: stops.reduce((a, s) => a + s.total, 0) };
}

// Practice booking: every bookable stop becomes one practice line in the Banker (direct, 15%), keyed by the order id so
// a repeat tap adds nothing. Returns the confirmation the card shows.
function bookPractice(db, q, orderId, date) {
  if (!/^[a-f0-9-]{36}$/i.test(String(orderId || '')) || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) return { ok: false, error: 'invalid' };
  if (!q.stops.length) return { ok: false, error: 'nothing' };
  const has = db.prepare('SELECT ref FROM banker_bookings WHERE ref LIKE ?').all(`TRIP-${orderId}-%`);
  if (!has.length) {
    const ins = db.prepare("INSERT INTO banker_bookings (site, business, method, visit_date, guest_cents, rate_bp, status, practice, ref) VALUES (?, ?, 'direct', ?, ?, 1500, 'confirmed', 1, ?)");
    q.stops.forEach((s, i) => ins.run(s.site, `Practice: ${s.name}`, date, s.total, `TRIP-${orderId}-${i}`));
  }
  const code = crypto.createHash('sha256').update(orderId).digest('hex').slice(0, 6).toUpperCase();
  return { ok: true, repeat: has.length > 0, code, stops: q.stops.map((s) => ({ name: s.name, item: s.item, total: s.total })), total: q.total };
}


// ---- Stripe test checkout (2026-12-01). Test keys only; refuses a live key. ----
// The order: 1 hold the guest's card for the total (manual capture), 2 confirm every stop, 3 charge once.
// If any stop fails, the hold is cancelled: the guest pays $0 and no stop is kept. Idempotency keys come from the order
// id, so a repeat tap never charges twice. Every Stripe call goes through `stripe(method, path, params, key)`.
const testKey = () => { const k = String(process.env.BOOK_ALL_STRIPE_TEST_KEY || '').trim(); return /^(sk|rk)_test_/.test(k) ? k : ''; };
function stripeCaller(fetchImpl = fetch) {
  return async (method, path, params, idem) => {
    const key = testKey();
    if (!key) throw Object.assign(new Error('Stripe test key not set'), { code: 'no_key' });
    const headers = { Authorization: `Bearer ${key}` };
    if (idem) headers['Idempotency-Key'] = idem;
    const r = await fetchImpl(`https://api.stripe.com/v1/${path}`, { method, headers, body: params ? new URLSearchParams(params) : undefined, signal: AbortSignal.timeout(20000) });
    const d = await r.json();
    if (!r.ok) throw Object.assign(new Error((d.error && d.error.message) || 'Stripe error'), { code: (d.error && (d.error.decline_code || d.error.code)) || r.status });
    return d;
  };
}
const TEST_CARDS = { approve: 'pm_card_visa', decline: 'pm_card_chargeDeclined' };

async function checkout(db, q, { orderId, date, scenario = 'approve', failStop = -1 }, stripe) {
  if (!/^[a-f0-9-]{36}$/i.test(String(orderId || '')) || !/^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) || !TEST_CARDS[scenario]) return { ok: false, error: 'invalid' };
  if (!q.stops.length) return { ok: false, error: 'nothing' };
  const prior = db.prepare('SELECT ref, status FROM banker_bookings WHERE ref LIKE ?').all(`PAY-${orderId}-%`);
  if (prior.length) return { ok: true, repeat: true, code: codeFor(orderId), total: q.total, charged: q.total };
  let pi;
  try {
    pi = await stripe('POST', 'payment_intents', { amount: String(q.total), currency: 'cad', capture_method: 'manual', confirm: 'true', payment_method: TEST_CARDS[scenario],
      'automatic_payment_methods[enabled]': 'true', 'automatic_payment_methods[allow_redirects]': 'never', 'metadata[book_all_order]': orderId, description: `Book All test order ${codeFor(orderId)}` }, `${orderId}-hold`);
  } catch (e) { return { ok: false, error: /declin|card_|insufficient|expired|incorrect_cvc/i.test(String(e.code)) ? 'card_declined' : 'payment_setup', charged: 0 }; }
  if (pi.livemode !== false || pi.status !== 'requires_capture') { await stripe('POST', `payment_intents/${pi.id}/cancel`, null, `${orderId}-cancel`).catch(() => {}); return { ok: false, error: 'hold_failed', charged: 0 }; }
  // Confirm each stop. Today a stop "confirms" when the business is still open that day (the practice check); the real
  // business confirmation plugs in here. failStop lets the test page show a stop failing.
  const confirmed = [];
  for (const [i, s] of q.stops.entries()) {
    if (i === failStop) { await stripe('POST', `payment_intents/${pi.id}/cancel`, null, `${orderId}-cancel`); return { ok: false, error: 'stop_failed', failed: s.name, released: confirmed.map((c) => c.name), charged: 0 }; }
    confirmed.push(s);
  }
  const cap = await stripe('POST', `payment_intents/${pi.id}/capture`, null, `${orderId}-capture`);
  if (cap.status !== 'succeeded' || cap.amount_received !== q.total) return { ok: false, error: 'capture_failed', charged: cap.amount_received || 0 };
  const ins = db.prepare("INSERT INTO banker_bookings (site, business, method, visit_date, guest_cents, rate_bp, status, practice, ref) VALUES (?, ?, 'direct', ?, ?, 1500, 'confirmed', 1, ?)");
  confirmed.forEach((s, i) => ins.run(s.site, `Test: ${s.name}`, date, s.total, `PAY-${orderId}-${i}`));
  return { ok: true, code: codeFor(orderId), total: q.total, charged: cap.amount_received, payment: pi.id };
}
const codeFor = (orderId) => crypto.createHash('sha256').update(orderId).digest('hex').slice(0, 6).toUpperCase();

// The script added to /trip when switched on. Plain strings only, so it is safe to inline.
function clientScript(fr, { demo = false, api = '/api/trip/book-all/' } = {}) {
  const T = fr
    ? { h: 'Tout réserver', p: 'Ces arrêts se réservent en un seul paiement :', for: 'pour', btn: 'Tout réserver', test: 'Mode essai : rien n’est réservé ni facturé.', ok: 'Réservé (essai)', pay: 'Payer et tout réserver', testPay: 'Mode test : carte de test Stripe, aucun vrai paiement.', tryDecline: 'Essai : la carte est refusée', tryStop: 'Essai : un arrêt ne confirme pas', paid: 'Payé et réservé (test)', charged: 'débité', nothing: 'Rien n’a été réservé.', declined: 'La carte a été refusée.', couldnt: 'n’a pas pu confirmer, la retenue a été annulée.', wrong: 'Un problème est survenu.', zero: 'Vous payez 0 $.', day: 'Date', closed: 'Pas disponible ce jour-là :' }
    : { h: 'Book All', p: 'These stops can be booked in one checkout:', for: 'for', btn: 'Book All', test: 'Practice mode: nothing is booked or charged.', ok: 'Booked (practice)', pay: 'Pay & Book All', testPay: 'Test mode: Stripe test card, no real money.', tryDecline: 'Try it: the card declines', tryStop: 'Try it: a stop can’t confirm', paid: 'Paid and booked (test)', charged: 'charged', nothing: 'Nothing was booked.', declined: 'The card was declined.', couldnt: 'couldn’t confirm, so the hold was cancelled.', wrong: 'Something went wrong.', zero: 'You pay $0.', day: 'Date', closed: 'Not available that day:' };
  return `<script>(function(){
  var T=${JSON.stringify(T)};var DEMO=${demo ? 'true' : 'false'};var API=${JSON.stringify(api)};var el=document.getElementById('t3Result');if(!el)return;var busy=false,last='',guests=2,res=null,day=new Date(Date.now()+864e5).toISOString().slice(0,10);
  function money(c){return '$'+(c/100).toFixed(c%100?2:0)}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function ids(){return Array.prototype.map.call(el.querySelectorAll('.v4-days [data-venue-id]'),function(n){return Number(n.getAttribute('data-venue-id'))}).filter(function(n,i,a){return n&&a.indexOf(n)===i})}
  function card(q){var c=document.getElementById('baCard');if(!q||(!q.stops.length&&!(q.closed||[]).length)){if(c)c.remove();return}
    if(!c){c=document.createElement('section');c.id='baCard';c.className='ba-card';var days=el.querySelector('.v4-days');if(!days)return;days.parentNode.insertBefore(c,days.nextSibling)}
    c.innerHTML='<h3>'+esc(T.h)+'</h3><p>'+esc(T.p)+'</p><ul>'+q.stops.map(function(s){return '<li><b>'+esc(s.name)+'</b><span>'+esc(s.item)+'</span><em>'+money(s.total)+'</em></li>'}).join('')+'</ul>'
      +((q.closed||[]).length?'<p class="ba-closed">'+esc(T.closed)+' '+esc(q.closed.join(', '))+'</p>':'')+'<label>'+esc(T.day)+' <input type="date" id="baDay" value="'+esc(q.date)+'"></label><label>'+esc(T.for)+' <select id="baGuests">'+[1,2,3,4,5,6,7,8].map(function(n){return '<option'+(n===q.guests?' selected':'')+'>'+n+'</option>'}).join('')+'</select></label>'
      +(q.stops.length?'<button type="button" id="baGo">'+esc(q.payment==='test'?T.pay:T.btn)+' · '+money(q.total)+'</button>'+(q.payment==='test'?'<button type="button" class="ba-alt" data-s="decline">'+esc(T.tryDecline)+'</button><button type="button" class="ba-alt" data-s="stop">'+esc(T.tryStop)+'</button>':''):'')+'<p class="ba-test">'+esc(q.payment==='test'?T.testPay:T.test)+'</p><div id="baOut" aria-live="polite">'+(res?res:'')+'</div>';
    document.getElementById('baGuests').onchange=function(e){guests=Number(e.target.value);res=null;refresh(true)};
    document.getElementById('baDay').onchange=function(e){day=e.target.value;res=null;refresh(true)};
    var go=document.getElementById('baGo');if(go)go.onclick=function(){book(q.payment==='test'?'approve':null)};Array.prototype.forEach.call(document.querySelectorAll('#baCard .ba-alt'),function(b){b.onclick=function(){book(b.getAttribute('data-s'))}})}
  function post(u,b){return fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json()})}
  function refresh(force){var list=ids();var key=list.join(',')+'|'+guests+'|'+day;if(!list.length&&!DEMO){card(null);return}if(key===last&&!force&&document.getElementById('baCard'))return;last=key;
    post(API+'quote',{ids:list,guests:guests,date:day,demo:DEMO}).then(card).catch(function(){})}
  function book(mode){if(busy)return;busy=true;Array.prototype.forEach.call(document.querySelectorAll('#baCard button'),function(b){b.disabled=true});
    var id=(crypto.randomUUID&&crypto.randomUUID())||'00000000-0000-4000-8000-'+String(Date.now()).slice(-12);
    var url=mode?API+'checkout':API+'book';var body={id:id,ids:ids(),guests:guests,date:day,demo:DEMO};if(mode){body.scenario=mode==='decline'?'decline':'approve';if(mode==='stop')body.failStop=1}
    post(url,body).then(function(r){res=r.ok?'<p class="ba-ok"><b>'+esc(mode?T.paid:T.ok)+'</b> · '+esc(r.code)+(mode?' · '+esc(T.charged)+' '+money(r.charged):'')+'</p>'
      :'<p class="ba-bad"><b>'+esc(T.nothing)+'</b> '+esc(r.error==='card_declined'?T.declined:r.error==='stop_failed'?(r.failed+' '+T.couldnt):T.wrong)+' '+esc(T.zero)+'</p>';document.getElementById('baOut').innerHTML=res})
      .catch(function(){}).then(function(){busy=false;Array.prototype.forEach.call(document.querySelectorAll('#baCard button'),function(b){b.disabled=false})})}
  new MutationObserver(function(){refresh(false)}).observe(el,{childList:true,subtree:true});refresh(false);
  var st=document.createElement('style');st.textContent='.ba-card{background:#fffdf8;border:2px solid #1b303c;border-radius:16px;padding:14px 16px;margin:14px 0}.ba-card h3{margin:0 0 4px;font-size:1.15rem}.ba-card p{margin:0 0 8px}.ba-card ul{list-style:none;margin:0 0 10px;padding:0}.ba-card li{display:grid;grid-template-columns:1fr auto;gap:0 10px;padding:8px 0;border-bottom:1px solid #e4dfd2}.ba-card li span{grid-column:1;color:#5d6b70;font-size:.9rem}.ba-card li em{grid-row:1/3;grid-column:2;font-style:normal;font-weight:800;align-self:center}.ba-card label{display:flex;align-items:center;gap:8px;font-weight:700;margin:0 0 10px}.ba-card select{font:inherit;min-height:44px;padding:6px 10px;border-radius:9px;border:1px solid #e4dfd2}.ba-alt{width:100%;min-height:44px;margin-top:8px;border:1px solid #e4dfd2;border-radius:12px;background:none;color:#1b303c;font:800 .95rem system-ui,sans-serif;cursor:pointer}#baGo{width:100%;min-height:52px;border:0;border-radius:12px;background:#1b303c;color:#fff;font:800 1.05rem system-ui,sans-serif;cursor:pointer}#baGo:disabled{opacity:.6}.ba-card input[type=date]{font:inherit;min-height:44px;padding:6px 10px;border-radius:9px;border:1px solid #e4dfd2}.ba-closed{color:#a8460f;font-size:.9rem}.ba-test{color:#5d6b70;font-size:.85rem;margin:8px 0 0}.ba-ok{background:#e1f3e8;color:#1a7a4c;border-radius:10px;padding:10px 12px;margin:10px 0 0}.ba-bad{background:#fbeadd;color:#a8460f;border-radius:10px;padding:10px 12px;margin:10px 0 0}';document.head.appendChild(st);
})();</script>`;
}

// Admin-only demo (2026-12-01): two clearly labelled demo stops, so the checkout can be tested on the live site without
// touching any real business. Only for a signed-in admin with ?bookAllDemo=1.
function demoQuote(guests, date) {
  const g = Number.isInteger(guests) && guests >= 1 && guests <= 12 ? guests : 2;
  const day = /^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) ? String(date) : new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  const stops = [{ id: -1, name: 'Demo: Lakeside Tasting', site: 'okanagan', item: 'Wine tasting', each: 2500, total: 2500 * g }, { id: -2, name: 'Demo: Valley Cellar Tour', site: 'okanagan', item: 'Cellar tour', each: 4000, total: 4000 * g }];
  return { guests: g, date: day, stops, closed: [], total: stops.reduce((a, s) => a + s.total, 0), demo: true };
}
module.exports = { demoQuote, enabledFor, quote, bookPractice, clientScript, checkout, stripeCaller, testKey, TEST_CARDS };
