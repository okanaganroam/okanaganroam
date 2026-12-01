'use strict';

// Only interpret counts attached to tour participation. Conflicting or missing counts need a reply.
function tourHeadcount(text,size){
  const numbers='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen'.split(' ');
  const subject='(all|everyone|both|none|no one|'+numbers.join('|')+'|\\d+)';
  const tour='(?:the |a |our )?(?:wine |winery |vineyard )?tour';
  const pattern=new RegExp('\\b'+subject+'(?: of us| people| travelers| travellers)?\\s+(?:(?:is|are|will|would|wants? to|want to)\\s+)?'+
    '(?:(skip(?:s|ping)?|miss(?:es|ing)?|opt(?:s|ing)? out of|won.t join|doesn.t want|don.t want|not joining)'+
    '|(join(?:s|ing)?|do(?:ing)?|tak(?:e|es|ing)|want(?:s)?(?: to join)?|go(?:ing)? on))\\s+'+tour+'\\b','gi');
  const counts=new Set();
  for(const match of text.matchAll(pattern)){
    const who=match[1].toLowerCase();
    const n=who==='all'||who==='everyone'?size:who==='both'?2:who==='none'||who==='no one'?0:
      /^\d+$/.test(who)?Number(who):numbers.indexOf(who);
    counts.add(match[2]?size-n:n);
  }
  if(counts.size!==1)return null;
  const [value]=counts;
  return value>=0 && value<=size?value:null;
}

