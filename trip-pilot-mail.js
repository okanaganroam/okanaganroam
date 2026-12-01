'use strict';
const {createHash}=require('node:crypto');

// Preview bookings can route mail to the configured test recipients.
function settings(){
  const {TRIP_MAIL_TO:to, TRIP_MAIL_FROM:from, TRIP_MAIL_RESEND_KEY:key}=process.env;
  const allowed=(process.env.TRIP_MAIL_ALLOWED || '').split(',').map(s=>s.trim()).filter(Boolean);
  const brevo=process.env.TRIP_MAIL_BREVO_KEY?.trim();
  if(to && from && brevo)return {to,from,allowed,key:brevo,provider:'brevo',retryWindow:14*60000};
  return to && from && key ? {to,from,allowed,key} : null;
}

function reviewHtml(message){
  if(message.version!==0 || !message.link)return undefined;
  const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
  return '<p>'+escape(message.body.split('\n')[0])+'</p><p><a style="background:#235347;color:white;padding:10px 16px" href="'+escape(message.link)+'">Review and book</a></p><p>This private organizer link opens the latest choices. Booking requires your approval.</p><p>Okanagan Roam · Booking preview</p>';
}
async function send(message,config){
  if(config.provider==='brevo'){
    const bytes=createHash('sha256').update(message.token+'/'+message.version).digest().subarray(0,16);
    bytes[6]=(bytes[6]&15)|64;
    bytes[8]=(bytes[8]&63)|128;
    const hex=bytes.toString('hex');
    const id=[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
    const response=await fetch('https://api.brevo.com/v3/smtp/email',{
      method:'POST',signal:AbortSignal.timeout(10000),
      headers:{'Content-Type':'application/json','api-key':config.key},
      body:JSON.stringify({sender:{name:'Okanagan Roam',email:message.sender},to:[{email:message.recipient}],
        subject:message.subject,textContent:message.body,htmlContent:reviewHtml(message),headers:{idempotencyKey:id}})
    });
    if(response.ok)return;
    const error=await response.json().catch(()=>({}));
    if(error.code==='duplicate_parameter' && /idempotenc/i.test(error.message))return;
    throw Error('Brevo HTTP '+response.status);
  }
  const response=await fetch('https://api.resend.com/emails',{
    method:'POST',signal:AbortSignal.timeout(10000),
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+config.key,
      'Idempotency-Key':message.token+'/'+message.version},
    body:JSON.stringify({to:[message.recipient],from:message.sender,subject:message.subject,text:message.body,html:reviewHtml(message)})
  });
  if(!response.ok)throw Error('Email provider returned '+response.status);
}

function startDelivery(store,config=settings(),transport=send){
  if(!config)return;
  let busy=false;
  async function tick(){
    if(busy)return;
    busy=true;
    try{
      const next=store.nextEmail(config.retryWindow);
      if(!next)return;
      try{await transport(next,config)}
      catch(error){console.error('Itinerary delivery deferred:',error.message);return} // Retry with the identical provider key after the lease expires.
      store.markEmailSent(next);
    }finally{busy=false}
  }
  const timer=setInterval(()=>tick().catch(()=>{}),5000);
  timer.unref();
  return {tick,stop:()=>clearInterval(timer)};
}
module.exports={settings,startDelivery};
