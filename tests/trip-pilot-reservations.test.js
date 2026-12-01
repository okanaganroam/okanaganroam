'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {mkdtempSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const path=require('node:path');
const {createStore}=require('../trip-pilot-reservations');

test('inventory, price checks, retries and room rollback survive reopening the database',t=>{
  const dir=mkdtempSync(path.join(tmpdir(),'roam-pilot-'));
  const file=path.join(dir,'inventory.sqlite');
  let store=createStore(file);
  t.after(()=>{store.close();rmSync(dir,{recursive:true,force:true})});
  function order(day,party,rooms,nights=1){
    const leave=new Date(Date.parse(day)+nights*86400000).toISOString().slice(0,10);
    return {key:randomUUID(),email:'organizer@example.test',day,party,tour:0,guests:party,pickup:'',
      stay:rooms?{arrive:day,leave,rooms}:null,expected:party*11500+rooms*nights*22000};
  }
  const first='2090-08-14',second='2090-08-15';
  store.reserve(order(second,2,8));
  assert.throws(()=>store.reserve(order(first,2,1,2)),/Rooms are unavailable/);
  assert.equal(store.availability(first)[0].seats,6);
  const allRooms=order(first,4,8);
  assert.throws(()=>store.reserve({...allRooms,expected:100}),/price changed/);
  const {token}=store.reserve(allRooms);
  const receipt=store.itinerary(token);
  store.close();store=createStore(file);
  assert.deepEqual(store.itinerary(token),receipt);
  assert.equal(store.reserve(allRooms).token,token);
  assert.throws(()=>store.reserve({...allRooms,pickup:'different hotel'}),/different selection/);
  assert.equal(store.availability(first)[0].seats,2);
  assert.throws(()=>store.reserve(order(first,4,0)),/enough seats/);
});

test('before-dinner suggestions use the saved booking, available seats and dinner area',t=>{
  const store=createStore(':memory:');
  t.after(()=>store.close());
  const day='2090-06-18';
  const order={key:randomUUID(),email:'organizer@example.test',day,tour:0,party:4,guests:4,pickup:'',stay:null,expected:46000,
    dinner:{time:'16:50',area:'downtown'}};
  const {token}=store.reserve(order);
  const fits=store.dinnerOptions(token);
  assert.equal(fits.party,4);
  assert.deepEqual(fits.options.map(o=>o.name),['Downtown tasting walk']);
  assert.equal(fits.options[0].arrival,16*60+40);
  assert.equal(store.dinnerOptions(token,{time:'16:49',area:'downtown'}).options.length,0);
  assert.equal(store.dinnerOptions(token,{time:'16:50',area:'west'}).options.length,0);
  store.reserve({...order,key:randomUUID(),tour:2,expected:22000});
  assert.equal(store.dinnerOptions(token).options.length,0);
});

test('organizer approval adds the outing once and keeps stay-only pricing',t=>{
  const store=createStore(':memory:');t.after(()=>store.close());
  const day='2090-06-20';
  const order={key:randomUUID(),email:'organizer@example.test',day,tour:0,party:4,guests:5,pickup:'',stay:{rooms:3,arrive:day,leave:'2090-06-21'},expected:112000,dinner:{time:'18:00',area:'downtown'}};
  const {token}=store.reserve(order);
  const approval={token,organizer:order.key,tour:2,amount:22000,expectedTotal:134000};
  assert.throws(()=>store.addOuting({...approval,organizer:randomUUID()}),/browser/);
  assert.throws(()=>store.addOuting({...approval,expectedTotal:120000}),/price/);
  store.addOuting(approval);store.addOuting(approval);
  const trip=store.itinerary(token);
  assert.equal(trip.total,134000);
  assert.match(trip.receipt,/\$302.00 per tour participant · \$132.00 per stay-only guest/);
  assert.equal(store.availability(day)[2].seats,2);
  assert.deepEqual(store.dinnerOptions(token).options,[]);
});

test('seats taken after the suggestion leave the original booking intact',t=>{
  const store=createStore(':memory:');t.after(()=>store.close());
  const order={key:randomUUID(),email:'organizer@example.test',day:'2090-06-21',tour:0,party:4,guests:4,pickup:'',stay:null,expected:46000,dinner:{time:'18:00',area:'downtown'}};
  const {token}=store.reserve(order);
  assert.equal(store.dinnerOptions(token).options.length,1);
  store.reserve({...order,key:randomUUID(),tour:2,expected:22000});
  assert.throws(()=>store.addOuting({token,organizer:order.key,tour:2,amount:22000,expectedTotal:68000}),/too few seats/);
  assert.equal(store.itinerary(token).total,46000);
});

