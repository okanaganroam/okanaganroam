'use strict';
const { DatabaseSync } = require('node:sqlite');
const { randomUUID } = require('node:crypto');
const path = require('node:path');
const mail = require('./trip-pilot-mail');

const tours = [
  {name:'Lakeside tasting morning',start:930,end:1330,time:'9:30 am–1:30 pm',seats:6,price:11500},
  {name:'West Kelowna vineyard afternoon',start:1230,end:1630,time:'12:30–4:30 pm',seats:8,price:13500},
  {name:'Downtown tasting walk',start:1500,end:1630,time:'3:00–4:30 pm',seats:6,price:5500}
];
const roomRate = 22000;
const roomCapacity = 8;
const money = cents => new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'}).format(cents/100);
const dayMillis = 86400000;
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
function reject(status,message){throw Object.assign(new Error(message),{status})}
function dateOk(day){
  if(typeof day!=='string' || !/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
  const parsed=new Date(day+'T12:00:00Z');
  return Number.isFinite(+parsed) && parsed.toISOString().startsWith(day);
}
function integer(value,min,max){return Number.isInteger(value) && value>=min && value<=max}
// Pilot estimates from the common downtown return point, including a 10-minute arrival buffer.
const dinnerAreas={downtown:{label:'Downtown Kelowna',travel:10},mission:{label:'Lower Mission',travel:25},west:{label:'West Kelowna',travel:40}};
function dinnerDetails(value){
  if(!value || !Object.hasOwn(dinnerAreas,value.area) || typeof value.time!=='string' ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.time))reject(400,'Choose a dinner time and area.');
  return {area:value.area,time:value.time};
}
const minutes=hhmm=>Math.floor(hhmm/100)*60+hhmm%100;
function beforeDinner(offers,bookedId,party,dinner){
  const area=dinnerAreas[dinner.area];
  const dinnerMinutes=Number(dinner.time.slice(0,2))*60+Number(dinner.time.slice(3));
  const booked=tours[bookedId];
  return offers.flatMap((offer,id)=>{
    if(id===bookedId || offer.seats<party)return [];
    const beforeBooked=minutes(offer.end)+10<=minutes(booked.start);
    const afterBooked=minutes(offer.start)>=minutes(booked.end)+10;
    if(!beforeBooked && !afterBooked)return [];
    const end=minutes(beforeBooked?booked.end:offer.end);
    const arrival=end+area.travel;
    if(arrival+10>dinnerMinutes)return [];
    return [{id,name:offer.name,time:offer.time,price:offer.price,arrival,travel:area.travel,buffer:10}];
  });
}
function createStore(filename,itineraryPage=process.env.TRIP_PILOT_PUBLIC_URL || 'http://localhost:38419/trip/booking-pilot',mailSettings=mail.settings()){
  const db=new DatabaseSync(filename);
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS bookings (
      token TEXT PRIMARY KEY, request_key TEXT UNIQUE NOT NULL, selection TEXT NOT NULL,
      day TEXT NOT NULL, tour INTEGER NOT NULL, seats INTEGER NOT NULL, receipt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS tours_by_day ON bookings(day,tour);
    CREATE TABLE IF NOT EXISTS test_card_orders(
      attempt TEXT PRIMARY KEY, order_key TEXT NOT NULL, signature TEXT NOT NULL, amount INTEGER NOT NULL,
      state TEXT NOT NULL CHECK(state IN ('authorized','voided','captured')), booking TEXT UNIQUE);
    CREATE UNIQUE INDEX IF NOT EXISTS one_test_capture ON test_card_orders(order_key) WHERE state='captured';
    CREATE TABLE IF NOT EXISTS test_supplier_confirmations(
      attempt TEXT NOT NULL REFERENCES test_card_orders(attempt), kind TEXT NOT NULL,
      reference TEXT NOT NULL UNIQUE, PRIMARY KEY(attempt,kind));
    CREATE TABLE IF NOT EXISTS organizer_contacts(token TEXT PRIMARY KEY REFERENCES bookings(token), email TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS group_ready_mail(token TEXT PRIMARY KEY,subject TEXT NOT NULL,body TEXT NOT NULL,link TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS mail_queue(
      token TEXT NOT NULL, version INTEGER NOT NULL, recipient TEXT NOT NULL, sender TEXT NOT NULL,
      first_attempt INTEGER, next_attempt INTEGER NOT NULL DEFAULT 0, sent INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(token,version)
    );
    CREATE TABLE IF NOT EXISTS itinerary_mail(
      token TEXT NOT NULL REFERENCES bookings(token), version INTEGER NOT NULL,
      subject TEXT NOT NULL, body TEXT NOT NULL, link TEXT NOT NULL,
      created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(token,version)
    );
    CREATE TABLE IF NOT EXISTS outings (token TEXT PRIMARY KEY REFERENCES bookings(token),day TEXT NOT NULL,tour INTEGER NOT NULL,seats INTEGER NOT NULL,amount INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS outings_by_day ON outings(day,tour);
    CREATE TABLE IF NOT EXISTS room_use(day TEXT PRIMARY KEY, rooms INTEGER NOT NULL);`);
  function validateEmail(email){
      if(!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)||email.length>254)
        reject(400,'Enter a valid organizer email address.');
      if(mailSettings && ![mailSettings.to,...(mailSettings.allowed||[])].some(address=>address.toLowerCase()===email.toLowerCase()))
        reject(400,'Use an approved preview email address for this test booking.');
  }
  function groupReady({group,draft,rooms,seats,total}){
    const link=new URL(itineraryPage);
    link.searchParams.set('group',group.id);
    link.hash=new URLSearchParams({review:group.owner}).toString();
    const subject='Your Okanagan group is ready to review';
    const summary=draft.size+' of '+draft.size+' travelers answered for '+draft.day+'. '+rooms+' room'+(rooms===1?'':'s')+
      ', '+seats+' tour seat'+(seats===1?'':'s')+', '+money(total)+' CAD total.';
    const body=[summary,'Review and book: '+link.href,'This private organizer link opens the latest choices. Booking requires your approval.','Okanagan Roam · Booking preview'].join('\n\n');
    const inserted=db.prepare('INSERT OR IGNORE INTO group_ready_mail(token,subject,body,link) VALUES(?,?,?,?)')
      .run(group.id,subject,body,link.href);
    if(inserted.changes && mailSettings)
      db.prepare('INSERT INTO mail_queue(token,version,recipient,sender) VALUES(?,0,?,?)').run(group.id,draft.email,mailSettings.from);
  }
  function deliverPreviewEmail(token,version){
    const trip=itinerary(token);
    const link=new URL(itineraryPage);
    link.searchParams.set('itinerary',token);
    const subject=version===1?'Your Okanagan test itinerary is confirmed':'Your updated Okanagan test itinerary';
    const intro=version===1?'Your test booking is confirmed.':'Your additional outing is confirmed. Here is your revised itinerary.';
    const body=[intro,trip.receipt,'Open or share your itinerary:',link.href,'Okanagan Roam · Booking preview'].join('\n\n');
    db.prepare('INSERT INTO itinerary_mail(token,version,subject,body,link) VALUES(?,?,?,?,?)')
      .run(token,version,subject,body,link.href);
    if(mailSettings){
      const contact=db.prepare('SELECT email FROM organizer_contacts WHERE token=?').get(token);
      // Older bookings used the designated pilot inbox at checkout.
      const recipient=contact?.email || mailSettings.to;
      db.prepare('INSERT INTO mail_queue(token,version,recipient,sender) VALUES(?,?,?,?)')
        .run(token,version,recipient,mailSettings.from);
    }
  }
  function nextEmail(retryWindow=23*3600000){
    const now=Date.now();
    // Never retry beyond the configured provider’s deduplication window.
    const leased=db.prepare(`UPDATE mail_queue SET first_attempt=COALESCE(first_attempt,?),next_attempt=?
      WHERE rowid=(SELECT q.rowid FROM mail_queue q WHERE q.sent=0 AND q.next_attempt<=?
        AND (q.first_attempt IS NULL OR q.first_attempt>?)
        AND NOT EXISTS(SELECT 1 FROM mail_queue prior WHERE prior.token=q.token AND prior.version<q.version AND prior.sent=0)
        ORDER BY q.rowid LIMIT 1) RETURNING token,version,recipient,sender`).get(now,now+60000,now,now-retryWindow);
    if(!leased)return null;
    if(leased.version===0)return {...leased,...db.prepare('SELECT subject,body,link FROM group_ready_mail WHERE token=?').get(leased.token)};
    return {...leased,...db.prepare('SELECT subject,body FROM itinerary_mail WHERE token=? AND version=?').get(leased.token,leased.version)};
  }
  function markEmailSent({token,version}){
    db.prepare('UPDATE mail_queue SET sent=1 WHERE token=? AND version=?').run(token,version);
  }
  function organizerInbox({token,organizer}={}){
    if(!uuid.test(token)||!uuid.test(organizer)||
      !db.prepare('SELECT 1 FROM bookings WHERE token=? AND request_key=?').get(token,organizer))
      reject(403,'Open your inbox in the browser used to book the trip.');
    return {messages:db.prepare('SELECT subject,body,link,created FROM itinerary_mail WHERE token=? ORDER BY version DESC').all(token)};
  }
  function availability(day){
    if(!dateOk(day))reject(400,'Choose a valid tour date.');
    const now=new Date();
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver'}).format(now);
    const clock=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'America/Vancouver',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now).replace(':',''));
    return tours.map((tour,id)=>{
      const used=db.prepare('SELECT COALESCE(SUM(seats),0) AS n FROM (SELECT seats FROM bookings WHERE day=? AND tour=? UNION ALL SELECT seats FROM outings WHERE day=? AND tour=?)').get(day,id,day,id).n;
      return {...tour,seats:day<today || (day===today && tour.start<=clock)?0:tour.seats-used};
    });
  }
  function reserve(input){
    const {key,day,tour,party,guests,stay,expected,pickup}=input||{};
    if(!uuid.test(key)||!dateOk(day)||!integer(tour,0,tours.length-1)||!integer(party,1,16)||
       !integer(guests,party,28)||!Number.isSafeInteger(expected)||typeof pickup!=='string'||pickup.length>150)
      reject(400,'Review the date, travelers and pickup location.');
    let nights=0;
    if(stay!==null){
      if(!stay||!dateOk(stay.arrive)||!dateOk(stay.leave)||!integer(stay.rooms,Math.ceil(guests/2),14)||
         day<stay.arrive||day>stay.leave)reject(400,'Review the stay dates and room count.');
      nights=(Date.parse(stay.leave)-Date.parse(stay.arrive))/dayMillis;
      if(!integer(nights,1,90))reject(400,'Choose a stay between one and 90 nights.');
    }
    const dinner=input.dinner==null?null:dinnerDetails(input.dinner);
    const details=[day,tour,party,guests,stay && [stay.arrive,stay.leave,stay.rooms],expected,pickup];
    if(dinner)details.push(dinner);
    const selection=JSON.stringify(details);
    const card=input.testPayment;
    if(card && (!uuid.test(card.attempt)||!['approve','tour-decline'].includes(card.scenario)))
      reject(400,'Choose a supported test payment scenario.');
    const nested=db.isTransaction;
    db.exec(nested?'SAVEPOINT reserve_booking':'BEGIN IMMEDIATE');
    try{
      const existing=db.prepare('SELECT token,selection FROM bookings WHERE request_key=?').get(key);
      const email=typeof input.email==='string'?input.email.trim():'';
      const signature=card?JSON.stringify([key,selection,email,card.scenario]):null;
      const decline={declined:true,message:'Tour declined. The test authorization was voided. No charge or room reservation remains.'};
      if(card){
        const prior=db.prepare('SELECT state,signature FROM test_card_orders WHERE attempt=?').get(card.attempt);
        if(prior && prior.signature!==signature)reject(409,'This payment attempt already has a different selection.');
        if(prior?.state==='voided'){
          db.exec(nested?'RELEASE reserve_booking':'COMMIT');return decline;
        }
      }
      if(existing){
        const contact=db.prepare('SELECT email FROM organizer_contacts WHERE token=?').get(existing.token);
        if((contact?.email||'')!==email || existing.selection!==selection)reject(409,'This checkout already has a different selection.');
        db.exec(nested?'RELEASE reserve_booking':'COMMIT');return {token:existing.token};
      }
      validateEmail(email);
      const offer=availability(day)[tour];
      if(offer.seats<party)reject(409,'That departure no longer has enough seats.');
      const lodging=stay?nights*stay.rooms*roomRate:0;
      const total=offer.price*party+lodging;
      if(expected!==total)reject(409,'The price changed. Review the updated total.');
      if(stay && stay.arrive<new Intl.DateTimeFormat('en-CA',{timeZone:'America/Vancouver'}).format(new Date()))reject(400,'Choose a current or future check-in date.');
      if(card){
        db.prepare("INSERT INTO test_card_orders(attempt,order_key,signature,amount,state) VALUES(?,?,?,?,'authorized')")
          .run(card.attempt,key,signature,total);
        db.exec('SAVEPOINT test_supplier_bookings');
      }
      for(let i=0;i<nights;i++){
        const night=new Date(Date.parse(stay.arrive)+i*dayMillis).toISOString().slice(0,10);
        const used=db.prepare('SELECT rooms FROM room_use WHERE day=?').get(night)?.rooms||0;
        if(used+stay.rooms>roomCapacity)reject(409,'Rooms are unavailable for this stay. You can book the tour alone.');
        db.prepare('INSERT INTO room_use VALUES(?,?) ON CONFLICT(day) DO UPDATE SET rooms=rooms+excluded.rooms').run(night,stay.rooms);
      }
      let roomRef,tourRef;
      if(card){
        const confirm=db.prepare('INSERT INTO test_supplier_confirmations VALUES(?,?,?)');
        if(stay){
          roomRef='ROOM-'+randomUUID();
          confirm.run(card.attempt,'room',roomRef);
        }
        // The test tour supplier responds only after the room inventory and confirmation exist.
        if(card.scenario==='tour-decline'){
          db.exec('ROLLBACK TO test_supplier_bookings; RELEASE test_supplier_bookings');
          db.prepare("UPDATE test_card_orders SET state='voided' WHERE attempt=?").run(card.attempt);
          db.exec(nested?'RELEASE reserve_booking':'COMMIT');return decline;
        }
        tourRef='TOUR-'+randomUUID();
        confirm.run(card.attempt,'tour',tourRef);
        db.exec('RELEASE test_supplier_bookings');
      }
      const token=randomUUID();
      const split=lodging && party<guests?money(offer.price+lodging/guests)+' per tour participant · '+money(lodging/guests)+' per stay-only guest':money(total/party)+' per person, equal split';
      const receipt=['Test reservation '+token.slice(0,8).toUpperCase(),day+' · '+party+' tour travelers',offer.time+' · '+offer.name,
        pickup?'Requested pickup: '+pickup:'Pickup and return: downtown Kelowna demo meeting point',
        ...(stay?['Downtown Kelowna guesthouse · '+stay.rooms+' room(s)','Check-in: '+stay.arrive+' · Checkout: '+stay.leave]:[]),
        ...(dinner?['Dinner plan: '+dinner.time+' · '+dinnerAreas[dinner.area].label+' · '+day]:[]),
        'Trip total: '+money(total)+' CAD · '+split,
        ...(card?['Test card charged '+money(total)+' CAD once.',...(stay?['Test room confirmation: '+roomRef]:[]),'Test tour confirmation: '+tourRef]:[]),
        'Test inventory only. No real charge.'].join('\n');
      db.prepare('INSERT INTO bookings VALUES(?,?,?,?,?,?,?)').run(token,key,selection,day,tour,party,receipt);
      db.prepare('INSERT INTO organizer_contacts VALUES(?,?)').run(token,email);
      if(card)db.prepare("UPDATE test_card_orders SET state='captured',booking=? WHERE attempt=? AND state='authorized'").run(token,card.attempt);
      deliverPreviewEmail(token,1);
      db.exec(nested?'RELEASE reserve_booking':'COMMIT');return {token};
    }catch(error){db.exec(nested?'ROLLBACK TO reserve_booking; RELEASE reserve_booking':'ROLLBACK');throw error}
  }
  function itinerary(token){
    const row=uuid.test(token)&&db.prepare('SELECT receipt,selection FROM bookings WHERE token=?').get(token);
    if(!row)reject(404,'This itinerary could not be found.');
    const [day,tour,party,,,baseTotal,,dinner=null]=JSON.parse(row.selection);
    const extra=db.prepare('SELECT tour,amount FROM outings WHERE token=?').get(token);
    const total=baseTotal+(extra?.amount||0);
    let receipt=row.receipt;
    if(extra){
      const outing=tours[extra.tour];
      // Keep the original receipt's quoted split, including the stay-only guests' share.
      receipt=receipt.split('\n').map(line=>{
        if(!line.startsWith('Trip total: '))return line;
        const split=line.slice(line.indexOf(' CAD · ')+7).replace(/^\$([\d,.]+)/,(_,amount)=>
          money(Math.round(Number(amount.replaceAll(',',''))*100)+extra.amount/party));
        return 'Added outing: '+outing.time+' · '+outing.name+' · '+money(extra.amount)+' for '+party+
          '\nTrip total: '+money(total)+' CAD · '+split;
      }).join('\n');
    }
    return {receipt,day,party,dinner,bookedTour:tour,total,addedTour:extra?.tour??null};
  }
  function dinnerOptions(token,override){
    const trip=itinerary(token);
    const dinner=override?dinnerDetails(override):trip.dinner;
    if(!dinner)reject(400,'Enter the dinner time and area first.');
    return {...dinner,location:dinnerAreas[dinner.area].label,party:trip.party,
      options:trip.addedTour!==null?[]:beforeDinner(availability(trip.day),trip.bookedTour,trip.party,dinner)};
  }
  function addOuting(input){
    const {token,organizer,tour,amount,expectedTotal,dinner}=input||{};
    if(!uuid.test(token)||!uuid.test(organizer)||
      !db.prepare('SELECT 1 FROM bookings WHERE token=? AND request_key=?').get(token,organizer))
      reject(403,'Open this trip in the browser used to book it.');
    if(!integer(tour,0,tours.length-1)||!Number.isSafeInteger(amount)||!Number.isSafeInteger(expectedTotal))
      reject(400,'Review the outing and total.');
    db.exec('BEGIN IMMEDIATE');
    try{
      const trip=itinerary(token);
      if(trip.addedTour!==null){
        const saved=db.prepare('SELECT amount FROM outings WHERE token=?').get(token);
        if(trip.addedTour!==tour || saved.amount!==amount || expectedTotal!==trip.total)
          reject(409,'This itinerary has changed. Reopen it to review the total.');
      }else{
        const offer=dinnerOptions(token,trip.dinner?null:dinner).options.find(o=>o.id===tour);
        if(!offer)reject(409,'The outing no longer fits or has too few seats. Check options again.');
        if(amount!==offer.price*trip.party || expectedTotal!==trip.total+amount)
          reject(409,'The price changed. Check options again.');
        db.prepare('INSERT INTO outings VALUES(?,?,?,?,?)').run(token,trip.day,tour,trip.party,amount);
        deliverPreviewEmail(token,2);
      }
      db.exec('COMMIT');
      return {token};
    }catch(error){db.exec('ROLLBACK');throw error}
  }
  const groups=require('./trip-pilot-groups')(db,{tours,roomRate,dateOk,reserve,validateEmail,groupReady,availability});
  return {groups,availability,reserve,itinerary,dinnerOptions,addOuting,organizerInbox,nextEmail,markEmailSent,close:()=>db.close()};
}
let active;
// Hosted pilots must use their own HTTPS links, mounted volume and sender.
function hostedConfigReady(env,sender){
  try{
    const url=new URL(env.TRIP_PILOT_PUBLIC_URL);
    if(url.protocol!=='https:' || url.hostname!==env.RAILWAY_PUBLIC_DOMAIN || !sender)return false;
    if(!env.RAILWAY_VOLUME_MOUNT_PATH || !path.isAbsolute(env.TRIP_PILOT_DB||''))return false;
    const relative=path.relative(env.RAILWAY_VOLUME_MOUNT_PATH,env.TRIP_PILOT_DB);
    return relative!=='' && relative!=='..' && !relative.startsWith('..'+path.sep);
  }catch{return false}
}
exports.hostedConfigReady=hostedConfigReady;
exports.enabled=()=>process.env.TRIP_BOOKING_PILOT==='1' && (!process.env.RAILWAY_ENVIRONMENT_ID ||
  hostedConfigReady(process.env,mail.settings()));
exports.store=()=>{
  if(!active){
    active=createStore(process.env.TRIP_PILOT_DB||path.join(__dirname,'trip-pilot.sqlite'));
    mail.startDelivery(active);
  }
  return active;
};
exports.createStore=createStore;
exports.roomRate=roomRate;