// Rendered inside both Build My Trip composers. Unrelated messages continue through the planner.
function installGroupChat(api,groupsPage,tourHeadcount){
  const formIds=['t3Form','v4ChatForm'];
  const words=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen'];
  const num='(\\d+|'+words.join('|')+')';
  function count(text,pattern){
    const match=text.match(new RegExp(pattern,'i'));
    return match ? (/^\d+$/.test(match[1])?Number(match[1]):words.indexOf(match[1].toLowerCase())) : null;
  }
  function field(id){return document.getElementById(id)?.value||''}
  const price=n=>new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(n/100);
  const nextDate=(day,n)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
  let sequence=0;
  document.addEventListener('submit',async event=>{
    const form=event.target;
    if(!formIds.includes(form.id))return;
    const generation=++sequence;
    document.getElementById('groupChatQuote')?.remove();
    const text=(form.querySelector('#t3Input,#v4ChatIn')?.value||'').toLowerCase();
    if(!(/wine|winery|vineyard/.test(text)&&/tour/.test(text)&&/room|hotel|stay|accommodation/.test(text)) || /whistler|\b(?:exclude|without|no) (?:a |the )?wine tour/.test(text))return;
    if(!/shar(?:e|ed|ing)|only one|just one|one of us/.test(text))return;
    event.preventDefault();event.stopImmediatePropagation();
    const card=document.createElement('section');card.id='groupChatQuote';card.className='t3-group-quote';
    card.setAttribute('aria-label','Group trip estimate');
    form.insertAdjacentElement('afterend',card);
    card.innerHTML='<h2>Your group estimate</h2><p>Kelowna wine tour and shared accommodation · sample prices in CAD</p><div class="groupFields"><label>Tour and check-in date<input type="date" name="day" required></label><label>Nights<input type="number" name="nights" min="1" max="90" required></label><label>Travelers<input type="number" name="size" min="2" max="16" required></label><label>Rooms<input type="number" name="rooms" min="1" max="14" required></label><label>Joining the tour<input type="number" name="seats" min="1" max="16" required></label></div><label>Available departure<select name="departure"></select></label><p class="groupMoney" aria-live="polite"></p><label>Organizer email<input type="email" autocomplete="email" name="email" required placeholder="you@example.com"></label><button type="button">Ask my group</button><p role="status"></p>';
    const input=k=>card.querySelector('[name="'+k+'"]');
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const size=count(text,num+'\\s+(?:of us|people|travelers|travellers|friends|adults)')??(Number(field('t3Adults'))||2);
    const seats=tourHeadcount(text,size);
    input('size').value=size;input('seats').value=seats??'';
    input('rooms').value=count(text,num+'\\s+rooms?\\b')??(Number(field('t3Rooms'))||Math.ceil(size/2));
    input('day').min=today;
    input('day').value=field('t3Arrive')||text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0]||(/\btoday\b/.test(text)?today:nextDate(today,1));
    const stayDays=(Date.parse(field('t3Leave'))-Date.parse(input('day').value))/86400000;
    input('nights').value=count(text,num+'\\s+nights?')??(stayDays>0?stayDays:1);
    const money=card.querySelector('.groupMoney'),notice=card.querySelector('[role="status"]'),ask=card.querySelector('button');
    let offers=[],rate,quotedDay,request=0;
    function quote(){
      const size=+input('size').value,seats=+input('seats').value,rooms=+input('rooms').value,nights=+input('nights').value;
      const menu=input('departure'),previous=menu.value;
      menu.replaceChildren();
      if(quotedDay!==input('day').value)return null;
      if(input('seats').value===''){money.textContent='How many travelers are joining the wine tour? Enter the number above.';return null}
      if(seats===0){money.textContent='No tour guests selected. This pilot plans stays with at least one tour guest.';return null}
      if(![...card.querySelectorAll('input:not([type=email])')].every(el=>el.checkValidity()) || seats>size || rooms<Math.ceil(size/2)){
        money.textContent='Review the group counts. Each room sleeps two, and tour guests must be part of the group.';return null;
      }
      offers.forEach((tour,id)=>{
        if(tour.seats>=seats)menu.add(new Option(tour.name+' · '+tour.time+' · '+tour.seats+' seats · '+price(tour.price)+' per person',String(id)));
      });
      if(!menu.options.length){money.textContent='No sample departure has enough seats on this date. Choose another day or update the tour count.';return null}
      if([...menu.options].some(o=>o.value===previous))menu.value=previous;
      const tourId=Number(menu.value),offer=offers[tourId];
      const stay=rooms*nights*rate,total=stay+seats*offer.price;
      money.textContent=rooms+' room(s) × '+nights+' night(s): '+price(stay)+' · '+seats+' tour seat(s): '+price(offer.price*seats)+'\nTrip total: '+price(total)+' CAD\n'+price(stay/size+offer.price)+' per person joining the tour'+(seats<size?' · '+price(stay/size)+' per person sharing the room only':'');
      return {size,seats,rooms,nights,tourId};
    }
    async function checkDay(){
      const id=++request;quotedDay=null;input('departure').replaceChildren();ask.disabled=true;money.textContent='Checking sample prices…';
      try{
        const day=input('day').value;
        const res=await fetch(api+'availability?day='+encodeURIComponent(day));
        if(!res.ok)throw Error();
        const data=await res.json();if(id!==request||generation!==sequence)return;
        offers=data.tours;rate=data.roomRate;quotedDay=day;ask.disabled=!quote();
      }catch{if(id===request)money.textContent='Could not load the sample quote. Select a date to try again.'}
    }
    card.addEventListener('input',e=>{
      notice.textContent='';
      if(e.target===input('day'))checkDay();
      else ask.disabled=!quote();
    });
    const owner=crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('').replace(/^(........)(....)(....)(....)(............)$/,'$1-$2-$3-$4-$5');
    ask.onclick=async()=>{
      const q=quote();if(!q||!input('email').reportValidity())return;
      ask.disabled=true;
      try{
        const day=input('day').value;
        const res=await fetch(api+'group-create',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({owner,email:input('email').value.trim(),size:q.size,day,tour:q.tourId,stay:{rooms:q.rooms,arrive:day,leave:nextDate(day,q.nights)},proposedSeats:q.seats})});
        const data=await res.json();if(!res.ok)throw Object.assign(Error(data.error||'Unable to create group.'),{status:res.status});
        localStorage.setItem('groupOwner:'+data.id,owner);
        location.assign(groupsPage+'?group='+encodeURIComponent(data.id));
      }catch(error){notice.textContent=error.message;if(error.status===409)await checkDay();else ask.disabled=!quote()}
    };
    card.scrollIntoView({block:'nearest'});await checkDay();
  },true);
}
function markup(api,groupsPage){
  return '<style>.t3-group-quote{margin:16px 0;padding:20px;background:#fffdf8;color:#25372f;border:1px solid #dad6c9;border-radius:12px}.t3-group-quote h2{margin:0}.t3-group-quote label{display:block;font-weight:600}.t3-group-quote input{display:block;width:100%;padding:7px;box-sizing:border-box}.t3-group-quote .groupFields{display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:8px}.groupMoney{white-space:pre-line;line-height:1.6}.t3-group-quote button{margin-top:10px;border:0;border-radius:8px;padding:10px 16px;background:#235347;color:white;font-weight:bold}</style><script>('+installGroupChat.toString()+')('+JSON.stringify(api)+','+JSON.stringify(groupsPage)+',('+tourHeadcount.toString()+'));</script>';
}
module.exports={markup,tourHeadcount};