test('checkout and outing emails retain distinct snapshots and deliver once in order',async t=>{
  const config={to:'test@example.test',allowed:['organizer@example.test'],from:'roam@example.test'};
  const store=createStore(':memory:','https://example.test/preview/',config);
  t.after(()=>store.close());
  const order={key:randomUUID(),email:'organizer@example.test',day:'2090-06-22',tour:0,party:4,guests:4,pickup:'',stay:null,
    expected:46000,dinner:{time:'18:00',area:'downtown'}};
  for(const email of ['', 'invalid', 'other@example.test'])assert.throws(()=>store.reserve({...order,email}),/email/);
  const {token}=store.reserve(order);store.reserve(order);
  assert.throws(()=>store.reserve({...order,email:config.to}),/different selection/);
  assert.equal(JSON.stringify(store.itinerary(token)).includes(order.email),false);
  const addition={organizer:order.key,token,tour:2,amount:22000,expectedTotal:68000};
  assert.throws(()=>store.addOuting({...addition,amount:1}));
  store.addOuting(addition);store.addOuting(addition);
  assert.throws(()=>store.organizerInbox({token,organizer:randomUUID()}));
  const {messages}=store.organizerInbox({token,organizer:order.key});
  assert.equal(messages.length,2);
  assert.match(messages[0].body,/680.00 CAD · \$170.00 per person/);
  assert.match(messages[1].body,/460.00 CAD · \$115.00 per person/);
  assert.equal(messages[0].link,messages[1].link);
  const delivered=[];
  const worker=require('../trip-pilot-mail').startDelivery(store,config,async message=>delivered.push([message.version,message.recipient,message.body]));
  t.after(worker.stop);
  await Promise.all([worker.tick(),worker.tick()]);await worker.tick();await worker.tick();
  assert.deepEqual(delivered,[[1,order.email,messages[1].body],[2,order.email,messages[0].body]]);
});

test('Brevo receives a stable deduplication key and only the configured recipient',async t=>{
  const config={to:'test@example.test',from:'roam@example.test',provider:'brevo',key:'mock',retryWindow:840000};
  const calls=[];
  const item={token:randomUUID(),version:1,recipient:config.to,sender:config.from,subject:'test',body:'receipt'};
  const store={nextEmail(window){assert.equal(window,840000);return item},markEmailSent(){}};
  t.mock.method(global,'fetch',async(url,options)=>{
    assert.equal(url,'https://api.brevo.com/v3/smtp/email');
    calls.push(JSON.parse(options.body));return {ok:true};
  });
  const worker=require('../trip-pilot-mail').startDelivery(store,config);
  t.after(worker.stop);
  await worker.tick();await worker.tick();
  assert.deepEqual(calls[0],calls[1]);
  assert.deepEqual(calls[0].to,[{email:config.to}]);
  assert.match(calls[0].headers.idempotencyKey,/^[0-9a-f]{8}-[0-9a-f]{4}-4/);
});

test('each booking keeps its own recipient as new trips and updates arrive',t=>{
  const first='first@example.test',second='second@example.test';
  const store=createStore(':memory:','https://example.test/trip',{to:first,allowed:[second],from:'roam@example.test'});
  t.after(()=>store.close());
  const order={key:randomUUID(),email:first,day:'2090-09-07',tour:0,party:2,guests:2,stay:null,pickup:'',
    expected:23000,dinner:{time:'18:00',area:'downtown'}};
  const booking=store.reserve(order);
  store.reserve({...order,email:second,key:randomUUID()});
  store.addOuting({token:booking.token,organizer:order.key,tour:2,amount:11000,expectedTotal:34000});
  for(const address of [first,second,first]){
    const item=store.nextEmail();
    assert.equal(item.recipient,address);store.markEmailSent(item);
  }
  assert.equal(store.nextEmail(),null);
});

