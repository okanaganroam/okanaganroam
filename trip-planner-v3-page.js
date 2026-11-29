'use strict';
const {FR_SITE,frSiteIn,frSiteOut,t3FrenchTextCore,t3FrenchText,t3FrenchEvent,t3FrenchPlan,t3FrenchStory,t3FrenchStopText,FR_MONTHS_BY_EN,FR_SEASON_WORDS,FR_STOP_NOUN,SPORT_BOOK_NOTES_FR,t3FrenchHeading,frHeadingWhen,frHeadingWhere,FR_HEADING_NAMES,FR_HEADING_DAYS,FR_HEADING_PARTS,FR_HEADING_OCCASIONS,FR_HEADING_WHEN_RE,t3FrenchHeadingCore,t3FrenchSummary,frSummaryItems,frSummaryList,frSummaryAround,frOccasionNoun}=require('./trip-french-copy');
const SITE_PAGE=require('./trip-site.js').page;
// Build My Trip V4 (2026-11-20): the simple plan view, only with d.v4 (/trip?v=4 or TRIP_V4; see server.js).
const V4_PAGE=require('./trip-planner-v4-page.js');
const CHAT_PAGE = require('./trip-chat-page.js');
const WORKSPACE_PAGE = require('./trip-workspace-layout.js');
const START_PAGE = require('./trip-start-page.js');

// ---------- Build My Trip V3 page (Step 2, 2026-09-29) ----------
//
// The redesigned /trip, served only while TRIP_PLANNER_V3 is 'on' (or
// 'preview' for a browser that opted in) -- see tripPlannerV3Mode() in
// server.js. With the flag off nothing here is used and /trip is unchanged.
//
// It is a VIEW over the same deterministic planner: POST /api/trip/plan
// (trip-planner.js) picks every place; this page only shows what the API
// returned -- stop names, types, regions, ratings, review counts, prices,
// verified badges, collections and listed hours exactly as stored -- plus
// straight-line distances computed from the two stops' stored coordinates
// (and only when both have them). No AI, no new data, no invented facts.
//
// Visual language: the new homepage's (tokens.css --ref-* palette, Fraunces
// headings, Nunito text, navy pill buttons, photo cards with a soft bottom
// scrim, the navy "Build your trip" band). Everything is scoped under .t3 so
// no other page can be affected. The shared header, Trip tray and footer are
// the homepage's own (read, never modified), and /scripts/app.js is loaded
// unchanged: its .trip-btn / .fav-btn handlers run Add to Trip / Favorites.

// ---- pure helpers, shared with the browser (see CLIENT_HELPERS_SRC) ----

function t3TimelineRows(p,removed={}){
 const stops=p.days?.length?p.days.flatMap(d=>(d.stops||[]).map(s=>({...s,day:d.day}))):(p.itinerary?.stops||p.outing?.stops||[]).map(s=>({...s,day:1}));
 let previous=null,changedDay=null;
 return (p.schedule||[]).map(item=>{
  const stop=stops.find(s=>s.day===item.day&&(item.notScheduledMeal?s.unscheduledMeal&&s.daypart===item.daypart:item.venueId!=null?s.venue?.id===item.venueId:s.event?.id===item.eventId));
  if(stop&&removed[stop.day+'-'+stop.daypart]){previous=null;changedDay=item.day;return null;}
  if(changedDay===item.day){const row={...item,name:stop?.venue?.name||stop?.event?.name||'',status:'unverified',gapMinutes:null,transferMinutes:undefined,arrivalAllowanceMinutes:undefined};if(item.venueId!=null){row.startMinutes=undefined;row.endMinutes=undefined;delete row.mealWindow;}return row;}
  // Round 14 (2026-10-20): the free time before a stop runs from the latest end so far that day, so lunch on the hill
  // inside a ski day is not followed by a 150-minute "free interval" while the skiing goes on.
  const gap=previous?.day===item.day&&Number.isFinite(previous.endMinutes)&&Number.isFinite(item.startMinutes)&&Number.isFinite(item.transferMinutes)?Math.max(0,item.startMinutes-previous.endMinutes-item.transferMinutes-(item.arrivalAllowanceMinutes||0)):null;
  const row={...item,name:item.notScheduledMeal?(stop?.label||'Dinner'):stop?.venue?.name||stop?.event?.name||'',gapMinutes:gap};
  previous=previous?.day===item.day&&Number.isFinite(previous.endMinutes)&&!(Number.isFinite(item.endMinutes)&&item.endMinutes>previous.endMinutes)?{...item,endMinutes:previous.endMinutes}:item;return row;
 }).filter(Boolean);
}
// Times as the site's venue pages show them (2026-10-18): English "12 PM – 6 PM" / "7:30 PM", French "12 h–18 h" /
// "19 h 30". The planner API keeps 24-hour clock strings; this changes only the page's text.
function t3LocalTimes(value,language){
 const fr=language==='fr';
 const fmt=(h,m)=>{h=Number(h)%24;m=Number(m||0);if(fr)return h===0&&!m?'minuit':h+' h'+(m?' '+String(m).padStart(2,'0'):'');if(h===0&&!m)return 'midnight';return (h%12||12)+(m?':'+String(m).padStart(2,'0'):'')+(h<12?' AM':' PM');};
 // English ISO dates read as dates (2026-10-19): "Trip starts on 2026-10-24" -> "Trip starts on Sat, Oct 24, 2026".
 const iso=s=>fr?s:s.replace(/\b(20\d\d)-(\d\d)-(\d\d)\b/g,(raw,y,m,d)=>{const t=new Date(Date.UTC(+y,+m-1,+d,12));if(t.getUTCMonth()!==+m-1)return raw;return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][t.getUTCDay()]+', '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][+m-1]+' '+(+d)+', '+y;});
 const text=s=>iso(String(s)).replace(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/gi,(raw,h,m,ap)=>{const n=Number(h);if(n<1||n>12)return raw;return fmt(n%12+(ap.toLowerCase()==='pm'?12:0),m);})
  .replace(/\b(0\d|1\d|2[0-3]):([0-5]\d)\b(?!\s*(?:AM|PM|h\b))/g,(_,h,m)=>fmt(h,m))
  .replace(/\b0(\d) h\b/g,'$1 h')
  .replace(fr?/(\d h(?: \d\d)?) ?[–-] ?(\d)/g:/((?:AM|PM)) ?[–-] ?(\d|midnight\b)/g,fr?'$1–$2':'$1 – $2');
 const skip={url:1,photo:1,name:1,address:1,slug:1,query:1,id:1,date:1,startDate:1,endDate:1,startTime:1,endTime:1,region:1,regionLabel:1,venueName:1};
 const walk=(x,key)=>{if(typeof x==='string')return skip[key]?x:text(x);if(Array.isArray(x))return x.map(y=>walk(y,key));if(x&&typeof x==='object'){const o={};for(const k of Object.keys(x))o[k]=walk(x[k],k);return o;}return x;};
 return typeof value==='string'?text(value):walk(value,'');
}
function t3EventPlaceHtml(event,language,esc){
 const venue=String(event?.venueName||'').trim();if(!venue)return '';
 return '<p class="t3-event-place">'+esc(language==='fr'?'Lieu : ':'Venue: ')+esc(venue)+'</p>';
}
function t3VenueCardId(id){
 return 't3-venue-card-'+String(id).replace(/[^A-Za-z0-9_-]/g,'-');
}
function t3ListingGapGroups(p){
 const stops=(p.days||[]).reduce((all,d)=>all.concat(d.stops||[]),[]).concat((p.itinerary||{}).stops||[],(p.outing||{}).stops||[],p.recommendations||[]);
 const groups={hours:[],location:[]},seen={hours:{},location:{}};
 stops.forEach(s=>{
  if(!s||!s.venue)return;
  (s.caveats||[]).forEach(c=>{
   const kind=/No usable hours listed|Aucun horaire utilisable/i.test(c)?'hours':/No map location on file|emplacement.*carte/i.test(c)?'location':null;
   if(!kind)return;
   const v=s.venue,key=v.id!=null?'id:'+v.id:'name:'+String(v.name||'');
   if(seen[kind][key])return;
   seen[kind][key]=true;
   groups[kind].push({id:v.id!=null?v.id:null,name:String(v.name||'Venue'),url:typeof v.url==='string'&&/^\/(?!\/)/.test(v.url)?v.url:null});
  });
 });
 return Object.keys(groups).filter(kind=>groups[kind].length).map(kind=>({kind,venues:groups[kind]}));
}
function t3ListingGapSummaryHtml(p,fr,esc){
 const hrefAttr=u=>['href','"'+esc(u)+'"'].join('='); // see hrefAttr in the page script
 const groups=t3ListingGapGroups(p);
 if(!groups.length)return '';
 const labels=fr?{title:'Détails à confirmer',hours:'Horaires non indiqués',location:'Emplacement sur la carte manquant',confirm:'Confirmez directement auprès de ces lieux.'}:{title:'Details to confirm',hours:'Hours not listed',location:'Map location missing',confirm:'Confirm directly with these venues.'};
 return '<section class="t3-warnings" aria-label="'+esc(labels.title)+'"><h3>'+esc(labels.title)+'</h3>'+groups.map(g=>'<p><strong>'+esc(labels[g.kind])+(fr?' :':':')+'</strong> '+g.venues.map(v=>v.id!=null?'<a '+hrefAttr('#'+t3VenueCardId(v.id))+'>'+esc(v.name)+'</a>':esc(v.name)).join(', ')+'.</p>').join('')+'<p>'+esc(labels.confirm)+'</p></section>';
}
// French plan links (2026-10-20, round 11): on /fr/trip every site link in a plan goes to its French page -- a place's or
// event's own urlFr when it has one, otherwise /fr + the path for the pages that all have a French twin (towns, their
// categories, places and events, What's On, browse, the guides and the category pages). « Voir la fiche » and « Voir tout
// ce qui correspond » linked to English pages. Anything else (anchors, /api, images) is left as it is.
function t3FrenchHref(u, urlFr) {
  if (typeof urlFr === 'string' && /^\/fr(?:\/|$)/.test(urlFr)) return urlFr;
  if (typeof u !== 'string' || !/^\/(?!\/)/.test(u) || /^\/fr(?:[\/?#]|$)/.test(u)) return u;
  var path = u.split(/[?#]/)[0], first = path.split('/')[1] || '';
  var towns = SITE_PAGE.regionSlugs;
  var pages = ['whats-on','browse','guides','guide','food-drink','restaurants','cafes','breweries','pubs','cocktail-lounges','distilleries','wineries','golf','beaches','outdoors','tours','ski-snow','indoor','sports','dog-friendly','local-favorites','secret-spots','hidden-gems','destinations','categories','map','my-trip','trip','search','favorites'];
  return towns.indexOf(first) !== -1 || pages.indexOf(first) !== -1 ? '/fr' + u : u;
}
function t3PlanNextSteps(p) {
  var steps=[],seen={};
  function browseUrl(item){
    var types={restaurant:'restaurants',cafe:'cafes',winery:'wineries',brewery:'breweries',pub:'pubs-bars',cocktail:'cocktail-lounges',distillery:'distilleries',beach:'beaches',golf:'golf',indoor:'indoor',outdoor:'outdoors',sport:'sports-recreation',tour:'tours'};
    var validRegions=SITE_PAGE.regionSlugs;
    var regions=p.intent&&Array.isArray(p.intent.regions)?p.intent.regions:[];
    if(item.kind==='event'){
      var categories={festival:'events-festivals',market:'markets-fairs','live-music':'live-music',hockey:'sports-recreation'};
      var params=[];if(regions.length===1&&validRegions.indexOf(regions[0])!==-1)params.push('regions='+regions[0]);
      if(categories[item.eventKind])params.push('categories='+categories[item.eventKind]);
      return '/whats-on'+(params.length?'?'+params.join('&'):'');
    }
    var slug=item.kind==='feature'&&item.value==='dog_friendly'?'dog-friendly':['type','type_count'].indexOf(item.kind)!==-1?types[item.value]:null;
    if(!slug)return null;
    var region=['type','type_count'].indexOf(item.kind)!==-1&&regions.length===1&&validRegions.indexOf(regions[0])!==-1?regions[0]:null;
    return '/'+(region?region+'/':'')+slug;
  }
  (p.requirementResults||[]).forEach(function(i){
    if(i.status!=='unmet'||i.silent||['type','type_count','venue_kind','venue','activity','event','rainy','feature'].indexOf(i.kind)===-1)return;
    var key=i.kind+':'+i.value;if(seen[key])return;seen[key]=true;
    var eventLabels={hockey:'hockey game','live-music':'live music',festival:'festival',market:'market',comedy:'comedy show',show:'show',concert:'concert'};
    var requestLabels={pottery:'pottery class'};
    // The category word in French too (2026-10-19: "event — Non inclus").
    var labelsFr={'hockey game':'match de hockey','live music':'musique en direct',festival:'festival',market:'marché','comedy show':'spectacle d’humour',show:'spectacle',concert:'concert',event:'événement','sports event':'événement sportif','pottery class':'atelier de poterie',restaurant:'restaurant',cafe:'café',winery:'vignoble',brewery:'microbrasserie',pub:'pub',cocktail:'bar à cocktails',distillery:'distillerie',beach:'plage',golf:'golf',indoor:'lieu intérieur',outdoor:'lieu de plein air',tour:'visite guidée',sport:'sport','dog friendly':'lieu qui accepte les chiens','kid friendly':'lieu adapté aux enfants',hiking:'randonnée',rainy:'activité par temps de pluie',breakfast:'déjeuner',brunch:'brunch',lunch:'dîner',dinner:'souper','happy hour':'5 à 7',patio:'terrasse','great groups':'bien pour les groupes'}; // Distillery test 2 (Whistler, 2026-11-16): « déjeuner — non inclus », not « breakfast — Non inclus ».
    var label=i.kind==='event'?(eventLabels[i.eventKind]||(i.value==='sports-recreation'?'sports event':'event')):i.kind==='venue'?(i.venueName||i.sourceText||String(i.value)):requestLabels[i.value]||String(i.value).replace(/_/g,' ');
    steps.push({kind:i.kind==='event'?'missing_event':'missing',venue:i.kind==='venue',label:label,labelFr:i.kind==='venue'?null:(labelsFr[label]||null),url:browseUrl(i),alternatives:Array.isArray(i.optionalAlternatives)?i.optionalAlternatives.filter(function(a){return a&&typeof a.name==='string'&&typeof a.url==='string'&&/^\/(?!\/)/.test(a.url);}).map(function(a){return {id:a.id,name:a.name,url:a.url,region:a.region,reasonCode:a.reasonCode,appointment:a.appointment===true,closedDay:a.closedDay&&typeof a.closedDay.day==='string'&&Array.isArray(a.closedDay.open)?{day:a.closedDay.day,from:typeof a.closedDay.from==='string'?a.closedDay.from:null,to:typeof a.closedDay.to==='string'?a.closedDay.to:null,open:a.closedDay.open.filter(function(d){return typeof d==='string';})}:null};}):[]});
  });
  var stops=p.days&&p.days.length?p.days.reduce(function(a,d){return a.concat(d.stops||[]);},[]):((p.itinerary&&p.itinerary.stops)||(p.outing&&p.outing.stops)||[]);
  (p.schedule||[]).forEach(function(i){
    if(i.status==='estimated'||i.suggested||!i.venueId||seen['venue:'+i.venueId])return;
    var stop=stops.find(function(s){return s.venue&&s.venue.id===i.venueId;});if(!stop)return;
    seen['venue:'+i.venueId]=true;
    var url=stop.venue.url;
    steps.push({kind:'timing',name:stop.venue.name,checks:i.confirmationReasons,mealWindow:i.mealWindow,url:typeof url==='string'&&/^\/(?!\/)/.test(url)?url:null,urlFr:typeof stop.venue.urlFr==='string'?stop.venue.urlFr:null});
  });
  (p.schedule||[]).forEach(function(i){
    if(i.status==='estimated'||i.suggested||i.venueId)return;
    var stop=stops.find(function(s){return s.event&&s.event.id===i.eventId;});
    if(!stop){if(!seen.eventFallback){
      var fallbackChecks=[];
      if(!Number.isFinite(i.startMinutes))fallbackChecks.push('event_start');
      if(!Number.isFinite(i.endMinutes))fallbackChecks.push('event_duration');
      if(i.status==='unmet')fallbackChecks.push('event_arrival');
      fallbackChecks.push('event_travel');
      steps.push({kind:'event_timing',checks:fallbackChecks});seen.eventFallback=true;
    }return;}
    var key='event:'+i.eventId;if(seen[key])return;seen[key]=true;
    var checks=[];
    if(!Number.isFinite(i.startMinutes))checks.push('event_start');
    if(!Number.isFinite(i.endMinutes))checks.push('event_duration');
    if(i.status==='unmet')checks.push('event_arrival');
    checks.push('event_travel');
    var url=stop.event.url;
    steps.push({kind:'event_timing',name:stop.event.name,checks:checks,url:typeof url==='string'&&/^\/(?!\/)/.test(url)?url:null});
  });
  return steps;
}

// Brewery test 4 (2026-11-13): why a matching place is left out on that day, from its own week: "Closed Mondays (Oct–Apr)
// · try Tue–Sun" / « Fermé le lundi (oct.–avr.) · essayez du mardi au dimanche ». Null without the closed-day facts.
function t3ClosedDayText(c,fr){
  var K=['mon','tue','wed','thu','fri','sat','sun'];
  if(!c||K.indexOf(c.day)<0||!Array.isArray(c.open)||!c.open.length)return null;
  var EN={mon:'Mon',tue:'Tue',wed:'Wed',thu:'Thu',fri:'Fri',sat:'Sat',sun:'Sun'},ENL={mon:'Mondays',tue:'Tuesdays',wed:'Wednesdays',thu:'Thursdays',fri:'Fridays',sat:'Saturdays',sun:'Sundays'};
  var FRL={mon:'lundi',tue:'mardi',wed:'mercredi',thu:'jeudi',fri:'vendredi',sat:'samedi',sun:'dimanche'},FRS={mon:'lun',tue:'mar',wed:'mer',thu:'jeu',fri:'ven',sat:'sam',sun:'dim'};
  var MEN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],MFR=['janv.','févr.','mars','avr.','mai','juin','juil.','août','sept.','oct.','nov.','déc.'];
  var open=K.filter(function(d){return c.open.indexOf(d)>=0;});
  // One run of days, counted around the week from the day after the closed one ("Tue–Sun"), or a list.
  var start=(K.indexOf(c.day)+1)%7,ring=[];for(var i=0;i<7;i++)ring.push(K[(start+i)%7]);
  var inOrder=ring.filter(function(d){return open.indexOf(d)>=0;}),first=ring.indexOf(inOrder[0]),run=inOrder.every(function(d,j){return ring[first+j]===d;});
  var mo=function(md,L){var n=Number(String(md||'').slice(0,2));return n>=1&&n<=12?L[n-1]:null;};
  var a=mo(c.from,fr?MFR:MEN),b=mo(c.to,fr?MFR:MEN),sea=a&&b?' ('+a+'–'+b+')':'';
  var days=fr?(run&&inOrder.length>2?'du '+FRL[inOrder[0]]+' au '+FRL[inOrder[inOrder.length-1]]:open.map(function(d){return FRS[d];}).join(', ')):(run&&inOrder.length>2?EN[inOrder[0]]+'–'+EN[inOrder[inOrder.length-1]]:open.map(function(d){return EN[d];}).join(', '));
  // Tour test 10 (Whistler, 2026-11-18; Gord, winter sleigh rides on weekends only): open two days in a row reads as those
  // days ("Sat–Sun only (Dec–Mar)"), not "Closed Fridays (Dec–Mar) · try Sat, Sun".
  if(open.length===2&&run)return fr?'Seulement du '+FRL[inOrder[0]]+' au '+FRL[inOrder[1]]+sea:EN[inOrder[0]]+'–'+EN[inOrder[1]]+' only'+sea;
  return fr?'Fermé le '+FRL[c.day]+sea+' · essayez '+(run&&inOrder.length>2?'':'le ')+days:'Closed '+ENL[c.day]+sea+' · try '+days;
}

// Brewery test 4 follow-up: when the only matching places nearby were left out because they're closed all that day,
// the missing line says so ("Lakeside Lager House is closed Mondays (Oct–Apr) · try Tue–Sun.") instead of "Try another
// date or destination". Null otherwise. Distillery test 2 (2026-11-13): French has no « est fermé » after the name (it
// read « Distillerie du Ruisseau (test) est fermé »); the subject-free « Fermé le mardi… » follows a dash.
function t3MissingClosedText(step,fr){
  var alts=(step&&Array.isArray(step.alternatives)?step.alternatives:[]).filter(function(a){return a&&typeof a.name==='string';});
  var closed=alts.filter(function(a){return t3ClosedDayText(a.closedDay,fr);});
  if(!closed.length||alts.some(function(a){return !t3ClosedDayText(a.closedDay,fr)&&['another_listing','confirm_hours','different_time','show_dates'].indexOf(a.reasonCode)>=0;}))return null;
  return closed.map(function(a){var t=t3ClosedDayText(a.closedDay,fr);return a.name+(fr?' — '+t:' is '+(/ only/.test(t)?'open '+t:t.charAt(0).toLowerCase()+t.slice(1)));}).join(fr?' ; ':'; ')+'.';
}

// Indoor test 3 (2026-11-19; "comedy show in Penticton" found nothing): "Places that host comedy: Cleland Community Theatre
// — check show dates" (« Lieux qui présentent de l’humour : … — vérifiez les dates des spectacles »).
function t3ShowPlacesHtml(p,fr,esc,hrefAttr){
 var sp=p&&p.showPlaces;if(!sp||!Array.isArray(sp.places))return '';
 var places=sp.places.filter(function(x){return x&&typeof x.name==='string'&&typeof x.url==='string'&&/^\/(?!\/)/.test(x.url);});
 if(!places.length)return '';
 var head=fr?'Lieux qui présentent '+String(sp.whatFr||'des spectacles')+'\u00a0: ':'Places that host '+String(sp.what||'shows')+': ';
 return '<p class="t3-empty t3-showplaces">'+esc(head)+places.map(function(x){return '<a '+hrefAttr(x.url)+'>'+esc(x.name)+'</a>';}).join(', ')+esc(fr?' — vérifiez les dates des spectacles':' — check show dates')+'</p>';
}
function t3OptionalAlternativesHtml(step,fr,esc){
 const hrefAttr=u=>['href','"'+esc(u)+'"'].join('='); // see hrefAttr in the page script
 const alternatives=(step&&Array.isArray(step.alternatives)?step.alternatives:[]).filter(function(a){return a&&typeof a.name==='string'&&typeof a.url==='string'&&/^\/(?!\/)/.test(a.url);});
 if(!alternatives.length)return '';
 const labels=fr?{intro:'Options facultatives à considérer. Choisissez-en une si vous le souhaitez ; elle ne sera pas ajoutée automatiquement.',similar:'Activité similaire',region:'Autre région',time:'À un autre moment',hours:'Horaires à confirmer',listing:'Autre fiche',adults:'Adultes seulement (19 ans et plus)',shows:'Vérifiez les dates des spectacles',appt:'Sur rendez-vous · appelez avant'}:{intro:'Optional ideas to consider. Choose one if you like; it will not be added automatically.',similar:'Similar activity',region:'Another region',time:'Try another time',hours:'Confirm hours',listing:'Another listing',adults:'Adults only (19+)',shows:'Check show dates',appt:'By appointment · call ahead'};
 const reason={similar_activity:labels.similar,different_region:labels.region,different_time:labels.time,confirm_hours:labels.hours,another_listing:labels.listing,adults_only:labels.adults,show_dates:labels.shows};
 return '<div class="t3-optional-alternatives"><p>'+esc(labels.intro)+'</p><ul>'+alternatives.map(function(a){return '<li><a '+hrefAttr(a.url)+'>'+esc(a.name)+'</a>'+(function(){var r=a.appointment&&a.reasonCode==='another_listing'?'':(t3ClosedDayText(a.closedDay,fr)||reason[a.reasonCode]||'');var parts=[r,a.appointment?labels.appt:''].filter(Boolean);return parts.length?' — '+esc(parts.join(' · ')):'';})()+'</li>';}).join('')+'</ul></div>';
}

function t3TimingChecklist(step,fr){
  var labels=fr?{event_start:'l’heure de début de l’événement',event_duration:'la durée de l’événement',event_arrival:'un départ plus tôt pour arriver avant l’événement',event_travel:'le trajet et l’heure d’arrivée',hours:'les horaires',listing_hours:'les horaires indiqués dans le texte de la fiche',prior_timing:'l’horaire de l’arrêt précédent',sport_access:'l’accès sportif ou les conditions de réservation',visit_duration:'la durée de visite',travel:'le trajet'}:{event_start:'the event’s start time',event_duration:'event duration',event_arrival:'an earlier departure to arrive before the event',event_travel:'travel and arrival time',hours:'opening hours',listing_hours:'hours stated in the listing text',prior_timing:'the preceding stop’s timing',sport_access:'sports access or booking requirements',visit_duration:'visit duration',travel:'travel'};
  var keys=Array.isArray(step.checks)?step.checks:['hours','visit_duration','travel'];
  var parts=keys.filter(function(k,i){return labels[k]&&keys.indexOf(k)===i;}).map(function(k){return labels[k];});
  if(!parts.length)parts=['hours','visit_duration','travel'].map(function(k){return labels[k];});
  return (fr?'Confirmez ':'Confirm ')+(parts.length>1?parts.slice(0,-1).join(', ')+(fr?' et ':' and ')+parts[parts.length-1]:parts[0])+'.';
}

function t3EditLosesMatch(previous,next) {
  var kinds=['type','type_count','venue_kind','venue','activity','event','rainy'];
  return !!previous && (previous.requirementResults || []).some(function(old){
    if(old.status!=='satisfied'||kinds.indexOf(old.kind)===-1)return false;
    return (next.requirementResults || []).some(function(now){return now.id===old.id&&now.kind===old.kind&&now.value===old.value&&now.status==='unmet';});
  });
}

// What the visitor asked for that the plan could not use (2026-10-19): the "not used" words and anything the planner
// reported as unsupported, once each.
// "Drive from Squamish to Whistler: about 47–55 min (estimate)" (2026-10-19).
function t3DriveText(leg, lang) {
  if (!leg || !leg.fromLabel || !leg.toLabel) return '';
  var fr = lang === 'fr', a = leg.minMinutes, b = leg.maxMinutes;
  var mins = a && b && a !== b ? (fr ? a + ' à ' + b : a + '–' + b) : String(b || a);
  // Round 7: a drive that has to go around a lake (leg.aroundLake, set by the planner) says so.
  var lake = leg.aroundLake ? (fr ? ' en contournant le lac' : ' around the lake') : '';
  // Round 11 (2026-10-20): « d’ » before a vowel (« Trajet d’Alta Lake »), « de » otherwise.
  return fr ? 'Trajet ' + (/^[AEIOUYÉÈÊaeiouyéèê]/.test(leg.fromLabel) ? 'd’' : 'de ') + leg.fromLabel + ' à ' + leg.toLabel + lake + ' : environ ' + mins + ' min (estimation)' : 'Drive from ' + leg.fromLabel + ' to ' + leg.toLabel + lake + ': about ' + mins + ' min (estimate)';
}
function t3DroppedRequests(p) {
  var out = [];
  ((p && p.understood && p.understood.notUsed) || []).concat((p && p.unsupported) || []).forEach(function(w){ w = String(w || '').trim(); if (w && out.indexOf(w) === -1) out.push(w); });
  return out;
}
// Straight-line kilometres between two stored coordinates, or null.
function t3Km(a, b) {
  const ok = (v) => v && typeof v.latitude === 'number' && typeof v.longitude === 'number' && isFinite(v.latitude) && isFinite(v.longitude);
  if (!ok(a) || !ok(b)) return null;
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad, dLng = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
function t3KmText(km) {
  if (km === null || km === undefined) return null;
  if (km < 1) return 'Under 1 km apart (straight line)';
  return 'About ' + (km < 10 ? Math.round(km * 10) / 10 : Math.round(km)) + ' km (straight line)';
}
// The shareable plan state <-> a query string. Only the request text, the
// seed, the visitor's edits and their kept / removed stops -- never a fact.
//
// Stage 5A (F09, 2026-10-01): a link replays the exact plan request that
// produced the plan on screen -- its seed, settings, skipped stops (skip),
// pinned stops (pin) and avoided stops (avoid) -- and then re-applies the
// visitor's own edits on top: kept stops (keep) and removed stops (rm). The
// planner is deterministic for the same request and the same listings, so
// the recipient sees the sender's plan, including after Swap, Regenerate and
// Regenerate day. Only slot keys and venue ids are added: no names, no facts.
// Keys are written in day / daypart order so the same state is always the
// same link. Links made before Stage 5A (no pin / avoid / rm) restore exactly
// as they did before.
function t3StateToQuery(s) {
  const p = [];
  const add = (k, v) => p.push(k + '=' + encodeURIComponent(v));
  const KEY = /^[1-7]-(early|morning|midday|afternoon|late|evening|night)$/;
  const PARTS = ['early', 'morning', 'midday', 'afternoon', 'late', 'evening', 'night']; // early: coffee before a ski day (2026-11-18)
  const byKey = (a, b) => (Number(a[0]) - Number(b[0])) || (PARTS.indexOf(a.slice(2)) - PARTS.indexOf(b.slice(2)));
  const id = (x) => Number.isInteger(x) && x > 0 && x < 1e9;
  const slots = (m) => Object.keys(m || {}).filter((k) => KEY.test(k) && id(m[k])).sort(byKey).map((k) => k + ':' + m[k]);
  if (s.text) add('q', s.text);
  if (s.seed) add('seed', String(s.seed));
  const o = s.overrides || {};
  if (o.days) add('days', String(o.days));
  if (o.pace) add('pace', o.pace);
  if (o.baseRegion) add('base', o.baseRegion);
  if(o.shortWalkVenueIds?.length)add('walk',[...new Set(o.shortWalkVenueIds)].filter(id).sort((a,b)=>a-b).join(','));
  if(o.dayStartMinutes&&Object.keys(o.dayStartMinutes).length)add('starts',Object.keys(o.dayStartMinutes).sort().map(d=>d+':'+o.dayStartMinutes[d]).join(','));
  if(o.startDate)add('date',o.startDate);
  if(o.startMinutes!==undefined)add('start',String(o.startMinutes));
  if (o.budgetMode) add('budget',o.budgetMode);
  if (o.durationMinutes) add('minutes',String(o.durationMinutes));
  if (Number.isSafeInteger(o.eventId) && o.eventId > 0 && o.eventId < 1e9) add('event',String(o.eventId));
  const locks = slots(s.locks);
  if (locks.length) add('keep', locks.join(','));
  const ex = (s.exclude || []).filter(id).slice(-200);
  if (ex.length) add('skip', ex.join(','));
  const pins = slots(s.pinned).slice(0, 28);
  if (pins.length) add('pin', pins.join(','));
  const avoid = (s.avoid || []).filter(id).slice(0, 200);
  if (avoid.length) add('avoid', avoid.join(','));
  const removed = Object.keys(s.removed || {}).filter((k) => KEY.test(k)).sort(byKey);
  if (removed.length) add('rm', removed.join(','));
  return p.length ? '?' + p.join('&') : '';
}
// The reverse: anything malformed is dropped (never guessed) and reported
// through `invalid`, so a damaged link still plans from its request text.
function t3QueryToState(search, regions) {
  const q = {};
  String(search || '').replace(/^\?/, '').split('&').forEach((pair) => {
    if (!pair) return;
    const i = pair.indexOf('=');
    try {
      const k = decodeURIComponent((i < 0 ? pair : pair.slice(0, i)).replace(/\+/g, ' '));
      const v = i < 0 ? '' : decodeURIComponent(pair.slice(i + 1).replace(/\+/g, ' '));
      q[k] = v;
    } catch (e) { q.__bad = '1'; }
  });
  const text = typeof q.q === 'string' ? q.q.trim().slice(0, 500) : '';
  if (!text) return null;
  let invalid = !!q.__bad;
  const ID = '[1-9]\\d{0,8}';
  const SLOT = new RegExp('^([1-7]-(?:early|morning|midday|afternoon|late|evening|night)):(' + ID + ')$');
  const seedOk = /^\d{1,7}$/.test(q.seed || '') && Number(q.seed) <= 1000000;
  const seed = seedOk ? Number(q.seed) : 0;
  if (q.seed !== undefined && !seedOk) invalid = true;
  const overrides = {};
  if (/^[1-7]$/.test(q.days || '')) overrides.days = Number(q.days); else if (q.days !== undefined) invalid = true;
  if (/^[1-9]\d{0,8}$/.test(q.event || '')) overrides.eventId = Number(q.event); else if (q.event !== undefined) invalid = true;
  if (['relaxed', 'standard', 'packed'].indexOf(q.pace) !== -1) overrides.pace = q.pace; else if (q.pace !== undefined) invalid = true;
  if (q.base === 'valley' || (regions || []).indexOf(q.base) !== -1) overrides.baseRegion = q.base; else if (q.base !== undefined) invalid = true;
  if(q.date!==undefined){if(/^\d{4}-\d{2}-\d{2}$/.test(q.date)&&Number.isFinite(Date.parse(q.date+'T12:00:00Z'))&&new Date(q.date+'T12:00:00Z').toISOString().slice(0,10)===q.date)overrides.startDate=q.date;else invalid=true;}
  if(q.walk!==undefined){const ids=q.walk.split(',');if(ids.length<=10&&ids.every(id=>/^[1-9]\d{0,8}$/.test(id))&&new Set(ids).size===ids.length)overrides.shortWalkVenueIds=ids.map(Number);else invalid=true;}
  if(q.starts!==undefined){const entries=q.starts.split(',');if(entries.length<=7&&entries.every(e=>/^[1-7]:\d{1,4}$/.test(e)&&Number(e.split(':')[1])<1440)&&new Set(entries.map(e=>e.split(':')[0])).size===entries.length)overrides.dayStartMinutes=Object.fromEntries(entries.map(e=>e.split(':').map(Number)));else invalid=true;}
  if(q.start!==undefined){if(/^\d{1,4}$/.test(q.start)&&Number(q.start)<1440)overrides.startMinutes=Number(q.start);else invalid=true;}
  if (['full','shorter'].indexOf(q.budget)!==-1) overrides.budgetMode=q.budget; else if(q.budget!==undefined) invalid=true;
  if (/^\d{1,4}$/.test(q.minutes||'') && Number(q.minutes)>=1 && Number(q.minutes)<=1440) overrides.durationMinutes=Number(q.minutes); else if(q.minutes!==undefined) invalid=true;
  const slotMap = (raw, max) => {
    if (raw === undefined) return null;
    const out = {};
    let n = 0;
    String(raw).split(',').forEach((pair) => {
      const m = SLOT.exec(pair);
      if (m && n < max) { if (!(m[1] in out)) n += 1; out[m[1]] = Number(m[2]); } else invalid = true;
    });
    return out;
  };
  const idList = (raw, max) => {
    if (raw === undefined) return [];
    const all = String(raw).split(',');
    const ok = all.filter((x) => new RegExp('^' + ID + '$').test(x)).map(Number);
    if (ok.length !== all.length || ok.length > max) invalid = true;
    return ok.slice(-max);
  };
  const locks = slotMap(q.keep, 28) || {};
  const exclude = idList(q.skip, 200);
  const pinned = slotMap(q.pin, 28);
  const avoid = idList(q.avoid, 200);
  const removed = [];
  if (q.rm !== undefined) String(q.rm).split(',').forEach((k) => { if (/^[1-7]-(early|morning|midday|afternoon|late|evening|night)$/.test(k)) { if (removed.indexOf(k) === -1) removed.push(k); } else invalid = true; });
  return { text, seed, overrides, locks, exclude, pinned: pinned && Object.keys(pinned).length ? pinned : null, avoid, removed, invalid };
}
// A Google Maps directions link through the given stops, in order, using
// each stop's stored name + address (the same query My Trip's route uses).
function t3MapsUrl(queries) {
  const q = (queries || []).filter(Boolean).slice(0, 10);
  if (!q.length) return null;
  if (q.length === 1) return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q[0]);
  let url = 'https://www.google.com/maps/dir/?api=1&origin=' + encodeURIComponent(q[0]) + '&destination=' + encodeURIComponent(q[q.length - 1]);
  if (q.length > 2) url += '&waypoints=' + encodeURIComponent(q.slice(1, -1).join('|'));
  return url;
}
// The whole-trip map's points (Stage 5G, 2026-10-02): per day, in plan order,
// each shown stop numbered by its place among that day's shown stops. Only a
// stored location inside a generous Sea to Sky box counts (lat 48.5-51.5, lng
// -121.5 to -117.5); a stop without one (an event with no known place) is
// counted as "not on the map". Removed stops and empty slots have no card, so
// they are neither numbered nor counted.
function t3MapPoints(days, removed) {
  const inRange = (n, lo, hi) => typeof n === 'number' && isFinite(n) && n >= lo && n <= hi;
  const out = { days: [], count: 0, skipped: 0 };
  (Array.isArray(days) ? days : []).forEach((d) => {
    if (!d || !Array.isArray(d.stops)) return;
    const points = [];
    let n = 0;
    d.stops.forEach((s) => {
      if (!s || (!s.venue && !(s.kind === 'event' && s.event))) return;
      const key = d.day + '-' + s.daypart;
      if (removed && Object.prototype.hasOwnProperty.call(removed, key)) return;
      n += 1;
      // Round 14 (2026-10-20): an event with a known place (its listing's pin, or a curated host with no listing of
      // its own) is on the map too; holiday markets at such hosts were "not on the map".
      const v = s.venue || (s.event && s.event.location ? { name: s.event.name, latitude: s.event.location.lat, longitude: s.event.location.lng } : null);
      if (!v || !inRange(v.latitude, SITE_PAGE.mapBounds.lat[0], SITE_PAGE.mapBounds.lat[1]) || !inRange(v.longitude, SITE_PAGE.mapBounds.lng[0], SITE_PAGE.mapBounds.lng[1])) { out.skipped += 1; return; }
      points.push({ n, key, label: String(s.label || ''), name: String(v.name || ''), lat: v.latitude, lng: v.longitude });
    });
    if (points.length) { out.days.push({ day: d.day, points }); out.count += points.length; }
  });
  return out;
}
// Day header map pins (2026-10-18): Day 1 said "3 stops · About 20 km" but its map showed one pin (the town).
// Each stop is placed on the pre-rendered map from the image's own centre and zoom (Web Mercator; the images use
// 512px world tiles at their CSS size). fits=false when a stop would fall outside the visible frame, and the page
// then draws a small live map fitted to the day's stops instead.
function t3DayPinLayout(points, assets) {
  const merc = (lat) => { const s = Math.sin(lat * Math.PI / 180); return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); };
  const place = (p, a) => {
    const world = 512 * Math.pow(2, a.z);
    return { dx: Math.round(((p.lng - a.view[1]) / 360) * world * 10) / 10, dy: Math.round((merc(p.lat) - merc(a.view[0])) * world * 10) / 10 };
  };
  const ok = (a) => a && Number.isFinite(a.z) && Array.isArray(a.view) && Number.isFinite(a.view[0]) && Number.isFinite(a.view[1]);
  const pts = Array.isArray(points) ? points : [];
  if (!pts.length || !assets || !ok(assets.desktop) || !ok(assets.narrow)) return { fits: false, pins: [] };
  // The visible part of the frame, less a pin's radius: about 300 x 200 on a computer, 300 x 100 on a phone.
  const LIMIT = { desktop: { x: 138, y: 86 }, narrow: { x: 138, y: 40 } };
  const pins = pts.map((p) => ({ n: p.n, d: place(p, assets.desktop), w: place(p, assets.narrow) }));
  const fits = pins.every((q) => Math.abs(q.d.dx) <= LIMIT.desktop.x && Math.abs(q.d.dy) <= LIMIT.desktop.y && Math.abs(q.w.dx) <= LIMIT.narrow.x && Math.abs(q.w.dy) <= LIMIT.narrow.y);
  return { fits, pins };
}
// A stop card's "why" lines (round 14, 2026-10-20): at most two, without the listed hours (shown once, as the hours line
// below; « Les horaires varient… » was printed twice in French) or a straight-line distance.
// Tour test 18 (Whistler, 2026-11-18): "Hotel pickup" (asked for, and the operator's own answer) was the first "why" line,
// inside the closed "Why it fits" box, so nobody saw it. It is its own line on the card, always shown (t3PickupLine), and
// not repeated in the box.
function t3PickupLine(stop) {
  return ((stop && stop.why) || []).find((w) => /^(?:Hotel pickup|Prise en charge à l\u2019hôtel)$/.test(w)) || '';
}
function t3WhyLines(stop) {
  const v = (stop && stop.venue) || {};
  return ((stop && stop.why) || []).filter((w) => !/^(?:Hotel pickup|Prise en charge à l\u2019hôtel)$/.test(w) && !(v.listedHours && (/^(Listed hours|Horaires indiqu\u00e9s|Les horaires varient)/.test(w) || w === v.listedHours)) && !/\(straight line\)/.test(w)).slice(0, 2);
}
const CLIENT_HELPERS_SRC = [t3ShowPlacesHtml, t3PickupLine, t3WhyLines, t3LocalTimes, t3DayPinLayout, t3DroppedRequests, t3DriveText, t3Km, t3KmText, t3StateToQuery, t3QueryToState, t3MapsUrl, t3MapPoints, t3EventPlaceHtml, t3VenueCardId, t3ListingGapGroups, t3ListingGapSummaryHtml, t3ClosedDayText, t3MissingClosedText, t3OptionalAlternativesHtml].map((fn) => fn.toString()).join('\n');

const T3_EXAMPLES = [
  ...SITE_PAGE.examples,
];

function renderStyles() {
  return `<style>
  /* Build My Trip V3 -- scoped to .t3; homepage reference tokens only. */
  body.page-trip-v3 { background: var(--ref-cream, #F5F3ED); }
  .t3 { color: var(--ref-navy); font-family: 'Nunito', 'Nunito Fallback', sans-serif; }
  .t3 .t3-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .t3 .t3-eyebrow { margin: 0 0 6px; font-size: 0.72rem; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: var(--ref-gold); }
  .t3 .t3-wrap { max-width: 1180px; margin: 0 auto; padding: 0 32px; }
  .t3 button { font-family: inherit; }
  .t3 :focus-visible { outline: 3px solid var(--ref-gold); outline-offset: 2px; }
  .t3 [hidden] { display: none !important; }

  /* Hero: the homepage's photo-with-scrim band, the composer as its focal point. */
  .t3-hero { position: relative; overflow: hidden; background: var(--ref-navy-deep); color: #fff; }
  .t3-hero-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 40%; opacity: 0.55; }
  .t3-hero-scrim { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(16,27,36,0.35) 0%, rgba(16,27,36,0.72) 70%, rgba(16,27,36,0.9) 100%); }
  .t3-hero-inner { position: relative; z-index: 1; padding-top: 34px; padding-bottom: 44px; }
  .t3-crumb { font-size: 0.8rem; color: rgba(255,255,255,0.75); margin-bottom: 26px; }
  .t3-crumb a { color: #fff; text-decoration: none; } .t3-crumb a:hover { text-decoration: underline; }
  .t3-title { font-family: 'Fraunces', 'Fraunces Fallback', serif; font-weight: 600; font-size: clamp(1.9rem, 4.2vw, 3rem); line-height: 1.08; letter-spacing: 0.01em; margin: 0 0 12px; color: #fff; max-width: 18ch; }
  .t3-lead { font-size: 1.02rem; line-height: 1.55; color: rgba(255,255,255,0.88); max-width: 60ch; margin: 0 0 24px; }
  .t3-composer { background: #fff; border-radius: 18px; padding: 16px 16px 12px 20px; box-shadow: 0 18px 40px -22px rgba(0,0,0,0.6); max-width: 820px; }
  .t3-composer textarea { width: 100%; border: 0; resize: vertical; min-height: 78px; font: 500 1.05rem/1.5 'Nunito', 'Nunito Fallback', sans-serif; color: var(--ref-navy); background: transparent; padding: 4px 0; }
  .t3-composer textarea::placeholder { color: rgba(27,43,58,0.5); }
  .t3-composer textarea:focus { outline: none; }
  .t3-composer:focus-within { box-shadow: 0 0 0 3px var(--ref-gold), 0 18px 40px -22px rgba(0,0,0,0.6); }
  .t3-composer-foot { display: flex; align-items: center; justify-content: space-between; gap: 12px; border-top: 1px solid rgba(27,43,58,0.1); padding-top: 10px; margin-top: 6px; }
  .t3-hint { font-size: 0.78rem; color: rgba(27,43,58,0.72); } /* 0.72 (2026-10-18): 0.62 was 4.25:1 on white. */
  .t3-submit, .t3-btn { background: var(--ref-navy); color: #fff; border: 0; border-radius: 999px; padding: 11px 22px; min-height: 44px; font-weight: 800; font-size: 0.9rem; cursor: pointer; display: inline-flex; align-items: center; gap: 8px; text-decoration: none; }
  .t3-submit:hover, .t3-btn:hover { background: var(--ref-navy-deep); }
  .t3-submit[disabled], .t3-btn[disabled], .t3-btn[aria-disabled="true"] { opacity: 0.55; cursor: default; }
  .t3-btn-ghost { background: transparent; color: var(--ref-navy); border: 1px solid rgba(27,43,58,0.25); }
  .t3-btn-ghost:hover { background: rgba(27,43,58,0.06); }
  .t3-examples { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; max-width: 900px; }
  .t3-examples-label { width: 100%; font-size: 0.8rem; color: rgba(255,255,255,0.72); margin-bottom: 2px; }
  .t3-example { background: rgba(27,43,58,0.58); color: #fff; border: 1px solid rgba(255,255,255,0.34); border-radius: 999px; padding: 8px 14px; min-height: 40px; font-size: 0.84rem; font-weight: 600; cursor: pointer; text-align: left; }
  .t3-example:hover { background: rgba(27,43,58,0.78); }
  /* Example plan (2026-10-29): what a result looks like, under the example requests. */
  .t3-sample { margin: 14px 0 0; max-width: 900px; font-size: 0.86rem; line-height: 1.5; color: rgba(255,255,255,0.9); }
  .t3-sample-label { font-weight: 800; }
  .t3-try { display: block; margin: 16px 0 0; max-width: 560px; background: rgba(255,255,255,0.96); color: var(--ref-navy); border-radius: 14px; padding: 14px 16px 12px; box-shadow: 0 14px 30px -20px rgba(0,0,0,0.6); }
  .t3-try-title { margin: 0 0 8px; font-family: 'Fraunces', 'Fraunces Fallback', serif; font-weight: 700; font-size: 1rem; }
  .t3-try-when { display: inline-block; margin-right: 4px; padding: 1px 8px; border-radius: 999px; background: var(--ref-navy); color: #fff; font-family: 'Nunito', 'Nunito Fallback', sans-serif; font-size: 0.72rem; font-weight: 800; vertical-align: 2px; }
  .t3-try-stops { list-style: none; margin: 0; padding: 0; }
  .t3-try-stops li { display: grid; grid-template-columns: 5.2em 1fr; gap: 8px; padding: 7px 0; border-top: 1px solid rgba(27,43,58,0.1); font-size: 0.86rem; line-height: 1.35; }
  .t3-try-stops li:first-child { border-top: 0; }
  .t3-try-time { font-weight: 800; white-space: nowrap; }
  .t3-try-stop a { font-weight: 800; color: var(--ref-navy); text-decoration: none; }
  .t3-try-stop a:hover { text-decoration: underline; }
  .t3-try-hh, .t3-try-deal { display: block; font-size: 0.8rem; color: rgba(27,43,58,0.78); }
  .t3-try-hh { color: #1F5450; font-weight: 700; }
  .t3-try-btn { display: inline-flex; align-items: center; gap: 6px; width: auto; margin-top: 8px; background: var(--ref-navy); color: #fff; border: 0; border-radius: 999px; padding: 9px 16px; min-height: 40px; font-weight: 800; font-size: 0.86rem; cursor: pointer; }
  .t3-try-btn:hover { background: #24384c; }
  .t3 .t3-fr { display: none; }
  html[lang="fr"] .t3 .t3-fr { display: inline; }
  html[lang="fr"] .t3 .t3-en { display: none; }

  /* 2026-10-19: the example chips' height is reserved (measured with the final fonts), so the hero does not grow when the
     web font replaces the fallback and a chip wraps onto another line. */
  /* Four shorter examples (2026-10-29): measured 120px at 900 and 1280 wide (EN and FR), 230px on a 375 phone, 258px
     in French on a 320 phone. */
  .t3-examples { min-height: 120px; align-content: flex-start; }
  @media (max-width: 640px) { .t3-examples { min-height: 232px; } html[lang="fr"] .t3-examples { min-height: 260px; } }
  .t3-status { min-height: 1.4em; margin: 14px 0 0; font-weight: 700; font-size: 0.92rem; color: #fff; }
  .t3-status.is-error { color: #FFD7A8; }
  /* Phones opening a plan link (2026-10-18): the request shrinks to one "Edit request" bar so the plan is on screen
     first, instead of starting about 1,240px down below the form. */
  .t3-editbar { display: flex; align-items: center; gap: 12px; justify-content: space-between; background: rgba(255,255,255,0.12); border: 1px solid rgba(255,255,255,0.28); border-radius: 14px; padding: 10px 12px; }
  .t3-editbar[hidden] { display: none; }
  .t3-editbar-text { margin: 0; min-width: 0; font-size: 0.9rem; line-height: 1.35; color: #fff; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .t3-editbar-label { display: block; font-size: 0.7rem; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; color: #E0A94E; }
  .t3-editbar-btn { flex: none; min-height: 44px; padding: 8px 14px; border-radius: 999px; border: 0; background: #fff; color: var(--ref-navy-deep, #101B24); font-weight: 800; font-size: 0.86rem; cursor: pointer; }
  .t3.is-compact .t3-hero-inner { padding-top: 12px; padding-bottom: 12px; }
  .t3.is-compact .t3-hero .t3-eyebrow, .t3.is-compact .t3-title, .t3.is-compact .t3-lead, .t3.is-compact .t3-composer, .t3.is-compact .t3-examples, .t3.is-compact .t3-sample, .t3.is-compact .t3-try { display: none; }
  .t3.is-compact .t3-crumb { margin-bottom: 10px; }
  .t3.is-compact .t3-status:empty { display: none; }
  /* What we understood (the editable chips) belongs to the request, so it folds away with it until "Edit request"
     (2026-10-18): the plan then starts right under the bar instead of about 400px further down. */
  .t3.is-compact > .t3-understood { display: none; }
  .t3.is-compact .t3-result { padding-top: 14px; }

  /* How it works (before the first plan). */
  .t3-how { padding: 34px 0 56px; }
  /* Trip SEO (2026-11-18): the plain text under the planner (intro, example trips, FAQ), see t3AboutHtml. */
  .t3-about { padding: 24px 0 56px; }
  .t3-about h2 { font-family: 'Fraunces', 'Fraunces Fallback', serif; font-size: clamp(1.2rem, 2vw, 1.45rem); color: var(--ref-navy); margin: 28px 0 10px; }
  .t3-about h2:first-child { margin-top: 0; }
  .t3-about p { max-width: 70ch; margin: 0 0 10px; font-size: 0.97rem; line-height: 1.6; }
  .t3-about-examples { list-style: none; margin: 12px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px; max-width: 900px; }
  .t3-about-examples a { display: inline-flex; align-items: center; min-height: 44px; box-sizing: border-box; padding: 8px 16px; border-radius: 999px; background: #fff; border: 1px solid rgba(27,43,58,0.22); color: var(--ref-navy); font-weight: 700; font-size: 0.9rem; line-height: 1.3; text-decoration: none; }
  .t3-about-examples a:hover { background: rgba(27,43,58,0.06); text-decoration: underline; }
  html[lang="fr"] .t3 .t3-about-examples a.t3-fr { display: inline-flex; }
  .t3-about-faq h3 { font-size: 1rem; font-weight: 800; margin: 18px 0 4px; color: var(--ref-navy); }
  .t3-how h2 { font-family: 'Fraunces', 'Fraunces Fallback', serif; font-size: clamp(1.25rem, 2vw, 1.5rem); color: var(--ref-navy); margin: 0 0 16px; }
  .t3-how-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin: 0; padding: 0; list-style: none; }
  .t3-how-grid li { background: #fff; border-radius: 12px; padding: 18px; box-shadow: 0 10px 22px -18px rgba(27,43,58,0.45); font-size: 0.92rem; line-height: 1.5; }
  .t3-how-grid strong { display: block; font-family: 'Fraunces', 'Fraunces Fallback', serif; font-size: 1.02rem; margin-bottom: 4px; }

  /* Result */
  .t3-result { padding: 26px 0 64px; }
  .t3-result[aria-busy="true"] .t3-plan { opacity: 0.45; transition: opacity .15s; }
  .t3-understood { background: #fff; border-radius: 14px; padding: 16px 18px; margin-bottom: 16px; box-shadow: 0 10px 22px -18px rgba(27,43,58,0.45); }
  .t3-understood .t3-eyebrow { color: var(--teal-deep, #1E4F4C); }
  .t3-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; align-items: center; }
  .t3-chip { display: inline-flex; align-items: center; gap: 6px; background: var(--ref-cream); border: 1px solid rgba(27,43,58,0.12); color: var(--ref-navy); border-radius: 999px; padding: 6px 12px; font-size: 0.84rem; font-weight: 700; }
  .t3-chip select { font: inherit; font-weight: 800; color: var(--ref-navy); background: transparent; border: 0; padding: 2px 0; cursor: pointer; min-height: 32px; } /* 2026-10-19: a 32px target */
  /* Tap targets (2026-10-19, round 7): the plan's selects are 44px tall with 16px text (smaller text makes iPhone
     Safari zoom the page when one is tapped). The negative margin keeps the chip itself about 44px tall. */
  .t3-chip select { font-size: 16px; min-height: 44px; margin: -6px 0; }
  .t3-length-ask { margin: 10px 0 0; font-size: 0.88rem; font-weight: 700; color: var(--ref-navy); }
  .t3-length-ask select { font: inherit; font-size: 16px; min-height: 44px; margin-left: 6px; }
  .t3-chip-label { font-weight: 600; opacity: 0.7; }
  /* Phone (2026-10-19, round 8): at 320px the "Where" chip's select ("Anywhere in the Sea to Sky") pushed the page 12px
     sideways. A chip now never grows past its row: long text wraps, and on narrow screens a chip's select shrinks to
     the space left beside its label. The plan's date and time inputs get 16px text and a 44px height, so tapping
     them doesn't make iPhone Safari zoom the page. */
  .t3-chip { min-width: 0; max-width: 100%; box-sizing: border-box; flex-wrap: wrap; }
  .t3-chip select { min-width: 0; max-width: 100%; }
  @media (max-width: 400px) { .t3-chip:has(> select) { flex-wrap: nowrap; } .t3-chip > select { flex: 1 1 0; width: 100%; } }
  .t3-sched input[type="date"], .t3-sched input[type="time"] { font: inherit; font-size: 16px; min-height: 44px; box-sizing: border-box; padding: 6px 10px; }
  .t3-notused { margin: 10px 0 0; font-size: 0.84rem; color: #7A4A2A; }

  /* z-index 0 (2026-10-18): app.css's header rule (sticky, z-index 60) also matches this <header>, so on phones the
     plan card was drawn over the sticky site header. */
  .t3-plan-head { background: var(--ref-navy); color: #fff; border-radius: 18px; padding: 24px 26px 20px; margin-bottom: 18px; position: relative; z-index: 0; overflow: hidden; }
  .t3-plan-head .t3-eyebrow { color: var(--ref-gold); }
  .t3-request { margin: 0 0 6px; font-size: 0.86rem; color: rgba(255,255,255,0.7); overflow-wrap: anywhere; }
  .t3-headline { font-family: 'Fraunces', 'Fraunces Fallback', serif; font-weight: 600; font-size: clamp(1.45rem, 3vw, 2.1rem); line-height: 1.15; margin: 0 0 10px; color: #fff; }
  .t3-headline:focus { outline: none; } .t3-headline:focus-visible { outline: 2px solid rgba(201,162,39,0.8); outline-offset: 6px; border-radius: 4px; }
  .t3-expect { margin: 0 0 16px; font-size: 1rem; line-height: 1.6; color: rgba(255,255,255,0.9); max-width: 70ch; }
  .t3-plan-actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
  .t3-plan-head .t3-btn { background: #fff; color: var(--ref-navy-deep); }
  .t3-plan-head .t3-btn:hover { background: var(--ref-cream); }
  .t3-plan-head .t3-btn-ghost { background: transparent; color: #fff; border-color: rgba(255,255,255,0.4); }
  .t3-plan-head .t3-btn-ghost:hover { background: rgba(255,255,255,0.12); }
  .t3-plan-status { margin: 10px 0 0; font-size: 0.88rem; color: rgba(255,255,255,0.9); min-height: 1.2em; }
  .t3-edit-error { margin: 8px 0; padding: 8px 12px; border-radius: 10px; background: #FFF6E6; border: 1px solid rgba(181,69,43,0.45); color: #7A2E1B; font-size: 0.88rem; font-weight: 700; }
  .t3-rain a, .t3-ski-suggest a { color: inherit; text-decoration: underline; text-underline-offset: 2px; font-weight: 700; }
  .t3-details { margin-top: 12px; font-size: 0.84rem; color: rgba(255,255,255,0.8); }
  .t3-details summary { cursor: pointer; font-weight: 700; padding: 11px 0; } /* round 11 (2026-10-20): 44px tap target */
  .t3-details ul { margin: 8px 0 0; padding-left: 18px; }
  .t3-warnings { background: #FFF6E6; border: 1px solid rgba(201,162,39,0.45); color: #5B4212; border-radius: 12px; padding: 12px 16px; margin: 0 0 16px; font-size: 0.9rem; }
  .t3-event-choices { display: flex; flex-wrap: wrap; gap: 8px; }
  .t3-warnings ul { margin: 0; padding-left: 18px; }
  .t3-timeline summary { cursor: pointer; padding: 4px 0; }
  .t3-timeline[open] summary { margin-bottom: 8px; }
  /* Round 9 (2026-10-19): "Check venue details" and the other links here take taps over 44px; the line stays put. */
  .t3-warnings li a { display: inline-block; padding: 12px 0; margin: -12px 0; }

  /* Sticks just under the sticky site header (2026-10-18; at top: 0 it slid under it). --t3-head-h is set below. */
  .t3-daynav { position: sticky; top: var(--t3-head-h, 0px); z-index: 20; display: flex; gap: 8px; overflow-x: auto; padding: 10px 0; margin: 0 0 8px; background: var(--ref-cream); scrollbar-width: none; }
  .t3-daynav::-webkit-scrollbar { display: none; }
  .t3-daynav a { flex: 0 0 auto; text-decoration: none; background: #fff; color: var(--ref-navy); border: 1px solid rgba(27,43,58,0.14); border-radius: 999px; padding: 8px 14px; font-weight: 800; font-size: 0.84rem; min-height: 40px; display: inline-flex; align-items: center; }
  .t3-daynav a:hover { border-color: var(--ref-navy); }

  /* Round 11 (2026-10-20): the day tabs land on the day's heading, below the sticky header and day bar. */
  .t3-day { margin: 0 0 30px; scroll-margin-top: 140px; }
  .t3-day-head { position: relative; border-radius: 16px; overflow: hidden; min-height: 150px; display: flex; align-items: flex-end; background: var(--ref-navy); color: #fff; margin-bottom: 14px; }
  .t3-day-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .t3-day-scrim { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,0) 20%, rgba(16,27,36,0.85) 100%); }
  /* Map day header: a navy panel (same navy as the trip summary), the day's details on the left and a pre-rendered, colour-treated real map (OSM Carto) on the right. */
  .t3-day .t3-day-head--map { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); grid-template-areas: "info map" "actions map"; align-items: end; gap: 0 18px; min-height: 0; padding: 0; background: var(--ref-navy, #1B2B3A); color: #F5F3ED; border: 1px solid var(--ref-navy, #1B2B3A); }
  .t3-dh-info { grid-area: info; align-self: start; padding: 20px 0 0 22px; min-width: 0; }
  .t3-day-head--map .t3-eyebrow { margin: 0 0 4px; color: #E0A94E; }
  .t3-day-head--map .t3-day-title { color: #FBF8F0; }
  .t3-dh-sub { margin: 2px 0 0; font-size: 0.72rem; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; color: #E0A94E; }
  .t3-dh-meta { margin: 10px 0 0; font-size: 0.88rem; font-weight: 600; color: rgba(245,243,237,0.80); }
  .t3-day-head--map .t3-day-theme { color: var(--ref-gold, #C9A227); }
  .t3-day-head--map .t3-day-actions { grid-area: actions; padding: 14px 0 18px 22px; }
  .t3-day-head--map .t3-day-actions .t3-btn { background: #fff; color: var(--ref-navy-deep, #101B24); border: 1px solid rgba(255,255,255,0.55); }
  .t3-day-head--map .t3-day-actions .t3-btn:hover { background: var(--ref-cream, #F5F3ED); }
  .t3-dh-map { grid-area: map; position: relative; margin: 10px 10px 10px 0; min-height: 200px; border-radius: 12px; overflow: hidden; background: #E8E3D3; }
  /* The map image is centred at its natural CSS size (it is 2x, so never upscaled) and cropped by the frame; the ring is placed from the true marker offset. */
  .t3-dh-frame { position: absolute; inset: 0; background: #E8E3D3; overflow: hidden; box-shadow: inset 0 0 0 1px rgba(245,243,237,0.12); }
  .t3-dh-frame img { position: absolute; left: 50%; top: 50%; width: var(--dw); height: var(--dh); max-width: none; transform: translate(-50%, -50%); display: block; filter: none; }
  /* The destination is a hollow ring so the map's own town label stays readable underneath it. */
  /* A small gold pin just above the town's name, so the name stays readable (2026-10-14: the ring sat over the label). */
  .t3-dh-ring { position: absolute; left: calc(50% + var(--ddx)); top: calc(50% + var(--ddy)); width: 12px; height: 12px; margin: -24px 0 0 -6px; box-sizing: border-box; border-radius: 50%; background: var(--ref-gold, #C9A227); border: 2px solid #fff; box-shadow: 0 1px 4px rgba(16,27,36,0.45); }
  /* The day's stops on the header map (2026-10-18), numbered like the whole-trip map; a wide day gets a live map. */
  .t3-dh-pin { position: absolute; left: calc(50% + var(--pdx)); top: calc(50% + var(--pdy)); width: 22px; height: 22px; margin: -11px 0 0 -11px; box-sizing: border-box; border-radius: 50%; border: 2px solid #fff; color: #fff; font-size: 0.72rem; font-weight: 800; line-height: 18px; text-align: center; box-shadow: 0 1px 4px rgba(16,27,36,0.45); }
  .t3-dh-live { position: absolute; inset: 0; z-index: 2; background: #E8E3D3; }
  .t3-dh-live .t3-pin span { width: 24px; height: 24px; font-size: 0.72rem; }
  .t3-dh-attr { position: absolute; right: 0; bottom: 0; z-index: 800; padding: 1px 6px; font-size: 0.66rem; line-height: 1.5; color: rgba(27,43,58,0.78); background: rgba(245,243,237,0.88); text-decoration: none; border-top-left-radius: 6px; }
  .t3-dh-attr a { color: inherit; text-decoration: none; }
  .t3-dh-attr a:hover, .t3-dh-attr a:focus-visible { text-decoration: underline; }
  .t3-dh-sep { margin: 0 5px; }
  @media (max-width: 720px) {
    .t3-day .t3-day-head--map { grid-template-columns: minmax(0, 1fr); grid-template-areas: "info" "map" "actions"; gap: 0; }
    .t3-dh-info { padding: 10px 16px 0; display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-areas: "day sub" "title title" "meta meta" "theme theme"; column-gap: 10px; align-items: baseline; }
    .t3-dh-info .t3-eyebrow { grid-area: day; }
    .t3-dh-info .t3-dh-sub { grid-area: sub; margin: 0; }
    .t3-dh-info .t3-day-title { grid-area: title; }
    .t3-dh-info .t3-dh-meta { grid-area: meta; margin-top: 2px; }
    .t3-dh-info .t3-day-theme { grid-area: theme; }
    .t3-dh-map { margin: 6px 12px 0; min-height: 0; height: auto; overflow: visible; background: none; border-radius: 0; }
    .t3-dh-frame { position: relative; inset: auto; height: 120px; border-radius: 12px; }
    .t3-dh-frame img { width: var(--nw); height: var(--nh); }
    .t3-dh-ring { left: calc(50% + var(--ndx)); top: calc(50% + var(--ndy)); }
    .t3-dh-pin { left: calc(50% + var(--pndx)); top: calc(50% + var(--pndy)); }
    /* Attribution sits in its own quiet strip beneath the map, never over it. */
    .t3-dh-attr { position: static; display: flex; align-items: center; justify-content: flex-end; min-height: 22px; padding: 0 2px; background: none; border-radius: 0; font-size: 0.68rem; color: rgba(245,243,237,0.74); }
    .t3-day-head--map .t3-day-actions { padding: 0 12px 10px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
    .t3-day-head--map .t3-day-actions .t3-btn { justify-content: center; text-align: center; min-height: 44px; padding: 6px 4px; font-size: 0.8125rem; line-height: 1.15; }
    .t3-day-head--map .t3-day-actions [data-t3-map-day] { order: -1; }
  }
  @media (max-width: 1099px) {
    .t3-dh-map--wnarrow .t3-dh-frame img { width: var(--nw); height: var(--nh); }
    .t3-dh-map--wnarrow .t3-dh-ring { left: calc(50% + var(--ndx)); top: calc(50% + var(--ndy)); }
    .t3-dh-map--wnarrow .t3-dh-pin { left: calc(50% + var(--pndx)); top: calc(50% + var(--pndy)); }
  }
  /* If a map image cannot load, the card simply drops the map column. */
  .t3-day .t3-day-head--map.t3-dh-nomap { grid-template-columns: minmax(0, 1fr); grid-template-areas: "info" "actions"; }
  .t3-dh-nomap .t3-dh-map { display: none; }
  .t3-day-headin { position: relative; z-index: 1; display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 12px; width: 100%; padding: 18px 20px; }
  .t3-day-title { font-family: 'Fraunces', 'Fraunces Fallback', serif; font-size: clamp(1.3rem, 2.4vw, 1.7rem); margin: 0; color: #fff; }
  .t3-day-theme { margin: 4px 0 0; font-size: 0.88rem; font-weight: 700; color: var(--ref-gold); }
  .t3-day-actions { display: flex; flex-wrap: wrap; gap: 8px; }
  .t3-day-actions .t3-btn { background: rgba(255,255,255,0.95); color: var(--ref-navy-deep); padding: 8px 14px; min-height: 40px; font-size: 0.82rem; }
  .t3-day-actions .t3-btn:hover { background: #fff; }

  .t3-stops { list-style: none; margin: 0; padding: 0; }
  .t3-stop { display: grid; grid-template-columns: 110px 1fr; gap: 16px; }
  .t3-when { padding-top: 16px; font-weight: 800; font-size: 0.8rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--teal-deep, #1E4F4C); position: relative; }
  .t3-when::after { content: ""; position: absolute; left: 6px; top: 40px; bottom: -16px; width: 2px; background: rgba(27,43,58,0.12); }
  .t3-stop:last-child .t3-when::after { display: none; }
  /* Contrast (2026-10-19, round 7): the see-through navy measured 4.11:1 on the cream page; the solid muted navy passes 4.5:1. */
  .t3-leg { list-style: none; margin-left: 126px; font-size: 0.8125rem; font-weight: 700; color: var(--ref-navy-muted, #56636E); padding: 8px 0 8px 4px; }
  .t3-leg::before { content: "\\2193  "; }
  .t3-leg-drive { color: rgba(27,43,58,0.78); }
  p.t3-drive-in { margin: 12px 0 0 126px; padding: 0 0 0 4px; }
  .t3-card { background: #fff; border-radius: 14px; padding: 16px 18px 14px; box-shadow: 0 12px 26px -20px rgba(27,43,58,0.5); border: 1px solid rgba(27,43,58,0.06); }
  .t3-card.is-kept { border-color: var(--ref-gold); box-shadow: 0 0 0 1px var(--ref-gold), 0 12px 26px -20px rgba(27,43,58,0.5); }
  .t3-card-top { display: flex; flex-wrap: wrap; gap: 6px 10px; font-size: 0.78rem; font-weight: 800; letter-spacing: 0.04em; text-transform: uppercase; color: var(--ref-navy-muted, #56636E); }
  .t3-card h4 { font-family: 'Fraunces', 'Fraunces Fallback', serif; font-weight: 600; font-size: 1.22rem; margin: 4px 0 4px; line-height: 1.25; }
  .t3-card h4 a { color: var(--ref-navy); text-decoration: none; } .t3-card h4 a:hover { text-decoration: underline; }
  /* Round 12 (2026-10-20, phone-a11y): 44px tap areas without moving the layout (stop titles were 24px, the breadcrumb's
     Home 35x18), and the badges keep their own height beside the 44px "+N" button. */
  .t3-card h4 a { display: inline-block; padding: 10px 0; margin: -10px 0; } .t3-crumb a { display: inline-block; padding: 13px 5px; margin: -13px -5px; } .t3-badges { align-items: center; }
  .t3-event-place { margin: 0 0 8px; color: rgba(27,43,58,0.78); font-size: 0.92rem; font-weight: 700; }
  .t3-address { margin: 0 0 6px; font-size: 0.84rem; color: rgba(27,43,58,0.72); }
  .t3-facts { margin: 0 0 8px; font-size: 0.88rem; font-weight: 700; color: var(--ref-navy); }
  .t3-star { color: var(--ref-gold); }
  .t3-nowrap { white-space: nowrap; }
  .t3-checks { margin: 0 0 12px; font-size: 0.86rem; color: rgba(27,43,58,0.78); }
  .t3-checks > summary { cursor: pointer; font-weight: 800; color: var(--teal-deep, #1E4F4C); min-height: 32px; display: flex; align-items: center; }
  .t3-checks details { margin: 4px 0 0 4px; }
  /* Dates and trip map: two matching pill buttons; an opened one becomes a card. */
  .t3-tools .t3-map { background: none; box-shadow: none; padding: 0; min-height: 0; }
  .t3-tools .t3-sched { background: none; border: none; box-shadow: none; min-height: 0; }
  .t3-tools .t3-sched > summary { background: #fff; border: 1px solid rgba(27,43,58,0.2); border-radius: 999px; min-height: 44px; padding: 6px 16px; justify-content: center; }
  .t3-tools .t3-sched > summary h3 { font-family: 'Nunito', 'Nunito Fallback', sans-serif; font-weight: 800; font-size: 0.86rem; color: var(--ref-navy); }
  .t3-tools .t3-sched[open] { background: #fff; border: 1px solid rgba(27,43,58,0.08); border-radius: 14px; }
  .t3-tools .t3-sched[open] > summary { border: none; justify-content: flex-start; }
  /* Both tools stretch to the same height, so they match even when a label wraps (French). */
  .t3-tools { align-items: stretch; }
  .t3-tools > .t3-map-slot, .t3-tools .t3-map, .t3-tools .t3-map-bar { height: 100%; box-sizing: border-box; }
  .t3-tools .t3-sched:not([open]) > summary, .t3-tools .t3-map-toggle { height: 100%; min-height: 44px; box-sizing: border-box; line-height: 1.2; text-align: center; }
  .t3-tools .t3-map-bar { align-items: stretch; }
  .t3-tools { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-start; margin: 0 0 14px; }
  .t3-tools > * { margin: 0; }
  .t3-tools > .t3-sched, .t3-tools > .t3-map-slot { flex: 0 0 auto; }
  .t3-tools > .t3-sched[open], .t3-tools > .t3-map-slot:has(.t3-map-panel:not([hidden])) { flex-basis: 100%; }
  .t3-tools .t3-map { margin: 0; padding: 6px 8px; min-height: 56px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center; }
  .t3-sched { background: #fff; border: 1px solid rgba(27,43,58,0.08); border-radius: 14px; box-shadow: 0 10px 22px -18px rgba(27,43,58,0.45); color: var(--ref-navy); font-size: 0.9rem; min-height: 56px; box-sizing: border-box; }
  .t3-sched { padding: 0; }
  .t3-sched > summary { list-style: none; cursor: pointer; padding: 12px 16px; min-height: 44px; display: flex; align-items: center; gap: 8px; }
  .t3-sched > summary::-webkit-details-marker { display: none; }
  .t3-sched > summary::before { content: '\\25B8'; font-size: 0.8rem; transition: transform 0.15s; }
  .t3-sched[open] > summary::before { transform: rotate(90deg); }
  .t3-sched > summary h3 { margin: 0; font-size: 0.95rem; }
  .t3-sched > div, .t3-sched > p { padding: 0 16px; } .t3-sched > p { padding-bottom: 12px; }
  .t3-badges { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 8px; padding: 0; list-style: none; }
  .t3-badges li { background: rgba(42,107,103,0.1); color: var(--teal-deep, #1E4F4C); border-radius: 999px; padding: 3px 10px; font-size: 0.76rem; font-weight: 800; }
  .t3-badges li.is-more { background: none; padding: 0; }
  .t3-badge-more { background: none; border: 1px dashed rgba(42,107,103,0.45); color: var(--teal-deep, #1E4F4C); border-radius: 999px; padding: 3px 10px; font: inherit; font-size: 0.76rem; font-weight: 800; cursor: pointer; min-height: 44px; } /* round 9 (2026-10-19): 44px tap target */
  .t3-badges li.is-collection { background: rgba(201,162,39,0.16); color: #6B5410; }
  .t3-hours { margin: 0 0 8px; font-size: 0.84rem; color: rgba(27,43,58,0.8); }
  .t3-pickup { margin: 0 0 8px; font-size: 0.86rem; font-weight: 800; color: #1F5450; }
  .t3-hh { margin: 0 0 8px; font-size: 0.86rem; font-weight: 700; color: #7C2D12; }
  .t3-sp { margin: 0 0 8px; font-size: 0.86rem; font-weight: 700; color: #1E4F4C; }
  .t3-wn { margin: 0 0 8px; font-size: 0.86rem; font-weight: 700; color: #4B3A78; }
  .t3-why { margin: 0 0 6px; padding-left: 18px; font-size: 0.88rem; line-height: 1.5; }
  .t3-caveats { margin: 0 0 8px; padding: 8px 12px; list-style: none; background: #FFF6E6; border-radius: 10px; font-size: 0.82rem; color: #5B4212; }
  .t3-caveats li + li { margin-top: 4px; }
  .t3-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 10px; padding-top: 10px; border-top: 1px solid rgba(27,43,58,0.08); }
  .t3-actions .trip-btn, .t3-actions .fav-btn { min-height: 44px; }
  .t3-estimate { padding: 14px 16px; border-radius: 12px; background: #e9f1ec; font-weight: 800; }
  .t3-stop-price { margin: 6px 0; font-size: .88rem; font-weight: 800; color: #28594d; }
  .t3-how .t3-sample { color: inherit; }
  .t3-fit summary, .t3-how summary { cursor: pointer; font-weight: 700; }
  @media (min-width: 900px) {
    .t3-stops .t3-card {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(132px, max-content);
      grid-template-rows: auto auto 1fr;
      column-gap: 16px;
    }
    .t3-stops .t3-card .t3-more-menu { position: static; min-width: 0; box-sizing: border-box; }
    .t3-stops .t3-card > :not(.t3-actions) { grid-column: 1; }
    .t3-stops .t3-card .t3-actions {
      grid-column: 2;
      grid-row: 1 / span 3;
      flex-direction: column;
      align-items: stretch;
      align-self: start;
      margin: 0;
      padding: 0 0 0 14px;
      border-top: 0;
      border-left: 1px solid rgba(27,43,58,.1);
    }
  }
  .t3-card.is-swapped { box-shadow: 0 0 0 3px var(--ref-gold, #C9A227); transition: box-shadow 0.4s; }
  .t3-swap-note { margin: 0 0 6px; font-size: 0.8125rem; font-weight: 800; color: #6B5410; }
  .t3-more { position: relative; display: inline-block; }
  .t3-more > summary { list-style: none; display: inline-flex; align-items: center; white-space: nowrap; box-sizing: border-box; }
  .t3-more > summary::-webkit-details-marker { display: none; }
  .t3-more > summary::after { content: ' \\25BE'; margin-left: 4px; }
  .t3-more-menu { position: absolute; right: 0; bottom: calc(100% + 6px); z-index: 20; display: flex; flex-direction: column; gap: 6px; min-width: 168px; padding: 8px; background: #fff; border: 1px solid rgba(27,43,58,0.15); border-radius: 12px; box-shadow: 0 12px 28px -12px rgba(27,43,58,0.45); }
  .t3-more-menu > * { justify-content: flex-start; width: 100%; }
  .t3-act { background: transparent; border: 1px solid rgba(27,43,58,0.2); color: var(--ref-navy); border-radius: 999px; padding: 7px 13px; min-height: 44px; font-size: 0.8125rem; font-weight: 800; cursor: pointer; text-decoration: none; display: inline-flex; align-items: center; }
  .t3-act:hover { background: rgba(27,43,58,0.06); }
  .t3-act[aria-pressed="true"] { background: var(--ref-gold); border-color: var(--ref-gold); color: var(--ref-navy-deep); }
  .t3-removed { background: transparent; border: 1px dashed rgba(27,43,58,0.3); border-radius: 14px; padding: 14px 18px; font-size: 0.9rem; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
  .t3-empty { background: #fff; border-radius: 14px; padding: 16px 18px; font-size: 0.92rem; }
  .t3-free p { margin: 6px 0 0; } .t3-free a { color: var(--ref-navy); font-weight: 700; text-decoration: underline; text-underline-offset: 2px; }
  .t3-section-title { font-family: 'Fraunces', 'Fraunces Fallback', serif; font-size: 1.25rem; margin: 22px 0 12px; color: var(--ref-navy); overflow-wrap: anywhere; }
  /* Round 12 (2026-10-20): long French slot labels (« vignobles, microbrasseries ou bars à cocktails ») wrap at 320 px. */
  .t3-card-top > span { min-width: 0; max-width: 100%; overflow-wrap: anywhere; }
  .t3-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
  /* Cards in a grid row line up: badges, details and buttons start at the same
     height whatever the title length or badge count. Without subgrid support
     the card is a column with its buttons pinned to the bottom instead. */
  .t3-card { display: flex; flex-direction: column; }
  .t3-card .t3-actions { margin-top: auto; }
  @supports (grid-template-rows: subgrid) {
    .t3-grid { row-gap: 0; }
    .t3-grid > .t3-card { display: grid; grid-row: span 4; grid-template-rows: subgrid; row-gap: 0; margin-bottom: 14px; align-content: start; }
    .t3-grid > .t3-card .t3-actions { margin-top: 0; align-self: end; }
  }
  /* Stop photos (2026-10-14). Plan stops: a photo column on the left on wider screens, a small thumbnail on phones.
     Recommendation grids: a short banner across the top of the card. */
  .t3-card-photo { position: relative; overflow: hidden; background: #E8E3D3; }
  .t3-card-photo img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .t3-photo-tag { position: absolute; left: 6px; bottom: 6px; padding: 1px 6px; border-radius: 6px; background: rgba(16,27,36,0.55); color: #fff; font-size: 0.62rem; font-weight: 700; letter-spacing: 0.02em; opacity: 0.85; }
  .t3-stops .t3-card.has-photo { position: relative; padding-left: calc(200px + 20px); min-height: 172px; overflow: hidden; }
  .t3-stops .t3-card.has-photo .t3-card-photo { position: absolute; left: 0; top: 0; bottom: 0; width: 200px; }
  .t3-grid > .t3-card.has-photo .t3-card-photo { margin: -16px -18px 12px; height: 132px; border-radius: 14px 14px 0 0; }
  @media (max-width: 720px) {
    .t3-stops .t3-card.has-photo { padding-left: 18px; min-height: 0; }
    .t3-stops .t3-card.has-photo .t3-card-photo { position: relative; float: right; width: 84px; height: 84px; margin: 0 0 6px 12px; border-radius: 12px; }
    .t3-stops .t3-card.has-photo .t3-photo-tag { display: none; }
    .t3-stops .t3-card.has-photo .t3-card-tags, .t3-stops .t3-card.has-photo .t3-card-body, .t3-stops .t3-card.has-photo .t3-actions { clear: both; }
  }
  .t3-seeall { display: inline-block; margin-top: 18px; font-weight: 800; color: var(--ref-navy); }

  /* Whole-trip map (Stage 5G): collapsed until opened. The canvas is its own
     stacking context, so Leaflet's internal z-indexes stay below the sticky
     day nav and the Trip tray. */
  .t3-map { background: #fff; border-radius: 14px; padding: 12px 14px; margin: 0 0 16px; box-shadow: 0 10px 22px -18px rgba(27,43,58,0.45); }
  .t3-map-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
  .t3-map-note { margin: 0; font-size: 0.84rem; color: rgba(27,43,58,0.72); }
  .t3-map-panel { margin-top: 12px; }
  .t3-map-days { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 10px; }
  .t3-map-chip { display: inline-flex; align-items: center; gap: 6px; background: #fff; color: var(--ref-navy); border: 1px solid rgba(27,43,58,0.2); border-radius: 999px; padding: 6px 12px; min-height: 36px; font-size: 0.82rem; font-weight: 800; cursor: pointer; }
  .t3-map-chip:hover { border-color: var(--ref-navy); }
  .t3-map-chip[aria-pressed="true"] { background: var(--ref-navy); border-color: var(--ref-navy); color: #fff; }
  .t3-map-swatch { display: inline-block; width: 10px; height: 10px; border-radius: 999px; box-shadow: 0 0 0 1px rgba(255,255,255,0.85); }
  .t3-map-canvas { position: relative; z-index: 0; isolation: isolate; height: 400px; border-radius: 12px; overflow: hidden; background: #E8E4DA; }
  .t3-map-status { margin: 8px 0 0; font-size: 0.84rem; font-weight: 700; color: var(--ref-navy); }
  .t3-map-status:empty { display: none; }
  .t3-pin { background: transparent; border: 0; }
  .t3-pin span { display: flex; box-sizing: border-box; width: 28px; height: 28px; border-radius: 999px; align-items: center; justify-content: center; color: #fff; font: 800 0.8rem/1 'Nunito', 'Nunito Fallback', sans-serif; border: 2px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.35); }
  .t3-map-pop { font-family: 'Nunito', 'Nunito Fallback', sans-serif; color: var(--ref-navy); }
  .t3-map-pop-when { font-size: 0.72rem; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: rgba(27,43,58,0.62); }
  .t3-map-pop strong { display: block; font-family: 'Fraunces', 'Fraunces Fallback', serif; font-size: 1rem; margin: 2px 0 8px; }

  @media (max-width: 900px) {
    .t3-how-grid { grid-template-columns: 1fr; }
  }
  /* 2026-10-21: on a phone the written plan is four lines with "Read the whole plan"; the day cards come sooner. */
  .t3-story-more { display: none; }
  @media (max-width: 640px) {
    .t3-story:not(.is-open) { display: -webkit-box; -webkit-line-clamp: 4; line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
    .t3-story-more { display: inline-block; margin: -4px 0 12px; padding: 8px 0; background: none; border: 0; color: inherit; font: inherit; font-weight: 800; text-decoration: underline; cursor: pointer; }
  }
  @media (max-width: 640px) {
    /* Phone: dates and the trip map sit side by side until one is opened. */
    .t3-tools { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .t3-tools > .t3-sched[open], .t3-tools > .t3-map-slot:has(.t3-map-panel:not([hidden])) { grid-column: 1 / -1; }
    .t3-tools > .t3-map-slot:only-child, .t3-tools > .t3-sched:only-child { grid-column: 1 / -1; }
    .t3-sched > summary { padding: 8px 12px; min-height: 52px; }
    .t3-sched > summary h3 { font-size: 0.84rem; line-height: 1.2; }
    .t3-tools .t3-map { min-height: 52px; padding: 4px; }
    .t3-tools .t3-map-toggle { width: 100%; min-height: 44px; justify-content: center; font-size: 0.84rem; }
    /* Phone: a stop's four actions sit on one row (2026-10-14). */
    .t3-plan .t3-actions { display: grid; grid-template-columns: 1.35fr 1fr 1fr 1fr; gap: 6px; }
    .t3-plan .t3-actions > button, .t3-plan .t3-actions > a, .t3-plan .t3-actions .t3-more > summary { justify-content: center; text-align: center; padding: 6px 4px; font-size: 0.8125rem; line-height: 1.15; width: 100%; box-sizing: border-box; }
    .t3-plan .t3-actions .t3-more { display: block; }
    .t3-plan .t3-actions .t3-more > summary { display: flex; align-items: center; min-height: 44px; }
    .t3-plan .t3-actions .t3-more > summary::after { margin-left: 2px; }
    /* Round 12 (2026-10-20, phone-a11y): « Ajouter au voyage » wrapped to 3 lines in a quarter of the row; in French it takes the first row. */
    html[lang="fr"] .t3-plan .t3-actions { display: flex; flex-wrap: wrap; } html[lang="fr"] .t3-plan .t3-actions > * { flex: 1 1 0; min-width: 0; } html[lang="fr"] .t3-plan .t3-actions > .trip-btn { flex-basis: 100%; }
    .t3-dh-frame { height: 100px; }
    .t3 .t3-wrap { padding: 0 16px; }
    .t3-hero-inner { padding-top: 20px; padding-bottom: 30px; }
    .t3-crumb { margin-bottom: 16px; }
    .t3-lead { font-size: 0.95rem; }
    .t3-composer { padding: 12px 12px 10px 14px; border-radius: 14px; }
    .t3-composer-foot { flex-wrap: wrap; }
    .t3-hint { width: 100%; }
    .t3-submit { width: 100%; justify-content: center; }
    .t3-stop { grid-template-columns: 1fr; gap: 6px; }
    .t3-when { padding-top: 6px; }
    .t3-when::after { display: none; }
    .t3-leg { margin-left: 0; } p.t3-drive-in { margin-left: 0; }
    .t3-plan-head { padding: 20px 18px 16px; border-radius: 14px; }
    .t3-plan-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    .t3-plan-actions .t3-btn { min-width: 0; padding: 10px 12px; justify-content: center; text-align: center; }
    .t3-plan-actions [data-t3-add-all] { grid-column: 1 / -1; }
    .t3-day-head { min-height: 130px; }
    .t3-day-headin { padding: 14px 14px; }
    .t3-map { padding: 12px; }
    .t3-map-canvas { height: 300px; }
  }
</style>`;
}

// Example card (2026-10-29): a real plan run on the server for today (d.sample, see tripSamplePlan in server.js), so
// visitors see what they get before they type. English and French both render; html[lang] shows one. Without a plan
// (late at night) the one-line example stays.
function t3SampleCardHtml(d) {
  const esc = d.esc;
  const x = d.sample;
  const line = `<p class="t3-sample"><span class="t3-sample-label" data-i18n="tripv3.sampleLabel">Example plan:</span> <span data-i18n="tripv3.sampleText">${SITE_PAGE.sampleText}</span></p>`;
  if (!x || !x.stops || x.stops.length < 2) return line;
  const DAYS = [['Sunday', 'dimanche'], ['Monday', 'lundi'], ['Tuesday', 'mardi'], ['Wednesday', 'mercredi'], ['Thursday', 'jeudi'], ['Friday', 'vendredi'], ['Saturday', 'samedi']];
  const day = x.date && x.date !== d.today ? DAYS[new Date(`${x.date}T12:00:00Z`).getUTCDay()] : null;
  const two = (en, fr) => (en === fr ? esc(en) : `<span class="t3-en">${esc(en)}</span><span class="t3-fr" lang="fr">${esc(fr)}</span>`);
  const when = day ? two(day[0], day[1]) : two('Today', 'Aujourd\u2019hui');
  const rows = x.stops.map((st) => `
          <li><span class="t3-try-time">${two(st.time, st.timeFr)}</span><span class="t3-try-stop"><a href="${esc(st.url)}">${esc(st.name)}</a>${st.hh ? `<span class="t3-try-hh">${two(`${SITE_PAGE.sampleStopLabel.en} ${st.hh}`, `${SITE_PAGE.sampleStopLabel.fr} ${st.hhFr}`)}</span>` : ''}${st.deal ? `<span class="t3-try-deal">${two(st.deal, st.dealFr || st.deal)}</span>` : ''}</span></li>`).join('');
  return `<div class="t3-try" aria-labelledby="t3TryTitle">
        <p class="t3-try-title" id="t3TryTitle"><span class="t3-try-when">${when}</span> <span data-i18n="tripv3.cardTitle">${SITE_PAGE.sampleTitle}</span></p>
        <ol class="t3-try-stops">${rows}
        </ol>
        <button type="button" class="t3-try-btn" data-t3-request="${esc(x.request)}"><span data-i18n="tripv3.cardButton">Plan this trip</span> <span aria-hidden="true">&rarr;</span></button>
      </div>`;
}

// Trip SEO (2026-11-18): an answer-first intro, example trips and a short FAQ under the planner, in plain server-rendered
// text (SITE_PAGE.seo). English and French both render; html[lang] shows one, like the rest of this page. Each example is
// a link to /trip?q=<request>, which runs it like a shared link (t3QueryToState); those addresses are noindex and
// canonical to /trip (server.js), so they are never pages of their own. A site without SITE_PAGE.seo shows nothing.
function t3AboutHtml(d) {
  const x = SITE_PAGE.seo;
  if (!x) return '';
  const esc = d.esc;
  const two = (o) => `<span class="t3-en">${esc(o.en)}</span><span class="t3-fr" lang="fr">${esc(o.fr)}</span>`;
  const examples = x.examples.map((e) => `
      <li><a class="t3-en" href="/trip?q=${esc(encodeURIComponent(e.en))}">${esc(e.en)}</a><a class="t3-fr" lang="fr" href="/trip?q=${esc(encodeURIComponent(e.fr))}">${esc(e.fr)}</a></li>`).join('');
  const faq = x.faq.map((f) => `
      <h3>${two(f.q)}</h3>
      <p>${two(f.a)}</p>`).join('');
  return `<section class="t3-wrap t3-about" id="t3About" aria-labelledby="t3AboutTitle">
    <h2 id="t3AboutTitle">${two(x.introHeading)}</h2>
    <p>${two({ en: x.intro.en.join(' '), fr: x.intro.fr.join(' ') })}</p>
    <h2>${two(x.examplesHeading)}</h2>
    <p>${two(x.examplesNote)}</p>
    <ul class="t3-about-examples">${examples}
    </ul>
    <div class="t3-about-faq">
      <h2>${two(x.faqHeading)}</h2>${faq}
    </div>
  </section>`;
}

// ---- Where to stay (step 2, 2026-11-20; TRIP_STAYS or /trip?stays=1, see server.js) ----
// The optional Dates and Guests row under the request box (folded until opened), and its styles. Nothing here is on
// the page while the flag is off.
const T3_STAY_STYLES = `<style>
  .t3-stayd { margin: 8px 0 2px; padding: 8px 10px; border-radius: 12px; background: rgba(27,43,58,0.05); font-size: 0.86rem; color: var(--ref-navy, #1B2B3A); }
  .t3-stayd[data-t3-stayd="confirmed"] { background: none; padding: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0 10px; }
  .t3-stayd-line { margin: 0; font-weight: 800; }
  .t3-stayd[data-t3-stayd="confirmed"] .t3-stayd-line { font-weight: 600; }
  .t3-stayd-btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
  .t3-stayd[data-t3-stayd="confirmed"] .t3-stayd-btns { margin-top: 0; }
  .t3-stayd-btn { min-height: 44px; padding: 0 14px; border-radius: 999px; border: 1px solid rgba(27,43,58,0.3); background: #fff; color: var(--ref-navy, #1B2B3A); font: inherit; font-weight: 800; font-size: 0.86rem; cursor: pointer; }
  .t3-stayd-btn.t3-stayd-ok { background: var(--ref-navy, #1B2B3A); border-color: var(--ref-navy, #1B2B3A); color: #fff; }
  .t3-stayd[data-t3-stayd="confirmed"] .t3-stayd-btn { border: 0; background: none; padding: 0; text-decoration: underline; }
  .t3-stayd-form { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 8px; margin-top: 8px; flex-basis: 100%; }
  .t3-stayd-form[hidden] { display: none; }
  .t3-stayd-form label { display: flex; flex-direction: column; gap: 2px; font-weight: 700; font-size: 0.8rem; flex: 1 1 128px; min-width: 0; }
  .t3-stayd-form input { min-height: 44px; font: inherit; font-size: 16px; border: 1px solid rgba(27,43,58,0.25); border-radius: 10px; padding: 0 6px; width: 100%; max-width: 100%; box-sizing: border-box; background: #fff; }
  .t3-stayd-form .t3-stayd-btn { min-height: 44px; height: 44px; }
  .t3-stayd-err { flex-basis: 100%; color: #8a1f11; font-weight: 700; }
  .t3-stayd-err:empty { display: none; }
  .t3-stayd-note { margin: 6px 0 0; font-size: 0.8rem; color: rgba(27,43,58,0.75); }
  .t3-stay-in { margin: 6px 0 2px; border-top: 1px solid rgba(27,43,58,0.12); padding-top: 8px; }
  .t3-stay-in summary { cursor: pointer; font-weight: 800; font-size: 0.88rem; color: var(--ref-navy); min-height: 32px; display: flex; align-items: center; gap: 6px; }
  .t3-stay-in summary small { font-weight: 600; color: rgba(27,43,58,0.6); }
  .t3-stay-row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px 10px; padding: 6px 0 4px; }
  .t3-stay-row label { display: flex; flex-direction: column; gap: 2px; font-size: 0.78rem; font-weight: 800; color: rgba(27,43,58,0.75); }
  .t3-stay-row input, .t3-stay-row select { min-height: 40px; border: 1px solid rgba(27,43,58,0.25); border-radius: 10px; padding: 6px 8px; font: 600 0.92rem 'Nunito', 'Nunito Fallback', sans-serif; color: var(--ref-navy); background: #fff; min-width: 0; width: 100%; box-sizing: border-box; }
  .t3-stay-row label.t3-stay-dog { grid-column: 1 / -1; flex-direction: row; align-items: center; gap: 8px; min-height: 40px; font-size: 0.88rem; cursor: pointer; }
  .t3-stay-row label.t3-stay-dog input { width: 20px; height: 20px; min-height: 0; margin: 0; accent-color: var(--ref-navy); flex: none; }
  @media (max-width: 640px) { .t3-stay-row { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  .t3-stay { background: #fff; border-radius: 18px; padding: 16px; margin: 0 0 18px; box-shadow: 0 10px 26px -20px rgba(0,0,0,0.5); }
  .t3-stay h3 { font-family: 'Fraunces', 'Fraunces Fallback', serif; font-size: 1.2rem; margin: 0 0 2px; color: var(--ref-navy); }
  .t3-stay-sub { margin: 0 0 12px; font-size: 0.86rem; color: rgba(27,43,58,0.7); }
  .t3-stay-pick { display: grid; grid-template-columns: 180px minmax(0, 1fr); gap: 14px; align-items: start; }
  .t3-stay-pick img, .t3-stay-pick .t3-stay-nophoto { width: 100%; height: auto; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 12px; background: rgba(27,43,58,0.08); display: block; }
  @media (max-width: 640px) { .t3-stay-pick { grid-template-columns: 1fr; } .t3-stay-pick img, .t3-stay-pick .t3-stay-nophoto { aspect-ratio: 16 / 9; } }
  .t3-stay-kicker { margin: 0; font-size: 0.74rem; font-weight: 800; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ref-gold); }
  .t3-stay-name { margin: 2px 0 4px; font-size: 1.1rem; font-weight: 800; }
  .t3-stay-name a, .t3-stay-alt a { color: var(--ref-navy); }
  .t3-stay-facts { margin: 0 0 6px; font-weight: 700; font-size: 0.9rem; }
  .t3-stay-why { margin: 0; padding-left: 18px; font-size: 0.88rem; }
  .t3-stay-bar { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  .t3-stay-alts { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 8px; }
  .t3-stay-alts[hidden] { display: none; }
  .t3-stay-alt { display: flex; align-items: center; justify-content: space-between; gap: 10px; border: 1px solid rgba(27,43,58,0.15); border-radius: 12px; padding: 10px 12px; }
  .t3-stay-alt p { margin: 0; font-size: 0.84rem; }
  .t3-stay-alt .t3-btn { min-height: 40px; padding: 8px 16px; flex: none; }
  /* Step 3 (2026-11-20): the trip line, the booking buttons (one main button, the others smaller), notes, the
     commission line and "Your trip checklist". */
  .t3-stay-trip { margin: 12px 0 0; font-weight: 800; font-size: 0.9rem; color: var(--ref-navy); }
  .t3-stay-book { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; margin-top: 10px; }
  .t3-stay-book .t3-btn { min-height: 48px; padding: 12px 22px; font-size: 0.98rem; }
  @media (max-width: 640px) { .t3-stay-book .t3-btn { width: 100%; justify-content: center; box-sizing: border-box; } }
  .t3-stay-more { display: inline-flex; align-items: center; min-height: 44px; font-weight: 800; font-size: 0.86rem; color: var(--ref-navy); }
  .t3-stay-note { margin: 6px 0 0; font-size: 0.82rem; color: rgba(27,43,58,0.72); }
  .t3-stay-disclosure { margin: 10px 0 0; font-size: 0.78rem; color: rgba(27,43,58,0.62); }
  .t3-stay-check { margin: 14px 0 0; padding: 12px 0 0; border-top: 1px solid rgba(27,43,58,0.12); }
  .t3-stay-check h4 { margin: 0 0 6px; font-size: 0.95rem; color: var(--ref-navy); }
  .t3-stay-check ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  .t3-stay-check li { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 2px 12px; min-height: 44px; font-size: 0.88rem; border-bottom: 1px dashed rgba(27,43,58,0.12); }
  .t3-stay-check li:last-child { border-bottom: 0; }
  .t3-stay-check li a { font-weight: 800; color: var(--ref-navy); }
  /* "Book your trip" (2026-11-20): the compact box (stay line, estimate, Book my trip steps, See all). */
  .t3-book h3 { margin-bottom: 10px; }
  .t3-book-stay { display: grid; grid-template-columns: 64px minmax(0, 1fr) auto; gap: 12px; align-items: center; }
  .t3-book-stay img, .t3-book-stay .t3-stay-nophoto { width: 64px; height: 64px; object-fit: cover; border-radius: 10px; background: rgba(27,43,58,0.08); display: block; }
  .t3-book-stay .t3-stay-name { margin: 0; font-size: 1rem; line-height: 1.25; }
  .t3-book-stay .t3-stay-facts { margin: 2px 0 0; font-size: 0.82rem; font-weight: 700; color: rgba(27,43,58,0.72); }
  .t3-book-stay .t3-stay-kicker { font-size: 0.68rem; }
  .t3-book-link { background: none; border: 0; padding: 0 4px; min-height: 44px; font: inherit; font-weight: 800; font-size: 0.86rem; color: var(--ref-navy); text-decoration: underline; cursor: pointer; }
  .t3-book-est { margin: 12px 0 0; padding: 10px 12px; border-radius: 12px; background: #e9f1ec; }
  .t3-book-est-btn { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; width: 100%; min-height: 32px; background: none; border: 0; padding: 0; font: inherit; text-align: left; color: var(--ref-navy); cursor: pointer; }
  .t3-book-est-btn strong { font-size: 1rem; }
  .t3-book-tag { font-size: 0.74rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; color: rgba(27,43,58,0.6); }
  .t3-book-caret { margin-left: auto; }
  .t3-book-est-btn[aria-expanded="true"] .t3-book-caret { transform: rotate(180deg); }
  .t3-book-parts { margin: 6px 0 0; font-size: 0.86rem; font-weight: 700; }
  .t3-book-est-stay a { display: inline-flex; align-items: center; min-height: 32px; color: var(--ref-navy); font-weight: 800; }
  .t3-book-note, .t3-book-hint { margin: 4px 0 0; font-size: 0.8rem; color: rgba(27,43,58,0.72); }
  .t3-book-go { margin: 12px 0 0; }
  .t3-book-main { min-height: 48px; padding: 12px 24px; font-size: 1rem; }
  @media (max-width: 640px) { .t3-book-go > .t3-book-main { width: 100%; justify-content: center; box-sizing: border-box; } }
  .t3-book-prog { display: flex; align-items: center; gap: 10px; margin: 0 0 6px; font-size: 0.82rem; font-weight: 800; }
  .t3-book-bar { flex: 1; height: 6px; border-radius: 3px; background: rgba(27,43,58,0.12); overflow: hidden; }
  .t3-book-bar span { display: block; height: 100%; background: var(--ref-navy); }
  .t3-book-last, .t3-book-next, .t3-book-done { margin: 4px 0; font-size: 0.92rem; }
  .t3-book-acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
  .t3-book-acts .t3-btn-ghost { min-height: 48px; }
  @media (max-width: 640px) { .t3-book-acts .t3-book-main { flex: 1 1 100%; justify-content: center; } .t3-book-acts .t3-btn-ghost { flex: 1; justify-content: center; } }
  .t3-book-all { margin: 10px 0 0; }
  .t3-book-all summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; font-weight: 800; font-size: 0.86rem; color: var(--ref-navy); }
  .t3-book-all ul { list-style: none; margin: 0; padding: 0; }
  .t3-book-all li { display: flex; align-items: center; gap: 10px; min-height: 48px; border-top: 1px dashed rgba(27,43,58,0.12); font-size: 0.86rem; }
  .t3-book-row { flex: 1; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px; align-items: center; }
  .t3-book-row a { font-weight: 800; color: var(--ref-navy); }
  .t3-book-alt { font-size: 0.8rem; font-weight: 700 !important; }
  .t3-book-tick { flex: none; width: 28px; height: 28px; border-radius: 50%; border: 2px solid rgba(27,43,58,0.35); background: #fff; color: var(--ref-navy); font-weight: 900; cursor: pointer; padding: 0; position: relative; }
  .t3-book-tick::after { content: ''; position: absolute; inset: -8px; }
  .t3-book-tick[aria-pressed="true"] { background: var(--ref-navy); color: #fff; border-color: var(--ref-navy); }
  .t3-book-live { display: inline-flex; align-items: center; min-height: 36px; margin-top: 2px; font-weight: 800; font-size: 0.84rem; color: var(--ref-navy); }
  .t3-live { width: min(960px, calc(100vw - 16px)); height: min(760px, calc(100vh - 16px)); height: min(760px, calc(100dvh - 16px)); max-width: none; max-height: none; padding: 0; border: 0; border-radius: 16px; overflow: hidden; }
  .t3-live[open] { display: flex; flex-direction: column; }
  .t3-live::backdrop { background: rgba(10,16,28,0.6); }
  .t3-live-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 6px 8px 6px 16px; border-bottom: 1px solid rgba(27,43,58,0.12); }
  .t3-live-head h2 { margin: 0; font-size: 1rem; color: var(--ref-navy); }
  .t3-live-x { width: 44px; height: 44px; border: 0; border-radius: 50%; background: rgba(27,43,58,0.08); font-size: 1.5rem; line-height: 1; cursor: pointer; color: var(--ref-navy); }
  .t3-live-head h2 { flex: 1; }
  .t3-live-tab { font-size: 0.82rem; font-weight: 800; color: var(--ref-navy); min-height: 44px; display: inline-flex; align-items: center; }
  .t3-live-wrap { position: relative; flex: 1; min-height: 0; }
  .t3-live-wait { position: absolute; inset: 0; margin: 0; display: flex; align-items: center; justify-content: center; font-weight: 800; color: rgba(27,43,58,0.55); }
  .t3-live-map { position: relative; width: 100%; height: 100%; border: 0; display: block; background: transparent; }
  .t3-live-note { margin: 0; padding: 6px 12px; font-size: 0.74rem; color: rgba(27,43,58,0.7); }
</style>`;
function t3StayInputsHtml() {
  const opts = (from, to) => '<option value="">–</option>' + Array.from({ length: to - from + 1 }, (_, i) => `<option value="${from + i}">${from + i}</option>`).join('');
  return `${T3_STAY_STYLES}
        <details class="t3-stay-in" id="t3StayIn">
          <summary><span class="t3-en">Dates and guests</span><span class="t3-fr" lang="fr">Dates et voyageurs</span> <small><span class="t3-en">(optional)</span><span class="t3-fr" lang="fr">(facultatif)</span></small></summary>
          <div class="t3-stay-row">
            <label><span><span class="t3-en">Arrive</span><span class="t3-fr" lang="fr">Arrivée</span></span><input type="date" id="t3Arrive"></label>
            <label><span><span class="t3-en">Leave</span><span class="t3-fr" lang="fr">Départ</span></span><input type="date" id="t3Leave"></label>
            <label><span><span class="t3-en">Adults</span><span class="t3-fr" lang="fr">Adultes</span></span><select id="t3Adults">${opts(1, 16)}</select></label>
            <label><span><span class="t3-en">Kids</span><span class="t3-fr" lang="fr">Enfants</span></span><select id="t3Kids">${opts(0, 12)}</select></label>
            <label><span><span class="t3-en">Rooms</span><span class="t3-fr" lang="fr">Chambres</span></span><select id="t3Rooms">${opts(1, 8)}</select></label>
            <label class="t3-stay-dog"><input type="checkbox" id="t3Dog"><span><span class="t3-en">Bringing a dog</span><span class="t3-fr" lang="fr">Avec un chien</span></span></label>
          </div>
        </details>
`;
}
// Browser code for the row and the "Where to stay" card (shipped only while the flag is on). The card reads the raw
// plan (state.last.whereToStay), never the copy with times and dates rewritten for display.
const T3_STAY_CLIENT_SRC = `
  var T3_STAY_DISCLOSURE = ${JSON.stringify(require('./places-to-stay').DISCLOSURE)};
${require('./stay-booking-links').ROOMS_CLIENT_SRC}
${require('./stay-booking-links').HANDOFF_CLIENT_SRC}` + String.raw`
  var stayChoice = null;
  function t3StayInput(){
    var g = function(id){ var el = document.getElementById(id); return el ? el.value : ''; };
    var o = {}, a = g('t3Arrive'), l = g('t3Leave'), ad = g('t3Adults'), k = g('t3Kids');
    if (/^\d{4}-\d{2}-\d{2}$/.test(a)) o.arrive = a;
    if (o.arrive && /^\d{4}-\d{2}-\d{2}$/.test(l)) o.leave = l;
    if (/^\d+$/.test(ad)) o.adults = Number(ad);
    if (/^\d+$/.test(k)) o.kids = Number(k);
    var rm = g('t3Rooms'); if (/^[1-8]$/.test(rm)) o.rooms = Number(rm);
    var dg = document.getElementById('t3Dog'); if (dg && dg.checked) o.dog = true;
    return Object.keys(o).length ? o : null;
  }
  (function(){
    var a = document.getElementById('t3Arrive'), l = document.getElementById('t3Leave');
    if (!a || !l) return;
    var today = new Date(); today = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    a.min = today; l.min = today;
    a.addEventListener('change', function(){
      if (!a.value) return;
      var next = new Date(a.value + 'T12:00:00Z'); next.setUTCDate(next.getUTCDate() + 1);
      l.min = next.toISOString().slice(0, 10);
      if (l.value && l.value < l.min) l.value = '';
    });
  })();
  function t3StayData(){
    var w = state.last && state.last.whereToStay;
    if (!w || !w.pick) return null;
    var all = [w.pick].concat(w.alternatives || []);
    var chosen = all.filter(function(s){ return s.id === stayChoice; })[0] || w.pick;
    w.stayId = chosen.id;
    return { w: w, chosen: chosen, others: all.filter(function(s){ return s !== chosen; }) };
  }
  function t3StayFacts(s, fr){
    return [s.sleeps ? (fr ? 'Jusqu’à ' + s.sleeps + ' pers.' : 'Sleeps ' + s.sleeps) : '', s.priceBand || ''].filter(Boolean).join(' · ');
  }
  // Step 3 (2026-11-20): "Dec 18–21 · 3 nights · 2 adults, 2 kids · dog" (French: "18–21 déc. · 3 nuits · …").
  function t3StayTripLine(t, fr){
    var MO = fr ? ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'] : ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var ok = function(x){ return typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x); };
    var parts = [];
    // Dates the visitor did not give are not shown as the trip's dates (2026-11-22): "Dates not set".
    // Trip dates (2026-11-23): dates the visitor gave are the trip's dates here too ("Sat, Dec 5 – Sun, Dec 6"), with
    // the stay's own dates beside them once confirmed and different ("Stay: Fri, Dec 4 → Sun, Dec 6").
    var given = ok(t.tripStart) && t.tripSource !== 'assumed' && !t.datesPast, tripTxt = given ? t3TripDatesLabel(t, fr) : '';
    var differ = given && t.stayStatus === 'confirmed' && ok(t.arrive) && ok(t.leave) && !(t.arrive === t.tripStart && (t.leave === t.tripEnd || t.tripStart === t.tripEnd));
    if (given && t.stayStatus === 'proposed') { parts.push(tripTxt); t = Object.assign({}, t, { nights: 0 }); }
    else if (differ) { parts.push((fr ? 'Voyage : ' : 'Trip: ') + tripTxt); parts.push((fr ? 'Séjour : ' : 'Stay: ') + t3NiceDate(t.arrive, fr) + ' → ' + t3NiceDate(t.leave, fr)); }
    else if (t.datesPast || t.datesGiven === false) parts.push(fr ? 'Dates à choisir' : 'Dates not set');
    else if (ok(t.arrive) && ok(t.leave)) {
      var am = Number(t.arrive.slice(5, 7)) - 1, ad = Number(t.arrive.slice(8)), lm = Number(t.leave.slice(5, 7)) - 1, ld = Number(t.leave.slice(8));
      parts.push(fr ? (am === lm ? ad + '–' + ld + ' ' + MO[am] : ad + ' ' + MO[am] + '–' + ld + ' ' + MO[lm]) : (am === lm ? MO[am] + ' ' + ad + '–' + ld : MO[am] + ' ' + ad + '–' + MO[lm] + ' ' + ld));
    }
    if (t.nights) parts.push(fr ? t.nights + (t.nights > 1 ? ' nuits' : ' nuit') : t.nights + (t.nights > 1 ? ' nights' : ' night'));
    var who = [];
    if (t.adults) who.push((fr ? t.adults + (t.adults > 1 ? ' adultes' : ' adulte') : t.adults + (t.adults > 1 ? ' adults' : ' adult')) + (t.adultsAssumed ? (fr ? ' (supposé)' : ' (assumed)') : ''));
    if (t.kids) who.push(fr ? t.kids + (t.kids > 1 ? ' enfants' : ' enfant') : t.kids + (t.kids > 1 ? ' kids' : ' kid'));
    // Someone arrives later or leaves earlier (2026-11-23, trip-late-arrival.js): "2 adults + 1 from Oct 9"; the rooms
    // are each booking's own, said by the stay.
    if (t.split && (fr ? t.split.whoFr : t.split.who)) who = [fr ? t.split.whoFr : t.split.who].concat(t.kids ? [who[who.length - 1]] : []);
    if (who.length) parts.push(who.join(', '));
    var rl = t3RoomsLabel(t, fr); if (rl) parts.push(rl);
    if (t.dog) parts.push(fr ? 'chien' : 'dog');
    return parts.join(' · ');
  }
  // ---- Trip dates and stay dates (2026-11-23) ----
  function t3NiceDate(iso, fr){ return new Date(iso + 'T12:00:00Z').toLocaleDateString(fr ? 'fr-CA' : 'en-CA', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }); }
  function t3TripDatesLabel(t, fr){
    if (!t || !t.tripStart) return '';
    return t3NiceDate(t.tripStart, fr) + (t.tripEnd && t.tripEnd > t.tripStart ? ' – ' + t3NiceDate(t.tripEnd, fr) : '') + (t.tripSource === 'assumed' ? (fr ? ' (supposé)' : ' (assumed)') : '');
  }
  function t3NightsLabel(n, fr){ return fr ? n + (n > 1 ? ' nuits' : ' nuit') : n + (n > 1 ? ' nights' : ' night'); }
  // The stay's dates, one short block by the stay: a stay proposed from the trip's dates waits for a yes ("Use these
  // dates") before any booking link carries a date; "Change" opens check-in and check-out, which may differ from the
  // trip's days (arriving the night before, leaving a day later). Nothing here when no dates were given.
  // The handoff (2026-11-24): what each stay button on screen hands to the site it opens, read from the button's own
  // URL (the same functions the server uses), so nothing is claimed that the link does not carry.
  function t3HandoffUrl(u){ return typeof v4PartyUrl === 'function' ? v4PartyUrl(u) : u; }
  function t3Handoff(s, t){
    var links = ((s && s.bookingLinks) || []).filter(function(l){ return l && t3StayExt(l.url); }).map(function(l){ return { key: l.key, short: l.short, shortFr: l.shortFr, label: l.label, url: t3HandoffUrl(l.url) }; });
    var tt = t || {}, st = typeof v4RoomsState === 'function' ? v4RoomsState() : null;
    if (st) tt = Object.assign({}, tt, { adults: st.adults, kids: st.kids, rooms: st.rooms });
    return stayHandoff(links, tt);
  }
  function t3HandoffText(s, t, fr){
    // (A split stay, trip-late-arrival.js, says what each booking's link opens with beside the bookings themselves.)
    if (s && s.split) return '';
    var h = t3Handoff(s, t);
    // The travel agent page shows one stay button (the first link) on the card and in the Book my trip sheet: the
    // note is about that button only. Where every link is a button, each gets its line.
    if (typeof v4RoomsState === 'function') h = h.slice(0, 1);
    return h.map(function(x){ return fr ? x.noteFr : x.note; }).join(' ');
  }
  function t3StayDatesHtml(t, fr, s){
    if (!t || !(t.stayStatus || t.datesPast)) return '';
    var today = new Date(); today = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    var line, btns, note = '', a = t.datesPast ? '' : (t.arrive || ''), l = t.datesPast ? '' : (t.leave || '');
    var edit = function(label){ return '<button type="button" class="t3-stayd-btn" data-t3-stay-edit aria-expanded="false">' + esc(label) + '</button>'; };
    if (t.datesPast) { line = fr ? 'Ces dates sont passées : aucune date n’est envoyée.' : 'Those dates have passed, so no dates are sent.'; btns = edit(fr ? 'Choisir des dates' : 'Pick dates'); }
    else if (t.stayStatus === 'proposed') {
      line = (fr ? 'Séjour proposé : ' : 'Stay proposed: ') + t3NightsLabel(t.nights, fr) + ', ' + t3NiceDate(t.arrive, fr) + ' → ' + t3NiceDate(t.leave, fr);
      btns = '<button type="button" class="t3-stayd-btn t3-stayd-ok" data-t3-stay-ok>' + esc(fr ? 'Utiliser ces dates' : 'Use these dates') + '</button>' + edit(fr ? 'Modifier' : 'Change');
      // (2026-11-24) Only said of a link that can take dates: a hotel's own site is never pre-filled.
      var canCarry = !s || (s.bookingLinks || []).some(function(l){ return l && l.key !== 'own' && l.key !== 'search' && t3StayExt(l.url); });
      note = canCarry ? (fr ? 'Les dates vont au site de réservation une fois confirmées.' : 'Dates go to the booking site after you confirm them.')
        : (fr ? 'Le site de l’hôtel ne peut pas être prérempli : vous y entrerez ces dates.' : 'The hotel’s own site can’t be pre-filled: you’ll enter these dates there.');
    } else {
      // (The stay's dates are in the line above the stay; here only that the links carry them, and the way to change.)
      // Only what the buttons on screen really carry (2026-11-24: the old blanket line was said of a hotel’s
      // own page, which can't be pre-filled). With no stay to read, nothing is claimed.
      line = (s && t3HandoffText(s, t, fr)) || (fr ? 'Dates du séjour confirmées.' : 'Stay dates confirmed.');
      btns = edit(fr ? 'Modifier les dates' : 'Change dates');
    }
    return '<div class="t3-stayd" data-t3-stayd="' + esc(t.datesPast ? 'past' : t.stayStatus) + '" role="group" aria-label="' + esc(fr ? 'Dates du séjour' : 'Stay dates') + '"><p class="t3-stayd-line">' + esc(line) + '</p><div class="t3-stayd-btns">' + btns + '</div>'
      + '<div class="t3-stayd-form" hidden><label>' + esc(fr ? 'Arrivée' : 'Check-in') + ' <input type="date" data-t3-stay-a min="' + today + '" value="' + esc(a) + '"></label><label>' + esc(fr ? 'Départ' : 'Check-out') + ' <input type="date" data-t3-stay-b min="' + today + '" value="' + esc(l) + '"></label><button type="button" class="t3-stayd-btn t3-stayd-ok" data-t3-stay-set>' + esc(fr ? 'OK' : 'Done') + '</button><span class="t3-stayd-err" role="status" aria-live="polite"></span></div>'
      + (note ? '<p class="t3-stayd-note">' + esc(note) + '</p>' : '') + '</div>';
  }
  // The visitor's yes: the check-in and check-out become the stay's dates (the Dates and guests fields), and the plan
  // comes back with them in its booking links. The stops stay as they are.
  function t3StaySetDates(a, b){
    var ok = function(x){ return typeof x === 'string' && x.length === 10 && !isNaN(Date.parse(x + 'T12:00:00Z')); };
    if (!ok(a) || !ok(b) || b <= a) return false;
    // The chat page: the stay's dates only, through the chat's own stay turn (the stops, swaps and Undo stay as they
    // are); dates away from the trip's days move the trip, as picking dates always did.
    var d = t3StayData(), tr = (d && d.w && d.w.trip) || {}, near = ok(tr.tripStart) && tr.tripSource !== 'assumed' && !tr.datesPast && a <= (tr.tripEnd || tr.tripStart) && b >= tr.tripStart;
    if (near && typeof chatSend === 'function') { chatSend('check in ' + a + ', check out ' + b, null, lang() === 'fr' ? 'Dates du séjour : ' + t3NiceDate(a, true) + ' → ' + t3NiceDate(b, true) : 'Stay dates: ' + t3NiceDate(a, false) + ' → ' + t3NiceDate(b, false), true); return true; }
    if (typeof chatSetDates === 'function') return chatSetDates(a, b, false);
    var ea = document.getElementById('t3Arrive'), eb = document.getElementById('t3Leave');
    if (!ea || !eb) return false;
    ea.value = a; eb.value = b;
    try { request({}, { requestType: 'refine', focus: false }); } catch (e) { return false; }
    return true;
  }
  if (typeof document !== 'undefined') document.addEventListener('click', function(e){
    var t = e.target && e.target.closest ? e.target : null, b, box; if (!t) return;
    if ((b = t.closest('[data-t3-stay-ok]'))) { var d = t3StayData(), tr = d && d.w && d.w.trip; if (tr && tr.stayStatus === 'proposed') t3StaySetDates(tr.arrive, tr.leave); return; }
    if ((b = t.closest('[data-t3-stay-edit]'))) { box = b.closest('[data-t3-stayd]'); var f = box && box.querySelector('.t3-stayd-form'); if (f) { f.hidden = !f.hidden; b.setAttribute('aria-expanded', f.hidden ? 'false' : 'true'); if (!f.hidden) { var i1 = f.querySelector('[data-t3-stay-a]'); if (i1) i1.focus(); } } return; }
    if ((b = t.closest('[data-t3-stay-set]'))) {
      box = b.closest('.t3-stayd-form'); if (!box) return;
      var A = box.querySelector('[data-t3-stay-a]'), B = box.querySelector('[data-t3-stay-b]'), err = box.querySelector('.t3-stayd-err'), fr = lang() === 'fr';
      var now = new Date(), today = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
      var msg = !A.value || !B.value ? (fr ? 'Choisissez les deux dates.' : 'Pick both dates.') : A.value < today ? (fr ? 'Cette date est passée.' : 'That date has passed.') : B.value <= A.value ? (fr ? 'Le départ vient après l’arrivée.' : 'Check-out comes after check-in.') : '';
      if (err) err.textContent = msg;
      if (!msg) t3StaySetDates(A.value, B.value);
    }
  });
  // Rooms (2026-11-22): "3 rooms (assumed)" until the visitor picks or says a number; "2 rooms" after. Said only when
  // it matters (3 or more adults, more than 4 people to a room), when it was picked or said, or when it is more than one.
  function t3RoomsLabel(t, fr){
    if (!t || !(t.rooms >= 1) || t.split) return '';
    if (t.roomsAssumed && t.rooms === 1 && !stayRoomsMatter(t.adults, t.kids, t.rooms)) return '';
    return (fr ? t.rooms + (t.rooms > 1 ? ' chambres' : ' chambre') : t.rooms + (t.rooms > 1 ? ' rooms' : ' room')) + (t.roomsAssumed ? (fr ? ' (supposé)' : ' (assumed)') : '');
  }
  function t3StayExt(u){ return typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : null; }
  function t3StayLinkHtml(s, l, cls, text){
    var u = t3StayExt(l.url);
    if (!u) return '';
    return '<a ' + (cls ? 'class="' + cls + '" ' : '') + hrefAttr(u) + ' target="_blank" rel="' + esc(l.rel || 'nofollow noopener') + '" data-track="stay_click" data-stay-id="' + esc(s.id) + '" data-link="' + esc(l.key) + '"' + (l.affiliate ? ' data-affiliate="1"' : '') + '>' + esc(text) + ' <span aria-hidden="true">↗</span></a>';
  }
  // "Book your trip" (2026-11-20, trip-booking.js): one compact box above Day 1. The chosen stay with Change, the trip's
  // estimate (tap for the parts), one "Book my trip" button that steps through every booking one tab at a time, and
  // "See all N bookings". The server sends the numbers and the steps (estimate, bookingSteps on each stay card).
  var bookState = {}, bookKey = '';
  function t3BookLoad(key){
    var s = null;
    try { s = JSON.parse(window.localStorage.getItem(key) || 'null'); } catch (e) { s = null; }
    return s && typeof s === 'object' && s.st && typeof s.st === 'object' ? s : { st: {}, last: null, started: false, completed: false };
  }
  function t3BookSave(){ try { window.localStorage.setItem(bookKey, JSON.stringify(bookState)); } catch (e) {} }
  function t3BookKeyFor(s, w, steps){
    var t = w.trip || {};
    return 't3book:' + [s.id, t.arrive || '', t.nights || '', steps.map(function(x){ return x.kind.charAt(0) + x.id; }).join('.')].join(':');
  }
  function t3Money(n){ return cad(Math.round(n) * 100); }
  function t3Range(low, high, fr){
    if (low === null && high === null) return '';
    if (low === null) return (fr ? 'moins de ' : 'under ') + t3Money(high);
    if (high === null) return t3Money(low) + '+';
    if (!low && !high) return fr ? 'Gratuit' : 'Free';
    return low === high ? t3Money(low) : t3Money(low) + '–' + t3Money(high);
  }
  function t3EstimateHead(e, fr){
    var who = fr ? ' pour ' + e.people + (e.people > 1 ? ' personnes' : ' personne') : ' for ' + e.people + (e.people > 1 ? ' people' : ' person');
    if (e.showTotal) {
      var amt = e.openLow ? (fr ? 'Jusqu’à ' : 'Up to ') + t3Money(e.high) : e.openHigh ? (fr ? 'À partir de ' : 'From ') + t3Money(e.low)
        : (fr ? 'Environ ' : 'About ') + (e.low === e.high ? t3Money(e.low) : t3Money(e.low) + '–' + t3Money(e.high));
      return { amount: amt + who, tag: fr ? 'estimation' : 'estimate' };
    }
    return { amount: fr ? 'Coût connu jusqu’ici' : 'Known costs so far', tag: fr ? 'estimation partielle' : 'partial estimate' };
  }
  // The stay's price is missing from the estimate (no price band, 2026-11-20): one line that opens its live prices (the
  // same sheet as "See live prices"), else its main booking link, so the visitor can still see what the stay costs.
  function t3EstimateStayHtml(e, s, fr){
    if (!s || (e.parts || []).some(function(p){ return p && p.key === 'stay'; })) return '';
    var label = fr ? 'voir les prix en direct' : 'see live prices', a = '';
    var l = s.livePrices, lu = l && t3StayExt(fr && l.urlFr ? l.urlFr : l.url);
    if (lu) a = '<a ' + hrefAttr(lu) + ' target="_blank" rel="sponsored nofollow noopener" data-track="stay_click" data-stay-id="' + esc(s.id) + '" data-link="live_prices" data-affiliate="1" data-t3-live data-t3-live-name="' + esc(s.name) + '">' + esc(label) + ' <span aria-hidden="true">↗</span></a>';
    else {
      var b = (s.bookingLinks || []).filter(function(x){ return x && t3StayExt(x.url); })[0];
      // (2026-11-24) A split stay (trip-late-arrival.js): this link is the first booking's, and says so.
      var sp1 = s.split && s.split.distinct ? (((fr ? s.split.textFr : s.split.text) || {}).btn || [])[0] : '';
      if (b) a = t3StayLinkHtml(s, b, '', label + (sp1 ? ' (' + sp1 + ')' : ''));
    }
    return a ? '<p class="t3-book-parts t3-book-est-stay">' + esc(fr ? 'Hébergement : ' : 'Stay: ') + a + '</p>' : '';
  }
  function t3EstimateHtml(e, fr, s){
    if (!e || !e.parts || !e.parts.length) return '';
    var head = t3EstimateHead(e, fr);
    var parts = e.parts.map(function(p){ return (fr ? p.labelFr : p.label) + ' ' + t3Range(p.low, p.high, fr); }).join(' · ');
    // The parts: inside the tap-to-open breakdown under a total; shown straight away when there is no total.
    var more = e.showTotal ? '<p class="t3-book-parts">' + esc(parts) + '</p>' : '';
    if (e.unknown && e.unknown.length) more += '<p class="t3-book-note">' + esc((fr ? 'Prix non indiqué, non compté : ' : 'Price not listed, not counted: ') + e.unknown.join(', ')) + '</p>';
    (e.notes || []).forEach(function(n){ more += '<p class="t3-book-note">' + esc(fr ? n.textFr : n.text) + '</p>'; });
    if (e.peopleAssumed) more += '<p class="t3-book-note">' + esc(e.kids > 0 ? (fr ? 'Pour 2 adultes et ' + e.kids + (e.kids > 1 ? ' enfants' : ' enfant') + ' : changez le nombre sous « Dates et voyageurs ».' : 'Counted for 2 adults and ' + e.kids + (e.kids > 1 ? ' kids' : ' kid') + ': change it under “Dates and guests”.') : (fr ? 'Pour 2 personnes : changez le nombre sous « Dates et voyageurs ».' : 'Counted for 2 people: change it under “Dates and guests”.')) + '</p>';
    more += '<p class="t3-book-note">' + esc(fr ? 'Estimation seulement, en dollars canadiens : taxes, pourboires et frais en sus; les prix changent.' : 'Estimate only, in CAD: taxes, tips and fees extra; prices change.') + '</p>';
    return '<div class="t3-book-est"><button type="button" class="t3-book-est-btn" data-t3-est aria-expanded="false" aria-controls="t3BookEst"><strong>' + esc(head.amount) + '</strong> <span class="t3-book-tag">' + esc(head.tag) + '</span> <span aria-hidden="true" class="t3-book-caret">▾</span></button>'
      + (e.showTotal ? '' : '<p class="t3-book-parts">' + esc(parts) + '</p>' + t3EstimateStayHtml(e, s, fr))
      + '<div class="t3-book-more" id="t3BookEst" hidden>' + more + '</div></div>';
  }
  function t3StepLinkHtml(step, cls, text, n){
    var u = t3StayExt(step.url);
    if (!u) return '';
    // An event's step (Fever tickets, 2026-11-21): data-link="fever" and the event id, never a business id.
    var track = step.kind === 'stay' ? ' data-track="stay_click" data-stay-id="' + esc(step.id) + '" data-link="' + esc(step.link || '') + '"' : step.kind === 'event' ? ' data-track="booking" data-link="' + esc(step.link || '') + '" data-event-id="' + esc(step.eventId || '') + '"' : ' data-track="booking" data-venue-id="' + esc(step.id) + '"';
    return '<a ' + (cls ? 'class="' + cls + '" ' : '') + hrefAttr(u) + ' target="_blank" rel="' + esc(step.rel || 'nofollow noopener') + '"' + track + ' data-t3-step="' + n + '"' + (step.affiliate ? ' data-affiliate="1"' : '') + '>' + esc(text) + ' <span aria-hidden="true">↗</span></a>';
  }
  function t3StepName(step, fr){ return step.kind === 'stay' ? (fr ? 'Hébergement' : 'Stay') : step.name; }
  function t3StepVerb(step, fr){ return fr ? (step.labelFr || step.label) : step.label; }
  function t3BookGoHtml(steps, fr){
    var st = bookState.st, n = steps.length, i;
    var resolved = 0, done = 0, next = -1;
    for (i = 0; i < n; i++) { if (st[i]) resolved++; if (st[i] === 'done') done++; if (next < 0 && !st[i]) next = i; }
    if (!bookState.started && !resolved) {
      return '<div class="t3-book-go" data-t3-book-go>' + t3StepLinkHtml(steps[0], 't3-btn t3-book-main', fr ? 'Réserver mon voyage' : 'Book my trip', 0)
        + '<p class="t3-book-hint">' + esc(fr ? (n > 1 ? n + ' réservations, une à la fois, ' : 'Une réservation, ') + 'en commençant par ' + (steps[0].kind === 'stay' ? 'l’hébergement' : steps[0].name) + '.'
          : (n > 1 ? n + ' bookings, one at a time, ' : 'One booking, ') + 'starting with ' + (steps[0].kind === 'stay' ? 'your stay' : steps[0].name) + '.') + '</p></div>';
    }
    var html = '<div class="t3-book-go" data-t3-book-go aria-live="polite"><p class="t3-book-prog"><span>' + esc(fr ? done + ' sur ' + n + ' réservé' + (done > 1 ? 's' : '') : done + ' of ' + n + ' booked') + '</span><span class="t3-book-bar" aria-hidden="true"><span style="width:' + Math.round(resolved / n * 100) + '%"></span></span></p>';
    var last = bookState.last;
    if (last !== null && last >= 0 && last < n && st[last] === 'done' && next !== -1) {
      html += '<p class="t3-book-last"><span aria-hidden="true">✓</span> ' + esc(t3StepName(steps[last], fr) + (fr ? ' — c’est fait?' : ' — done?')) + ' <button type="button" class="t3-book-link" data-t3-bk-undo="' + last + '">' + esc(fr ? 'Pas encore' : 'Not yet') + '</button></p>';
    }
    if (next === -1) {
      html += '<p class="t3-book-done"><strong>' + esc(fr ? 'Tout est prêt' : 'All set') + '</strong> <span aria-hidden="true">✓</span>' + (resolved > done ? ' <span class="t3-book-hint">' + esc(fr ? (resolved - done) + ' passé(s) : voir la liste' : (resolved - done) + ' skipped: see the list') + '</span>' : '') + '</p>'
        + '<button type="button" class="t3-book-link" data-t3-bk-restart>' + esc(fr ? 'Recommencer' : 'Start over') + '</button>';
    } else {
      var s = steps[next];
      html += '<p class="t3-book-next">' + esc(fr ? 'Ensuite : ' : 'Next: ') + '<strong>' + esc(t3StepVerb(s, fr) + (s.kind === 'venue' ? ' · ' + s.name : '')) + '</strong></p>'
        + '<div class="t3-book-acts">' + t3StepLinkHtml(s, 't3-btn t3-book-main', (fr ? 'Ouvrir ' : 'Open ') + (s.kind === 'stay' ? (fr ? 'la réservation' : 'booking') : s.name), next)
        + '<button type="button" class="t3-btn t3-btn-ghost" data-t3-bk-skip="' + next + '">' + esc(fr ? 'Passer' : 'Skip') + '</button>'
        + '<button type="button" class="t3-btn t3-btn-ghost" data-t3-bk-mark="' + next + '">' + esc(fr ? 'Marquer fait' : 'Mark done') + '</button></div>';
    }
    return html + '</div>';
  }
  function t3BookAllHtml(s, steps, fr){
    var others = (s.bookingLinks || []).filter(function(l){ return l && t3StayExt(l.url); }).slice(1);
    var rows = steps.map(function(step, n){
      var mark = bookState.st[n];
      var extra = step.kind === 'stay' ? others.map(function(l){ return t3StayLinkHtml(s, l, 't3-book-alt', fr ? l.shortFr : l.short); }).join('') : '';
      return '<li><button type="button" class="t3-book-tick" data-t3-bk-toggle="' + n + '" aria-pressed="' + (mark === 'done' ? 'true' : 'false') + '" aria-label="' + esc((fr ? 'Fait : ' : 'Done: ') + t3StepName(step, fr)) + '">' + (mark === 'done' ? '✓' : mark === 'skipped' ? '–' : '') + '</button>'
        + '<span class="t3-book-row"><span>' + esc(step.kind === 'stay' ? (fr ? 'Hébergement · ' : 'Stay · ') + step.name : step.name) + '</span>' + t3StepLinkHtml(step, '', step.kind === 'stay' ? (fr ? (s.bookingLinks[0] || {}).shortFr || 'Réserver' : (s.bookingLinks[0] || {}).short || 'Book') : t3StepVerb(step, fr), n) + extra + '</span></li>';
    }).join('');
    var sum = steps.length === 1 ? (fr ? 'Voir la réservation' : 'See the booking') : (fr ? 'Voir les ' + steps.length + ' réservations' : 'See all ' + steps.length + ' bookings');
    return '<details class="t3-book-all"><summary>' + esc(sum) + '</summary><ul>' + rows + '</ul></details>';
  }
  function t3StayNotesHtml(s, t, fr){
    var html = '';
    var prefilled = (s.bookingLinks || []).some(function(l){ return l && l.key !== 'own' && t3StayExt(l.url); });
    var bits = [];
    // (A stay proposed from the trip's dates, or dates already past, says its own line by the stay: t3StayDatesHtml.)
    if (!t.datesGiven && !t.stayStatus && !t.datesPast) bits.push(fr ? 'Pas encore de dates : choisissez-les ici ou sur le site de réservation.' : 'No dates yet: pick them here or on the booking site.');
    if (prefilled && t.kids && !(t.kidAges && t.kidAges.length === t.kids)) bits.push(fr ? 'Le site demande l’âge des enfants.' : 'The booking site asks for the kids’ ages.');
    if (s.petsSome && !(s.handoffAsk && s.handoffAsk.both)) bits.push(fr ? 'Animaux dans certaines chambres : à vérifier.' : 'Pets in some rooms: check when booking.');
    // What no booking site takes (the dog, an accessible room): said here, by the stay's step.
    if (s.handoffAsk) bits.push(fr ? s.handoffAsk.textFr : s.handoffAsk.text);
    // Each button's own handoff, once the stay's dates are confirmed (before that, the stay's own block says the dates
    // are not sent yet).
    // A split stay (2026-11-23, trip-late-arrival.js): the bookings it takes, in the stay's own words, first.
    var sp = s.split ? (fr ? s.split.textFr : s.split.text) : null;
    if (t.stayStatus === 'confirmed' && !t.datesPast) { var ho = t3HandoffText(s, t, fr); if (ho) bits.unshift(ho); }
    if (sp && sp.note) bits.unshift(sp.note);
    // Rooms (2026-11-22): nothing here says the place can sleep the group, in one room or in several.
    var first = (s.bookingLinks || [])[0];
    if (!sp && t.rooms > 1 && first && (first.key === 'own' || first.key === 'search')) bits.push(fr ? 'Site de l’hôtel : indiquez ' + t.rooms + ' chambres sur place.' : 'Hotel’s own site: enter ' + t.rooms + ' rooms there.');
    // Expedia with no dates opens with its own default party (seen 2026-11-22), whatever the link says.
    if (first && first.key === 'expedia' && !t.datesGiven && (t.adults || 0) + (t.kids || 0) !== 2) bits.push(fr ? 'Expedia n’affiche vos voyageurs et vos chambres qu’une fois les dates choisies : entrez-les sur place.' : 'Expedia shows your guests and rooms only once dates are picked: enter them there.');
    // (2026-11-24) A split stay says it in its own words: availability and the booking itself are the booking site's.
    if (sp && sp.confirm && first) bits.push(sp.confirm);
    else if ((t.adults || 0) + (t.kids || 0) >= 3 && first) bits.push(fr ? 'Les chambres et leur capacité sont confirmées sur le site de réservation.' : 'Rooms and how many each sleeps are confirmed on the booking site.');
    if (bits.length) html = '<p class="t3-book-note">' + esc(bits.join(' ')) + '</p>';
    return html;
  }
  // The commission line, last in the box, whenever a shown link can earn one.
  function t3StayDisclosureHtml(s, steps, fr){
    var aff = (s.bookingLinks || []).some(function(l){ return l && l.affiliate && t3StayExt(l.url); }) || steps.some(function(x){ return x.affiliate; }) || !!(s.livePrices && t3StayExt(s.livePrices.url));
    return aff ? '<p class="t3-stay-disclosure" data-stay-disclosure>' + esc(fr ? T3_STAY_DISCLOSURE.fr : T3_STAY_DISCLOSURE.en) + '</p>' : '';
  }
  // "See live prices" (2026-11-20, stay-booking-links.js stay22MapUrl): Stay22's map of the stay's block for the trip's
  // dates, with a star on the stay. A link (new tab) that opens in a sheet on the page where dialogs work; the map loads
  // only when opened, never with the page.
  function t3LiveHtml(s, fr){
    var l = s.livePrices, u = l && t3StayExt(fr && l.urlFr ? l.urlFr : l.url);
    if (!u) return '';
    return '<a class="t3-book-live" ' + hrefAttr(u) + ' target="_blank" rel="sponsored nofollow noopener" data-track="stay_click" data-stay-id="' + esc(s.id) + '" data-link="live_prices" data-affiliate="1" data-t3-live data-t3-live-name="' + esc(s.name) + '">' + esc(fr ? 'Voir les prix en direct' : 'See live prices') + '</a>';
  }
  function t3LiveOpen(a){
    if (typeof HTMLDialogElement !== 'function') return false;
    var fr = lang() === 'fr', d = document.getElementById('t3LiveDlg');
    if (!d) {
      d = document.createElement('dialog');
      d.id = 't3LiveDlg';
      d.className = 't3-live';
      d.setAttribute('aria-labelledby', 't3LiveHead');
      d.innerHTML = '<div class="t3-live-head"><h2 id="t3LiveHead"></h2><a class="t3-live-tab" target="_blank" rel="sponsored nofollow noopener"></a><button type="button" class="t3-live-x" data-t3-live-close></button></div><div class="t3-live-wrap"><p class="t3-live-wait" aria-hidden="true"></p><iframe class="t3-live-map" loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe></div><p class="t3-live-note"></p>';
      document.body.appendChild(d);
      d.addEventListener('click', function(e){ if (e.target === d || (e.target.closest && e.target.closest('[data-t3-live-close]'))) d.close(); });
      d.addEventListener('close', function(){ var f = d.querySelector('iframe'); if (f) f.removeAttribute('src'); var back = (d._t3From && d._t3From.isConnected) ? d._t3From : document.querySelector('[data-t3-stay] [data-t3-live]'); if (back) back.focus(); });
    }
    d._t3From = a;
    var name = a.getAttribute('data-t3-live-name') || '';
    d.querySelector('h2').textContent = fr ? 'Prix en direct' : 'Live prices';
    var x = d.querySelector('.t3-live-x'); x.textContent = '×'; x.setAttribute('aria-label', fr ? 'Fermer' : 'Close');
    d.querySelector('.t3-live-note').textContent = (fr ? '★ = ' + name + '. Prix par nuit des sites de réservation, par Stay22. ' : '★ = ' + name + '. Nightly prices from booking sites, via Stay22. ') + (fr ? T3_STAY_DISCLOSURE.fr : T3_STAY_DISCLOSURE.en);
    // The map can take a while to load: a waiting line behind it, and the same map in a new tab.
    d.querySelector('.t3-live-wait').textContent = fr ? 'Chargement des prix…' : 'Loading prices…';
    var tab = d.querySelector('.t3-live-tab'); tab.href = a.href; tab.textContent = fr ? 'Nouvel onglet ↗' : 'New tab ↗';
    var f = d.querySelector('iframe');
    f.setAttribute('title', (fr ? 'Carte des prix en direct près de ' : 'Live prices map near ') + name);
    f.src = a.href;
    d.showModal();
    return true;
  }
  function t3StayCardHtml(){
    var d = t3StayData();
    if (!d) return '';
    var fr = lang() === 'fr', s = d.chosen, t = d.w.trip || {};
    var steps = (s.bookingSteps || d.w.bookingSteps || []).filter(function(x){ return x && t3StayExt(x.url); });
    var key = t3BookKeyFor(s, d.w, steps);
    if (key !== bookKey) { bookKey = key; bookState = t3BookLoad(key); }
    var url = function(x){ return safeUrl((fr && x.urlFr) || x.url); };
    var u = url(s), facts = t3StayFacts(s, fr);
    var kicker = [fr ? (s.kindFr || s.kind) : s.kind, s.regionLabel].filter(Boolean).join(' · ');
    var tripLine = t3StayTripLine(t, fr);
    var html = '<section class="t3-stay t3-book" data-t3-stay aria-labelledby="t3StayHead"><h3 id="t3StayHead">' + esc(fr ? 'Réserver votre voyage' : 'Book your trip') + '</h3>'
      + '<div class="t3-book-stay">' + (s.photo ? '<img src="' + esc(s.photo) + '" alt="" loading="lazy" width="96" height="96">' : '<span class="t3-stay-nophoto" aria-hidden="true"></span>')
      + '<div class="t3-book-stay-txt">' + (kicker ? '<p class="t3-stay-kicker">' + esc((fr ? 'Où dormir · ' : 'Where to stay · ') + kicker) + '</p>' : '')
      + '<p class="t3-stay-name">' + (u ? '<a ' + hrefAttr(u) + '>' + esc(s.name) + '</a>' : esc(s.name)) + '</p>'
      + '<p class="t3-stay-facts">' + esc([facts, tripLine].filter(Boolean).join(' · ')) + '</p>' + t3LiveHtml(s, fr) + '</div>'
      + (d.others.length ? '<button type="button" class="t3-book-link t3-book-change" data-t3-stay-change aria-expanded="false" aria-controls="t3StayAlts">' + esc(fr ? 'Changer' : 'Change') + '</button>' : '') + '</div>';
    if (d.others.length) {
      html += '<ul class="t3-stay-alts" id="t3StayAlts" hidden>' + d.others.map(function(o){
          var ou = url(o), of = t3StayFacts(o, fr), why = (o.reasons || [])[0];
          return '<li class="t3-stay-alt"><div><p><strong>' + (ou ? '<a ' + hrefAttr(ou) + '>' + esc(o.name) + '</a>' : esc(o.name)) + '</strong></p><p>' + esc([o.regionLabel, of, why ? (fr ? why.textFr : why.text) : ''].filter(Boolean).join(' · ')) + '</p></div>'
            + '<button type="button" class="t3-btn t3-btn-ghost" data-t3-stay-choose="' + esc(o.id) + '">' + esc(fr ? 'Choisir' : 'Choose') + '</button></li>';
        }).join('') + '</ul>';
    }
    html += t3EstimateHtml(s.estimate || d.w.estimate, fr, s);
    if (steps.length) html += t3BookGoHtml(steps, fr) + t3StayNotesHtml(s, t, fr) + t3BookAllHtml(s, steps, fr);
    return html + t3StayDisclosureHtml(s, steps, fr) + '</section>';
  }
  // One total only (2026-11-20, Dayton): while this box is shown, the plan leaves out the older "Estimated total per
  // person" line (the render skips it when t3StayData() has a stay), so visitors never see two different numbers.
  function t3BookSteps(){ var d = t3StayData(); return d ? (d.chosen.bookingSteps || d.w.bookingSteps || []).filter(function(x){ return x && t3StayExt(x.url); }) : []; }
  function t3BookRerender(focusSel){
    var card = resultEl.querySelector('[data-t3-stay]');
    if (!card) return;
    var openAll = card.querySelector('.t3-book-all[open]'), openEst = card.querySelector('[data-t3-est][aria-expanded="true"]');
    card.outerHTML = t3StayCardHtml();
    card = resultEl.querySelector('[data-t3-stay]');
    if (openAll) { var a = card.querySelector('.t3-book-all'); if (a) a.open = true; }
    if (openEst) { var b = card.querySelector('[data-t3-est]'), m = document.getElementById('t3BookEst'); if (b && m) { b.setAttribute('aria-expanded', 'true'); m.hidden = false; } }
    var f = focusSel && card.querySelector(focusSel);
    if (f) { if (!f.hasAttribute('tabindex') && !/^(A|BUTTON)$/.test(f.tagName)) f.setAttribute('tabindex', '-1'); try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } }
  }
  // book_trip_start / book_trip_complete: to Google Analytics like the other events, and to our own daily counts
  // (site-events.js SELF_COUNTED; the owner dashboard's Build My Trip row and funnels).
  function t3BookCount(name, n){ track(name, { surface: 'trip_planner', step_count: n }); try { if (typeof window.roamCount === 'function') window.roamCount(name); } catch (e) {} }
  // The visitor's progress after a change: book_trip_complete once, when every step is done or skipped and one is done.
  function t3BookAfter(steps){
    var all = steps.length && steps.every(function(x, n){ return !!bookState.st[n]; });
    var any = steps.some(function(x, n){ return bookState.st[n] === 'done'; });
    if (all && any && !bookState.completed) { bookState.completed = true; t3BookCount('book_trip_complete', steps.length); }
    t3BookSave();
  }
  document.addEventListener('visibilitychange', function(){
    if (document.visibilityState === 'visible' && bookState.awaiting) { bookState.awaiting = false; t3BookSave(); t3BookRerender('.t3-book-next, .t3-book-done'); }
  });
  resultEl.addEventListener('click', function(e){
    // Booking taps are counted like the stay pages' Check rates (stay_click) and the venue pages' Book (booking).
    var bk = e.target.closest && e.target.closest('.t3-stay a[data-track]');
    if (bk) {
      var kind = bk.getAttribute('data-track'), vid = Number(bk.getAttribute(kind === 'stay_click' ? 'data-stay-id' : 'data-venue-id'));
      if (vid) {
        var p = { venue_id: vid, surface: 'trip_planner', link_type: kind };
        if (kind === 'stay_click') { p.venue_category = 'stay'; p.stay_link = bk.getAttribute('data-link') || ''; }
        track('outbound_click', p);
        track('page_click', { venue_id: vid, click_key: kind });
      } else if (bk.getAttribute('data-link') === 'fever') track('outbound_click', { event_id: Number(bk.getAttribute('data-event-id')) || 0, surface: 'trip_planner', link_type: 'fever' });
      if (bk.hasAttribute('data-t3-live')) { if (t3LiveOpen(bk)) e.preventDefault(); return; }
      // A step of "Book my trip": the tab opens (the link's own target, one per tap); the box moves on to the next one.
      var n = bk.hasAttribute('data-t3-step') ? Number(bk.getAttribute('data-t3-step')) : -1, steps = t3BookSteps();
      if (n >= 0 && n < steps.length) {
        if (!bookState.started) { bookState.started = true; t3BookCount('book_trip_start', steps.length); }
        bookState.st[n] = 'done'; bookState.last = n; bookState.awaiting = true;
        t3BookAfter(steps);
        setTimeout(function(){ t3BookRerender(); }, 0);
      }
      return;
    }
    var est = e.target.closest && e.target.closest('[data-t3-est]');
    if (est) { var m = document.getElementById('t3BookEst'); if (m) { m.hidden = !m.hidden; est.setAttribute('aria-expanded', m.hidden ? 'false' : 'true'); } return; }
    var act = e.target.closest && e.target.closest('[data-t3-bk-skip],[data-t3-bk-mark],[data-t3-bk-undo],[data-t3-bk-toggle],[data-t3-bk-restart]');
    if (act) {
      var all = t3BookSteps();
      if (act.hasAttribute('data-t3-bk-restart')) { bookState = { st: {}, last: null, started: false, completed: false }; t3BookSave(); t3BookRerender('.t3-book-main'); return; }
      if (!bookState.started) { bookState.started = true; t3BookCount('book_trip_start', all.length); }
      var i;
      if (act.hasAttribute('data-t3-bk-skip')) { i = Number(act.getAttribute('data-t3-bk-skip')); bookState.st[i] = 'skipped'; bookState.last = null; }
      else if (act.hasAttribute('data-t3-bk-mark')) { i = Number(act.getAttribute('data-t3-bk-mark')); bookState.st[i] = 'done'; bookState.last = null; }
      else if (act.hasAttribute('data-t3-bk-undo')) { i = Number(act.getAttribute('data-t3-bk-undo')); delete bookState.st[i]; bookState.last = null; bookState.completed = false; }
      else { i = Number(act.getAttribute('data-t3-bk-toggle')); if (bookState.st[i] === 'done') { delete bookState.st[i]; bookState.completed = false; } else bookState.st[i] = 'done'; bookState.last = null; }
      t3BookAfter(all);
      t3BookRerender(act.hasAttribute('data-t3-bk-toggle') ? '[data-t3-bk-toggle="' + i + '"]' : '.t3-book-next, .t3-book-done');
      return;
    }
    var ch = e.target.closest && e.target.closest('[data-t3-stay-change]');
    if (ch) { var list = document.getElementById('t3StayAlts'); if (list) { list.hidden = !list.hidden; ch.setAttribute('aria-expanded', list.hidden ? 'false' : 'true'); } return; }
    var pick = e.target.closest && e.target.closest('[data-t3-stay-choose]');
    if (!pick) return;
    stayChoice = Number(pick.getAttribute('data-t3-stay-choose'));
    var card = resultEl.querySelector('[data-t3-stay]');
    if (card) { card.outerHTML = t3StayCardHtml(); var head = document.getElementById('t3StayHead'); if (head) { head.setAttribute('tabindex', '-1'); head.focus(); } }
  });
`;

// Viator suggestions (2026-11-20, viator.js), only when the stays box is on AND Viator is set up (d.viator): the stays
// script with four small hooks (Viator steps join "Book my trip" only after "Add to trip"; the commission line shows
// with any Viator link; a Viator step counts as a booking tap), plus the cards. The cards load from /api/trip/viator
// after the plan, so the page source never holds Viator content. Without d.viator the page is exactly as before.
const T3_VIATOR_STYLES = `<style>
  .t3-vt { margin: 14px 0 0; padding: 12px 0 0; border-top: 1px solid rgba(27,43,58,0.12); }
  .t3-vt h4 { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 10px; margin: 0 0 8px; font-size: 0.95rem; color: var(--ref-navy); }
  .t3-vt-by { font-size: 0.72rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; color: rgba(27,43,58,0.6); }
  .t3-vt-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
  .t3-vt-card { display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 12px; align-items: start; }
  .t3-vt-ph { position: relative; margin: 0; }
  .t3-vt-ph img { width: 96px; height: 72px; object-fit: cover; border-radius: 10px; display: block; background: rgba(27,43,58,0.08); }
  .t3-vt-ph figcaption { margin: 2px 0 0; font-size: 0.66rem; color: rgba(27,43,58,0.6); }
  .t3-vt-title { margin: 0; font-weight: 800; font-size: 0.92rem; line-height: 1.3; color: var(--ref-navy); }
  .t3-vt-meta { margin: 2px 0 0; font-size: 0.8rem; font-weight: 700; color: rgba(27,43,58,0.72); }
  .t3-vt-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; margin-top: 4px; }
  .t3-vt-acts a { display: inline-flex; align-items: center; min-height: 44px; font-weight: 800; font-size: 0.86rem; color: var(--ref-navy); }
  .t3-vt-add[aria-pressed="true"] { text-decoration: none; }
  .t3-vt-alone h3 { margin-bottom: 8px; }
  .t3-vt-alone .t3-vt { margin: 0; padding: 0; border: 0; }
</style>`;
function t3ViatorStaySrc(staySrc) {
  const swap = (from, to) => { if (!staySrc.includes(from)) throw new Error(`viator hook not found: ${from.slice(0, 60)}`); staySrc = staySrc.replace(from, to); };
  swap("var steps = (s.bookingSteps || d.w.bookingSteps || []).filter(function(x){ return x && t3StayExt(x.url); });",
    "var steps = (s.bookingSteps || d.w.bookingSteps || []).filter(function(x){ return x && t3StayExt(x.url); }).concat(t3ViatorSteps());");
  swap("var key = t3BookKeyFor(s, d.w, steps);", "var key = t3BookKeyFor(s, d.w, steps.filter(function(x){ return x.kind !== 'viator'; }));");
  swap("return d ? (d.chosen.bookingSteps || d.w.bookingSteps || []).filter(function(x){ return x && t3StayExt(x.url); }) : []; }",
    "return d ? (d.chosen.bookingSteps || d.w.bookingSteps || []).filter(function(x){ return x && t3StayExt(x.url); }).concat(t3ViatorSteps()) : []; }");
  // A Viator suggestion step, and a listed venue that books through Viator (its approved match): data-link="viator".
  swap("var track = step.kind === 'stay' ?", "var track = step.kind === 'viator' ? ' data-track=\"booking\" data-link=\"viator\" data-viator-code=\"' + esc(step.id) + '\"' : step.link === 'viator' ? ' data-track=\"booking\" data-link=\"viator\" data-venue-id=\"' + esc(step.id) + '\"' : step.kind === 'stay' ?");
  swap("(s.kind === 'venue' ? ' · ' + s.name : '')", "(s.kind !== 'stay' ? ' · ' + s.name : '')");
  swap("var aff = (s.bookingLinks || [])", "var aff = t3ViatorShown() || (s.bookingLinks || [])");
  swap("return html + t3StayDisclosureHtml(s, steps, fr) + '</section>';", "return html + t3ViatorBlockHtml(fr, true) + t3StayDisclosureHtml(s, steps, fr) + '</section>';");
  return staySrc;
}
function t3ViatorClientSrc(d) {
  return `
  var T3_VT = ${JSON.stringify(require('./viator').TEXT)};
  var T3_VT_QS = ${JSON.stringify(d.stays === 'preview' ? '&stays=1' : '')};` + String.raw`
  var vtState = { key: '', cards: null, loading: false };
  function t3ViatorHint(){ var p = state.last; return p && p.viator && p.viator.interests && p.viator.interests.length ? p.viator : null; }
  function t3VtText(k, fr){ return (T3_VT[k] || {})[fr ? 'fr' : 'en'] || ''; }
  // The cards for this plan and language: null while they load (nothing shows), [] when Viator has none.
  function t3ViatorCards(){
    var h = t3ViatorHint();
    if (!h) return null;
    var fr = lang() === 'fr';
    var key = h.interests.map(function(x){ return x.key; }).join(',') + '|' + (h.region || '') + '|' + (fr ? 'fr' : 'en');
    if (vtState.key === key) return vtState.cards;
    vtState = { key: key, cards: null, loading: true };
    fetch('/api/trip/viator?i=' + encodeURIComponent(key.split('|')[0]) + '&r=' + encodeURIComponent(h.region || '') + '&lang=' + (fr ? 'fr' : 'en') + T3_VT_QS, { headers: { Accept: 'application/json' } })
      .then(function(r){ return r.ok ? r.json() : { cards: [] }; })
      .catch(function(){ return { cards: [] }; })
      .then(function(j){
        if (vtState.key !== key) return;
        vtState.loading = false;
        vtState.cards = (j && Array.isArray(j.cards) ? j.cards : []).filter(function(c){ return c && c.code && t3StayExt(c.url); }).slice(0, 2);
        t3ViatorRefresh();
      });
    return null;
  }
  function t3ViatorShown(){ var c = vtState.cards; return !!(c && c.length && t3ViatorHint()) || t3ViatorSteps().length > 0; }
  // Viator steps join "Book my trip" only when the visitor taps "Add to trip" (kept with that plan's progress).
  function t3ViatorAdded(){ return bookState && Array.isArray(bookState.vt) ? bookState.vt : []; }
  function t3ViatorSteps(){
    return t3ViatorAdded().filter(function(x){ return x && x.id && t3StayExt(x.url); }).map(function(x){
      return { kind: 'viator', id: x.id, name: x.name, label: t3VtText('book', false), labelFr: t3VtText('book', true), url: x.url, affiliate: true, rel: 'sponsored nofollow noopener', link: 'viator' };
    });
  }
  function t3VtDuration(d, fr){
    if (!d || !d.from) return '';
    var f = function(m){ var h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + (fr ? '' : ' min') : '') : r + ' min'; };
    return d.to && d.to !== d.from ? (d.from % 60 || d.to % 60 ? f(d.from) + '–' + f(d.to) : (d.from / 60) + '–' + (d.to / 60) + ' h') : f(d.from);
  }
  function t3VtCardHtml(c, fr, canAdd){
    var meta = [];
    if (c.rating) meta.push('★ ' + (fr ? String(c.rating).replace('.', ',') : c.rating) + (c.reviews ? ' (' + c.reviews + ')' : ''));
    if (c.fromPrice && c.currency === 'CAD') meta.push(t3VtText('from', fr) + ' ' + cad(c.fromPrice * 100));
    var dur = t3VtDuration(c.duration, fr); if (dur) meta.push(dur);
    var added = t3ViatorAdded().some(function(x){ return x.id === c.code; });
    var ph = c.photo && t3StayExt(c.photo.url) ? '<figure class="t3-vt-ph"><img src="' + esc(c.photo.url) + '" alt="" loading="lazy" width="96" height="72"><figcaption>' + esc(t3VtText('photo', fr)) + '</figcaption></figure>' : '<span></span>';
    return '<li class="t3-vt-card" data-t3-vt-code="' + esc(c.code) + '">' + ph + '<div><p class="t3-vt-title">' + esc(c.title) + '</p>' + (meta.length ? '<p class="t3-vt-meta">' + esc(meta.join(' · ')) + '</p>' : '')
      + '<div class="t3-vt-acts"><a ' + hrefAttr(c.url) + ' target="_blank" rel="sponsored nofollow noopener" data-track="booking" data-link="viator" data-viator-code="' + esc(c.code) + '">' + esc(t3VtText('seeOn', fr)) + ' <span aria-hidden="true">↗</span></a>'
      + (canAdd ? '<button type="button" class="t3-book-link t3-vt-add" data-t3-vt-add="' + esc(c.code) + '" aria-pressed="' + (added ? 'true' : 'false') + '">' + esc(added ? '✓ ' + t3VtText('added', fr) : t3VtText('add', fr)) + '</button>' : '') + '</div></div></li>';
  }
  // inBox: inside "Book your trip" (with Add to trip); else on its own under the plan's summary (no box to add to).
  function t3ViatorBlockHtml(fr, inBox){
    var cards = t3ViatorCards();
    if (!cards || !cards.length) return '<div data-t3-viator hidden></div>';
    return '<div class="t3-vt" data-t3-viator><h4><span>' + esc(t3VtText('heading', fr)) + '</span><span class="t3-vt-by">' + esc(t3VtText('powered', fr)) + '</span></h4><ul class="t3-vt-list">'
      + cards.map(function(c){ return t3VtCardHtml(c, fr, inBox); }).join('') + '</ul><p class="t3-book-note">' + esc(t3VtText('priceNote', fr)) + '</p></div>';
  }
  function t3ViatorAloneHtml(){
    if (!t3ViatorHint()) return '';
    var fr = lang() === 'fr', inner = t3ViatorBlockHtml(fr, false);
    if (!/class="t3-vt"/.test(inner)) return '<section class="t3-stay t3-vt-alone" data-t3-vt-alone hidden>' + inner + '</section>';
    return '<section class="t3-stay t3-vt-alone" data-t3-vt-alone aria-labelledby="t3VtHead"><h3 id="t3VtHead">' + esc(t3VtText('heading', fr)) + '</h3>' + inner.replace(/<h4>[\s\S]*?<\/h4>/, '<p class="t3-vt-by">' + esc(t3VtText('powered', fr)) + '</p>')
      + '<p class="t3-stay-disclosure" data-stay-disclosure>' + esc(fr ? T3_STAY_DISCLOSURE.fr : T3_STAY_DISCLOSURE.en) + '</p></section>';
  }
  function t3ViatorRefresh(){
    if (resultEl.querySelector('[data-t3-stay]')) { t3BookRerender(); return; }
    var alone = resultEl.querySelector('[data-t3-vt-alone]');
    if (alone) alone.outerHTML = t3ViatorAloneHtml();
  }
  resultEl.addEventListener('click', function(e){
    var a = e.target.closest && e.target.closest('a[data-link="viator"]');
    // A listed venue's own step (data-venue-id) is counted by the box's handler; a suggestion card here.
    if (a) { if (!a.hasAttribute('data-venue-id')) track('outbound_click', { surface: 'trip_planner', link_type: 'booking', link: 'viator', viator_product: a.getAttribute('data-viator-code') || '' }); return; }
    var add = e.target.closest && e.target.closest('[data-t3-vt-add]');
    if (!add) return;
    var code = add.getAttribute('data-t3-vt-add'), list = t3ViatorAdded().slice(), at = -1;
    list.forEach(function(x, n){ if (x.id === code) at = n; });
    var base = t3BookSteps().length - t3ViatorSteps().length;
    if (at >= 0) {
      // Taking one out: the later Viator steps move up, so their marks go with them.
      for (var n = base + at; n < base + list.length; n++) { if (bookState.st[n + 1] !== undefined) bookState.st[n] = bookState.st[n + 1]; else delete bookState.st[n]; }
      list.splice(at, 1);
    } else {
      var c = (vtState.cards || []).filter(function(x){ return x.code === code; })[0];
      if (!c) return;
      list.push({ id: c.code, name: c.title, url: c.url });
      track('viator_add_to_trip', { surface: 'trip_planner', viator_product: c.code });
    }
    bookState.vt = list;
    t3BookSave();
    t3BookRerender('[data-t3-vt-add="' + code.replace(/"/g, '') + '"]');
  });
`;
}

function renderBody(d) {
  const esc = d.esc;
  // data-i18n: /scripts/app.js shows these in the visitor's language (the
  // tripv3.* keys); the English below is the same text it shows in English.
  const chips = T3_EXAMPLES.map((e, i) => `<button type="button" class="t3-example" data-t3-example data-i18n="tripv3.example${i + 1}">${esc(e)}</button>`).join('\n          ');
  // Speed pass 6 (2026-10-19): the hero is a dimmed backdrop (opacity 0.55) behind the composer, yet every phone
  // took the 1600px file (127 KB). Phones get an 800px copy, wider screens a 1200px one where it is enough.
  const body = `<main class="t3${d.v4 ? ' t3-v4' : ''}" id="tripV3">
  <section class="t3-hero" aria-labelledby="t3Title">
    <picture><source media="(max-width: 640px)" srcset="/images/trip-v3/hero-w800.webp"><img class="t3-hero-img" src="/images/trip-v3/hero.webp" width="1600" height="656" srcset="/images/trip-v3/hero-w1200.webp 1200w, /images/trip-v3/hero.webp 1600w" sizes="100vw" alt="" fetchpriority="high"></picture>
    <div class="t3-hero-scrim"></div>
    <div class="t3-wrap t3-hero-inner">
      <nav class="t3-crumb" aria-label="Breadcrumb"><a href="/" data-i18n="tripv3.crumbHome">Home</a> &rsaquo; <span data-i18n="tripv3.name">Build My Trip</span></nav>
      <p class="t3-eyebrow" data-i18n="tripv3.name">Build My Trip</p>
      <h1 class="t3-title" id="t3Title"><span class="t3-en">${SITE_PAGE.title}</span><span class="t3-fr" lang="fr">${SITE_PAGE.titleFr}</span></h1>
      <p class="t3-lead"><span class="t3-en">Tell us where you’re going, for how long, and what you’d like to do.</span><span class="t3-fr" lang="fr">Indiquez votre destination, la durée du voyage et ce que vous aimeriez faire.</span></p>
      <form class="t3-composer" id="t3Form" novalidate>
        <label class="t3-sr" for="t3Input" data-i18n="tripv3.inputLabel">Describe the trip you want</label>
        <textarea id="t3Input" rows="3" maxlength="500" placeholder="${SITE_PAGE.placeholder}" data-i18n-placeholder="tripv3.placeholder"></textarea>
${d.stays ? t3StayInputsHtml() + (d.viator ? T3_VIATOR_STYLES + '\n' : '') : ''}        <div class="t3-composer-foot">
          <span class="t3-hint"><span class="t3-en">Get a day-by-day plan you can edit, save, and share.</span><span class="t3-fr" lang="fr">Obtenez un plan jour par jour à modifier, à enregistrer et à partager.</span></span>
          <button type="submit" class="t3-submit" id="t3Submit"><span data-i18n="tripv3.submit">Plan my trip</span> <span aria-hidden="true">&rarr;</span></button>
        </div>
      </form>
      <div class="t3-examples">
        <span class="t3-examples-label" id="t3ExamplesLabel"><span class="t3-en">Try an example</span><span class="t3-fr" lang="fr">Essayez un exemple</span></span>
          ${chips}
      </div>
      <div class="t3-editbar" id="t3EditBar" hidden>
        <p class="t3-editbar-text"><span class="t3-editbar-label" id="t3EditLabel">Your request</span> <span id="t3EditText"></span></p>
        <button type="button" class="t3-editbar-btn" id="t3EditBtn" aria-controls="t3Form">Edit request</button>
      </div>
      <p class="t3-status" id="t3Status" role="status" aria-live="polite"></p>
    </div>
  </section>
  <details class="t3-wrap t3-how" id="t3How">
    <summary><span class="t3-en">How it works</span><span class="t3-fr" lang="fr">Comment ça marche</span></summary>
    <p><span class="t3-en">Describe your trip or choose an example. Then swap or remove stops, save your trip, and share the plan with your group.</span><span class="t3-fr" lang="fr">Décrivez votre voyage ou choisissez un exemple. Remplacez ou retirez des arrêts, enregistrez le voyage et partagez le plan avec votre groupe.</span></p>
    ${t3SampleCardHtml(d)}
  </details>
  <section class="t3-wrap t3-result" id="t3Result" hidden aria-labelledby="t3Headline"></section>
  ${t3AboutHtml(d)}
</main>`;
  return d.v4 && d.chat ? START_PAGE.renderStart(body,d) : body;
}

function renderScript(d) {
  return `<script>
(function(){
  'use strict';
  var form = document.getElementById('t3Form');
  if (!form) return;
  var input = document.getElementById('t3Input');
  var submitBtn = document.getElementById('t3Submit');
  var statusEl = document.getElementById('t3Status');
  var resultEl = document.getElementById('t3Result');
  var howEl = document.getElementById('t3How');
  var REGIONS = ${JSON.stringify(d.regions)};
  var REGION_SLUGS = REGIONS.map(function(r){ return r.slug; });
  var REGION_IMAGES = ${JSON.stringify(d.regionImages)};
  // Day headers that show a pre-rendered map instead of a photograph: { slug: { group: { key, label }, assets: { desktop, narrow } } } (see tripV3MapHeaders in server.js).
  var MAP_HEADERS = ${JSON.stringify(d.mapHeaders || {})};
  var TRIP_MAX_STOPS = 30; // My Trip's own limit (MAX_STOPS in /scripts/app.js; 30 since 2026-10-18)
  var SITE_PAGE = ${JSON.stringify(SITE_PAGE)};
  ${CLIENT_HELPERS_SRC}
  ${t3EditLosesMatch.toString()}
  ${t3FrenchHref.toString()}
  ${t3PlanNextSteps.toString()}
  ${t3TimingChecklist.toString()}
  ${t3TimelineRows.toString()}
  // Fix (2026-10-19): the French helpers below read these lookups, so ship them with the functions (a season or month crashed /fr/trip).
  var FR_MONTHS_BY_EN = ${JSON.stringify(FR_MONTHS_BY_EN)};
  var FR_SEASON_WORDS = ${JSON.stringify(FR_SEASON_WORDS)};
  // Sport test 1 (2026-11-20): each sport kind's own booking note in French.
  var SPORT_BOOK_NOTES_FR = new Map(${JSON.stringify([...SPORT_BOOK_NOTES_FR])});
  // Round 15c: the French Ideas heading (t3FrenchText calls it) and its lookups.
  var FR_HEADING_NAMES = ${JSON.stringify(FR_HEADING_NAMES)};
  var FR_HEADING_DAYS = ${JSON.stringify(FR_HEADING_DAYS)};
  var FR_HEADING_PARTS = ${JSON.stringify(FR_HEADING_PARTS)};
  var FR_HEADING_OCCASIONS = ${JSON.stringify(FR_HEADING_OCCASIONS)};
  var FR_HEADING_WHEN_RE = ${JSON.stringify(FR_HEADING_WHEN_RE)};
  ${frHeadingWhen.toString()}
  ${frHeadingWhere.toString()}
  ${t3FrenchHeading.toString()}
  // Distillery test 2 (2026-11-13): the plan's summary sentence in French (t3FrenchHeading falls back to it).
  ${t3FrenchHeadingCore.toString()}
  ${t3FrenchSummary.toString()}
  ${frSummaryItems.toString()}
  ${frSummaryList.toString()}
  ${frSummaryAround.toString()}
  ${frOccasionNoun.toString()}
  var FR_SITE = ${JSON.stringify(FR_SITE)};
  ${frSiteIn.toString()}
  ${frSiteOut.toString()}
  ${t3FrenchTextCore.toString()}
  ${t3FrenchText.toString()}
  ${t3FrenchEvent.toString()}
  // Round 8: the written French summary and its lookup ship with t3FrenchPlan, which calls them.
  var FR_STOP_NOUN = ${JSON.stringify(FR_STOP_NOUN)};
  ${t3FrenchStopText.toString()}
  ${t3FrenchStory.toString()}
  ${t3FrenchPlan.toString()}
  var state = { text: '', seed: 0, overrides: {}, locks: {}, exclude: [], removed: {}, last: null, lastReq: null };
  var renderedVenueCardAnchors = {};
  var V4 = ${d.v4 ? 'true' : 'false'}, V4_PREVIEW = ${d.v4 === 'preview' ? 'true' : 'false'};
  // The travel agent chat preview (/trip?chat=1) keeps chat=1 in the address bar, so a reload or a shared link keeps it.
  function t3ChatUrl(u){ return ${d.v4 && d.chat === 'preview' ? "u + (u.indexOf('?') === -1 ? '?' : '&') + 'chat=1'" : 'u'}; }
${d.stays ? ((d.v4 ? V4_PAGE.v4StaySrc : (x) => x)(d.viator ? t3ViatorStaySrc(T3_STAY_CLIENT_SRC) : T3_STAY_CLIENT_SRC) + (d.viator ? t3ViatorClientSrc(d) : '')) : ''}${d.v4 ? V4_PAGE.V4_CLIENT_SRC : ''}${d.v4 && d.chat ? CHAT_PAGE.chatClientSrc(d) + WORKSPACE_PAGE.WORKSPACE_CLIENT_SRC : ''}
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // Crawlable links (2026-10-19, round 8): link markup glued together in this script as a quoted href attribute
  // around esc(url) read to crawlers that scan the page's HTML as links to the code itself (fake 404s). The
  // attribute is joined from parts instead, so the script holds no href="..." text.
  function hrefAttr(u){ return ['href', '"' + esc(u) + '"'].join('='); }
  function safeUrl(u){ return typeof u === 'string' && u.charAt(0) === '/' && u.charAt(1) !== '/' ? u : null; }
  // Round 9 (2026-10-19): a place's or event's own page in the plan's language (/fr page on /fr/trip when it has one).
  function placeUrl(o){ return o ? safeUrl((lang() === 'fr' && o.urlFr) || o.url) : null; }
  function setStatus(text, mode){ statusEl.textContent = text || ''; statusEl.className = 't3-status' + (mode ? ' is-' + mode : ''); }
  // Interface text in the visitor's language (2026-10-04): the tripv3.* keys
  // of /scripts/app.js, through its t() and getCurrentLang(). In English every
  // string is the page's original text. Labels the planner sends (badges,
  // types, parts of the day, who is coming, the occasion) keep the planner's
  // own English and are only replaced in French; the plan's sentences
  // (headline, reasons, notes) are shown as the planner wrote them.
  function lang(){ return typeof getCurrentLang === 'function' ? getCurrentLang() : 'en'; }
  function t3LooksFrench(text){
    var words = String(text).toLowerCase().match(/[a-zàâçéèêëîïôûùüÿœ']+/g) || [];
    var fr = { une:1, un:1, avec:1, et:1, pour:1, mon:1, ma:1, mes:1, nous:1, des:1, du:1, le:1, la:1, les:1, 'à':1, jours:1, 'journée':1, souper:1, 'dîner':1, 'déjeuner':1, 'randonnée':1, vignoble:1, vignobles:1, plage:1, plages:1, enfants:1, chien:1, semaine:1, fin:1, bon:1, bonne:1, sur:1, dans:1, voyage:1, 'café':1, 'cafés':1, restaurant:0 };
    var en = { the:1, and:1, with:1, for:1, a:1, in:1, my:1, our:1, we:1, day:1, days:1, weekend:1, to:1, of:1 };
    var f = 0, e = 0;
    words.forEach(function(w){ if (fr[w]) f++; if (en[w]) e++; });
    return f >= 2 && f > e;
  }
  function tx(key, vars){
    var s = typeof t === 'function' ? t(key) : key;
    if (vars) Object.keys(vars).forEach(function(k){ s = s.split('{' + k + '}').join(String(vars[k])); });
    return s;
  }
  function frLabel(key, english){ if (lang() !== 'fr') return english; var s = tx(key); return s === key ? english : s; }
  function num(n){ return lang() === 'fr' ? String(n).replace('.', ',') : String(n); }
  // Strings for the map day header (new; kept here so the shared dictionary in app.js stays untouched).
  var DH_TEXT = { en: { stop1: '1 stop', stopN: '{n} stops', osm: '\u00a9 OpenStreetMap contributors', geo: ${JSON.stringify(SITE_PAGE.mapCredit.en)} }, fr: { stop1: '1 arr\u00eat', stopN: '{n} arr\u00eats', osm: '\u00a9 contributeurs OpenStreetMap', geo: ${JSON.stringify(SITE_PAGE.mapCredit.fr)} } };
  function dh(key, vars){
    var s = (DH_TEXT[lang()] || DH_TEXT.en)[key] || DH_TEXT.en[key] || key;
    if (vars) Object.keys(vars).forEach(function(k){ s = s.split('{' + k + '}').join(String(vars[k])); });
    return s;
  }
  function kmText(km){
    if (km === null || km === undefined) return null;
    return km < 1 ? tx('tripv3.kmUnder') : tx('tripv3.kmAbout', { n: num(km < 10 ? Math.round(km * 10) / 10 : Math.round(km)) });
  }

  // ---- analytics: the same events and fixed parameters as the V2 view, plus
  // the Stage 5A (F12) V3 events: trip_plan_edit (keep / unkeep / remove /
  // undo), trip_plan_share, outbound_click for "Map this day", and the
  // 'shared_link' request type / 'invalid_share' error. Fixed values only --
  // never the request text, a venue name or a venue id. ----
  function track(name, params){ if (window.trackEvent) window.trackEvent(name, params); }
  function planFacts(p){
    var regions = ((p && p.intent && p.intent.regions) || []).filter(function(r){ return REGION_SLUGS.indexOf(r) !== -1; });
    return {
      plan_kind: (p && /^[a-z_]{1,24}$/.test(p.kind)) ? p.kind : 'unknown',
      region: regions.length === 1 ? regions[0] : (regions.length ? 'multiple' : 'none'),
      day_count: (p && p.days) ? p.days.length : 0,
    };
  }

  // ---- request ----
  // The planner's conflict messages, in French on /fr/trip (2026-10-19).
  function errorText(msg){
    if (lang() !== 'fr') return msg;
    var m = /^A locked stop cannot be kept: (.+) on day ([0-9]+) no longer fits this plan[.] Unlock it, or change the request[.]$/.exec(msg || '');
    // Cocktail test 2 (2026-11-13): the date conflicts ("The calendar date conflicts with the named weekday…") too.
    return m ? 'Un arrêt conservé ne peut pas être gardé : ' + m[1] + ' (jour ' + m[2] + ') ne convient plus à ce plan. Libérez-le ou modifiez la demande.' : t3FrenchText(msg);
  }
  function request(extra, opts){
    opts = opts || {};
    var body = { text: state.text, seed: state.seed, excludeVenueIds: state.exclude.slice(-200) };
    var o = state.overrides, ov = {};
    ['days', 'pace', 'baseRegion', 'budgetMode', 'durationMinutes', 'startDate', 'startMinutes', 'dayStartMinutes', 'shortWalkVenueIds', 'eventId'].forEach(function(k){ if (o[k] !== undefined) ov[k] = o[k]; });
    if (Object.keys(ov).length) body.overrides = ov;
    for (var k in extra) body[k] = extra[k];${d.stays ? "\n    var stayIn = t3StayInput(); if (stayIn) body.stay = stayIn;" : ''}
    var requestType = opts.requestType || 'initial';
    var trigger = opts.trigger || null;
    setStatus(tx('tripv3.planning'), 'loading');
    submitBtn.disabled = true;
    resultEl.setAttribute('aria-busy', 'true');
    if (trigger) { trigger.disabled = true; trigger.setAttribute('aria-busy', 'true'); }
    clearEditError();
    function done(){ submitBtn.disabled = false; resultEl.removeAttribute('aria-busy'); if (trigger) { trigger.disabled = false; trigger.removeAttribute('aria-busy'); } }
    return fetch('/api/trip/plan${[d.stays === 'preview' ? 'stays=1' : '', d.v4 ? 'v=4' : ''].filter(Boolean).join('&').replace(/^(?=.)/, '?')}', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function(r){ return r.json().then(function(j){ return { ok: r.ok, status: r.status, j: j }; }); })
      .then(function(res){
        done();
        if (['replace','regenerate','regenerate_day'].indexOf(requestType)!==-1 && t3EditLosesMatch(state.last,res.j)) {
          var message=document.documentElement.lang==='fr' ? 'Aucune nouvelle combinaison ne conserve toutes vos activités. Votre itinéraire actuel est conservé.' : 'No new combination keeps all your matched activities. Your current itinerary has been kept.';
          state.exclude=(state.lastReq && state.lastReq.exclude || []).slice();
          res={ok:false,status:res.status,incomplete:true,j:{error:message}};
        }
        if (!res.ok) {
          // A failed edit leaves the plan as it was (2026-10-19): the stop it tried to swap out is not excluded from
          // the next Swap, which would otherwise fail on the same kept stop, and so on for every other Swap.
          if (['replace','regenerate','regenerate_day'].indexOf(requestType) !== -1 && state.lastReq) state.exclude = (state.lastReq.exclude || []).slice();
          // Round 11 (2026-10-20): one status message at a time -- the last Swap's "Swapped ..." line goes when this fails.
          var planStatus = document.getElementById('t3PlanStatus'); if (planStatus) planStatus.textContent = '';
          setStatus(res.j && res.j.error ? errorText(res.j.error) : tx('tripv3.error'), 'error');
          showEditError(trigger, statusEl.textContent);
          track('trip_plan_error', { request_type: requestType, error_type: res.incomplete ? 'incomplete_edit' : 'response', http_status: res.status });
          return;
        }
        setStatus('');
        // Swap with nothing else to offer (round 7): the stop is kept, so it is not excluded from later plans.
        if (res.j && res.j.swapKept) state.exclude = state.exclude.filter(function(x){ return x !== res.j.swapKept.id; });
        state.last = res.j;
        state.lastReq = { seed: body.seed, overrides: body.overrides || {}, exclude: body.excludeVenueIds, pinned: body.pinned || null, avoid: body.avoidVenueIds || [] };
        state.removed = {};
        // A shared link's removed stops (rm=): removed again, exactly as the
        // sender left them, and skipped by any later regenerate.
        (opts.removedKeys || []).forEach(function(key){
          var rs = stopAt(key);
          if (!rs) return;
          state.removed[key] = rs.venue.id;
          if (state.exclude.indexOf(rs.venue.id) === -1) state.exclude.push(rs.venue.id);
        });
        // Kept stops the planner could not keep are no longer kept.
        Object.keys(state.locks).forEach(function(key){ if (!stopAt(key) || stopAt(key).venue.id !== state.locks[key]) delete state.locks[key]; });
        render(opts.focus !== false);
        syncUrl();
        var facts = planFacts(res.j);
        facts.request_type = requestType;
        facts.stop_count = planStopButtons().length;
        // The plan's pace (Stage 5H analytics): one of the planner's three fixed values, never text.
        var pace = res.j && res.j.understood && res.j.understood.pace;
        if (pace === 'relaxed' || pace === 'standard' || pace === 'packed') facts.pace = pace;
        track('trip_plan_complete', facts);
      })
      .catch(function(err){
        done();
        setStatus(tx('tripv3.error'), 'error');
        showEditError(trigger, statusEl.textContent);
        // Round 8: a failure here (often a bug while drawing the plan, not the network) was silent; the console and
        // the event now say what it was. error_detail is the error's name and message (code text, never the request).
        var detail = '';
        try { detail = String(err && err.name ? err.name + ': ' + err.message : err).slice(0, 100); if (window.console && console.error) console.error('[trip] plan failed:', err); } catch (e) {}
        track('trip_plan_error', { request_type: requestType, error_type: 'exception', error_detail: detail });
      });
  }
  // An edit that fails (Swap, Regenerate day, a changed setting, ...) is also
  // shown next to the control that made it: on a phone the hero's status line
  // is far above the plan. The same message; the plan on screen is unchanged,
  // so the note stays until the next request or render. Not a live region --
  // the hero's status line already announces it.
  function clearEditError(){ Array.prototype.forEach.call(resultEl.querySelectorAll('.t3-edit-error'), function(el){ el.parentNode.removeChild(el); }); }
  function showEditError(trigger, text){
    if (!trigger || !text || !resultEl.contains(trigger)) return;
    var host = trigger.closest('.v4-row, .t3-day-head, .t3-actions, .t3-removed, .t3-chips, .t3-plan-actions') || trigger;
    var note = document.createElement('p');
    note.className = 't3-edit-error';
    note.textContent = text;
    host.parentNode.insertBefore(note, host.nextSibling);
    try { note.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
  }
  // The address bar always holds the link to the plan on screen (replaceState:
  // no extra history entries, so Back leaves the page as before). It is built
  // from the request that produced that plan -- not from a later request that
  // failed -- plus the visitor's kept and removed stops.
  function syncUrl(){
    var r = state.lastReq;
    var s = r ? { text: state.text, seed: r.seed, overrides: r.overrides, locks: state.locks, exclude: r.exclude, pinned: r.pinned, avoid: r.avoid, removed: state.removed }
      : { text: state.text, seed: state.seed, overrides: state.overrides, locks: state.locks, exclude: state.exclude };
    // French (2026-10-18): a plan made on /fr/trip keeps its French address, so a reload or a shared link stays French.
    var base = (location.pathname + '/').indexOf('/fr/') === 0 ? '/fr/trip' : '/trip';
    try { history.replaceState(null, '', t3ChatUrl(base + t3StateToQuery(s)${d.stays === 'preview' && !d.v4 ? " + (t3StateToQuery(s) ? '&' : '?') + 'stays=1'" : ''}${d.v4 ? " + v4UrlExtra(t3StateToQuery(s))" : ''}${d.v4 === 'preview' ? " + (t3StateToQuery(s) || v4UrlExtra('') ? '&' : '?') + 'v=4'" : ''})); } catch (e) {}${d.v4 ? '\n    v4CacheSave();' : ''}
  }

  // ---- plan helpers ----
  function days(){ return (state.last && state.last.days) || []; }
  // The same place on an earlier day of this plan (2026-10-19: a ski trip's resort every day). That copy goes into
  // My Trip as its own stop for this day (data-trip-slot), instead of being dropped as a duplicate.
  function repeatDay(id, day){ return days().some(function(d){ return d.day < day && d.stops.some(function(s){ return s.venue && s.venue.id === id; }); }); }
  function tripKey(b){ var r = b.getAttribute('data-trip-ref'), sl = b.getAttribute('data-trip-slot'); return r ? r + (sl ? '@' + sl : '') : null; }
  function stopAt(key){
    var parts = key.split('-'), d = Number(parts[0]), dp = parts[1];
    var day = days().filter(function(x){ return x.day === d; })[0];
    var s = day && day.stops.filter(function(x){ return x.daypart === dp; })[0];
    return s && s.venue ? s : null;
  }
  function currentPins(exceptKeys){
    var pins = {};
    days().forEach(function(d){ d.stops.forEach(function(s){ var k = d.day + '-' + s.daypart; if (s.venue && !state.removed[k] && (exceptKeys || []).indexOf(k) === -1) pins[k] = s.venue.id; }); });
    return pins;
  }
  // Round 9 (2026-10-19): the start of each shown stop, sent with a Swap so every other stop keeps its time of day.
  function shownTimes(){
    var times = {}, rows = (state.last && state.last.schedule) || [];
    days().forEach(function(d){ d.stops.forEach(function(s){
      if (!s.venue) return;
      for (var i = 0; i < rows.length; i++) { var r = rows[i]; if (r.day === d.day && r.venueId === s.venue.id && typeof r.startMinutes === 'number' && r.startMinutes >= 0 && r.startMinutes < 1440) { times[d.day + '-' + s.daypart] = Math.round(r.startMinutes); break; } }
    }); });
    return times;
  }
  // Round 10 (2026-10-19): a short plan's stops (itinerary or outing), what a Swap sends of them, and their shown starts.
  // Round 10 (2026-10-19): a suggested start as people read it, "11:30 AM" (« 11 h 30 » in French), not "11:30".
  function clockLabel(m){ var h = Math.floor(m / 60) % 24, mm = m % 60; if (lang() === 'fr') return h === 0 && !mm ? 'minuit' : h === 12 && !mm ? 'midi' : h + ' h' + (mm ? ' ' + String(mm).padStart(2, '0') : ''); if (h === 0 && !mm) return 'midnight'; return (h % 12 || 12) + (mm ? ':' + String(mm).padStart(2, '0') : '') + (h < 12 ? ' AM' : ' PM'); }
  function shortStops(){ var p = state.last || {}; return (p.itinerary && p.itinerary.stops) || (p.outing && p.outing.stops) || []; }
  function shortShown(list){
    return list.slice(0, 12).map(function(s){
      var o = { ref: s.kind !== 'event' && s.venue && s.venue.id ? 'venue:' + s.venue.id : s.event && s.event.id ? 'event:' + s.event.id : null };
      if (typeof s.label === 'string') o.label = s.label.slice(0, 60);
      if (typeof s.daypart === 'string' && /^[a-z]{1,12}$/.test(s.daypart)) o.daypart = s.daypart;
      if (typeof s.component === 'number' && s.component >= 0 && s.component < 20) o.component = s.component;
      if (s.gapFill === true) o.gapFill = true;
      if (s.wineryLunch === true) o.wineryLunch = true;
      return o;
    });
  }
  function shortTimes(list){
    var times = {}, rows = (state.last && state.last.schedule) || [];
    list.slice(0, 12).forEach(function(s, i){
      for (var k = 0; k < rows.length; k++) { var r = rows[k]; if (((s.kind !== 'event' && s.venue && r.venueId === s.venue.id) || (s.event && r.eventId === s.event.id)) && typeof r.startMinutes === 'number' && r.startMinutes >= 0 && r.startMinutes < 1440) { times['it-' + i] = Math.round(r.startMinutes); break; } }
    });
    return times;
  }
  // What a Swap did, said and shown: "Swapped Lachi for Poplar Grove" in the status line, a note on the new card and a
  // short highlight; or, when nothing else fits, why the stop stayed.
  function swapFeedback(key, oldName, ns, findBtn){
    var fr = lang() === 'fr';
    // Nothing else fits (round 7): the stop stays, and the visitor is told so rather than seeing nothing happen.
    if (state.last && state.last.swapKept && state.last.swapKept.key === key) {
      var keptMsg = fr ? 'Aucune autre option à proximité ne convient à ce moment de la journée : ' + state.last.swapKept.name + ' reste dans votre plan.' : (state.last.swapNote || ('Nothing else nearby fits here, so ' + state.last.swapKept.name + ' stays in your plan.'));
      announce(keptMsg);
      var kb = findBtn() || resultEl.querySelector('[data-t3-swap-id="' + state.last.swapKept.id + '"]');
      var kc = kb && kb.closest('.t3-card, .v4-stop');
      if (kc) { var kn = document.createElement('p'); kn.className = 't3-swap-note'; kn.textContent = keptMsg; kc.insertBefore(kn, kc.firstChild); try { kb.focus({ preventScroll: true }); } catch (e) {} }
      return;
    }
    if (!ns || !ns.venue || ns.venue.name === oldName) return;
    // Round 11: one full stop after a name that already ends with one ("Whistler Brewing Co." read "Co..").
    var stopped = function(t){ return /[.!?…]$/.test(t) ? t : t + '.'; };
    announce(oldName ? (fr ? stopped(oldName + ' a été remplacé par ' + ns.venue.name) : stopped('Swapped ' + oldName + ' for ' + ns.venue.name)) : (fr ? stopped('Nouvelle suggestion : ' + ns.venue.name) : stopped('New suggestion: ' + ns.venue.name)));
    var nb = findBtn();
    var card = nb && nb.closest('.t3-card, .v4-stop');
    if (card) {
      var note = document.createElement('p');
      note.className = 't3-swap-note';
      note.textContent = oldName ? (fr ? 'Remplace ' + oldName : 'Replaces ' + oldName) : (fr ? 'Nouvelle suggestion' : 'New suggestion');
      card.insertBefore(note, card.firstChild);
      card.classList.add('is-swapped');
      try { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
      try { nb.focus({ preventScroll: true }); } catch (e) {}
      setTimeout(function(){ card.classList.remove('is-swapped'); }, 2400);
    }
  }
  function shownIds(){
    var ids = [], p = state.last || {};
    days().forEach(function(d){ d.stops.forEach(function(s){ if (s.venue) ids.push(s.venue.id); }); });
    ((p.outing && p.outing.stops) || []).forEach(function(s){ if (s.venue) ids.push(s.venue.id); });
    ((p.itinerary && p.itinerary.stops) || []).forEach(function(s){ if (s.kind !== 'event' && s.venue) ids.push(s.venue.id); });
    (p.recommendations || []).forEach(function(s){ if (s.venue) ids.push(s.venue.id); });
    return ids.slice(0, 200);
  }
  function tripQuery(v){ return v.address ? (v.name + ', ' + v.address) : (v.name + ', ' + v.regionLabel + ', ${SITE_PAGE.addressSuffix}'); }
  function nameCounts(){
    var c = {}, p = state.last || {};
    var all = [];
    days().forEach(function(d){ d.stops.forEach(function(s){ if (s.venue) all.push(s.venue); }); });
    ((p.outing && p.outing.stops) || []).forEach(function(s){ if (s.venue) all.push(s.venue); });
    ((p.itinerary && p.itinerary.stops) || []).forEach(function(s){ if (s.venue) all.push(s.venue); });
    all.forEach(function(v){ c[v.name] = (c[v.name] || 0) + 1; });
    return c;
  }

  // ---- whole-trip map (Stage 5G, 2026-10-02) ----
  // One map for the day plan on screen, collapsed until the visitor opens it:
  // Leaflet (cdnjs, pinned by integrity hash) and the OpenStreetMap tiles load
  // only then. The map lives in one element kept outside render(): render()
  // detaches it before rewriting the result and puts it back into the new
  // plan's map slot, so an open map, its chosen day and its Leaflet instance
  // survive every edit -- only the markers and day lines are redrawn. A view
  // only: no analytics, no URL state, no request to Whistler Roam.
  var LEAFLET_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
  var LEAFLET_JS_SRI = 'sha512-puJW3E/qXDqYp9IfhAI54BJEaWIfloJ7JWs7OeD5i6ruC9JZL1gERT1wjtwXFlh7CjE7ZJ+/vcRZRkIYIb6p4g==';
  var LEAFLET_CSS_SRI = 'sha512-h9FcoyWjHcOcmEVkxOfTLnmZFWIH0iZhZT1H2TbOq55xssQGEJHEaIm+PgoUaZbRvQTNTluNOEfb1ZRy6D3BOw==';
  var MAP_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  var MAP_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors';
  var DAY_COLORS = ['#1F5C5C', '#B5452B', '#3B5BA5', '#7B4B94', '#8A6A00', '#2F7A3D', '#A3325A'];
  var tripMap = { box: null, open: false, day: null, leaflet: null, layer: null, data: null };
  var leafletWaiting = null, leafletReady = false;
  function dayColor(day){ return DAY_COLORS[(Number(day) - 1) % DAY_COLORS.length] || DAY_COLORS[0]; }
  function mapBox(){
    if (tripMap.box) return tripMap.box;
    var box = document.createElement('section');
    box.className = 't3-map';
    box.setAttribute('aria-label', tx('tripv3.map.label'));
    box.innerHTML = '<div class="t3-map-bar"><button type="button" class="t3-btn t3-btn-ghost t3-map-toggle" aria-expanded="false" aria-controls="t3MapPanel">' + esc(tx('tripv3.map.show')) + '</button><p class="t3-map-note" hidden></p></div>'
      + '<div class="t3-map-panel" id="t3MapPanel" hidden><div class="t3-map-days" role="group" aria-label="' + esc(tx('tripv3.map.daysLabel')) + '" hidden></div>'
      + '<div class="t3-map-canvas"></div><p class="t3-map-status" role="status" aria-live="polite"></p></div>';
    box.querySelector('.t3-map-toggle').addEventListener('click', function(){ setMapOpen(!tripMap.open); });
    box.querySelector('.t3-map-days').addEventListener('click', function(e){
      var b = e.target.closest ? e.target.closest('[data-t3-map-only]') : null;
      if (!b) return;
      var v = b.getAttribute('data-t3-map-only');
      tripMap.day = v === 'all' ? null : Number(v);
      drawMap(true);
    });
    tripMap.box = box;
    return box;
  }
  function mapStatus(text){ if (tripMap.box) tripMap.box.querySelector('.t3-map-status').textContent = text || ''; }
  function detachMap(){ if (tripMap.box && tripMap.box.parentNode) tripMap.box.parentNode.removeChild(tripMap.box); }
  // After every render(): the map goes into the new plan's slot (day plans
  // with at least one mappable stop only) and is redrawn if it is open.
  function placeMap(){
    var slot = resultEl.querySelector('[data-t3-map-slot]');
    tripMap.data = slot ? t3MapPoints(days(), state.removed) : null;
    if (!slot || !tripMap.data.count) return;
    var box = mapBox();
    slot.appendChild(box);
    var data = tripMap.data;
    if (tripMap.day !== null && !data.days.some(function(d){ return d.day === tripMap.day; })) tripMap.day = null;
    var note = box.querySelector('.t3-map-note');
    note.textContent = data.skipped === 1 ? tx('tripv3.map.skippedOne') : tx('tripv3.map.skippedMany', { n: data.skipped });
    // The box is kept across renders, so its own labels follow the language.
    box.setAttribute('aria-label', tx('tripv3.map.label'));
    box.querySelector('.t3-map-toggle').textContent = tripMap.open ? tx('tripv3.map.hide') : tx('tripv3.map.show');
    box.querySelector('.t3-map-days').setAttribute('aria-label', tx('tripv3.map.daysLabel'));
    note.hidden = !data.skipped;
    var chips = box.querySelector('.t3-map-days');
    chips.hidden = data.days.length < 2;
    chips.innerHTML = data.days.length < 2 ? '' : '<button type="button" class="t3-map-chip" data-t3-map-only="all" aria-pressed="false">' + esc(tx('tripv3.map.allDays')) + '</button>'
      + data.days.map(function(d){ return '<button type="button" class="t3-map-chip" data-t3-map-only="' + esc(d.day) + '" aria-pressed="false"><span class="t3-map-swatch" style="background:' + dayColor(d.day) + '" aria-hidden="true"></span>' + esc(tx('tripv3.day', { n: d.day })) + '</button>'; }).join('');
    if (tripMap.open) { if (tripMap.leaflet) drawMap(true); else openMap(); }
  }
  function setMapOpen(open){
    var box = mapBox(), btn = box.querySelector('.t3-map-toggle');
    tripMap.open = open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.textContent = open ? tx('tripv3.map.hide') : tx('tripv3.map.show');
    box.querySelector('.t3-map-panel').hidden = !open;
    if (open) openMap();
  }
  function openMap(){
    if (tripMap.leaflet) { drawMap(true); return; }
    mapStatus(tx('tripv3.map.loading'));
    loadLeaflet(function(ok){
      if (!tripMap.open || tripMap.leaflet || !tripMap.box.parentNode) return;
      if (!ok) { mapStatus(tx('tripv3.map.failed')); return; }
      try {
        tripMap.leaflet = L.map(tripMap.box.querySelector('.t3-map-canvas'), { scrollWheelZoom: false, maxZoom: 15 }).setView(${JSON.stringify(SITE_PAGE.mapCentre)}, ${SITE_PAGE.mapZoom});
        L.tileLayer(MAP_TILES, { maxZoom: 15, attribution: MAP_ATTRIBUTION }).addTo(tripMap.leaflet);
        tripMap.layer = L.layerGroup().addTo(tripMap.leaflet);
      } catch (e) { tripMap.leaflet = null; mapStatus(tx('tripv3.map.failed')); return; }
      mapStatus('');
      drawMap(true);
    });
  }
  // Leaflet's stylesheet and script, once, on first open. A failure or a
  // 15-second stall removes them, so the next open tries again.
  function loadLeaflet(done){
    if (leafletReady) { done(true); return; }
    if (leafletWaiting) { leafletWaiting.push(done); return; }
    leafletWaiting = [done];
    var pending = 2, settled = false, timer;
    var css = document.createElement('link'), js = document.createElement('script');
    function finish(ok){
      if (settled) return;
      settled = true; clearTimeout(timer);
      leafletReady = ok;
      if (!ok) { [css, js].forEach(function(el){ if (el.parentNode) el.parentNode.removeChild(el); }); }
      var w = leafletWaiting; leafletWaiting = null;
      w.forEach(function(f){ f(ok); });
    }
    function loaded(){ pending -= 1; if (!pending) finish(!!(window.L && window.L.map)); }
    css.rel = 'stylesheet'; css.href = LEAFLET_BASE + 'leaflet.min.css'; css.integrity = LEAFLET_CSS_SRI; css.crossOrigin = 'anonymous';
    js.src = LEAFLET_BASE + 'leaflet.min.js'; js.integrity = LEAFLET_JS_SRI; js.crossOrigin = 'anonymous'; js.async = true;
    css.onload = loaded; js.onload = loaded;
    css.onerror = js.onerror = function(){ finish(false); };
    timer = setTimeout(function(){ finish(false); }, 15000);
    document.head.appendChild(css);
    document.head.appendChild(js);
  }
  function drawMap(fit){
    var lf = tripMap.leaflet, data = tripMap.data;
    if (!lf || !tripMap.open || !data || !tripMap.box.parentNode) return;
    Array.prototype.forEach.call(tripMap.box.querySelectorAll('[data-t3-map-only]'), function(b){
      var v = b.getAttribute('data-t3-map-only');
      b.setAttribute('aria-pressed', (v === 'all' ? tripMap.day === null : Number(v) === tripMap.day) ? 'true' : 'false');
    });
    tripMap.layer.clearLayers();
    var bounds = [];
    data.days.forEach(function(d){
      if (tripMap.day !== null && d.day !== tripMap.day) return;
      var color = dayColor(d.day), line = [];
      d.points.forEach(function(p){
        var at = [p.lat, p.lng];
        line.push(at); bounds.push(at);
        var label = tx('tripv3.map.marker', { day: d.day, n: p.n, name: p.name });
        var marker = L.marker(at, { title: label, riseOnHover: true, icon: L.divIcon({ className: 't3-pin', html: '<span style="background:' + color + '">' + p.n + '</span>', iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -14] }) });
        marker.bindPopup(mapPopup(d.day, p));
        marker.on('add', function(){ var el = this.getElement(); if (el) el.setAttribute('aria-label', label); });
        tripMap.layer.addLayer(marker);
      });
      if (line.length > 1) tripMap.layer.addLayer(L.polyline(line, { color: color, weight: 3, opacity: 0.8, interactive: false }));
    });
    requestAnimationFrame(function(){
      lf.invalidateSize();
      if (!fit || !bounds.length) return;
      if (bounds.length === 1) lf.setView(bounds[0], 13);
      else lf.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
    });
  }
  function mapPopup(day, p){
    var el = document.createElement('div');
    el.className = 't3-map-pop';
    var when = document.createElement('div');
    when.className = 't3-map-pop-when';
    when.textContent = tx('tripv3.day', { n: day }) + ' · ' + p.n + (p.label ? ' · ' + p.label : '');
    var name = document.createElement('strong');
    name.textContent = p.name;
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 't3-act'; btn.textContent = tx('tripv3.map.showInPlan');
    btn.addEventListener('click', function(){ showInPlan(p.key); });
    el.appendChild(when); el.appendChild(name); el.appendChild(btn);
    return el;
  }
  function showInPlan(key){
    var keep = resultEl.querySelector('[data-t3-keep="' + key + '"]');
    var card = keep && keep.closest('.t3-card');
    if (!card) return;
    if (tripMap.leaflet) tripMap.leaflet.closePopup();
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var target = card.querySelector('h4 a') || keep;
    try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
  }

  // ---- rendering ----
  function factsLine(v){
    var parts = [];
    if (v.rating != null) parts.push('<span class="t3-star" aria-hidden="true">★</span> ' + esc(num(v.rating)) + (v.reviews ? ' <span class="t3-sr">' + esc(tx('tripv3.from')) + ' </span>' + esc(tx('tripv3.reviews', { n: Number(v.reviews).toLocaleString(lang() === 'fr' ? 'fr-CA' : 'en-CA') })) : ''));
    if (v.price) parts.push('<span aria-label="' + esc(tx('tripv3.priceLevel', { n: v.price })) + '">' + new Array(v.price + 1).join('$') + '</span>');
    return parts.length ? '<p class="t3-facts">' + parts.join(' · ') + '</p>' : '';
  }
  // The site's own badge names (the same keys as /browse).
  var BADGE_KEYS = { dog_friendly: 'badge.dogFriendly', vegan: 'badge.vegan', vegetarian: 'badge.vegetarian', gluten_free: 'badge.glutenFree', patio: 'badge.patio', kid_friendly: 'badge.kidFriendly', lake_view: 'badge.lakeView', nonalcoholic: 'badge.nonalcoholic', sports_tv: 'badge.sportsTv', live_music: 'badge.liveMusic', great_groups: 'badge.greatGroups', happy_hour: 'badge.happyHour', free_entry: 'badge.freeEntry', arts_culture: 'badge.artsCulture' };
  // The hours-derived badges have no key in app.js's frozen dictionary, so
  // their French names live here (same approach as DH_TEXT above).
  var BADGE_FR_EXTRA = { open_early: 'Ouvert t\u00f4t', open_late: 'Ouvert tard' };
  var DAYPARTS = { morning: 'Morning', midday: 'Midday', afternoon: 'Afternoon', late: 'Late afternoon', evening: 'Evening', night: 'Night' };
  // A day plan's slot label is the planner's fixed daypart name; any other label is the planner's own wording.
  // Cocktail test 2 (2026-11-13): a stop named for its kind ("Cocktail lounges · 18 h–19 h") reads in French too
  // (« Bars à cocktails · 18 h–19 h »).
  function whenLabel(s, key){ var w = DAYPARTS[s.daypart] === s.label ? frLabel('tripv3.daypart.' + s.daypart, s.label) : lang() === 'fr' ? t3FrenchText(s.label) : s.label; var t = stopTime(s, key); return t ? w + ' · ' + t : w; }
  // Round 15 (2026-10-20): each stop shows its start and end ("9 AM–10:30 AM", « 9 h–10 h 30 »), from the plan's schedule.
  function stopTime(s, key){
    var rows = (state.last && state.last.schedule) || [], m = key ? /^(\d+)-/.exec(key) : null, day = m ? Number(m[1]) : null;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (day != null && r.day !== day) continue;
      var hit = s.event ? r.eventId === s.event.id : (s.venue && r.venueId === s.venue.id);
      // Tour test 16 (Whistler, 2026-11-18): a tour with no departure times of its own says so, never a made-up slot.
      // Sport test 5: a ski school's own words ("Book a lesson time").
      if (hit && r.bookDeparture) return r.bookLabel && r.bookLabel.length === 2 ? r.bookLabel[lang() === 'fr' ? 1 : 0] : lang() === 'fr' ? 'Réservez une heure de départ' : 'Book a departure time';
      if (hit && typeof r.startMinutes === 'number') return clockLabel(r.startMinutes) + (typeof r.endMinutes === 'number' ? '–' + clockLabel(r.endMinutes) : '');
    }
    return '';
  }
  // Stop photos: each card in a plan gets a different photo where we have more than one for that kind of place, and a
  // dog trip uses the dog photos first (2026-10-14: two restaurants showed the same photo).
  var STOP_PHOTO_ALTS = { restaurant: ['restaurant', 'restaurant-2', 'restaurant-3'], winery: ['winery', 'winery-2', 'winery-3'], hiking: ['hiking', 'hiking-2', 'hiking-3'], beach: ['beach', 'beach-2', 'outdoor-2'], outdoor: ['outdoor', 'outdoor-2', 'viewpoints'], cocktail: ['cocktail', 'cocktail-2'], 'tour-farm': ['tour-farm', 'tour'], viewpoints: ['viewpoints', 'outdoor-2'], cafe: ['cafe', 'restaurant-3'] };
  var STOP_PHOTO_DOG = { restaurant: 'dog-restaurant', 'restaurant-2': 'dog-restaurant', cafe: 'dog-cafe', brewery: 'dog-brewery', winery: 'dog-winery', pub: 'dog-pub', cocktail: 'dog-cocktail', distillery: 'dog-distillery', beach: 'dog-outdoor', outdoor: 'dog-outdoor', hiking: 'dog-outdoor' };
  var renderedPhotos = {};
  function stopPhotoUrl(v){
    var url = safeUrl(v.photo);
    var prefix = '/images/trip-v3/stops/stop-', suffix = '-480.jpg';
    if (!url || url.indexOf(prefix) !== 0 || url.slice(-suffix.length) !== suffix) return url;
    var key = url.slice(prefix.length, -suffix.length);
    var dog = /dog/.test(((state.last && state.last.understood && state.last.understood.party) || []).join(' '));
    var options = (dog && STOP_PHOTO_DOG[key] ? [STOP_PHOTO_DOG[key]] : []).concat(STOP_PHOTO_ALTS[key] || [key]);
    var pick = options.filter(function(k){ return !renderedPhotos[k]; })[0] || options[0];
    renderedPhotos[pick] = true;
    return '/images/trip-v3/stops/stop-' + pick + '-480.jpg';
  }
  function badgesHtml(v){
    // The badges that answer the request come first: the party's (dog, kids), then Whistler Roam's own lists.
    var party = ((state.last && state.last.understood && state.last.understood.party) || []).join(' ');
    var wanted = function(b){ return (/dog/.test(party) && b.key === 'dog_friendly') || (/kid/.test(party) && b.key === 'kid_friendly') ? 0 : 1; };
    var badges = (v.badges || []).slice().sort(function(a, b){ return wanted(a) - wanted(b); });
    var lead = badges.filter(function(b){ return wanted(b) === 0; }), rest = badges.filter(function(b){ return wanted(b) === 1; });
    // Brewery test 1 (2026-11-12): "Kids until 9 PM" (« Enfants jusqu’à 21 h ») where the owner set a time for minors.
    // The label comes from the planner ("Kids until 9 PM"); the page has already written its time in the page's style
    // ("9 PM" / "21 h"), so French only swaps the words around it.
    var kidsUntil = function(b){ var t = String(b.label || '').replace(/^Kids until /, ''); return lang() === 'fr' ? 'Enfants jusqu’à ' + t : 'Kids until ' + t; };
    var badgeLi = function(b){ return '<li>' + esc(b.key === 'dog_friendly' && v.dogsPatioOnly ? (lang() === 'fr' ? 'Chiens sur la terrasse' : 'Dogs on patio') : b.key === 'dog_friendly' && v.dogsSomeTrips ? (lang() === 'fr' ? 'Chiens à certaines sorties' : 'Dogs on some trips') : b.key === 'dog_friendly' && v.dogsOutsideOnly ? (lang() === 'fr' ? 'Chiens à l’extérieur seulement' : 'Dogs outside only') : b.key === 'kid_friendly' && v.kidsUntil && /^Kids until /.test(b.label || '') ? kidsUntil(b) : BADGE_FR_EXTRA[b.key] ? (lang() === 'fr' ? BADGE_FR_EXTRA[b.key] : b.label) : frLabel(BADGE_KEYS[b.key], b.label)) + '</li>'; };
    var items = lead.map(badgeLi)
      .concat((v.collections || []).map(function(c){ return '<li class="is-collection">' + esc(frLabel('tripv3.collection.' + c.key, c.label)) + '</li>'; }))
      .concat(rest.map(badgeLi));
    // Three badges show; the rest open with "+N more", so a card stays short on a phone (2026-10-14). Round 11
    // (2026-10-20): the button's name says what it does ("Show 4 more features"); French showed only "+4".
    if (items.length > 4) {
      var extra = items.length - 3;
      items = items.slice(0, 3).concat(items.slice(3).map(function(li){ return li.replace('<li', '<li hidden data-t3-badge-extra'); }))
        .concat('<li class="is-more"><button type="button" class="t3-badge-more" data-t3-badges-more aria-expanded="false" aria-label="' + esc(lang() === 'fr' ? 'Afficher ' + extra + ' autres caract\u00e9ristiques' : 'Show ' + extra + ' more features') + '">' + esc(lang() === 'fr' ? '+' + extra : '+' + extra + ' more') + '</button></li>');
    }
    return items.length ? '<ul class="t3-badges" aria-label="' + esc(tx('tripv3.verified')) + '">' + items.join('') + '</ul>' : '';
  }
  function cad(cents){
    return new Intl.NumberFormat(lang() === 'fr' ? 'fr-CA' : 'en-CA', {
      style: 'currency', currency: 'CAD', minimumFractionDigits: cents % 100 ? 2 : 0
    }).format(cents / 100);
  }
  function stopPriceHtml(v){
    var french = lang() === 'fr', cost = v.cost;
    if (cost && Number.isSafeInteger(cost.cents) && cost.cents > 0) {
      // Brewery test 1 (2026-11-12): an owner's flight or tasting price reads "Flights from $14" / "Tastings from $10".
      // Cocktail lounges (2026-11-13): "Cocktails from $16" / « Cocktails à partir de 16 $ » (cocktail test 2: one French
      // wording, the card's « À partir de », not « dès »).
      var fromWord = cost.label === 'Flight' ? (french ? 'Palettes à partir de ' : 'Flights from ') : cost.label === 'Tasting' ? (french ? 'Dégustations à partir de ' : 'Tastings from ') : cost.label === 'Cocktail' ? (french ? 'Cocktails à partir de ' : 'Cocktails from ') : cost.label === 'Tour' ? (french ? 'À partir de ' : 'From ') : '';
      // Tour test 15 (Whistler, 2026-11-18): a rental asked for shows the operator's own rental price as typed ("Canoe rental:
      // $45 per boat per hour"), not a price per person.
      // Codex outdoor round 1 (2026-11-28): a rental's price is by the hour or the boat, so it is shown as typed and never
      // added to the per-person estimate (a 90-minute stop at $30 an hour read "Estimated total per person: $30").
      if (cost.label === 'Rental' && cost.unit) return '<p class="t3-stop-price t3-per-unit"><strong>' + esc((cost.item ? cost.item + ': ' : '') + (french ? cost.unitFr || cost.unit : cost.unit)) + '</strong></p>';
      // Indoor test 2 (2026-11-19): a price for a whole room, lane or group ("From $120 per room (2–6 players)"): never "per
      // person", and not added to the per-person estimate.
      if (cost.perGroup && cost.unit) return '<p class="t3-stop-price"><strong>' + esc(french ? cost.unitFr || cost.unit : cost.unit) + '</strong></p>';
      if (cost.perUnit && typeof cost.line === 'string' && cost.line.indexOf('{x}') >= 0) return '<p class="t3-stop-price t3-per-unit"><strong>' + esc((french && typeof cost.lineFr === 'string' ? cost.lineFr : cost.line).replace('{x}', cad(cost.cents)).replace(/[.]$/, '')) + '</strong> · ' + esc(french ? 'prix à confirmer pour votre visite' : 'confirm the price for your visit') + '</p>';
      // Codex outdoor round 7 (2026-11-28): a price by age, as the owner's list says it; the total depends on who is coming.
      if (cost.byAge && typeof cost.line === 'string' && cost.line.indexOf('{x}') >= 0) return '<p class="t3-stop-price t3-per-unit"><strong>' + esc((french && typeof cost.lineFr === 'string' ? cost.lineFr : cost.line).replace('{x}', cad(cost.cents))) + '</strong> · ' + esc(french ? 'le total dépend des âges de votre groupe' : 'your total depends on the ages in your group') + '</p>';
      if (fromWord) return '<p class="t3-stop-price" data-cost-cents="' + cost.cents + '"><strong>' + esc(fromWord + cad(cost.cents)) + '</strong></p>';
      // Indoor test 4 (2026-11-19): an indoor place's price in its kind's own words ("From $65", "Tickets from $25").
      if (typeof cost.line === 'string' && cost.line.indexOf('{x}') >= 0) return '<p class="t3-stop-price" data-cost-cents="' + cost.cents + '"><strong>' + esc((french && typeof cost.lineFr === 'string' ? cost.lineFr : cost.line).replace('{x}', cad(cost.cents))) + '</strong></p>';
      return '<p class="t3-stop-price" data-cost-cents="' + cost.cents + '"><strong>' + esc(cad(cost.cents) + (french ? ' / personne' : ' per person')) + '</strong> · '
        + esc(french ? cost.labelFr : cost.label) + (typeof cost.source === 'string' && cost.source.startsWith('https://') ? ' · <a ' + hrefAttr(cost.source) + '>' + esc(french ? 'Source' : 'Price source') + '</a>' : '') + '</p>';
    }
    // Winery test 5 (2026-11-12): a winery whose owner says tastings are free.
    if (v.freeTasting) return '<p class="t3-stop-price" data-cost-cents="0">' + esc(french ? 'Dégustation gratuite' : 'Free tasting') + '</p>';
    // Indoor test 1 (2026-11-19): a place its owner marked by donation, with the suggested amount when she gave one.
    if (v.byDonation) return '<p class="t3-stop-price" data-cost-cents="0" data-donation="' + (typeof v.byDonation === 'number' ? Math.round(v.byDonation * 100) : 0) + '"><strong>' + esc(french ? 'Contribution volontaire' : 'By donation') + '</strong>' + esc(typeof v.byDonation === 'number' ? (french ? ' (suggérée\u00a0: ' + cad(Math.round(v.byDonation * 100)) + ')' : ' (suggested ' + cad(Math.round(v.byDonation * 100)) + ')') : '') + '</p>';
    // Tour test 4 (Whistler, 2026-11-17): a tour its operator marked free, or by donation.
    if (v.freeTour) return '<p class="t3-stop-price" data-cost-cents="0"><strong>' + esc(french ? 'Gratuit' : 'Free') + '</strong>' + esc(v.freeTour === 'donation' ? (french ? ' (contribution volontaire)' : ' (pay what you want)') : '') + '</p>';
    // Codex outdoor round 6 (2026-11-28): free entry where people pay for what they pick or do says so, and is left out of
    // the per-person total (it read "Estimated total per person: Free").
    if (v.freeEntry && v.freeEntryPaid) return '<p class="t3-stop-price t3-per-unit"><strong>' + esc(french ? 'Entrée gratuite' : 'Free entry') + '</strong> · ' + esc(french ? 'ce que vous cueillez ou faites sur place est payant : voyez ses prix' : 'what you pick or do there costs extra: see its prices') + '</p>';
    return '<p class="t3-stop-price"' + (v.freeEntry ? ' data-cost-cents="0"' : '') + '>'
      + esc(v.freeEntry ? (french ? 'Entrée gratuite' : 'Free entry') : (french ? 'Prix par personne à vérifier' : 'Check price per person')) + '</p>';
  }
  function updateTripEstimate(){
    var el = resultEl.querySelector('[data-t3-estimate]');
    if (!el) return;
    var cards = Array.from(resultEl.querySelectorAll('.t3-stops .t3-card'));
    var known = 0, cents = 0, french = lang() === 'fr', gifts = 0, giftCents = 0;
    cards.forEach(function(card){
      var price = card.querySelector('[data-cost-cents]');
      if (price) { known++; cents += Number(price.dataset.costCents); }
      // Indoor test 14 (2026-11-19; Helen's by-donation museum made the total "$0 CAD"): a by-donation stop is said as one.
      if (price && price.hasAttribute('data-donation')) { gifts++; giftCents += Number(price.getAttribute('data-donation')) || 0; }
    });
    if (!cards.length) return;
    var missing = cards.length - known;
    var giftText = gifts ? (french ? 'Contribution volontaire' : 'By donation') + (giftCents > 0 ? (french ? ' (suggérée\u00a0: ' + cad(giftCents) + ')' : ' (suggested ' + cad(giftCents) + ')') : '') : '';
    el.hidden = false;
    el.textContent = (french ? 'Estimation par personne : ' : 'Estimated total per person: ')
      // Indoor test 15 (2026-11-19; Aaron's free gallery made the total "$0 CAD"): free stops only say "Free".
      + (known ? (!cents && !gifts ? (french ? 'Gratuit' : 'Free') : gifts && !cents ? giftText : cad(cents) + ' CAD' + (gifts ? ' + ' + giftText.charAt(0).toLowerCase() + giftText.slice(1) : '')) : (french ? 'à vérifier' : 'check prices'))
      + (missing ? (french ? ' · Prix à vérifier pour ' + missing + ' arrêt(s)' : ' · ' + missing + ' unpriced ' + (missing === 1 ? 'stop' : 'stops') + ' excluded') : '')
      + (known && (cents || gifts) ? (french ? ' · Hors taxes, pourboires et suppléments' : ' · Before tax, tips and extras') : '');
  }
  function cardHtml(stop, key, opts){
    opts = opts || {};
    var v = stop.venue, url = placeUrl(v), counts = opts.counts || {};
    var cardAnchor = v.id != null && !renderedVenueCardAnchors[v.id] ? ' id="' + esc(t3VenueCardId(v.id)) + '"' : '';
    if (v.id != null) renderedVenueCardAnchors[v.id] = true;
    var kept = key && state.locks[key] === v.id;
    // The listed hours are shown once, as the fact line above the reasons (in French too, 2026-10-18).
    var why = t3WhyLines(stop).map(function(w){ return '<li>' + esc(w) + '</li>'; }).join('');
    // A dated plan's timing ("Provisional visit 09:00–10:00 ...") is already in the timeline and the Before you go list.
    var cav = (stop.caveats || []).filter(function(c){ return !/No usable hours listed|Aucun horaire utilisable|No map location on file|emplacement.*carte|^Provisional visit|^Visite provisoire/i.test(c); }).map(function(c){ return '<li>' + esc(c) + '</li>'; }).join('');
    var same = counts[v.name] > 1;
    // The venue's own photo when it has one; otherwise a photo of the kind of place (beach, winery, café...),
    // tagged as an example so nobody takes it for this business.
    var photoUrl = stopPhotoUrl(v);
    var photoTag = v.ownPhoto ? '' : '<span class="t3-photo-tag">' + esc(lang() === 'fr' ? 'Photo d’exemple' : 'Example photo') + '</span>';
    var photoHtml = photoUrl ? '<div class="t3-card-photo"><img src="' + esc(photoUrl) + '" alt="' + (v.ownPhoto ? esc(v.name) : '') + '" width="480" height="320" loading="lazy" decoding="async">' + photoTag + '</div>' : '';
    var html = '<article class="t3-card' + (kept ? ' is-kept' : '') + (photoUrl ? ' has-photo' : '') + '"' + cardAnchor + ' data-venue-id="' + esc(v.id) + '">'
      // Four groups (head / tags / body / actions) so that cards in the same
      // grid row can share row tracks (see .t3-grid) and line up. Each group
      // is always present, empty or not.
      + '<div class="t3-card-head">' + photoHtml
      + '<div class="t3-card-top"><span>' + esc(v.indoorGolf ? (lang() === 'fr' ? 'Golf intérieur' : 'Indoor golf') : (lang() === 'fr' && v.typeLabelFr ? v.typeLabelFr : frLabel('tripv3.type.' + v.type, v.typeLabel))) + '</span><span aria-hidden="true">·</span><span>' + esc(v.regionLabel) + '</span></div>'
      + '<h4>' + (url ? '<a ' + hrefAttr(url) + '>' + esc(v.name) + '</a>' : esc(v.name)) + '</h4>'
      + (same && v.address ? '<p class="t3-address">' + esc(v.address) + '</p>' : '')
      + stopPriceHtml(v)
      + factsLine(v)
      + '</div>'
      + '<div class="t3-card-tags">' + badgesHtml(v) + '</div>'
      + '<div class="t3-card-body">'
      + (v.listedHours ? '<p class="t3-hours">' + esc(v.listedHours) + (v.hoursByOwner ? ' <span class="t3-nowrap">' + esc(lang() === 'fr' ? '(confirmés par l’entreprise)' : '(confirmed by the business)') + '</span>' : /venue page|page du lieu/i.test(v.listedHours) ? '' : ' <span class="t3-nowrap"><span class="t3-sr">(</span>' + esc(tx('tripv3.checkBeforeGo')) + '<span class="t3-sr">)</span></span>') + '</p>' : '')
      // Sport test 6: a rink's hours are the building's; its public skate times change.
      + (v.timesChange ? '<p class="t3-hours t3-times-change">' + esc(lang() === 'fr' ? v.timesChange.fr : v.timesChange.en) + '</p>' : '')
      // Indoor test 1 (2026-11-19): a yearly closure in the month asked for (or the next weeks, with no date).
      + (v.yearlyClosure ? '<p class="t3-hours t3-closure">' + esc(lang() === 'fr' ? v.yearlyClosure.fr : v.yearlyClosure.en) + '</p>' : '')
      // Happy hour deals (2026-10-26): a stop timed inside the venue's happy hour says what is on.
      + (stop.happyHourLine ? '<p class="t3-hh">' + (lang() === 'fr' && stop.happyHourDealsFr ? '5 à 7' + (stop.happyHourWhenFr ? ' (' + esc(stop.happyHourWhenFr) + ')' : '') + '\u00a0: <span' + (stop.happyHourLineFrLang ? ' lang="en"' : '') + '>' + esc(stop.happyHourDealsFr) + '</span>' : esc(stop.happyHourLine)) + '</p>' : '')
      // Weekly specials (2026-10-27): a stop on its special's day ("Tonight: Taco Tuesday · $3 tacos").
      + (stop.specialLine ? '<p class="t3-sp">' + (lang() === 'fr' && stop.specialsFr ? esc(stop.specialLineLabelFr) + ' : <span' + (stop.specialLineFrLang ? ' lang="en"' : '') + '>' + esc(stop.specialsFr) + '</span>' : esc(stop.specialLine)) + '</p>' : '')
      // Weekly nights (2026-10-27): an evening stop on one of the venue's nights ("Tonight: Trivia at 7 PM").
      + (stop.nightLine ? '<p class="t3-wn">' + (lang() === 'fr' && stop.nightsFr ? esc(stop.nightLineLabelFr || 'Ce soir') + ' : <span' + (stop.nightLineFrLang ? ' lang="en"' : '') + '>' + esc(stop.nightsFr) + '</span>' : lang() === 'fr' && stop.nightLineFr ? esc(stop.nightLineFr) : esc(stop.nightLine)) + '</p>' : '')
      + (t3PickupLine(stop) ? '<p class="t3-pickup">\u2713 ' + esc(t3PickupLine(stop)) + '</p>' : '')
      // Indoor test 16 (2026-11-19; "Why it fits / Book ahead" read as a reason it fits): the good-to-know lines come before
      // the folded "Why it fits", never under it.
      + (cav ? '<ul class="t3-caveats" aria-label="' + esc(tx('tripv3.goodToKnow')) + '">' + cav + '</ul>' : '')
      + (why ? '<details class="t3-fit"><summary>' + esc(tx('tripv3.whyFits')) + '</summary><ul class="t3-why">' + why + '</ul></details>' : '')
      + '</div>'
      + '<div class="t3-actions">'
      + '<button type="button" class="trip-btn" data-trip-name="' + esc(v.name) + '" data-trip-query="' + esc(tripQuery(v)) + '" data-trip-region="' + esc(v.region) + '"' + (v.id ? ' data-trip-ref="venue:' + esc(v.id) + '"' : '') + (opts.planStop ? ' data-plan-stop' + (key ? ' data-plan-day="' + esc(key.split('-')[0]) + '"' : datedOneDay() ? ' data-plan-day="1"' : '') : '') + (opts.planStop && key && v.id && repeatDay(v.id, Number(key.split('-')[0])) ? ' data-trip-slot="' + esc(key.split('-')[0]) + '"' : '') + ' aria-pressed="false" aria-label="' + esc(lang() === 'fr' ? 'Ajouter ' + v.name + ' au voyage' : 'Add ' + v.name + ' to trip') + '">' + esc(lang() === 'fr' ? 'Ajouter au voyage' : 'Add to trip') + '</button>'
    // The list cards' Favorite button (2026-10-19): named for the place, with its pressed state.
    var favHtml = '<button type="button" class="card-action fav-btn" data-fav-name="' + esc(v.name) + '" aria-pressed="false" aria-label="' + esc(lang() === 'fr' ? 'Ajouter ' + v.name + ' aux favoris' : 'Favorite ' + v.name) + '">Favorite</button>';
    var detailsHtml = url ? '<a class="t3-act" ' + hrefAttr(url) + '>' + esc(tx('tripv3.viewDetails')) + '</a>' : '';
    if (key) {
      // A plan stop: the everyday actions show; Keep, Favorite and View details sit under "More" (2026-10-14).
      var keepHtml = '<button type="button" class="t3-act" data-t3-keep="' + esc(key) + '" aria-pressed="' + (kept ? 'true' : 'false') + '" aria-label="' + esc(tx('tripv3.keepLabel', { name: v.name })) + '">' + esc(kept ? tx('tripv3.kept') : tx('tripv3.keep')) + '</button>';
      html += (stop.noSwap ? '' : '<button type="button" class="t3-act" data-t3-swap="' + esc(key) + '" aria-label="' + esc(tx('tripv3.swapLabel', { name: v.name })) + '">' + esc(tx('tripv3.swap')) + '</button>')
        + '<button type="button" class="t3-act" data-t3-remove="' + esc(key) + '" aria-label="' + esc(tx('tripv3.removeLabel', { name: v.name })) + '">' + esc(tx('tripv3.remove')) + '</button>'
        + (kept ? keepHtml : '')
        + '<details class="t3-more"><summary class="t3-act" aria-label="' + esc(lang() === 'fr' ? 'Plus d’options pour ' + v.name : 'More options for ' + v.name) + '">' + esc(lang() === 'fr' ? 'Plus' : 'More') + '</summary><div class="t3-more-menu">'
        + (kept ? '' : keepHtml) + favHtml + detailsHtml + '</div></details>';
      return html + '</div></article>';
    }
    html += favHtml;
    if (opts.swapId) html += '<button type="button" class="t3-act" data-t3-swap-id="' + esc(v.id) + '" aria-label="' + esc(tx('tripv3.swapLabel', { name: v.name })) + '">' + esc(tx('tripv3.swap')) + '</button>';
    html += detailsHtml;
    return html + '</div></article>';
  }
  // The planner's fixed occasion and party labels (trip-planner.js).
  var OCCASION_KEYS = { 'date night': 'tripv3.occasion.date_night', 'romantic outing': 'tripv3.occasion.romantic', 'family trip': 'tripv3.occasion.family', 'rainy day': 'tripv3.occasion.rainy_day', celebration: 'tripv3.occasion.celebration', 'group getaway': 'tripv3.occasion.group_getaway', 'relaxing getaway': 'tripv3.occasion.relaxing', adventure: 'tripv3.occasion.adventure', 'adults-only trip': 'tripv3.occasion.adults' };
  var PARTY_KEYS = { 'with kids': 'tripv3.party.kids', 'with a dog': 'tripv3.party.dog' };
  // Round 9 (2026-10-19): the planner's relative "when" in French on /fr/trip ("on Saturday evening" -> "Samedi soir",
  // "this weekend" -> "Cette fin de semaine"). Anything else is shown as it came.
  function whenLabelFr(w){
    if (lang() !== 'fr' || typeof w !== 'string') return w;
    var days = { monday: 'lundi', tuesday: 'mardi', wednesday: 'mercredi', thursday: 'jeudi', friday: 'vendredi', saturday: 'samedi', sunday: 'dimanche' };
    var parts = { morning: 'matin', afternoon: 'après-midi', evening: 'soir', night: 'soir' };
    var fixed = { 'right now': 'maintenant', 'tonight': 'ce soir', 'today': 'aujourd’hui', 'tomorrow': 'demain', 'this weekend': 'cette fin de semaine', 'this morning': 'ce matin', 'this afternoon': 'cet après-midi', 'this evening': 'ce soir' };
    var t = w.trim().toLowerCase(), out = fixed[t];
    var m;
    if (!out && (m = /^tomorrow (morning|afternoon|evening)$/.exec(t))) out = 'demain ' + parts[m[1]];
    if (!out && (m = /^on (monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?: (morning|afternoon|evening|night))?$/.exec(t))) out = days[m[1]] + (m[2] ? ' ' + parts[m[2]] : '');
    return out ? out.charAt(0).toUpperCase() + out.slice(1) : w;
  }
  function understoodHtml(p){
    var u = p.understood;
    if (!u) return '';
    var chips = [];
    var planKinds = p.kind === 'multi_day' || p.kind === 'day_plan';
    if (planKinds) {
      var dOpts = '';
      for (var n = 1; n <= 7; n++) dOpts += '<option value="' + n + '"' + (n === (p.days || []).length ? ' selected' : '') + '>' + esc(tx(n === 1 ? 'tripv3.dayOne' : 'tripv3.dayMany', { n: n })) + '</option>';
      chips.push('<li class="t3-chip"><span class="t3-chip-label">' + esc(tx('tripv3.length')) + '</span><select data-t3-override="days" aria-label="' + esc(tx('tripv3.lengthLabel')) + '">' + dOpts + '</select></li>');
    }
    if (!(u.route && u.route.to) && ['events', 'navigate', 'unknown'].indexOf(p.kind) === -1) {
      var cur = u.base.length === 1 ? u.base[0].slug : (u.base.length ? '' : 'valley');
      var bOpts = (u.base.length > 1 ? '<option value="" selected>' + esc(u.base.map(function(b){ return b.label; }).join(' & ')) + '</option>' : '')
        + '<option value="valley"' + (cur === 'valley' ? ' selected' : '') + '>' + esc(tx('tripv3.anywhere')) + '</option>'
        + REGIONS.map(function(r){ return '<option value="' + esc(r.slug) + '"' + (cur === r.slug ? ' selected' : '') + '>' + esc(r.label) + '</option>'; }).join('');
      chips.push('<li class="t3-chip"><span class="t3-chip-label">' + esc(tx('tripv3.where')) + '</span><select data-t3-override="baseRegion" aria-label="' + esc(tx('tripv3.whereLabel')) + '">' + bOpts + '</select></li>');
    }
    if (planKinds) {
      var paces = ['relaxed', 'standard', 'packed'];
      chips.push('<li class="t3-chip"><span class="t3-chip-label">' + esc(tx('tripv3.pace')) + '</span><select data-t3-override="pace" aria-label="' + esc(tx('tripv3.pace')) + '">' + paces.map(function(x){ return '<option value="' + x + '"' + (u.pace === x ? ' selected' : '') + '>' + esc(tx('tripv3.pace.' + x)) + '</option>'; }).join('') + '</select></li>');
    }
    if (u.season) chips.push('<li class="t3-chip"><span class="t3-chip-label">' + esc(tx('tripv3.when')) + '</span>' + esc(u.season.label) + '</li>');
    else if (u.when) chips.push('<li class="t3-chip"><span class="t3-chip-label">' + esc(tx('tripv3.when')) + '</span>' + esc(whenLabelFr(u.when)) + '</li>');
    if (u.budget) chips.push('<li class="t3-chip">' + esc(lang() === 'fr' ? ({ budget: 'Petit budget', moderate: 'Prix moyens', upscale: 'Haut de gamme' }[u.budget] || u.budget) : ({ budget: 'On a budget', moderate: 'Mid-range prices', upscale: 'Upscale' }[u.budget] || u.budget)) + '</li>');
    if (u.occasion) chips.push('<li class="t3-chip">' + esc(frLabel(OCCASION_KEYS[u.occasion], u.occasion.charAt(0).toUpperCase() + u.occasion.slice(1))) + '</li>');
    (u.party || []).forEach(function(x){ chips.push('<li class="t3-chip">' + esc(frLabel(PARTY_KEYS[x], x.charAt(0).toUpperCase() + x.slice(1))) + '</li>'); });
    // A word the visitor typed (“pizza”) shows as a plain chip, “Pizza”, like the others.
    // Brewery test 2 (Whistler, 2026-11-16): on the French page a kind the planner names ("venues with happy hour") reads
    // in French (« Lieux avec un 5 à 7 »); a word the visitor typed stays as typed.
    (u.interests || []).forEach(function(x){ var w = String(x).replace(/^[“"«] *| *[”"»]$/g, ''); /* Distillery test 1 (Whistler, 2026-11-16): this script is a template string, so "\\s" reached the page as "s" and a quoted word lost its last letters (“cocktail class” read "Cocktail cla") */ if (lang() === 'fr' && Object.prototype.hasOwnProperty.call(FR_HEADING_NAMES, w.toLowerCase())) w = FR_HEADING_NAMES[w.toLowerCase()]; chips.push('<li class="t3-chip">' + esc(w.charAt(0).toUpperCase() + w.slice(1)) + '</li>'); });
    (u.themes || []).forEach(function(x){ chips.push('<li class="t3-chip"><span class="t3-chip-label">' + esc(tx('tripv3.oneDay')) + '</span>' + esc(x) + '</li>'); });
    // No length given (2026-10-19): ask for one, with the same Length control.
    var lengthAsk = '';
    if (u.lengthAsked === false && ['recommendations', 'discover', 'day_plan', 'multi_day'].indexOf(p.kind) !== -1) {
      var lfr = lang() === 'fr', lOpts = '<option value="">' + esc(lfr ? 'Choisir une durée' : 'Choose a length') + '</option>';
      for (var ln = 1; ln <= 7; ln++) lOpts += '<option value="' + ln + '">' + esc(tx(ln === 1 ? 'tripv3.dayOne' : 'tripv3.dayMany', { n: ln })) + '</option>';
      lengthAsk = '<p class="t3-length-ask">' + esc(planKinds ? (lfr ? 'Vous n’avez pas indiqué de durée : voici un plan de ' + (p.days || []).length + ' jour' + ((p.days || []).length > 1 ? 's' : '') + '. Changez la durée ci-dessus.' : 'You didn’t say how long, so this is a ' + (p.days || []).length + '-day plan. Change the length above.') : (lfr ? 'Combien de temps dure votre voyage\u202f? Choisissez une durée pour un plan jour par jour.' : 'How long is your trip? Choose a length for a day-by-day plan.'))
        + (planKinds ? '' : ' <select data-t3-override="days" aria-label="' + esc(tx('tripv3.lengthLabel')) + '">' + lOpts + '</select>') + '</p>';
    }
    var notUsed = (u.notUsed || []).length ? '<p class="t3-notused">' + esc(tx('tripv3.notUsed', { list: '\u0001' })).split('\u0001').join(u.notUsed.map(function(w){ return (lang() === 'fr' ? '«\u00a0' : '“') + esc(w) + (lang() === 'fr' ? '\u00a0»' : '”'); }).join(', ')) + '</p>' : '';
    return '<div class="t3-understood"><p class="t3-eyebrow">' + esc(tx('tripv3.understood')) + '</p><ul class="t3-chips">' + chips.join('') + '</ul>' + lengthAsk + notUsed + '</div>';
  }
  function stopsListHtml(stops, keyFor, counts){
    var html = '<ol class="t3-stops">', prev = null;
    stops.forEach(function(s){
      var key = keyFor ? keyFor(s) : null;
      if (key && state.removed[key]) {
        html += '<li class="t3-stop"><div class="t3-when">' + esc(whenLabel(s)) + '</div><div class="t3-removed">' + esc(tx('tripv3.removedStop')) + ' <button type="button" class="t3-act" data-t3-undo="' + esc(key) + '">' + esc(tx('tripv3.undo')) + '</button><button type="button" class="t3-act" data-t3-swap="' + esc(key) + '">' + esc(tx('tripv3.suggestAnother')) + '</button></div></li>';
        return;
      }
      if (s.unscheduledMeal) {
        var mealFr=lang()==='fr';
        html += '<li class="t3-stop"><div class="t3-when">' + esc(whenLabel(s)) + '</div><div class="t3-empty"><strong>' + (mealFr?'Souper non planifié':'Dinner not scheduled') + '</strong><p>' + (mealFr?'Aucun restaurant selon les horaires indiqués ne convient avant l’événement et la marge d’arrivée.':'No listed restaurant fits before the event and arrival allowance.') + '</p></div></li>';
        return;
      }
      if (!s.venue) {
        if (s.kind === 'event' && s.event) {
          var e = s.event, u = placeUrl(e);
          html += '<li class="t3-stop"><div class="t3-when">' + esc(whenLabel(s, key)) + '</div><div><article class="t3-card"><div class="t3-card-top"><span>' + esc(tx('tripv3.event')) + '</span><span aria-hidden="true">·</span><span>' + esc([e.dateLabel, e.time, e.regionLabel].filter(Boolean).join(' · ')) + '</span></div><h4>' + (u ? '<a ' + hrefAttr(u) + '>' + esc(e.name) + '</a>' : esc(e.name)) + '</h4>'
            // Round 8: an event says why it is in the plan, like every other stop.
            + ((s.why || []).length ? '<ul class="t3-why" aria-label="' + esc(tx('tripv3.whyFits')) + '">' + s.why.slice(0, 2).map(function(w){ return '<li>' + esc(w) + '</li>'; }).join('') + '</ul>' : '')
            + t3EventPlaceHtml(e,lang(),esc)
            + ((s.caveats || []).length ? '<ul class="t3-caveats">' + s.caveats.map(function(c){ return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' : '')
            + '<div class="t3-actions">' + (e.name ? '<button type="button" class="trip-btn" data-plan-stop' + (key ? ' data-plan-day="' + esc(key.split('-')[0]) + '"' : datedOneDay() ? ' data-plan-day="1"' : '') + ' data-trip-name="' + esc(e.name) + '" data-trip-query="' + esc(e.name + ', ' + (e.regionLabel || ${JSON.stringify(SITE_PAGE.fallbackRegionLabel)}) + ', ${SITE_PAGE.addressSuffix}') + '" data-trip-region="' + esc(e.region || '') + '"' + (e.id ? ' data-trip-ref="event:' + esc(e.id) + '"' : '') + ' aria-pressed="false" aria-label="' + esc(lang() === 'fr' ? 'Ajouter ' + e.name + ' au voyage' : 'Add ' + e.name + ' to trip') + '">' + esc(lang() === 'fr' ? 'Ajouter au voyage' : 'Add to trip') + '</button>' : '') + (u ? '<a class="t3-act" ' + hrefAttr(u) + '>' + esc(tx('tripv3.viewEvent')) + '</a>' : '') + '</div></article></div></li>';
          return;
        }
        // Round 7: a long wait before dinner with nothing nearby that fits is labelled free time, not left blank.
        if (s.freeTime && s.freeTime.minutes > 0) {
          var ftFr = lang() === 'fr', ftH = Math.round(s.freeTime.minutes / 30) / 2;
          var ftLen = ftFr ? String(ftH).replace('.', ',') + ' h' : ftH + (ftH === 1 ? ' hour' : ' hours');
          // Planner (2026-10-27): a card from the long-wait pass says what to do with the time (a walk at the town's
          // waterfront or park), and "before dinner" only when dinner is next.
          var ftNote = ftFr ? s.freeTime.noteFr : s.freeTime.note;
          var ftText = ftNote ? String(ftNote).replace(/^(?:Free time|Temps libre)\s*:\s*/, '').replace(/^./, function(c){ return c.toUpperCase(); }) : (ftFr ? 'Environ ' + ftLen + ' avant le souper pour flâner, vous reposer ou revenir à un endroit préféré.' : 'About ' + ftLen + ' before dinner to wander, rest or go back to a favourite spot.');
          html += '<li class="t3-stop"><div class="t3-when">' + esc(whenLabel(s)) + '</div><div class="t3-empty t3-free"><strong>' + (ftFr ? 'Temps libre' : 'Free time') + '</strong><p>' + esc(ftText) + '</p></div></li>';
          return;
        }
        if ((s.freeEvening || []).length) {
          // One dinner was asked for: this evening is free on purpose, with a couple of places in case they want to eat out.
          var feFr = lang() === 'fr';
          var feLinks = s.freeEvening.map(function(x){ var u = placeUrl(x); return u ? '<a ' + hrefAttr(u) + '>' + esc(x.name) + '</a>' : esc(x.name); }).join(feFr ? ' ou ' : ' or ');
          html += '<li class="t3-stop"><div class="t3-when">' + esc(whenLabel(s)) + '</div><div class="t3-empty t3-free"><strong>' + (feFr ? 'Soirée libre' : 'Free evening') + '</strong><p>' + esc(feFr ? 'Vous avez demandé un seul souper, alors cette soirée reste libre. Si vous voulez sortir manger : ' : 'You asked for one dinner, so this evening is yours. If you’d like to eat out: ') + feLinks + '.</p></div></li>';
          return;
        }
        html += '<li class="t3-stop"><div class="t3-when">' + esc(whenLabel(s)) + '</div><div class="t3-empty">' + esc(tx('tripv3.noStop')) + '</div></li>';
        return;
      }
      if (prev) {
        // The straight line across the lake says nothing about the drive (round 7), so it is left out then.
        var km = s.driveFrom && s.driveFrom.aroundLake ? null : kmText(t3Km(prev.venue, s.venue));
        // A stop in another town shows the drive there (2026-10-19), not only the straight-line distance.
        var drive = s.driveFrom ? t3DriveText(s.driveFrom, lang()) : '';
        if (km || drive) html += '<li class="t3-leg' + (drive ? ' t3-leg-drive' : '') + '" aria-label="' + esc(tx('tripv3.distanceLabel')) + '">' + esc(drive ? drive + (km ? ' \u00b7 ' + km : '') : km) + '</li>';
      }
      html += '<li class="t3-stop"><div class="t3-when">' + esc(whenLabel(s)) + '</div><div>' + cardHtml(s, key, { planStop: true, counts: counts, swapId: !key }) + '</div></li>';
      prev = s;
    });
    return html + '</ol>';
  }
  // ---- real-map day header ----
  // The header's map is a pre-rendered OSM Carto image, not a live map: no Leaflet, tile or API
  // request is made for it (the whole-trip map below still uses Leaflet). One <picture> loads only
  // the matching file. It is decorative (the day's name is text; "Map this day" is the way into a
  // real map), so it is hidden from assistive technology, while its two required credits are real,
  // keyboard-reachable links right next to it. The ring is placed from the true marker offset.
  function staticMapHtml(a, first, d){
    var dk = a.desktop, nw = a.narrow;
    var style = '--dw:' + dk.w + 'px;--dh:' + dk.h + 'px;--ddx:' + dk.dx + 'px;--ddy:' + dk.dy + 'px;--nw:' + nw.w + 'px;--nh:' + nw.h + 'px;--ndx:' + nw.dx + 'px;--ndy:' + nw.dy + 'px';
    // The day's own stops as numbered pins; a day spread wider than the picture gets a live map fitted to its stops.
    var pts = d ? (((t3MapPoints([d], state.removed).days[0] || {}).points) || []) : [];
    var layout = t3DayPinLayout(pts, a);
    var pinsHtml = layout.fits ? layout.pins.map(function(q){ return '<span class="t3-dh-pin" style="--pdx:' + q.d.dx + 'px;--pdy:' + q.d.dy + 'px;--pndx:' + q.w.dx + 'px;--pndy:' + q.w.dy + 'px;background:' + dayColor(d.day) + '">' + q.n + '</span>'; }).join('') : '';
    var cls = 't3-dh-map t3-dh-map--static' + (nw.below > 721 ? ' t3-dh-map--wnarrow' : '') + (layout.fits ? ' t3-dh-map--pins' : '');
    return '<div class="' + cls + '" style="' + style + '"' + (!layout.fits && pts.length > 1 ? ' data-t3-fit-day="' + esc(d.day) + '"' : '') + '><div class="t3-dh-frame" aria-hidden="true"><picture>'
      + '<source media="(max-width: ' + (nw.below - 1) + 'px)" srcset="' + esc(nw.src) + '">'
      + '<img src="' + esc(dk.src) + '" alt="" width="' + dk.w + '" height="' + dk.h + '" decoding="async" loading="' + (first ? 'eager' : 'lazy') + '"></picture>'
      + (layout.fits ? pinsHtml : '<span class="t3-dh-ring"></span>') + '</div>'
      + '<span class="t3-dh-attr"><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">' + esc(dh('osm')) + '</a><span class="t3-dh-sep" aria-hidden="true">\u00b7</span><a href="${SITE_PAGE.mapCredit.url}" target="_blank" rel="noopener">' + esc(dh('geo')) + '</a></span></div>';
  }
  // "N stops · About N km" for a day (2026-10-18: every day shows it, not only the first day in a town).
  function dayMeta(d){
    var shown = d.stops.filter(function(s){ return (s.venue || (s.kind === 'event' && s.event)) && !state.removed[d.day + '-' + s.daypart]; }).length;
    var pts = ((t3MapPoints([d], state.removed).days[0] || {}).points) || [];
    var km = 0;
    for (var i = 1; i < pts.length; i++) km += t3Km({ latitude: pts[i - 1].lat, longitude: pts[i - 1].lng }, { latitude: pts[i].lat, longitude: pts[i].lng }) || 0;
    // Straight-line distance, and only when every shown stop has a location.
    var meta = [shown === 1 ? dh('stop1') : dh('stopN', { n: shown })];
    if (shown > 1 && pts.length === shown) meta.push(kmText(km));
    return shown ? meta : [];
  }
  function mapHeadHtml(d, mh, maps){
    var meta = dayMeta(d);
    var group = mh.group ? (lang() === 'fr' ? tx(mh.group.key) : mh.group.label) : '';
    // Round 11 (2026-10-20): a day in towns of two parts of the corridor (Squamish and Pemberton) is not tagged with one of them.
    if (d.regions && d.regions.length > 1 && d.regions.some(function(r){ var h = MAP_HEADERS[r]; return !h || !h.group || !mh.group || h.group.key !== mh.group.key; })) group = '';
    return '<div class="t3-day-head t3-day-head--map" data-t3-map-header>'
      + '<div class="t3-dh-info"><p class="t3-eyebrow">' + esc(tx('tripv3.day', { n: d.day })) + '</p><h3 class="t3-day-title" id="t3-day-title-' + d.day + '"><span class="t3-sr">' + esc(tx('tripv3.day', { n: d.day })) + ' \u00b7 </span>' + esc(d.regionLabel || tx('${SITE_PAGE.i18nAreaKey}')) + '</h3>'
      + (group ? '<p class="t3-dh-sub">' + esc(group) + '</p>' : '')
      + '<p class="t3-dh-meta">' + meta.map(esc).join(' \u00b7 ') + '</p>'
      + (d.theme && d.theme.label ? '<p class="t3-day-theme">' + esc(tx('tripv3.plannedAround', { theme: d.theme.label })) + '</p>' : '') + '</div>'
      + '<div class="t3-day-actions"><button type="button" class="t3-btn" data-t3-regen-day="' + d.day + '">' + esc(tx('tripv3.regenDay')) + '</button>'
      + '<button type="button" class="t3-btn" data-t3-add-day="' + d.day + '">' + esc(tx('tripv3.addDay')) + '</button>'
      + (maps ? '<a class="t3-btn" ' + hrefAttr(maps) + ' target="_blank" rel="noopener" data-t3-map-day>' + esc(tx('tripv3.mapDay')) + '</a>' : '') + '</div>'
      + staticMapHtml(mh.assets, d.day === 1, d)
      + '</div>';
  }
  // A day whose stops spread wider than its header picture: a small live map fitted to all of them, drawn once the
  // header scrolls near the screen (Leaflet and OpenStreetMap tiles, the same free map as the whole-trip map). If it
  // cannot load, the picture stays.
  var fitObserver = null;
  function fitDayMaps(){
    var boxes = resultEl.querySelectorAll('[data-t3-fit-day]');
    if (!boxes.length) return;
    function draw(box){
      if (box.getAttribute('data-t3-fit-drawn')) return;
      box.setAttribute('data-t3-fit-drawn', '1');
      loadLeaflet(function(ok){
        if (!ok || !box.isConnected) return;
        var day = Number(box.getAttribute('data-t3-fit-day'));
        var d = days().filter(function(x){ return x.day === day; })[0];
        var pts = d ? (((t3MapPoints([d], state.removed).days[0] || {}).points) || []) : [];
        if (pts.length < 2) return;
        var frame = box.querySelector('.t3-dh-frame');
        var holder = document.createElement('div');
        holder.className = 't3-dh-live';
        frame.appendChild(holder);
        try {
          var m = L.map(holder, { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false, tap: false });
          L.tileLayer(MAP_TILES, { maxZoom: 15 }).addTo(m);
          var color = dayColor(day), line = [];
          pts.forEach(function(p){
            line.push([p.lat, p.lng]);
            L.marker([p.lat, p.lng], { interactive: false, keyboard: false, icon: L.divIcon({ className: 't3-pin', html: '<span style="background:' + color + '">' + p.n + '</span>', iconSize: [24, 24], iconAnchor: [12, 12] }) }).addTo(m);
          });
          L.polyline(line, { color: color, weight: 3, opacity: 0.8, interactive: false }).addTo(m);
          m.fitBounds(line, { padding: [22, 22], maxZoom: 14 });
          box.classList.add('t3-dh-map--live');
        } catch (e) { if (holder.parentNode) holder.parentNode.removeChild(holder); }
      });
    }
    if (fitObserver) fitObserver.disconnect();
    if (!('IntersectionObserver' in window)) { Array.prototype.forEach.call(boxes, draw); return; }
    fitObserver = new IntersectionObserver(function(entries){ entries.forEach(function(en){ if (en.isIntersecting) { fitObserver.unobserve(en.target); draw(en.target); } }); }, { rootMargin: '200px 0px' });
    Array.prototype.forEach.call(boxes, function(b){ fitObserver.observe(b); });
  }
  // If a map image fails to load, the card drops its map column instead of showing a broken image.
  function watchStaticMaps(){
    Array.prototype.forEach.call(resultEl.querySelectorAll('.t3-dh-map--static img'), function(img){
      function fail(){ var h = img.closest ? img.closest('.t3-day-head--map') : null; if (h) h.classList.add('t3-dh-nomap'); }
      if (img.complete && img.naturalWidth === 0 && img.getAttribute('src')) fail();
      else img.addEventListener('error', fail, { once: true });
    });
  }
  function dayHtml(d, counts){
    var img = REGION_IMAGES[d.region];
    // The day header spans the content width (16px / 32px side padding, at
    // most 1116px), so the browser picks the 640px thumbnail on phones and
    // the full-size photo on wider screens.
    var imgHtml = img ? '<img class="t3-day-img" src="' + esc(img.src) + '"' + (img.srcset ? ' srcset="' + esc(img.srcset) + '" sizes="(max-width: 640px) calc(100vw - 32px), (max-width: 1180px) calc(100vw - 64px), 1116px"' : '') + ' alt="" loading="lazy" decoding="async">' : '';
    var dayStops = d.stops.filter(function(s){ return s.venue && !state.removed[d.day + '-' + s.daypart]; });
    var maps = t3MapsUrl(dayStops.map(function(s){ return tripQuery(s.venue); }));
    // Every day gets the same header (2026-10-18): its own map with its stops, and "N stops · km". A later day in the same
    // town used to show the town photo with neither. A region without a map keeps the photo header, with the same line.
    var meta = dayMeta(d);
    var head = MAP_HEADERS[d.region] && MAP_HEADERS[d.region].assets ? mapHeadHtml(d, MAP_HEADERS[d.region], maps) : ('<div class="t3-day-head">' + imgHtml + '<div class="t3-day-scrim"></div>'
      + '<div class="t3-day-headin"><div><p class="t3-eyebrow">' + esc(tx('tripv3.day', { n: d.day })) + '</p><h3 class="t3-day-title" id="t3-day-title-' + d.day + '"><span class="t3-sr">' + esc(tx('tripv3.day', { n: d.day })) + ' \u00b7 </span>' + esc(d.regionLabel || tx('${SITE_PAGE.i18nAreaKey}')) + '</h3>'
      + (meta.length ? '<p class="t3-dh-meta">' + meta.map(esc).join(' \u00b7 ') + '</p>' : '')
      + (d.theme && d.theme.label ? '<p class="t3-day-theme">' + esc(tx('tripv3.plannedAround', { theme: d.theme.label })) + '</p>' : '') + '</div>'
      + '<div class="t3-day-actions"><button type="button" class="t3-btn" data-t3-regen-day="' + d.day + '">' + esc(tx('tripv3.regenDay')) + '</button>'
      + '<button type="button" class="t3-btn" data-t3-add-day="' + d.day + '">' + esc(tx('tripv3.addDay')) + '</button>'
      + (maps ? '<a class="t3-btn" ' + hrefAttr(maps) + ' target="_blank" rel="noopener" data-t3-map-day>' + esc(tx('tripv3.mapDay')) + '</a>' : '') + '</div></div></div>');
    // A label of its own for each day (2026-10-19): "Day 1 · Whistler", not "Whistler" twice.
    return '<section class="t3-day" id="t3-day-' + d.day + '" aria-label="' + esc(tx('tripv3.day', { n: d.day }) + ' \u00b7 ' + (d.regionLabel || tx('${SITE_PAGE.i18nAreaKey}'))) + '">'
      + head
      + (d.driveIn ? '<p class="t3-leg t3-leg-drive t3-drive-in">' + esc(t3DriveText(d.driveIn, lang())) + '</p>' : '')
      + stopsListHtml(d.stops, function(s){ return d.day + '-' + s.daypart; }, counts)
      + '</section>';
  }
  // The plan's notes, checks and repair buttons (and its Dates control), shared by the V4 view's "More options".
  function t3PlanDetails(p){
    var html = '';
    if(p.timeBudget){
      var budget=p.timeBudget, fr=document.documentElement.lang==='fr';
      html+='<section class="t3-warnings" aria-label="'+(fr?'Options de durée':'Time budget options')+'"><h3>'+(fr?'Adaptez la sortie à votre temps':'Make this outing fit your time')+'</h3>';
      if(budget.shorter){
        html+='<p>'+esc((fr?'Option plus courte : ':'Shorter option: ')+budget.shorter.stops.join(', '))+'. '+budget.shorter.estimate.minMinutes+'–'+budget.shorter.estimate.maxMinutes+' '+(fr?'minutes estimées.':'estimated minutes.')+'</p><p>'+esc((fr?'Activités retirées : ':'Left out: ')+budget.shorter.omitted.join(', '))+'.</p>';
        html+='<button type="button" class="t3-btn" data-t3-budget="'+(budget.selected?'full':'shorter')+'">'+(fr?(budget.selected?'Revenir au plan complet':'Choisir cette option'):(budget.selected?'Return to full plan':'Use shorter option'))+'</button> ';
      }else html+='<p>'+(fr?'Aucune option plus courte ne peut être estimée sans retirer une priorité ou utiliser une durée inconnue.':'No shorter option can be estimated while keeping your priorities and using known timing allowances.')+'</p>';
      if(budget.extensionMinutes && budget.extensionMinutes<=1440)html+='<button type="button" class="t3-btn t3-btn-ghost" data-t3-time="'+budget.extensionMinutes+'">'+(fr?'Prévoir ':'Allow ')+budget.extensionMinutes+' '+(fr?'minutes pour le plan complet':'minutes for the full plan')+'</button>';
      html+='<p>'+(fr?'Estimations uniquement : trajets réels et horaires restent à confirmer.':'Estimates only: actual routes and opening-hour sequencing still need confirmation.')+'</p></section>';
    }
    var timeline=t3TimelineRows(p,state.removed);
    if(timeline.length){
      var french=lang()==='fr',clock=function(m){return t3LocalTimes(String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0'),lang())+(m>=1440?(french?' (+1 jour)':' (+1 day)'):'');};
      // One "Confirm times before you go" line per day (2026-10-18), not "Provisional timing" on every row.
      var confirmDays={};timeline.forEach(function(row){if(!row.notScheduledMeal&&(row.status==='provisional'||row.status==='unverified'))confirmDays[row.day]=true;});
      // 2026-10-21: folded by default. Each stop card already shows its time, and the full list pushed the day cards
      // three or four screens down on a phone.
      var stopCount=timeline.filter(function(r){return !r.notScheduledMeal;}).length;
      html+='<details class="t3-warnings t3-timeline" aria-label="'+(french?'Horaire du voyage':'Trip timeline')+'"><summary><strong>'+(french?'Votre horaire':'Your timeline')+'</strong> · '+(french?stopCount+(stopCount===1?' arrêt':' arrêts')+', heures et trajets':stopCount+(stopCount===1?' stop':' stops')+', times and travel')+'</summary><p>'+(french?'Visites et trajets estimés; heures des événements indiquées par les fiches. Confirmez avant de partir.':'Visits and travel are estimates; event times come from listings. Confirm before visiting.')+'</p><ol>'+timeline.map(function(row,n){
        var time=row.notScheduledMeal?(french?'Non planifié':'Not scheduled'):row.bookDeparture?(row.bookLabel&&row.bookLabel.length===2?row.bookLabel[french?1:0]:french?'Réservez une heure de départ':'Book a departure time'):Number.isFinite(row.startMinutes)?clock(row.startMinutes)+(Number.isFinite(row.endMinutes)?'–'+clock(row.endMinutes):' · '+(french?'fin inconnue':'end unknown')):(french?'Horaire à confirmer':'Timing unverified');
        if(row.mealWindow)time=(french?'Arrivée possible pour le souper : ':'Possible dinner arrival: ')+clock(row.mealWindow.earliestStartMinutes)+'–'+clock(row.mealWindow.latestStartMinutes);
        var detail=[];
        if(row.mealWindow)detail.push(french?'Fenêtre conditionnelle selon les horaires indiqués; trajet et service en cuisine à confirmer. Aucun horaire de visite fixé.':'Conditional window based on listed hours; travel and kitchen service need confirmation. No visit time is scheduled.');
        if(Number.isFinite(row.transferMinutes)&&row.transferMinutes>0)detail.push((french?'Trajet estimé : ':'Estimated travel: ')+row.transferMinutes+' min');
        if(row.arrivalAllowanceMinutes>0)detail.push((french?'Marge d’arrivée : ':'Arrival allowance: ')+row.arrivalAllowanceMinutes+' min');
        // Round 12 (2026-10-20): a gap of a few minutes is not a "free interval" (a one-minute gap was shown).
        // Round 15b (2026-10-20): said in plain words, with hours ("Free time before this stop: about 3 hr 15 min"), not as
        // a provisional interval in minutes.
        var freeTimeText=function(gm){var gh=Math.floor(gm/60),gr=gm%60;return (french?'Temps libre avant cet arrêt : ':'Free time before this stop: ')+(gh?(french?'environ '+gh+' h'+(gr?' '+String(gr).padStart(2,'0'):''):'about '+gh+' hr'+(gr?' '+gr+' min':'')):gm+' min');};
        if(row.gapMinutes>=10)detail.push(freeTimeText(row.gapMinutes));
        if(row.shortWalkSelected)detail.push(french?'Promenade courte · durée estimée de 30 à 60 min':'Short walk · allow 30–60 min');
        if(row.daylight){
          if(Number.isFinite(row.daylight.sunriseMinutes))detail.push((french?'Lumière du jour estimée : ':'Estimated daylight: ')+clock(row.daylight.sunriseMinutes)+'–'+clock(row.daylight.sunsetMinutes));
          // Round 12: the sunset margin only when the visit ends within two hours of sunset (not on a morning hike).
          if(row.daylight.marginMinutes&&!(Number.isFinite(row.daylight.sunsetMinutes)&&Number.isFinite(row.endMinutes)&&row.daylight.sunsetMinutes-row.endMinutes>120))detail.push((french?'Marge avant le coucher du soleil : ':'Margin before sunset: ')+row.daylight.marginMinutes+' min');
          if(row.daylight.status!=='estimated')detail.push(row.daylight.status==='conflict'?(french?'Conflit avec la lumière du jour · partez plus tôt':'Daylight conflict · start earlier'):(french?'Lumière du jour à confirmer':'Daylight unverified'));
        }
        if(row.notScheduledMeal)detail.push(french?'Aucun restaurant ne convient avant l’événement.':'No restaurant fits before the event.');
        else if(row.status==='unmet')detail.push(french?'Conflit d’horaire':'Timing conflict');
        var nextRow=timeline[n+1],lastOfDay=!nextRow||nextRow.day!==row.day;
        // The drive from the last town opens a road-trip day (2026-10-19), with when to leave when the first stop is timed.
        var dayRow=(n===0||timeline[n-1].day!==row.day)?(p.days||[]).filter(function(x){return x.day===row.day;})[0]:null;
        var driveLi=dayRow&&dayRow.driveIn?'<li style="margin:0 0 1rem;overflow-wrap:anywhere"><strong>'+esc((french?'Jour ':'Day ')+row.day+' · '+(Number.isFinite(row.startMinutes)&&!row.notScheduledMeal?(french?'départ vers ':'leave about ')+clock(Math.max(0,row.startMinutes-dayRow.driveIn.maxMinutes)):(french?'avant le premier arrêt':'before the first stop')))+'</strong><br>'+esc(t3DriveText(dayRow.driveIn,lang()))+'</li>':'';
        return driveLi+'<li style="margin:0 0 1rem;overflow-wrap:anywhere"><strong>'+esc((french?'Jour ':'Day ')+row.day+' · '+time)+'</strong><br>'+esc(row.notScheduledMeal?(french?'Souper non planifié':'Dinner not scheduled'):row.name)+(detail.length?'<br><small>'+esc(detail.join(' · '))+'</small>':'')+'</li>'
          +(lastOfDay&&confirmDays[row.day]?'<li class="t3-confirm-day" style="margin:0 0 1rem;list-style:none"><small>'+esc(french?'Jour '+row.day+' : confirmez les heures avant de partir.':'Day '+row.day+': Confirm times before you go.')+'</small></li>':'');
      }).join('')+'</ol></details>';
    }
    var schedHtml='';
    if(['itinerary','outing','multi_day','day_plan'].indexOf(p.kind)!==-1){
      var timingFr=lang()==='fr',selectedDate=state.overrides.startDate||(p.schedule||[])[0]?.date||'',selectedMinutes=state.overrides.startMinutes;
      var timeValue=selectedMinutes!==undefined?String(Math.floor(selectedMinutes/60)).padStart(2,'0')+':'+String(selectedMinutes%60).padStart(2,'0'):'';
      // Closed until a date or time is set, so the plan's stops come first on a phone (2026-10-14).
      var schedOpen=!!(state.overrides.startDate||selectedMinutes!==undefined);
      schedHtml='<details class="t3-sched"'+(schedOpen?' open':'')+' aria-label="'+(timingFr?'Date et départ':'Date and departure')+'"><summary><h3>'+(timingFr?'Dates et heure de départ':'Dates & start time')+'</h3></summary><div style="display:flex;flex-wrap:wrap;gap:1rem"><label>'+(timingFr?'Date de départ':'Trip start date')+'<br><input type="date" data-t3-override="startDate" aria-label="'+(timingFr?'Date de départ':'Trip start date')+'" value="'+esc(selectedDate)+'"></label><label>'+(timingFr?'Heure de départ':'Start time')+'<br><input type="time" data-t3-override="startMinutes" aria-label="'+(timingFr?'Heure de départ':'Start time')+'" value="'+esc(timeValue)+'"></label></div><p>'+(timingFr?'Heure locale ${SITE_PAGE.timeLabelFr}. Les événements conservent leurs heures indiquées.':'${SITE_PAGE.timeLabel} local time. Events keep their listed times.')+'</p></details>';
    }
    if(p.shortWalkRepairs && !Object.keys(state.removed).length){
      var swFr=lang()==='fr';
      html+='<section class="t3-warnings" aria-label="'+(swFr?'Une promenade plus courte':'A shorter walk')+'"><h3>'+(swFr?'Gardez votre heure de départ':'Keep your departure time')+'</h3><p>'+(swFr?'Choisissez une promenade facile au même endroit. Durée estimée de 30 à 60 minutes; confirmez le sentier, les horaires et les conditions. Les autres journées restent inchangées.':'Choose an easy walk at the same place. Allow 30–60 minutes; confirm the route, hours and conditions. The other days stay unchanged.')+'</p>'+p.shortWalkRepairs.map(function(sw){return '<button type="button" data-t3-short-walk="'+sw.venueId+'">'+esc((swFr?'Jour ':'Day ')+sw.day+(swFr?' : promenade courte à ':' — short walk at ')+sw.name)+'</button>';}).join(' ')+'</section>';
    }
    if(p.dayDepartureRepairs && !Object.keys(state.removed).length){
      var drFr=lang()==='fr';
      html+='<section class="t3-warnings" aria-label="'+(drFr?'Ajuster une journée':'Adjust an individual day')+'"><h3>'+(drFr?'Corriger la lumière du jour':'Fix a daylight conflict')+'</h3><p>'+(drFr?'Conservez les mêmes arrêts et les autres journées. Horaires provisoires : confirmez les durées et les conditions.':'Keep the same stops and the other days. Provisional times: confirm durations and conditions.')+'</p>'+p.dayDepartureRepairs.map(function(dr){var drTime=clockLabel(dr.startMinutes);return '<button type="button" data-t3-day-start="'+dr.day+'" data-t3-minutes="'+dr.startMinutes+'">'+(drFr?'Jour ':'Day ')+dr.day+(drFr?' : essayer un départ à ':' — try departing at ')+drTime+'</button>';}).join(' ')+'</section>';
    }
    if(p.earlierDeparture && !Object.keys(state.removed).length){
      var ed=p.earlierDeparture,edFr=lang()==='fr',edTime=clockLabel(ed.startMinutes);
      html+='<section class="t3-warnings" aria-label="'+(edFr?'Ajuster pour la lumière du jour':'Adjust for daylight')+'"><h3>'+(edFr?'Partez plus tôt pour cette activité':'Start earlier for this activity')+'</h3><p>'+(edFr?'Les mêmes arrêts, dans le même ordre, avec des horaires compatibles avec la lumière du jour estimée.':'The same stops, in the same order, with times that fit the estimated daylight window.')+' '+(ed.provisional?(edFr?'Suggestion provisoire : confirmez les horaires, les durées et les conditions.':'Provisional suggestion: confirm hours, durations and conditions.'):(edFr?'Durées et trajets estimés; confirmez avant de partir.':'Durations and travel are estimates; confirm before visiting.'))+'</p><button type="button" data-t3-later-start="'+ed.startMinutes+'">'+(edFr?'Essayer un départ à ':'Try departing at ')+edTime+'</button></section>';
    }
    if(p.laterDeparture && !Object.keys(state.removed).length){
      var ld=p.laterDeparture,ldFr=lang()==='fr',ldTime=clockLabel(ld.startMinutes);
      html+='<section class="t3-warnings" aria-label="'+(ldFr?'Moins d’attente':'Less waiting')+'"><h3>'+(ldFr?'Évitez une longue pause':'Avoid a long gap')+'</h3><p>'+(ldFr?'Les mêmes arrêts avec environ '+ld.savedMinutes+' minutes d’attente en moins.':'The same stops with about '+ld.savedMinutes+' fewer minutes waiting.')+' '+(ld.provisional?(ldFr?'Suggestion provisoire : confirmez les horaires et durées.':'Provisional suggestion: confirm hours and durations.'):(ldFr?'Horaires indiqués vérifiés; durées et trajets estimés.':'Checked against listed hours; durations and travel are estimates.'))+'</p><button type="button" data-t3-later-start="'+ld.startMinutes+'">'+(ldFr?'Essayer un départ à ':'Try departing at ')+ldTime+'</button></section>';
    }
    // Dates read as dates (2026-10-19), never 2026-10-21.
    var niceIso=function(iso){ return /^\\d{4}-\\d{2}-\\d{2}$/.test(iso||'') ? new Date(iso+'T12:00:00Z').toLocaleDateString(lang()==='fr'?'fr-CA':'en-CA',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'}) : String(iso||''); };
    if(p.eventAlternatives && p.eventAlternatives.length){
      var eaFr=lang()==='fr';
      html+='<section class="t3-warnings" aria-label="'+(eaFr?'Événements à d’autres dates':'Events on nearby dates')+'"><h3>'+(eaFr?'Si vos dates sont flexibles':'If your dates are flexible')+'</h3><p>'+(eaFr?'Ces événements du même type sont en dehors des dates du voyage. Ils ne sont pas ajoutés au programme. Consultez la fiche, puis choisissez une date pour refaire le programme en gardant votre demande.':'These events of the requested type fall outside your trip dates. They are not added to your itinerary. Check the listing, then choose a date to replan while keeping your request.')+'</p><ul>'+p.eventAlternatives.map(function(e){var eventDate=String(e.startDate||''),planDate=String(e.suggestedDate||eventDate),eventUrl=typeof e.url==='string'&&e.url.charAt(0)==='/'&&e.url.charAt(1)!=='/'?e.url:null,planDateLabel=/^\\d{4}-\\d{2}-\\d{2}$/.test(planDate)?new Date(planDate+'T12:00:00Z').toLocaleDateString(eaFr?'fr-CA':'en-CA',{month:'short',day:'numeric'}):'',choose=/^\\d{4}-\\d{2}-\\d{2}$/.test(planDate)?'<button type="button" class="t3-act" data-t3-event-date="'+esc(planDate)+'">'+(eaFr?'Planifier le ':'Plan for ')+esc(planDateLabel)+'</button>':'';return '<li>'+(eventUrl?'<a '+hrefAttr(eventUrl)+'>'+esc(e.name)+'</a>':esc(e.name))+(eventDate?' — '+esc(niceIso(eventDate)+(e.endDate&&e.endDate!==eventDate?' – '+niceIso(e.endDate):'')):'')+(e.time?' · '+esc(e.time):'')+' '+choose+'</li>';}).join('')+'</ul></section>';
    }
    if(p.accessConflicts && p.accessConflicts.length){
      var acFr=lang()==='fr';
      html+='<section class="t3-warnings" aria-label="'+(acFr?'Accès à confirmer':'Potential access conflict')+'"><h3>'+(acFr?'L’accès du matin est à confirmer':'Morning access needs confirmation')+'</h3><p>'+(acFr?'La fiche limite l’accès les jours d’école. La date demandée est en semaine; nous ne savons pas si l’école est ouverte ce jour-là. Cet arrêt n’est pas programmé. Confirmez avec l’exploitant ou choisissez une autre heure.':'The listing limits access on school days. Your requested date is a weekday; we do not know whether school is in session that day. This stop is not scheduled. Confirm with the operator or choose a different time.')+'</p>'+p.accessConflicts.map(function(a){return '<p><strong>'+esc(a.name)+'</strong> — '+esc(a.source)+(safeUrl(a.url)?' <a '+hrefAttr(a.url)+'>'+(acFr?'Consulter la fiche':'Check access details')+'</a>':'')+'</p>'+(a.alternatives&&a.alternatives.length?'<p>'+(acFr?'Autres lieux pour cette activité, non ajoutés au programme; confirmez leur accès et leurs horaires :':'Other places for this activity, not added to the itinerary; confirm their access and hours:')+'</p><ul>'+a.alternatives.filter(function(v){return safeUrl(v.url);}).map(function(v){return '<li><a '+hrefAttr(v.url)+'>'+esc(v.name)+'</a></li>';}).join('')+'</ul>':'');}).join('')+'</section>';
    }
    var nextSteps=t3PlanNextSteps(p);
    if(nextSteps.length){
      var nextFr=lang()==='fr';
      html+='<section class="t3-warnings" aria-label="'+(nextFr?'Avant de partir':'Before you go')+'"><h3>'+(nextFr?'Avant de partir':'Before you go')+'</h3><ul>'+nextSteps.map(function(step){
        if(step.kind==='timing')return '<li>'+esc(step.name)+' — '+esc(t3TimingChecklist(step,nextFr))+(step.url?' <a '+hrefAttr(nextFr?t3FrenchHref(step.url,step.urlFr):step.url)+'>'+(nextFr?'Voir la fiche':'Check venue details')+'</a>':'')+'</li>';
        if(step.kind==='event_timing'&&step.name)return '<li>'+esc(step.name)+' — '+esc(t3TimingChecklist(step,nextFr))+(step.url?' <a '+hrefAttr(step.url)+'>'+(nextFr?'Voir l’événement':'Check event details')+'</a>':'')+'</li>';
        if(step.kind==='event_timing')return '<li>'+esc(t3TimingChecklist(step,nextFr))+' <a href="/whats-on">'+(nextFr?'Voir les événements':'Check events')+'</a></li>';
        // Distillery test 3 (2026-11-13): a named place that's closed that day says only why ("Bench Road Spirits (test) is
        // closed Mondays · try Tue–Sun."), not the visitor's whole request in lower case before it.
        if(step.venue&&t3MissingClosedText(step,nextFr))return '<li>'+esc(t3MissingClosedText(step,nextFr))+(step.url&&safeUrl(step.url)?' <a '+hrefAttr(step.url)+'>'+(nextFr?'Voir les fiches':'Browse listings')+'</a>':'')+'</li>';
        return '<li>'+esc(nextFr?(step.labelFr||t3FrenchText(step.label)):step.label)+' — '+(t3MissingClosedText(step,nextFr)?esc((nextFr?'Non inclus : ':'Not included: ')+t3MissingClosedText(step,nextFr)):(nextFr?'non inclus. Essayez une autre date ou destination, ou modifiez votre demande.':'Not included. Try another date or destination, or edit your request.'))+(step.url&&safeUrl(step.url)?' <a '+hrefAttr(step.url)+'>'+(nextFr?'Voir les fiches':'Browse listings')+'</a>':'')+(step.kind==='missing_event'?' <a href="/whats-on">'+(nextFr?'Voir les événements':'Check events')+'</a>':'')+t3OptionalAlternativesHtml(step,nextFr,esc)+'</li>';
      }).join('')+'</ul></section>';
    }
    html += requirementSummaryBlock(p);
    if(p.sparseRecovery){
      var sr=p.sparseRecovery, srFr=lang()==='fr';
      html+='<section class="t3-warnings" aria-label="'+(srFr?'Options pour les journées libres':'Options for activity gaps')+'"><h3>'+(srFr?'Adapter ce voyage':'Make this trip fit')+'</h3><p>'+(srFr?'Certaines journées n’ont aucune autre activité correspondante. Choisissez une option; votre plan ne change pas automatiquement.':'Some days have no additional matching activity. Choose an option; your plan stays unchanged until you do.')+'</p>';
      if(sr.shorterDays)html+='<button type="button" class="t3-btn" data-t3-shorten="'+sr.shorterDays+'">'+(srFr?'Essayer '+sr.shorterDays+' jour(s)':'Try '+sr.shorterDays+' day(s)')+'</button> ';
      if(sr.region&&REGIONS.some(function(r){return r.slug===sr.region;})){html+='<a class="t3-btn t3-btn-ghost" '+hrefAttr('/'+sr.region)+'>'+(srFr?'Voir les lieux de cette région':'Review local places')+'</a>';}
      html+='</section>';
    }
    html += t3ListingGapSummaryHtml(p,lang()==='fr',esc);
    html += warningSummaryHtml(p);
    return { html: html, schedHtml: schedHtml };
  }
  function warningSummaryHtml(p){
    var stops=(p.days||[]).reduce(function(all,d){return all.concat(d.stops||[]);},[]).concat((p.itinerary||{}).stops||[],(p.outing||{}).stops||[],p.recommendations||[]);
    var missingEvents=t3PlanNextSteps(p).filter(function(step){return step.kind==='missing_event';});
    var visible=[], repeated=[];
    (p.warnings||[]).forEach(function(w){
      if(missingEvents.some(function(step){return w.indexOf('Not met: '+step.label)===0||w.indexOf('Non satisfait : '+t3FrenchText(step.label))===0;}))return;
      var duplicate=stops.some(function(s){
        var name=s.venue?s.venue.name:s.event?s.event.name:null;
        var prefix=name?name+': ':'';
        var body=w.slice(prefix.length);
        return prefix && w.indexOf(prefix)===0 && (body.indexOf('Provisional visit')===0 || body.indexOf('Visite provisoire')===0) && s.scheduleNote && s.scheduleNote.indexOf(body)===0;
      });
      (duplicate?repeated:visible).push(w);
    });
    var list=function(items){return '<ul>'+items.map(function(w){return '<li>'+esc(w)+'</li>';}).join('')+'</ul>';};
    var html=visible.length?'<div class="t3-warnings" role="note">'+list(visible)+'</div>':'';
    if(repeated.length)html+='<details class="t3-warnings"><summary>'+(lang()==='fr'?'Détails horaires déjà indiqués avec vos arrêts':'Timing details already shown with your stops')+' ('+repeated.length+')</summary>'+list(repeated)+'</details>';
    return html;
  }
  function droppedHtml(p, fr){
    var dropped = t3DroppedRequests(p);
    if (!dropped.length) return '';
    var q = function(w){ return (fr ? '«\u00a0' : '“') + esc(w) + (fr ? '\u00a0»' : '”'); };
    return '<details open><summary>' + esc(fr ? 'Non utilisé' : 'Not used') + ' (' + dropped.length + ')</summary><ul>' + dropped.map(function(w){ return '<li>' + q(w) + ' — ' + esc(fr ? 'le planificateur n’a pas pu l’appliquer à ce plan' : 'the planner couldn’t apply this to the plan') + '</li>'; }).join('') + '</ul></details>';
  }
  // When every request matched, the check is good news, not a warning: one quiet line that opens to the details.
  function requirementSummaryBlock(p){
    var html = requirementSummaryHtml(p);
    var checks = p.requirementResults || [];
    // A request the planner could not use (2026-10-19) means it is not "all matched": the checks stay open and list it.
    if (html && t3DroppedRequests(p).length) return html.slice(0, html.length - ('</' + 'section>').length) + droppedHtml(p, lang() === 'fr') + '</' + 'section>';
    if (!html || !checks.every(function(i){ return i.status === 'satisfied'; })) return html;
    var fr = lang() === 'fr';
    var h3End = html.indexOf('</' + 'h3>');
    var inner = html.slice(h3End + 5, html.length - ('</' + 'section>').length);
    return '<details class="t3-checks"><summary>' + esc(checks.length === 1 ? (fr ? '✓ Votre demande correspond à une fiche' : '✓ Your request matched a listing') : (fr ? '✓ Vos ' + checks.length + ' demandes correspondent à des fiches' : '✓ All ' + checks.length + ' of your requests matched a listing')) + '</summary>' + inner + '</details>';
  }
  function requirementSummaryHtml(p){
    var checks = p.requirementResults || [];
    if (!checks.length) return '';
    var fr = lang() === 'fr';
    var titles = fr ? ['Demandes vérifiées', 'Correspondances', 'Manquant', 'À confirmer'] : ['Requests checked', 'Matched', 'Missing', 'Needs confirmation'];
    var names = fr ? {museum:'musée', gallery:'galerie', pottery:'atelier de poterie', spa:'spa', easy_walk:'promenade facile', walk:'promenade', sunset:'point de vue au coucher du soleil', cafe:'café', restaurant:'restaurant', winery:'vignoble', rainy:'activité intérieure', duration:'durée', price_limit:'coût total', 'exact budget':'budget exact', 'party size':'taille du groupe', 'age suitability':'âge des enfants', accessibility:'accessibilité'} : {pottery:'pottery class', easy_walk:'easy walk', sunset:'sunset viewpoint', cafe:'coffee', rainy:'indoor suitability', duration:'visit duration', price_limit:'total cost'};
    var statuses = ['satisfied', 'unmet', 'unverified'];
    return '<section class="t3-warnings" aria-label="' + esc(titles[0]) + '"><h3>' + esc(titles[0]) + '</h3><p>' + esc(fr ? 'Les correspondances concernent les fiches du site. Les disponibilités, les réservations et le temps de trajet restent à confirmer.' : 'Matches refer to listing information. Availability, reservations and travel timing still need confirmation.') + '</p>' + statuses.map(function(status, n){
      var items = checks.filter(function(i){ return i.status === status; });
      if (!items.length) return '';
      return '<details><summary>' + esc(titles[n + 1]) + ' (' + items.length + ')</summary><ul>' + items.map(function(i){
        var value = i.kind === 'duration' || i.kind === 'price_limit' || i.kind === 'rainy' ? i.kind : i.value;
        var label = names[value] || String(value).replace(/_/g, ' ');
        if (i.kind === 'days') label = i.value + (fr ? ' jour(s)' : ' day(s)');
        // Distillery test 3: the place's name, not the visitor's request in lower case ("monday in kelowna bench road …").
        if (i.kind === 'venue') label = i.venueName || i.sourceText || label;
        if (i.reason && i.sourceText && (i.kind === 'venue' || i.sourceText.length > 25) && String(i.reason).indexOf(i.sourceText) >= 0) return '<li>' + esc(label) + ' — ' + esc(String(i.reason).split(i.sourceText).join(label)) + '</li>';
        if (i.kind.indexOf('excluded_') === 0) label = (fr ? 'Sans ' : 'No ') + label;
        return '<li>' + esc(label) + (i.reason ? ' — ' + esc(i.reason) : '') + '</li>';
      }).join('') + '</ul></details>';
    }).join('') + '</section>';
  }
  function render(focus){
    // V4 (2026-11-20): a day-by-day plan or a short outing in the simple view; lists, events and the rest as before.
    if (V4 && v4Handles(state.last)) return v4Render(focus);
    if (V4) v4Leave();
    var p = t3LocalTimes(lang()==='fr' ? t3FrenchPlan(state.last) : state.last, lang());
    renderedVenueCardAnchors = {};
    renderedPhotos = {};
    var counts = nameCounts();
    var planKinds = p.kind === 'multi_day' || p.kind === 'day_plan';
    var hasStops = planKinds || (p.kind === 'outing' && p.outing) || (p.kind === 'itinerary' && p.itinerary && (p.itinerary.stops || []).length);
    var regen = hasStops ? tx('tripv3.regenPlan') : ((p.kind === 'recommendations' || p.kind === 'discover') && (p.recommendations || []).length ? tx('tripv3.showOthers') : null);
    // The rainy-day backups are shown up front with links, so their note is not repeated under "How this plan was made".
    var rainNote = /^(?:If it rains:|S’il pleut :)/;
    var notes = (p.notes || []).filter(function(n){ return (p.contextNotes || []).indexOf(n) === -1 && !((p.rainBackup || []).length && rainNote.test(n)); });
    var rainHtml = (p.rainBackup || []).length ? '<p class="t3-expect t3-rain">' + esc(lang() === 'fr' ? 'S’il pleut : ' : 'If it rains: ') + p.rainBackup.map(function(v){ var u = placeUrl(v); return u ? '<a ' + hrefAttr(u) + '>' + esc(v.name) + '</a>' : esc(v.name); }).join(lang() === 'fr' ? ' ou ' : ' or ') + esc(lang() === 'fr' ? ' — des options intérieures à proximité pour remplacer une plage ou une sortie en plein air.' : ' — indoor backups nearby, to swap in for a beach or outdoor stop.') + '</p>' : '';
    var html = '<div class="t3-plan"><header class="t3-plan-head"><p class="t3-eyebrow">' + esc(tx('tripv3.yourPlan')) + '</p>'
      + (p.eventAmbiguity ? '<section class="t3-warnings" role="alert" aria-live="polite"><p>' + esc(lang()==='fr' ? 'Plusieurs événements correspondent à «'+p.eventAmbiguity.phrase+'». Choisissez celui que vous voulez ajouter à votre sortie :' : 'More than one listed event matches “'+p.eventAmbiguity.phrase+'”. Choose the one you want to add to your outing:') + '</p><div class="t3-event-choices">' + p.eventAmbiguity.candidates.map(function(name,i){var id=p.eventAmbiguity.candidateIds&&p.eventAmbiguity.candidateIds[i];return Number.isSafeInteger(id)&&id>0?'<button type="button" class="t3-btn t3-btn-ghost" data-t3-event-choice="'+id+'">'+esc(name)+'</button>':'';}).join('') + '</div></section>' : '')
      + '<h2 class="t3-headline" id="t3Headline" tabindex="-1">' + esc(p.headline || p.summary) + '</h2>'
      + '<div class="t3-plan-actions">'
      + (hasStops ? '<button type="button" class="t3-btn" data-t3-add-all aria-describedby="t3PlanStatus">' + esc(tx('tripv3.addAll')) + '</button>' : '')
      + (regen ? '<button type="button" class="t3-btn t3-btn-ghost" data-t3-regen>' + esc(regen) + '</button>' : '')
      + '<button type="button" class="t3-btn t3-btn-ghost" data-t3-share>' + esc(tx('tripv3.share')) + '</button>'
      + '<button type="button" class="t3-btn t3-btn-ghost" data-t3-view-trip hidden>' + esc(tx('tripv3.viewTrip')) + '</button>'
      + '</div><p class="t3-plan-status" id="t3PlanStatus" role="status" aria-live="polite"></p>'
      + '<details class="t3-details"><summary>' + esc(lang() === 'fr' ? 'Notes sur le plan' : 'Planning notes') + '</summary>'
      + understoodHtml(p)
      + ((p.story && p.story.text) || (p.experience && p.experience.text) ? '<p class="t3-expect t3-story">' + esc(String((p.story && p.story.text) || p.experience.text).replace(/([^.])\\.\\.(?=\\s|$)/g, '$1.')) + '</p><button type="button" class="t3-story-more" data-t3-story-more aria-expanded="false">' + esc(lang() === 'fr' ? 'Lire tout le plan' : 'Read the whole plan') + '</button>' : '')
      + ((p.contextNotes || []).length ? '<p class="t3-expect">' + p.contextNotes.map(esc).join(' ') + '</p>' : '')
      + rainHtml
      // Winter: skiing is suggested, not forced (2026-10-25).
      + (p.skiSuggestion && state.text ? '<p class="t3-expect t3-ski-suggest">' + esc(lang() === 'fr' ? p.skiSuggestion.textFr : p.skiSuggestion.text) + ' <a ' + hrefAttr(((location.pathname + '/').indexOf('/fr/') === 0 ? '/fr/trip' : '/trip') + '?q=' + encodeURIComponent(state.text + ' ' + (lang() === 'fr' ? p.skiSuggestion.addFr : p.skiSuggestion.add))) + '>' + esc(lang() === 'fr' ? p.skiSuggestion.labelFr : p.skiSuggestion.label) + ' \u2192</a></p>' : '')
      + '</details>'
      + (notes.length ? '<details class="t3-details"><summary>' + esc(tx('tripv3.howMade')) + '</summary><ul>' + notes.map(function(n){ return '<li>' + esc(n) + '</li>'; }).join('') + '</ul></details>' : '')
      + '</header>';
    var aboveStopsLength = html.length;
    var detailsOut = t3PlanDetails(p), schedHtml = detailsOut.schedHtml;
    html += detailsOut.html;
    var tripDetails = html.slice(aboveStopsLength);
    html = html.slice(0, aboveStopsLength);
${d.stays ? "    html += t3StayCardHtml();\n" + (d.viator ? "    if (!t3StayData()) html += t3ViatorAloneHtml();\n" : '') : ''}    // Dates and the trip map share one tidy row of tools above the days (2026-10-14).
    if (planKinds && days().length) {
      html += '<div class="t3-tools">' + schedHtml + '<div class="t3-map-slot" data-t3-map-slot></div></div>';
      // Round 12 (2026-10-20): French day tabs say « Squamish et Whistler » (the plan's own days are not translated).
      if (days().length > 1) html += '<nav class="t3-daynav" aria-label="' + esc(tx('tripv3.jumpLabel')) + '">' + days().map(function(d){ return '<a ' + hrefAttr('#t3-day-' + d.day) + '>' + esc(tx('tripv3.day', { n: d.day })) + (d.regionLabel ? ' · ' + esc(lang() === 'fr' ? String(d.regionLabel).replace(/ and /g, ' et ') : d.regionLabel) : '') + '</a>'; }).join('') + '</nav>';
      html += (p.days || []).map(function(d){ return dayHtml(d, counts); }).join('');
    } else if (p.kind === 'outing' && p.outing) {
      html += schedHtml ? '<div class="t3-tools">' + schedHtml + '</div>' : '';
      html += '<h3 class="t3-section-title">' + esc(tx('tripv3.yourOuting')) + '</h3>' + stopsListHtml(p.outing.stops, function(s){ return null; }, counts);
      if ((p.outing.alternates || []).length) html += '<h3 class="t3-section-title">' + esc(tx('tripv3.otherOptions')) + '</h3><div class="t3-grid">' + p.outing.alternates.map(function(a){ return cardHtml(a, null, { counts: {} }); }).join('') + '</div>';
    } else if (p.kind === 'itinerary' && p.itinerary) {
      html += schedHtml ? '<div class="t3-tools">' + schedHtml + '</div>' : '';
      var it = p.itinerary;
      html += '<h3 class="t3-section-title">' + esc(tx('tripv3.yourItinerary')) + '</h3>';
      if (it.route && it.route.regions && it.route.regions.length > 1) html += '<p class="t3-hours">' + it.route.regions.map(function(r){ return esc(r.label); }).join(' → ') + '</p>';
      html += (it.stops || []).length ? stopsListHtml(it.stops, null, counts) : '<p class="t3-empty">' + esc(tx('tripv3.noMatchParts')) + '</p>';
      (it.stops || []).forEach(function(s){ if ((s.alternates || []).length) html += '<h3 class="t3-section-title">' + esc(tx('tripv3.optionsFor', { label: String(s.label || '').toLowerCase() })) + '</h3><div class="t3-grid">' + s.alternates.map(function(a){ return cardHtml(a, null, { counts: {} }); }).join('') + '</div>'; });
    } else if ((p.kind === 'recommendations' || p.kind === 'discover') && (p.recommendations || []).length) {
      html += '<h3 class="t3-section-title">' + esc(tx('tripv3.placesFit')) + '</h3><div class="t3-grid">' + p.recommendations.map(function(s){ return cardHtml(s, null, { counts: {} }); }).join('') + '</div>';
    } else if (p.kind === 'events') {
      var ev = p.events || [];
      html += '<h3 class="t3-section-title">' + esc(tx('tripv3.whatsOn')) + '</h3>' + (ev.length ? '<div class="t3-grid">' + ev.map(function(e){ var u = placeUrl(e); return '<article class="t3-card"><div class="t3-card-top"><span>' + esc(e.dateLabel) + (e.time ? ' · ' + esc(e.time) : '') + '</span></div><h4>' + (u ? '<a ' + hrefAttr(u) + '>' + esc(e.name) + '</a>' : esc(e.name)) + '</h4>' + (u ? '<div class="t3-actions"><a class="t3-act" ' + hrefAttr(u) + '>' + esc(tx('tripv3.viewEvent')) + '</a></div>' : '') + '</article>'; }).join('') + '</div>' : '<p class="t3-empty">' + esc(tx('tripv3.nothingListed')) + '</p>');
    } else if (p.kind === 'navigate' && p.venue && safeUrl(p.venue.url)) {
      html += '<p class="t3-empty">' + esc(tx('tripv3.placeIs')) + ' <a class="t3-seeall" ' + hrefAttr(p.venue.url) + '>' + esc(tx('tripv3.openPage')) + '</a></p>';
    } else {
      html += '<p class="t3-empty">' + esc(tx('tripv3.tryTelling')) + '</p>';
    }
    // Indoor test 3 (2026-11-19): no dated show fits a show request: the theatres in town whose own words say they host it.
    html += t3ShowPlacesHtml(p, lang() === 'fr', esc, hrefAttr);
    if (hasStops${d.stays ? ' && !t3StayData()' : ''}) html += '<p class="t3-estimate" data-t3-estimate hidden aria-live="polite"></p>';
    html += tripDetails;
    if (p.seeAll && safeUrl(p.seeAll.url)) html += '<a class="t3-seeall" ' + hrefAttr(p.seeAll.url) + '>' + esc(tx('tripv3.seeAll')) + '</a>';
    html += '</div>';
    detachMap();
    resultEl.innerHTML = html;
    updateTripEstimate();
    // Round 11: French plans link to French pages (see t3FrenchHref).
    if (lang() === 'fr') Array.prototype.forEach.call(resultEl.querySelectorAll('a[href^="/"]'), function(a){ var u = a.getAttribute('href'), fr = t3FrenchHref(u, a.getAttribute('data-url-fr')); if (fr !== u) a.setAttribute('href', fr); });
    resultEl.hidden = false;
    placeMap();
    watchStaticMaps();
    fitDayMaps();
    if (howEl) howEl.hidden = true;
    if (window.__syncFavButtons) window.__syncFavButtons();
    if (window.__syncTripButtons) window.__syncTripButtons();
    refreshAddAll();
    if (focus) {
      // On a phone the plan itself comes into view (what we understood stays just above it).
      var compact = !!(mainEl && mainEl.classList.contains('is-compact'));
      var scrollTarget = (window.matchMedia && window.matchMedia('(max-width: 640px)').matches && resultEl.querySelector('.t3-plan')) || resultEl;
      // A plan link on a phone (2026-10-18): the "Edit request" bar stays on screen just above the plan, and nothing
      // lands under the sticky site header.
      if (compact && editBar && !editBar.hidden) scrollTarget = editBar;
      var siteHead = document.querySelector('header#top');
      var headH = siteHead && getComputedStyle(siteHead).position === 'sticky' ? siteHead.getBoundingClientRect().height : 0;
      var top = scrollTarget.getBoundingClientRect().top + (window.pageYOffset || 0) - headH - 8;
      // A compact (plan link) page jumps straight there; a smooth scroll can be cut short while photos load.
      try { window.scrollTo({ top: Math.max(0, top), behavior: compact ? 'auto' : 'smooth' }); } catch (e) { window.scrollTo(0, Math.max(0, top)); }
      var t = document.getElementById('t3Headline');
      if (t) { try { t.focus({ preventScroll: true }); } catch (e) { t.focus(); } }
    }
  }

  // ---- My Trip (tray) -- driven through each stop's own Add to trip button ----
  function tripSize(){
    var c = document.getElementById('tripTrayCount');
    var n = c ? parseInt(c.textContent, 10) : NaN;
    if (!isNaN(n)) return n;
    try { var t = JSON.parse(window.localStorage.getItem('${SITE_PAGE.storagePrefix}Trip') || '[]'); return Array.isArray(t) ? t.length : 0; } catch (e) { return 0; }
  }
  function planStopButtons(day){
    var seen = {}, out = [];
    Array.prototype.forEach.call(resultEl.querySelectorAll('.trip-btn[data-plan-stop]'), function(b){
      if (day && b.getAttribute('data-plan-day') !== String(day)) return;
      // Stage 5C: one stop per ref -- two same-name places are two stops.
      var n = tripKey(b) || b.getAttribute('data-trip-name');
      if (!n || seen[n]) return;
      seen[n] = true; out.push(b);
    });
    return out;
  }
  function stopsText(n){ return n === 1 ? tx('tripv3.stopOne') : tx('tripv3.stopMany', { n: n }); }
  function addState(day){
    var stops = planStopButtons(day);
    var missing = stops.filter(function(b){ return !b.classList.contains('in-trip'); }).length;
    var room = Math.max(0, TRIP_MAX_STOPS - tripSize());
    return { total: stops.length, missing: missing, room: room, state: !stops.length ? 'empty' : !missing ? 'added' : !room ? 'full' : 'ready' };
  }
  function refreshAddAll(){
    var btn = resultEl.querySelector('[data-t3-add-all]');
    if (btn) {
      var st = addState();
      btn.textContent = st.state === 'added' ? tx('tripv3.addedAll') : st.state === 'full' ? tx('tripv3.full') : st.missing < st.total ? tx('tripv3.addRemaining', { stops: stopsText(st.missing) }) : (st.total > st.room ? tx('tripv3.addSome', { stops: stopsText(st.room), max: TRIP_MAX_STOPS }) : tx('tripv3.addAll'));
      btn.setAttribute('aria-disabled', st.state === 'ready' ? 'false' : 'true');
    }
    Array.prototype.forEach.call(resultEl.querySelectorAll('[data-t3-add-day]'), function(b){
      var st = addState(b.getAttribute('data-t3-add-day'));
      b.textContent = st.state === 'added' ? tx('tripv3.addedDay') : st.state === 'full' ? tx('tripv3.full') : tx('tripv3.addDay');
      b.setAttribute('aria-disabled', st.state === 'ready' ? 'false' : 'true');
    });
  }
  function announce(text){
    var s = document.getElementById('t3PlanStatus');
    if (!s) return;
    s.textContent = '';
    setTimeout(function(){ s.textContent = text; }, 40);
  }
  // My Trip keeps the plan's days (2026-10-18): each stop's day goes in ${SITE_PAGE.storagePrefix}TripDays (ref -> day), the same store
  // the older planner used, so /my-trip groups the stops by day with a directions link per day. Saved trips without
  // days still show as one list.
  // A dated one-day outing (an itinerary: "brewery crawl Squamish afternoon" on Sat, Oct 24) has no day list, so its
  // stops are Day 1 of My Trip and keep that date (round 7: they were saved with no date at all).
  // Round 8 (2026-10-19): the date test needs a doubled backslash inside this template; a single one became "d" and
  // never matched, so a dated one-day outing still lost its date and times in My Trip.
  function datedOneDay(){
    var p = state.last;
    return !!(p && !(p.days || []).length && (p.schedule || []).some(function(r){ return r && r.day === 1 && /^\\d{4}-\\d{2}-\\d{2}$/.test(r.date || ''); }));
  }
  // The month an undated plan is for, as YYYY-MM (the next one from today), or ''.
  function planMonth(){
    var se = state.last && state.last.understood && state.last.understood.season;
    if (!se || se.named !== 'month') return '';
    var names = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
    var n = names.indexOf(String(se.label || '').toLowerCase());
    if (n < 0) return '';
    var now = new Date(), y = now.getFullYear();
    if (n < now.getMonth()) y += 1;
    return y + '-' + (n < 9 ? '0' : '') + (n + 1);
  }
  function readDays(){
    try { var m = JSON.parse(localStorage.getItem('${SITE_PAGE.storagePrefix}TripDays') || '{}') || {}; return typeof m === 'object' && !Array.isArray(m) ? m : {}; } catch (e) { return {}; }
  }
  // offset: "Add to it" puts this plan's days after the days already in My Trip (Day 1 of a second trip is Day 3).
  function rememberDays(buttons, offset){
    try {
      var dayMap = readDays();
      buttons.forEach(function(b){
        var ref = tripKey(b), d = parseInt(b.getAttribute('data-plan-day'), 10);
        if (ref && d > 0 && b.classList.contains('in-trip') && !(offset && dayMap[ref] > 0)) dayMap[ref] = d + (offset || 0);
      });
      localStorage.setItem('${SITE_PAGE.storagePrefix}TripDays', JSON.stringify(dayMap));
      // The plan's dates and times go with them (2026-10-19): ref -> { d: date, s: start, e: end } (minutes), so
      // /my-trip shows "Day 1 · Sat, Oct 24" and each stop's planned time.
      var timeMap = {};
      try { timeMap = JSON.parse(localStorage.getItem('${SITE_PAGE.storagePrefix}TripTimes') || '{}') || {}; } catch (e2) { timeMap = {}; }
      if (typeof timeMap !== 'object' || Array.isArray(timeMap)) timeMap = {};
      var rows = (state.last && state.last.schedule) || [];
      buttons.forEach(function(b){
        var ref = tripKey(b), d = parseInt(b.getAttribute('data-plan-day'), 10);
        if (!ref || !(d > 0) || !b.classList.contains('in-trip') || (offset && timeMap[ref])) return;
        var m = /^(venue|event):(\\d+)(?:@\\d+)?$/.exec(ref);
        var row = m && rows.filter(function(r){ return r.day === d && (m[1] === 'venue' ? r.venueId : r.eventId) === Number(m[2]); })[0];
        var date = row && row.date || ((state.last && state.last.days) || []).filter(function(x){ return x.day === d; }).map(function(x){ return x.date; })[0];
        if (!date && !row && !planMonth()) return;
        var t = {};
        if (/^\\d{4}-\\d{2}-\\d{2}$/.test(date || '')) t.d = date;
        // Round 9 (2026-10-19): an undated plan for a month ("skiing in January") keeps its month in My Trip.
        else if (planMonth()) t.m = planMonth();
        if (row && Number.isFinite(row.startMinutes) && row.status !== 'unmet') { t.s = row.startMinutes; if (Number.isFinite(row.endMinutes)) t.e = row.endMinutes; }
        if (t.d || t.m || t.s != null) timeMap[ref] = t;
      });
      localStorage.setItem('${SITE_PAGE.storagePrefix}TripTimes', JSON.stringify(timeMap));
      // Drive legs between towns (2026-10-19) go with their day: day -> { f, t, a, b } (from, to, min and max minutes),
      // shown on /my-trip as a row of their own, never as a stop or a map pin.
      var driveMap = {};
      try { driveMap = JSON.parse(localStorage.getItem('${SITE_PAGE.storagePrefix}TripDrives') || '{}') || {}; } catch (e3) { driveMap = {}; }
      if (typeof driveMap !== 'object' || Array.isArray(driveMap)) driveMap = {};
      var planDays = {};
      buttons.forEach(function(b){ var d = parseInt(b.getAttribute('data-plan-day'), 10); if (d > 0 && b.classList.contains('in-trip')) planDays[d] = true; });
      days().forEach(function(x){
        var leg = x.driveIn, at = x.day + (offset || 0);
        if (planDays[x.day] && leg && leg.fromLabel && leg.toLabel && !(offset && driveMap[at])) driveMap[at] = { f: String(leg.fromLabel), t: String(leg.toLabel), a: leg.minMinutes || null, b: leg.maxMinutes || null };
      });
      localStorage.setItem('${SITE_PAGE.storagePrefix}TripDrives', JSON.stringify(driveMap));
    } catch (e) {}
    if (window.__roamTripRender) window.__roamTripRender();
  }
  // The last day already used by stops in My Trip that are not in this plan (0 when none has a day).
  function tripDayOffset(){
    var days = readDays(), plan = {}, max = 0;
    planStopButtons().forEach(function(b){ var r = tripKey(b); if (r) plan[r] = true; });
    try {
      (JSON.parse(localStorage.getItem('${SITE_PAGE.storagePrefix}Trip') || '[]') || []).forEach(function(x){ var k = x && (x.key || x.ref); if (k && !plan[k] && days[k] > max) max = Number(days[k]); });
    } catch (e) {}
    return max;
  }
  // "Add whole trip" when My Trip already holds other stops (2026-10-18: an old stop from another town and a new 12-stop plan were
  // mixed into one list): ask first whether to replace the current trip or add to it.
  function askReplaceOrAdd(){
    var st = addState();
    var others = tripSize() - (st.total - st.missing);
    if (st.state !== 'ready' || others <= 0 || !window.__roamTripReplace) { addStops(null, { offset: tripDayOffset() }); return; }
    var box = resultEl.querySelector('[data-t3-replace-ask]');
    if (box) { box.hidden = false; var f = box.querySelector('button'); if (f) f.focus(); return; }
    var btn = resultEl.querySelector('[data-t3-add-all]');
    if (!btn) return;
    box = document.createElement('div');
    box.className = 't3-replace-ask';
    box.setAttribute('data-t3-replace-ask', '');
    box.setAttribute('role', 'group');
    box.style.cssText = 'grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:4px 0 0';
    box.innerHTML = '<p style="flex-basis:100%;margin:0">' + esc(tx('tripv3.replaceAsk', { stops: stopsText(others) })) + '</p>'
      + '<button type="button" class="t3-btn" data-t3-replace="replace">' + esc(tx('tripv3.replace')) + '</button>'
      + '<button type="button" class="t3-btn" data-t3-replace="add">' + esc(tx('tripv3.addToIt')) + '</button>'
      + '<button type="button" class="t3-btn t3-btn-ghost" data-t3-replace="cancel">' + esc(tx('tripv3.cancel')) + '</button>';
    btn.parentNode.insertBefore(box, btn.nextSibling);
    box.querySelector('button').focus();
  }
  function answerReplace(choice){
    var box = resultEl.querySelector('[data-t3-replace-ask]');
    if (box) box.parentNode.removeChild(box);
    if (choice === 'replace') { window.__roamTripReplace(); refreshAddAll(); addStops(null); }
    else if (choice === 'add') addStops(null, { offset: tripDayOffset() });
    var btn = resultEl.querySelector('[data-t3-add-all]');
    if (btn && btn.focus) btn.focus();
  }
  function addStops(day, opts){
    var st = addState(day);
    if (st.state !== 'ready') {
      announce(st.state === 'added' ? tx('tripv3.alreadyAll') : st.state === 'full' ? tx('tripv3.fullMsg', { max: TRIP_MAX_STOPS }) : tx('tripv3.noStops'));
      return;
    }
    var added = 0, already = 0, noRoom = 0, failed = 0;
    // Each stop is added by clicking its own Add to trip button, so app.js
    // stores it and reports add_to_trip, tagged with where it came from.
    window.__roamTripSource = day ? 'plan_day' : 'whole_trip';
    try {
      planStopButtons(day).forEach(function(b){
        if (b.classList.contains('in-trip')) { already += 1; return; }
        if (tripSize() >= TRIP_MAX_STOPS) { noRoom += 1; return; }
        var before = tripSize();
        b.click();
        if (b.classList.contains('in-trip') || tripSize() > before) added += 1; else failed += 1;
      });
    } finally { window.__roamTripSource = null; }
    rememberDays(planStopButtons(day), opts && opts.offset);
    if (added && !day) track('add_whole_trip', { added_count: added, already_in_trip_count: already, no_room_count: noRoom, failed_count: failed, trip_size: tripSize(), plan_kind: planFacts(state.last).plan_kind });
    refreshAddAll();
    var msg = tx('tripv3.added', { stops: stopsText(added) });
    if (already) msg += ' ' + (already === 1 ? tx('tripv3.alreadyOne') : tx('tripv3.alreadyMany', { n: already }));
    if (noRoom) msg += ' ' + tx('tripv3.noRoom', { stops: stopsText(noRoom), max: TRIP_MAX_STOPS });
    if (failed) msg += ' ' + tx('tripv3.failed', { stops: stopsText(failed) });
    announce(msg);
    var view = resultEl.querySelector('[data-t3-view-trip]');
    if (view && added) view.hidden = false;
  }
  document.addEventListener('click', function(e){
    if (e.target.closest && e.target.closest('.trip-btn, .trip-remove, #tripClearBtn, [data-trip-undo]')) setTimeout(refreshAddAll, 0);
    // One stop added from its own card keeps its day too.
    var one = e.target.closest && e.target.closest('.trip-btn[data-plan-day]');
    if (one && resultEl.contains(one)) setTimeout(function(){ rememberDays([one]); }, 0);
  });
  window.addEventListener('storage', function(ev){ if (ev.key === '${SITE_PAGE.storagePrefix}Trip') refreshAddAll(); });

  // ---- interactions ----
  // An open "More" menu closes when you click elsewhere or press Escape.
  // Keyboard (2026-10-19, round 7): Favorite is a toggle, so the menu stays open after it and focus stays on it (it used
  // to close the menu and drop focus to the page). Any other item that closes the menu hands focus back to "More".
  document.addEventListener('click', function(e){
    Array.prototype.forEach.call(document.querySelectorAll('details.t3-more[open]'), function(d){
      var item = d.contains(e.target) && e.target.closest ? e.target.closest('.t3-more-menu > *') : null;
      if (d.contains(e.target) && (!item || item.classList.contains('fav-btn'))) return;
      var had = d.contains(document.activeElement);
      d.removeAttribute('open');
      if (item && had) { var sm = d.querySelector('summary'); if (sm) { try { sm.focus({ preventScroll: true }); } catch (err) { sm.focus(); } } }
    });
  });
  document.addEventListener('keydown', function(e){
    if (e.key !== 'Escape') return;
    Array.prototype.forEach.call(document.querySelectorAll('details.t3-more[open]'), function(d){ d.removeAttribute('open'); var sm = d.querySelector('summary'); if (sm) sm.focus(); });
  });
  resultEl.addEventListener('click', function(e){
    var t = e.target.closest ? e.target : null;
    if (!t) return;
    var b;
    if ((b=t.closest('[data-t3-badges-more]'))) {
      var list=b.closest('.t3-badges');
      var shown=list.querySelectorAll('[data-t3-badge-extra]');
      Array.prototype.forEach.call(shown,function(li){ li.hidden=false; });
      b.parentNode.parentNode.removeChild(b.parentNode);
      // Round 10 (2026-10-19): focus moves to the first badge it showed, not back to the top of the page.
      if (shown[0]) { shown[0].setAttribute('tabindex','-1'); try { shown[0].focus({ preventScroll: true }); } catch (e) { shown[0].focus(); } }
      return;
    }
    if ((b=t.closest('[data-t3-event-date]'))) {
      var eventDate=b.getAttribute('data-t3-event-date');
      if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(eventDate || '')) return;
      state.overrides.startDate=eventDate;
      delete state.overrides.eventId;
      if (!(state.last && state.last.requirementResults)) state.locks={};
      state.removed={};
      request(Object.keys(state.locks).length ? { pinned: state.locks } : {}, { requestType: 'refine', trigger: b, focus: false });
      return;
    }
    if ((b=t.closest('[data-t3-event-choice]'))) {
      var eventId=Number(b.getAttribute('data-t3-event-choice'));
      if (!Number.isSafeInteger(eventId) || eventId < 1) return;
      state.overrides.eventId=eventId;state.locks={};state.removed={};
      request({}, { requestType: 'refine', trigger: b, focus: false });return;
    }
    if((b=t.closest('[data-t3-shorten]'))){
      state.overrides.days=Number(b.getAttribute('data-t3-shorten'));state.removed={};
      request(Object.keys(state.locks).length?{pinned:state.locks}:{},{requestType: 'refine',trigger:b,focus:false});return;
    }
    if ((b=t.closest('[data-t3-short-walk]'))) {
      state.overrides.shortWalkVenueIds=Array.from(new Set((state.overrides.shortWalkVenueIds||[]).concat(Number(b.getAttribute('data-t3-short-walk')))));
      var walkPins=Object.assign({},state.locks);
      (state.last.days||[]).forEach(function(day){(day.stops||[]).forEach(function(stop){if(stop.venue&&stop.daypart)walkPins[day.day+'-'+stop.daypart]=stop.venue.id;});});
      request({pinned:walkPins},{ requestType: 'refine', trigger: b, focus: false });return;
    }
    if ((b=t.closest('[data-t3-day-start]'))) {
      var repairDay=b.getAttribute('data-t3-day-start');
      state.overrides.dayStartMinutes=Object.assign({},state.overrides.dayStartMinutes||{});
      state.overrides.dayStartMinutes[repairDay]=Number(b.getAttribute('data-t3-minutes'));
      var preserved=Object.assign({},state.locks);
      (state.last.days||[]).forEach(function(day){(day.stops||[]).forEach(function(stop){if(stop.venue&&stop.daypart)preserved[day.day+'-'+stop.daypart]=stop.venue.id;});});
      request({pinned:preserved},{ requestType: 'refine', trigger: b, focus: false });return;
    }
    if ((b=t.closest('[data-t3-later-start]'))) { state.overrides.startMinutes=Number(b.getAttribute('data-t3-later-start')); request(Object.keys(state.locks).length?{pinned:state.locks}:{},{ requestType: 'refine', trigger: b, focus: false }); return; }
    if ((b = t.closest('[data-t3-add-all]'))) { askReplaceOrAdd(); return; }
    if ((b = t.closest('[data-t3-replace]'))) { answerReplace(b.getAttribute('data-t3-replace')); return; }
    if ((b = t.closest('[data-t3-add-day]'))) { addStops(b.getAttribute('data-t3-add-day')); return; }
    if ((b = t.closest('[data-t3-view-trip]'))) {
      var panel = document.getElementById('tripTrayPanel'), toggle = document.getElementById('tripTrayToggle');
      // Opened after this click has finished: app.js closes the tray on any
      // click outside it, which would otherwise include this one.
      if (panel && !panel.classList.contains('open')) { track('open_my_trip', { trip_size: tripSize(), open_source: 'plan_view_trip' }); if (toggle) setTimeout(function(){ toggle.click(); }, 0); }
      return;
    }
    if ((b = t.closest('[data-t3-map-day]'))) {
      track('outbound_click', { link_type: 'trip_day_map', surface: 'trip_planner' });
      return;
    }
    if ((b = t.closest('[data-t3-share]'))) {
      syncUrl();
      var link = location.href;
      var shared = function(method){ var f = planFacts(state.last); track('trip_plan_share', { share_method: method, plan_kind: f.plan_kind, day_count: f.day_count }); };
      var ok = function(){ announce(tx('tripv3.copied')); shared('clipboard'); };
      var manual = function(){ announce(tx('tripv3.copyThis', { link: link })); shared('manual'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(ok, manual);
      else manual();
      return;
    }
    if ((b = t.closest('[data-t3-budget]'))) {
      state.overrides.budgetMode=b.getAttribute('data-t3-budget');
      request(Object.keys(state.locks).length ? {pinned:state.locks} : {}, { requestType: 'refine', trigger: b });return;
    }
    if ((b = t.closest('[data-t3-time]'))) {
      state.overrides.durationMinutes=Number(b.getAttribute('data-t3-time'));state.overrides.budgetMode='full';
      request(Object.keys(state.locks).length ? {pinned:state.locks} : {}, { requestType: 'refine', trigger: b });return;
    }
    if ((b = t.closest('[data-t3-keep]'))) {
      var key = b.getAttribute('data-t3-keep'), s = stopAt(key);
      if (!s) return;
      if (state.locks[key] === s.venue.id) delete state.locks[key]; else state.locks[key] = s.venue.id;
      var on = state.locks[key] === s.venue.id;
      track('trip_plan_edit', { edit_action: on ? 'keep' : 'unkeep', plan_kind: planFacts(state.last).plan_kind });
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.textContent = on ? tx('tripv3.kept') : tx('tripv3.keep');
      var card = b.closest('.t3-card'); if (card) card.classList.toggle('is-kept', on);
      announce(on ? tx('tripv3.willStay', { name: s.venue.name }) : tx('tripv3.noLongerKept', { name: s.venue.name }));
      syncUrl();
      return;
    }
    if ((b = t.closest('[data-t3-remove]'))) {
      var rk = b.getAttribute('data-t3-remove'), rs = stopAt(rk);
      if (!rs) return;
      state.removed[rk] = rs.venue.id;
      delete state.locks[rk];
      track('trip_plan_edit', { edit_action: 'remove', plan_kind: planFacts(state.last).plan_kind });
      if (state.exclude.indexOf(rs.venue.id) === -1) state.exclude.push(rs.venue.id);
      render(false);
      syncUrl();
      var undo = resultEl.querySelector('[data-t3-undo="' + rk + '"]');
      if (undo) undo.focus();
      announce(tx('tripv3.wasRemoved', { name: rs.venue.name }));
      return;
    }
    if ((b = t.closest('[data-t3-undo]'))) {
      var uk = b.getAttribute('data-t3-undo'), id = state.removed[uk];
      delete state.removed[uk];
      track('trip_plan_edit', { edit_action: 'undo', plan_kind: planFacts(state.last).plan_kind });
      state.exclude = state.exclude.filter(function(x){ return x !== id; });
      render(false);
      syncUrl();
      var back = resultEl.querySelector('[data-t3-remove="' + uk + '"]');
      if (back) back.focus();
      return;
    }
    if ((b = t.closest('[data-t3-story-more]'))) {
      var story = b.previousElementSibling, open = !(story && story.classList.contains('is-open'));
      if (story) story.classList.toggle('is-open', open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      b.textContent = open ? (lang() === 'fr' ? 'Réduire' : 'Show less') : (lang() === 'fr' ? 'Lire tout le plan' : 'Read the whole plan');
      return;
    }
    if ((b = t.closest('[data-t3-swap]'))) {
      var sk = b.getAttribute('data-t3-swap'), ss = stopAt(sk);
      if (ss && state.exclude.indexOf(ss.venue.id) === -1) state.exclude.push(ss.venue.id);
      delete state.locks[sk];
      delete state.removed[sk];
      var oldName = ss && ss.venue ? ss.venue.name : null;
      // The kind of place goes with it (2026-10-19), so a winery is swapped for a winery.
      // Round 8: only the stops the visitor locked must stay; the rest are kept where they fit (no false "locked stop").
      var swapped = request(ss && ss.venue && ss.venue.type ? { pinned: currentPins([sk]), swap: { key: sk, type: ss.venue.type, id: ss.venue.id, locked: Object.keys(state.locks).filter(function(k){ return k !== sk; }), times: shownTimes() } } : { pinned: currentPins([sk]) }, { requestType: 'replace', trigger: b, focus: false });
      // Say what changed and show where: "Swapped Lachi for Poplar Grove", with the new card briefly highlighted.
      if (swapped && swapped.then) swapped.then(function(){
        swapFeedback(sk, oldName, stopAt(sk), function(){ return resultEl.querySelector('[data-t3-swap="' + sk + '"]'); });
      });
      return;
    }
    if ((b = t.closest('[data-t3-swap-id]'))) {
      var sid = Number(b.getAttribute('data-t3-swap-id'));
      if (state.exclude.indexOf(sid) === -1) state.exclude.push(sid);
      // Round 10 (2026-10-19): a short plan's stop (a brewery crawl, dinner and a show) is swapped on its own, like a
      // day plan's: the stops on screen and their times go with the request, and only this one changes.
      var list = shortStops(), si = -1;
      for (var li = 0; li < list.length; li++) if (list[li].kind !== 'event' && list[li].venue && list[li].venue.id === sid) { si = li; break; }
      if (si < 0) { request({}, { requestType: 'replace', trigger: b, focus: false }); return; }
      var skey = 'it-' + si, sOld = list[si].venue.name;
      var sReq = request({ swap: { key: skey, type: list[si].venue.type, id: sid, stops: shortShown(list), times: shortTimes(list) } }, { requestType: 'replace', trigger: b, focus: false });
      if (sReq && sReq.then) sReq.then(function(){
        var now = shortStops(), ns = null;
        for (var ni = 0; ni < now.length; ni++) if (now[ni].swapSlot && now[ni].venue) { ns = now[ni]; break; }
        if (!ns && now[si] && now[si].venue) ns = now[si];
        swapFeedback(skey, sOld, ns, function(){ return ns && ns.venue ? resultEl.querySelector('[data-t3-swap-id="' + ns.venue.id + '"]') : null; });
      });
      return;
    }
    if ((b = t.closest('[data-t3-regen-day]'))) {
      var dayN = Number(b.getAttribute('data-t3-regen-day'));
      var others = [], avoid = [];
      days().forEach(function(d){ d.stops.forEach(function(s){ var k = d.day + '-' + s.daypart; if (d.day !== dayN) others.push(k); else if (s.venue && state.locks[k] !== s.venue.id) avoid.push(s.venue.id); }); });
      var pins = currentPins([]);
      Object.keys(pins).forEach(function(k){ if (Number(k.split('-')[0]) === dayN && state.locks[k] !== pins[k]) delete pins[k]; });
      track('trip_plan_regenerate', { plan_kind: planFacts(state.last).plan_kind });
      state.seed += 1;
      request({ pinned: pins, avoidVenueIds: avoid }, { requestType: 'regenerate_day', trigger: b, focus: false });
      return;
    }
    if ((b = t.closest('[data-t3-regen]'))) {
      track('trip_plan_regenerate', { plan_kind: planFacts(state.last).plan_kind });
      state.seed += 1;
      var locks = {}; Object.keys(state.locks).forEach(function(k){ locks[k] = state.locks[k]; });
      var keptIds = Object.keys(locks).map(function(k){ return locks[k]; });
      var extra = { avoidVenueIds: shownIds().filter(function(id){ return keptIds.indexOf(id) === -1; }) };
      if (Object.keys(locks).length) extra.pinned = locks;
      request(extra, { requestType: 'regenerate', trigger: b });
    }
  });
  resultEl.addEventListener('change', function(e){
    var sel = e.target.closest ? e.target.closest('[data-t3-override]') : null;
    if (!sel) return;
    var k = sel.getAttribute('data-t3-override'), v = sel.value;
    if(k==='startDate'){if(!v)return;state.overrides.startDate=v;delete state.overrides.eventId;}
    else if(k==='startMinutes'){if(!/^\\d{2}:\\d{2}$/.test(v))return;state.overrides.startMinutes=Number(v.slice(0,2))*60+Number(v.slice(3));}
    else if (k === 'days') { if (!v) return; state.overrides.days = Number(v); }
    else if (k === 'pace') state.overrides.pace = v;
    else if (k === 'baseRegion') { if (v) state.overrides.baseRegion = v; else delete state.overrides.baseRegion; delete state.overrides.eventId; }
    // Complex plans keep locks through settings edits. The server reports
    // incompatible locks instead of silently replacing the visitor's choices.
    // Preserve the existing fresh-plan behavior for ordinary requests.
    if (k !== 'pace' && !(state.last && state.last.requirementResults)) state.locks = {};
    state.removed = {};
    request(Object.keys(state.locks).length ? { pinned: state.locks } : {}, { requestType: 'refine', trigger: sel, focus: false });
  });
  var exampleSubmit = false;
  form.addEventListener('submit', function(e){
    e.preventDefault();
    var text = input.value.trim();
    var fromExample = exampleSubmit; exampleSubmit = false;
    if (!text) { setStatus(tx('tripv3.emptyRequest'), 'error'); input.focus(); return; }
    state = { text: text, seed: 0, overrides: {}, locks: {}, exclude: [], removed: {}, last: null };
    if (V4) { v4.confirmed = false; v4.saved = false; v4.open = {}; }
    tripMap.day = null;
    // A request written in French is answered in French (the EN / FR switch can change it back).
    if (lang() !== 'fr' && !document.documentElement.getAttribute('data-page-lang') && t3LooksFrench(text) && typeof setLanguage === 'function') setLanguage('fr');
    track('trip_plan_start', { input_method: fromExample ? 'example' : 'typed' });
    request({}, { requestType: 'initial' });
  });
  input.addEventListener('keydown', function(e){
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true })); }
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-t3-request]'), function(btn){
    btn.addEventListener('click', function(){ input.value = (lang() === 'fr' && btn.getAttribute('data-t3-request-fr')) || btn.getAttribute('data-t3-request'); exampleSubmit = true; form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true })); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-t3-example]'), function(chip){
    chip.addEventListener('click', function(){ input.value = chip.textContent; exampleSubmit = true; form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true })); });
  });
  // /trip?region=<town> (the town pages' "Build my <town> trip" buttons): the placeholder and the four example requests
  // name that town instead of the usual ones. Nothing is submitted; an unknown town changes nothing.
  (function(){
    try {
      var slug = new URLSearchParams(location.search).get('region');
      var town = slug && REGIONS.filter(function(r){ return r.slug === slug; })[0];
      if (!town || !town.label) return;
      // The example card and its one-liner are about one town (SITE_PAGE.sampleTown); from another town's page they would show
      // the wrong town, so they are hidden there.
      if (town.slug !== '${SITE_PAGE.sampleTown}') {
        Array.prototype.forEach.call(document.querySelectorAll('.t3-try, .t3-sample'), function(el){ el.hidden = true; if (el.style) el.style.display = 'none'; });
      }
      var n = town.label, fr = lang() === 'fr';
      var ex = ${JSON.stringify(SITE_PAGE.townExamples)};
      var fill = function(s){ return s.split('{n}').join(n); };
      var texts = (fr ? ex.fr : ex.en).map(fill);
${d.v4 && d.chat ? "      Array.prototype.forEach.call(document.querySelectorAll('.ts-card[data-t3-request]'), function(card){ ['data-t3-request','data-t3-request-fr'].forEach(function(a){card.setAttribute(a,card.getAttribute(a).replace(/Kelowna|Penticton/g,n));}); card.querySelectorAll('.ts-card-sub span').forEach(function(label){label.textContent=label.textContent.replace(/Kelowna|Penticton/g,n);}); });" : ''}
      Array.prototype.forEach.call(document.querySelectorAll('[data-t3-example]'), function(chip, i){
        if (!texts[i]) return;
        chip.removeAttribute('data-i18n'); chip.textContent = texts[i];
      });
      input.removeAttribute('data-i18n-placeholder');
      input.setAttribute('placeholder', fill(fr ? ex.placeholderFr : ex.placeholderEn));
    } catch (e) { /* cosmetic only */ }
  })();
  // A shared link (/trip?q=...) restores the same plan: it replays the
  // sender's plan request (pin / avoid; an older link without them pins its
  // kept stops, as before), then removes the stops the sender removed. A link
  // that cannot be read at all leaves the page exactly as a plain /trip.
  // Analytics only (Stage 5H): a page reloading its own plan (refresh, or
  // Back / Forward loading it again) is reported as 'restore'; any other
  // arrival with a plan link stays 'link' / 'shared_link'.
  var restored = t3QueryToState(location.search, REGION_SLUGS);
  // Phones (2026-10-18): a plan link shows the plan first; the request becomes an "Edit request" bar.
  var EDIT_TEXT = { en: { label: 'Your request', edit: 'Edit request' }, fr: { label: 'Votre demande', edit: 'Modifier la demande' } };
  var mainEl = document.getElementById('tripV3'), editBar = document.getElementById('t3EditBar');
  // The day bar's sticky offset: the site header's height (it is sticky too), kept up to date on resize.
  function syncHeadH(){
    var h = document.querySelector('header#top');
    var px = h && getComputedStyle(h).position === 'sticky' ? Math.round(h.getBoundingClientRect().height) : 0;
    document.documentElement.style.setProperty('--t3-head-h', px + 'px');
  }
  syncHeadH();
  window.addEventListener('resize', syncHeadH);
  function editText(k){ return (EDIT_TEXT[lang()] || EDIT_TEXT.en)[k]; }
  function setCompact(on){
    if (!mainEl || !editBar) return;
    mainEl.classList.toggle('is-compact', !!on);
    editBar.hidden = !on;
    if (on) {
      document.getElementById('t3EditText').textContent = state.text || input.value;
      document.getElementById('t3EditLabel').textContent = editText('label');
      document.getElementById('t3EditBtn').textContent = editText('edit');
    }
  }
  var editBtn = document.getElementById('t3EditBtn');
  // The bar's words in the page's language from the start (2026-10-19: "Edit request" on /fr/trip).
  if (editBtn) { editBtn.textContent = editText('edit'); var editLabelEl = document.getElementById('t3EditLabel'); if (editLabelEl) editLabelEl.textContent = editText('label'); }
  if (editBtn) editBtn.addEventListener('click', function(){
    setCompact(false);
    try { form.scrollIntoView({ block: 'center' }); } catch (e) {}
    try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
  });
  var phone = !!(window.matchMedia && window.matchMedia('(max-width: 720px)').matches);
  if (restored) {
    var arrival = 'link';
    try { var nav = performance.getEntriesByType('navigation')[0]; if (nav && (nav.type === 'reload' || nav.type === 'back_forward')) arrival = 'restore'; } catch (e) {}
    input.value = restored.text;${d.v4 ? "\n    v4RestoreInputs(location.search); // V4 (round 1): the dates, guests and Confirm from the address bar" : ''}
    // A shared link to a French request opens in French too (a reload keeps whatever language was chosen).
    if (arrival !== 'restore' && lang() !== 'fr' && !document.documentElement.getAttribute('data-page-lang') && t3LooksFrench(restored.text) && typeof setLanguage === 'function') setLanguage('fr');
    state = { text: restored.text, seed: restored.seed, overrides: restored.overrides, locks: restored.locks, exclude: restored.exclude, removed: {}, last: null, lastReq: null };
    if (phone) { setCompact(true); if (howEl) howEl.hidden = true; }
    track('trip_plan_start', { input_method: arrival });
    if (restored.invalid) track('trip_plan_error', { request_type: 'shared_link', error_type: 'invalid_share' });
    var replay = {};
    if (restored.pinned) replay.pinned = restored.pinned;
    else if (Object.keys(restored.locks).length) replay.pinned = restored.locks;
    if (restored.avoid.length) replay.avoidVenueIds = restored.avoid;
    ${d.v4 ? 'if (!v4FromCache()) ' : ''}request(replay, { requestType: arrival === 'restore' ? 'restore' : 'shared_link', removedKeys: restored.removed });
  } else if (/(?:^|[?&])(?:q|seed|days|pace|base|keep|skip|pin|avoid|rm)=/.test(location.search)) {
    track('trip_plan_error', { request_type: 'shared_link', error_type: 'invalid_share' });
  }
  // The header's EN / FR switch: /scripts/app.js has already translated the
  // static text by the time this runs, so the plan on screen is redrawn in
  // the new language (same plan, same kept and removed stops).
  var langToggle = document.getElementById('langToggle');
  if (langToggle) langToggle.addEventListener('click', function(){ setTimeout(function(){ if (state.last) render(false); if (editBar && !editBar.hidden) setCompact(true); }, 0); });
})();
</script>`;
}

// The whole page. deps: { esc, title, description, canonical, breadcrumbJson,
// headerHtml, tripTrayHtml, footerHtml, footerStyles, analyticsHead, regions,
// regionImages, preview, appScriptSrc }. appScriptSrc is the versioned
// /scripts/app.js URL from server.js (plain /scripts/app.js when absent).
function renderTripPlannerV3Page(d) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${d.esc(d.title)}</title>
<meta name="description" content="${d.esc(d.description)}">
<link rel="canonical" href="${d.canonical}">
${d.preview ? '<meta name="robots" content="noindex">\n' : d.noindex ? '<meta name="robots" content="noindex, follow">\n' : ''}${d.faviconLink || ''}
<meta property="og:site_name" content="${FR_SITE.brand}">
<meta property="og:title" content="${d.esc(d.title)}">
<meta property="og:description" content="${d.esc(d.description)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${d.canonical}">
<meta property="og:image" content="${SITE_PAGE.siteUrl}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">
${d.breadcrumbJson}
</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,500;0,600;0,700;1,500;1,600&family=Nunito:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles/tokens.css">
<link rel="stylesheet" href="/styles/app.css">
<style>${d.footerStyles}</style>
${renderStyles()}
${d.v4 ? V4_PAGE.V4_STYLES + '\n' : ''}${d.v4 && d.chat ? CHAT_PAGE.CHAT_STYLES + WORKSPACE_PAGE.WORKSPACE_STYLES + START_PAGE.START_STYLES + '\n' : ''}${d.analyticsHead}
</head>
<body class="page-trip page-trip-v3">
${d.tripTrayHtml}
<div id="floatingTooltip"></div>
${d.headerHtml}

${renderBody(d)}

${d.footerHtml}

<script src="${d.esc(d.appScriptSrc || '/scripts/app.js')}"></script>
${renderScript(d)}
</body>
</html>`;
}

module.exports = { t3ShowPlacesHtml, t3PickupLine, t3WhyLines, t3ClosedDayText, t3MissingClosedText, t3FrenchHref, t3LocalTimes, t3DayPinLayout, t3DroppedRequests, t3DriveText, t3TimingChecklist, t3TimelineRows, t3EventPlaceHtml, t3ListingGapGroups, t3ListingGapSummaryHtml, t3VenueCardId, t3PlanNextSteps, t3OptionalAlternativesHtml, t3EditLosesMatch, renderTripPlannerV3Page, t3Km, t3KmText, t3StateToQuery, t3QueryToState, t3MapsUrl, t3MapPoints, T3_EXAMPLES };
