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

// The script added to /trip when switched on. Plain strings only, so it is safe to inline.
function clientScript(fr) {
  const T = fr
    ? { h: 'Tout réserver', p: 'Ces arrêts se réservent en un seul paiement :', for: 'pour', btn: 'Tout réserver', test: 'Mode essai : rien n’est réservé ni facturé.', ok: 'Réservé (essai)', day: 'Date', closed: 'Pas disponible ce jour-là :' }
    : { h: 'Book All', p: 'These stops can be booked in one checkout:', for: 'for', btn: 'Book All', test: 'Practice mode: nothing is booked or charged.', ok: 'Booked (practice)', day: 'Date', closed: 'Not available that day:' };
  return `<script>(function(){
  var T=${JSON.stringify(T)};var el=document.getElementById('t3Result');if(!el)return;var busy=false,last='',guests=2,res=null,day=new Date(Date.now()+864e5).toISOString().slice(0,10);
  function money(c){return '$'+(c/100).toFixed(c%100?2:0)}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function ids(){return Array.prototype.map.call(el.querySelectorAll('.v4-days [data-venue-id]'),function(n){return Number(n.getAttribute('data-venue-id'))}).filter(function(n,i,a){return n&&a.indexOf(n)===i})}
  function card(q){var c=document.getElementById('baCard');if(!q||(!q.stops.length&&!(q.closed||[]).length)){if(c)c.remove();return}
    if(!c){c=document.createElement('section');c.id='baCard';c.className='ba-card';var days=el.querySelector('.v4-days');if(!days)return;days.parentNode.insertBefore(c,days.nextSibling)}
    c.innerHTML='<h3>'+esc(T.h)+'</h3><p>'+esc(T.p)+'</p><ul>'+q.stops.map(function(s){return '<li><b>'+esc(s.name)+'</b><span>'+esc(s.item)+'</span><em>'+money(s.total)+'</em></li>'}).join('')+'</ul>'
      +((q.closed||[]).length?'<p class="ba-closed">'+esc(T.closed)+' '+esc(q.closed.join(', '))+'</p>':'')+'<label>'+esc(T.day)+' <input type="date" id="baDay" value="'+esc(q.date)+'"></label><label>'+esc(T.for)+' <select id="baGuests">'+[1,2,3,4,5,6,7,8].map(function(n){return '<option'+(n===q.guests?' selected':'')+'>'+n+'</option>'}).join('')+'</select></label>'
      +'<button type="button" id="baGo">'+esc(T.btn)+' · '+money(q.total)+'</button><p class="ba-test">'+esc(T.test)+'</p><div id="baOut" aria-live="polite">'+(res?res:'')+'</div>';
    document.getElementById('baGuests').onchange=function(e){guests=Number(e.target.value);res=null;refresh(true)};
    document.getElementById('baDay').onchange=function(e){day=e.target.value;res=null;refresh(true)};
    var go=document.getElementById('baGo');if(go)go.onclick=book}
  function post(u,b){return fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json()})}
  function refresh(force){var list=ids();var key=list.join(',')+'|'+guests+'|'+day;if(!list.length){card(null);return}if(key===last&&!force&&document.getElementById('baCard'))return;last=key;
    post('/api/trip/book-all/quote',{ids:list,guests:guests,date:day}).then(card).catch(function(){})}
  function book(){if(busy)return;busy=true;var b=document.getElementById('baGo');b.disabled=true;
    var id=(crypto.randomUUID&&crypto.randomUUID())||'00000000-0000-4000-8000-'+String(Date.now()).slice(-12);post('/api/trip/book-all/book',{id:id,ids:ids(),guests:guests,date:day}).then(function(r){res=r.ok?'<p class="ba-ok"><b>'+esc(T.ok)+'</b> · '+esc(r.code)+'</p>':'<p class="ba-bad">'+esc(r.error||'')+'</p>';document.getElementById('baOut').innerHTML=res})
      .catch(function(){}).then(function(){busy=false;b.disabled=false})}
  new MutationObserver(function(){refresh(false)}).observe(el,{childList:true,subtree:true});refresh(false);
  var st=document.createElement('style');st.textContent='.ba-card{background:#fffdf8;border:2px solid #1b303c;border-radius:16px;padding:14px 16px;margin:14px 0}.ba-card h3{margin:0 0 4px;font-size:1.15rem}.ba-card p{margin:0 0 8px}.ba-card ul{list-style:none;margin:0 0 10px;padding:0}.ba-card li{display:grid;grid-template-columns:1fr auto;gap:0 10px;padding:8px 0;border-bottom:1px solid #e4dfd2}.ba-card li span{grid-column:1;color:#5d6b70;font-size:.9rem}.ba-card li em{grid-row:1/3;grid-column:2;font-style:normal;font-weight:800;align-self:center}.ba-card label{display:flex;align-items:center;gap:8px;font-weight:700;margin:0 0 10px}.ba-card select{font:inherit;min-height:44px;padding:6px 10px;border-radius:9px;border:1px solid #e4dfd2}#baGo{width:100%;min-height:52px;border:0;border-radius:12px;background:#1b303c;color:#fff;font:800 1.05rem system-ui,sans-serif;cursor:pointer}#baGo:disabled{opacity:.6}.ba-card input[type=date]{font:inherit;min-height:44px;padding:6px 10px;border-radius:9px;border:1px solid #e4dfd2}.ba-closed{color:#a8460f;font-size:.9rem}.ba-test{color:#5d6b70;font-size:.85rem;margin:8px 0 0}.ba-ok{background:#e1f3e8;color:#1a7a4c;border-radius:10px;padding:10px 12px;margin:10px 0 0}.ba-bad{background:#fbeadd;color:#a8460f;border-radius:10px;padding:10px 12px;margin:10px 0 0}';document.head.appendChild(st);
})();</script>`;
}

module.exports = { enabledFor, quote, bookPractice, clientScript };