test('group replies set per-person prices and atomically book the approved quantities',t=>{
  const store=createStore(':memory:');t.after(()=>store.close());
  const owner=randomUUID(), day='2090-07-01';
  const {id}=store.groups('group-create',{owner,email:'test@example.test',day,tour:0,size:2,stay:{rooms:1,arrive:day,leave:'2090-07-02'}});
  const one={id,guest:randomUUID(),name:'Alex',joining:true};
  const two={id,guest:randomUUID(),name:'Sam',joining:false};
  assert.equal(store.groups('group-reply',one).mine.cost,22500);
  assert.equal(store.groups('group-reply',two).mine.cost,11000);
  const view=()=>store.groups('group-view',{id,owner});
  const book={id,owner,revision:view().revision,total:33500,email:'test@example.test'};
  assert.equal(view().seats,1);
  assert.throws(()=>store.groups('group-book',{...book,owner:randomUUID()}),/organizer/);
  store.groups('group-reply',{...two,joining:true});
  assert.throws(()=>store.groups('group-book',book),/Refresh/);
  store.groups('group-reply',two);book.revision=view().revision;
  const seats=store.availability(day)[0].seats;
  const booking=store.groups('group-book',book);
  assert.deepEqual(store.groups('group-book',book),booking);
  assert.equal(store.availability(day)[0].seats,seats-1);
  const trip=store.itinerary(booking.token);
  assert.match(trip.receipt,/1 room\(s\)/);assert.equal(trip.total,33500);
  assert.throws(()=>store.groups('group-reply',one),/already been booked/);
});

test('the final response queues one organizer link showing the live group summary',t=>{
 const email='test@example.test',owner=randomUUID(),day='2090-07-03';
 const store=createStore(':memory:','https://example.test/trip',{to:email,from:email});t.after(()=>store.close());
 const {id}=store.groups('group-create',{owner,email,day,tour:0,size:2,stay:{rooms:1,arrive:day,leave:'2090-07-04'}});
 const reply={id,guest:randomUUID(),name:'Alex',joining:true};
 store.groups('group-reply',reply);assert.equal(store.nextEmail(),null);
 const last={id,guest:randomUUID(),name:'Sam',joining:false};
 store.groups('group-reply',last);
 const msg=store.nextEmail();assert.equal(msg.recipient,email);assert.match(msg.body,/1 room, 1 tour seat, \$335.00 CAD/);
 const link=new URL(msg.link);assert.equal(link.searchParams.get('group'),id);
 assert.equal(new URLSearchParams(link.hash.slice(1)).get('review'),owner);
 store.markEmailSent(msg);store.groups('group-reply',last);store.groups('group-reply',{...last,joining:true});
 assert.equal(store.nextEmail(),null);assert.equal(store.groups('group-view',{id,owner}).total,45000);
 assert.equal(store.groups('group-view',{id}).email,undefined);
});

test('chat seat counts distinguish participants, nonparticipants and ambiguous messages',()=>{
  const {tourHeadcount}=require('../trip-group-chat');
  for(const [text,size,seats] of [
    ['Two of us share a room and only one wants a wine tour.',2,1],
    ['Two of us share a room and both want to join the wine tour.',2,2],
    ['Three of us share two rooms and only one is skipping the wine tour.',3,2],
    ['Eight of us share four rooms and all want a wine tour.',8,8],
    ['Two of us share a room and may do a wine tour.',2,null],
    ['Only one night in a shared room and maybe a wine tour.',2,null]
  ])assert.equal(tourHeadcount(text,size),seats,text);
});

test('a draft cannot invite more people onto a departure than there are seats',t=>{
  const store=createStore(':memory:');t.after(()=>store.close());
  const draft={owner:randomUUID(),email:'test@example.test',day:'2090-07-08',size:8,proposedSeats:8,tour:0};
  assert.throws(()=>store.groups('group-create',draft),/enough seats/);
  const {id}=store.groups('group-create',{...draft,tour:1});
  const view=store.groups('group-view',{owner:draft.owner,id});
  assert.equal(view.proposedSeats,8);assert.equal(view.price,13500);
});

test('Railway pilot requires its own HTTPS base, a database on the volume and a sender',()=>{
  const {hostedConfigReady}=require('../trip-pilot-reservations');
  const env={RAILWAY_PUBLIC_DOMAIN:'beta.example.com',RAILWAY_VOLUME_MOUNT_PATH:'/data',
    TRIP_PILOT_PUBLIC_URL:'https://beta.example.com/trip',TRIP_PILOT_DB:'/data/pilot.sqlite'};
  assert.equal(hostedConfigReady(env,true),true);
  assert.equal(hostedConfigReady(env,null),false);
  assert.equal(hostedConfigReady({...env,TRIP_PILOT_DB:'/data-old/pilot.sqlite'},true),false);
  assert.equal(hostedConfigReady({...env,TRIP_PILOT_PUBLIC_URL:'http://localhost/trip'},true),false);
});

