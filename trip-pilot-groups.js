'use strict';
const {randomUUID}=require('node:crypto');
const validKey=value=>typeof value==='string' && /^[a-f0-9-]{36}$/i.test(value);
function fail(status,message){throw Object.assign(new Error(message),{status})}

module.exports=function groupPlanner(db,{tours,roomRate,dateOk,reserve,validateEmail,groupReady,availability}){
  db.exec(`CREATE TABLE IF NOT EXISTS trip_groups(
    id TEXT PRIMARY KEY, owner TEXT UNIQUE NOT NULL, draft TEXT NOT NULL, revision INTEGER DEFAULT 0,
    booking TEXT);
    CREATE TABLE IF NOT EXISTS group_replies(
    group_id TEXT NOT NULL, guest TEXT NOT NULL, name TEXT NOT NULL, joining INTEGER NOT NULL,
    PRIMARY KEY(group_id,guest));`);
  function handle(action,input){
    if(!input || typeof input!=='object')fail(400,'Invalid group request.');
    db.exec('BEGIN IMMEDIATE');
    try{
      const result=process(action,input);
      db.exec('COMMIT');return result;
    }catch(error){db.exec('ROLLBACK');throw error}
  }
  function process(action,i){
    if(action==='group-create'){
      if(!validKey(i.owner)||!Number.isInteger(i.size)||i.size<2||i.size>16||
        !Number.isInteger(i.tour)||!tours[i.tour]||!dateOk(i.day))fail(400,'Choose a date, tour and 2–16 travelers.');
      let lodging=0;
      if(i.stay){
        const {arrive,leave,rooms}=i.stay;
        const nights=(Date.parse(leave)-Date.parse(arrive))/86400000;
        if(!dateOk(arrive)||!dateOk(leave)||arrive>i.day||leave<i.day||nights<1||nights>90||
          !Number.isInteger(rooms)||rooms<Math.ceil(i.size/2)||rooms>14)fail(400,'Review the room count and stay dates.');
        lodging=nights*rooms*roomRate;
      }
      const email=typeof i.email==='string'?i.email.trim():'';
      validateEmail(email);
      const proposedSeats=Number.isInteger(i.proposedSeats) && i.proposedSeats>=1 && i.proposedSeats<=i.size?i.proposedSeats:undefined;
      const draft=JSON.stringify({email,proposedSeats,day:i.day,tour:i.tour,size:i.size,stay:i.stay||null,lodging,dinner:i.dinner||null,pickup:i.pickup||''});
      const existing=db.prepare('SELECT id,draft FROM trip_groups WHERE owner=?').get(i.owner);
      if(existing && existing.draft!==draft)fail(409,'This group was already created.');
      if(existing)return {id:existing.id};
      if(i.proposedSeats!==undefined && proposedSeats===undefined)fail(400,'Review the tour guest count.');
      if(availability(i.day)[i.tour].seats<(proposedSeats??1))
        fail(409,'This departure no longer has enough seats. Review the available departures before inviting your group.');
      const id=randomUUID();
      db.prepare('INSERT INTO trip_groups(id,owner,draft) VALUES(?,?,?)').run(id,i.owner,draft);return {id};
    }
    if(!validKey(i.id))fail(404,'Group not found.');
    const group=db.prepare('SELECT * FROM trip_groups WHERE id=?').get(i.id);
    if(!group)fail(404,'Group not found.');
    const d=JSON.parse(group.draft),offer=tours[d.tour],owner=i.owner===group.owner;
    const replies=()=>db.prepare('SELECT guest,name,joining FROM group_replies WHERE group_id=? ORDER BY rowid').all(i.id);
    if(action==='group-reply'){
      if(group.booking)fail(409,'This trip has already been booked.');
      if(!validKey(i.guest)||typeof i.name!=='string'||!i.name.trim()||i.name.trim().length>60||
        typeof i.joining!=='boolean')fail(400,'Enter your name and choose whether to join.');
      const rows=replies(),prior=rows.find(r=>r.guest===i.guest);
      if(!prior && rows.length>=d.size)fail(409,'Everyone in this group has already answered.');
      const name=i.name.trim(),joining=Number(i.joining);
      if(!prior || name!==prior.name || joining!==prior.joining){
        db.prepare('INSERT INTO group_replies VALUES(?,?,?,?) ON CONFLICT(group_id,guest) DO UPDATE SET name=excluded.name,joining=excluded.joining').run(i.id,i.guest,name,joining);
        db.prepare('UPDATE trip_groups SET revision=revision+1 WHERE id=?').run(i.id);group.revision++;
      }
    }
    const rows=replies();
    const people=rows.map((r,index)=>({name:r.name,joining:Boolean(r.joining),cost:
      Math.floor(d.lodging/d.size)+(index<d.lodging%d.size?1:0)+r.joining*offer.price}));
    const seats=people.filter(p=>p.joining).length;
    const total=d.lodging+seats*offer.price;
    if(action==='group-reply' && d.email && rows.length===d.size)groupReady({group,draft:d,rooms:d.stay?.rooms||0,seats,total});
    if(action==='group-book'){
      if(!owner)fail(403,'Only the organizer can book this trip.');
      if(group.booking)return {token:group.booking};
      if(rows.length!==d.size||i.revision!==group.revision||i.total!==total)fail(409,'Refresh the responses and review the latest total.');
      if(!seats)fail(400,'This wine-tour pilot requires at least one tour guest.');
      const result=reserve({key:group.owner,day:d.day,tour:d.tour,party:seats,guests:d.size,stay:d.stay,expected:total,
        email:i.email,pickup:d.pickup,dinner:d.dinner,testPayment:i.testPayment});
      if(result.declined)return result;
      db.prepare('UPDATE trip_groups SET booking=? WHERE id=?').run(result.token,i.id);
      return result;
    }
    const index=rows.findIndex(r=>r.guest===i.guest);
    return {proposedSeats:d.proposedSeats,size:d.size,day:d.day,tour:offer.name,time:offer.time,price:offer.price,lodging:d.lodging,rooms:d.stay?.rooms||0,
      arrive:d.stay?.arrive,leave:d.stay?.leave,count:rows.length,booked:Boolean(group.booking),
      mine:index<0?null:people[index],...(owner?{email:d.email,people,seats,total,revision:group.revision,booking:group.booking}:{})};
  }
  return handle;
};