test('CAD 335 test card: decline releases the room; retries across restart capture only once',t=>{
  const {DatabaseSync}=require('node:sqlite');
  const dir=mkdtempSync(path.join(tmpdir(),'roam-card-'));
  const file=path.join(dir,'inventory.sqlite');
  let store=createStore(file);
  const ledger=new DatabaseSync(file,{readOnly:true});
  t.after(()=>{ledger.close();store.close();rmSync(dir,{recursive:true,force:true})});
  const day='2090-07-12',order={key:randomUUID(),email:'test@example.test',day,tour:0,party:1,guests:2,
    stay:{rooms:1,arrive:day,leave:'2090-07-13'},expected:33500,pickup:'',
    testPayment:{attempt:randomUUID(),scenario:'tour-decline'}};
  const scalar=sql=>Object.values(ledger.prepare(sql).get())[0];
  // Preserve a different party's existing room and seat on the same date.
  store.reserve({...order,key:randomUUID(),testPayment:null});
  const baseline=store.availability(day)[0].seats;
  assert.equal(store.reserve(order).declined,true);
  store.close();store=createStore(file);
  assert.equal(store.reserve(order).declined,true);
  assert.equal(scalar("SELECT COUNT(*) FROM test_card_orders WHERE state='voided'"),1);
  assert.equal(scalar("SELECT COUNT(*) FROM test_card_orders WHERE state='captured'"),0);
  assert.equal(scalar('SELECT COUNT(*) FROM test_supplier_confirmations'),0);
  assert.equal(scalar('SELECT rooms FROM room_use'),1);
  assert.equal(scalar('SELECT COUNT(*) FROM bookings'),1);
  assert.equal(scalar('SELECT COUNT(*) FROM itinerary_mail'),1);
  assert.equal(store.availability(day)[0].seats,baseline);
  const approved={...order,testPayment:{attempt:randomUUID(),scenario:'approve'}};
  const saved=store.reserve(approved);
  store.close();store=createStore(file);
  assert.deepEqual(store.reserve(approved),saved);
  assert.deepEqual(store.reserve({...approved,testPayment:{...approved.testPayment,attempt:randomUUID()}}),saved);
  assert.equal(scalar("SELECT COUNT(*) FROM test_card_orders WHERE state='captured'"),1);
  assert.equal(scalar("SELECT SUM(amount) FROM test_card_orders WHERE state='captured'"),33500);
  assert.equal(scalar('SELECT COUNT(*) FROM test_supplier_confirmations'),2);
  assert.equal(scalar('SELECT rooms FROM room_use'),2);
  assert.equal(store.availability(day)[0].seats,baseline-1);
  assert.match(store.itinerary(saved.token).receipt,/Test card charged \$335.00 CAD once/);
});

test('group stays open after a test tour decline and closes once after a successful retry',t=>{
  const store=createStore(':memory:');t.after(()=>store.close());
  const owner=randomUUID(),email='test@example.test',day='2090-07-14';
  const {id}=store.groups('group-create',{owner,email,day,tour:0,size:2,
    stay:{rooms:1,arrive:day,leave:'2090-07-15'}});
  store.groups('group-reply',{id,guest:randomUUID(),name:'Alex',joining:true});
  store.groups('group-reply',{id,guest:randomUUID(),name:'Sam',joining:false});
  const view=()=>store.groups('group-view',{id,owner});
  const order={id,owner,email,revision:view().revision,total:33500,testPayment:{attempt:randomUUID(),scenario:'tour-decline'}};
  assert.equal(store.groups('group-book',order).declined,true);
  assert.equal(view().booked,false);
  assert.equal(store.availability(day)[0].seats,6);
  const approved={...order,testPayment:{attempt:randomUUID(),scenario:'approve'}};
  const {token}=store.groups('group-book',approved);
  assert.equal(store.groups('group-book',approved).token,token);
  assert.equal(view().booked,true);
  assert.equal(store.availability(day)[0].seats,5);
  assert.match(store.itinerary(token).receipt,/Test card charged \$335.00 CAD once/);
});
