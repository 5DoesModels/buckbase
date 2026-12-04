/* BuckBase app — routes, views, actions. */
'use strict';
{
STORE=loadStore();
const UI={pickYmd:null,pickSes:null,wx:{mode:'demo',dir:'N',spd:6,gust:10,shiftDir:'',shiftAt:''},homeKey:null,wl:'observed',layers:{stands:true,feeders:true,cameras:true,creek:true,routes:true,avail:true},q:'',tier:'All',jf:'All'};
const $=s=>document.querySelector(s);
const camp=()=>STORE.camps.find(c=>c.id===STORE.campId);
const now=()=>Date.now();
const save=()=>persist();
const standById=(c,id)=>c.stands.find(s=>s.id===id);
const standName=(c,id)=>(c.stands.find(s=>s.id===id)||{}).name||(c.formerStands||{})[id]||'';
const can=(c,what)=>c.role==='Admin'||what==='member';

/* ---------- theme ---------- */
function applyTheme(){document.documentElement.toggleAttribute('data-calm',!!STORE.prefs.calm);const t=STORE.prefs.theme;if(t==='system')document.documentElement.removeAttribute('data-theme');else document.documentElement.dataset.theme=t}

/* ---------- session helpers ---------- */
function nextSession(c){
  const t=now(),today=ymdOf(t,c.tz);
  if(t<sessionWindow(c,today,'AM').end)return {ymd:today,ses:'AM'};
  if(t<sessionWindow(c,today,'PM').end)return {ymd:today,ses:'PM'};
  return {ymd:addDays(today,1),ses:'AM'};
}
function sesLabel(c,ymd,ses){const today=ymdOf(now(),c.tz);const d=ymd===today?'Today':ymd===addDays(today,1)?'Tomorrow':fDay(atLocal(ymd,'12:00',c.tz),c.tz);return `${d} ${ses==='AM'?'morning':'evening'}`}

/* ---------- shell ---------- */
const head=(title,sub,backH,backL)=>`<div class="pagehead">${backH?`<a class="back" href="#${backH}">${I.back}${esc(backL)}</a>`:''}<h1>${esc(title)}</h1>${sub?`<p>${sub}</p>`:''}</div>`;
const why=list=>list.length?`<ul class="why">${list.map(([k,t])=>`<li style="color:var(--${k==='ok'?'ok':k==='bad'?'bad':k==='warn'?'warn':'unk'})">${SI[k]}<span style="color:var(--ink)">${esc(t)}</span></li>`).join('')}</ul>`:'';

/* ============ LOGIN ============ */
function vLogin(){
  return `<div class="login"><div class="art"><canvas class="wind" data-deg="315" data-mph="7" aria-hidden="true"></canvas>${instrument()}</div><div class="form">
  <a class="mark" href="#login" style="margin-bottom:28px">${logo()}<span>Buck<b>Base</b></span></a>
  <h1>Decide where to hunt before you leave camp.</h1>
  <p class="mut" style="margin:12px 0 24px">Stand picks built from your wind, your access and your own camp's history.</p>
  <form id="loginform" novalidate><label for="em">Email</label><input id="em" type="email" autocomplete="email" disabled placeholder="Sign-in is not built yet">
  <label for="pw">Password</label><input id="pw" type="password" disabled placeholder="—">
  <button class="btn big" type="button" disabled style="margin-top:16px">Sign in</button></form>
  <div class="status s-unk" style="margin:20px 0">${SI.unk}<div><b>Prototype — no accounts yet</b><span class="sm">Secure sign-in arrives with the shared backend. The demo below creates no account and sends nothing anywhere.</span></div></div>
  <button class="btn big cu" data-act="demoLogin">Open the demo camp</button></div></div>`;
}

/* ============ MY CAMPS ============ */
function vCamps(){
  return `<header class="top"><div class="topin"><a class="mark" href="#camps">${logo()}<span>Buck<b>Base</b></span></a><button class="campsw" data-act="signout">Sign out</button></div></header>
  <main style="max-width:760px">${head('My camps','Choose a property. Each camp keeps its own stands, members, records and settings.')}
  <div class="list">${STORE.camps.map(c=>`<a class="li" href="#home" data-act="openCamp" data-id="${esc(c.id)}"><div class="grow"><h2>${esc(c.name)}</h2><div class="mut">${esc(c.place||'No location set')}</div>
   <div class="row" style="margin-top:6px"><span class="sm mut">${(c.species||[]).join(' · ')}</span><span class="sm mut">${c.stands.length} stands · ${c.members.length} member${c.members.length===1?'':'s'} · ${esc(c.role)}</span></div></div><span class="chev">${I.chev}</span></a>`).join('')}</div>
  ${STORE.camps.every(c=>c.demo)?`<section class="card setupcard" style="margin-top:16px"><h2>New here?</h2><p class="mut" style="margin:6px 0 12px">Set up your own camp in a few steps: name it, bring in your Google Earth map, rate your stands, add cameras, invite your people. The Bluffs is a sample camp to look around in.</p><button class="btn big cu" data-act="createCamp">Set up my camp</button></section>`:''}
  <div class="row" style="margin-top:16px"><button class="btn pri grow" data-act="createCamp">${I.plus}Create a camp</button><button class="btn grow" data-act="joinCamp">Join with invite code</button></div>
  <p class="foot">Camps are kept in this browser only. Sharing a camp with other members needs the shared database (see Data & integrations).</p></main>`;
}

/* ============ HOME (hunt-first) ============ */
function vHome(){
  const c=camp();const ns=nextSession(c);
  const key=UI.homeKey||ns;const {ymd,ses}=key;
  const R=rankStands(c,ymd,ses,wxFor(c));
  const W=R.w,dl=W.dl,cs=R.crossing;
  const today=ymdOf(now(),c.tz);
  const opts=[[today,'AM'],[today,'PM'],[addDays(today,1),'AM'],[addDays(today,1),'PM']].filter(([y,s])=>sessionWindow(c,y,s).end>now()).slice(0,3);
  const pending=c.plans.filter(p=>!p.done&&atLocal(p.ymd,p.end,c.tz)<now());
  const upcoming=c.plans.filter(p=>!p.done&&atLocal(p.ymd,p.end,c.tz)>=now()).sort((a,b)=>atLocal(a.ymd,a.brief,c.tz)-atLocal(b.ymd,b.brief,c.tz));
  const top=R.rec.slice(0,3);
  const recent=c.records.filter(r=>r.kind==='camera'&&r.species==='Deer'||r.kind==='sit'&&r.deer>0).slice(0,4);
  const alerts=homeAlerts(c,R,upcoming);
  return shell('home',`
  ${homeSetup(c)}
  ${alerts.length||camUpd(c)?(()=>{const icon=ic=>({rain:'🌧',wind:'💨',cam:'📷',bat:'🔋',sd:'💾',plan:'📋'}[ic]||'⚠');const bad=alerts.some(x=>x[0]==='bad');const cu=camUpd(c);if(!alerts.length)return `<div class="alerts allclear">✓ All clear${cu?` · ${esc(cu.short)}`:''}</div>`;
    return `<details class="alerts ${bad?'a-bad':'a-warn'}" ${UI.alertsOpen?'open':''} id="alertbox"><summary><span class="aic">${icon(alerts[0][3])}</span><span class="grow"><b>${esc(alerts[0][1])}</b><small>${alerts.length>1?`+ ${alerts.length-1} more alert${alerts.length>2?'s':''}`:''}${cu?`${alerts.length>1?' · ':''}${esc(cu.short)}`:''}</small></span><span class="acount">${alerts.length}</span><span class="chev">${I.chev}</span></summary>
     <div class="alist">${alerts.map(([k,t,h,ic])=>`<${h?`a href="#${h}"`:'div'} class="alert a-${k}"><span class="aic">${icon(ic)}</span><span class="grow">${esc(t)}</span>${h?`<span class="chev">${I.chev}</span>`:''}</${h?'a':'div'}>`).join('')}${cu?`<a href="#cameras" class="alert a-unk"><span class="aic">🕒</span><span class="grow">${esc(cu.long)}</span><span class="chev">${I.chev}</span></a>`:''}</div></details>`})():''}
  ${pending.filter(()=>false).map(p=>`<div class="card pulse" style="margin-bottom:16px;border:2px solid var(--cu)"><div class="row sp nw"><div><h2>How was your hunt?</h2><p class="mut">${esc(sesLabel(c,p.ymd,p.session))} · ${p.standIds.map(id=>esc(standName(c,id)||'Removed stand')).join(', ')}</p></div></div>
   <div class="row" style="margin-top:12px"><button class="btn cu grow" data-act="checkin" data-id="${p.id}">Log it — 20 seconds</button><button class="btn" data-act="skipCheckin" data-id="${p.id}">Later</button></div></div>`).join('')}
  <section class="hero" aria-labelledby="hh">${R.wind?`<canvas class="wind" data-deg="${Math.round(R.wind.deg)}" data-mph="${R.wind.spd}" aria-hidden="true"></canvas>`:''}
    <div class="row sp"><h2 id="hh" style="font-size:clamp(24px,5vw,32px)">${esc(sesLabel(c,ymd,ses))}</h2>${wxChip(c)}</div>
    <div class="seg" role="group" aria-label="Session" style="margin-top:12px">${opts.map(([y,s])=>`<button data-act="homeSes" data-y="${y}" data-s="${s}" aria-pressed="${y===ymd&&s===ses}">${y===today?'Today':'Tomorrow'} ${s}</button>`).join('')}</div>
    <div class="herogrid"><div>
      ${R.wind?`<div class="row nw" style="gap:14px"><span class="sway" style="color:var(--onslate)">${windArrow(R.wind.deg,54)}</span><div><div class="num n1">${R.wind.dir} ${R.wind.spd}<span style="font-size:.45em;font-weight:700"> mph</span></div>
        <div class="mut">Gusts to ${R.wind.gust}${R.wind.shift?` · shifts ${R.wind.shift.from} → ${R.wind.shift.to}`:' · steady'}${R.wind.pop!=null?` · rain ${R.wind.pop}%`:''}</div>${agreeLine(c,R.hrs)}</div></div>${shiftBanner(c,R)}
        <div style="margin-top:14px">${windStrip(R.hrs,c)}</div>`
      :`<p class="num n2">Wind unknown</p><p class="mut" style="margin-top:6px">No forecast is connected for this camp. Enter the expected wind in the stand picker.</p>`}
      <div class="daylight"><div>${ses==='AM'?'First light':'Sunset'}<b>${fTime(ses==='AM'?dl.firstLight:dl.set,c.tz)}</b></div><div>Legal ${ses==='AM'?'start':'end'}*<b>${fTime(ses==='AM'?dl.legalStart:dl.legalEnd,c.tz)}</b></div><div>${ses==='AM'?'Sunrise':'Last light'}<b>${fTime(ses==='AM'?dl.rise:dl.lastLight,c.tz)}</b></div></div>
      <p class="sm mut" style="margin-top:8px">${prov('comp','Calculated from sun position')} *Louisiana rule: ½ hour before sunrise to ½ hour after sunset. Confirm current LDWF rules.</p>
    </div><div class="tpbox">
      <div class="row sp"><h3>Top picks</h3><span class="sm mut">fit score, not odds</span></div>
      ${top.length&&R.wind?top.map((x,i)=>`<a class="toppick" href="#stand-${esc(x.stand.id)}"><span class="rank">${i+1}</span><div class="grow"><b>${esc(x.stand.name)}</b><div class="sm mut">${esc((x.reasons[0]||['',''])[1])+(x.flags.length?` · ${x.flags.length} caution${x.flags.length>1?'s':''}`:'')}</div>${(()=>{const h=standHeat(c,x.stand).filter(z=>z[0]!=='mut')[0];return h?`<div class="heat"><span class="hchip h-${h[0]}"><i>${h[1]}</i>${esc(h[2].split(' — ')[0])}</span></div>`:''})()}</div><div class="fit"><b data-count="${x.fit}">${x.fit}</b><small class="mut">/100</small></div></a>`).join('')
        :`<p class="mut" style="padding:12px 0">Picks need a wind direction.</p>`}
      <a class="btn big cu" href="#pick" data-act="pickFrom" data-y="${ymd}" data-s="${ses}" style="margin-top:12px">${I.pick}Pick my stand</a>
      <button class="btn ghost loghunt" data-act="logHunt">Hunted today? Log it — 20 seconds</button>
    </div></div>
  </section>

  ${homeStands(c)}
  ${(c.wanted||[]).some(w=>w.status==='Wanted')?`<section class="sec"><div class="sech"><h2>Wanted</h2><a href="#wanted">Board</a></div><div class="wstripx">${c.wanted.filter(w=>w.status==='Wanted').map((w,i)=>wPoster(c,w,i)).join('')}</div></section>`:''}
  ${homeComing(c)}

  ${''&&alerts.length?`<section class="sec"><div class="sech"><h2>Alerts</h2></div><div class="list">${alerts.map(([k,t,h])=>`<${h?`a href="#${h}"`:'div'} class="li"><span style="color:var(--${k==='warn'?'warn':k==='bad'?'bad':'unk'})">${SI[k]}</span><span class="grow">${esc(t)}</span>${h?`<span class="chev">${I.chev}</span>`:''}</${h?'a':'div'}>`).join('')}</div></section>`:''}

  <section class="sec"><div class="sech"><h2>Recent deer activity</h2><a href="#wildlife">Wildlife</a></div>
    ${recent.length?`<div class="list">${recent.map(r=>activityRow(c,r)).join('')}</div>`:`<div class="empty">No observations yet.</div>`}
    <p class="sm mut" style="margin-top:6px">Where deer were — not where they are now.</p></section>

  <section class="sec"><div class="tiles"><a class="tile" href="#map">${I.map}Property map</a><a class="tile" href="#cameras">${I.cam}Cameras</a><a class="tile" href="#calendar">${I.cal}Calendar</a><a class="tile" href="#draw">${I.chip}Stand draw</a>
    <a class="tile" href="#wanted">${I.wanted}Wanted</a><a class="tile" href="#kills">${I.target}Kills</a><a class="tile" href="#fame">${I.trophy}Hall of Fame</a><a class="tile" href="#feeders">${I.feeder}Feeders</a></div>
</section>`);
}
/* When the cameras last reported, in camp time. */
function camUpd(c){if(!TACSYNC||STORE.tacCamp!==c.id)return null;const T=Date.parse(TACSYNC.updated);const last=Math.max(0,...c.cameras.map(k=>k.lastSync||0));if(!T)return null;
  const tz=c.tz||'America/Chicago';const tzA=new Intl.DateTimeFormat('en-US',{timeZone:tz,timeZoneName:'short'}).formatToParts(new Date(T)).find(p=>p.type==='timeZoneName')?.value||'';
  const t=x=>`${fDay(x,tz)===fDay(now(),tz)?'':fDay(x,tz)+' '}${fTime(x,tz)} ${tzA}`.trim();const m=new Date(now()).getUTCHours()*60+new Date(now()).getUTCMinutes();const next=m>=110&&m<770?'about 6:50 AM':'about 7:50 PM';
  return {short:`Cameras updated ${t(T)}`,long:`Camera photos last pulled ${t(T)}${last?` · newest camera check-in ${t(last)}`:''} · next pull ${next}`}}
function homeAlerts(c,R,upcoming){
  const a=[];const T=now();
  // weather first
  if(R.wind&&R.wind.pop>=40)a.push(['bad',`Rain ${R.wind.pop}% during this hunt`,null,'rain']);
  else if(!c.demo&&c.fc&&c.fc.hours){const h=c.fc.hours.find(h=>h.t>T&&h.t<T+36*HOUR&&(h.pop||0)>=40);if(h)a.push(['warn',`Rain ${h.pop}% around ${fDay(h.t,c.tz)} ${fTime(h.t,c.tz)}`,null,'rain'])}
  if(R.wind&&R.wind.gust>=22)a.push(['warn',`Gusty — up to ${R.wind.gust} mph during this hunt`,'pick','wind']);
  if(R.wind&&R.wind.shift)a.push(['warn',`Wind shifts ${R.wind.shift.from} → ${R.wind.shift.to} around ${fTime(R.wind.shift.at,c.tz)} during this hunt`,'pick','wind']);
  // cameras
  const off=c.cameras.filter(x=>x.status==='Offline');if(off.length)a.push(['bad',`${off.length} camera${off.length>1?'s':''} offline: ${off.map(x=>x.name).join(', ')}`,'cameras','cam']);
  const bat=c.cameras.filter(x=>x.status!=='Offline'&&x.battery!=null&&x.battery<=30);if(bat.length)a.push(['warn',`Low battery: ${bat.map(x=>`${x.name} ${x.battery}%`).join(', ')}`,'cameras','bat']);
  const sd=c.cameras.filter(x=>x.sdUsed!=null&&x.sdUsed>=90);if(sd.length)a.push(['warn',`SD card almost full: ${sd.map(x=>x.name).join(', ')}`,'cameras','sd']);
  for(const p of upcoming){const b=briefing(c,p,wxFor(c));for(const ch of b.changes)a.push(['warn',`${sesLabel(c,p.ymd,p.session)} plan: ${ch}`,'plans','plan'])}
  const rank={bad:0,warn:1,unk:2};return a.sort((x,y)=>rank[x[0]]-rank[y[0]]).slice(0,12);
}
function activityRow(c,r){
  const s=standById(c,r.standId);
  const what=r.kind==='camera'?`${r.count>1?r.count+' ':''}${r.sex?r.sex.toLowerCase()+(r.count>1?'s':''):'deer'} on ${c.cameras.find(x=>x.id===r.cameraId)?.name||'camera'}`:`${r.deer} deer seen from the stand (${r.bucks} buck${r.bucks===1?'':'s'})`;
  return `<a class="li" href="#stand-${esc(r.standId)}"><div class="grow"><b>${esc(s?.name||'Unknown stand')}</b> <span class="mut sm">· ${esc(fAgo(r.t))}</span><div class="sm">${esc(what)}${r.buckName?' · '+esc(r.buckName):''}</div></div>${srcChip(r)}</a>`;
}

/* A "visit" = photos from one camera with no more than 15 minutes between them. The same deer standing at a
   feeder for 10 minutes is one visit, not 20 photos. Animals in a visit = the most seen in any one photo. */
function visitsOf(recs,gap=15*MIN){const by={};for(const r of recs)(by[r.cameraId]||(by[r.cameraId]=[])).push(r);const out=[];
  for(const list of Object.values(by)){list.sort((a,b)=>a.t-b.t);let v=null;
    for(const r of list){if(!v||r.t-v.t1>gap){v={cameraId:r.cameraId,standId:r.standId,t0:r.t,t1:r.t,n:0,photos:0,recs:[]};out.push(v)}v.t1=r.t;v.photos++;v.n=Math.max(v.n,r.count||1);v.recs.push(r)}}
  return out}
/* ---- Deer by conditions: wind, temperature, pressure, sky, moon, month ----
   Visits come from the cameras' own weather at the photo. "How often" comes from Open-Meteo's hourly history
   for the camp (last 92 days), counted only on days whose photos are tagged — so a wind that blew all week
   doesn't look better just because it blew more. */
const WXH=new Map();
async function loadWxHist(c){if(c.lat==null)return;const h=WXH.get(c.id);if(h&&(h.busy||Date.now()-h.at<6*HOUR))return;WXH.set(c.id,{busy:true,at:Date.now()});
  try{const j=await tfetch(`https://api.open-meteo.com/v1/forecast?latitude=${(+c.lat).toFixed(4)}&longitude=${(+c.lon).toFixed(4)}&hourly=temperature_2m,surface_pressure,wind_direction_10m,cloud_cover,precipitation&temperature_unit=fahrenheit&past_days=92&forecast_days=1&timezone=GMT`,12000);
    const H=j.hourly||{};const hours=(H.time||[]).map((t,i)=>({t:Date.parse(t+':00Z'),temp:H.temperature_2m[i],pres:H.surface_pressure[i],dir:H.wind_direction_10m[i],cloud:H.cloud_cover[i],rain:H.precipitation[i]})).filter(x=>x.t<=Date.now()&&x.temp!=null);
    hours.forEach((x,i)=>{const p=hours[i-3];x.trend=p&&x.pres!=null&&p.pres!=null?(x.pres-p.pres>.7?'R':x.pres-p.pres<-.7?'F':'S'):null});WXH.set(c.id,{at:Date.now(),hours})}
  catch(e){WXH.set(c.id,{at:Date.now()-5*HOUR,hours:null})}if(location.hash.includes('wildlife')||location.hash.includes('stats'))render()}
const MOONS=['New','Waxing Crescent','First Quarter','Waxing Gibbous','Full','Waning Gibbous','Last Quarter','Waning Crescent'];
const moonAt=t=>{const age=(((t/DAY)-(Date.UTC(2000,0,6,18,14)/DAY))%29.530588+29.530588)%29.530588;return MOONS[Math.floor(((age+1.845)%29.530588)/3.691)]};
const skyOf=x=>{x=String(x||'').toLowerCase();if(!x)return null;if(/rain|shower|thunder|storm|drizzle/.test(x))return 'Rain';if(/partly/.test(x))return 'Partly cloudy';if(/cloud|overcast|fog/.test(x))return 'Cloudy';if(/clear|sunny/.test(x))return 'Clear';return null};
const COND={
  wind:{label:'Wind',keys:DIRS,ph:r=>dir8(r.wx),hr:h=>h.dir!=null?DIRS[Math.round(h.dir/45)%8]:null,note:'Wind direction (where it blows from).'},
  temp:{label:'Temperature',keys:['Under 40°','40s','50s','60s','70s','80°+'],ph:r=>tb(r.wx&&r.wx.temp),hr:h=>tb(h.temp)},
  pres:{label:'Pressure',keys:['Rising','Steady','Falling'],ph:r=>({R:'Rising',S:'Steady',F:'Falling'})[String(r.wx&&r.wx.pressureTrend||'')[0]]||null,hr:h=>({R:'Rising',S:'Steady',F:'Falling'})[h.trend]||null,note:'Barometer trend over the last few hours.'},
  sky:{label:'Sky',keys:['Clear','Partly cloudy','Cloudy','Rain'],ph:r=>skyOf(r.wx&&r.wx.sky),hr:h=>h.rain>.1?'Rain':h.cloud<30?'Clear':h.cloud<70?'Partly cloudy':'Cloudy'},
  moon:{label:'Moon',keys:MOONS,ph:r=>r.wx&&r.wx.moon||moonAt(r.t),hr:h=>moonAt(h.t)},
  month:{label:'Month',keys:null,ph:null,hr:null}};
function tb(T){if(T==null||isNaN(T))return null;return T<40?'Under 40°':T<50?'40s':T<60?'50s':T<70?'60s':T<80?'70s':'80°+'}
function condPanel(c){
  const k=UI.condK||'wind',sp=UI.condS||'Deer';const C=COND[k];const T=now();
  const recs=c.records.filter(r=>r.kind==='camera'&&statHit(r,sp));const V=visitsOf(recs);
  const cov=new Set(c.records.filter(r=>r.kind==='camera'&&r.species!=='Untagged').map(r=>ymdOf(r.t,c.tz)));
  let rows=[],unit='';
  if(k==='month'){const by={};for(const v of V){const m=ymdOf(v.t0,c.tz).slice(0,7);by[m]=(by[m]||0)+1}const days={};for(const d of cov){const m=d.slice(0,7);days[m]=(days[m]||0)+1}
    rows=Object.keys(days).sort().map(m=>({k:new Date(m+'-15T12:00:00').toLocaleString('en-US',{month:'long',year:'numeric'}),n:by[m]||0,exp:days[m],rate:(by[m]||0)/days[m]}));unit='visits per tagged day'}
  else{const H=WXH.get(c.id);const hrs=H&&H.hours?H.hours.filter(h=>cov.has(ymdOf(h.t,c.tz))):null;
    const n={},e={};for(const v of V){const b=C.ph(v.recs[0]);if(b)n[b]=(n[b]||0)+1}if(hrs)for(const h of hrs){const b=C.hr(h);if(b)e[b]=(e[b]||0)+1}
    rows=C.keys.map(key=>({k:key,n:n[key]||0,exp:hrs?(e[key]||0):null,rate:hrs&&e[key]?(n[key]||0)/e[key]*24:null}));unit=hrs?'visits per 24 hours of that weather':'visits (weather history loading…)'}
  const val=x=>x.rate!=null?x.rate:x.n;const mx=Math.max(.01,...rows.map(val));const best=rows.filter(x=>(x.exp==null||x.exp>=(k==='month'?3:12))&&val(x)>0).sort((a,b)=>val(b)-val(a))[0];
  const spL=sp==='Deer'?'deer':sp==='Buck'?'bucks':'hogs';
  return `<section class="sec"><div class="sech"><h2>${sp==='Deer'?'Deer':sp==='Buck'?'Bucks':'Hogs'} by conditions</h2></div>
   <div class="chips tacchips" role="group" aria-label="Condition">${Object.entries(COND).map(([key,o])=>`<button class="btn ${k===key?'on':''}" data-act="condK" data-k="${key}" aria-pressed="${k===key}">${o.label}</button>`).join('')}</div>
   <div class="seg" role="group" style="margin-top:8px">${[['Deer','Deer'],['Buck','Bucks'],['Hog','Hogs']].map(([v,l])=>`<button data-act="condS" data-k="${v}" aria-pressed="${sp===v}">${l}</button>`).join('')}</div>
   ${best?`<p style="margin-top:10px"><b>Busiest${k==='month'?'':' for the time it lasted'}: ${esc(best.k)}${k==='wind'?' wind':''}</b> <span class="sm mut">— all cameras together</span></p>`:''}
   <div class="bars" style="margin-top:8px">${rows.map(x=>`<div class="bar"><span>${esc(x.k)}</span><div class="tr"><i class="${x.exp!=null&&x.exp<(k==='month'?3:12)?'lo':''} ${best&&x===best?'best':''}" style="width:${100*val(x)/mx}%"></i></div><span class="v">${x.rate!=null?x.rate.toFixed(1):x.n} <span class="mut sm">(${x.n}${x.exp!=null?` in ${x.exp}${k==='month'?' d':' h'}`:''})</span></span></div>`).join('')}</div>
   <p class="sm mut" style="margin-top:6px">Bar = ${esc(unit)}. (visits in hours) shown small. ${C.note||''} Hatched = under ${k==='month'?'3 days':'12 hours'} of that ${k==='month'?'month':'weather'} so far — weak evidence. A visit is photos from one camera within 15 minutes. Only days with tagged photos count.</p></section>`;
}
/* Heat grid: rows = stands (or cameras not tied to a stand), columns = 2-hour blocks, cell = deer visits. */
function standTimeGrid(c,V,title){
  const rows={};for(const v of V){const st=standById(c,v.standId);const cam=c.cameras.find(k=>k.id===v.cameraId);const key=st?st.id:'c:'+v.cameraId;
    const R=rows[key]||(rows[key]={name:st?st.name:(cam?cam.name:'Camera'),b:Array(12).fill(0),n:0});const h=(v.recs[0].hr??localHour(v.t0,c.tz))%24;R.b[Math.floor(h/2)]++;R.n++}
  const list=Object.values(rows).sort((a,b)=>b.n-a.n).slice(0,30);if(!list.length)return '';const mx=Math.max(1,...list.flatMap(r=>r.b));
  let lh=null;if(c.lat!=null)try{const dl=daylight(ymdOf(now(),c.tz),c.lat,c.lon);lh=[localHour(dl.legalStart,c.tz),localHour(dl.legalEnd,c.tz)]}catch(e){}
  const lab=['12a','2a','4a','6a','8a','10a','12p','2p','4p','6p','8p','10p'];
  return `<section class="sec"><div class="sech"><h2>${esc(title)}</h2></div>
   <div class="tgrid" role="table" aria-label="${esc(title)}"><div class="tg-h" role="row"><span></span>${lab.map((l,i)=>`<span class="${lh&&(i*2+1<lh[0]||i*2>lh[1])?'dark':''}">${l}</span>`).join('')}<span>All</span></div>
   ${list.map(r=>`<div class="tg-r" role="row"><b>${esc(r.name)}</b>${r.b.map((v,i)=>`<i class="${v&&v===mx?'top':v>=Math.max(2,.6*mx)?'hi':''}" style="--a:${v?(.12+.6*v/mx).toFixed(2):0}" title="${esc(r.name)} ${lab[i]}–${lab[(i+1)%12]}: ${v} visit${v===1?'':'s'}">${v||''}</i>`).join('')}<span>${r.n}</span></div>`).join('')}</div>
   <p class="sm mut" style="margin-top:6px">Each square is deer visits in that 2-hour block. Grey hours are outside legal shooting light. Darker = more.</p></section>`}
/* ============ STAND PICKER ============ */
/* Hot / cold streaks and other heads-ups for one stand, from camera photos and the kill log. */
const HEATC=new Map(),ROUTEC=new Map(); // caches kept out of the saved camp
function heatMap(c){const T=now();const key=c.records.length+'|'+Math.floor(T/HOUR);const hc=HEATC.get(c.id);if(hc&&hc.key===key)return hc.v;
  const week={},most={},last={},buck={};const deer=c.records.filter(r=>r.kind==='camera'&&r.standId&&r.species==='Deer');
  for(const v of visitsOf(deer.filter(r=>r.t>T-7*DAY))){week[v.standId]=(week[v.standId]||0)+1;most[v.standId]=Math.max(most[v.standId]||0,v.n)}
  for(const r of deer){last[r.standId]=Math.max(last[r.standId]||0,r.t);if((r.labels||[]).includes('Buck')&&r.t>T-7*DAY&&(!buck[r.standId]||r.t>buck[r.standId].t))buck[r.standId]=r}
  const camSt=new Set(c.cameras.filter(x=>x.standId).map(x=>x.standId));const vals=[...camSt].map(id=>week[id]||0).sort((a,b)=>a-b);
  const hot=vals.length>=3?vals[Math.floor(vals.length*.75)]:Infinity;const v={week,most,last,buck,camSt,hot,n:vals.length};HEATC.set(c.id,{key,v});return v}
function standHeat(c,s){const H=heatMap(c),T=now(),out=[];
  const kill=allKills(c).find(k=>k.standId===s.id&&k.t>T-10*DAY);if(kill)out.push(['bad','🎯',`Deer killed here ${fAgo(kill.t)}${kill.by?' by '+kill.by:''} — may be pressured`]);
  if(!H.camSt.has(s.id)){out.push(['mut','📷','No camera here — no photo data']);return out}
  const w=H.week[s.id]||0;
  const m=H.most[s.id]||0,vt=n=>`${n} deer visit${n>1?'s':''} this week${m>1?` (up to ${m} at once)`:''}`;
  if(w>0&&w>=H.hot)out.push(['hot','🔥',`Hot: ${vt(w)} — one of the busiest stands`]);
  else if(w>0)out.push(['ok','🦌',vt(w)]);
  else{const L=H.last[s.id];out.push(['cold','🧊',L?`Cold: no deer on camera in ${Math.max(1,Math.round((T-L)/DAY))} days`:'Cold: no deer on camera yet'])}
  const b=H.buck[s.id];if(b)out.push(['hot','🦌',`Buck on camera ${fAgo(b.t)}${b.buckName?` — “${b.buckName}”`:b.points?` (${b.points} pt)`:''}`]);
  return out}
const heatChips=(c,s)=>{const h=standHeat(c,s);return h.length?`<div class="heat">${h.map(([k,i,t])=>`<span class="hchip h-${k}"><i>${i}</i>${esc(t)}</span>`).join('')}</div>`:''};
function vPick(){
  const c=camp();const ns=nextSession(c);UI.pickYmd=UI.pickYmd||ns.ymd;UI.pickSes=UI.pickSes||ns.ses;
  const R=rankStands(c,UI.pickYmd,UI.pickSes,wxFor(c));
  const today=ymdOf(now(),c.tz);const days=Array.from({length:7},(_,i)=>addDays(today,i));
  const sl=c.shortlist;
  const card=(x,i,grp)=>{const s=x.stand,saved=sl.includes(s.id);
    return `<article class="res ${grp==='rec'&&i===0?'top1':''}"><div class="resh"><span class="rank num n2">${grp==='rec'?i+1:'–'}</span><div class="grow">
      <div class="row sp nw"><h3 style="font-size:20px">${esc(s.name)}</h3>${x.fit!=null&&!x.excluded?`<div class="fit"><b data-count="${x.fit}">${x.fit}</b><small class="mut">fit /100</small></div>`:''}</div>
      <div class="sm mut">Tier ${esc(s.tier)} · ${esc(s.type)}${s.travel?` · ${s.travel} min from camp`:''}</div>
      ${heatChips(c,s)}
      ${x.excluded?statusBox('bad','Not available',x.excluded):''}
      ${x.fit!=null&&!x.excluded?`<div class="meter" aria-hidden="true"><i style="width:${x.fit}%"></i></div>`:''}
      ${why([...x.reasons.slice(0,3),...x.flags])}
      ${x.leave&&!x.excluded?`<p class="sm" style="margin-top:8px"><b>Leave camp by ${fTime(x.leave,c.tz)}</b> <span class="mut">to be settled at legal light</span></p>`:''}
      ${R.hrs.length&&!x.excluded?`<details class="more"><summary>Hour by hour and score breakdown</summary>${windStrip(R.hrs,c,s)}
        <div class="parts"><div>Wind<b>${x.parts.wind??'—'}/50</b></div><div>Tier<b>${x.parts.tier}/20</b></div><div>Activity<b>${x.parts.act}/20</b></div><div>Rest<b>${x.parts.rest}/10</b></div></div>${why(x.reasons.slice(3))}</details>`:''}
      <div class="row" style="margin-top:12px">
      ${!x.excluded?`<button class="btn" data-act="reserve" data-id="${esc(s.id)}">${x.resv&&x.resv.by===c.me?'Release reservation':I.lock+'Reserve'}</button>`:''}<a class="btn ghost" href="#stand-${esc(s.id)}">Stand profile</a></div>
    </div></div></article>`};
  return shell('pick',`${head('Pick my stand','Ranked for one hunt using each stand\'s wind grades, overall grade, recent activity, rest and availability.')}
  <section class="card">
    <label for="pday">Day</label><select id="pday" data-act="pickDay">${days.map(d=>`<option value="${d}" ${d===UI.pickYmd?'selected':''}>${d===today?'Today':d===days[1]?'Tomorrow':''} ${esc(fDay(atLocal(d,'12:00',c.tz),c.tz))}</option>`).join('')}</select>
    <label>Session</label><div class="seg" role="group" aria-label="Session">${['AM','PM'].map(s=>`<button data-act="pickSes" data-s="${s}" aria-pressed="${UI.pickSes===s}">${s==='AM'?'Morning':'Evening'}</button>`).join('')}</div>
    ${wxControl(c)}
    ${wxFor(c).mode==='manual'?`<div class="f3"><div><label for="mdir">From</label><select id="mdir" data-act="wxIn" data-k="dir">${DIRS.map(d=>`<option ${d===UI.wx.dir?'selected':''}>${d}</option>`).join('')}</select></div>
      <div><label for="mspd">Speed mph</label><input id="mspd" type="number" inputmode="numeric" min="0" max="60" value="${esc(UI.wx.spd)}" data-act="wxIn" data-k="spd"></div>
      <div><label for="mgust">Gusts mph</label><input id="mgust" type="number" inputmode="numeric" min="0" max="80" value="${esc(UI.wx.gust)}" data-act="wxIn" data-k="gust"></div></div>
      <div class="f2"><div><label for="msd">Shifts to (optional)</label><select id="msd" data-act="wxIn" data-k="shiftDir"><option value="">No shift</option>${DIRS.map(d=>`<option ${d===UI.wx.shiftDir?'selected':''}>${d}</option>`).join('')}</select></div>
      <div><label for="msa">At</label><input id="msa" type="time" value="${esc(UI.wx.shiftAt)}" data-act="wxIn" data-k="shiftAt"></div></div>`:''}
    <div class="row" style="margin-top:14px">${R.wind?`<b>${R.wind.dir} ${R.wind.spd} mph</b><span class="mut">gusts ${R.wind.gust}${R.wind.shift?` · shifts ${R.wind.shift.from}→${R.wind.shift.to}`:''}</span>`:`<b>${wxFor(c).mode==='manual'?'No wind entered':'No forecast yet'}</b>`}${wxChip(c)}</div>${shiftBanner(c,R)}
    <p class="sm mut" style="margin-top:6px">Window ${fTime(R.w.start,c.tz)}–${fTime(R.w.end,c.tz)}. Wind is the direction it blows from.</p>${agreeLine(c,R.hrs)}${sourcesPanel(c,R.hrs)}
  </section>
  <details class="more card" style="margin-top:12px"><summary>How the fit score works</summary><div class="sm">
    <p>The fit score (0–100) ranks stands for this hunt. <b>It is not a probability of seeing deer.</b></p>
    <p style="margin-top:8px"><b>First, hard rules:</b> stands reserved by someone else, or are marked unsafe are listed as unavailable. Stands whose wind rating is poor for most of the window are listed separately.</p>
    <p style="margin-top:8px"><b>Then points:</b> Wind 50 (average of each hour's letter grade for this stand: S 5, A 4, B 3, C 2, D 1, F 0) · Tier 20 (S 20, A 17, B 13, C 9, D 5, F 1) · Recent activity 20 (deer per sit over 30 days and camera deer detections per day of uptime, each compared with the camp average; neutral 10 when there is too little data) · Rest 10 (minus 5 per sit in the last 3 days).</p>
    <p style="margin-top:8px"><b>Stand type:</b> on a marginal (C or D) wind, a box blind counts a half grade better and a ground blind a half step worse. Turn this off in Settings.</p>
</div></details>
  <section class="sec"><div class="sech"><h2>Recommended · ${R.rec.length}</h2></div>${R.rec.map((x,i)=>card(x,i,'rec')).join('')||'<div class="empty">No stands suit this wind.</div>'}</section>
  ${R.poor.length?`<section class="sec"><div class="sech"><h2>Poor wind today · ${R.poor.length}</h2></div><details class="more"><summary>Show ${R.poor.length} stands</summary>${R.poor.map((x,i)=>card(x,i,'poor')).join('')}</details></section>`:''}
  ${R.unavailable.length?`<section class="sec"><div class="sech"><h2>Unavailable · ${R.unavailable.length}</h2></div>${R.unavailable.map((x,i)=>card(x,i,'un')).join('')}</section>`:''}
`);
}

/* ============ SAVED HUNTS ============ */
function planRow(c,p){
  const b=briefing(c,p,wxFor(c));
  return `<a class="li" href="#plans"><div class="grow"><b>${esc(sesLabel(c,p.ymd,p.session))}</b>${b.changes.length?' '+stat('warn','Changed'):''}<div class="sm">${b.cands.map(x=>`${esc(x.stand.name)}${x.excluded?' (unavailable)':''}`).join(' · ')}</div>
   <div class="sm mut">Best now: ${esc(b.best?.stand.name||'none suitable')} · briefing ${esc(p.brief)}</div></div><span class="chev">${I.chev}</span></a>`;
}
function vPlans(){
  const c=camp();const t=now();
  const up=c.plans.filter(p=>!p.done&&atLocal(p.ymd,p.end,c.tz)>=t);
  const due=c.plans.filter(p=>!p.done&&atLocal(p.ymd,p.end,c.tz)<t);
  const past=c.plans.filter(p=>p.done);
  const pc=p=>{const b=briefing(c,p,wxFor(c));const W=b.R;
    return `<article class="card" style="margin-bottom:14px"><div class="row sp"><div><h2>${esc(sesLabel(c,p.ymd,p.session))}</h2><div class="sm mut">${esc(fDayLong(atLocal(p.ymd,'12:00',c.tz),c.tz))}</div></div>${srcChip(p)}</div>
     <div class="list" style="margin-top:12px">${b.cands.map(x=>`<a class="li" href="#stand-${esc(x.stand.id)}"><div class="grow"><b>${esc(x.stand.name)}</b>${x===b.best?' '+stat('ok','Best now'):''}<div class="sm mut">${x.excluded?esc(x.excluded):x.windAvg!=null&&x.windAvg<POOR?'Poor wind for this hunt':esc((x.reasons[0]||['',''])[1])}</div></div>${x.fit!=null&&!x.excluded?`<div class="fit"><b>${x.fit}</b><small class="mut">fit</small></div>`:''}</a>`).join('')}</div>
     ${b.changes.length?`<div style="margin-top:12px">${b.changes.map(ch=>statusBox('warn','Changed since you saved',ch)).join('')}</div>`:p.snapshot?`<p class="sm mut" style="margin-top:10px">${SI.ok} No meaningful change since saved ${esc(fAgo(p.snapshot.at))}.</p>`:''}
     <dl class="kv" style="margin-top:14px"><dt>Briefing</dt><dd>${esc(p.brief)}</dd><dt>Leave camp</dt><dd>${esc(p.depart||'—')}</dd><dt>Done by</dt><dd>${esc(p.end)}</dd><dt>Notify</dt><dd>${Object.entries(p.notify).filter(e=>e[1]).map(e=>({briefing:'Briefing',changes:'Meaningful changes',depart:'Departure reminder',checkin:'Post-hunt check-in'})[e[0]]).join(', ')||'Off'}</dd></dl>
     <p class="sm" style="margin-top:8px">${stat('unk','Push not connected')} <span class="mut">Nothing is sent yet; preview shows what would be.</span></p>
     <div class="row" style="margin-top:12px"><button class="btn pri grow" data-act="preview" data-id="${p.id}">${I.bell}Preview briefing</button><button class="btn" data-act="editPlan" data-id="${p.id}">Edit</button><button class="btn" data-act="checkin" data-id="${p.id}">Check in</button><button class="btn ghost" data-act="delPlan" data-id="${p.id}">Delete</button></div></article>`};
  return shell('plans',`${head('Saved hunts','Save several candidate stands the night before. BuckBase re-checks them and flags meaningful changes. Saving is not reserving.')}
  <a class="btn cu" href="#pick">${I.plus}Plan a hunt</a>
  ${due.length?`<section class="sec"><div class="sech"><h2>Waiting for check-in</h2></div>${due.map(p=>`<div class="card" style="margin-bottom:10px"><div class="row sp"><div><b>${esc(sesLabel(c,p.ymd,p.session))}</b><div class="sm mut">${p.standIds.map(id=>esc(standName(c,id)||'Removed')).join(', ')}</div></div><button class="btn cu" data-act="checkin" data-id="${p.id}">How was it?</button></div></div>`).join('')}</section>`:''}
  <section class="sec"><div class="sech"><h2>Upcoming</h2></div>${up.map(pc).join('')||'<div class="empty">No upcoming hunts saved.</div>'}</section>
  ${past.length?`<section class="sec"><div class="sech"><h2>Completed</h2></div><div class="list">${past.map(p=>`<div class="li"><div class="grow"><b>${esc(sesLabel(c,p.ymd,p.session))}</b><div class="sm mut">${esc(p.done.outcome)} · ${esc(standById(c,p.done.standId)?.name||'Other stand')}</div></div></div>`).join('')}</div></section>`:''}`);
}

/* ============ WILDLIFE ============ */
/* ============ STAND STATS — from camera photos ============ */
const STAT_KINDS=[['Deer','Deer'],['Buck','Bucks'],['Doe','Does'],['Hog','Hogs'],['any','All animals']];
const statHit=(r,k)=>{const L=r.labels||[];if(k==='any')return !['Nothing','Untagged','Unsure','People'].includes(r.species);if(k==='Deer')return r.species==='Deer';return L.includes(k)||r.species===k};
const dir8=w=>w&&w.windDeg!=null?DIRS[Math.round(((+w.windDeg%360)+360)%360/45)%8]:w&&w.windDir?(DWORDS[String(w.windDir).toLowerCase()]||String(w.windDir).replace(/^([NS])[NS]?([EW])$/,'$1$2').replace(/^(N|S|E|W)(N|S|E|W)(E|W)$/,'$2$3')):null;
function hoursLabel(h){const f=x=>{const hh=(x+24)%24;return (hh%12||12)+(hh<12?' AM':' PM')};return f(h)+'–'+f(h+2)}
function bars(vals,labels,opt={}){const mx=Math.max(1,...vals);const w=opt.w||320,h=opt.h||90,bw=w/vals.length;
  return `<svg class="sbars" viewBox="0 0 ${w} ${h+18}" role="img" aria-label="${esc(opt.label||'')}">${vals.map((v,i)=>{const bh=Math.round((v/mx)*(h-4));return `<rect x="${(i*bw+1).toFixed(1)}" y="${h-bh}" width="${(bw-2).toFixed(1)}" height="${bh}" rx="2" fill="${opt.hi&&opt.hi(i)?'var(--cu)':'var(--ink2)'}" opacity="${v?1:.15}"><title>${esc(labels[i])}: ${v}</title></rect>`}).join('')}
  ${labels.map((l,i)=>opt.every&&i%opt.every?'':`<text x="${(i*bw+bw/2).toFixed(1)}" y="${h+14}" text-anchor="middle" font-size="10" fill="var(--ink2)">${esc(l)}</text>`).join('')}</svg>`}
function statGroups(c,kind,days){
  const since=days?now()-days*DAY:0;const recs=c.records.filter(r=>r.kind==='camera'&&r.t>=since&&statHit(r,kind));
  const legal=t=>{if(c.lat==null)return null;try{const d=daylight(ymdOf(t,c.tz),c.lat,c.lon);return t>=d.firstLight&&t<=d.lastLight}catch(e){return null}};
  const g={};for(const r of recs){const st=standById(c,r.standId);const cam=c.cameras.find(k=>k.id===r.cameraId);const key=st?'s:'+st.id:'c:'+(cam?cam.id:'?');
    const G=g[key]||(g[key]={key,name:st?st.name:(cam?cam.name:'Camera'),stand:st,cams:new Set(),recs:[]});G.recs.push(r);if(cam)G.cams.add(cam.name)}
  return Object.values(g).map(G=>{const R=G.recs;const hr=Array(24).fill(0),wd=Object.fromEntries(DIRS.map(d=>[d,0])),tb=[0,0,0,0,0],moon={},pr={R:0,F:0,S:0},bucks={};let animals=0,day=0,known=0;
    const V=visitsOf(R);const visits=V.length;for(const v of V)animals+=v.n;
    for(const r of V.map(v=>v.recs.find(x=>x.buckName)||v.recs[0])){hr[r.hr??hourIn(r.t,c.tz)]++;
      const d=dir8(r.wx);if(d)wd[d]++;const T=r.wx&&r.wx.temp;if(T!=null)tb[T<40?0:T<50?1:T<60?2:T<70?3:4]++;if(r.wx&&r.wx.moon)moon[r.wx.moon]=(moon[r.wx.moon]||0)+1;
      const pt=r.wx&&String(r.wx.pressureTrend||'')[0];if(pr[pt]!=null)pr[pt]++;const L=legal(r.t);if(L!=null){known++;if(L)day++}
      if(r.buckName){const b=bucks[r.buckName]||(bucks[r.buckName]={n:0,last:0});b.n++;b.last=Math.max(b.last,r.t)}}
    let best=0;for(let h=0;h<24;h++){if(hr[h]+hr[(h+1)%24]>hr[best]+hr[(best+1)%24])best=h}
    const winds=DIRS.filter(d=>wd[d]).sort((a,b)=>wd[b]-wd[a]);
    return {...G,photos:R.length,visits,animals,hr,wd,winds,best,tb,moon,pr,bucks,dayPct:known?Math.round(day/known*100):null,last:Math.max(...R.map(r=>r.t))}}).sort((a,b)=>b.visits-a.visits||b.animals-a.animals);
}
function vStats(){
  const c=camp();const kind=UI.statK||'Deer',days=UI.statD===undefined?30:UI.statD;const G=statGroups(c,kind,days);const kl=STAT_KINDS.find(k=>k[0]===kind)[1];
  const camRecs=c.records.filter(r=>r.kind==='camera');const unassigned=c.cameras.filter(k=>!k.standId&&camRecs.some(r=>r.cameraId===k.id));
  const mx=Math.max(1,...G.map(g=>g.visits));const open=UI.statOpen;
  const detail=g=>`<div class="sdet">
    <h3>Time of day</h3>${bars(g.hr,[...Array(24)].map((_,h)=>(h%12||12)+(h<12?'a':'p')),{every:3,label:'Photos by hour',hi:h=>h===g.best||h===(g.best+1)%24})}
    <p class="sm mut">Busiest: <b>${hoursLabel(g.best)}</b>${g.dayPct!=null?` · ${g.dayPct}% during legal shooting light`:''}</p>
    <h3>Wind when they showed up</h3>${bars(DIRS.map(d=>g.wd[d]),DIRS,{label:'Photos by wind direction',hi:i=>g.winds.slice(0,2).includes(DIRS[i])})}
    <p class="sm mut">Wind from the camera's weather report (where it blows from). Compare with this stand's wind grades.</p>
    <h3>Temperature</h3>${bars(g.tb,['<40°','40s','50s','60s','70°+'],{label:'Photos by temperature'})}
    <div class="row" style="margin-top:8px;gap:14px;flex-wrap:wrap"><span class="sm"><b>Pressure:</b> rising ${g.pr.R} · falling ${g.pr.F} · steady ${g.pr.S}</span>
     <span class="sm"><b>Moon:</b> ${Object.entries(g.moon).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([m,n])=>esc(m)+' '+n).join(' · ')||'—'}</span></div>
    ${Object.keys(g.bucks).length?`<h3>Named bucks here</h3><div class="list">${Object.entries(g.bucks).sort((a,b)=>b[1].last-a[1].last).map(([n,b])=>`<div class="li"><div class="grow"><b>“${esc(n)}”</b><div class="sm mut">${b.n} visit${b.n>1?"s":""} · last ${esc(fAgo(b.last))}</div></div></div>`).join('')}</div>`:''}
    <h3>Latest</h3><div class="photos">${g.recs.filter(r=>r.thumb).slice(0,6).map(r=>`<button class="ph tacph" data-act="tacPhoto" data-id="${esc(r.id)}"><img src="${esc(r.thumb)}" alt="" loading="lazy"><span class="cnt">${esc(tacLabel(r))} · ${esc(fDay(r.t,c.tz))}</span></button>`).join('')}</div>
    ${g.stand?`<a class="btn ghost" style="margin-top:10px" href="#stand-${esc(g.stand.id)}">Open ${esc(g.stand.name)}</a>`:''}</div>`;
  // named bucks across the property
  const nb={};for(const r of camRecs)if(r.buckName){const b=nb[r.buckName]||(nb[r.buckName]={n:0,last:0,where:{},hr:Array(24).fill(0),pts:null});b.n++;if(r.t>b.last){b.last=r.t;b.lastAt=(standById(c,r.standId)||c.cameras.find(k=>k.id===r.cameraId)||{}).name}b.hr[r.hr??hourIn(r.t,c.tz)]++;const w=(standById(c,r.standId)||c.cameras.find(k=>k.id===r.cameraId)||{}).name||'?';b.where[w]=(b.where[w]||0)+1;if(r.points)b.pts=Math.max(b.pts||0,r.points)}
  return shell('stats',`${head('Stand stats','Which stands get which deer, when, and in what weather — from your camera photos.')}
   <div class="seg" role="group" aria-label="What to count">${STAT_KINDS.map(([k,l])=>`<button data-act="statK" data-k="${k}" aria-pressed="${kind===k}">${l}</button>`).join('')}</div>
   <div class="seg" role="group" aria-label="Time range" style="margin-top:8px">${[[7,'7 days'],[30,'30 days'],[0,'All']].map(([d,l])=>`<button data-act="statD" data-d="${d}" aria-pressed="${days===d}">${l}</button>`).join('')}</div>
   ${unassigned.length?`<div class="notice" style="margin-top:12px">${SI.unk} <div><b>${unassigned.length} camera${unassigned.length>1?'s aren’t':' isn’t'} tied to a stand yet</b>, so ${unassigned.length>1?'they show':'it shows'} by camera name. <button class="linkbtn" data-act="camMatch">Match cameras to stands</button>.</div></div>`:''}
   ${kind==='Buck'||kind==='Doe'?`<p class="sm mut" style="margin-top:10px">Bucks and does come from your tags and the AI's buck/doe guesses. Night photos are less certain.</p>`:''}
   ${standTimeGrid(c,visitsOf(c.records.filter(r=>r.kind==='camera'&&(!days||r.t>=now()-days*DAY)&&statHit(r,kind))),`When ${kl.toLowerCase()} show up · ${days?'last '+days+' days':'all photos'}`)}
   <section class="sec"><div class="sech"><h2>${esc(kl)} by stand · ${days?'last '+days+' days':'all photos'}</h2></div>
   ${G.length?`<div class="list">${G.map((g,i)=>`<div class="srow ${open===g.key?'open':''}"><button class="li sbtn" data-act="statOpen" data-k="${esc(g.key)}" aria-expanded="${open===g.key}">
      <span class="rank">${i+1}</span><div class="grow"><b>${esc(g.name)}</b>${!g.stand?' <span class="sm mut">(camera)</span>':''}
       <div class="sbar"><i style="width:${Math.round(g.visits/mx*100)}%"></i></div>
       <div class="sm mut"><b>${g.visits} visit${g.visits>1?'s':''}</b> (${g.photos} photo${g.photos>1?'s':''}) · best ${hoursLabel(g.best)}${g.winds.length?' · wind '+g.winds.slice(0,2).join(', '):''} · last ${esc(fAgo(g.last))}</div></div><span class="chev">${I.chev}</span></button>
      ${open===g.key?detail(g):''}</div>`).join('')}</div>`:`<div class="empty">No ${esc(kl.toLowerCase())} in this window yet.</div>`}</section>
   ${Object.keys(nb).length?`<section class="sec"><div class="sech"><h2>Named bucks</h2></div><div class="list">${Object.entries(nb).sort((a,b)=>b[1].last-a[1].last).map(([n,b])=>{let bh=0;b.hr.forEach((v,h)=>{if(v>b.hr[bh])bh=h});return `<div class="li"><div class="grow"><b>“${esc(n)}”</b>${b.pts?` <span class="sm">${b.pts} pt</span>`:''}<div class="sm mut">${b.n} photo${b.n>1?'s':''} · last at ${esc(b.lastAt||'?')} ${esc(fAgo(b.last))} · usually around ${(bh%12||12)+(bh<12?' AM':' PM')}</div><div class="sm">${Object.entries(b.where).sort((x,y)=>y[1]-x[1]).map(([w,k])=>esc(w)+' '+k).join(' · ')}</div></div></div>`}).join('')}</div></section>`:''}
   <p class="sm mut" style="margin-top:14px">A visit is a run of photos from one camera with no more than 15 minutes between them, so a deer standing at a feeder counts once, not 20 times. It still can't tell if the same deer comes back later. Weather is what the camera recorded at the moment of the photo.</p>`);
}

function vWildlife(){
  const c=camp();const t=now();const tab=UI.wl;
  const segs=[['observed','Observed'],['historical','Historical'],['projected','Projected']];
  let body='';
  if(tab==='observed'){
    const obs=c.records.filter(r=>(r.kind==='camera'||r.kind==='sit'&&r.deer>0||r.kind==='sighting')&&r.t>t-7*DAY);
    const deerDet=obs.filter(r=>r.kind==='camera'&&r.species==='Deer');
    const dVis=visitsOf(deerDet);const byStand={};for(const v of dVis){const k=v.standId||('cam:'+v.cameraId);byStand[k]=(byStand[k]||0)+1}for(const r of obs.filter(r=>r.kind!=='camera'))byStand[r.standId]=(byStand[r.standId]||0)+1;
    const topS=Object.entries(byStand).sort((a,b)=>b[1]-a[1]).slice(0,6);const mx=Math.max(1,...topS.map(x=>x[1]));
    body=`<p class="mut">Where deer were photographed or seen in the last 7 days. An old photo is not a current location.</p>
    <div class="grid2" style="margin-top:14px"><div class="card"><div class="num n2">${dVis.length}</div><div class="mut">deer visits on camera</div><div class="sm mut">${deerDet.length} photos · ${dVis.filter(v=>v.recs.some(x=>(x.labels||[]).includes('Buck'))).length} with a buck · visits, not unique deer</div></div>
     <div class="card"><div class="num n2">${obs.filter(r=>r.kind==='sit').reduce((a,r)=>a+r.deer,0)}</div><div class="mut">deer seen from stands</div><div class="sm mut">over ${c.records.filter(r=>r.kind==='sit'&&r.t>t-7*DAY).length} logged sits</div></div></div>
    <section class="sec"><div class="sech"><h2>By stand · 7 days</h2></div><div class="bars">${topS.map(([id,n])=>`<div class="bar"><a href="${id.startsWith('cam:')?'#cameras':'#stand-'+esc(id)}">${esc(id.startsWith('cam:')?(c.cameras.find(k=>k.id===id.slice(4))?.name||'Camera')+' (camera)':standName(c,id)||id)}</a><div class="tr"><i style="width:${100*n/mx}%"></i></div><span class="v">${n}</span></div>`).join('')||'<div class="empty">Nothing recorded.</div>'}</div>
     <p class="sm mut" style="margin-top:8px">Deer visits (photos from one camera within 15 minutes count once) plus sightings from stands. Favours stands with cameras.</p></section>
    <section class="sec"><div class="sech"><h2>Latest</h2>${prov('demo')}</div><div class="list">${obs.slice(0,12).map(r=>activityRow(c,r)).join('')}</div></section>`;
  }else if(tab==='historical'){
    const since=t-30*DAY;const det0=c.records.filter(r=>r.kind==='camera'&&r.species==='Deer'&&r.t>=since);const VV=visitsOf(det0);const det=VV.map(v=>v.recs[0]);
    const hours=Array(24).fill(0);det.forEach(r=>hours[(r.hr??localHour(r.t,c.tz))%24]++);
    const cw={};for(const r of det){const d=dir8(r.wx);if(d)cw[d]=(cw[d]||0)+1}const cwm=Math.max(1,...Object.values(cw));
    const wxDays={};for(const r of c.records.filter(r=>r.kind==='camera'&&r.t>=since)){const d=dir8(r.wx);if(d)wxDays[d]=(wxDays[d]||0)+1}const wxTot=Math.max(1,Object.values(wxDays).reduce((a,b)=>a+b,0));const hm=Math.max(1,...hours);
    let lh=[-1,99];if(c.lat!=null){const dl=daylight(ymdOf(t,c.tz),c.lat,c.lon);lh=[localHour(dl.legalStart,c.tz),localHour(dl.legalEnd,c.tz)]}
    const sits=c.records.filter(r=>r.kind==='sit'&&r.t>=t-45*DAY);
    const per=c.stands.map(s=>{const m=sits.filter(r=>r.standId===s.id);return {s,n:m.length,d:sum(m.map(r=>r.deer)),dps:m.length?sum(m.map(r=>r.deer))/m.length:0}}).filter(x=>x.n).sort((a,b)=>b.dps-a.dps||b.n-a.n);
    const pm=Math.max(.1,...per.map(x=>x.dps));
    const cov=new Set(c.records.filter(r=>r.kind==='camera'&&r.t>=since&&r.species!=='Untagged').map(r=>ymdOf(r.t,c.tz)));const wkN=Array(7).fill(0),wkD=Array(7).fill(0);for(let d=0;d<30;d++){const tt=t-d*DAY;if(cov.has(ymdOf(tt,c.tz)))wkN[weekdayOf(tt,c.tz)]++}det.forEach(r=>wkD[weekdayOf(r.t,c.tz)]++);const covL=[...cov].sort();
    const wk=wkD.map((v,i)=>v/Math.max(1,wkN[i]));const wm=Math.max(.1,...wk);
    const byW={};sits.forEach(r=>{const k=r.wx?.dir||'?';(byW[k]=byW[k]||[]).push(r.deer)});
    body=`<p class="mut">Where and when deer have appeared over time. Counts are corrected for effort where the data allows.</p>
    <section class="sec"><div class="sech"><h2>Deer visits by hour · 30 days</h2>${c.demo?prov('demo'):''}</div>
     <div class="hours" role="img" aria-label="Deer detections by hour of day">${hours.map((v,h)=>`<i class="${h>=lh[0]&&h<=lh[1]?'':'dl'}" style="height:${100*v/hm}%" title="${h}:00 — ${v}"></i>`).join('')}</div>
     <div class="hlab">${hours.map((_,h)=>`<span>${h%6===0?(h===0?'12a':h===12?'12p':h>12?h-12+'p':h+'a'):''}</span>`).join('')}</div>
     <div class="legend"><span><i style="background:var(--ink)"></i>Within legal hours</span><span><i style="background:var(--cu)"></i>Outside legal hours</span></div>
     <p class="sm mut" style="margin-top:6px">${det.length} deer visits (${det0.length} photos) from ${c.cameras.length} cameras. Cameras record all night; hunters do not — so these are not directly comparable to stand sightings.</p></section>
    <section class="sec"><div class="sech"><h2>Deer seen per sit · 45 days</h2>${prov('demo')}</div><div class="bars">${per.slice(0,12).map(x=>`<div class="bar"><a href="#stand-${esc(x.s.id)}">${esc(x.s.name)}</a><div class="tr"><i class="${x.n<3?'lo':''}" style="width:${100*x.dps/pm}%"></i></div><span class="v">${x.dps.toFixed(1)} <span class="mut sm">(${x.n} sit${x.n>1?'s':''})</span></span></div>`).join('')}</div>
     <div class="legend"><span><i style="background:var(--ink)"></i>3+ sits</span><span><i style="background:repeating-linear-gradient(90deg,var(--ink2) 0 3px,transparent 3px 6px)"></i>Under 3 sits — weak evidence</span></div></section>
    <section class="sec"><div class="sech"><h2>Deer visits per day, by weekday</h2></div><div class="bars">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((d,i)=>`<div class="bar"><span>${d}</span><div class="tr"><i style="width:${100*wk[i]/wm}%"></i></div><span class="v">${wkN[i]?wk[i].toFixed(1):'—'}</span></div>`).join('')}</div>
     <p class="sm mut" style="margin-top:6px">Divided by how many of each weekday have tagged photos${covL.length?` (${esc(fDay(Date.parse(covL[0]+'T12:00:00'),c.tz))} – ${esc(fDay(Date.parse(covL[covL.length-1]+'T12:00:00'),c.tz))})`:''}. A weekday with no tagged photos yet shows —.</p></section>
    ${standTimeGrid(c,VV,'Deer at each stand, by time of day · 30 days')}
    ${condPanel(c)}
    <section class="sec"><div class="sech"><h2>Deer per sit by wind</h2>${prov('demo','Demo wind history')}</div><div class="bars">${DIRS.map(d=>{const a=byW[d]||[];return `<div class="bar"><span>${d} <span class="mut sm">(${a.length})</span></span><div class="tr"><i class="${a.length<3?'lo':''}" style="width:${a.length?100*avg(a)/Math.max(.1,...DIRS.map(k=>avg(byW[k]||[]))):0}%"></i></div><span class="v">${a.length?avg(a).toFixed(1):'—'}</span></div>`}).join('')}</div></section>`;
  }else{
    const pats=buckPatterns(c);
    body=`<p class="mut">Where deer may be active under similar conditions. Shown only when your own records repeat — never from generic folklore.</p>
    ${statusBox('unk','Camp-wide projections: not enough evidence yet','Needs at least a full season of timestamped camera and sit records with matching weather history, plus camera uptime. Until then BuckBase shows observed and historical data only.')}
    <section class="sec"><div class="sech"><h2>Recurring individual deer</h2>${prov('demo')}</div>
    ${pats.map(p=>`<div class="card"><div class="row sp"><h3>${esc(p.name)}</h3>${p.level==='established'?stat('ok','Established pattern'):p.level==='candidate'?stat('warn','Possible pattern'):stat('unk','No pattern')}</div>
      <div class="list" style="margin-top:10px">${p.ds.map(d=>`<div class="li"><span class="grow">${esc(fDT(d.t,c.tz))}</span><span class="mut sm">${esc(standName(c,d.standId)||'')}</span></div>`).join('')}</div>
      <p style="margin-top:10px">${p.rep?`${p.rep.length} detections share the same weekday and time (${esc(fDay(p.rep[0].t,c.tz).split(',')[0])}s around ${esc(fTime(p.rep[0].t,c.tz))}) across ${p.weeks} week${p.weeks>1?'s':''}. A pattern is marked established at 4+ repeats over 3+ weeks.`:'No repeat yet.'}</p>
      <p class="sm mut" style="margin-top:6px">Identity is a member's judgment from photos; BuckBase does not identify individual deer automatically.</p></div>`).join('')||'<div class="empty">No individually identified deer yet.</div>'}</section>`;
  }
  return shell('wildlife',`${head('Where are the deer?','')}
   <div class="seg" role="tablist" aria-label="Evidence type">${segs.map(([k,l])=>`<button role="tab" data-act="wl" data-k="${k}" aria-pressed="${tab===k}" aria-selected="${tab===k}">${l}</button>`).join('')}</div>
   <div style="margin-top:16px">${body}</div>`);
}

/* ============ STAND PROFILE ============ */
function vStand(id){
  const c=camp();const s=standById(c,id);if(!s)return shell('stands',`${head('Stand not found','It may have been deleted.','stands','Stand directory')}`);
  const ns=nextSession(c);const R=rankStands(c,ns.ymd,ns.ses,wxFor(c));const x=R.all.find(y=>y.stand.id===id);
  const f=c.feeders.find(z=>z.id===s.feederId),cam=c.cameras.find(z=>z.id===s.cameraId),plot=c.plots.find(z=>z.id===s.plotId);
  const recs=c.records.filter(r=>r.standId===id&&r.kind!=='camera').slice(0,8);
  const camRecs=c.records.filter(r=>r.standId===id&&r.kind==='camera'&&r.species==='Deer'&&r.t>now()-14*DAY);
  const saved=c.shortlist.includes(id);
  return shell('stand',`${head(s.name,`Tier ${esc(s.tier)} · ${esc(s.type)} · ${s.travel?s.travel+' min from camp':'time from camp not set'}`,'stands','Stand directory')}
  <div class="row">${srcChip(s)}${s.condition!=='Good'?stat(s.condition==='Unsafe'?'bad':'warn',s.condition):''}</div>
  <div class="acts">
    <button class="btn cu" data-act="logRec" data-k="harvest" data-id="${esc(id)}">${I.target}Add kill</button>
    <button class="btn pri" data-act="logRec" data-k="sighting" data-id="${esc(id)}">${I.eye}Add sighting</button>
    <button class="btn" data-act="reserve" data-id="${esc(id)}">${I.lock}Reserve</button>
    <button class="btn" data-act="editStand" data-id="${esc(id)}">${I.edit}Edit stand</button>
    ${f?`<button class="btn" data-act="editFeeder" data-id="${esc(f.id)}">${I.feeder}Edit feeder</button>`:`<button class="btn" data-act="editFeeder" data-id="" data-stand="${esc(id)}">${I.feeder}Add feeder</button>`}
    ${standLL(s)?`<a class="btn" href="${gmapsAt(standLL(s).lat,standLL(s).lng)}" target="_blank" rel="noopener">${I.pin}View location</a>`:`<a class="btn" href="#map">${I.pin}View location</a>`}</div>
  ${s.needsWind?statusBox('warn','Rate this stand\'s winds','It came in from Google Earth without wind ratings, so the stand picker scores it as a poor match for every wind. Tap Edit stand.'):''}
  <div class="grid2">
   <section class="card"><div class="row sp"><h2>Wind</h2>${x&&R.wind?wxChip(c):''}</div>${rose(s,R.wind?R.wind.deg:null)}
     <p id="roseOut" class="roseout" aria-live="polite">Tap a direction to check it</p><p class="sm mut" style="text-align:center">${R.wind?`Copper arrow: ${esc(sesLabel(c,ns.ymd,ns.ses).toLowerCase())} wind, ${R.wind.dir} ${R.wind.spd} mph. `:''}Longer, denser wedge = better grade for that wind.</p>
     <div class="gradeline" style="margin-top:10px">${DIRS.map(d=>`<div class="wg${s.wind[d]||0}"><small>${d}</small><b>${gradeOf(s.wind[d])}</b></div>`).join('')}</div></section>
   <section class="card"><h2>${esc(sesLabel(c,ns.ymd,ns.ses))}</h2>
     ${x?(x.excluded?statusBox('bad','Not available',x.excluded):`<div class="row sp" style="margin-top:8px"><span class="mut">Fit score</span><span class="num n2">${x.fit??'—'}<span class="sm mut">/100</span></span></div>${why([...x.reasons,...x.flags])}${x.leave?`<p style="margin-top:10px"><b>Leave camp by ${fTime(x.leave,c.tz)}</b></p>`:''}`):''}
     ${R.hrs.length?`<div style="margin-top:12px">${windStrip(R.hrs,c,s)}</div>`:''}</section>
  </div>
  <section class="sec"><div class="sech"><h2>Access</h2></div><dl class="kv card"><dt>From camp</dt><dd>${s.travel?`<b>${s.travel} min</b>${s.travelBy?' · '+esc(s.travelBy.toLowerCase()):''}`:'<span class="mut">Not saved yet</span>'} <button class="linkbtn" data-act="travelSet" data-id="${esc(s.id)}">${s.travel?'Change':'Add'}</button></dd>
   ${(()=>{const rt=standRoute(c,s);return rt?`<dt>Distance</dt><dd>${rt.mi} mi${rt.onTrail?' by trail':''} · about ${walkMin(rt)} min walking <button class="linkbtn" data-act="routeOnMap" data-id="${esc(s.id)}">Show the way on the map</button></dd>`:''})()}
   <dt>Route notes</dt><dd>${esc(s.route||'Not entered')}</dd>
    <dt>GPS</dt><dd>${standLL(s)?`${standLL(s).lat.toFixed(5)}, ${standLL(s).lng.toFixed(5)} · <a href="${gmapsAt(standLL(s).lat,standLL(s).lng)}" target="_blank" rel="noopener">Google Maps</a> · <a href="${gmapsTo(standLL(s).lat,standLL(s).lng)}" target="_blank" rel="noopener">Directions</a>`:'Not entered'}</dd>${s.distMi!=null?`<dt>From camp</dt><dd>${s.distMi} mi straight line</dd>`:''}<dt>Map link</dt><dd>${/^https?:\/\//i.test(s.link)?`<a href="${esc(s.link)}" target="_blank" rel="noopener">Open saved link</a>`:'None'}</dd>${s.notes?`<dt>Notes</dt><dd>${esc(s.notes)}</dd>`:''}</dl></section>
  <section class="sec"><div class="sech"><h2>Linked equipment</h2></div><div class="grid2">
    ${f?feederCard(c,f):`<div class="empty">No feeder assigned.</div>`}
    <div class="card"><h3>${I.cam} Camera</h3>${cam?`<p style="margin-top:6px"><b>${esc(cam.name)}</b> ${stat(cam.status==='Reporting'?'ok':cam.status==='Offline'?'bad':'warn',cam.status)}</p><p class="sm mut">${camRecs.length} deer detections in 14 days · ${prov('demo')}</p>`:'<p class="mut">None assigned.</p>'}
     <h3 style="margin-top:14px">Food plot</h3>${plot?`<p>${esc(plot.name)} · ${plot.acres} ac · ${esc(plot.crop)}</p>`:'<p class="mut">None.</p>'}</div></div></section>
  <section class="sec"><div class="sech"><h2>History at this stand</h2></div>${recs.length?`<div class="list">${recs.map(r=>recRow(c,r)).join('')}</div>`:'<div class="empty">No sits or sightings recorded.</div>'}</section>`);
}
function recRow(c,r){
  const s=standById(c,r.standId);
  const t=r.harvest?`Kill · ${kSpecies(r)}${kDet(r)?' · '+esc(kDet(r)):''}`:r.kind==='sit'?`${r.outcome} · ${r.deer} deer`:r.kind==='sighting'?`Sighting · ${r.deer||0} deer${r.other?.length?' · '+r.other.join(', '):''}`:r.kind==='maint'?`Maintenance · ${r.notes}`:`Camera · ${r.species}`;
  return `<div class="li"><div class="grow"><b>${esc(t)}</b><div class="sm mut">${esc(fDT(r.t,c.tz))} · ${esc(s?.name||'Camp')} · ${esc(r.hunter||'')}</div>${r.notes&&r.kind!=='maint'?`<div class="sm">${esc(r.notes)}</div>`:''}</div>${srcChip(r)}</div>`;
}
function feederCard(c,f){
  const k=feederCalc(f);
  return `<div class="card"><div class="row sp"><h3>${esc(f.name)}</h3>${prov('est')}</div><div class="feeder" style="margin-top:8px">${feederArt(k.pct)}<div>
   <div class="num n2">${k.pct}%</div><div class="sm">${Math.round(k.rem)} of ${f.capacity} lb</div>
   <div class="sm mut" style="margin-top:6px">${k.daily?`${k.daily.toFixed(1)} lb/day · empty ~${esc(fDay(k.empty,c.tz))}`:'Not dispensing'}<br>Refill by ${k.refillBy?esc(fDay(k.refillBy,c.tz)):'—'} · ${k.bags} bag${k.bags===1?'':'s'} to top off</div>
   ${f.notes?`<div class="sm" style="margin-top:6px">${SI.warn} ${esc(f.notes)}</div>`:''}</div></div>
   <div class="row" style="margin-top:10px"><button class="btn grow" data-act="refill" data-id="${esc(f.id)}">Record refill</button><button class="btn grow" data-act="editFeeder" data-id="${esc(f.id)}">Edit</button></div>
   <p class="sm mut" style="margin-top:6px">From last fill ${esc(fAgo(f.fillT))} and a ${f.rate} lb/s rate — not a sensor reading.</p></div>`;
}

/* ============ STANDS / MAP / CREEK / CAMERAS / JOURNAL ============ */
function vStands(){
  const c=camp();const q=UI.q.toLowerCase();const ns=nextSession(c);const R=rankStands(c,ns.ymd,ns.ses,wxFor(c));
  const sorts={Name:(a,b)=>a.stand.name.localeCompare(b.stand.name),Tier:(a,b)=>a.stand.tier.localeCompare(b.stand.tier)||a.stand.name.localeCompare(b.stand.name),'Best today':(a,b)=>(!!a.excluded-!!b.excluded)||(b.fit??0)-(a.fit??0)};
  const list=R.all.filter(x=>(UI.tier==='All'||x.stand.tier===UI.tier)).sort(sorts[UI.ssort]||sorts.Name);
  const card=x=>{const s=x.stand;const f=c.feeders.find(z=>z.id===s.feederId);const fk=f?feederCalc(f):null;const last=c.records.find(r=>r.standId===s.id&&(r.kind==='sit'||r.kind==='harvest'||r.kind==='sighting'));
    const st=x.excluded?(x.resv?stat('warn','Reserved · '+x.resv.by):stat('bad','Unavailable')):x.resv?stat('ok','Yours'):x.windAvg!=null&&x.windAvg>=3?stat('ok','Good wind'):'';
    return `<a class="scard" href="#stand-${esc(s.id)}" data-name="${esc(s.name.toLowerCase())}">${miniRose(s)}<div><b><span class="tier ${esc(s.tier)}">${esc(s.tier)}</span>${esc(s.name)}</b>
     <div class="meta">${esc(s.type)} · ${s.travel} min${fk?` · feeder ${fk.pct}%`:''}</div>
     <div class="meta">${last?'Last hunted '+(now()-last.t<60*DAY?esc(fAgo(last.t)):esc(fmtr(c.tz,{month:'short',year:'numeric'}).format(new Date(last.t)))):'No hunts logged'}</div>${st?`<div style="margin-top:4px">${st}</div>`:''}</div></a>`};
  return shell('stands',`${head(`Stand directory`,`${c.stands.length} stands at ${esc(c.name)}. Status is for ${esc(sesLabel(c,ns.ymd,ns.ses).toLowerCase())}.`)}
  <div class="sbig">${I.pick}<input id="sq" type="search" placeholder="Find a stand by name" value="${esc(UI.q)}" data-act="sq" aria-label="Search stands"></div>
  <div class="row" style="margin-top:12px"><div class="seg" role="group" aria-label="Tier" style="flex:1 1 260px">${['All',...TIERS].map(t=>`<button data-act="tier" data-t="${t}" aria-pressed="${UI.tier===t}">${t==='All'?'All':t}</button>`).join('')}</div>
   <div class="seg" role="group" aria-label="Sort" style="flex:1 1 260px">${Object.keys(sorts).map(k=>`<button data-act="ssort" data-k="${k}" aria-pressed="${(UI.ssort||'Name')===k}">${k}</button>`).join('')}</div></div>
  ${can(c,'admin')?`<div class="row" style="margin-top:12px"><button class="btn cu" data-act="bulkStands">${I.photo}Grade stands from a chart</button><button class="btn" data-act="editStand" data-id="">${I.plus}Add stand</button></div>`:''}
  <div class="sgrid" style="margin-top:14px" id="standlist">${list.map(card).join('')||'<div class="empty">No stands yet.</div>'}</div>
  <p class="sm mut" style="margin-top:10px">The small rose shows each stand's good winds — copper means an A or S grade.</p>`);
}
function vMap(){
  const c=camp();const geo=hasGeo(c);const L=UI.layers;
  if(!geo){const ns=nextSession(c);const avail={};const R=rankStands(c,ns.ymd,ns.ses,wxFor(c));R.unavailable.forEach(x=>avail[x.stand.id]=x.resv?'res':'out');
    return shell('map',`${head('Property map','')}
    <div class="card import"><div class="row nw" style="gap:14px;align-items:flex-start"><span class="bigic">${I.map}</span><div><h2>Put your real property on the map</h2><p class="mut" style="margin-top:6px">Export your Google Earth project as a KML file and bring it in. Stands, boundary, trails and roads come with it, and the creeks can be added from the USGS stream map.</p></div></div>
     <button class="btn big cu" data-act="importMap" style="margin-top:14px">${I.plus}Import from Google Earth</button></div>
    <div class="mapbox" style="margin-top:14px">${mapSvg(c,{layers:L,avail:L.avail?avail:{}})}</div>
    ${statusBox('unk','Sample layout, not your property','Positions are illustrative until you import.')}`)}
  const noLoc=c.stands.filter(s=>s.lat==null);const lines=c.geo.lines||[];const creeks=lines.filter(l=>l.kind==='creek').length;
  const st=UI.mapStyle||'topo';
  return shell('map',`<div class="row sp" style="margin-bottom:12px"><div><h1 style="font-size:clamp(26px,5vw,36px)">Property map</h1><p class="mut sm">${c.stands.length-noLoc.length} of ${c.stands.length} stands placed · ${creeks} creek line${creeks===1?'':'s'}</p></div></div>
  <div class="lmfind">${standPick(c,'mapfind',UI.routeTo||'','','Find a stand…')}</div>
  <div class="lmwrap">
   <div id="livemap" class="lmap"><div class="lmload">Loading map…</div></div>
   <div class="lmtop"><div class="seg lmseg" role="group" aria-label="Map style">${LM_STYLES.map(([k,t])=>`<button data-act="mlStyle" data-k="${k}" aria-pressed="${st===k}">${t}</button>`).join('')}</div></div>
   <div class="lmside">
    <button class="lmb" data-act="mlFit" aria-label="Show whole property" title="Whole property"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button>
    <button class="lmb" data-act="mlLocate" aria-label="Where am I" title="Where am I"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg></button>
    <button class="lmb" data-act="mlLayers" aria-label="Layers" title="Layers" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></svg></button></div>
   <div class="lmlayers" id="lmlayers" hidden>${[['stands','Stands'],['cameras','Cameras'],['creek','Creeks'],['routes','Trails & roads']].map(([k,t])=>`<label class="check"><input type="checkbox" data-act="mlLayer" data-k="${k}" ${L[k]!==false?'checked':''}>${t}</label>`).join('')}</div>
   <div class="tracebar" id="tracebar" hidden></div>
   <div class="tilenote" id="tilenote" hidden>Map and satellite photos are blocked in this Claude preview. They'll load on your own BuckBase site (Cloudflare).</div>
  </div>
  <div id="routecard">${routeCard(c)}</div>
  <div class="maptools">
   <button class="btn cu" data-act="mlAddStand">${I.plus}Add a stand</button>
   <button class="btn ${UI.editStands?'on':''}" data-act="mlEditStands" aria-pressed="${!!UI.editStands}">${I.pin}${UI.editStands?'Done moving':'Move or delete stands'}</button>
   <button class="btn" data-act="mlTrace" data-k="trail">${I.edit}Draw a trail</button>
   <button class="btn" data-act="mlSetCamp">${I.home}${campPt(c)?'Move camp spot':'Set camp spot'}</button>
   <button class="btn" data-act="importMap">${I.plus}Import again / add file</button>
   ${c.lat?`<a class="btn ghost" href="${gmapsAt(c.lat,c.lon)}" target="_blank" rel="noopener">${I.pin}Google Maps</a>`:''}</div>
  ${(()=>{const ns=nextSession(c);const W=rankStands(c,ns.ymd,ns.ses,wxFor(c)).wind;return W?`<p class="sm" style="margin-top:8px"><span class="glowkey"></span> Glowing stands suit ${esc(sesLabel(c,ns.ymd,ns.ses).toLowerCase())}'s <b>${W.dir} ${W.spd} mph</b> wind. Faded ones don't.</p>`:''})()}
  <section class="sec"><div class="sech"><h2>Lines on the map · ${lines.length}</h2><span class="sm mut">tap a line on the map to change it too</span></div>
   ${lines.length?`<div class="list">${lines.map((l,i)=>`<div class="li"><span class="lsw ${esc(l.kind)}"></span><div class="grow"><b>${esc(l.name)}</b><div class="sm mut">${l.src==='usgs'?'USGS stream map':l.src==='drawn'?'Drawn here':'Your Google Earth file'}${l.inter?' · intermittent':''}</div></div>
     <select data-act="mlLineSel" data-i="${i}" aria-label="Type of ${esc(l.name)}" style="width:auto;min-width:120px">${[['creek','Creek / water'],['trail','Trail'],['road','Road']].map(([k,t])=>`<option value="${k}" ${l.kind===k?'selected':''}>${t}</option>`).join('')}</select>
     <button class="btn ghost" data-act="mlLineKind" data-i="${i}" data-k="remove" aria-label="Remove ${esc(l.name)}">${I.close}</button></div>`).join('')}</div>`:'<div class="empty">No lines yet.</div>'}</section>
  ${noLoc.length?`<section class="sec"><div class="sech"><h2>Not on the map yet · ${noLoc.length}</h2></div><p class="sm mut">Open a stand → Edit stand → paste its coordinates.</p><div class="squick" style="margin-top:8px">${noLoc.map(s=>`<a href="#stand-${esc(s.id)}">${esc(s.name)}</a>`).join('')}</div></section>`:''}
  ${c.stands.some(s=>s.needsWind)?`<section class="sec"><div class="sech"><h2>Needs wind ratings · ${c.stands.filter(s=>s.needsWind).length}</h2></div><div class="squick">${c.stands.filter(s=>s.needsWind).map(s=>`<a href="#stand-${esc(s.id)}" data-act="editStandGo" data-id="${esc(s.id)}">${esc(s.name)}</a>`).join('')}</div></section>`:''}
  <p class="sm mut" style="margin-top:14px">Map and imagery: Esri. Streams: USGS National Hydrography Dataset. Check Esri's terms before BuckBase is used commercially.</p>`);
}
function vCreek(){
  const c=camp();const cs=crossingState(c);
  return shell('creek',`${head('Creek crossing',`${c.stands.filter(s=>s.crossing).length} stands are reached through the crossing.`)}
  <div class="status s-${cs.code}" style="padding:18px">${SI[cs.code]}<div><span class="num n2" style="display:block">${esc(cs.label)}</span><span>${esc(cs.detail)}</span></div></div>
  <p style="margin-top:12px"><b>Never cross flooded or uncertain water.</b> A report is one member's observation at one moment; conditions change quickly after rain.</p>
  <button class="btn big cu" data-act="reportX" style="margin-top:14px">I just checked the crossing</button>
  <section class="sec"><div class="sech"><h2>Rain & water data</h2>${prov('off')}</div>
   <div class="card"><p>Rainfall (24/48/72 h), upstream rain and nearby USGS gauges are not connected. They need the exact crossing location and watershed, which haven't been provided.</p>
   <p class="sm mut" style="margin-top:8px">Even when connected, a nearby river gauge may not reflect this creek's depth. The plan is to calibrate against members' reports and, later, a marker post with a camera.</p>
   <p style="margin-top:8px"><a href="https://waterdata.usgs.gov/" target="_blank" rel="noopener">USGS Water Data</a> · <a href="https://forecast.weather.gov/MapClick.php?lat=30.787&lon=-91.38" target="_blank" rel="noopener">NWS forecast near St. Francisville</a></p></div></section>
  <section class="sec"><div class="sech"><h2>Report history</h2></div>${c.crossings.length?`<div class="list">${c.crossings.map(r=>`<div class="li"><div class="grow"><b>${esc(r.status)}</b><div class="sm mut">${esc(fDT(r.t,c.tz))} · ${esc(r.by)}</div>${r.notes?`<div class="sm">${esc(r.notes)}</div>`:''}</div>${srcChip(r)}</div>`).join('')}</div>`:'<div class="empty">No reports yet.</div>'}</section>`);
}
function vCameras(){
  const c=camp();const ph=c.records.filter(r=>r.kind==='camera'&&r.photoId).slice(0,24);
  return shell('cameras',`${head('Cameras','Tactacam REVEAL')}
  ${tacSyncCard(c)}
  ${tacGallery(c)}
  <details class="more card" style="margin-top:12px"><summary>Import photos by hand instead</summary><p class="mut">Save photos from the REVEAL app to your phone, then import and tag them.</p>
   <button class="btn cu" data-act="tacImport" style="margin-top:10px">${I.photo}Import Tactacam photos</button></details>
  ${TACSYNC&&STORE.tacCamp===c.id?'':statusBox('unk','Camera battery and signal','Sample values until the Tactacam sync is running.')}
  <div class="row sp" style="margin-top:16px"><h2>Your cameras · ${c.cameras.length}</h2><div class="row"><button class="btn cu" data-act="camMatch">${I.stand}Match to stands</button><button class="btn" data-act="editCam" data-id="">${I.plus}Add</button></div></div>
  ${c.cameras.some(k=>!k.standId)?`<p class="sm mut" style="margin-top:6px">${c.cameras.filter(k=>!k.standId).length} not tied to a stand yet — <b>Match to stands</b> does them all on one screen.</p>`:''}
  <div class="list" style="margin-top:10px">${c.cameras.map(k=>{const n=c.records.filter(r=>r.cameraId===k.id&&r.species==='Deer'&&r.t>now()-14*DAY).length;const st=standById(c,k.standId);
   return `<div class="li"><div class="grow"><b>${esc(k.name)}</b> ${k.status==='Not connected'?'':stat(k.status==='Reporting'?'ok':k.status==='Offline'?'bad':'warn',k.status)}<div class="sm mut">${esc(k.model||'Tactacam Reveal')}${st?' · '+esc(st.name):''}${k.battery!=null&&k.battery!==''?` · battery ${k.battery}%`:''}${k.signalLabel?` · ${esc(k.signalLabel)} signal`:k.signal!=null?` · signal ${k.signal}/4`:''}${k.sdUsed!=null?` · SD ${k.sdUsed}%`:''}${k.synced&&k.lastSync?' · checked in '+esc(fAgo(k.lastSync)):''}${(k.warnings||[]).length?`<br><b style="color:var(--warn)">${esc(k.warnings.join('; '))}</b>`:''}${k.lastPhoto?' · last photo '+esc(fAgo(k.lastPhoto)):''} · ${n} deer (14 d)</div></div>
    ${k.lat!=null?`<a class="btn ghost" href="${gmapsAt(k.lat,k.lng)}" target="_blank" rel="noopener" aria-label="Open ${esc(k.name)} in Google Maps">${I.pin}</a>`:''}<button class="btn ghost" data-act="editCam" data-id="${esc(k.id)}">Edit</button></div>`}).join('')||'<div class="empty">No cameras yet.</div>'}</div>
  ${ph.length?`<section class="sec"><div class="sech"><h2>Recent imported photos</h2></div><div class="photos">${ph.map(r=>`<div class="ph"><img data-photo="${esc(r.photoId)}" alt="${esc(r.sex||r.species)}"><span class="cnt">${esc(r.sex||r.species)} · ${esc(fDay(r.t,c.tz))}</span></div>`).join('')}</div></section>`:''}
  <section class="sec"><div class="sech"><h2>Other ways to add</h2></div><div class="card">
   <div class="row"><button class="btn grow" data-act="addDet">${I.plus}Add one detection by hand</button><button class="btn grow" data-act="importCsv">Paste CSV</button></div>
   <p class="sm mut" style="margin-top:8px">CSV columns: date-time, camera name, species, count, sex — e.g. <code>2026-11-28 06:42, CAM-01 Waterfall, Deer, 1, Buck</code></p></div></section>`);
}
function vJournal(){
  const c=camp();const f=UI.jf;const kinds={All:null,Sits:'sit',Sightings:'sighting',Harvests:'harvest',Maintenance:'maint'};
  const list=c.records.filter(r=>r.kind!=='camera').filter(r=>!kinds[f]||(kinds[f]==='harvest'?!!r.harvest:r.kind===kinds[f]&&!r.harvest)).slice(0,80);
  return shell('journal',`${head('Field journal','Every sit counts — including the ones where nothing showed.')}
  <div class="row"><button class="btn pri" data-act="logRec" data-k="sighting" data-id="">${I.plus}Add record</button></div>
  <div class="seg" style="margin-top:12px" role="group" aria-label="Filter">${Object.keys(kinds).map(k=>`<button data-act="jf" data-k="${k}" aria-pressed="${f===k}">${k}</button>`).join('')}</div>
  <div class="list" style="margin-top:12px">${list.map(r=>recRow(c,r)).join('')||'<div class="empty">Nothing here yet.</div>'}</div>`);
}

/* ============ MANAGEMENT ============ */
function vManage(){
  const c=camp();const fs=c.feeders.map(f=>({f,k:feederCalc(f)}));const low=fs.filter(x=>x.k.pct<=25);
  return shell('manage',`${head('Camp management','The off-season side of the camp. Kept out of the way during hunting season.')}
  <div class="grid2">
   <a class="card" href="#projects" style="text-decoration:none"><div class="row sp"><h2>Projects</h2><span class="chev">${I.chev}</span></div><p class="num n2" style="margin-top:8px">${c.projects.filter(p=>p.status!=='Done').length} open</p><p class="mut">${c.projects.filter(p=>p.status==='Suggested').length} suggested · next work weekend ${(()=>{const t=ymdOf(now(),c.tz);const w=c.events.filter(e=>e.kind==='work'&&e.start>=t).sort((a,b)=>a.start.localeCompare(b.start))[0];return w?esc(fRange(c,w)):'not set'})()}</p></a>
   <a class="card" href="#feeders" style="text-decoration:none"><div class="row sp"><h2>Feeders</h2><span class="chev">${I.chev}</span></div><p class="num n2" style="margin-top:8px">${low.length} low</p><p class="mut">${c.feeders.length} feeders · ${Math.ceil(sum(fs.map(x=>x.k.toFill))/50)} bags to top off all ${prov('est')}</p></a>
   <div class="card"><h2>Equipment</h2><div class="list" style="margin-top:8px">${c.equipment.map(e=>`<div class="li"><div class="grow"><b>${esc(e.name)}</b><div class="sm mut">${esc(e.notes||'')} · due ${esc(fDay(e.due,c.tz))}</div></div>${stat(e.status==='Good'?'ok':'warn',e.status)}</div>`).join('')}</div></div>
   <div class="card"><div class="row sp"><h2>Members · ${c.members.length}</h2><a class="btn ghost" href="#families">Families</a><button class="btn cu" data-act="invite">${I.chat}Invite someone</button></div><div class="list" style="margin-top:8px">${c.members.map(m=>`<button class="li" data-act="member" data-id="${esc(m.id)}" style="width:100%;border:0;border-bottom:1px solid var(--line);background:none;text-align:left;cursor:pointer"><span class="grow"><b>${famDot(c,m.name)}${esc(m.name)}</b><div class="sm mut">${esc(famOf(c,m.name)?.name||'')} · since ${esc((m.since||'').slice(0,4))}</div></span><span class="sm mut">${esc(m.role)}</span></button>`).join('')}</div>
     ${c.invites.length?`<h3 style="margin-top:14px">Invites</h3><div class="list" style="margin-top:6px">${c.invites.slice(0,6).map(inv=>{const st=inviteState(inv);return `<div class="li"><div class="grow"><b style="letter-spacing:.06em">${esc(fmtCode(inv.code))}</b>${inv.note?' · '+esc(inv.note):''}<div class="sm mut">${esc(inv.role)} · used ${inv.uses}${inv.max?'/'+inv.max:''} · ${esc(fAgo(inv.created))}</div></div>${st==='Active'?`<button class="btn" data-act="shareInv" data-id="${esc(inv.code)}">Send</button><button class="btn ghost" data-act="revokeInv" data-id="${esc(inv.code)}">Turn off</button>`:stat('unk',st)}</div>`}).join('')}</div>`:''}
     <p class="sm mut" style="margin-top:6px">Admins can edit stands, delete records and manage members. Members can log hunts, sightings and camera notes.</p></div>
   <div class="card"><h2>Reservations</h2><div class="list" style="margin-top:8px">${c.reservations.map(r=>`<div class="li"><div class="grow"><b>${esc(standName(c,r.standId)||'?')}</b><div class="sm mut">${esc(sesLabel(c,r.ymd,r.session))} · ${esc(r.by)}</div></div>${srcChip(r)}</div>`).join('')||'<div class="empty">None.</div>'}</div></div>
   <div class="card"><h2>Food plots</h2><div class="list" style="margin-top:8px">${c.plots.map(p=>`<div class="li"><div class="grow"><b>${esc(p.name)}</b><div class="sm mut">${p.acres} ac · ${esc(p.crop)} · planted ${esc(fAgo(p.planted))}</div></div></div>`).join('')||'<div class="empty">None.</div>'}</div></div>
   <div class="card"><h2>Camp rules</h2><p style="margin-top:8px">${esc(c.rules||'None written.')}</p></div>
   <div class="card"><h2>Camp settings</h2><dl class="kv" style="margin-top:8px"><dt>Name</dt><dd>${esc(c.name)}</dd><dt>Location</dt><dd>${esc(c.place)}</dd><dt>Game</dt><dd>${esc((c.species||[]).join(', '))}</dd><dt>Daylight point</dt><dd>${c.lat}, ${c.lon}</dd><dt>Time zone</dt><dd>${esc(c.tz)}</dd></dl>
     <p class="sm mut" style="margin-top:6px">${c.demo?'Daylight uses the public town-centre coordinate, not a property location.':''}</p>
     <button class="btn" data-act="editCamp" style="margin-top:10px">${I.edit}Edit</button></div>
   <div class="card"><h2>Appearance</h2><div class="seg" role="group" aria-label="Theme" style="margin-top:10px">${['system','light','dark'].map(t=>`<button data-act="theme" data-t="${t}" aria-pressed="${STORE.prefs.theme===t}">${t[0].toUpperCase()+t.slice(1)}</button>`).join('')}</div></div>
  </div>`);
}
function vFeeders(){
  const c=camp();const fs=c.feeders.map(f=>({f,k:feederCalc(f)})).sort((a,b)=>a.k.pct-b.k.pct);
  const tot=sum(fs.map(x=>x.k.toFill));
  return shell('feeders',`${head('Feeders','Estimated from the last recorded fill and each feeder\'s calibrated dispensing rate. Not sensor readings.','manage','Camp management')}
  <div class="grid2"><div class="card"><div class="num n2">${Math.round(tot)} lb</div><div class="mut">to top off every feeder</div><div class="sm">${Math.ceil(tot/50)} × 50 lb bags ${prov('est')}</div></div>
   <div class="card"><div class="num n2">${Math.round(sum(fs.map(x=>x.k.daily)))} lb/day</div><div class="mut">camp-wide estimated use</div></div></div>
  <div class="row" style="margin-top:14px"><button class="btn pri" data-act="editFeeder" data-id="">${I.plus}Add feeder</button></div>
  <div class="grid2" style="margin-top:14px">${fs.map(x=>feederCard(c,x.f)).join('')}</div>`);
}
function vSources(){
  const c=camp();
  const rows=[['Accounts & sign-in','Not built','Needs the backend (Supabase Auth recommended).'],['Shared camp database','Not built','Data lives only in this browser. Members cannot see each other\'s entries yet.'],
   ['Weather forecast','Not connected','The Bluffs uses a sample forecast. Planned: NWS gridpoint hourly + Open-Meteo (HRRR/GFS/ECMWF) compared against observations.'],
   ['Weather observations','Not connected','Nearest ASOS/AWOS and personal stations to be evaluated.'],['Sunrise / sunset / first light','Working','Calculated in the app (NOAA algorithm, ±2 min). Legal hours follow LA rule — verify with LDWF.'],
   ['Push notifications','Not connected','Needs HTTPS hosting, a service worker, push subscriptions and a scheduler. Briefings are previewed in-page only.'],
   ['Tactacam cameras','Auto-sync ready','A GitHub Action runs reveal_cli (unofficial, noncommercial license) every 3 hours and publishes photos, tags, weather and camera health to data/tactacam/. Off until you turn it on. Manual photo import also works.'],['Google Maps','Import','Stands, boundary, creek and roads come in from a My Maps KML/KMZ export or pasted pins. Stands open in Google Maps for directions.'],['USGS gauges / rainfall','Not connected','Needs crossing location and watershed.'],
   ['Satellite imagery','Your site only','Esri World Imagery tiles draw on your own Cloudflare site; this preview blocks outside images. Check Esri\'s terms before commercial use.'],['Stand fit score','Working','Runs locally on your data. Transparent rules, not a trained model.'],['Season dates','Pre-filled','LDWF 2026–27 dates for Deer Area 6. Editable; check the pamphlet each year.'],['Invites by text','This device only','Links and codes work now in this browser; they work across phones once the Cloudflare backend (D1 + Workers) is added.'],['Hosting','Ready','Static files deploy to Cloudflare Pages from GitHub — see README.md.'],['Kill photos','This browser only','Saved in this browser (IndexedDB). Shared photo storage comes with the backend.']];
  return shell('sources',`${head('Data & integrations','What is real, what is estimated, and what is fictional.')}
  <section class="card"><h2>Labels you'll see</h2><div class="list" style="margin-top:10px">${[['fcst','Sample forecast — not real weather'],['user','Entered by a camp member'],['manual','Wind you typed in the picker'],['est','Estimated from inputs, not measured'],['comp','Calculated from known inputs'],['off','Integration not built or not connected']].map(([k,t])=>`<div class="li">${prov(k)}<span class="sm">${t}</span></div>`).join('')}</div></section>
  <section class="sec"><div class="sech"><h2>Integration status</h2></div><div class="list">${rows.map(([n,s,d])=>`<div class="li"><div class="grow"><b>${n}</b> ${stat(s==='Working'?'ok':'unk',s)}<div class="sm mut">${esc(d)}</div></div></div>`).join('')}</div></section>
  <section class="sec"><div class="sech"><h2>This browser's data</h2></div><div class="card">
   <p>The Bluffs' sample history refreshes each day so it stays recent; anything you enter is kept.</p>
   <div class="row" style="margin-top:12px"><button class="btn" data-act="copyJson">Copy all data (JSON)</button><button class="btn danger" data-act="resetDemo">Reset demo camp</button></div></div></section>`);
}
function vMore(){
  const c=camp();
  const items=[...NAV1,...NAV2,...NAV3,['camps','Switch camp',I.map]];
  return shell('more',`${head('More','')}<div class="list">${items.map(([k,l,ic])=>`<a class="li" href="#${k}"><span style="color:var(--cu)">${ic}</span><span class="grow" style="font-weight:650">${l}</span><span class="chev">${I.chev}</span></a>`).join('')}
   <button class="li" data-act="signout" style="width:100%;border:0;background:none;text-align:left;cursor:pointer;font-weight:650">Sign out</button></div>`);
}

/* v0.6 screens: stands on home, coming up, season calendar, projects, kills, stand draw.
   Inserted into app.js's scope at build time (see build step) — uses its helpers directly. */
const inRange=(ymd,e)=>ymd>=e.start&&ymd<=(e.end||e.start);
const seasonYearOf=ymd=>{const[y,m]=String(ymd||'1970-01-01').split('-').map(Number);return m>=8?y:y-1};
const seasonLabel=y=>`${y}–${String((y+1)%100).padStart(2,'0')}`;
const DEER=['arch','youth','prim','gun'];
const CATN={arch:'Archery',youth:'Youth & veterans',prim:'Primitive firearms',gun:'Firearms',small:'Small game',other:'Other'};
const ymdDate=(c,ymd)=>atLocal(ymd,'12:00',c.tz);
const fRange=(c,e)=>{const a=fDay(ymdDate(c,e.start),c.tz);return e.end&&e.end!==e.start?`${a} – ${fDay(ymdDate(c,e.end),c.tz)}`:a};
const kSpecies=r=>r.harvest?.species||r.harvest?.sex||'Deer';
const hst=h=>{const d=(h&&h.detail)||'';const p=d.match(/(\d+)\s*pt/i),w=d.match(/(\d+)\s*lb/i),sp=d.match(/(\d+(?:\.\d+)?)\s*(?:in|″|")/i);return {pts:h?.pts??(p?+p[1]:null),lb:h?.lb??(w?+w[1]:null),spread:h?.spread??(sp?+sp[1]:null)}};
const kDet=r=>{const x=hst(r.harvest);const a=[x.pts&&x.pts+' pt',x.lb&&x.lb+' lb',x.spread&&x.spread+'″ spread'].filter(Boolean);return a.length?a.join(' · '):(r.harvest.detail||'')};
const allKills=c=>c.records.filter(r=>r.harvest).sort((a,b)=>b.t-a.t);
function daysUntil(c,ymd){const t=ymdOf(now(),c.tz);return Math.round((Date.UTC(...ymd.split('-').map((v,i)=>i===1?v-1:+v))-Date.UTC(...t.split('-').map((v,i)=>i===1?v-1:+v)))/DAY)}
const inDays=n=>n===0?'today':n===1?'tomorrow':n<0?`${-n} days ago`:`in ${n} days`;

/* ---------- home: stand directory up front ---------- */
function homeStands(c){
  const list=[...c.stands].sort((a,b)=>(a.tier==='A'?0:1)-(b.tier==='A'?0:1)||a.name.localeCompare(b.name));
  return `<section class="sec"><div class="sech"><h2>Stands</h2><a href="#stands">Full directory · ${c.stands.length}</a></div>
   <div class="sbig">${I.pick}<input type="search" id="hq" placeholder="Jump to a stand" data-act="hq" aria-label="Jump to a stand"></div>
   <div class="squick" id="hqlist" style="margin-top:10px">${list.map((s,i)=>`<a href="#stand-${esc(s.id)}" class="${esc(s.tier)}" data-name="${esc(s.name.toLowerCase())}" ${i>=12&&!UI.homeAll?'hidden data-more="1"':i>=12?'data-more="1"':''}>${esc(s.name)}</a>`).join('')}
   ${list.length>12?`<button class="btn ghost" data-act="homeAll" id="hqmore">${UI.homeAll?'Show fewer':`Show all ${list.length}`}</button>`:''}</div>
   <p class="sm mut" style="margin-top:6px">Bold outline = tier A.</p></section>`;
}
function homeComing(c){
  const today=ymdOf(now(),c.tz);const items=[];
  for(const e of c.events){
    if(e.kind==='season'){if(e.start>=today)items.push([e.start,`${e.name} opens`,e.cat]);if((e.end||e.start)>=today&&e.start<today)items.push([e.end,`${e.name} closes`,e.cat])}
    else if((e.end||e.start)>=today)items.push([e.start,e.name+(e.status==='Suggested'?' (suggested)':''),e.kind]);
  }
  for(const p of c.projects)if(p.due&&p.due>=today&&p.status!=='Done')items.push([p.due,`Project due: ${p.title}`,'proj']);
  items.sort((a,b)=>a[0].localeCompare(b[0]));
  const open=c.events.filter(e=>e.kind==='season'&&DEER.includes(e.cat)&&inRange(today,e));
  const nx=c.events.filter(e=>e.kind==='season'&&DEER.includes(e.cat)).flatMap(e=>[[e.start,e.name+' opens',atLocal(e.start,'00:00',c.tz)],[e.end,e.name+' closes',atLocal(addDays(e.end,1),'00:00',c.tz)]]).filter(x=>x[2]>now()).sort((a,b)=>a[2]-b[2])[0];
  return `<section class="sec"><div class="sech"><h2>Coming up</h2><a href="#calendar">Calendar</a></div>
   ${nx?`<div class="cd"><span class="sm mut">${esc(nx[1])}</span><span class="cdt" data-until="${nx[2]}"></span></div>`:''}
   ${open.length?`<p style="margin-bottom:10px"><b>Open today:</b> ${open.map(e=>esc(e.name)).join(' · ')}</p>`:'<p style="margin-bottom:10px" class="mut">No deer season is open today.</p>'}
   <div class="list">${items.slice(0,4).map(([d,t,k])=>`<a class="li evrow" href="#calendar"><span class="when">${esc(fDay(ymdDate(c,d),c.tz))}</span><span class="grow">${esc(t)}<div class="sm mut">${inDays(daysUntil(c,d))}</div></span>${k==='work'?I.tool:k==='proj'?I.tool:k==='event'?I.users:I.cal}</a>`).join('')||'<div class="empty">Nothing scheduled.</div>'}</div></section>`;
}

/* ---------- season calendar ---------- */
function dayInfo(c,ymd){
  const seasons=c.events.filter(e=>e.kind==='season'&&inRange(ymd,e));
  const top=['gun','prim','youth','arch'].find(k=>seasons.some(e=>e.cat===k));
  return {seasons,top,events:c.events.filter(e=>e.kind!=='season'&&inRange(ymd,e)),plans:c.plans.filter(p=>p.ymd===ymd),
    draws:c.draws.filter(d=>d.ymd===ymd),projects:c.projects.filter(p=>p.due===ymd&&p.status!=='Done')};
}
function vCalendar(){
  const c=camp();const today=ymdOf(now(),c.tz);const yr=UI.calYear||seasonYearOf(today);
  let huntDays=0,gunDays=0;
  const months=Array.from({length:12},(_,i)=>{const m=(7+i)%12,y=yr+(i>=5?1:0);return [y,m]});
  const html=months.map(([y,m],mi)=>{
    const first=new Date(Date.UTC(y,m,1)).getUTCDay(),n=new Date(Date.UTC(y,m+1,0)).getUTCDate();
    let cells='';for(let k=0;k<first;k++)cells+='<span></span>';
    for(let d=1;d<=n;d++){const ymd=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;const di=dayInfo(c,ymd);
      if(di.top)huntDays++;if(di.top==='gun')gunDays++;
      const dots=(di.events.length?`<b class="${di.events.some(e=>e.kind==='work')?'w':''}"></b>`:'')+(di.plans.length||di.draws.length?'<b></b>':'');
      cells+=`<button class="day ${di.top||''} ${ymd===today?'today':''} ${ymd<today?'past':''}" data-act="day" data-y="${ymd}" aria-label="${esc(fDayLong(ymdDate(c,ymd),c.tz))}${di.seasons.length?': '+esc(di.seasons.map(e=>e.name).join(', ')):''}${di.events.length?'; '+esc(di.events.map(e=>e.name).join(', ')):''}">${d}${dots?`<i>${dots}</i>`:''}</button>`}
    return `<div class="month" style="animation-delay:${mi*35}ms"><h3>${fmtr(c.tz,{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(y,m,15)))}</h3><div class="dgrid">${'SMTWTFS'.split('').map(x=>`<span class="wd">${x}</span>`).join('')}${cells}</div></div>`}).join('');
  const seasons=c.events.filter(e=>e.kind==='season').sort((a,b)=>a.start.localeCompare(b.start));
  const other=c.events.filter(e=>e.kind!=='season'&&seasonYearOf(e.start)===yr).sort((a,b)=>a.start.localeCompare(b.start));
  return shell('calendar',`<button class="btn ghost" data-act="calView" data-v="month">${I.back}Month view</button>${head(`${seasonLabel(yr)} season`,`${huntDays} days with a deer season open · ${gunDays} firearms days`)}
  <div class="row"><button class="btn" data-act="calYr" data-d="-1">${I.back}${seasonLabel(yr-1)}</button><button class="btn" data-act="calYr" data-d="1">${seasonLabel(yr+1)}${I.chev}</button>
   <button class="btn cu" data-act="addEvent" data-k="work">${I.plus}Suggest a work weekend</button><button class="btn" data-act="addEvent" data-k="event">${I.plus}Add event</button></div>
  <div class="lg" style="margin:14px 0"><span><i style="background:var(--cu)"></i>Firearms</span><span><i style="background:var(--slate)"></i>Primitive</span><span><i style="background:#CFE0EC"></i>Youth & veterans</span><span><i style="background:var(--surf2);border:1px solid var(--line2)"></i>Archery</span><span><i style="background:var(--warn);border-radius:50%;width:10px;height:10px"></i>Work weekend</span><span><i style="background:var(--ink);border-radius:50%;width:10px;height:10px"></i>Event / plan</span></div>
  <div class="months">${html}</div>
  <section class="sec"><div class="sech"><h2>Work weekends & events</h2></div><div class="list">${other.map(e=>`<div class="li evrow"><span class="when">${esc(fRange(c,e))}</span><div class="grow"><b>${esc(e.name)}</b> ${e.kind==='work'?stat(e.status==='Expected'?'ok':'warn',e.status==='Expected'?'Expected':'Suggested'):''}<div class="sm mut">${e.kind==='work'?'Work weekend':'Camp event'}${e.by?' · '+esc(e.by):''}${e.note?' · '+esc(e.note):''}</div>
    ${linkedProjects(c,e)}</div><div class="row">${e.kind==='work'&&e.status==='Suggested'&&can(c,'admin')?`<button class="btn" data-act="okEvent" data-id="${esc(e.id)}">Make it official</button>`:''}<button class="btn ghost" data-act="editEvent" data-id="${esc(e.id)}">Edit</button></div></div>`).join('')||'<div class="empty">None yet for this season.</div>'}</div></section>
  <section class="sec"><div class="sech"><h2>Season dates</h2><button class="btn ghost" data-act="addEvent" data-k="season">${I.plus}Add</button></div>
   <div class="list">${seasons.map(e=>`<div class="li evrow"><span class="when">${esc(fRange(c,e))}</span><div class="grow"><b>${esc(e.name)}</b><div class="sm mut">${esc(CATN[e.cat]||'')}${e.note?' · '+esc(e.note):''}</div></div><button class="btn ghost" data-act="editEvent" data-id="${esc(e.id)}">Edit</button></div>`).join('')}</div>
   <p class="sm mut" style="margin-top:8px">Pre-filled from the LDWF 2026–27 dates for Deer Area 6 (all of West Feliciana Parish). Either-sex vs. bucks-only days during gun seasons, and the CWD-zone velvet season, depend on where you are — check the LDWF pamphlet. <a href="https://www.wlf.louisiana.gov/page/seasons-and-regulations" target="_blank" rel="noopener">LDWF seasons & regulations</a></p></section>`);
}
function linkedProjects(c,e){const ps=c.projects.filter(p=>p.weekend===e.id);return ps.length?`<div class="sm" style="margin-top:4px">${I.tool} ${ps.map(p=>esc(p.title)).join(' · ')}</div>`:''}
function dayDialog(c,ymd){
  const di=dayInfo(c,ymd);
  openDialog(fDayLong(ymdDate(c,ymd),c.tz),`
   <h3 style="margin-top:14px">Seasons open</h3>${di.seasons.length?`<ul class="why">${di.seasons.map(e=>`<li>${I.cal}<span>${esc(e.name)}</span></li>`).join('')}</ul>`:'<p class="mut">No seasons open.</p>'}
   ${di.events.length?`<h3 style="margin-top:14px">Camp</h3><ul class="why">${di.events.map(e=>`<li>${I.tool}<span>${esc(e.name)}${e.status==='Suggested'?' (suggested)':''}</span></li>`).join('')}</ul>`:''}
   ${di.plans.length?`<h3 style="margin-top:14px">Saved hunts</h3><ul class="why">${di.plans.map(p=>`<li>${I.plans}<span>${p.session==='AM'?'Morning':'Evening'} · ${p.standIds.map(id=>esc(standName(c,id)||'')).join(', ')}</span></li>`).join('')}</ul>`:''}
   ${di.draws.length?`<h3 style="margin-top:14px">Stand draw</h3>${di.draws.map(d=>`<p>${d.order.map((o,i)=>`${i+1}. ${esc(o.name)} → ${esc(standById(c,d.picks[o.name])?.name||'pass')}`).join('<br>')}</p>`).join('')}`:''}
   ${di.projects.length?`<h3 style="margin-top:14px">Projects due</h3><ul class="why">${di.projects.map(p=>`<li>${I.tool}<span>${esc(p.title)}</span></li>`).join('')}</ul>`:''}
   <div class="row dbtns" style="margin-top:18px"><button type="button" class="btn cu grow" data-act="addEvent" data-k="work" data-y="${ymd}">Suggest work weekend</button><button type="button" class="btn grow" data-act="addEvent" data-k="event" data-y="${ymd}">Add event</button>
   ${di.top?`<button type="button" class="btn grow" data-act="drawFor" data-y="${ymd}">Stand draw</button>`:''}</div>`);
}
function eventDialog(c,e,kind,ymd){
  const isNew=!e;const start=ymd||ymdOf(now(),c.tz);
  if(isNew){const sat=()=>{let d=start;while(new Date(d+'T12:00Z').getUTCDay()!==6)d=addDays(d,1);return d};const s0=kind==='work'?sat():start;e={kind,name:kind==='work'?'Work weekend':'',start:s0,end:kind==='work'?addDays(s0,1):s0,status:kind==='work'?'Suggested':'Expected',cat:'arch',note:'',by:c.me}}
  openDialog(isNew?(kind==='work'?'Suggest a work weekend':kind==='season'?'Add season dates':'Add camp event'):'Edit',`
   ${sel('kind','Type',[['work','Work weekend'],['event','Camp event'],['season','Season dates']],e.kind)}
   ${fld('name','Name',e.name,'text','required maxlength="80"')}
   <div class="f2"><div>${fld('start','Starts',e.start,'date','required')}</div><div>${fld('end','Ends',e.end||e.start,'date')}</div></div>
   ${e.kind!=='season'?sel('status','Status',[['Suggested','Suggested — open for the camp to weigh in'],['Expected','Expected — on the schedule']],e.status):sel('cat','Season type',Object.entries(CATN),e.cat)}
   ${fld('note','Notes / what needs doing',e.note)}
   ${e.kind==='work'?`<p class="hint">Attach projects to this weekend from the Projects page.</p>`:''}`,
   {submit:isNew?'Save':'Save changes',extra:!isNew?`<button type="button" class="btn danger" data-act="delEvent" data-id="${esc(e.id)}" style="margin-top:18px;width:100%">Delete</button>`:'',onSubmit:v=>{
     if(!v.name.trim())throw Error('Give it a name.');if(v.end&&v.end<v.start)throw Error('The end date is before the start.');
     if(v.status==='Expected'&&isNew&&v.kind==='work'&&!can(c,'admin'))v.status='Suggested';
     const o={kind:v.kind,name:v.name.trim(),start:v.start,end:v.end||v.start,status:v.status||e.status,cat:v.cat||e.cat,note:v.note};
     if(isNew)c.events.push({...o,id:newId('ev'),by:c.me,src:'user'});else Object.assign(e,o,{edited:true});toast('Saved');
   }});
}

/* ---------- projects ---------- */
const PST=['Suggested','Planned','In progress','Done'];
function vProjects(){
  const c=camp();const f=UI.pf||'Open';const today=ymdOf(now(),c.tz);
  const list=c.projects.filter(p=>f==='All'||(f==='Done'?p.status==='Done':p.status!=='Done'))
    .sort((a,b)=>PST.indexOf(a.status)-PST.indexOf(b.status)||(a.due||'9').localeCompare(b.due||'9')||(b.votes.length-a.votes.length));
  const card=p=>{const wk=c.events.find(e=>e.id===p.weekend);const over=p.due&&p.due<today&&p.status!=='Done';const mine=p.votes.includes(c.me);
    return `<article class="proj ${esc(p.priority)} ${p.status==='Done'?'Done':''}"><div class="row sp nw"><h3 style="font-size:19px">${esc(p.title)}</h3>${stat(p.status==='Done'?'ok':p.status==='In progress'?'warn':'unk',p.status)}</div>
     <div class="sm mut" style="margin-top:4px">${p.priority==='High'?'<b style="color:var(--cu)">High priority</b> · ':''}Suggested by ${esc(p.by)}${p.assignee?' · '+esc(p.assignee)+' on it':''}</div>
     <div style="margin-top:6px">${p.due?`<b ${over?'style="color:var(--bad)"':''}>Due ${esc(fDay(ymdDate(c,p.due),c.tz))}</b> <span class="mut sm">(${inDays(daysUntil(c,p.due))})</span>`:''}${p.timeframe?`${p.due?' · ':''}<span>${esc(p.timeframe)}</span>`:''}${wk?`<div class="sm">${I.cal} ${esc(wk.name)} · ${esc(fRange(c,wk))}</div>`:''}</div>
     ${p.notes?`<p class="sm" style="margin-top:6px">${esc(p.notes)}</p>`:''}
     <div class="row" style="margin-top:10px"><button class="btn ${mine?'on':''} vote" data-act="vote" data-id="${esc(p.id)}" aria-pressed="${mine}">+1 · ${p.votes.length}</button>
      ${p.status!=='Done'?`<button class="btn" data-act="pnext" data-id="${esc(p.id)}">${p.status==='Suggested'?'Plan it':p.status==='Planned'?'Start':'Mark done'}</button>`:''}<button class="btn ghost" data-act="editProj" data-id="${esc(p.id)}">Edit</button></div></article>`};
  return shell('projects',`${head('Projects','Anyone can suggest work. Give it a deadline or a rough timeframe, tie it to a work weekend, and +1 what matters most.')}
  <button class="btn big cu" data-act="editProj" data-id="">${I.plus}Suggest a project</button>
  <div class="seg" role="group" aria-label="Filter" style="margin-top:14px">${['Open','Done','All'].map(k=>`<button data-act="pf" data-k="${k}" aria-pressed="${f===k}">${k} · ${c.projects.filter(p=>k==='All'||(k==='Done'?p.status==='Done':p.status!=='Done')).length}</button>`).join('')}</div>
  <div class="pcol" style="margin-top:14px">${list.map(card).join('')||'<div class="empty">Nothing here.</div>'}</div>`);
}
function projectDialog(c,p){
  const isNew=!p;p=p||{title:'',notes:'',status:'Suggested',priority:'Normal',due:'',timeframe:'',assignee:'',weekend:'',votes:[],by:c.me};
  const wks=c.events.filter(e=>e.kind==='work').sort((a,b)=>a.start.localeCompare(b.start));
  openDialog(isNew?'Suggest a project':'Edit project',`${fld('title','What needs doing',p.title,'text','required maxlength="100"')}${fld('notes','Details',p.notes)}
   <div class="f2"><div>${fld('due','Needs to be done by',p.due,'date')}</div><div>${fld('timeframe','Or a rough timeframe',p.timeframe,'text','placeholder="Before bow season"')}</div></div>
   ${sel('weekend','Work weekend',[['','Not scheduled'],...wks.map(e=>[e.id,`${e.name} · ${fRange(c,e)}${e.status==='Suggested'?' (suggested)':''}`])],p.weekend)}
   <div class="f2"><div>${sel('priority','Priority',['Low','Normal','High'],p.priority)}</div><div>${sel('status','Status',PST,p.status)}</div></div>
   ${sel('assignee','Who’s on it',[['','Nobody yet'],...c.members.map(m=>[m.name,m.name])],p.assignee)}`,
   {submit:isNew?'Add project':'Save',extra:!isNew?`<button type="button" class="btn danger" data-act="delProj" data-id="${esc(p.id)}" style="margin-top:18px;width:100%">Delete project</button>`:'',onSubmit:v=>{
     if(!v.title.trim())throw Error('Describe the project.');
     const o={title:v.title.trim(),notes:v.notes,due:v.due,timeframe:v.timeframe,weekend:v.weekend,priority:v.priority,status:v.status,assignee:v.assignee};
     if(isNew)c.projects.push({...o,id:newId('pj'),by:c.me,votes:[c.me],created:now(),src:'user'});else Object.assign(p,o,{edited:true});toast('Project saved');
   }});
}

/* ---------- kills: all time, with photos ---------- */
function vKills(){
  const c=camp();const all=allKills(c);
  const seasons=[...new Set(all.map(r=>seasonYearOf(ymdOf(r.t,c.tz))))].sort((a,b)=>b-a);
  const sf=UI.ks??'all',spf=UI.ksp||'All';
  const list=all.filter(r=>(sf==='all'||seasonYearOf(ymdOf(r.t,c.tz))===+sf)&&(spf==='All'||kSpecies(r)===spf));
  const by=k=>{const o={};list.forEach(r=>{const v=k(r);o[v]=(o[v]||0)+1});return Object.entries(o).sort((a,b)=>b[1]-a[1])};
  const sp=by(kSpecies),hu=by(r=>r.hunter||'—'),st=by(r=>standName(c,r.standId)||'Other');
  const species=[...new Set(all.map(kSpecies))];
  return shell('kills',`${head('Kills',`${all.length} recorded at ${esc(c.name)} since ${all.length?esc(String(new Date(all[all.length-1].t).getFullYear())):'—'}.`)}
  <button class="btn big cu" data-act="addKill" data-id="">${I.target}Add a kill</button>
  <div class="chips" role="group" aria-label="Season" style="margin-top:14px">${[['all','All time'],...seasons.map(y=>[String(y),seasonLabel(y)])].map(([k,l])=>`<button class="btn ${String(sf)===k?'pri':''}" data-act="ks" data-k="${k}" aria-pressed="${String(sf)===k}" style="white-space:nowrap">${l}</button>`).join('')}</div>
  <div class="chips" style="margin-top:10px">${['All',...species].map(k=>`<button class="btn ${spf===k?'on':''}" data-act="ksp" data-k="${esc(k)}" aria-pressed="${spf===k}" style="border-radius:99px">${esc(k)}</button>`).join('')}</div>
  <div class="stats" style="margin-top:14px"><div class="card"><div class="num n2" data-count="${list.length}">${list.length}</div><div class="mut sm">total</div></div>
   ${sp.slice(0,3).map(([k,n])=>`<div class="card"><div class="num n2" data-count="${n}">${n}</div><div class="mut sm">${esc(k)}${n>1&&!/s$/.test(k)?'s':''}</div></div>`).join('')}
   ${hu[0]?`<div class="card"><div class="num" style="font-size:20px">${esc(hu[0][0])}</div><div class="mut sm">most kills · ${hu[0][1]}</div></div>`:''}
   ${st[0]?`<div class="card"><div class="num" style="font-size:20px">${esc(st[0][0])}</div><div class="mut sm">top stand · ${st[0][1]}</div></div>`:''}</div>
  <div class="kgrid" style="margin-top:16px">${list.map((r,i)=>{const ph=r.harvest.photos||[];return `<button class="kcard" data-act="kill" data-id="${esc(r.id)}" style="animation-delay:${Math.min(i,12)*40}ms">
    <div class="ph">${ph[0]?`<img data-photo="${esc(ph[0])}" alt="Photo of ${esc(kSpecies(r))}">`:killArt(kSpecies(r),hashStr(r.id))}${ph.length>1?`<span class="cnt">${ph.length} photos</span>`:''}</div>
    <div class="kb"><b>${esc(kSpecies(r))}</b>${kDet(r)?` <span class="mut">· ${esc(kDet(r))}</span>`:''}<div class="sm">${esc(r.hunter||'')} · ${esc(standName(c,r.standId)||'Other')}</div><div class="sm mut">${esc(fDay(r.t,c.tz))}, ${new Date(r.t).getFullYear()}</div></div></button>`}).join('')||'<div class="empty">No kills match.</div>'}</div>`);
}
function killDialog(c,r,standId){
  const isNew=!r;const t=r?r.t:now();
  const d=ymdOf(t,c.tz),tm=fmtr(c.tz,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(t));
  r=r||{standId:standId||'',hunter:c.me,harvest:{species:(c.species||['Buck'])[0],detail:'',photos:[]},notes:''};
  openDialog(isNew?'Add a kill':'Edit kill',`
   <label>Species</label><div class="chips">${[...new Set([...(c.species||[]),'Other'])].map((k,i)=>`<label><input type="radio" name="species" value="${esc(k)}" ${kSpecies(r)===k||(isNew&&i===0)?'checked':''}>${esc(k)}</label>`).join('')}</div>
   <div class="f2"><div><label for="i_hunter">Hunter</label><input id="i_hunter" name="hunter" list="hunters" value="${esc(r.hunter||'')}" required autocomplete="off" placeholder="Type a name"><datalist id="hunters">${c.members.map(m=>`<option value="${esc(m.name)}">`).join('')}</datalist></div><div>${sel('stand','Stand',[['','Other / not a stand'],...c.stands.map(s=>[s.id,s.name])],r.standId)}</div></div>
   <div class="f2"><div>${fld('d','Date',d,'date','required')}</div><div>${fld('tm','Time',tm,'time')}</div></div>
   ${(()=>{const x=hst(r.harvest);return `<div class="f3"><div>${fld('pts','Points',x.pts??'','number','min="0" max="40" inputmode="numeric"')}</div><div>${fld('lb','Weight (lb)',x.lb??'','number','min="0" max="600" inputmode="numeric"')}</div><div>${fld('spread','Spread (in)',x.spread??'','number','min="0" max="40" step="0.1" inputmode="decimal"')}</div></div>`})()}
   ${(c.wanted||[]).some(w=>w.status!=='Harvested'||(r.id&&w.killId===r.id))?sel('wanted','Was this a deer from the Wanted board?',[['','No'],...c.wanted.filter(w=>w.status!=='Harvested'||(r.id&&w.killId===r.id)).map(w=>[w.id,`"${w.name}"`])],(r.id&&c.wanted.find(w=>w.killId===r.id)||{}).id||UI.prefWanted||''):''}
   ${fld('notes','Story / notes',r.notes)}
   <label for="i_photos">${I.photo} Add photos</label><input id="i_photos" type="file" accept="image/*" multiple>
   <p class="hint">Photos are resized and saved in this browser. Sharing them with the camp needs the shared backend.</p>`,
   {submit:isNew?'Save kill':'Save',onSubmit:v=>{
     const t2=atLocal(v.d,v.tm||'12:00',c.tz);if(t2>now()+HOUR)throw Error('That date is in the future.');
     const files=[...($('#i_photos').files||[])];const ids=files.map(()=>newId('ph'));
     const sp=v.species||'Other';
     const num=k=>v[k]===''||v[k]==null?null:+v[k];const meas={pts:num('pts'),lb:num('lb'),spread:num('spread'),detail:''};
     if(isNew){r={id:newId('r'),kind:'harvest',standId:v.stand,hunter:v.hunter,t:t2,session:localHour(t2,c.tz)<12?'AM':'PM',deer:['Buck','Doe'].includes(sp)?1:0,bucks:sp==='Buck'?1:0,does:sp==='Doe'?1:0,other:[],notes:v.notes,outcome:'Harvested',harvest:{species:sp,...meas,photos:ids},src:'user'};c.records.unshift(r);c.records.sort((a,b)=>b.t-a.t)}
     else{Object.assign(r,{standId:v.stand,hunter:v.hunter,t:t2,notes:v.notes});r.harvest={...r.harvest,species:sp,...meas,photos:[...(r.harvest.photos||[]),...ids]}}
     (c.wanted||[]).forEach(w=>{if(w.killId===r.id&&w.id!==v.wanted){w.killId=null;w.status='Wanted';w.edited=true}});
     UI.prefWanted=null;const W=(c.wanted||[]).find(w=>w.id===v.wanted);if(W){Object.assign(W,{status:'Harvested',killId:r.id,killedBy:r.hunter,killedOn:ymdOf(r.t,c.tz),edited:true});setTimeout(()=>toast(`"${W.name}" is down!`),900)}
     storePhotos(files,ids);toast(isNew?'Kill saved':'Saved');if(isNew)setTimeout(()=>burst(),120);
   }});
}
async function storePhotos(files,ids){if(!files.length)return;for(let i=0;i<files.length;i++){await PhotoDB.put(ids[i],await shrinkImage(files[i]))}render();if(dlg.open)hydratePhotos(dlg)}
function killDetail(c,r){
  const ph=r.harvest.photos||[];
  openDialog(`${kSpecies(r)}${kDet(r)?' · '+esc(kDet(r)):''}`,`
   ${ph.length?`<div class="photos" style="margin-top:14px">${ph.map(id=>`<div class="ph"><img data-photo="${esc(id)}" alt="Kill photo"></div>`).join('')}</div>`:`<div class="ph" style="margin-top:14px;border-radius:6px">${killArt(kSpecies(r),hashStr(r.id))}</div>`}
   <label for="kp" class="btn" style="margin-top:10px;width:100%">${I.photo} Add photos</label><input id="kp" type="file" accept="image/*" multiple class="sr" data-act="killPhotos" data-id="${esc(r.id)}">
   <dl class="kv" style="margin-top:14px"><dt>Hunter</dt><dd>${esc(r.hunter||'—')}</dd><dt>Stand</dt><dd>${esc(standName(c,r.standId)||'Other')}</dd><dt>When</dt><dd>${esc(fDayLong(r.t,c.tz))}, ${new Date(r.t).getFullYear()} · ${esc(fTime(r.t,c.tz))}</dd><dt>Season</dt><dd>${seasonLabel(seasonYearOf(ymdOf(r.t,c.tz)))}</dd>${r.notes?`<dt>Notes</dt><dd>${esc(r.notes)}</dd>`:''}</dl>
   <div class="row" style="margin-top:16px"><button type="button" class="btn grow" data-act="editKill" data-id="${esc(r.id)}">${I.edit}Edit</button>${can(c,'admin')?`<button type="button" class="btn danger grow" data-act="delKill" data-id="${esc(r.id)}">Delete</button>`:''}</div>`);
  hydratePhotos(dlg);
}

/* ---------- stand draw: poker chips ---------- */
function drawState(c){
  if(!UI.draw){const ns=nextSession(c);UI.draw={ymd:ns.ymd,ses:ns.ses,people:[c.me],method:'pull',phase:'setup',chips:{},order:[],picks:{},turn:0,guests:[]}}
  return UI.draw;
}
function cryptoShuffle(a){a=[...a];for(let i=a.length-1;i>0;i--){const r=new Uint32Array(1);crypto.getRandomValues(r);const j=r[0]%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
function vDraw(){
  const c=camp();const D=drawState(c);const today=ymdOf(now(),c.tz);const days=Array.from({length:7},(_,i)=>addDays(today,i));
  const everyone=[...new Set([...c.members.map(m=>m.name),...D.guests])];
  let body='';
  if(D.phase==='setup'){
    body=`<section class="card"><div><div>${`<label for="dday">Hunt</label><select id="dday" data-act="drawDay">${days.map(d=>`<option value="${d}" ${d===D.ymd?'selected':''}>${d===today?'Today':d===days[1]?'Tomorrow':''} ${esc(fDay(ymdDate(c,d),c.tz))}</option>`).join('')}</select>`}</div>
     <div><label>Session</label><div class="seg" role="group">${['AM','PM'].map(s=>`<button data-act="drawSes" data-s="${s}" aria-pressed="${D.ses===s}">${s==='AM'?'Morning':'Evening'}</button>`).join('')}</div></div></div>
     <label>Who's hunting? <span class="mut sm">· ${D.people.length} in</span></label>
     ${famGroups(c).map(({f,ms})=>`<div class="famdraw"><div class="row sp nw"><b><i class="fdot big" style="background:${f.color}"></i>${esc(f.name)}</b><button class="btn ghost" data-act="drawFam" data-id="${esc(f.id)}">${ms.every(m=>D.people.includes(m.name))?'Clear':'Whole family'}</button></div>
       <div class="chips">${ms.map(m=>`<label><input type="checkbox" data-act="drawWho" value="${esc(m.name)}" ${D.people.includes(m.name)?'checked':''}>${esc(m.name)}</label>`).join('')}</div></div>`).join('')}
     ${D.guests.length?`<div class="chips" style="margin-top:8px">${D.guests.map(n=>`<label><input type="checkbox" data-act="drawWho" value="${esc(n)}" ${D.people.includes(n)?'checked':''}>${esc(n)} (guest)</label>`).join('')}</div>`:''}
     <div class="row" style="margin-top:10px"><input id="guest" placeholder="Add a guest" style="flex:1 1 180px" aria-label="Guest name"><button class="btn" data-act="addGuest">${I.plus}Add</button></div>
     <label>How are you drawing?</label><div class="seg" role="group">${[['pull','Pull chips here'],['enter','We pulled real chips']].map(([k,l])=>`<button data-act="drawMethod" data-k="${k}" aria-pressed="${D.method===k}">${l}</button>`).join('')}</div>
     ${D.method==='enter'?`<div class="f3" style="margin-top:6px">${D.people.map(n=>`<div><label for="chip_${esc(n)}">${esc(n)}</label><input id="chip_${esc(n)}" class="chipin" data-n="${esc(n)}" type="number" inputmode="numeric" min="1" max="99" placeholder="#"></div>`).join('')}</div>`:''}
    </section>
    <div class="bag" style="margin-top:14px" aria-hidden="true">${D.people.map((n,i)=>pokerChip(null,i,false)).join('')||'<span style="color:var(--onslate)">Pick who’s hunting</span>'}</div>
    <button class="btn big cu" data-act="${D.method==='pull'?'pullChips':'useChips'}" style="margin-top:14px" ${D.people.length<1?'disabled':''}>${D.method==='pull'?`${I.chip}Pull ${D.people.length} chips`:'Use these numbers'}</button>`;
  }else{
    const ns={ymd:D.ymd,ses:D.ses};const R=rankStands(c,D.ymd,D.ses,wxFor(c));
    const taken=new Set(c.reservations.filter(r=>r.ymd===D.ymd&&r.session===D.ses).map(r=>r.standId));
    const avail=R.all.filter(x=>!taken.has(x.stand.id)&&x.stand.condition!=='Unsafe'&&!(x.stand.crossing&&R.crossing.code==='bad')).sort((a,b)=>(b.fit??0)-(a.fit??0));
    const cur=D.order[D.turn];
    body=`<div class="bag ${D.justDrew?'shake':''}" id="bag">${D.order.map((o,i)=>`<div style="display:grid;justify-items:center;gap:6px;color:var(--onslate)">${pokerChip(o.chip,i,!D.justDrew,0)}<span class="sm" style="font-weight:700">${esc(o.name)}</span></div>`).join('')}</div>
     <section class="sec" style="${D.justDrew?`animation-delay:${1200+D.order.length*450}ms`:''}"><div class="sech"><h2>Pick order</h2><span class="sm mut">${esc(sesLabel(c,D.ymd,D.ses))}</span></div>
      <div class="list order">${D.order.map((o,i)=>{const pk=D.picks[o.name];return `<div class="drawrow ${i===D.turn&&D.phase==='picking'?'up':''}">${pokerChip(o.chip,i,true)}<div><b style="font-size:19px">${i+1}. ${famDot(c,o.name)}${esc(o.name)}</b><div class="sm ${pk?'':'mut'}">${pk===undefined?(i===D.turn?'Picking now…':'Waiting'):pk?'→ '+esc(standName(c,pk)):'Passed'}</div></div>${i===D.turn&&D.phase==='picking'?`<button class="btn" data-act="drawPass">Pass</button>`:''}</div>`}).join('')}</div></section>
     ${D.phase==='picking'?`<section class="sec" style="${D.justDrew?`animation-delay:${1400+D.order.length*450}ms`:''}"><div class="sech"><h2>${esc(cur.name)}, pick a stand</h2><span class="sm mut">best fit first</span></div>
      <div class="list">${avail.slice(0,UI.drawAll?99:10).map(x=>`<div class="li"><div class="grow"><b><span class="tier ${esc(x.stand.tier)}">${esc(x.stand.tier)}</span>${esc(x.stand.name)}</b><div class="sm mut">${esc((x.reasons[0]||['',''])[1])}${x.stand.crossing?' · creek':''}</div></div>${x.fit!=null?`<div class="fit"><b>${x.fit}</b><small class="mut">fit</small></div>`:''}<button class="btn cu" data-act="drawTake" data-id="${esc(x.stand.id)}">Take it</button></div>`).join('')}</div>
      ${avail.length>10&&!UI.drawAll?`<button class="btn ghost" data-act="drawAll">Show all ${avail.length} open stands</button>`:''}</section>`
     :`<div class="status s-ok" style="margin-top:16px">${SI.ok}<div><b>Draw complete — stands reserved</b><span class="sm">Everyone's pick is now a reservation for ${esc(sesLabel(c,D.ymd,D.ses).toLowerCase())}, so the stand picker won't suggest them to anyone else.</span></div></div>`}
     <button class="btn" data-act="drawReset" style="margin-top:14px">${D.phase==='done'?'New draw':'Start over'}</button>`;
  }
  const hist=c.draws.slice(0,5);
  return shell('draw',`${head('Stand draw','Pull numbered chips for first pick, just like at camp. Lowest number picks first.')}${body}
   ${hist.length?`<section class="sec"><div class="sech"><h2>Past draws</h2></div><div class="list">${hist.map(d=>`<div class="li"><div class="grow"><b>${esc(sesLabel(c,d.ymd,d.ses))}</b><div class="sm mut">${d.order.map((o,i)=>`${i+1}. ${esc(o.name)} → ${esc(standById(c,d.picks[o.name])?.name||'pass')}`).join(' · ')}</div></div></div>`).join('')}</div></section>`:''}`);
}
function finishDraw(c){
  const D=UI.draw;D.phase='done';setTimeout(()=>burst(),150);
  c.draws.unshift({id:newId('dr'),ymd:D.ymd,ses:D.ses,order:D.order,picks:{...D.picks},method:D.method,at:now(),src:'user'});
}

/* ================= v0.7: invites, camp history, motion ================= */

/* ---------- invites ---------- */
const INV_ALPH='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function inviteCode(){const a=new Uint32Array(6);crypto.getRandomValues(a);return [...a].map(x=>INV_ALPH[x%INV_ALPH.length]).join('')}
const fmtCode=k=>k.slice(0,3)+'-'+k.slice(3);
function appBase(c){const u=(c.appUrl||'').trim();if(u)return u.replace(/#.*$/,'');return location.origin+location.pathname}
const inviteLink=(c,inv)=>appBase(c)+'#join-'+inv.code;
const inviteMsg=(c,inv)=>`${inv.note?inv.note.split(' ')[0]+', you':'You'}'re invited to ${c.name} on BuckBase. Tap to join: ${inviteLink(c,inv)}`;
function inviteState(inv){if(inv.revoked)return 'Revoked';if(inv.expires&&inv.expires<now())return 'Expired';if(inv.max&&inv.uses>=inv.max)return 'Used up';return 'Active'}
function findInvite(code){code=(code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');for(const c of STORE.camps){const inv=(c.invites||[]).find(i=>i.code===code);if(inv)return {c,inv}}return null}
function inviteDialog(c){
  openDialog('Invite someone',`
   ${fld('note','Their name','','text','placeholder="e.g. Jake Carter" autocomplete="off"')}
   ${c.families.length?sel('fam','Family (optional)',[['','—'],...c.families.map(f=>[f.id,f.name])],''):''}
   <label class="check"><input type="checkbox" name="admin">Let them edit stands and manage the camp (admin)</label>
   <p class="hint">The link works once and expires in 30 days.</p>`,
   {submit:'Next: send it',onSubmit:v=>{
     const inv={code:inviteCode(),familyId:v.fam||'',role:v.admin?'Admin':'Member',note:v.note.trim(),by:c.me,created:now(),expires:now()+30*DAY,max:1,uses:0,src:'user'};
     c.invites.unshift(inv);save();shareInvite(c,inv);return false;
   }});
}
function shareInvite(c,inv){
  const msg=inviteMsg(c,inv),link=inviteLink(c,inv);
  openDialog(inv.note?`Send to ${inv.note}`:'Send the invite',`
   <p class="mut" style="margin-top:10px">Tap <b>Text it</b>, pick ${inv.note?esc(inv.note.split(' ')[0]):'them'} in Messages and hit send. That's it.</p>
   <a class="btn big cu" style="margin-top:14px;width:100%" href="sms:?&body=${encodeURIComponent(msg)}">${I.chat}Text it</a>
   <button type="button" class="btn big" style="margin-top:8px;width:100%" data-act="copyText" data-t="${esc(msg)}">Copy invite</button>
   <details class="more" style="margin-top:12px"><summary>Show a code to scan at camp</summary><div class="invcode" aria-label="Invite code ${esc(fmtCode(inv.code))}">${fmtCode(inv.code).split('').map((ch,i)=>`<span style="animation-delay:${i*60}ms">${esc(ch)}</span>`).join('')}</div><div class="qr" id="qr" aria-hidden="true"></div></details>
   <p class="hint" style="margin-top:12px">Heads up: until the shared camp database is switched on, people who join get their own copy of BuckBase — your stands and history won't show on their phone yet.</p>`);
  try{if(window.qrcode){const q=qrcode(0,'M');q.addData(link);q.make();$('#qr').innerHTML=q.createSvgTag({cellSize:5,margin:2,scalable:true})}}catch(e){}
}
function vJoin(code){
  const f=findInvite(code);const st=f&&inviteState(f.inv);
  const body=!f?`<h1>Invite not found</h1><p class="mut" style="margin:12px 0 20px">This invite isn't on this device. In the current version, invite links only work in the browser that made them — once BuckBase is running on Cloudflare, they'll work from any phone.</p>`
   :st!=='Active'?`<h1>This invite is ${esc(st.toLowerCase())}</h1><p class="mut" style="margin:12px 0 20px">Ask someone at ${esc(f.c.name)} to send a new link.</p>`
   :`<p class="mut">You're invited to</p><h1 style="margin:4px 0 6px">${esc(f.c.name)}</h1><p class="mut">${esc(f.c.place||'')} · ${f.c.members.length} members · invited by ${esc(f.inv.by)}</p>
     <form id="joinform" style="margin-top:20px"><label for="jn">Your name as the camp knows you</label><input id="jn" required maxlength="40" autocomplete="name" placeholder="e.g. Jake Carter">
     <button class="btn big cu" type="submit" style="margin-top:16px">Join ${esc(f.c.name)}</button></form>`;
  return `<div class="login"><div class="art"><canvas class="wind" data-deg="315" data-mph="7" aria-hidden="true"></canvas>${instrument()}</div><div class="form"><a class="mark" href="#login" style="margin-bottom:28px">${logo()}<span>Buck<b>Base</b></span></a>${body}<a class="btn ghost" href="#login" style="margin-top:10px">Go to BuckBase</a></div></div>`;
}

/* ---------- camp history ---------- */

const initials=n=>n.replace(/[^A-Za-z ]/g,'').split(' ').filter(Boolean).map(x=>x[0]).join('').slice(0,2).toUpperCase()||'?';
function memberStats(c,m){
  const ks=allKills(c).filter(r=>r.hunter===m.name);const sy=seasonYearOf(m.since||ymdOf(now(),c.tz)),cy=seasonYearOf(ymdOf(now(),c.tz));
  const bucks=ks.filter(r=>kSpecies(r)==='Buck').map(r=>({r,...hst(r.harvest)})).sort((a,b)=>(b.pts||0)-(a.pts||0)||(b.lb||0)-(a.lb||0));
  return {ks,seasons:cy-sy+1,best:bucks[0],sits:c.records.filter(r=>r.kind==='sit'&&r.hunter===m.name).length};
}
function campRecords(c){
  const ks=allKills(c).map(r=>({r,...hst(r.harvest),sp:kSpecies(r)}));
  const top=(f,sort)=>ks.filter(f).sort(sort)[0];
  const out=[];
  const bb=top(x=>x.sp==='Buck'&&x.pts,(a,b)=>b.pts-a.pts||(b.lb||0)-(a.lb||0));if(bb)out.push(['Biggest buck',`${bb.pts} pt`,bb.r]);
  const hb=top(x=>x.sp==='Buck'&&x.lb,(a,b)=>b.lb-a.lb);if(hb)out.push(['Heaviest buck',`${hb.lb} lb`,hb.r]);
  const hd=top(x=>x.sp==='Doe'&&x.lb,(a,b)=>b.lb-a.lb);if(hd)out.push(['Heaviest doe',`${hd.lb} lb`,hd.r]);
  const hh=top(x=>x.sp==='Hog'&&x.lb,(a,b)=>b.lb-a.lb);if(hh)out.push(['Biggest hog',`${hh.lb} lb`,hh.r]);
  return out;
}
function vHistory(){
  const c=camp();const ks=allKills(c);const cy=seasonYearOf(ymdOf(now(),c.tz));
  const founded=c.founded||(ks.length?seasonYearOf(ymdOf(ks[ks.length-1].t,c.tz)):cy);
  const bySeason={};ks.forEach(r=>{const y=seasonYearOf(ymdOf(r.t,c.tz));(bySeason[y]=bySeason[y]||[]).push(r)});
  const years=Object.keys(bySeason).map(Number).sort((a,b)=>b-a);const mx=Math.max(1,...years.map(y=>bySeason[y].length));
  const tally=(arr,k)=>{const o={};arr.forEach(r=>{const v=k(r);if(v)o[v]=(o[v]||0)+1});return Object.entries(o).sort((a,b)=>b[1]-a[1])[0]};
  const recs=campRecords(c);
  const mem=[...c.members].sort((a,b)=>(a.since||'').localeCompare(b.since||''));
  const age=Math.max(1,cy-founded+1);
  // timeline
  const tl=[[`${founded}-08-01`,`${c.name} founded`,'Camp starts its first season.','found']];
  mem.forEach(m=>tl.push([m.since,`${m.name} joined`,m.note||m.role,'join']));
  recs.forEach(([t,v,r])=>tl.push([ymdOf(r.t,c.tz),`${t}: ${v}`,`${r.hunter} at ${standName(c,r.standId)||'camp'}`,'rk']));
  const bestS=years.slice().sort((a,b)=>bySeason[b].length-bySeason[a].length)[0];if(bestS!=null)tl.push([`${bestS+1}-02-15`,`Best season: ${seasonLabel(bestS)}`,`${bySeason[bestS].length} kills`,'season']);
  c.projects.filter(p=>p.status==='Done').forEach(p=>tl.push([p.due||ymdOf(p.created,c.tz),`Done: ${p.title}`,p.assignee||'','pj']));
  tl.sort((a,b)=>a[0].localeCompare(b[0]));
  return shell('history',`${head(c.name,`Camp history · est. ${founded} · ${age} season${age>1?'s':''}`)}
  <div class="stats"><div class="card"><div class="num n2" data-count="${age}">${age}</div><div class="mut sm">seasons</div></div><div class="card"><div class="num n2" data-count="${c.members.length}">${c.members.length}</div><div class="mut sm">members</div></div>
   <div class="card"><div class="num n2" data-count="${ks.length}">${ks.length}</div><div class="mut sm">kills logged</div></div><div class="card"><div class="num n2" data-count="${ks.filter(r=>kSpecies(r)==='Buck').length}">${ks.filter(r=>kSpecies(r)==='Buck').length}</div><div class="mut sm">bucks</div></div>
   <div class="card"><div class="num n2" data-count="${c.records.filter(r=>r.kind==='sit').length}">${c.records.filter(r=>r.kind==='sit').length}</div><div class="mut sm">hunts logged</div></div></div>
  <section class="sec"><div class="sech"><h2>Members</h2>${can(c,'admin')?`<button class="btn" data-act="invite">${I.plus}Invite someone</button>`:''}</div>
   ${famGroups(c).map(({f,ms})=>`<h3 class="famh"><i class="fdot big" style="background:${f.color}"></i>${esc(f.name)} <span class="sm mut">· ${ms.length}</span></h3><div class="mgrid">${[...ms].sort((a,b)=>(a.since||'').localeCompare(b.since||'')).map((m,i)=>memberCard(c,m,i)).join('')}</div>`).join('')}
   <p class="sm mut" style="margin-top:6px">The ring is how much of the camp's history each member has been part of. <a href="#families">Manage families</a> · <a href="#fame">Hall of Fame</a></p></section>
  ${recs.length?`<section class="sec"><div class="sech"><h2>Camp records</h2><a href="#kills">All kills</a></div><div class="grid2">${recs.map(([t,v,r])=>`<button class="card rec" data-act="kill" data-id="${esc(r.id)}"><div class="mut sm">${esc(t)}</div><div class="num n1">${esc(v)}</div><div>${esc(r.hunter)} · ${esc(standName(c,r.standId)||'—')}</div><div class="sm mut">${esc(fDay(r.t,c.tz))}, ${new Date(r.t).getFullYear()}</div></button>`).join('')}</div></section>`:''}
  <section class="sec"><div class="sech"><h2>Season by season</h2></div><div class="bars">${years.map(y=>{const a=bySeason[y];const th=tally(a,r=>r.hunter),ts=tally(a,r=>standName(c,r.standId));const n=s=>a.filter(r=>kSpecies(r)===s).length;
    return `<div class="bar hist"><span><b>${seasonLabel(y)}</b></span><div><div class="tr"><i style="width:${100*a.length/mx}%"></i></div><div class="sm mut">${[['Buck','buck','bucks'],['Doe','doe','does'],['Hog','hog','hogs']].filter(([k])=>n(k)).map(([k,a,b])=>`${n(k)} ${n(k)===1?a:b}`).join(' · ')}${th?` · top: ${esc(th[0])}`:''}${ts?` · ${esc(ts[0])}`:''}</div></div><span class="v">${a.length}</span></div>`}).join('')||'<div class="empty">No kills logged yet.</div>'}</div></section>
  <section class="sec"><div class="sech"><h2>Timeline</h2></div><ol class="tl">${tl.map(([d,t,sub,k])=>`<li class="${k}"><span class="tld">${esc(d.slice(0,4))}</span><div><b>${esc(t)}</b>${sub?`<div class="sm mut">${esc(sub)}</div>`:''}</div></li>`).join('')}</ol></section>`);
}
function memberDialog(c,m){
  const st=memberStats(c,m);
  openDialog(m.name,`<p class="mut" style="margin-top:12px">${famOf(c,m.name)?famDot(c,m.name)+esc(famOf(c,m.name).name)+' family · ':''}${esc(m.role)} · member since ${esc(fmtr('UTC',{month:'long',year:'numeric'}).format(new Date(m.since+'T12:00Z')))} · ${st.seasons} seasons</p>
   <div class="stats" style="margin-top:12px"><div class="card"><div class="num n2">${st.ks.length}</div><div class="sm mut">kills</div></div><div class="card"><div class="num n2">${st.ks.filter(r=>kSpecies(r)==='Buck').length}</div><div class="sm mut">bucks</div></div><div class="card"><div class="num n2">${st.sits}</div><div class="sm mut">hunts logged</div></div></div>
   ${st.ks.length?`<h3 style="margin-top:16px">Kills</h3><div class="list" style="margin-top:8px">${st.ks.slice(0,12).map(r=>`<button type="button" class="li" data-act="kill" data-id="${esc(r.id)}" style="width:100%;border:0;background:none;text-align:left;cursor:pointer"><div class="grow"><b>${esc(kSpecies(r))}</b>${r.harvest.detail?' · '+esc(r.harvest.detail):''}<div class="sm mut">${esc(fDay(r.t,c.tz))}, ${new Date(r.t).getFullYear()} · ${esc(standName(c,r.standId)||'—')}</div></div></button>`).join('')}</div>`:''}
   ${can(c,'admin')?`<details class="more" style="margin-top:12px"><summary>Edit member</summary><form id="mf">${fld('mname','Name',m.name,'text','required')}${sel('mrole','Role',['Member','Admin'],m.role)}${sel('mfam','Family',[['','None'],...c.families.map(f=>[f.id,f.name])],m.familyId||'')}${fld('msince','Member since',m.since,'date')}
     <div class="row" style="margin-top:12px"><button type="button" class="btn pri grow" data-act="saveMember" data-id="${esc(m.id)}">Save</button>${m.name!==c.me?`<button type="button" class="btn danger grow" data-act="removeMember" data-id="${esc(m.id)}">Remove from camp</button>`:''}</div></form></details>`:''}`);
}

/* ---------- motion helpers ---------- */
const RM=()=>!!STORE.prefs.calm||matchMedia('(prefers-reduced-motion: reduce)').matches;
function windParticles(cv){
  if(RM()||cv._on)return;cv._on=true;const ctx=cv.getContext('2d');if(!ctx)return;
  const deg=(+cv.dataset.deg+180)%360*Math.PI/180,mph=Math.max(2,+cv.dataset.mph||5);
  const vx=Math.sin(deg),vy=-Math.cos(deg),sp=18+mph*7;let W=0,H=0,pts=[];
  const size=()=>{const r=cv.getBoundingClientRect(),dp=Math.min(2,devicePixelRatio||1);W=r.width;H=r.height;cv.width=W*dp;cv.height=H*dp;ctx.setTransform(dp,0,0,dp,0,0);
    pts=Array.from({length:Math.round(W*H/2600)},()=>({x:Math.random()*W,y:Math.random()*H,l:.4+Math.random()*.6,a:Math.random()}))};
  size();const ro=new ResizeObserver(size);ro.observe(cv);let last=performance.now();
  const col=getComputedStyle(cv).color||'#fff';
  const tick=t=>{if(!cv.isConnected){ro.disconnect();return}const dt=Math.min(.05,(t-last)/1000);last=t;ctx.clearRect(0,0,W,H);ctx.strokeStyle=col;ctx.lineCap='round';
    for(const p of pts){const s=sp*p.l*(1+.25*Math.sin(t/700+p.a*6));p.x+=vx*s*dt;p.y+=vy*s*dt;
      if(p.x<-20)p.x=W+20;if(p.x>W+20)p.x=-20;if(p.y<-20)p.y=H+20;if(p.y>H+20)p.y=-20;
      const L=4+10*p.l;ctx.globalAlpha=.12+.3*p.l;ctx.lineWidth=1+p.l;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-vx*L,p.y-vy*L);ctx.stroke()}
    requestAnimationFrame(tick)};requestAnimationFrame(tick);
}
function burst(x,y){
  if(RM())return;x=x??innerWidth/2;y=y??innerHeight*.6;const cols=['var(--cu)','var(--ink)','var(--ok)','#D9E0E7'];
  for(let i=0;i<34;i++){const d=document.createElement('span');d.className='spark';d.style.left=x+'px';d.style.top=y+'px';d.style.background=cols[i%4];const sz=3+Math.random()*6;d.style.width=d.style.height=sz+'px';document.body.appendChild(d);
    const a=Math.random()*Math.PI*2,r=60+Math.random()*140;d.animate([{transform:'translate(-50%,-50%) scale(1)',opacity:1},{transform:`translate(calc(-50% + ${Math.cos(a)*r}px),calc(-50% + ${Math.sin(a)*r+60}px)) scale(.3)`,opacity:0}],{duration:900+Math.random()*500,easing:'cubic-bezier(.15,.7,.3,1)'}).onfinish=()=>d.remove()}
}
let _cd=null,_io=null;
function motionAfterRender(){
  // live countdowns
  clearInterval(_cd);const cds=document.querySelectorAll('[data-until]');
  if(cds.length){const upd=()=>cds.forEach(el=>{let s=Math.max(0,Math.floor((+el.dataset.until-Date.now())/1000));const d=Math.floor(s/86400);s%=86400;const h=Math.floor(s/3600);s%=3600;const m=Math.floor(s/60);s%=60;
    el.innerHTML=`${d?`<b>${d}</b>d `:''}<b>${String(h).padStart(2,'0')}</b>h <b>${String(m).padStart(2,'0')}</b>m <b>${String(s).padStart(2,'0')}</b>s`});upd();_cd=setInterval(upd,1000)}
  document.querySelectorAll('canvas.wind').forEach(windParticles);
  if(RM())return;
  // reveal on scroll
  _io&&_io.disconnect();
  _io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');_io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px'});
  document.querySelectorAll('main .sec,main .res,.scard,.kcard,.month,.proj,.tl li,.mcard,.rec').forEach(el=>{if(el.getBoundingClientRect().top>innerHeight*.95){el.classList.add('rv');_io.observe(el)}});
}
/* button ripple + card tilt (pointer devices) */
document.addEventListener('pointerdown',e=>{const b=e.target.closest('.btn,.tile,.squick a');if(!b||RM())return;const r=b.getBoundingClientRect();const s=document.createElement('span');s.className='ripple';const d=Math.max(r.width,r.height)*2;
  s.style.width=s.style.height=d+'px';s.style.left=(e.clientX-r.left-d/2)+'px';s.style.top=(e.clientY-r.top-d/2)+'px';b.appendChild(s);setTimeout(()=>s.remove(),650)});
document.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse'||RM())return;const k=e.target.closest('.kcard,.mcard,.rec');document.querySelectorAll('.tilt').forEach(x=>{if(x!==k){x.classList.remove('tilt');x.style.transform=''}});if(!k)return;
  const r=k.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;k.classList.add('tilt');k.style.transform=`perspective(800px) rotateY(${x*7}deg) rotateX(${-y*7}deg) translateY(-3px)`});

/* ================= v0.8: families, Hall of Fame, Wanted board ================= */

/* ---------- families ---------- */
const famOf=(c,name)=>{const m=c.members.find(x=>x.name===name);return m&&c.families.find(f=>f.id===m.familyId)};
const famColor=(c,name)=>famOf(c,name)?.color||'var(--ink2)';
const famDot=(c,name)=>`<i class="fdot" style="background:${famColor(c,name)}"></i>`;
function famGroups(c){
  const g=c.families.map(f=>({f,ms:c.members.filter(m=>m.familyId===f.id)}));
  const none=c.members.filter(m=>!c.families.some(f=>f.id===m.familyId));
  if(none.length)g.push({f:{id:'',name:'No family set',color:'var(--line2)'},ms:none});
  return g.filter(x=>x.ms.length||x.f.id);
}
function familyDialog(c,f){
  const isNew=!f;f=f||{name:'',color:CHIPC[c.families.length%CHIPC.length]};
  openDialog(isNew?'Add a family':'Edit family',`${fld('name','Family name',f.name,'text','required maxlength="40" placeholder="e.g. Hebert"')}
   <label>Color</label><div class="chips">${CHIPC.map(col=>`<label class="swatch"><input type="radio" name="color" value="${col}" ${col===f.color?'checked':''}><i style="background:${col}"></i></label>`).join('')}</div>
   ${!isNew?`<label>Members</label><div class="chips">${c.members.map(m=>`<label><input type="checkbox" name="mem" data-multi value="${esc(m.id)}" ${m.familyId===f.id?'checked':''}>${esc(m.name)}</label>`).join('')}</div>`:''}`,
   {submit:isNew?'Add family':'Save',extra:!isNew?`<button type="button" class="btn danger" data-act="delFamily" data-id="${esc(f.id)}" style="margin-top:18px;width:100%">Delete family</button>`:'',onSubmit:v=>{
     if(!v.name.trim())throw Error('Name the family.');
     if(isNew){c.families.push({id:newId('f'),name:v.name.trim(),color:v.color||f.color,src:'user'})}
     else{Object.assign(f,{name:v.name.trim(),color:v.color||f.color,edited:true});const ids=v['mem[]']||[];c.members.forEach(m=>{if(ids.includes(m.id)){m.familyId=f.id;m.edited=true}else if(m.familyId===f.id){m.familyId='';m.edited=true}})}
     toast('Family saved');
   }});
}

/* ---------- Hall of Fame ---------- */
function fameData(c,scope){
  const cy=seasonYearOf(ymdOf(now(),c.tz));
  const inScope=r=>scope==='all'||seasonYearOf(ymdOf(r.t,c.tz))===cy;
  const ks=allKills(c).filter(inScope).map(r=>({r,...hst(r.harvest),sp:kSpecies(r)}));
  const sits=c.records.filter(r=>r.kind==='sit'&&inScope(r));
  const by=(arr,key)=>{const o={};arr.forEach(x=>{const k=key(x);if(k)(o[k]=o[k]||[]).push(x)});return o};
  const kH=by(ks,x=>x.r.hunter),sH=by(sits,x=>x.hunter);
  const board=(rows,fmt,min=1)=>rows.filter(x=>x.v>=min&&x.v!=null).sort((a,b)=>b.v-a.v||(b.n||0)-(a.n||0)).slice(0,5).map(x=>({...x,label:fmt(x)}));
  const mostKills=board(Object.entries(kH).map(([h,a])=>({h,v:a.length})),x=>`${x.v} kill${x.v>1?'s':''}`);
  const mostBucks=board(Object.entries(kH).map(([h,a])=>({h,v:a.filter(x=>x.sp==='Buck').length})),x=>`${x.v} buck${x.v>1?'s':''}`);
  const avgPts=board(Object.entries(kH).map(([h,a])=>{const b=a.filter(x=>x.sp==='Buck'&&x.pts);return {h,v:b.length>=2?+(avg(b.map(x=>x.pts))).toFixed(1):null,n:b.length}}),x=>`${x.v} pts avg · ${x.n} bucks`);
  const rate=board(Object.entries(sH).map(([h,a])=>{const k=a.filter(x=>x.harvest).length;return {h,v:a.length>=5?+(k/a.length).toFixed(2):null,n:a.length,k}}),x=>`${x.k} in ${x.n} hunts · ${Math.round(x.v*100)}%`,0.0001);
  const seenRate=board(Object.entries(sH).map(([h,a])=>({h,v:a.length>=5?+(avg(a.map(x=>x.deer||0))).toFixed(1):null,n:a.length})),x=>`${x.v} deer/hunt · ${x.n} hunts`,0.0001);
  const ironman=board(Object.entries(sH).map(([h,a])=>({h,v:a.length})),x=>`${x.v} hunts logged`);
  // streaks: kills in the last 30 days; consecutive hunts seeing deer (most recent run)
  const t30=now()-30*DAY;
  const hot=board(Object.entries(by(allKills(c).filter(r=>r.t>=t30),r=>r.hunter)).map(([h,a])=>({h,v:a.length})),x=>`${x.v} kill${x.v>1?'s':''} in 30 days`,2);
  const run=Object.entries(by(c.records.filter(r=>r.kind==='sit').sort((a,b)=>b.t-a.t),r=>r.hunter)).map(([h,a])=>{let n=0;for(const x of a){if(x.deer>0)n++;else break}return {h,v:n}});
  const seeing=board(run,x=>`${x.v} hunts in a row seeing deer`,3);
  // records
  const top=(f,k)=>ks.filter(f).sort((a,b)=>(b[k]||0)-(a[k]||0))[0];
  const records=[['Most points',top(x=>x.sp==='Buck'&&x.pts,'pts'),x=>`${x.pts} pt`],['Heaviest buck',top(x=>x.sp==='Buck'&&x.lb,'lb'),x=>`${x.lb} lb`],
    ['Widest spread',top(x=>x.sp==='Buck'&&x.spread,'spread'),x=>`${x.spread}″`],['Heaviest doe',top(x=>x.sp==='Doe'&&x.lb,'lb'),x=>`${x.lb} lb`],['Biggest hog',top(x=>x.sp==='Hog'&&x.lb,'lb'),x=>`${x.lb} lb`]].filter(x=>x[1]);
  // families
  const fam=c.families.map(f=>{const names=c.members.filter(m=>m.familyId===f.id).map(m=>m.name);const fk=ks.filter(x=>names.includes(x.r.hunter));const fs=sits.filter(x=>names.includes(x.hunter));
    const bucks=fk.filter(x=>x.sp==='Buck');return {f,n:names.length,kills:fk.length,bucks:bucks.length,best:bucks.sort((a,b)=>(b.pts||0)-(a.pts||0))[0],hunts:fs.length,per:names.length?fk.length/names.length:0,
      avgPts:bucks.filter(x=>x.pts).length?avg(bucks.filter(x=>x.pts).map(x=>x.pts)):null}}).sort((a,b)=>b.kills-a.kills||b.bucks-a.bucks);
  // rookie: joined in the last two seasons
  const rook=board(c.members.filter(m=>seasonYearOf(m.since)>=cy-1).map(m=>({h:m.name,v:(kH[m.name]||[]).length})),x=>`${x.v} kill${x.v>1?'s':''}`);
  return {cy,ks,mostKills,mostBucks,avgPts,rate,seenRate,ironman,hot,seeing,records,fam,rook};
}
function vFame(){
  const c=camp();const scope=UI.fame||'season';const D=fameData(c,scope);
  const who=h=>`${famDot(c,h)}${esc(h)}`;
  const lb=(title,sub,rows,ic)=>`<div class="card lboard"><div class="row sp nw"><h3>${title}</h3>${ic||''}</div>${sub?`<p class="sm mut">${sub}</p>`:''}
    ${rows.length?`<ol class="lrows">${rows.map((x,i)=>`<li class="${i===0?'gold':''}" style="--w:${Math.max(6,100*x.v/rows[0].v)}%;--i:${i}"><span class="rk">${i+1}</span><span class="nm">${who(x.h)}</span><span class="vl">${esc(x.label)}</span></li>`).join('')}</ol>`:'<p class="mut sm" style="margin-top:8px">Not enough data yet.</p>'}</div>`;
  const champ=D.mostKills[0],champF=D.fam[0];
  const fmax=Math.max(1,...D.fam.map(x=>x.kills));
  return shell('fame',`${head('Hall of Fame',scope==='season'?`${seasonLabel(D.cy)} season so far`:'Every season on record')}
  <div class="seg" role="group" aria-label="Range"><button data-act="fame" data-k="season" aria-pressed="${scope==='season'}">This season</button><button data-act="fame" data-k="all" aria-pressed="${scope==='all'}">All time</button></div>
  ${champ||champF&&champF.kills?`<section class="podium">${champ?`<div class="crown"><div class="medal">${logo()}</div><div><div class="sm">Top gun</div><div class="num" style="font-size:clamp(26px,6vw,38px)">${esc(champ.h)}</div><div class="sm">${esc(champ.label)}${famOf(c,champ.h)?' · '+esc(famOf(c,champ.h).name)+' family':''}</div></div></div>`:''}
    ${champF&&champF.kills?`<div class="crown"><div class="medal" style="background:${champF.f.color}">${esc(champF.f.name[0])}</div><div><div class="sm">Family Cup leader</div><div class="num" style="font-size:clamp(26px,6vw,38px)">${esc(champF.f.name)}</div><div class="sm">${champF.kills} kills · ${champF.bucks} bucks</div></div></div>`:''}</section>`:''}
  <section class="sec"><div class="sech"><h2>Family Cup</h2><a href="#families">Families</a></div>
   <div class="fcup">${D.fam.map((x,i)=>`<div class="frow" style="--i:${i}"><div class="fname"><i class="fdot big" style="background:${x.f.color}"></i><b>${esc(x.f.name)}</b><span class="sm mut">${x.n} members</span></div>
     <div class="ftrack"><i style="width:${100*x.kills/fmax}%;background:${x.f.color}"><b>${x.kills}</b></i></div>
     <div class="sm mut fmeta">${x.bucks} buck${x.bucks===1?'':'s'}${x.avgPts?` · ${x.avgPts.toFixed(1)} avg pts`:''}${x.best&&x.best.pts?` · best ${x.best.pts} pt (${esc(x.best.r.hunter)})`:''} · ${x.per.toFixed(1)} kills per member · ${x.hunts} hunts logged</div></div>`).join('')}</div></section>
  ${D.records.length?`<section class="sec"><div class="sech"><h2>Records ${scope==='season'?'this season':'— all time'}</h2></div><div class="recs">${D.records.map(([t,x,f],i)=>`<button class="card rec" data-act="kill" data-id="${esc(x.r.id)}" style="--i:${i}"><div class="mut sm">${esc(t)}</div><div class="num n1">${esc(f(x))}</div><div>${who(x.r.hunter)}</div><div class="sm mut">${esc(standById(c,x.r.standId)?.name||'—')} · ${esc(fDay(x.r.t,c.tz))}, ${new Date(x.r.t).getFullYear()}</div></button>`).join('')}</div></section>`:''}
  <section class="sec"><div class="sech"><h2>Hot right now</h2><span class="sm mut">last 30 days · all seasons</span></div><div class="grid2">
   ${lb('On a hot streak','Most kills in the last 30 days (2 or more).',D.hot,`<span class="flame" aria-hidden="true"></span>`)}
   ${lb('Seeing deer','Current run of logged hunts with deer seen (3 or more).',D.seeing)}</div></section>
  <section class="sec"><div class="sech"><h2>Leaderboards</h2></div><div class="grid2">
   ${lb('Most kills','',D.mostKills)}${lb('Most bucks','',D.mostBucks)}
   ${lb('Average antler points','Per buck, hunters with 2+ bucks.',D.avgPts)}
   ${lb('Kills per hunt','Kills ÷ hunts logged in BuckBase, 5+ hunts. Only counts hunts that were logged.',D.rate)}
   ${lb('Deer seen per hunt','Average deer seen on logged hunts, 5+ hunts.',D.seenRate)}
   ${lb('Most dedicated','Most hunts logged.',D.ironman)}
   ${lb('Rookie of the year','Joined in the last two seasons.',D.rook)}</div></section>
  <p class="sm mut" style="margin-top:14px">Rankings use what's logged in BuckBase. Hunts from before the camp started logging don't count toward per-hunt rates.</p>`);
}
function vFamilies(){
  const c=camp();const G=famGroups(c);
  return shell('families',`${head('Families',`${c.families.length} families · ${c.members.length} members`,'fame','Hall of Fame')}
   ${can(c,'admin')?`<div class="row"><button class="btn cu" data-act="editFamily" data-id="">${I.plus}Add family</button><button class="btn" data-act="invite">${I.chat}Invite someone</button></div>`:''}
   ${G.map(({f,ms})=>{const ks=allKills(c).filter(r=>ms.some(m=>m.name===r.hunter));
     return `<section class="sec famsec" style="--fc:${f.color}"><div class="sech"><h2><i class="fdot big" style="background:${f.color}"></i>${esc(f.name)}</h2>${f.id&&can(c,'admin')?`<button class="btn ghost" data-act="editFamily" data-id="${esc(f.id)}">Edit</button>`:''}</div>
      <p class="sm mut">${ms.length} member${ms.length===1?'':'s'} · ${ks.length} kills all time · since ${esc(String(Math.min(...ms.map(m=>+(m.since||'9999').slice(0,4)))))}</p>
      <div class="mgrid" style="margin-top:10px">${ms.map((m,i)=>memberCard(c,m,i)).join('')}</div></section>`}).join('')}`);
}
function memberCard(c,m,i){
  const cy=seasonYearOf(ymdOf(now(),c.tz));const age=Math.max(1,cy-(c.founded||cy)+1);const st=memberStats(c,m);const frac=Math.min(1,st.seasons/age);const col=famColor(c,m.name);
  return `<button class="mcard" data-act="member" data-id="${esc(m.id)}" style="animation-delay:${Math.min(i,10)*45}ms"><span class="av"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="29" fill="none" stroke="var(--line)" stroke-width="4"/><circle class="arc" cx="32" cy="32" r="29" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round" pathLength="100" style="stroke-dasharray:${(frac*100).toFixed(1)} 100"/></svg><b>${esc(initials(m.name))}</b></span>
   <span><b class="mn">${esc(m.name)}</b><span class="sm mut">${esc(m.role)}${m.note?' · '+esc(m.note):''}</span><span class="sm">Since ${esc(fmtr('UTC',{month:'short',year:'numeric'}).format(new Date(m.since+'T12:00Z')))} · ${st.seasons} season${st.seasons>1?'s':''}</span>
   <span class="sm"><b>${st.ks.length}</b> kill${st.ks.length===1?'':'s'}${st.best&&st.best.pts?` · best ${st.best.pts} pt`:''}</span></span></button>`;
}

/* ---------- Wanted board ---------- */
function wSightings(c,w){
  const cam=w.buckId?c.records.filter(r=>r.kind==='camera'&&r.buckId===w.buckId).map(r=>({id:r.id,t:r.t,standId:r.standId,by:'camera',note:(c.cameras.find(k=>k.id===r.cameraId)||{}).name||'Camera',cam:true})):[];
  return [...(w.sightings||[]),...cam].sort((a,b)=>b.t-a.t);
}
/* Rack drawing with exactly the buck's point count: per side = main-beam tip + brow tine + tines.
   Odd counts put the extra point on his right side (viewer's left). Unknown count → plain outline with "?". */
function antlerArt(pts,seed=1){
  const known=+pts>0;const n=known?Math.max(2,Math.min(24,Math.round(+pts))):8;const r=rng(seed);
  const sides=[Math.ceil(n/2),Math.floor(n/2)];let beams='',tines='',tips='';
  const B=(P0,P1,P2,t)=>[(1-t)**2*P0[0]+2*(1-t)*t*P1[0]+t*t*P2[0],(1-t)**2*P0[1]+2*(1-t)*t*P1[1]+t*t*P2[1]];
  [-1,1].forEach((sg,si)=>{const k=sides[si];const bx=150+sg*16;const spread=1+(r()-.5)*.08;
    const P0=[bx,150],P1=[bx+sg*112*spread,158],P2=[bx+sg*92,30];
    beams+=`<path d="M${P0} Q${P1} ${P2}"/>`;tips+=`<circle cx="${P2[0]}" cy="${P2[1]}" r="5"/>`;
    let left=k-1;// beam tip counted
    const tine=(t,L,lean)=>{const [x,y]=B(P0,P1,P2,t);const e=[x+sg*lean*L,y-L];tines+=`<path d="M${x.toFixed(1)} ${y.toFixed(1)} Q${(x+sg*lean*L*.2).toFixed(1)} ${(y-L*.6).toFixed(1)} ${e[0].toFixed(1)} ${e[1].toFixed(1)}"/>`;tips+=`<circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="5"/>`};
    if(left>0&&k>=3){tine(.07,22,-.25);left--}
    const tAt=fx=>{let lo=0,hi=.85;const X=t=>Math.abs(B(P0,P1,P2,t)[0]-bx);const tx=X(.85)*fx;for(let i=0;i<30;i++){const m=(lo+hi)/2;if(X(m)<tx)lo=m;else hi=m}return lo};
    for(let j=0;j<left;j++){const fx=.3+.55*(left===1?.5:j/(left-1));tine(tAt(fx),56-14*(j/Math.max(1,left-1))+(r()-.5)*5,-.05)}});
  const skull=`<path d="M128 150 C126 168 140 194 150 196 C160 194 174 168 172 150 C166 142 134 142 128 150Z" fill="currentColor" opacity=".9"/><path d="M128 152 L104 146 L120 160Z M172 152 L196 146 L180 160Z" fill="currentColor" opacity=".7"/>`;
  return `<svg viewBox="0 0 300 205" role="img" aria-label="${known?n+'-point rack':'Rack, points not known'}"><g fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${beams}${tines}</g>
   <g fill="var(--cu)" opacity="${known?1:0}">${tips}</g>${skull}
   ${known?`<text x="150" y="128" text-anchor="middle" font-size="22" font-weight="800" fill="currentColor">${n}</text>`:`<text x="150" y="128" text-anchor="middle" font-size="30" font-weight="800" fill="currentColor">?</text>`}</svg>`;
}
function wPoster(c,w,i){
  const ss=wSightings(c,w);const last=ss[0];const harv=w.status==='Harvested';
  return `<a class="poster ${harv?'harv':''} ${w.status==='Pass'?'pass':''}" href="#wanted-${esc(w.id)}" style="--rot:${[-1.6,1.2,-.6,1.8,-1.1][i%5]}deg;animation-delay:${i*90}ms">
   <span class="pin" aria-hidden="true"></span><div class="ptop">${w.status==='Pass'?'Let him walk':harv?'Taken':'Wanted'}</div>
   <div class="pph">${w.photos?.[0]?`<img data-photo="${esc(w.photos[0])}" alt="${esc(w.name)}">`:antlerArt(w.pts,hashStr(w.id))}</div>
   <div class="pname">“${esc(w.name)}”</div><div class="pdesc">${w.pts?w.pts+' pt':''}${w.age?' · ~'+esc(w.age)+' yrs':''}</div>
   <div class="pinfo">${harv?`Taken by ${esc(w.killedBy||'—')}${w.killedOn?' · '+esc(fDay(ymdDate(c,w.killedOn),c.tz)):''}`:last?`Last seen ${esc(fAgo(last.t))} · ${esc(standName(c,last.standId)||'—')}`:'No sightings yet'}</div>
   <div class="pfoot">${ss.length} sighting${ss.length===1?'':'s'} · ${esc(w.rule||'')}</div>
   ${harv?'<span class="stamp">Harvested</span>':''}</a>`;
}
function vWanted(){
  const c=camp();const ws=[...(c.wanted||[])].sort((a,b)=>({Wanted:0,Pass:1,Harvested:2}[a.status]-{Wanted:0,Pass:1,Harvested:2}[b.status]));
  return shell('wanted',`${head('Wanted board','Name the deer you\'re after, post photos, and log every time someone sees him.')}
   <button class="btn big cu" data-act="editWanted" data-id="">${I.plus}Post a deer</button>
   <div class="board">${ws.map((w,i)=>wPoster(c,w,i)).join('')||'<div class="empty">Nothing posted yet.</div>'}</div>`);
}
function wMap(c,ss){
  const cnt={};ss.forEach(x=>cnt[x.standId]=(cnt[x.standId]||0)+1);const mx=Math.max(1,...Object.values(cnt));
  let creek='';for(let x=0;x<=1000;x+=25)creek+=(x?'L':'M')+x+' '+creekY(x).toFixed(0)+' ';
  return `<svg viewBox="0 0 1000 640" role="img" aria-label="Where he has been seen (schematic)"><rect width="1000" height="640" fill="var(--surf)"/>
   <path d="${creek}" fill="none" stroke="var(--water)" stroke-width="10" opacity=".35"/>
   ${c.stands.map(s=>`<circle cx="${s.x}" cy="${s.y}" r="5" fill="var(--line2)"/>`).join('')}
   ${Object.entries(cnt).map(([id,n],i)=>{const s=standById(c,id);if(!s)return '';const r=16+26*n/mx;return `<g><circle class="ping" cx="${s.x}" cy="${s.y}" r="${r}" style="animation-delay:${i*.4}s"/><circle cx="${s.x}" cy="${s.y}" r="${r}" fill="var(--cu)" opacity=".85"/><text x="${s.x}" y="${s.y+7}" text-anchor="middle" font-size="20" font-weight="800" fill="#fff">${n}</text><text x="${s.x}" y="${s.y+r+22}" text-anchor="middle" font-size="18" font-weight="700" fill="var(--ink)">${esc(s.name)}</text></g>`}).join('')}</svg>`;
}
function vWantedOne(id){
  const c=camp();const w=(c.wanted||[]).find(x=>x.id===id);if(!w)return shell('wanted',head('Poster not found','','wanted','Wanted board'));
  const ss=wSightings(c,w);const hrs=Array(24).fill(0);ss.forEach(x=>hrs[localHour(x.t,c.tz)]++);const hm=Math.max(1,...hrs);
  const wd=Array(7).fill(0);ss.forEach(x=>wd[weekdayOf(x.t,c.tz)]++);
  const pat=c.wanted&&w.buckId?buckPatterns(c).find(p=>p.id===w.buckId):null;
  return shell('wanted',`${head(`“${w.name}”`,`${w.pts?w.pts+' pt':''}${w.age?' · about '+esc(w.age)+' years old':''} · posted by ${esc(w.postedBy)} ${esc(fAgo(w.created))}`,'wanted','Wanted board')}
   <div class="row">${w.status==='Harvested'?stat('ok',`Taken by ${w.killedBy||'—'}`):w.status==='Pass'?stat('warn','Let him walk'):stat('bad','Wanted')}<span class="sm mut">${esc(w.rule||'')}</span></div>
   <div class="grid2" style="margin-top:14px"><div>
     <div class="photos wph">${(w.photos||[]).map(pid=>`<div class="ph"><img data-photo="${esc(pid)}" alt="${esc(w.name)}"></div>`).join('')||`<div class="ph pposter">${antlerArt(w.pts,hashStr(w.id))}</div>`}</div>
     <label for="wp" class="btn" style="margin-top:10px;width:100%">${I.photo} Add photos</label><input id="wp" type="file" accept="image/*" multiple class="sr" data-act="wantedPhotos" data-id="${esc(w.id)}">
     <p style="margin-top:12px">${esc(w.desc||'')}</p></div>
    <div class="card"><div class="row sp"><h3>Where he's been</h3><span class="sm mut">schematic</span></div><div class="wmap">${wMap(c,ss)}</div></div></div>
   <div class="row" style="margin-top:14px"><button class="btn big cu" data-act="addSighting" data-id="${esc(w.id)}" style="flex:1 1 220px">${I.eye}I saw him</button>
    ${w.status!=='Harvested'?`<button class="btn big" data-act="wantedKill" data-id="${esc(w.id)}" style="flex:1 1 220px">${I.target}He's down</button>`:''}<button class="btn" data-act="editWanted" data-id="${esc(w.id)}">${I.edit}Edit poster</button><button class="btn danger" data-act="delWanted" data-id="${esc(w.id)}">Take poster down</button></div>
   <section class="sec"><div class="sech"><h2>When he moves</h2><span class="sm mut">${ss.length} sightings</span></div>
    <div class="hours" style="height:90px">${hrs.map((v,h)=>`<i style="height:${100*v/hm}%;${v?'background:var(--cu)':''}" title="${h}:00 — ${v}"></i>`).join('')}</div>
    <div class="hlab">${hrs.map((_,h)=>`<span>${h%6===0?(h===0?'12a':h===12?'12p':h>12?h-12+'p':h+'a'):''}</span>`).join('')}</div>
    <div class="row" style="margin-top:10px">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((d,i)=>`<span class="wdc ${wd[i]?'on':''}">${d}${wd[i]?` <b>${wd[i]}</b>`:''}</span>`).join('')}</div>
    ${pat&&pat.rep?`<p style="margin-top:10px">${stat(pat.level==='established'?'ok':'warn',pat.level==='established'?'Pattern':'Possible pattern')} ${pat.rep.length} camera photos on ${esc(fDay(pat.rep[0].t,c.tz).split(',')[0])}s around ${esc(fTime(pat.rep[0].t,c.tz))}.</p>`:''}
    <p class="sm mut" style="margin-top:6px">${w.buckId?'Camera photos tagged with this buck are added automatically. ':''}Sightings are members' calls — the same deer can't be confirmed from every photo.</p></section>
   <section class="sec"><div class="sech"><h2>Sightings</h2></div><ol class="tl">${ss.map(x=>`<li class="${x.cam?'join':'rk'}"><span class="tld">${esc(fDay(x.t,c.tz).replace(/^\w+, /,''))}</span><div><b>${esc(standName(c,x.standId)||'Unknown')}</b> <span class="sm mut">${esc(fTime(x.t,c.tz))}</span><div class="sm">${x.cam?'':esc(x.by)+(x.note?' — ':'')}${esc(x.note||'')}</div></div></li>`).join('')||'<p class="mut">No sightings yet.</p>'}</ol></section>`);
}
function wantedDialog(c,w){
  const isNew=!w;w=w||{name:'',desc:'',pts:'',age:'',rule:'Shooter — any adult member',status:'Wanted',photos:[],sightings:[]};
  openDialog(isNew?'Post a deer':'Edit poster',`${fld('name','Give him a name',w.name,'text','required maxlength="40" placeholder="e.g. Split Brow"')}
   ${fld('desc','What does he look like?',w.desc,'text','placeholder="Rack, body, anything that sets him apart"')}
   <div class="f2"><div>${fld('pts','Points (best guess)',w.pts??'','number','min="0" max="30" inputmode="numeric"')}</div><div>${fld('age','Age (best guess)',w.age,'text','placeholder="4½"')}</div></div>
   ${sel('rule','Camp rule for him',['Shooter — any adult member','Kids only','Let him walk — next season','Trophy — first come','Cull buck'],w.rule)}
   ${sel('status','Status',[['Wanted','Wanted'],['Pass','Let him walk'],['Harvested','Harvested']],w.status)}
   <label for="i_photos">${I.photo} Photos</label><input id="i_photos" type="file" accept="image/*" multiple>
   ${isNew?`<h3 style="margin-top:16px">First sighting (optional)</h3>${sel('st','Where',[['','—'],...c.stands.map(s=>[s.id,s.name])],'')}${fld('when','When','','datetime-local')}`:''}`,
   {submit:isNew?'Post it':'Save',extra:!isNew?`<button type="button" class="btn danger" data-act="delWanted" data-id="${esc(w.id)}" style="margin-top:18px;width:100%">Take poster down</button>`:'',onSubmit:v=>{
     if(!v.name.trim())throw Error('Give him a name.');
     const files=[...($('#i_photos').files||[])];const ids=files.map(()=>newId('ph'));
     const o={name:v.name.trim(),desc:v.desc,pts:v.pts?+v.pts:null,age:v.age,rule:v.rule,status:v.status};
     if(isNew){w={...o,id:newId('w'),photos:ids,sightings:[],postedBy:c.me,created:now(),src:'user'};
       if(v.st&&v.when){const[d,tm]=v.when.split('T');w.sightings.push({id:newId('ws'),t:atLocal(d,tm,c.tz),standId:v.st,by:c.me,note:'',src:'user'})}
       c.wanted.unshift(w);location.hash='wanted-'+w.id;setTimeout(()=>burst(),200)}
     else{Object.assign(w,o,{photos:[...(w.photos||[]),...ids],edited:true})}
     storePhotos(files,ids);toast(isNew?'Posted to the board':'Saved');
   }});
}
function sightingDialog(c,w){
  const t=fmtr(c.tz,{year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).replace(/(\d+)\/(\d+)\/(\d+)/,'$3-$1-$2')+'T'+fmtr(c.tz,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
  openDialog(`Saw “${w.name}”`,`${sel('st','Where',c.stands.map(s=>[s.id,s.name]).sort((a,b)=>a[1].localeCompare(b[1])),(wSightings(c,w)[0]||{}).standId||c.stands[0]?.id)}
   ${fld('when','When',t,'datetime-local','required')}${sel('by','Who saw him',c.members.map(m=>[m.name,m.name]),c.me)}
   ${fld('note','What was he doing?','','text','placeholder="Chasing does, 80 yd, headed north"')}
   <label for="i_photos">${I.photo} Photo (optional)</label><input id="i_photos" type="file" accept="image/*" multiple>`,
   {submit:'Add sighting',onSubmit:v=>{const[d,tm]=v.when.split('T');const ts=atLocal(d,tm,c.tz);if(ts>now()+HOUR)throw Error('That time is in the future.');
     const files=[...($('#i_photos').files||[])];const ids=files.map(()=>newId('ph'));
     w.sightings=w.sightings||[];w.sightings.push({id:newId('ws'),t:ts,standId:v.st,by:v.by,note:v.note,photos:ids,src:'user'});w.photos=[...(w.photos||[]),...ids];w.edited=true;
     storePhotos(files,ids);toast('Sighting added');}});
}

/* ================= v0.9: Google Maps import, real property map, Tactacam ================= */
const hasGeo=c=>!!(c.geo&&((c.geo.polys||[]).length||(c.geo.points||[]).length||c.stands.some(s=>s.lat!=null)));
const campPt=c=>(c.geo&&(c.geo.points||[]).find(p=>p.kind==='camp'))||null;
function standLL(s){if(s.lat!=null)return {lat:s.lat,lng:s.lng};const ll=s.coords&&coordsOf(s.coords);return ll}
function syncStandXY(c){
  if(!hasGeo(c))return;const pr=projector(c.geo,c.stands,1000,640);if(!pr)return;
  c.stands.forEach(s=>{if(s.lat!=null){const[x,y]=pr.P(s.lng,s.lat);s.x=Math.round(x);s.y=Math.round(y)}});
}
let IMP=null; // import session

function importDialog(c){
  openDialog('Bring in your Google Earth map',`
   <ol class="steps">
    <li><b>Google Earth (earth.google.com) on a computer:</b> on the home screen, find your project → the ⋮ menu on the right → <b>Export as KML file</b>. Inside an open project it's <b>File → Export as KML file</b>.</li>
    <li><b>Google Earth Pro (desktop):</b> right-click the folder with your stands under My Places → <b>Save Place As…</b> → KMZ.</li>
    <li><b>Google My Maps:</b> ⋮ menu next to the map name → <b>Export to KML/KMZ</b>.</li>
    <li>Pick that file below (KML, KMZ, GPX, GeoJSON and CSV all work) — or paste pins with their coordinates.</li></ol>
   <label for="gf">Map file</label><input id="gf" type="file" accept=".kmz,.kml,.gpx,.geojson,.json,.csv">
   <label for="gp">Or paste pins, one per line</label><textarea id="gp" rows="5" placeholder="Big Oak, 30.78123, -91.37654&#10;Pipeline, https://www.google.com/maps/place/…@30.7801,-91.3712,17z"></textarea>
   <p class="hint">Short links (maps.app.goo.gl) can't be read here — open the pin in Google Maps, tap the coordinates to copy them, and paste those.</p>
   <p class="hint">Everything stays on this device. Nothing is sent to Google or anyone else.</p>`,
   {submit:'Read it',onSubmit:()=>{
     const f=$('#gf').files[0],paste=$('#gp').value.trim();if(!f&&!paste)throw Error('Choose a file or paste some pins.');
     (async()=>{try{let g=emptyGeo();if(f)g=await parseGeoFile(f);const bad=[];
       if(paste)paste.split(/\n+/).forEach((line,i)=>{const ll=parseLatLng(line)||coordsOf(line);if(!ll){bad.push(i+1);return}
         const name=line.replace(/https?:\/\/\S+/g,'').replace(/\(?-?\d{1,3}\.\d+\s*,\s*-?\d{1,3}\.\d+\)?/,'').replace(/[,:;–\-\s]+$/,'').replace(/^[,:;\s]+/,'').trim()||`Pin ${i+1}`;g.points.push({name,desc:'',folder:'',...ll})});
       if(!g.points.length&&!g.polys.length&&!g.lines.length)throw Error('Nothing with a location was found.'+(bad.length?` Lines ${bad.join(', ')} had no coordinates.`:''));
       IMP={g,bad};dlg.close();importPreview(c)}catch(err){openDialog('Couldn\'t read that',`<p style="margin-top:12px">${esc(err.message)}</p>`)}})();
     return false;}});
}
function matchStand(c,name){const n=name.toLowerCase().replace(/\b(stand|blind|box|ladder)\b/g,'').replace(/[^a-z0-9]/g,'');return c.stands.find(s=>s.name.toLowerCase().replace(/\b(stand|blind|box|ladder)\b/g,'').replace(/[^a-z0-9]/g,'')===n)}
function importPreview(c){
  const g=IMP.g;g.points.forEach(p=>{p.kind=p.kind||guessKind(p);p.match=p.match??(p.kind==='stand'?(matchStand(c,p.name)?.id||'new'):'')});g.lines.forEach(l=>l.kind=l.kind||guessLine(l));
  const K=[['stand','Stand'],['camera','Camera'],['feeder','Feeder'],['camp','Camp / cabin'],['gate','Gate'],['parking','Parking'],['crossing','Creek crossing'],['plot','Food plot'],['other','Other'],['skip','Skip']];
  const nS=g.points.filter(p=>p.kind==='stand').length;
  openDialog('Check what we found',`
   <div class="stats" style="margin-top:12px"><div class="card"><div class="num n2">${g.points.length}</div><div class="sm mut">pins</div></div><div class="card"><div class="num n2">${g.polys.length}</div><div class="sm mut">boundaries</div></div><div class="card"><div class="num n2">${g.lines.length}</div><div class="sm mut">lines</div></div></div>
   ${IMP.bad&&IMP.bad.length?`<p class="hint" style="color:var(--warn)">Skipped pasted lines ${IMP.bad.join(', ')} — no coordinates.</p>`:''}
   <div class="mapbox" style="margin-top:12px">${geoMapSvg({...c,geo:{polys:g.polys,lines:g.lines,points:g.points.filter(p=>p.kind!=='stand')},stands:g.points.filter(p=>p.kind==='stand').map((p,i)=>({id:'i'+i,name:p.name,tier:'B',lat:p.lat,lng:p.lng}))},{labels:true,W:Math.min(560,innerWidth-60)})}</div>
   ${g.lines.length?`<h3 style="margin-top:16px">Lines</h3>${g.lines.map((l,i)=>`<div class="improw"><span class="grow"><b>${esc(l.name)}</b><span class="sm mut">${esc(l.folder)}</span></span><select data-imp-line="${i}" aria-label="What is ${esc(l.name)}">${[['creek','Creek / water'],['road','Road'],['trail','Trail / walk-in'],['skip','Skip']].map(([k,t])=>`<option value="${k}" ${l.kind===k?'selected':''}>${t}</option>`).join('')}</select></div>`).join('')}`:''}
   <h3 style="margin-top:16px">Pins</h3><p class="hint" style="margin-top:0">Stands are matched to ones you already have by name. Fix anything that's wrong.</p>
   ${g.points.map((p,i)=>`<div class="improw"><span class="grow"><b>${esc(p.name)}</b><span class="sm mut">${esc(p.folder)} ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</span></span>
     <select data-imp-kind="${i}" aria-label="What is ${esc(p.name)}">${K.map(([k,t])=>`<option value="${k}" ${p.kind===k?'selected':''}>${t}</option>`).join('')}</select>
     ${p.kind==='stand'?`<select data-imp-match="${i}" aria-label="Match ${esc(p.name)}"><option value="new" ${p.match==='new'?'selected':''}>New stand</option>${c.stands.map(s=>`<option value="${esc(s.id)}" ${p.match===s.id?'selected':''}>Update: ${esc(s.name)}</option>`).join('')}</select>`:''}</div>`).join('')}
   <h3 style="margin-top:16px">Options</h3>
   ${c.demo?`<label class="check"><input type="checkbox" id="impRm" ${nS>=5?'checked':''}>Remove sample stands that aren't in this file</label>`:''}
   <label class="check"><input type="checkbox" id="impSun" checked>Use the property's location for sunrise, sunset and legal light</label>`,
   {submit:`Import ${nS} stand${nS===1?'':'s'}`,onSubmit:()=>{applyImport(c,{rm:$('#impRm')?.checked,sun:$('#impSun').checked,x:false});return false}});
}
function applyImport(c,o){
  const g=IMP.g;
  const typeGuess=n=>/box/i.test(n)?'Box blind':/ladder/i.test(n)?'Ladder':/lock|hang/i.test(n)?'Lock-on':/ground|pop/i.test(n)?'Ground blind':/tripod|tower/i.test(n)?'Tripod':'Box blind';
  const keep=new Set();let added=0,updated=0;
  for(const p of g.points.filter(p=>p.kind==='stand')){
    const coords=`${p.lat.toFixed(6)}, ${p.lng.toFixed(6)}`;
    if(p.match&&p.match!=='new'){const s=standById(c,p.match);if(s){Object.assign(s,{lat:p.lat,lng:p.lng,coords,edited:true});keep.add(s.id);updated++;continue}}
    const s={id:newId('s'),name:p.name,tier:'Unrated',type:typeGuess(p.name),wind:Object.fromEntries(DIRS.map(d=>[d,0])),travel:0,lat:p.lat,lng:p.lng,coords,crossing:false,route:'',link:'',feederId:null,cameraId:null,plotId:null,notes:p.desc||'',condition:'Good',x:500,y:320,src:'user',needsWind:true};
    c.stands.push(s);keep.add(s.id);added++;
  }
  if(o.rm){const gone=c.stands.filter(s=>!keep.has(s.id)&&s.src==='demo').map(s=>s.id);c.stands=c.stands.filter(s=>!gone.includes(s.id));
    [c.feeders,c.cameras,c.plots].forEach(a=>a.forEach(x=>{if(gone.includes(x.standId))x.standId=null}));c.shortlist=c.shortlist.filter(id=>!gone.includes(id))}
  const old=c.geo||{polys:[],lines:[],points:[]};
  const nl=g.lines.filter(l=>l.kind!=='skip').map(l=>({name:l.name,kind:l.kind,pts:l.pts,src:l.water&&!l.color?'usgs':'file'}));
  const np=g.points.filter(p=>!['stand','skip'].includes(p.kind)).map(p=>({name:p.name,kind:p.kind,lat:p.lat,lng:p.lng}));
  c.geo={polys:g.polys.length?g.polys:(old.polys||[]),
    lines:[...(old.lines||[]).filter(l=>!nl.some(x=>x.name===l.name&&x.src===l.src)),...nl],
    points:[...(old.points||[]).filter(p=>!np.some(x=>x.name===p.name)),...np],at:now()};
  // cameras from pins → nearest stand within ~200 m
  const near=p=>{let b=null,bd=1e9;c.stands.filter(s=>s.lat!=null).forEach(s=>{const d=distMi(p,s);if(d<bd){bd=d;b=s}});return bd<.125?b:null};
  for(const p of g.points.filter(p=>p.kind==='camera')){let k=c.cameras.find(x=>x.name.toLowerCase()===p.name.toLowerCase());const st=near(p);
    if(!k){k={id:newId('c'),name:p.name,model:'Tactacam Reveal',standId:st?.id||null,battery:null,signal:null,lastSync:null,uptimeDays14:null,status:'Not connected',src:'user'};c.cameras.push(k)}
    Object.assign(k,{lat:p.lat,lng:p.lng});if(st&&!k.standId){k.standId=st.id;st.cameraId=st.cameraId||k.id}}
  const cp=campPt(c);
  if(o.x&&cp)c.stands.filter(s=>s.lat!=null).forEach(s=>{s.crossing=false});
  if(cp)c.stands.filter(s=>s.lat!=null&&(!s.travel||s.src==='user')).forEach(s=>{s.distMi=+distMi(cp,s).toFixed(2)});
  if(o.sun){const ctr=geoCenter({polys:g.polys,points:g.points});if(ctr){c.lat=+ctr.lat.toFixed(4);c.lon=+ctr.lng.toFixed(4)}}
  syncStandXY(c);IMP=null;c.fc=null;save();dlg.close();if(location.hash==='#setup'){UI.setupStep='winds'}else location.hash='map';render();loadForecast(c,true);setTimeout(()=>burst(),200);
  toast(`${added} stand${added===1?'':'s'} added, ${updated} updated${added?' — rate their winds next':''}`);
}

/* ---------- Tactacam photo import ---------- */
let TAC=null;
function tacDialog(c){
  openDialog('Import Tactacam photos',`
   <ol class="steps"><li>In the <b>Tactacam REVEAL</b> app, open the photos you want and save them to your phone (or select several and share → Save).</li><li>Pick the camera they came from, then choose the photos here.</li><li>Tag each one — buck, doe, hog… — and save.</li></ol>
   ${sel('cam','Camera',c.cameras.map(k=>[k.id,k.name]),c.cameras[0]?.id)}
   <label for="tf">Photos</label><input id="tf" type="file" accept="image/*" multiple>
   <p class="hint">BuckBase reads the time a photo was taken when the file still has it. If the time can't be read, you'll be asked to type it from the stamp on the photo.</p>`,
   {submit:'Next',onSubmit:v=>{const files=[...$('#tf').files];if(!v.cam)throw Error('Add a camera first.');if(!files.length)throw Error('Choose some photos.');
     (async()=>{const items=[];for(const f of files.slice(0,60)){const ex=await readExif(f);items.push({f,ex,url:URL.createObjectURL(f),local:ex.local||'',species:'',sex:'',count:1,wanted:''})}
       TAC={cam:v.cam,items,more:files.length>60};dlg.close();tacTag(c)})();return false}});
}
function tacTag(c){
  const cam=c.cameras.find(k=>k.id===TAC.cam);const sp=[...new Set([...(c.species||[]).filter(x=>x!=='Buck'&&x!=='Doe'),'Other'])];
  openDialog(`Tag ${TAC.items.length} photo${TAC.items.length>1?'s':''} · ${cam.name}`,`
   ${TAC.more?`<p class="hint" style="color:var(--warn)">Only the first 60 photos were loaded — import the rest in another batch.</p>`:''}
   <div class="tagall row" style="margin:12px 0"><span class="sm mut">Tag all as:</span>${['Buck','Doe','Nothing'].map(t=>`<button type="button" class="btn" data-act="tacAll" data-t="${t}">${t}</button>`).join('')}</div>
   ${TAC.items.map((it,i)=>`<div class="tacrow" id="tac${i}"><img src="${it.url}" alt="Trail camera photo ${i+1}">
     <div><label for="tt${i}" style="margin-top:0">Taken ${it.ex.local?'<span class="chip s-ok">from photo</span>':'<span class="chip s-warn">type it from the stamp</span>'}</label><input id="tt${i}" type="datetime-local" value="${esc(it.local)}" data-tac="${i}" data-k="local">
      <div class="chips tacsp" style="margin-top:8px">${['Buck','Doe',...sp,'Nothing'].map(k=>`<label><input type="radio" name="sp${i}" value="${esc(k)}" data-tac="${i}" data-k="species" ${it.species===k?'checked':''}>${esc(k)}</label>`).join('')}</div>
      <div class="row" style="margin-top:8px"><label for="tc${i}" style="margin:0">How many</label><input id="tc${i}" type="number" min="1" max="30" value="${it.count}" data-tac="${i}" data-k="count" style="width:80px">
      ${(c.wanted||[]).some(w=>w.status==='Wanted')?`<select data-tac="${i}" data-k="wanted" aria-label="Wanted deer" style="flex:1 1 160px"><option value="">Not a Wanted deer</option>${c.wanted.filter(w=>w.status!=='Harvested').map(w=>`<option value="${esc(w.id)}" ${it.wanted===w.id?'selected':''}>It's “${esc(w.name)}”</option>`).join('')}</select>`:''}</div>
      ${it.ex.gps?`<p class="hint">Photo has GPS: ${it.ex.gps.lat.toFixed(5)}, ${it.ex.gps.lng.toFixed(5)}</p>`:''}</div></div>`).join('')}`,
   {submit:'Save tagged photos',onSubmit:()=>{
     const ready=TAC.items.filter(it=>it.species&&it.species!=='Nothing');
     if(!TAC.items.some(it=>it.species))throw Error('Tag at least one photo.');
     const noTime=ready.find(it=>!it.local);if(noTime)throw Error('Some tagged photos need the time from their stamp.');
     const files=[],ids=[];
     for(const it of ready){const[d,tm]=it.local.split('T');const pid=newId('ph');files.push(it.f);ids.push(pid);
       const w=c.wanted.find(x=>x.id===it.wanted);if(w&&!w.buckId){w.buckId='W-'+w.id;w.edited=true}
       const deer=it.species==='Buck'||it.species==='Doe';
       c.records.push({id:newId('r'),kind:'camera',cameraId:cam.id,standId:cam.standId,t:atLocal(d,tm,c.tz),species:deer?'Deer':it.species,sex:deer?it.species:null,count:+it.count||1,photoId:pid,buckId:w?w.buckId:undefined,buckName:w?w.name:undefined,src:'user'})}
     const gps=TAC.items.find(it=>it.ex.gps);if(gps&&cam.lat==null){cam.lat=gps.ex.gps.lat;cam.lng=gps.ex.gps.lng}
     cam.lastPhoto=Math.max(cam.lastPhoto||0,...c.records.filter(r=>r.cameraId===cam.id&&r.src==='user').map(r=>r.t));
     c.records.sort((a,b)=>b.t-a.t);TAC.items.forEach(it=>URL.revokeObjectURL(it.url));TAC=null;storePhotos(files,ids);
     toast(`Saved ${ready.length} detection${ready.length===1?'':'s'}`);
   }});
}
/* Type-to-search stand picker: a text box that suggests stands as you type. */
const camClean=n=>String(n||'').replace(/^\s*z\s+/i,'').replace(/\b(cam|camera)\b/gi,'').trim();
function standSuggest(c,q,n=6){q=String(q||'').trim().toLowerCase();if(!q)return c.stands.slice().sort((a,b)=>a.name.localeCompare(b.name)).slice(0,n);
  return c.stands.map(s=>{const nm=s.name.toLowerCase();const sc=nm.startsWith(q)?3:nm.split(/\s+/).some(w=>w.startsWith(q))?2.5:nm.includes(q)?2:nameScore(q,s.name);return [s,sc]}).filter(x=>x[1]>=.5).sort((a,b)=>b[1]-a[1]||a[0].name.localeCompare(b[0].name)).slice(0,n).map(x=>x[0])}
function bestStandFor(c,camName){const q=camClean(camName);if(!q)return null;let best=null,bs=0;for(const s of c.stands){const sc=nameScore(q,s.name);if(sc>bs){bs=sc;best=s}}return bs>=.75?best:null}
function standPick(c,name,standId,label,ph){const st=standById(c,standId);return `<div class="ta ${st?"set":""}" data-ta>${label?`<label for="ta_${esc(name)}">${label}</label>`:''}
  <input id="ta_${esc(name)}" class="ta-in" type="text" value="${esc(st?st.name:'')}" placeholder="${esc(ph||'Start typing a stand…')}" autocomplete="off" autocapitalize="words" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false">
  <input type="hidden" name="${esc(name)}" value="${esc(standId||'')}"><div class="ta-list" role="listbox" hidden></div></div>`}
function taRender(box,q){const c=camp();const list=box.querySelector('.ta-list');const m=standSuggest(c,q);
  list.innerHTML=m.map((s,i)=>`<button type="button" role="option" class="ta-opt ${i===0?'hi':''}" data-ta-id="${esc(s.id)}">${esc(s.name)}<small>${esc(s.type||'')}</small></button>`).join('')+`<button type="button" class="ta-opt none" data-ta-id="">No stand</button>`;
  list.hidden=false;box.querySelector('.ta-in').setAttribute('aria-expanded','true')}
function taPick(box,id){const c=camp();const st=standById(c,id);box.querySelector('input[type=hidden]').value=id||'';box.querySelector('.ta-in').value=st?st.name:'';box.querySelector('.ta-list').hidden=true;box.querySelector('.ta-in').setAttribute('aria-expanded','false');box.classList.toggle('set',!!st);box.dispatchEvent(new Event('ta-change',{bubbles:true}))}
/* Match every camera to its stand in one screen, with name-based suggestions. */
function camMatchDialog(c){
  const cams=c.cameras.slice().sort((a,b)=>(!!a.standId-!!b.standId)||a.name.localeCompare(b.name));
  openDialog('Match cameras to stands',`<p class="mut" style="margin-top:10px">Type a stand for each camera. We filled in the ones whose names match — check them, then save.</p>
   <div class="cmlist">${cams.map(k=>{const cur=k.standId?standById(c,k.standId):null;const sug=!cur&&bestStandFor(c,k.name);const id=(cur||sug||{}).id||'';
     return `<div class="cmrow"><div class="cmname"><b>${esc(k.name)}</b>${sug?'<span class="pill">Suggested</span>':cur?'':'<span class="pill mut">Not set</span>'}</div>${standPick(c,'cm_'+k.id,id,'','Type a stand…')}</div>`}).join('')}</div>`,
   {submit:'Save all',onSubmit:v=>{let n=0;for(const k of c.cameras){const id=v['cm_'+k.id];if(id===undefined)continue;const nid=id||null;if(k.standId!==nid){k.standId=nid;n++}}
     c.stands.forEach(s=>{const k=c.cameras.find(x=>x.standId===s.id);s.cameraId=k?k.id:(s.cameraId&&c.cameras.find(x=>x.id===s.cameraId&&x.standId===s.id)?s.cameraId:null)});
     applyTacSync();toast(n?`${n} camera${n>1?'s':''} matched`:'No changes')}});
}
function cameraDialog(c,k){
  const isNew=!k;k=k||{name:'',model:'Tactacam Reveal',standId:'',coords:''};
  openDialog(isNew?'Add a camera':'Edit camera',`${fld('name','Camera name',k.name,'text','required placeholder="e.g. Creek Bottom cam"')}
   ${sel('model','Model',['Tactacam Reveal','Tactacam Reveal X','Tactacam Reveal X-Pro','Tactacam Reveal Ultra','Tactacam Reveal SK','Other'],k.model||'Tactacam Reveal')}
   ${standPick(c,'standId',k.standId||(isNew?'':(bestStandFor(c,k.name)||{}).id||''),'Watching which stand')}
   ${fld('ll','Location (paste coordinates or a Google Maps link)',k.lat!=null?`${k.lat}, ${k.lng}`:'')}`,
   {submit:'Save camera',extra:!isNew?`<button type="button" class="btn danger" data-act="delCam" data-id="${esc(k.id)}" style="margin-top:18px;width:100%">Remove camera</button>`:'',onSubmit:v=>{
     if(!v.name.trim())throw Error('Name the camera.');let ll=null;if(v.ll.trim()){ll=parseLatLng(v.ll)||coordsOf(v.ll);if(!ll)throw Error('Couldn\'t find coordinates in that.')}
     const o={name:v.name.trim(),model:v.model,standId:v.standId||null,...(ll||{})};
     if(isNew){k={...o,id:newId('c'),battery:null,signal:null,lastSync:null,uptimeDays14:null,status:'Not connected',src:'user'};c.cameras.push(k)}else Object.assign(k,o);
     c.stands.forEach(s=>{if(s.cameraId===k.id&&s.id!==k.standId)s.cameraId=null});const st=standById(c,k.standId);if(st)st.cameraId=k.id;if(k.revealId)applyTacSync();toast('Camera saved')}});
}

/* ================= v0.10: Tactacam auto-sync (reads data/tactacam/sync.json written by the GitHub Action) ================= */
let TACSYNC=null;
let TACAI=null;
/* Shared tags live in the site's own database (Cloudflare D1, behind Access) so everyone in camp sees the same tags.
   SHARED.ok=false → fall back to tags saved on this device. */
let SHARED={ok:false,tags:{},deer:{},bucks:[],me:null,why:'loading'};
const tacCamp=()=>STORE.camps.find(c=>c.id===STORE.tacCamp)||null;
const TAG_CHOICES=['Buck','Doe','Deer','Fawn','Hog','Turkey','Coyote','Raccoon','People','Other','Nothing'];
const hourIn=(t,tz)=>{try{return +parts(t,tz||"America/Chicago").hour%24}catch(e){return new Date(t).getHours()}};
const takenHour=p=>{const m=/T(\d\d):/.exec(p&&p.taken||'');return m?+m[1]:null};
const isNightH=h=>h<6||h>=18;
function localTag(id){const x=(STORE.tacTags||{})[id];if(!x)return null;
  if(x.labels)return x;const l=x.sex?[x.sex]:x.species==='Untagged'?[]:[x.species];return {labels:l,buck_name:x.buckName||null,points:null,unsure:0,local:1}}
function tagOf(id){return SHARED.ok?(SHARED.tags[id]||null):localTag(id)}
/* "Learning": what your camp answered when the AI said X at this camera, day or night. */
let LEARN={};
function buildLearn(){LEARN={};const add=(k,l)=>{const m=LEARN[k]||(LEARN[k]={n:0,by:{}});m.n++;m.by[l]=(m.by[l]||0)+1};
  for(const t of Object.values(SHARED.ok?SHARED.tags:{})){if(!t.ai_s||!t.labels||!t.labels.length||t.unsure)continue;const l=t.labels.includes('Buck')||t.labels.includes('Doe')||t.labels.includes('Fawn')?'Deer':t.labels[0];
    add(`${t.cam}|${t.ai_s}|${t.night?1:0}`,l);add(`*|${t.ai_s}|${t.night?1:0}`,l)}}
/* Strong: 5+ answers here (or 10+ camp-wide), 80%+ the same → tagged for you.
   Weaker: 4+ answers, 60%+ the same → a best guess you never have to check (it's out of "Check these"). */
function learned(cam,aiS,night){let weak=null;for(const [k,min] of [[`${cam}|${aiS}|${night?1:0}`,5],[`*|${aiS}|${night?1:0}`,10]]){const m=LEARN[k];if(!m||m.n<4)continue;
  const [top,n]=Object.entries(m.by).sort((a,b)=>b[1]-a[1])[0];if(top===aiS)continue;const sh=n/m.n;
  if(m.n>=min&&sh>=.8)return {s:top,n,of:m.n,cam:k[0]!=='*'};if(!weak&&sh>=.6)weak={s:top,n,of:m.n,cam:k[0]!=='*',guess:true}}return weak}
function tagToSpecies(tags){
  const t=(tags||[]).map(x=>String(x).toLowerCase());const has=re=>t.some(x=>re.test(x));
  if(has(/buck/))return ['Buck'];if(has(/\bdoe/))return ['Doe'];if(has(/deer|fawn/))return ['Deer'];
  if(has(/hog|pig|boar|swine/))return ['Hog'];if(has(/turkey/))return ['Turkey'];if(has(/coyote/))return ['Coyote'];
  if(has(/raccoon|coon/))return ['Raccoon'];if(has(/human|person|people|vehicle|truck/))return ['People'];return [];
}
const primaryOf=l=>l.includes('Buck')?['Deer','Buck']:l.includes('Doe')?['Deer','Doe']:l.includes('Deer')||l.includes('Fawn')?['Deer',null]:l.length?[l[0],null]:['Untagged',null];
function wantedIdFor(c,name){if(!name)return null;const w=(c.wanted||[]).find(x=>x.name.toLowerCase()===String(name).toLowerCase());if(!w)return null;if(!w.buckId){w.buckId='W-'+w.id;w.edited=true}return w.buckId}
function applyTacSync(){
  const c=tacCamp();if(!c||!TACSYNC)return;buildLearn();
  for(const sc of TACSYNC.cameras||[]){
    let k=c.cameras.find(x=>x.revealId===sc.id)||c.cameras.find(x=>!x.revealId&&x.name.toLowerCase()===String(sc.name).toLowerCase());
    if(!k){k={id:'c-'+sc.id,name:sc.name,model:'Tactacam Reveal',standId:null,src:'tactacam'};c.cameras.push(k)}
    const stale=sc.hoursSince==null||sc.hoursSince>26;
    Object.assign(k,{revealId:sc.id,battery:sc.battery,signal:sc.signal,signalLabel:sc.signalLabel,sdUsed:sc.sdUsed,lastSync:sc.lastCheckin?Date.parse(sc.lastCheckin):null,
      warnings:sc.warnings||[],status:stale?'Offline':(sc.warnings||[]).length?'Needs attention':'Reporting',uptimeDays14:stale?Math.max(0,14-Math.round((sc.hoursSince||336)/24)):14,synced:true});
  }
  c.records=c.records.filter(r=>r.src!=='tactacam');
  for(const p of TACSYNC.photos||[]){const k=c.cameras.find(x=>x.revealId===p.camId);const t=Date.parse(p.taken);if(!k||isNaN(t))continue;
    const hr=takenHour(p)??hourIn(t,c.tz);const ai=TACAI&&TACAI.photos[p.id]||null,human=tagOf(p.id),dg=SHARED.deer[p.id]||null,night=isNightH(hr);
    let labels,count=1,check=false,lrn=null,deerAI=null,tagged=!!human;
    if(human){labels=human.labels||[];check=!!human.unsure;count=ai&&ai.s!=='Empty'?ai.n||1:1}
    else{const fromCam=tagToSpecies(p.tags);
      if(fromCam.length)labels=fromCam;
      else if(ai){lrn=(ai.u||ai.s==='Animal')?learned(k.name,ai.s,night):null;const s=lrn?lrn.s:ai.s;labels=s==='Empty'?['Nothing']:s==='Animal'?[]:[s];count=ai.n||1;check=!!ai.u&&!lrn;
        if(ai.o)for(const o of Object.keys(ai.o))if(TAG_CHOICES.includes(o)&&!labels.includes(o))labels.push(o);
        // AI "doe" mostly means "didn't see antlers" (especially at night), so only a buck call changes the tag.
        if(labels[0]==='Deer'&&dg){deerAI=dg;if(dg.bucks){labels=['Buck',...labels.slice(1)];if(dg.conf<.7)check=true}}}
      else labels=[]}
    const [species,sex]=primaryOf(labels);const unsure=human&&human.unsure&&!labels.length;
    c.records.push({id:'tac-'+p.id,kind:'camera',cameraId:k.id,standId:k.standId||null,t,species:unsure?'Unsure':species,sex,labels,count,points:human?.points??(deerAI&&deerAI.bucks?deerAI.points:null),
      buckName:human?.buck_name||null,buckId:wantedIdFor(c,human?.buck_name),
      thumb:p.thumb?'data/tactacam/'+p.thumb:null,tags:p.tags||[],wx:p.wx||{},src:'tactacam',revealPhoto:p.id,night,hr,
      ai:!tagged?ai:null,aiRaw:ai,deerAI,learned:lrn,check:check||(!!unsure),tagged,by:human?.by||null})}
  tacContext(c);
  c.records.sort((a,b)=>b.t-a.t);
}
/* Photos from one camera minutes apart are almost always the same animals. If the AI wasn't sure about one
   but the photos around it (same camera, within 20 minutes) are clearly one kind, use that.
   Checked on 1,400 photos the AI was sure about: the neighbours' answer matched 98.9% of the time. */
const COMMON=new Set(['Deer','Hog','Raccoon','Squirrel','Coyote','Turkey','People','Nothing','Opossum','Armadillo','Rabbit','Bobcat','Bird']);
function tacContext(c){
  const by={};for(const r of c.records)if(r.src==='tactacam')(by[r.cameraId]||(by[r.cameraId]=[])).push(r);
  for(const list of Object.values(by)){list.sort((a,b)=>a.t-b.t);
    for(const r of list)if(!r.tagged&&r.ai&&!COMMON.has(r.species)&&r.species!=='Untagged'){r.check=true}
    const sure=x=>!['Untagged','Unsure','Nothing'].includes(x.species)&&(x.tagged||!x.check);
    let lo=0;for(let i=0;i<list.length;i++){const r=list[i];if(r.tagged||!(r.check||r.species==='Untagged'))continue;
      while(list[lo].t<r.t-20*MIN)lo++;const near=[];for(let j=lo;j<list.length&&list[j].t<=r.t+20*MIN;j++)if(j!==i&&sure(list[j]))near.push(list[j]);
      if(!near.length)continue;const w={};let tot=0;for(const x of near){const k=x.species;const wt=x.tagged?3:1;w[k]=(w[k]||0)+wt;tot+=wt}
      const [top,v]=Object.entries(w).sort((a,b)=>b[1]-a[1])[0];if(v/tot<.75)continue;
      r.burst={s:top,n:near.filter(x=>x.species===top).length,human:near.some(x=>x.tagged&&x.species===top)};
      r.labels=[top];r.species=top;r.sex=null;r.check=false;r.learned=null}
    // a buck anywhere in a visit: flag the other deer photos of that visit (antlers are often hidden when the head is down)
    let v=[];const flush=()=>{if(v.some(x=>(x.labels||[]).includes('Buck')))for(const x of v)if(x.species==='Deer'&&!(x.labels||[]).includes('Buck'))x.visitBuck=true;v=[]};
    for(const r of list){if(v.length&&r.t-v[v.length-1].t>15*MIN)flush();v.push(r)}flush()}
}
async function loadShared(){
  try{const r=await fetch('/api/tags',{cache:'no-store',credentials:'same-origin'});
    if(!r.ok){SHARED={...SHARED,ok:false,why:r.status===401?'signin':'off'};return}
    const j=await r.json();SHARED={ok:true,me:j.me,tags:Object.fromEntries(j.tags.map(t=>[t.photo_id,t])),deer:Object.fromEntries((j.deer||[]).map(d=>[d.photo_id,d])),bucks:j.bucks||[],why:''};
    // one-time: copy tags made on this phone before sharing existed
    const loc=STORE.tacTags||{};const todo=Object.keys(loc).filter(id=>!SHARED.tags[id]&&localTag(id).labels.length);
    for(const id of todo.slice(0,200)){const t=localTag(id);await saveTag(id,{labels:t.labels,buck_name:t.buck_name},true)}
    if(todo.length){STORE.tacTags={};save()}
  }catch(e){SHARED={...SHARED,ok:false,why:'off'}}
}
async function loadTacSync(){
  try{const r=await fetch('data/tactacam/sync.json',{cache:'no-cache'});if(!r.ok)return;const j=await r.json();if(!j||!Array.isArray(j.photos))return;
    try{const a=await fetch('data/tactacam/ai.json',{cache:'no-cache'});if(a.ok){const aj=await a.json();TACAI=aj&&aj.photos?aj:null}}catch(e){}
    await loadShared();
    TACSYNC=j;if(!STORE.tacCamp){const own=STORE.camps.find(c=>!c.demo);if(own)STORE.tacCamp=own.id}applyTacSync();render()}catch(e){}
}
/* Save one photo's tag: shared database when available, else this phone. */
async function saveTag(id,t,quiet){
  const c=tacCamp();const p=(TACSYNC?.photos||[]).find(x=>x.id===id);const ai=TACAI&&TACAI.photos[id];const cam=c&&p?c.cameras.find(k=>k.revealId===p.camId):null;
  const body={photo_id:id,labels:t.labels||[],points:t.points??null,buck_name:t.buck_name||null,unsure:t.unsure?1:0,note:t.note||null,ai_s:ai?ai.s:null,cam:cam?cam.name:null,night:p?isNightH(takenHour(p)??12):false};
  if(SHARED.ok){try{const r=await fetch('/api/tags',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(!r.ok)throw Error(r.status);
      if(body.labels.length||body.unsure)SHARED.tags[id]={...body,by:SHARED.me,at:new Date().toISOString()};else delete SHARED.tags[id];
      if(body.buck_name&&!SHARED.bucks.some(b=>b.name.toLowerCase()===body.buck_name.toLowerCase()))SHARED.bucks.push({name:body.buck_name});}
    catch(e){if(!quiet)toast('Couldn’t reach the camp database — saved on this phone');STORE.tacTags=STORE.tacTags||{};STORE.tacTags[id]=body;save()}}
  else{STORE.tacTags=STORE.tacTags||{};STORE.tacTags[id]=body;save()}
  if(!quiet)applyTacSync();
}
function tacLabel(r){
  if(r.species==='Unsure')return 'Not sure';if(r.species==='Nothing')return 'Empty';if(!r.labels||!r.labels.length)return r.ai&&r.ai.s==='Animal'?'Animal?':'Untagged';
  return r.labels.map((l,i)=>l+(l==='Buck'&&r.points?` ${r.points}pt`:'')+(i===0&&r.count>1&&r.labels.length===1?' ×'+r.count:'')).join(' + ')+(r.buckName?` “${r.buckName}”`:'')+(r.visitBuck?' · buck this visit':'');
}
function tacPhotoDialog(c,r){
  const cam=c.cameras.find(k=>k.id===r.cameraId);const st=standById(c,r.standId);
  const T={labels:[...(r.tagged?r.labels:r.labels||[])],points:r.points??null,buck_name:r.buckName||'',unsure:r.species==='Unsure'};UI.tagDraft={id:r.revealPhoto,...T};
  const names=[...new Set([...SHARED.bucks.map(b=>b.name),...(c.wanted||[]).filter(w=>w.status!=='Harvested').map(w=>w.name)])].sort();
  const a=r.aiRaw,d=r.deerAI;
  const aiLine=a?(a.s==='Empty'?'Nothing in the picture':a.s==='Animal'?'An animal — not sure what':a.s+(a.n>1?' ×'+a.n:''))+(d?(d.bucks?` · ${d.bucks} buck${d.bucks>1?'s':''}${d.points?` (~${d.points} pt)`:''}`:' · no antlers seen'):'')+(r.visitBuck?' · a buck was photographed in this same visit':''):'';
  openDialog(`${cam?cam.name:'Camera'} · ${fDT(r.t,c.tz)}`,`
   ${r.thumb?`<img class="tacbig" src="${esc(r.thumb)}" alt="Trail camera photo">`:'<div class="empty">Photo is older than the kept window — details only.</div>'}
   <p class="sm mut" style="margin-top:8px">${st?esc(st.name)+' · ':''}${r.wx&&r.wx.windDir?`wind ${esc(r.wx.windDir)} ${esc(Math.round(r.wx.wind||0))} mph · ${esc(r.wx.temp??'')}° · `:''}${r.wx&&r.wx.moon?esc(r.wx.moon):''}</p>
   ${r.tagged?`<p class="sm" style="margin-top:6px">${SI.ok} Tagged${r.by?` by ${esc(String(r.by).split('@')[0])}`:''}: <b>${esc(tacLabel(r))}</b></p>`:''}
   ${!r.tagged&&a?`<div class="aiguess ${r.check?'chk':''}"><b>${r.burst?'Same visit: '+esc(r.burst.s):r.learned?(r.learned.guess?'Best guess: ':'Your camp says: ')+esc(r.learned.s):'AI says: '+esc(aiLine)}</b><span class="sm">${r.burst?`AI wasn't sure, but ${r.burst.n} photo${r.burst.n>1?'s':''} from this camera within 20 minutes ${r.burst.n>1?'are':'is'} ${esc(r.burst.s.toLowerCase())}${r.burst.human?' (tagged by your camp)':''}`:r.learned?`AI wasn't sure; your camp tagged ${r.learned.n} of ${r.learned.of} like this${r.learned.cam?' at this camera':''} as ${esc(r.learned.s)}`:r.check?'Not sure — please check':'Confident ('+Math.round(((d&&d.conf)||a.c)*100)+'%)'}</span>${r.labels.length?`<button type="button" class="btn cu" data-act="tagOk">Looks right</button>`:''}</div>`:''}
   <label>What's in it? <span class="mut sm">(pick all that apply)</span></label>
   <div class="chips tagchips">${TAG_CHOICES.map(k=>`<button type="button" class="btn ${T.labels.includes(k)?'on':''}" data-act="tagT" data-t="${k}" aria-pressed="${T.labels.includes(k)}">${k==='Nothing'?'Empty':k}</button>`).join('')}
    <button type="button" class="btn ${T.unsure?'on':''}" data-act="tagT" data-t="unsure" aria-pressed="${T.unsure}">Not sure</button></div>
   <div id="buckbox" ${T.labels.includes('Buck')?'':'hidden'}>
    <div class="f2"><div><label for="tpts">Points</label><select id="tpts"><option value="">Don't know</option>${[2,3,4,5,6,7,8,9,10,11,12,13,14].map(n=>`<option value="${n}" ${T.points===n?'selected':''}>${n} point${n>=14?'+':''}</option>`).join('')}</select></div>
    <div><label for="tbn">Which buck?</label><input id="tbn" list="bucknames" value="${esc(T.buck_name)}" placeholder="e.g. King" autocomplete="off" maxlength="40"><datalist id="bucknames">${names.map(n=>`<option value="${esc(n)}">`).join('')}</datalist></div></div>
    <p class="hint">Name a buck once and pick him from the list next time. Names that match a Wanted poster add the photo to that poster.</p></div>
   <p class="hint">${SHARED.ok?'Tags are shared with everyone in camp.':'Tags are saved on this phone. (Shared tags turn on when the site is behind Cloudflare Access.)'}</p>`,
   {submit:'Save tag',extra:'<button type="button" class="btn" data-act="tagNext">Skip</button>',onSubmit:()=>{const D=UI.tagDraft;D.buck_name=($('#tbn')?.value||'').trim();D.points=$('#tpts')&&$('#tpts').value?+$('#tpts').value:null;if(!D.labels.includes('Buck')){D.points=null;D.buck_name=''}
     tacSaveAndNext(c,r,D);return false}});
}
function tacNextAfter(c,r){const f=UI.tacF||'all';const list=c.records.filter(x=>x.src==='tactacam'&&x.thumb&&(f==='all'?!x.tagged&&x.species!=='Nothing':tacMatch(x,f)&&(f==='check'||!x.tagged)));const i=list.findIndex(x=>x.t<r.t);return list[i<0?0:i]&&list[i<0?0:i].id!==r.id?list[i<0?0:i]:null}
async function tacSaveAndNext(c,r,D){const next=tacNextAfter(c,r);dlg.close();await saveTag(r.revealPhoto,D);toast('Tagged: '+(D.unsure&&!D.labels.length?'Not sure':D.labels.join(' + ')||'cleared'));render();
  if(next){const nr=c.records.find(x=>x.id===next.id);if(nr)setTimeout(()=>tacPhotoDialog(c,nr),200)}}
/* Photo gallery with AI tag filters */
const TAC_FILTERS=[['all','All'],['Deer','Deer'],['Buck','Bucks'],['Doe','Does'],['Hog','Hogs'],['Turkey','Turkey'],['People','People'],['other','Other'],['check','Check these'],['guess','Best guesses'],['Untagged','Untagged'],['Nothing','Empty']];
function tacMatch(r,f){const L=r.labels||[];if(f==='all')return r.species!=='Nothing';if(f==='guess')return !!(r.learned&&r.learned.guess&&!r.tagged);if(f==='Buck')return L.includes('Buck');if(f==='check')return r.check&&r.t>now()-14*DAY;if(f==='Deer')return r.species==='Deer';if(f==='other')return !['Deer','Hog','Turkey','People','Nothing','Untagged','Unsure'].includes(r.species)||L.length>1&&!L.every(x=>['Deer','Buck','Doe','Fawn'].includes(x));if(f==='Untagged')return r.species==='Untagged';return L.includes(f)||r.species===f}
function tacGallery(c){
  if(STORE.tacCamp!==c.id||!TACSYNC)return '';
  const all=c.records.filter(r=>r.src==='tactacam'&&r.thumb);const f=UI.tacF||'all';
  const cnt=k=>all.filter(r=>tacMatch(r,k)).length;
  const list=all.filter(r=>tacMatch(r,f));const shown=list.slice(0,UI.tacN||24);
  const tile=r=>`<button class="ph tacph" data-act="tacPhoto" data-id="${esc(r.id)}"><img src="${esc(r.thumb)}" alt="${esc(tacLabel(r))}" loading="lazy">${r.tagged?`<span class="aib ok">✓</span>`:r.ai?`<span class="aib ${r.check?'chk':''}">${r.check?'Check':r.burst?'Visit':r.learned?(r.learned.guess?'Guess':'Camp'):'AI'}</span>`:''}<span class="cnt">${esc(tacLabel(r))} · ${esc(fDay(r.t,c.tz))}</span></button>`;
  const stats=TACAI?`<p class="sm mut" style="margin-top:4px">${Object.keys(TACAI.photos).length.toLocaleString()} of ${all.length.toLocaleString()} photos tagged by AI${Object.keys(TACAI.photos).length<all.length?' — the rest are tagged over the next few runs':''}. Tap any photo to fix a tag.</p>`:'<p class="sm mut" style="margin-top:4px">AI tagging hasn\u2019t run yet. It runs twice a day.</p>';
  return `<section class="sec"><div class="sech"><h2>Camera photos</h2></div>${stats}
   <div class="chips tacchips" role="group" aria-label="Show">${TAC_FILTERS.map(([k,l])=>{const n=cnt(k);return n||k==='all'||k===f?`<button type="button" class="btn ${f===k?'on':''}" data-act="tacF" data-k="${k}" aria-pressed="${f===k}">${l} <small>${n.toLocaleString()}</small></button>`:''}).join('')}</div>
   <div class="photos" style="margin-top:10px">${shown.map(tile).join('')||'<div class="empty">No photos here.</div>'}</div>
   ${list.length>shown.length?`<button class="btn" style="margin-top:10px;width:100%" data-act="tacMore">Show more (${(list.length-shown.length).toLocaleString()} left)</button>`:''}</section>`;
}
function tacSyncCard(c){
  if(!TACSYNC)return `<div class="card import"><div class="row sp nw"><h2>Automatic Tactacam sync</h2>${stat('unk','Not set up')}</div>
    <p class="mut" style="margin-top:6px">Once BuckBase is on GitHub + Cloudflare, a scheduled job can pull every new REVEAL photo, its tags, the weather Tactacam recorded and each camera's battery and signal — no saving photos by hand. Setup steps are in README.md under “Tactacam sync”.</p></div>`;
  const n=TACSYNC.photos.length,un=c&&c.id===STORE.tacCamp?c.records.filter(r=>r.src==='tactacam'&&r.species==='Untagged'&&r.thumb).length:0;
  return `<div class="card import"><div class="row sp nw"><h2>Synced from Tactacam</h2>${stat('ok','Updated '+fAgo(Date.parse(TACSYNC.updated)))}</div>
   <p class="mut" style="margin-top:6px">${n.toLocaleString()} photos from ${TACSYNC.cameras.length} cameras. Your cameras send photos twice a day; they show up here by about 7 AM and 8 PM.</p>
   ${STORE.tacCamp===c.id?(un?`<p style="margin-top:8px"><b>${un.toLocaleString()} photo${un>1?'s':''} waiting for a tag</b>${TACAI?' — the AI is working through them.':' — the AI tags them on its next run.'}</p>`:'')
     :`<button class="btn cu" data-act="tacUseCamp" style="margin-top:10px">Show Tactacam photos in ${esc(c.name)}</button>${tacCamp()?`<p class="hint">Currently showing in ${esc(tacCamp().name)}.</p>`:''}`}</div>`;
}

/* ================= v0.11: live property map (MapLibre), USGS creek finder, line fixing, tracing ================= */
let LM=null,_mlP=null;
function loadMapLibre(){
  if(window.maplibregl)return Promise.resolve();if(_mlP)return _mlP;
  _mlP=new Promise((res,rej)=>{if(!document.querySelector('link[data-ml]')){const l=document.createElement('link');l.rel='stylesheet';l.href='css/maplibre-gl.css';l.dataset.ml='1';document.head.appendChild(l)}
    const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/maplibre-gl/4.7.1/maplibre-gl.min.js';s.onload=()=>res();s.onerror=()=>{_mlP=null;rej(Error('map'))};document.head.appendChild(s)});
  return _mlP;
}
const LM_STYLES=[['topo','Map'],['sat','Satellite']];
function lmAllPts(c){return [...(c.geo.polys||[]).flatMap(p=>p.pts),...(c.geo.points||[]).map(p=>[p.lng,p.lat]),...c.stands.filter(s=>s.lat!=null).map(s=>[s.lng,s.lat]),...(c.geo.lines||[]).filter(l=>l.src!=='usgs').flatMap(l=>l.pts)]}
function lmBounds(c,pad=0){const P=lmAllPts(c);if(!P.length)return null;let w=Math.min(...P.map(p=>p[0])),e=Math.max(...P.map(p=>p[0])),s=Math.min(...P.map(p=>p[1])),n=Math.max(...P.map(p=>p[1]));
  const dx=Math.max(e-w,.002)*pad,dy=Math.max(n-s,.002)*pad;return [[w-dx,s-dy],[e+dx,n+dy]]}
function lmData(c){
  const fc=f=>({type:'FeatureCollection',features:f});const T=UI.trace;
  return {polys:fc((c.geo.polys||[]).map((p,i)=>({type:'Feature',properties:{i},geometry:{type:'Polygon',coordinates:[p.pts]}}))),
    lines:fc((c.geo.lines||[]).map((l,i)=>({type:'Feature',properties:{i,kind:l.kind,name:l.name,inter:l.inter?1:0},geometry:{type:'LineString',coordinates:l.pts}}))),
    draft:fc(T&&T.pts.length?[...(T.pts.length>1?[{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:T.pts}}]:[]),...T.pts.map(p=>({type:'Feature',properties:{},geometry:{type:'Point',coordinates:p}}))]:[])};
}
function lmRefresh(c){if(!LM)return;const D=lmData(c);['polys','lines','draft'].forEach(k=>{const s=LM.map.getSource(k);s&&s.setData(D[k])})}
function recomputeCrossings(c){return false} // creek-crossing checks are off (v0.13)
function lmRebuild(){if(LM){UI.mapView={center:LM.map.getCenter().toArray(),zoom:LM.map.getZoom(),bearing:LM.map.getBearing()};try{LM.map.remove()}catch(e){}LM=null}initLiveMap(camp())}
async function initLiveMap(c){
  const el=$('#livemap');if(!el||(LM&&LM.el===el))return;if(LM){try{LM.map.remove()}catch(e){}LM=null}
  try{await loadMapLibre()}catch(e){el.innerHTML='<div class="lmload">The map couldn\'t load. Check your connection and reopen this page.</div>';return}
  if(!el.isConnected)return;
  const cs=getComputedStyle(document.documentElement),cv=k=>cs.getPropertyValue(k).trim();
  const st=UI.mapStyle||'topo',sat=st==='sat',dark=document.documentElement.dataset.theme==='dark'||(!document.documentElement.dataset.theme&&matchMedia('(prefers-color-scheme: dark)').matches);
  const D=lmData(c),b=lmBounds(c,.08);
  const lineCap={'line-cap':'round','line-join':'round'};
  const map=new maplibregl.Map({container:el,attributionControl:false,maxZoom:19.5,dragRotate:false,pitchWithRotate:false,
    ...(UI.mapView?{center:UI.mapView.center,zoom:UI.mapView.zoom}:b?{bounds:b,fitBoundsOptions:{padding:36}}:{center:[c.lon,c.lat],zoom:14}),
    style:{version:8,sources:{
      sat:{type:'raster',tiles:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:19,attribution:'Imagery © Esri, Maxar, Earthstar Geographics'},
      topo:{type:'raster',tiles:['https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'],tileSize:256,maxzoom:19,attribution:'Map © Esri'},
      polys:{type:'geojson',data:D.polys},lines:{type:'geojson',data:D.lines},draft:{type:'geojson',data:D.draft},route:{type:'geojson',data:routeGeo(c)}},
     layers:[{id:'bg',type:'background',paint:{'background-color':sat?'#2F3A2C':cv('--surf2')}},
      {id:'sat',type:'raster',source:'sat',layout:{visibility:st==='sat'?'visible':'none'}},
      {id:'topo',type:'raster',source:'topo',layout:{visibility:st==='topo'?'visible':'none'},paint:{'raster-opacity':dark?.75:1}},
      {id:'bnd-fill',type:'fill',source:'polys',paint:{'fill-color':cv('--cu'),'fill-opacity':sat?.05:.07}},
      {id:'bnd',type:'line',source:'polys',layout:lineCap,paint:{'line-color':sat?'#ffffff':cv('--ink'),'line-width':2.5,'line-dasharray':[2.5,1.6]}},
      {id:'road',type:'line',source:'lines',filter:['==',['get','kind'],'road'],layout:lineCap,paint:{'line-color':sat?'#F3EEE2':'#7D848C','line-width':['interpolate',['linear'],['zoom'],13,2.5,18,6]}},
      {id:'trail',type:'line',source:'lines',filter:['==',['get','kind'],'trail'],layout:lineCap,paint:{'line-color':sat?'#FFB38A':cv('--cu'),'line-width':['interpolate',['linear'],['zoom'],13,2,18,4.5],'line-dasharray':[1,1.4]}},
      {id:'water-c',type:'line',source:'lines',filter:['==',['get','kind'],'creek'],layout:lineCap,paint:{'line-color':'#6FA3C9','line-width':['interpolate',['linear'],['zoom'],13,5,18,16],'line-opacity':['case',['==',['get','inter'],1],.22,.38]}},
      {id:'water',type:'line',source:'lines',filter:['==',['get','kind'],'creek'],layout:lineCap,paint:{'line-color':sat?'#8EC5EA':'#3E6E91','line-width':['interpolate',['linear'],['zoom'],13,2,18,5]}},
      {id:'water-flow',type:'line',source:'lines',filter:['==',['get','kind'],'creek'],layout:{'line-cap':'round'},paint:{'line-color':'#ffffff','line-width':1.5,'line-opacity':.85,'line-dasharray':[0,4,3]}},
      {id:'route-case',type:'line',source:'route',layout:lineCap,paint:{'line-color':'#20252B','line-width':['interpolate',['linear'],['zoom'],13,6,18,13],'line-opacity':.55}},
      {id:'route',type:'line',source:'route',layout:lineCap,paint:{'line-color':'#F2C14E','line-width':['interpolate',['linear'],['zoom'],13,3.5,18,8]}},
      {id:'route-ants',type:'line',source:'route',layout:lineCap,paint:{'line-color':'#20252B','line-width':['interpolate',['linear'],['zoom'],13,1.5,18,3],'line-dasharray':[0,2,2]}},
      {id:'hit',type:'line',source:'lines',paint:{'line-color':'#000','line-width':22,'line-opacity':0}},
      {id:'draft',type:'line',source:'draft',filter:['==',['geometry-type'],'LineString'],layout:lineCap,paint:{'line-color':'#F2C14E','line-width':4}},
      {id:'draft-pt',type:'circle',source:'draft',filter:['==',['geometry-type'],'Point'],paint:{'circle-radius':6,'circle-color':'#fff','circle-stroke-color':'#B07A00','circle-stroke-width':3}}]}});
  LM={map,el,markers:[]};
  map.addControl(new maplibregl.AttributionControl({compact:true}),'bottom-right');
  map.addControl(new maplibregl.ScaleControl({unit:'imperial',maxWidth:110}),'bottom-left');
  map.touchZoomRotate.disableRotation();
  map.on('error',e=>{if(e&&(e.sourceId==='sat'||e.sourceId==='topo')&&!UI.tilesBlocked){UI.tilesBlocked=true;const n=$('#tilenote');if(n)n.hidden=false}});
  map.on('moveend',()=>{UI.mapView={center:map.getCenter().toArray(),zoom:map.getZoom()}});
  map.on('load',()=>{lmMarkers(c);if(UI.routeTo)setTimeout(()=>lmFitRoute(c),60);
    if(!RM()){const seqA=[[0,2,2],[.5,2,1.5],[1,2,1],[1.5,2,.5],[2,2,0],[0,.5,2,1.5],[0,1,2,1],[0,1.5,2,.5]];let ia=0,la=0;const stepA=t=>{if(!LM||LM.map!==map)return;if(t-la>110){la=t;ia=(ia+1)%seqA.length;try{if(UI.routeTo)map.setPaintProperty('route-ants','line-dasharray',seqA[ia])}catch(e){return}}requestAnimationFrame(stepA)};requestAnimationFrame(stepA)}if(UI.tilesBlocked){const n=$('#tilenote');if(n)n.hidden=false}lmApplyLayers();
    if(!RM()){const seq=[[0,4,3],[.5,4,2.5],[1,4,2],[1.5,4,1.5],[2,4,1],[2.5,4,.5],[3,4,0],[0,.5,3,3.5],[0,1,3,3],[0,1.5,3,2.5],[0,2,3,2],[0,2.5,3,1.5],[0,3,3,1],[0,3.5,3,.5]];let i=0,last=0;
      const step=t=>{if(!LM||LM.map!==map)return;if(t-last>90){last=t;i=(i+1)%seq.length;try{map.setPaintProperty('water-flow','line-dasharray',seq[i])}catch(e){return}}requestAnimationFrame(step)};requestAnimationFrame(step)}});
  map.on('mouseenter','hit',()=>{if(!UI.trace&&!UI.setCamp)map.getCanvas().style.cursor='pointer'});map.on('mouseleave','hit',()=>{map.getCanvas().style.cursor=''});
  map.on('click',e=>{
    if(UI.trace){UI.trace.pts.push([+e.lngLat.lng.toFixed(6),+e.lngLat.lat.toFixed(6)]);lmRefresh(c);lmTraceBar();return}
    if(UI.addStand){UI.addStand=false;lmTraceBar();const lat=+e.lngLat.lat.toFixed(6),lng=+e.lngLat.lng.toFixed(6);
      openDialog('New stand',`${fld('name','Stand name','','text','required maxlength="60"')}<div class="f2"><div>${sel('tier','Tier',[['Unrated','Not rated yet'],...TIERS.map(t=>[t,t])],'Unrated')}</div><div>${sel('type','Type',STYPES,'Box blind')}</div></div><p class="hint">You'll rate its winds next.</p>`,
        {submit:'Add stand',onSubmit:v=>{if(!v.name.trim())throw Error('Name the stand.');const cp=campPt(c);
          const ns={id:newId('s'),name:v.name.trim(),tier:v.tier,type:v.type,wind:Object.fromEntries(DIRS.map(d=>[d,0])),travel:0,lat,lng,coords:`${lat}, ${lng}`,crossing:cp?crossesCreek(c.geo,cp,{lat,lng}):false,distMi:cp?+distMi(cp,{lat,lng}).toFixed(2):null,route:'',link:'',feederId:null,cameraId:null,plotId:null,notes:'',condition:'Good',x:500,y:320,src:'user',needsWind:true};
          c.stands.push(ns);syncStandXY(c);save();dlg.close();lmMarkers(c);toast('Stand added');setTimeout(()=>standDialog(c,ns),300);return false}});return}
    if(UI.setCamp){UI.setCamp=false;const p={name:'Camp',kind:'camp',lat:+e.lngLat.lat.toFixed(6),lng:+e.lngLat.lng.toFixed(6)};c.geo.points=(c.geo.points||[]).filter(x=>x.kind!=='camp');c.geo.points.push(p);
      const ok=recomputeCrossings(c);c.stands.filter(s=>s.lat!=null).forEach(s=>s.distMi=+distMi(p,s).toFixed(2));save();lmTraceBar();lmMarkers(c);toast(ok?'Camp set — creek-crossing flags and distances updated':'Camp set');return}
    const f=map.queryRenderedFeatures([[e.point.x-8,e.point.y-8],[e.point.x+8,e.point.y+8]],{layers:['hit']})[0];if(!f)return;
    const l=c.geo.lines[f.properties.i];if(!l)return;
    new maplibregl.Popup({offset:8,maxWidth:'280px',className:'lmpop'}).setLngLat(e.lngLat).setHTML(`<b>${esc(l.name)}</b><div class="sm mut">${l.src==='usgs'?'From USGS stream map':l.src==='drawn'?'Drawn in BuckBase':'From your Google Earth file'}</div>
      <div class="lmkinds">${[['creek','Creek / water'],['trail','Trail'],['road','Road']].map(([k,t])=>`<button class="btn ${l.kind===k?'on':''}" data-act="mlLineKind" data-i="${f.properties.i}" data-k="${k}">${t}</button>`).join('')}<button class="btn ghost" data-act="mlLineKind" data-i="${f.properties.i}" data-k="remove">Remove</button></div>`).addTo(map);
  });
}
/* ---- route from camp to a stand ---- */
function standRoute(c,s){const cp=campPt(c);if(!cp||!s||s.lat==null)return null;const k=[cp.lat,cp.lng,s.lat,s.lng,(c.geo.lines||[]).length].join();
  const RT=ROUTEC.get(c.id)||ROUTEC.set(c.id,{}).get(c.id);if(RT[k]!==undefined)return RT[k];const r=routeOnTrails(c.geo,cp,{lat:s.lat,lng:s.lng})||{pts:[[cp.lng,cp.lat],[s.lng,s.lat]],onTrail:0,off:+distMi(cp,s).toFixed(2),mi:+distMi(cp,s).toFixed(2),direct:+distMi(cp,s).toFixed(2)};
  return RT[k]=r}
function routeGeo(c){const s=UI.routeTo&&standById(c,UI.routeTo);const r=s&&standRoute(c,s);return {type:'FeatureCollection',features:r?[{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:r.pts}}]:[]}}
function routeCard(c){const s=UI.routeTo&&standById(c,UI.routeTo);if(!s)return '';const cp=campPt(c);
  if(s.lat==null)return `<div class="rcard">${SI.unk} <b>${esc(s.name)}</b> isn't on the map yet. Open the stand → Edit stand → paste its coordinates.</div>`;
  if(!cp)return `<div class="rcard">${SI.unk} Set the camp spot (button below) to see the way from camp to <b>${esc(s.name)}</b>.</div>`;
  const r=standRoute(c,s);const est=walkMin(r);
  return `<div class="rcard"><div class="row sp nw"><div><div class="sm mut">Camp → stand</div><h2 style="font-size:20px">${esc(s.name)}</h2></div><button class="btn ghost" data-act="mlRouteClear" aria-label="Clear route">${I.close}</button></div>
   <div class="rstats"><div><b>${r.mi}</b><span>miles</span></div><div><b>${est}</b><span>min walk (est.)</span></div><div><b>${s.travel?s.travel:'—'}</b><span>min — your camp's time</span></div></div>
   <p class="sm mut">${r.onTrail?`${r.onTrail} mi on trails and roads${r.off>.03?`, ${r.off} mi through the woods`:''}.`:'No trails connect here, so this is a straight line.'} Estimates assume 2.5 mph on trails, 1.5 mph off.</p>
   <div class="row" style="margin-top:8px"><button class="btn" data-act="travelSet" data-id="${esc(s.id)}">${I.edit}${s.travel?'Change':'Save'} your time</button><a class="btn ghost" href="#stand-${esc(s.id)}">Open stand</a><a class="btn ghost" href="${gmapsTo(s.lat,s.lng)}" target="_blank" rel="noopener">${I.pin}Google Maps</a></div></div>`}
function lmFitRoute(c){if(!LM)return;const src=LM.map.getSource('route');if(src)src.setData(routeGeo(c));const s=standById(c,UI.routeTo);const r=s&&standRoute(c,s);
  if(r){let w=180,e=-180,so=90,n=-90;r.pts.forEach(([x,y])=>{w=Math.min(w,x);e=Math.max(e,x);so=Math.min(so,y);n=Math.max(n,y)});LM.map.fitBounds([[w,so],[e,n]],{padding:{top:90,bottom:50,left:50,right:60},maxZoom:17.5,duration:RM()?0:900})}
  else if(s&&s.lat!=null)LM.map.flyTo({center:[s.lng,s.lat],zoom:Math.max(LM.map.getZoom(),16.5),duration:RM()?0:900});
  const rc=$('#routecard');if(rc)rc.innerHTML=routeCard(c)}
function travelDialog(c,s){const r=standRoute(c,s);const est=walkMin(r);
  openDialog(`Time to ${s.name}`,`<p class="mut" style="margin-top:10px">How long does it really take from camp? BuckBase uses this to tell you when to leave.</p>
   ${fld('travel','Minutes from camp',s.travel||est||'','number','min="0" max="240" inputmode="numeric" required')}
   ${sel('travelBy','Usually by',['Walking','ATV / side-by-side','Truck','Truck, then walk'],s.travelBy||'Walking')}
   ${est?`<p class="hint">Map estimate: about ${est} min walking (${r.mi} mi).</p>`:''}`,
   {submit:'Save',onSubmit:v=>{s.travel=Math.max(0,Math.min(240,+v.travel||0));s.travelBy=v.travelBy;s.edited=true;toast(`${s.name}: ${s.travel} min from camp`);setTimeout(()=>{const rc=$('#routecard');if(rc)rc.innerHTML=routeCard(c)},0)}})}
function lmMarkers(c){
  if(!LM)return;LM.markers.forEach(m=>m.remove());LM.markers=[];const map=LM.map;
  const ns=nextSession(c);const R=rankStands(c,ns.ymd,ns.ses,wxFor(c));const by={};R.all.forEach(x=>by[x.stand.id]=x);
  const add=(el,ll,cls)=>{el.classList.add('lmk',cls);const m=new maplibregl.Marker({element:el,anchor:'bottom'}).setLngLat(ll).addTo(map);LM.markers.push(m);return m};
  const hasWind=R.hrs.length>0;
  c.stands.filter(s=>s.lat!=null).forEach((s,i)=>{const x=by[s.id];const state=x&&x.excluded?(x.resv?'res':'out'):'';
    const glow=!hasWind||!x||x.excluded?'':x.windAvg>=3?'g3':x.windAvg>=1.5?'g2':'g0';
    const el=document.createElement('button');el.type='button';el.className=`mst t${esc(s.tier)} ${state} ${glow} ${UI.editStands?'drag':''}`;el.style.animationDelay=Math.min(i,20)*30+'ms';el.setAttribute('aria-label',s.name);
    el.innerHTML=`<span class="ml">${esc(s.name)}</span><i></i>`;
    el.addEventListener('click',ev=>{ev.stopPropagation();if(UI.trace||UI.setCamp||UI.addStand)return;
      if(UI.editStands){new maplibregl.Popup({offset:26,maxWidth:'260px',className:'lmpop'}).setLngLat([s.lng,s.lat]).setHTML(`<b style="font-size:17px">${esc(s.name)}</b><div class="sm mut">Drag the pin to move it.</div><div class="lmkinds"><button class="btn" data-act="editStand" data-id="${esc(s.id)}">${I.edit}Edit</button><button class="btn danger" data-act="delStand" data-id="${esc(s.id)}">Delete</button></div>`).addTo(map);return}
      new maplibregl.Popup({offset:26,maxWidth:'270px',className:'lmpop'}).setLngLat([s.lng,s.lat]).setHTML(`<b style="font-size:17px">${esc(s.name)}</b>
       <div class="sm mut">Tier ${esc(s.tier)} · ${esc(s.type)}${s.distMi!=null?` · ${s.distMi} mi from camp`:''}</div>
       ${x?(x.excluded?`<div class="sm" style="color:var(--bad);margin-top:4px">${esc(x.excluded)}</div>`:x.fit!=null?`<div class="sm" style="margin-top:4px"><b>${x.fit}</b>/100 fit ${esc(sesLabel(c,ns.ymd,ns.ses).toLowerCase())}</div>`:''):''}
       <div class="lmkinds"><button class="btn cu" data-act="mlRoute" data-id="${esc(s.id)}">Route from camp</button><a class="btn pri" href="#stand-${esc(s.id)}">Open stand</a></div>`).addTo(map)});
    const mk=add(el,[s.lng,s.lat],'k-stand');
    if(UI.editStands){mk.setDraggable(true);mk.on('dragend',()=>{const ll=mk.getLngLat();s.lat=+ll.lat.toFixed(6);s.lng=+ll.lng.toFixed(6);s.coords=`${s.lat}, ${s.lng}`;s.edited=true;
      const cp=campPt(c);if(cp){s.distMi=+distMi(cp,s).toFixed(2);s.crossing=false}syncStandXY(c);save();toast(`${s.name} moved`)})}});
  c.cameras.filter(k=>k.lat!=null).forEach(k=>{const el=document.createElement('button');el.type='button';el.className='mcam';el.setAttribute('aria-label',k.name);el.innerHTML=I.cam;
    el.addEventListener('click',ev=>{ev.stopPropagation();new maplibregl.Popup({offset:16,className:'lmpop'}).setLngLat([k.lng,k.lat]).setHTML(`<b>${esc(k.name)}</b><div class="sm mut">${esc(k.model||'Tactacam')}</div><div class="lmkinds"><a class="btn" href="#cameras">Cameras</a></div>`).addTo(map)});
    add(el,[k.lng,k.lat],'k-cam')});
  (c.geo.points||[]).filter(p=>!['camera','stand','skip'].includes(p.kind)).forEach(p=>{const el=document.createElement('div');el.className='mpt';
    el.innerHTML=`<span>${{camp:'⌂',gate:'G',parking:'P',crossing:'✕',plot:'F',feeder:'f'}[p.kind]||'•'}</span><em>${esc(p.name)}</em>`;add(el,[p.lng,p.lat],'k-other')});
}
function lmApplyLayers(){if(!LM)return;const L=UI.layers;const vis=(ids,on)=>ids.forEach(id=>{try{LM.map.setLayoutProperty(id,'visibility',on?'visible':'none')}catch(e){}});
  vis(['water-c','water','water-flow'],L.creek!==false);vis(['trail','road'],L.routes!==false);
  LM.el.closest('.lmwrap')?.classList.toggle('no-stands',L.stands===false);LM.el.closest('.lmwrap')?.classList.toggle('no-cams',L.cameras===false)}
function lmTraceBar(){const b=$('#tracebar');if(!b)return;const T=UI.trace;
  if(UI.addStand){b.hidden=false;b.innerHTML=`<span class="grow"><b>Tap where the new stand is.</b></span><button class="btn" data-act="mlCancel">Cancel</button>`;return}
  if(UI.editStands){b.hidden=false;b.innerHTML=`<span class="grow"><b>Drag a stand to move it.</b> Tap one to delete or edit it.</span><button class="btn cu" data-act="mlEditStands">Done</button>`;return}
  if(UI.setCamp){b.hidden=false;b.innerHTML=`<span class="grow"><b>Tap where camp is.</b> Used for distances to each stand.</span><button class="btn" data-act="mlCancel">Cancel</button>`;return}
  if(!T){b.hidden=true;return}b.hidden=false;
  b.innerHTML=`<span class="grow"><b>Tap along the ${esc(T.kind==='creek'?'creek':T.kind)}</b> · ${T.pts.length} point${T.pts.length===1?'':'s'}</span><button class="btn" data-act="mlUndo" ${T.pts.length?'':'disabled'}>Undo</button><button class="btn cu" data-act="mlDone" ${T.pts.length>1?'':'disabled'}>Done</button><button class="btn ghost" data-act="mlCancel">Cancel</button>`}

/* ---------- USGS National Hydrography Dataset: streams around the property ---------- */
function nhdUrl(c){const b=lmBounds(c,.15);if(!b)return null;const[[w,s],[e,n]]=b;
  return `https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/6/query?geometry=${w.toFixed(5)},${s.toFixed(5)},${e.toFixed(5)},${n.toFixed(5)}&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=gnis_name,fcode&returnGeometry=true&outSR=4326&f=geojson`}
function addUsgsStreams(c,j){
  const b=lmBounds(c,.25);const[[w,s],[e,n]]=b;const inside=p=>p[0]>=w&&p[0]<=e&&p[1]>=s&&p[1]<=n;
  c.geo.lines=(c.geo.lines||[]).filter(l=>l.src!=='usgs');let k=0;
  for(const f of (j.features||[])){const g=f.geometry;if(!g)continue;const parts=g.type==='MultiLineString'?g.coordinates:g.type==='LineString'?[g.coordinates]:[];
    const p=f.properties||{};const name=p.gnis_name||p.GNIS_NAME||'Unnamed stream';const inter=String(p.fcode||p.FCODE)==='46003';
    for(const line of parts){let run=[];const flush=()=>{if(run.length>1){c.geo.lines.push({name,kind:'creek',pts:run,src:'usgs',inter});k++}run=[]};
      for(const pt of line){if(inside(pt))run.push([+pt[0].toFixed(6),+pt[1].toFixed(6)]);else flush()}flush()}}
  recomputeCrossings(c);return k;
}
async function findCreeks(c){
  const url=nhdUrl(c);if(!url)return toast('Import your property first');
  toast('Looking up streams from USGS…');
  try{const r=await fetch(url);if(!r.ok)throw Error(r.status);const j=await r.json();const n=addUsgsStreams(c,j);save();render();
    toast(n?`Added ${n} stream section${n>1?'s':''} from the USGS stream map${campPt(c)?' — crossing flags updated':''}`:'USGS shows no streams on the property')}
  catch(e){openDialog('Get the creeks from USGS',`<p style="margin-top:12px">This preview can't reach the USGS stream map directly (it will on your own BuckBase site). Two quick steps instead:</p>
    <ol class="steps"><li><a href="${esc(url)}" target="_blank" rel="noopener"><b>Open the USGS stream map for your property</b></a> — your browser shows or downloads a file of map data.</li>
    <li>Save it (it's a .json / .geojson file), then come back and use <b>Import again / add pins</b> to bring it in. The streams come in marked as creeks.</li></ol>
    <p class="hint">The data comes from the USGS National Hydrography Dataset — the same streams Google shows on its map.</p>`)}
}

/* ================= v0.12: simpler nav, first-run setup, bulk stand import, live NWS forecast, map editing, month calendar ================= */

/* ---------- navigation: five tabs, everything else inside them ---------- */
const GROUPS=[
  {k:'home',label:'Home',ic:I.home,routes:['home'],subs:[]},
  {k:'property',label:'Property',ic:I.map,routes:['map','feeders'],subs:[['map','Map'],['feeders','Feeders']]},
  {k:'stands',label:'Stands',ic:I.pick,routes:['pick','stands','stand','stats','draw','plans'],subs:[['pick','Pick my stand'],['stands','All stands'],['stats','Stand stats'],['draw','Stand draw']]},
  {k:'wildlife',label:'Cameras',ic:I.cam,routes:['cameras','wildlife','journal'],subs:[['cameras','Photos'],['wildlife','Deer activity'],['journal','Sightings log']]},
  
  {k:'camp',label:'Camp',ic:I.users,routes:['calendar','projects','kills','wanted','fame','history','families'],subs:[['calendar','Calendar'],['kills','Kills'],['wanted','Wanted'],['fame','Hall of Fame'],['history','History'],['families','Members']]},
  {k:'settings',label:'Settings',ic:I.gear,routes:['settings','manage','sources','more','ideas','about','help','contact','privacy'],subs:[['settings','Settings'],['ideas','Ideas'],['help','Help'],['about','About'],['privacy','Privacy'],['contact','Contact']]},
];
const groupOf=r=>GROUPS.find(g=>g.routes.includes(r))||GROUPS[0];
let _tabPrev=-1,_grpPrev='';
/* time of day at camp → background tint (dawn / day / dusk / night) */
function todOf(c){try{const t=now();const d=daylight(ymdOf(t,c.tz),c.lat,c.lon);return t<d.firstLight||t>d.lastLight?'night':t<d.rise+90*MIN?'dawn':t>d.set-90*MIN?'dusk':'day'}catch(e){return 'day'}}
function themeIsDark(){const t=STORE.prefs.theme;return t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches)}
function shell(route,inner){
  const c=camp();const r=route.split('-')[0];const g=groupOf(r);
  const sub=g.subs.length?`<nav class="subnav ${_grpPrev!==g.k?'enter':''}" aria-label="${esc(g.label)}">${g.subs.map(([k,l])=>`<a href="#${k}" ${k===r||(k==='stands'&&r==='stand')||(k==='wanted'&&r==='wanted')||(k==='calendar'&&r==='projects')||(k==='settings'&&(r==='manage'||r==='sources'||r==='more'))?'aria-current="page"':''}>${esc(l)}</a>`).join('')}</nav>`:'';
  _grpPrev=g.k;
  return `<div class="bgfx" aria-hidden="true"><i></i><i></i><i></i></div><header class="top"><div class="topin"><a class="mark" href="#home" aria-label="BuckBase home">${logo()}<span>Buck<b>Base</b></span></a>
    <button class="themebtn" data-act="themeFlip" aria-label="Switch to ${themeIsDark()?'light':'dark'} mode" title="${themeIsDark()?'Light':'Dark'} mode">${themeIsDark()?I.sun:I.moon}</button>
    <button class="campsw" data-act="go" data-h="camps" aria-label="Switch camp, current: ${esc(c.name)}">${I.map}<span>${esc(c.name)}</span></button></div></header>
  <div class="shell"><nav class="rail" aria-label="Main">${GROUPS.map(x=>`<a href="#${x.subs[0]?.[0]||x.k}" ${x===g?'aria-current="page"':''}>${x.ic}${x.label}</a>${x===g&&x.subs.length?`<div class="railsub">${x.subs.map(([k,l])=>`<a href="#${k}" ${k===r?'aria-current="page"':''}>${esc(l)}</a>`).join('')}</div>`:''}`).join('')}</nav>
  <main id="main" tabindex="-1">${sub}${inner}<p class="foot">BuckBase ${APP_VERSION} · <a href="#help">Help</a> · <a href="#privacy">Privacy</a> · <a href="#contact">Contact</a></p></main></div>
  <nav class="tabbar" aria-label="Main" style="--n:${GROUPS.length};--i:${_tabPrev<0?GROUPS.indexOf(g):_tabPrev}" data-to="${GROUPS.indexOf(g)}"><span class="tabind" aria-hidden="true"></span>${GROUPS.map(x=>`<a href="#${x.subs[0]?.[0]||x.k}" class="${x.k==='stands'?'pick':''}" ${x===g?'aria-current="page"':''}>${x.ic}<span>${x.label}</span></a>`).join('')}</nav>`;
}

/* ---------- live forecast: National Weather Service hourly (public domain, US) ---------- */
const CARD16={N:0,NNE:22.5,NE:45,ENE:67.5,E:90,ESE:112.5,SE:135,SSE:157.5,S:180,SSW:202.5,SW:225,WSW:247.5,W:270,WNW:292.5,NW:315,NNW:337.5};
let _fcBusy=false;
const tfetch=(url,ms=9000)=>{const ac=new AbortController();const t=setTimeout(()=>ac.abort(),ms);return fetch(url,{signal:ac.signal,headers:{Accept:'application/geo+json, application/json'}}).then(r=>{clearTimeout(t);if(!r.ok)throw Error('HTTP '+r.status);return r.json()})};
/* National Weather Service hourly (official US forecast). */
async function nwsHours(lat,lon){
  const pt=await tfetch(`https://api.weather.gov/points/${(+lat).toFixed(4)},${(+lon).toFixed(4)}`);
  const url=pt&&pt.properties&&pt.properties.forecastHourly;if(!url)throw Error('no NWS grid here');
  const j=await tfetch(url);const ps=(j.properties&&j.properties.periods)||[];
  const hours=ps.map(p=>{const sp=String(p.windSpeed||'').match(/\d+/g)||[0];const s=Math.round(sp.map(Number).reduce((a,b)=>a+b,0)/sp.length);
    return {t:Date.parse(p.startTime),dir:CARD16[p.windDirection]??0,spd:s,gust:Math.max(...sp.map(Number)),tempF:p.temperature,pop:p.probabilityOfPrecipitation?.value??0,sky:p.shortForecast,presHpa:null,src:'nws'}}).filter(h=>!isNaN(h.t));
  return {hours,updated:Date.parse(j.properties.updateTime||j.properties.generatedAt)||Date.now(),office:pt.properties.gridId,stations:pt.properties.observationStations};
}
/* Open-Meteo (blends NOAA models for the US) — backup, and the source of gusts + pressure. */
async function omHours(lat,lon){
  const j=await tfetch(`https://api.open-meteo.com/v1/forecast?latitude=${(+lat).toFixed(4)}&longitude=${(+lon).toFixed(4)}&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m,temperature_2m,precipitation_probability,surface_pressure&wind_speed_unit=mph&temperature_unit=fahrenheit&timezone=GMT&forecast_days=7`);
  const h=j.hourly||{};return (h.time||[]).map((t,i)=>({t:Date.parse(t+':00Z'),dir:Math.round(h.wind_direction_10m[i]??0),spd:Math.round(h.wind_speed_10m[i]??0),gust:Math.round(h.wind_gusts_10m[i]??0),tempF:Math.round(h.temperature_2m[i]??0),pop:h.precipitation_probability?.[i]??null,presHpa:h.surface_pressure?.[i]??null,src:'om'})).filter(x=>!isNaN(x.t));
}
/* Every independent weather model we can reach for free, one request (Open-Meteo serves them side by side). */
const WMODELS=[['ncep_hrrr_conus','HRRR','NOAA, updated every hour — best for the next 18 h'],['ncep_nbm_conus','NBM','NOAA National Blend of Models'],['gfs_global','GFS','NOAA global model'],
  ['ecmwf_ifs025','ECMWF','European Centre'],['icon_seamless','ICON','German Weather Service'],['gem_seamless','GEM','Environment Canada'],['ukmo_seamless','UKMO','UK Met Office'],['jma_seamless','JMA','Japan Meteorological Agency'],['meteofrance_seamless','Météo-France','Météo-France']];
async function modelHours(lat,lon){
  const j=await tfetch(`https://api.open-meteo.com/v1/forecast?latitude=${(+lat).toFixed(4)}&longitude=${(+lon).toFixed(4)}&hourly=wind_direction_10m,wind_speed_10m,wind_gusts_10m&wind_speed_unit=mph&timezone=GMT&forecast_days=3&models=${WMODELS.map(m=>m[0]).join(',')}`,12000);
  const h=j.hourly||{};const T=(h.time||[]).map(t=>Date.parse(t+':00Z'));const out={};
  for(const [id] of WMODELS){const d=h['wind_direction_10m_'+id],sp=h['wind_speed_10m_'+id],g=h['wind_gusts_10m_'+id];if(!d)continue;
    const rows=T.map((t,i)=>d[i]==null||sp[i]==null?null:[t,Math.round(d[i]),Math.round(sp[i]),g&&g[i]!=null?Math.round(g[i]):null]).filter(Boolean);if(rows.length)out[id]=rows}
  return out}
/* What the nearest airport weather station is measuring right now. */
async function stationNow(url){if(!url)return null;const L=await tfetch(url+'?limit=3');const f=(L.features||[])[0];if(!f)return null;const id=f.properties.stationIdentifier;
  const o=(await tfetch(`https://api.weather.gov/stations/${id}/observations/latest`)).properties;const k=v=>v&&v.value!=null?Math.round(v.value*0.621371):null;
  return {id,name:f.properties.name,t:Date.parse(o.timestamp),dir:o.windDirection&&o.windDirection.value,spd:k(o.windSpeed),gust:k(o.windGust)}}
/* Consensus per hour: vector-average direction and median speed across every source that has that hour. */
function consensusHours(hours,models){const M=Object.entries(models||{}).map(([id,rows])=>[id,new Map(rows.map(r=>[r[0],r]))]);if(!M.length)return hours;
  const med=a=>{a=a.filter(x=>x!=null&&!isNaN(x)).sort((x,y)=>x-y);const n=a.length;if(!n)return null;return n%2?a[(n-1)/2]:(a[n/2-1]+a[n/2])/2};
  return hours.map(h=>{const pts=[[h.dir,h.spd,h.gust]];for(const [,m] of M){const r=m.get(h.t);if(r)pts.push([r[1],r[2],r[3]])}if(pts.length<3)return h;
    let x=0,y=0;for(const [d,sp] of pts){const w=Math.max(1,sp);x+=Math.sin(d*Math.PI/180)*w;y+=Math.cos(d*Math.PI/180)*w}const dir=Math.round((Math.atan2(x,y)*180/Math.PI+360)%360);
    const dev=pts.map(p=>Math.abs(((p[0]-dir)%360+540)%360-180));const agree=dev.filter(d=>d<=35).length;
    return {...h,nwsDir:h.dir,nwsSpd:h.spd,dir,spd:Math.round(med(pts.map(p=>p[1]))),gust:Math.max(h.gust||0,Math.round(med(pts.map(p=>p[2]))||0)),srcN:pts.length,agreeN:agree}})}
async function loadForecast(c,force){
  if(!c||c.demo||_fcBusy||c.lat==null)return;
  if(!force&&c.fc&&Date.now()-c.fc.at<30*MIN&&Math.abs((c.fc.lat||0)-c.lat)<.01)return;
  if(!force&&c.fcErr&&Date.now()-c.fcErr.at<2*MIN)return;
  _fcBusy=true;UI.fcBusy=true;
  const [n,o,mm]=await Promise.allSettled([nwsHours(c.lat,c.lon),omHours(c.lat,c.lon),modelHours(c.lat,c.lon)]);const models=mm.status==='fulfilled'?mm.value:{};
  try{
    let hours=[],src='',updated=Date.now(),office='';
    const om=o.status==='fulfilled'?o.value:[];
    if(n.status==='fulfilled'&&n.value.hours.length){
      const byT={};om.forEach(x=>byT[x.t]=x);
      hours=n.value.hours.map(h=>{const m=byT[h.t];return m?{...h,gust:Math.max(h.gust,m.gust),presHpa:m.presHpa}:h});
      src='nws';updated=n.value.updated;office=n.value.office;
    }else if(om.length){hours=om;src='om'}
    if(!hours.length)throw Error((n.reason&&n.reason.message)||(o.reason&&o.reason.message)||'no data');
    const T0=Date.now();const keep=rows=>rows.filter(x=>x[0]>=T0-2*HOUR&&x[0]<=T0+60*HOUR);const mods={};for(const k in models)mods[k]=keep(models[k]);
    if(src==='nws')mods.om_best=keep(om.map(x=>[x.t,x.dir,x.spd,x.gust]));
    const raw=hours;hours=consensusHours(hours,mods);
    let obs=c.fc&&c.fc.obs||null;try{if(n.status==='fulfilled')obs=await stationNow(n.value.stations)||obs}catch(e){}
    c.fc={at:T0,updated,hours,lat:c.lat,office,src,models:mods,obs,primary:src};c.fcErr=null;
  }catch(e){c.fcErr={at:Date.now(),msg:String(e.message||e)}}
  finally{_fcBusy=false;UI.fcBusy=false;save();render()}
}
/* Every wind source over the hunt window, and how many agree with the consensus. */
const vmean=pts=>{let x=0,y=0,sp=0;for(const [d,v] of pts){x+=Math.sin(d*Math.PI/180);y+=Math.cos(d*Math.PI/180);sp+=v}return [Math.round((Math.atan2(x,y)*180/Math.PI+360)%360),Math.round(sp/pts.length)]};
const angDiff=(a,b)=>Math.abs(((a-b)%360+540)%360-180);
function windSources(c,hrs){if(!c.fc||!hrs||!hrs.length||!hrs[0].srcN)return null;const ts=new Set(hrs.map(h=>h.t));const out=[];
  const nws=hrs.filter(h=>h.nwsDir!=null).map(h=>[h.nwsDir,h.nwsSpd]);if(nws.length)out.push({id:'nws',name:'Weather Service',who:'NWS forecast for your camp',v:vmean(nws)});
  const names=Object.fromEntries(WMODELS.map(m=>[m[0],m]));names.om_best=['om_best','Open-Meteo','Best-match blend'];
  for(const [id,rows] of Object.entries(c.fc.models||{})){const pts=rows.filter(r=>ts.has(r[0])).map(r=>[r[1],r[2]]);if(pts.length)out.push({id,name:(names[id]||[id,id])[1],who:(names[id]||[,,''])[2],v:vmean(pts)})}
  const cons=vmean(hrs.map(h=>[h.dir,h.spd]));out.forEach(o=>{o.dev=angDiff(o.v[0],cons[0]);o.ok=o.dev<=35});return {cons,list:out,agree:out.filter(o=>o.ok).length}}
function agreeLine(c,hrs){const W=windSources(c,hrs);if(!W||W.list.length<3)return '';const n=W.list.length;
  return W.agree>=Math.ceil(n*.75)?`<span class="agree ok">✓ ${W.agree} of ${n} forecasts agree: ${cardinal(W.cons[0])} ${W.cons[1]} mph</span>`:`<span class="agree no">⚠ Forecasts split — only ${W.agree} of ${n} agree on ${cardinal(W.cons[0])}. Check the sky before you walk in.</span>`}
function sourcesPanel(c,hrs){const W=windSources(c,hrs);const o=c.fc&&c.fc.obs;if(!W&&!o)return '';
  return `<details class="more wsrc"><summary>Wind sources${W?` · ${W.list.length} forecasts`:''}${o?' + live station':''}</summary>
   ${o&&o.dir!=null?`<div class="wobs">${windArrow(o.dir,28)}<div><b>Measured now: ${cardinal(o.dir)} ${o.spd??'–'} mph${o.gust?` · gusts ${o.gust}`:''}</b><div class="sm mut">${esc(o.name||o.id)} weather station · ${esc(fAgo(o.t))}</div></div></div>`:''}
   ${W?`<p class="sm mut" style="margin:8px 0 4px">Average over this hunt (${fTime(hrs[0].t,c.tz)}–${fTime(hrs[hrs.length-1].t+HOUR,c.tz)}). Picks use the consensus: each hour's direction averaged across every source, speed = the middle value.</p>
   <div class="wlist">${W.list.map(x=>`<div class="wrow ${x.ok?'':'off'}">${windArrow(x.v[0],20)}<b>${esc(x.name)}</b><span>${cardinal(x.v[0])} ${x.v[1]} mph</span><small>${x.ok?'✓':'⚠ '+x.dev+'° off'}</small><i>${esc(x.who)}</i></div>`).join('')}
    <div class="wrow cons">${windArrow(W.cons[0],20)}<b>Consensus</b><span>${cardinal(W.cons[0])} ${W.cons[1]} mph</span><small>${W.agree}/${W.list.length}</small><i>What BuckBase uses</i></div></div>`:''}</details>`}
function shiftBanner(c,R){if(!R.wind)return '';const sh=R.wind.shift;
  const unsure=R.hrs.find(h=>h.srcN>=5&&h.agreeN/h.srcN<.6);
  if(sh)return `<div class="shiftban"><b>↻ Wind shift: ${sh.from} at the start → ${sh.to} by ${fTime(sh.at,c.tz)}</b><span>Picks favor stands that work on both winds${unsure?'. Forecasts also disagree on the timing — it could come earlier.':'.'}</span></div>`;
  if(unsure)return `<div class="shiftban maybe"><b>↻ Possible wind change around ${fTime(unsure.t,c.tz)}</b><span>Only ${unsure.agreeN} of ${unsure.srcN} forecasts agree on the direction from then on. Have a backup stand in mind.</span></div>`;
  return ''}
const wxAuto=c=>!c.wxManual;
const wxFor=c=>!wxAuto(c)?{...UI.wx,mode:'manual'}:c.demo?{mode:'demo'}:c.fc?{mode:'live'}:{mode:'none'};
const fcName=c=>{const n=c.fc&&c.fc.models?Object.keys(c.fc.models).length:0;return (c.fc&&c.fc.src==='om'?'Open-Meteo':'National Weather Service')+(n?` + ${n} weather models`:'')};
function wxChip(c){const m=wxFor(c).mode;
  if(m==='demo')return prov('fcst');if(m==='manual')return prov('manual');
  if(m==='live')return prov('comp',`${c.fc.models&&Object.values(c.fc.models).some(r=>r.length)?`Consensus of ${Object.values(c.fc.models).filter(r=>r.length).length+(c.fc.src==='nws'?1:0)} forecasts`:(c.fc.src==='om'?'Open-Meteo':'NWS')+' forecast'} · ${fAgo(c.fc.at)}`);
  return UI.fcBusy||!c.fcErr?prov('off','Getting forecast…'):`<button class="chipbtn" data-act="fcRetry">${SI.warn} Forecast unavailable · Retry</button>`}
/* Wind source control used on Pick and Home: Auto (forecast) or Manual. */
function wxControl(c){const auto=wxAuto(c);
  const st=c.demo?'Sample forecast for the demo camp':c.fc?`${fcName(c)} · updated ${fAgo(c.fc.updated||c.fc.at)}`:UI.fcBusy||!c.fcErr?'Getting the forecast…':'Couldn’t reach the weather service';
  return `<label>Wind</label><div class="seg" role="group" aria-label="Wind source"><button data-act="wxMode" data-m="auto" aria-pressed="${auto}">Auto</button><button data-act="wxMode" data-m="manual" aria-pressed="${!auto}">Manual</button></div>
   ${auto?`<p class="sm ${c.fcErr&&!c.fc&&!c.demo?'':'mut'}" style="margin-top:6px">${esc(st)}${!c.demo?` · <button class="linkbtn" data-act="fcRetry">${c.fc?'Refresh':'Retry'}</button>`:''}${c.fcErr&&!c.fc&&!c.demo?' · or switch to Manual':''}</p>`:''}`;
}

/* ---------- first-run setup ---------- */
function setupState(c){
  return [{k:'property',done:hasGeo(c),t:'Put your property on the map',d:'Import your Google Earth file — stands, property line, trails.'},
    {k:'winds',done:c.stands.length>0&&!c.stands.some(s=>s.needsWind)&&c.stands.some(s=>DIRS.some(d=>s.wind[d])),t:'Grade your stands',d:'A letter, S to F, for every wind — upload a photo of your chart.'},
    {k:'cameras',done:c.cameras.length>0||(!!TACSYNC&&STORE.tacCamp===c.id),t:'Add your cameras',d:'Tactacam photos and camera health.'},
    {k:'invite',done:c.members.length>1||(c.invites||[]).length>0,t:'Invite your camp',d:'Send a text link to everyone who hunts with you.'}];
}
function vSetup(){
  const c=camp();const st=setupState(c);const step=UI.setupStep||st.find(x=>!x.done)?.k||'done';
  const dots=`<ol class="setdots">${st.map((x,i)=>`<li class="${x.done?'done':''} ${x.k===step?'cur':''}"><button data-act="setupGo" data-k="${x.k}" aria-label="Step ${i+1}: ${esc(x.t)}">${x.done?'✓':i+1}</button><span>${esc(x.t)}</span></li>`).join('')}</ol>`;
  let body='';
  if(step==='property')body=`<h2>Put ${esc(c.name)} on the map</h2>
    <p class="mut" style="margin:8px 0 14px">Your stands are already in Google Earth, so we'll bring them straight in — no typing coordinates.</p>
    <ol class="steps big"><li>On a computer, open <b>earth.google.com</b> and find your camp's project.</li><li>Click the <b>⋮</b> next to the project → <b>Export as KML file</b>.</li><li>Tap the button below and pick that file.</li></ol>
    <button class="btn big cu" data-act="importMap">${I.map}Choose my Google Earth file</button>`;
  else if(step==='winds')body=`<h2>Grade your stands</h2>
    <p class="mut" style="margin:8px 0 14px">Every stand gets a letter, S to F, for each wind. Got a chart on paper or in a PDF? Take a picture and upload it — we'll fill in every stand and you check our work.</p>
    <div class="gkey" style="justify-content:flex-start"><span><b>5</b>S</span><span><b>4✓</b>A</span><span><b>4</b>B</span><span><b>3</b>C</span><span><b>2</b>D</span><span><b>1</b>F</span></div>
    <button class="btn big cu" data-act="bulkStands" style="margin-top:14px">${I.photo}Upload my stand chart</button>
    <p class="hint" style="margin-top:10px">${c.stands.length} stand${c.stands.length===1?'':'s'} in this camp${c.stands.filter(s=>s.needsWind).length?` · ${c.stands.filter(s=>s.needsWind).length} still need winds`:''}.</p>`;
  else if(step==='cameras')body=`<h2>Your cameras</h2>
    <p class="mut" style="margin:8px 0 14px">${TACSYNC?`Tactacam is syncing — ${TACSYNC.cameras.length} cameras found.`:'Add your Tactacam cameras by name and which stand each one watches. Automatic photo sync gets switched on by whoever runs your BuckBase site.'}</p>
    ${TACSYNC&&STORE.tacCamp!==c.id?`<button class="btn big cu" data-act="tacUseCamp">Use Tactacam photos in ${esc(c.name)}</button>`:`<button class="btn big cu" data-act="editCam" data-id="">${I.plus}Add a camera</button>`}
    ${c.cameras.length?`<div class="list" style="margin-top:12px">${c.cameras.map(k=>`<div class="li"><b class="grow">${esc(k.name)}</b><span class="sm mut">${esc(standName(c,k.standId)||'')}</span></div>`).join('')}</div>`:''}`;
  else if(step==='invite')body=`<h2>Invite your camp</h2>
    <p class="mut" style="margin:8px 0 14px">Send a link by text. They tap it, type their name, and they're in — you can put them in their family as you go.</p>
    <button class="btn big cu" data-act="invite">${I.chat}Invite someone</button>`;
  else body=`<h2>You're set up</h2><p class="mut" style="margin:8px 0 14px">Head home to pick a stand.</p><a class="btn big cu" href="#home" data-act="setupFinish">Go to ${esc(c.name)}</a>`;
  const idx=st.findIndex(x=>x.k===step);
  return shell('setup',`<div class="setup"><p class="eyebrow-s">Setting up ${esc(c.name)}</p>${dots}<section class="card setcard">${body}</section>
   ${step!=='done'?`<div class="row sp" style="margin-top:12px"><button class="btn ghost" data-act="setupGo" data-k="${idx>0?st[idx-1].k:step}" ${idx<=0?'disabled':''}>${I.back}Back</button><button class="btn" data-act="setupGo" data-k="${st[idx+1]?.k||'done'}">${st[idx].done?'Next':'Skip for now'}${I.chev}</button></div>`:''}</div>`);
}
function homeSetup(c){
  if(c.demo||c.setupHidden)return '';const st=setupState(c);const n=st.filter(x=>x.done).length;if(n===st.length)return '';
  return `<section class="card setupcard"><div class="row sp nw"><div><h2>Finish setting up</h2><p class="sm mut">${n} of ${st.length} done</p></div><button class="btn ghost" data-act="setupHide" aria-label="Hide setup checklist">${I.close}</button></div>
   <div class="meter"><i style="width:${100*n/st.length}%"></i></div>
   <div class="list" style="margin-top:10px">${st.map(x=>`<a class="li" href="#setup" data-act="setupGo" data-k="${x.k}"><span class="sdot ${x.done?'on':''}">${x.done?SI.ok:''}</span><div class="grow"><b>${esc(x.t)}</b><div class="sm mut">${esc(x.d)}</div></div><span class="chev">${I.chev}</span></a>`).join('')}</div></section>`;
}

/* ---------- bulk stand tiers & winds ---------- */
const DWORDS={north:'N',northeast:'NE',east:'E',southeast:'SE',south:'S',southwest:'SW',west:'W',northwest:'NW'};
const STYPES=['Box blind','Ladder stand','Tree stand','Lock-on','Ground blind','Tripod','Other'];
function guessType(s){s=s.toLowerCase();return /box/.test(s)?'Box blind':/ladder/.test(s)?'Ladder stand':/lock|hang/.test(s)?'Lock-on':/ground|pop.?up/.test(s)?'Ground blind':/tripod|tower/.test(s)?'Tripod':/tree|climb/.test(s)?'Tree stand':''}
/* Freeform "good on NW, N" / "faces NE" → letter grades (0–5). Named winds get A, neighbours B, then C, D; "not/avoid" → F. */
function windsFrom(list,mode){
  const w=Object.fromEntries(DIRS.map(d=>[d,1]));
  if(mode==='faces'){const f=list.good[0];if(f){const i=DIRS.indexOf(f);DIRS.forEach((d,j)=>{const k=Math.min((j-i+8)%8,(i-j+8)%8);w[d]=[4,3,2,1,0][k]})}}
  else{for(const d of list.good){const i=DIRS.indexOf(d);w[d]=4;for(const o of[-1,1]){const n=DIRS[(i+o+8)%8];w[n]=Math.max(w[n],3)}for(const o of[-2,2]){const n=DIRS[(i+o+8)%8];w[n]=Math.max(w[n],2)}}}
  for(const d of list.bad)w[d]=0;return w;
}
function parseStandLine(line,opt){
  let s=' '+line.replace(/[–—|;]/g,' - ').replace(/\s+/g,' ')+' ';
  s=s.replace(/north\s*-?\s*east/gi,'northeast').replace(/north\s*-?\s*west/gi,'northwest').replace(/south\s*-?\s*east/gi,'southeast').replace(/south\s*-?\s*west/gi,'southwest');
  const low=s.toLowerCase();
  // where the "data" starts: first tier / number / direction / type token
  const re=/(\s|^)(tier\s*[sabcdf][+-]?|[sabcdf][+-]?\s*-?\s*tier|[abcdf][+-]?(?=\s)|[1-5](?:\/5)?(?=\s|\.|,)|n|ne|e|se|s|sw|w|nw|north|northeast|east|southeast|south|southwest|west|northwest|box|ladder|lock-?on|hang-?on|ground|tripod|tower|tree|faces?|facing|good|best|bad|avoid|not)(?=[\s,.:]|$)/i;
  const m=low.slice(1).search(re);
  let name=(m>0?s.slice(1,m+1):s).replace(/[-:,.\s]+$/,'').replace(/^[-:,.\s\d)]+(?=\D)/,'').trim();
  if(!name)return null;
  const rest=' '+(m>0?low.slice(m+1):'')+' ';
  let tier='';const tm=rest.match(/tier\s*([sabcdf])|\b([sabcdf])\s*-?\s*tier|\s([abcdf])[+-]?(?=[\s,.])/i);if(tm)tier=(tm[1]||tm[2]||tm[3]).toUpperCase();
  if(!tier){const nm=rest.match(/\s([1-5])(?:\/5)?(?=[\s,.]|$)/);if(nm){const n=+nm[1];tier=opt.oneBest?['S','A','B','C','D'][n-1]:['D','C','B','A','S'][n-1]}}
  const type=guessType(rest);
  const faces=/\bfac(e|es|ing)\b/.test(rest);
  const [goodPart,badPart]=rest.split(/\b(?:avoid|bad|not|never|no)\b/);
  const dirs=str=>[...str.matchAll(/(?:^|[\s,/])(northeast|northwest|southeast|southwest|north|south|east|west|ne|nw|se|sw|n|e|s|w)(?=[\s,/.]|$)/g)].map(x=>DWORDS[x[1]]||x[1].toUpperCase()).filter(d=>DIRS.includes(d));
  let good=dirs(goodPart||''),bad=dirs(badPart||'');
  // a lone "S" right after the name is usually the tier, not south
  if(!tier&&/^\s*s\s*[-,]?\s/.test(rest)&&good[0]==='S'){tier='S';good=good.slice(1)}
  return {name,tier,type,good:[...new Set(good)],bad:[...new Set(bad)],mode:faces||opt.mode==='faces'?'faces':'winds',raw:line.trim()};
}
let PDFP=null;
function loadPdfJs(){if(window.pdfjsLib)return Promise.resolve();if(PDFP)return PDFP;
  const add=src=>new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=rej;document.head.appendChild(s)});
  PDFP=add('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js').then(()=>add('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'));return PDFP}
async function pdfText(file){await loadPdfJs();const doc=await pdfjsLib.getDocument({data:await file.arrayBuffer(),disableWorker:true}).promise;let out='';
  for(let i=1;i<=doc.numPages;i++){const pg=await doc.getPage(i);const tc=await pg.getTextContent();let lastY=null;for(const it of tc.items){const y=Math.round(it.transform[5]);if(lastY!==null&&Math.abs(y-lastY)>3)out+='\n';else if(lastY!==null)out+=' ';out+=it.str;lastY=y}out+='\n'}return out}
/* ============ STAND CHART IMPORT: photo / PDF / pasted rows → review → save ============
   Chart numbers: 5 = S · 4✓ = A · 4 = B · 3 = C · 2 = D · 1 = F */
let BULK=null;
const CHECK_RE=/[✓✔√☑✅]|\*|\+|\bc\b|chk|check/i;
function cellGrade(x){
  const s=String(x??'').trim();if(!s)return null;
  if(/^[SABCDF]$/i.test(s))return gradeVal(s);
  const m=s.match(/[1-5]/);if(!m)return null;const n=+m[0];const chk=CHECK_RE.test(s.replace(m[0],''));
  return n===5?5:n===4?(chk?4:3):n===3?2:n===2?1:0;
}
const CELL_TOK=/^([1-5](?:[✓✔√☑✅*+]|c|chk|check)?|[✓✔√☑✅]|[SABCDF])$/i;
/* "Bear Cub 3 4✓ 3 2 1 1 1 1" or "Bear Cub,3,4*,3,2,1,1,1,1" → {name, cells} */
function parseGridLine(line,n=8){
  const t=line.replace(/[✓✔√☑✅]/g,m=>' '+m+' ').replace(/(\d)\s+([✓✔√☑✅])/g,'$1$2').split(/[\s,;|\t]+/).filter(Boolean);
  const cells=[];let i=t.length-1;
  for(;i>=0;i--){const k=t[i];if(!CELL_TOK.test(k))break;if(/^[✓✔√☑✅]$/.test(k)){if(i>0&&/^[1-5]$/.test(t[i-1])){t[i-1]+='✓'}continue}
    if(/^[SABCDF]$/i.test(k)&&cells.length>=n)break;cells.unshift(k)}
  if(cells.length<6)return null;
  let name=t.slice(0,i+1);while(cells.length>n)name.push(cells.shift());
  name=name.join(' ').replace(/[-–—:.\s]+$/,'').replace(/^\d+[.)]\s*/,'').trim();
  return name?{name,cells}:null;
}
const NSTOP=/\b(the|a|an|of|stand|blind|box|ladder|tree|lock-?on|ground)\b/g;
const ntoks=n=>String(n).toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').replace(NSTOP,' ').split(' ').filter(Boolean);
function nameScore(a,b){const A=ntoks(a),B=ntoks(b);if(!A.length||!B.length)return 0;if(A.join(' ')===B.join(' '))return 1.01;
  const sb=new Set(B);const common=A.filter(x=>sb.has(x)).length;if(!common)return 0;return common/Math.max(A.length,B.length)+(common/Math.min(A.length,B.length))*.25}
/* Match chart rows to map stands. Exact names first; a single clear look-alike is matched (flagged);
   when several look-alikes compete (3 "Break in the Fence" on the map, 2 in the chart), ask. */
function matchRows(c,rows){
  const claimed=new Set();
  rows.forEach(r=>{r.cand=[];r.ask=false;r.loose=false;const ex=c.stands.find(s=>nameScore(r.name,s.name)>1);if(ex&&!claimed.has(ex.id)){r.match=ex.id;claimed.add(ex.id)}else r.match=null});
  rows.filter(r=>!r.match).forEach(r=>{r.cand=c.stands.filter(s=>!claimed.has(s.id)).map(s=>[s.id,nameScore(r.name,s.name)]).filter(x=>x[1]>=.5).sort((a,b)=>b[1]-a[1]).map(x=>x[0])});
  const open=rows.filter(r=>!r.match);
  open.forEach(r=>{
    if(!r.cand.length){r.match='new';return}
    const rivals=open.filter(o=>o!==r&&o.cand.some(id=>r.cand.includes(id)));
    if(r.cand.length===1&&!rivals.length){r.match=r.cand[0];r.loose=true}
    else{r.ask=true;r.match=''}
  });
}
function rowWind(r,cols){const w=Object.fromEntries(DIRS.map(d=>[d,0]));if(!r.g)return null;r.g.forEach((v,i)=>{const d=r.dirOrder?DIRS[i]:cols[i];if(d&&v!=null)w[d]=v});return w}
function bestWorst(w){if(!w)return '';const best=DIRS.filter(d=>w[d]>=4),ok=DIRS.filter(d=>w[d]===3),bad=DIRS.filter(d=>w[d]===0);
  return `${best.length?`Best <b>${best.join(', ')}</b>`:ok.length?`Good <b>${ok.join(', ')}</b>`:'No good winds'}${bad.length?` · worst <b>${bad.join(', ')}</b>`:''}`}

function bulkDialog(c){
  openDialog('Grade your stands',`
   <p class="mut" style="margin-top:12px">Upload a picture of your stand chart and we'll fill in every stand's wind grades. You'll check our work before anything is saved.</p>
   <label class="dropzone" for="bkf">${I.photo}<b>Upload a photo or PDF</b><span class="sm mut">One row per stand, one column per wind</span><span class="sm" id="bkfn"></span><input id="bkf" type="file" accept="image/*,application/pdf,.pdf,.txt,.csv"></label>
   <div class="gkey" aria-label="How chart numbers become grades"><span><b>5</b>S</span><span><b>4✓</b>A</span><span><b>4</b>B</span><span><b>3</b>C</span><span><b>2</b>D</span><span><b>1</b>F</span></div>
   <div class="ordiv"><span>or type it</span></div>
   <label for="bk">One stand per line</label><textarea id="bk" rows="6" placeholder="Bear Cub 3 4✓ 3 2 1 1 1 1&#10;Big Oak — S — box blind — good on NW, N">${esc(BULK?.text||'')}</textarea>
   <p class="hint">Numbers go in wind order N, NE, E, SE, S, SW, W, NW (you can change the order on the next screen). Type ✓ or * after a 4 for "really good".</p>
   <details class="more"><summary>If you write directions instead of numbers</summary>
   <div class="seg" role="group" style="margin-top:8px"><button type="button" data-act="bkOpt" data-k="mode" data-v="winds" aria-pressed="${(BULK?.mode||'winds')==='winds'}">Winds that work</button><button type="button" data-act="bkOpt" data-k="mode" data-v="faces" aria-pressed="${BULK?.mode==='faces'}">Way the stand faces</button></div>
   <p class="hint">"Faces NE" means you look northeast, so a NE wind (in your face) grades best and a wind from behind grades F.</p></details>`,
   {submit:'Read it',onSubmit:()=>{
     const f=$('#bkf').files[0];BULK={mode:BULK?.mode||'winds',text:$('#bk').value};
     if(!f&&!BULK.text.trim())throw Error('Upload a photo or PDF, or type at least one stand.');
     readChart(c,f);return false}});
  const fi=$('#bkf');fi.onchange=()=>{const f=fi.files[0];$('#bkfn').textContent=f?'✓ '+f.name:''};
}
function readingDialog(msg){openDialog('Reading your chart',`<div class="scanbox" aria-hidden="true"><i></i></div><p style="margin-top:14px;text-align:center" role="status">${esc(msg)}</p>`)}
async function readChart(c,file){
  try{
    let rows=[],headers=[],src='text';
    if(file){
      const pdf=/\.pdf$/i.test(file.name)||file.type==='application/pdf';
      const textFile=/\.(txt|csv)$/i.test(file.name)||/^text\//.test(file.type);
      if(textFile)BULK.text=(BULK.text?BULK.text+'\n':'')+await file.text();
      else{
        let txt='';if(pdf){readingDialog('Opening the PDF…');txt=await pdfText(file)}
        const gridLines=txt.split(/\n/).map(l=>parseGridLine(l)).filter(Boolean);
        if(gridLines.length>=2){BULK.text=(BULK.text?BULK.text+'\n':'')+txt}
        else{
          readingDialog('Reading the picture — this takes about 20 seconds…');
          const imgs=pdf?await pdfImages(file):[await imageDataURL(file)];
          for(const im of imgs){const j=await aiReadChart(im);rows.push(...j.rows.map(r=>({name:r.name,cells:r.cells,raw:[r.name,...r.cells].join(' ')})));if(j.headers&&j.headers.length)headers=j.headers}
          src='photo';
        }
      }
    }
    // typed / text-PDF lines
    for(const l of (BULK.text||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean)){
      if(/^(stand|name)\b/i.test(l)&&!/\d/.test(l)){const h=l.split(/[\s,;|\t]+/).map(x=>DWORDS[x.toLowerCase()]||x.toUpperCase()).filter(x=>DIRS.includes(x));if(h.length>=6)headers=h;continue}
      const g=parseGridLine(l);if(g){rows.push({...g,raw:l});continue}
      const f=parseStandLine(l.replace(/,(?=\S)/g,', '),{oneBest:false,mode:BULK.mode});
      if(f&&(f.tier||f.good.length||f.type||f.bad.length))rows.push({name:f.name,tier:f.tier,type:f.type,g:(f.good.length||f.bad.length)?DIRS.map(d=>windsFrom(f,f.mode)[d]):null,dirOrder:true,raw:l});
    }
    if(!rows.length)throw Error(file?'We couldn’t find any stand rows in that file. Try a straighter, well-lit photo, or type the rows in.':'Couldn’t find any stands in that. Check the examples.');
    rows.forEach(r=>{if(r.cells&&!r.g)r.g=r.cells.slice(0,8).map(cellGrade)});
    const hd=headers.map(h=>DWORDS[String(h).toLowerCase()]||String(h).toUpperCase()).filter(h=>DIRS.includes(h));
    BULK.cols=hd.length===8&&new Set(hd).size===8?hd:[...DIRS];BULK.hadHeaders=hd.length===8;BULK.src=src;
    matchRows(c,rows);BULK.rows=rows;bulkPreview(c);
  }catch(e){openDialog('Couldn’t read that',`<p style="margin-top:12px">${esc(e.message||'That file could not be read.')}</p><div class="row" style="margin-top:14px"><button class="btn cu" type="button" data-act="bulkStands">Try again</button></div>`)}
}
async function aiReadChart(dataUrl){
  let res;try{res=await fetch('/api/read-stands',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({image:dataUrl})})}catch(e){throw Error('No connection — photo reading needs internet. You can type the rows in instead.')}
  if(res.status===404||res.status===405||res.status===501)throw Error('Photo reading isn’t switched on for this copy of BuckBase yet. Type the rows in instead — it takes a couple of minutes.');
  const j=await res.json().catch(()=>({}));if(!res.ok)throw Error(j.error||'The reader had a problem. Try again.');return j;
}
function imageDataURL(file,max=1800){return new Promise((ok,bad)=>{const u=URL.createObjectURL(file);const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height));const cv=document.createElement('canvas');cv.width=Math.round(im.width*k);cv.height=Math.round(im.height*k);const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);g.drawImage(im,0,0,cv.width,cv.height);URL.revokeObjectURL(u);ok(cv.toDataURL('image/jpeg',.88))};im.onerror=()=>bad(Error('That picture couldn’t be opened. Try a JPEG or PNG.'));im.src=u})}
async function pdfImages(file,max=1800){await loadPdfJs();const doc=await pdfjsLib.getDocument({data:await file.arrayBuffer(),disableWorker:true}).promise;const out=[];
  for(let i=1;i<=Math.min(doc.numPages,3);i++){const pg=await doc.getPage(i);const v0=pg.getViewport({scale:1});const k=max/Math.max(v0.width,v0.height);const v=pg.getViewport({scale:k});
    const cv=document.createElement('canvas');cv.width=Math.round(v.width);cv.height=Math.round(v.height);const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);await pg.render({canvasContext:g,viewport:v}).promise;out.push(cv.toDataURL('image/jpeg',.88))}
  return out}

function bulkPreview(c){
  const rows=BULK.rows,cols=BULK.cols;const ask=rows.filter(r=>r.ask);const grid=rows.some(r=>!r.dirOrder&&r.g);
  const used=new Set(rows.map(r=>r.match).filter(m=>m&&m!=='new'&&m!=='skip'));
  const missing=c.stands.filter(s=>!used.has(s.id));
  const nm=id=>esc(standName(c,id)||'');
  const opts=(r)=>{const head=[['','Pick one…'],...r.cand.map(id=>[id,standById(c,id).name+(used.has(id)&&r.match!==id?' (taken)':'')])];const rest=c.stands.filter(s=>!r.cand.includes(s.id)).sort((a,b)=>a.name.localeCompare(b.name)).map(s=>[s.id,s.name]);
    return [...(r.ask?head:[]),['new','➕ New stand'],['skip','Skip this row'],...(r.ask?[]:r.cand.map(id=>[id,standById(c,id).name])),...rest].filter((o,i,a)=>a.findIndex(x=>x[0]===o[0])===i)};
  const msel=(r,i)=>`<select data-bk="${i}" data-k="match" aria-label="Which stand is ${esc(r.name)}" class="${r.ask&&!r.match?'needpick':''}">${opts(r).map(([v,t])=>`<option value="${esc(v)}" ${r.match===v?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
  const gsel=(r,i,k)=>{const v=r.g[k];return `<select class="gsel wg${v??0}" data-bkg="${i}" data-gk="${k}" aria-label="${esc(r.name)} ${r.dirOrder?DIRS[k]:cols[k]} grade">${[5,4,3,2,1,0].map(x=>`<option value="${x}" ${v===x?'selected':''}>${GRADES[x]}</option>`).join('')}</select>`};
  const rowCard=(r,i)=>{const w=rowWind(r,cols);return `<div class="bkrow ${r.ask?'askrow':''}" id="bkr${i}"><div class="row sp nw"><b>${esc(r.name)}</b>${w?miniRose({wind:w},40):''}</div>
     <div class="f2" style="margin-top:6px"><div>${msel(r,i)}</div><div><select data-bk="${i}" data-k="tier" aria-label="Overall grade"><option value="">Overall grade — keep</option>${TIERS.map(t=>`<option ${r.tier===t?'selected':''}>${t}</option>`).join('')}</select></div></div>
     ${r.loose&&r.match&&standById(c,r.match)?`<p class="sm mut" style="margin-top:4px">Matched to “${nm(r.match)}” by a similar name — change it if that's wrong.</p>`:''}
     ${r.g?`<div class="glist" style="margin-top:8px">${r.g.slice(0,8).map((v,k)=>`<div><small>${r.dirOrder?DIRS[k]:cols[k]}</small>${gsel(r,i,k)}</div>`).join('')}</div><p class="sm" style="margin-top:4px">${bestWorst(w)}</p>`:'<p class="sm mut">No winds in this row — grades stay as they are.</p>'}
     <div class="sm mut">Read as: “${esc(r.raw)}”</div></div>`};
  openDialog(`Check our work · ${rows.length} stand${rows.length===1?'':'s'}`,`
   <p class="mut" style="margin-top:12px">${BULK.src==='photo'?'Here’s what we read from your picture. ':''}Compare it with your chart, fix anything that's off, then save.</p>
   ${ask.length?`<div class="askbox"><h3>${SI.warn} Which stand is which?</h3><p class="sm">These names match more than one stand on your map. Pick the right one for each.</p>
     ${ask.map(r=>{const i=rows.indexOf(r);return `<div class="askline"><b>${esc(r.name)}</b>${msel(r,i)}</div>`}).join('')}
     ${(()=>{const all=[...new Set(ask.flatMap(r=>r.cand))];const others=all.filter(id=>!used.has(id));const done=ask.every(r=>r.match);
       return done?(others.length?`<p class="sm" style="margin-top:8px">Not in this chart: ${others.map(nm).join(', ')} — ${others.length===1?'it keeps its':'they keep their'} current grades.</p>`:''):`<p class="sm mut" style="margin-top:8px">On your map: ${all.map(nm).join(', ')}.</p>`})()}</div>`:''}
   ${grid?`<label>Columns in your chart${BULK.hadHeaders?'':' (your chart had no headings — we assumed N first, going clockwise)'}</label><div class="glist colmap">${cols.map((d,k)=>`<div><small>Col ${k+1}</small><select data-bkcol="${k}" aria-label="Column ${k+1} direction">${DIRS.map(x=>`<option ${x===d?'selected':''}>${x}</option>`).join('')}</select></div>`).join('')}</div>`:''}
   ${rows.map(rowCard).join('')}
   ${missing.length?`<details class="more"><summary>${missing.length} stand${missing.length===1?'':'s'} on your map aren't in this chart</summary><p class="sm">${missing.map(s=>esc(s.name)).join(', ')}. They keep their current grades.</p></details>`:''}`,
   {submit:`Save ${rows.filter(r=>r.match!=='skip').length} stands`,onSubmit:()=>{
     const pick=rows.find(r=>!r.match);if(pick){$('#bkr'+rows.indexOf(pick))?.scrollIntoView({block:'center'});throw Error(`Pick which stand “${pick.name}” is (or choose Skip).`)}
     const seen={};for(const r of rows){if(r.match==='new'||r.match==='skip')continue;if(seen[r.match])throw Error(`“${r.name}” and “${seen[r.match]}” both point at ${standById(c,r.match).name}. Change one of them.`);seen[r.match]=r.name}
     if(new Set(cols).size!==8)throw Error('Two columns are set to the same direction. Check the column headings.');
     let up=0,add=0;
     for(const r of rows){if(r.match==='skip')continue;const w=rowWind(r,cols);
       let s=r.match!=='new'&&standById(c,r.match);
       if(!s){s={id:newId('s'),name:r.name,tier:'Unrated',type:'Box blind',wind:Object.fromEntries(DIRS.map(d=>[d,0])),travel:0,crossing:false,route:'',coords:'',link:'',feederId:null,cameraId:null,plotId:null,notes:'',condition:'Good',x:500,y:320,src:'user'};c.stands.push(s);add++}else up++;
       if(r.tier)s.tier=r.tier;if(r.type)s.type=r.type;if(w){s.wind=w;s.needsWind=false}s.edited=true}
     BULK=null;syncStandXY(c);toast(`${up} stand${up===1?'':'s'} graded${add?`, ${add} added — place ${add===1?'it':'them'} on the map`:''}`);setTimeout(()=>burst(),150);
   }});
}

/* ---------- quick "log a hunt" (no saved plan needed) ---------- */
function quickCheckin(c){const ns=nextSession(c);const today=ymdOf(now(),c.tz);const ses=localHour(now(),c.tz)<12?'AM':'PM';
  const mine=c.reservations.find(r=>r.ymd===today&&r.session===ses&&r.by===c.me);
  checkinDialog(c,{id:'quick',ymd:today,session:ses,standIds:mine?[mine.standId]:[],quick:true})}

/* ---------- month calendar ---------- */
function vCalMonth(){
  const c=camp();const today=ymdOf(now(),c.tz);const ym=UI.calMonth||today.slice(0,7);const [y,m]=ym.split('-').map(Number);
  const first=new Date(Date.UTC(y,m-1,1)).getUTCDay(),n=new Date(Date.UTC(y,m,0)).getUTCDate();
  const shift=k=>{const d=new Date(Date.UTC(y,m-1+k,1));return d.toISOString().slice(0,7)};
  let cells='';for(let k=0;k<first;k++)cells+='<div class="mc empty"></div>';
  const monthEvents=[];
  for(let d=1;d<=n;d++){const ymd=`${ym}-${String(d).padStart(2,'0')}`;const di=dayInfo(c,ymd);
    const bars=[...di.events.map(e=>`<span class="evbar ${e.kind==='work'?'work':'event'} ${e.status==='Suggested'?'sug':''}">${esc(e.name)}</span>`),...di.projects.map(p=>`<span class="evbar proj">${esc(p.title)}</span>`)].join('');
    cells+=`<button class="mc ${di.top?'s-'+di.top:''} ${ymd===today?'today':''} ${ymd<today?'past':''}" data-act="day" data-y="${ymd}" aria-label="${esc(fDayLong(ymdDate(c,ymd),c.tz))}${di.seasons.length?': '+esc(di.seasons.map(e=>e.name).join(', ')):''}"><span class="dn">${d}</span>${bars}</button>`}
  for(const e of c.events){if(e.start.slice(0,7)===ym||(e.end||e.start).slice(0,7)===ym||(e.start<ym+'-01'&&(e.end||e.start)>ym+'-31'))monthEvents.push(e)}
  monthEvents.sort((a,b)=>a.start.localeCompare(b.start));
  const openNow=c.events.filter(e=>e.kind==='season'&&DEER.includes(e.cat)&&inRange(today,e));
  const label=fmtr('UTC',{month:'long',year:'numeric'}).format(new Date(Date.UTC(y,m-1,15)));
  const projs=c.projects.filter(p=>p.status!=='Done').sort((a,b)=>(a.due||'9').localeCompare(b.due||'9'));
  return shell('calendar',`<div class="calhead"><button class="btn" data-act="calM" data-m="${shift(-1)}" aria-label="Previous month">${I.back}</button><h1>${esc(label)}</h1><button class="btn" data-act="calM" data-m="${shift(1)}" aria-label="Next month">${I.chev}</button>
   ${ym!==today.slice(0,7)?`<button class="btn ghost" data-act="calM" data-m="${today.slice(0,7)}">Today</button>`:''}<button class="btn ghost" data-act="calView" data-v="season">Whole season</button></div>
  ${openNow.length?`<p style="margin:6px 0 10px"><b>Open today:</b> ${openNow.map(e=>esc(e.name)).join(' · ')}</p>`:''}
  <div class="row" style="margin-bottom:12px"><button class="btn cu" data-act="addEvent" data-k="work">${I.plus}Suggest a date</button><button class="btn pri" data-act="addEvent" data-k="event" data-st="Expected">${I.plus}Add event</button></div>
  <div class="mgridc"><div class="wdh">${'Sun Mon Tue Wed Thu Fri Sat'.split(' ').map(x=>`<span>${x}</span>`).join('')}</div><div class="mcells">${cells}</div></div>
  <div class="lg" style="margin:12px 0"><span><i class="lgs gun"></i>Firearms open</span><span><i class="lgs prim"></i>Primitive</span><span><i class="lgs youth"></i>Youth</span><span><i class="lgs arch"></i>Archery</span><span><i class="lgb work"></i>Work day</span><span><i class="lgb event"></i>Camp event</span><span><i class="lgb sug"></i>Suggested</span></div>
  <p class="sm mut">Dotted outline = a season is open. Solid bar = a date your camp set. Tap a day for details.</p>
  <section class="sec"><div class="sech"><h2>This month</h2></div>${monthEvents.length?`<div class="list">${monthEvents.map(e=>`<div class="li evrow"><span class="when">${esc(fRange(c,e))}</span><div class="grow"><b>${esc(e.name)}</b> ${e.kind==='work'||e.kind==='event'?stat(e.status==='Expected'?'ok':'warn',e.status==='Expected'?'Set':'Suggested'):''}<div class="sm mut">${e.kind==='season'?esc(CATN[e.cat]||'Season'):e.kind==='work'?'Work day':'Camp event'}${e.note?' · '+esc(e.note):''}</div></div>${e.kind!=='season'&&e.status==='Suggested'&&can(c,'admin')?`<button class="btn" data-act="okEvent" data-id="${esc(e.id)}">Make it official</button>`:''}<button class="btn ghost" data-act="editEvent" data-id="${esc(e.id)}">Edit</button></div>`).join('')}</div>`:'<div class="empty">Nothing this month.</div>'}</section>
  <section class="sec"><div class="sech"><h2>Projects · ${projs.length}</h2><a href="#projects">All projects</a></div>
   <button class="btn cu" data-act="editProj" data-id="">${I.plus}Suggest a project</button>
   <div class="list" style="margin-top:10px">${projs.slice(0,6).map(p=>`<a class="li" href="#projects"><div class="grow"><b>${esc(p.title)}</b><div class="sm mut">${esc(p.status)}${p.due?' · due '+esc(fDay(ymdDate(c,p.due),c.tz)):p.timeframe?' · '+esc(p.timeframe):''}${p.votes.length?` · +${p.votes.length}`:''}</div></div><span class="chev">${I.chev}</span></a>`).join('')||'<div class="empty">No open projects.</div>'}</div></section>`);
}

/* ---------- camp settings (replaces "Camp management") ---------- */
const APP_VERSION='0.14';
const SITE={contact:''}; // site owner's email for the Contact page — set this once you have one
function vSettings(){
  const c=camp();
  const link=(h,ic,t,d)=>`<a class="li" href="#${h}">${ic}<div class="grow"><b>${t}</b><div class="sm mut">${d}</div></div><span class="chev">${I.chev}</span></a>`;
  return shell('settings',`${head('Settings',esc(c.name))}
  <div class="grid2">
   <div class="card"><h2>${esc(c.name)}</h2><dl class="kv" style="margin-top:8px"><dt>Town</dt><dd>${esc(c.place||'—')}</dd><dt>Game</dt><dd>${esc((c.species||[]).join(', '))}</dd></dl>
    <div class="row" style="margin-top:10px"><button class="btn" data-act="editCamp">${I.edit}Edit camp</button>${!c.demo?`<a class="btn ghost" href="#setup">Setup walkthrough</a>`:''}</div></div>
   <div class="card"><h2>Members · ${c.members.length}</h2><p class="sm mut" style="margin-top:6px">Send someone a link by text. They tap it and type their name.</p>
    <div class="row" style="margin-top:10px"><button class="btn cu" data-act="invite">${I.chat}Invite someone</button><a class="btn ghost" href="#families">Members & families</a></div></div>
   <div class="card"><h2>Wind</h2><p class="sm mut" style="margin-top:6px">Auto pulls the forecast for your camp from the National Weather Service (Open-Meteo as backup) and keeps it fresh, so it's ready when you wake up. Manual lets you type it in.</p>
    <div class="seg" role="group" aria-label="Default wind source" style="margin-top:10px"><button data-act="wxMode" data-m="auto" aria-pressed="${!c.wxManual}">Auto</button><button data-act="wxMode" data-m="manual" aria-pressed="${!!c.wxManual}">Manual</button></div>
    <p class="sm" style="margin-top:8px">${c.demo?'The sample camp uses a sample forecast.':c.fc?`${esc(fcName(c))} · updated ${esc(fAgo(c.fc.updated||c.fc.at))}`:'No forecast yet'}</p>
    <label class="check"><input type="checkbox" data-act="typeWind" ${c.typeWind!==false?'checked':''}>Let stand type adjust the wind grade</label><p class="hint" style="margin-top:0">On a C or D wind, a box blind counts half a grade better and a ground blind half a grade worse.</p></div>
   <div class="card"><h2>Appearance</h2><div class="seg" role="group" aria-label="Theme" style="margin-top:10px">${['system','light','dark'].map(t=>`<button data-act="theme" data-t="${t}" aria-pressed="${STORE.prefs.theme===t}">${t==='system'?'Match phone':t[0].toUpperCase()+t.slice(1)}</button>`).join('')}</div>
    <label class="check"><input type="checkbox" data-act="calmMotion" ${STORE.prefs.calm?'checked':''}>Less motion</label></div>
   <div class="card"><h2>Equipment</h2><div class="list" style="margin-top:8px">${c.equipment.map(e=>`<div class="li"><div class="grow"><b>${esc(e.name)}</b><div class="sm mut">${esc(e.notes||'')}${e.due?' · due '+esc(fDay(e.due,c.tz)):''}</div></div>${stat(e.status==='Good'?'ok':'warn',e.status)}</div>`).join('')||'<div class="empty">None.</div>'}</div></div>
   <div class="card"><h2>Food plots</h2><div class="list" style="margin-top:8px">${c.plots.map(p=>`<div class="li"><div class="grow"><b>${esc(p.name)}</b><div class="sm mut">${p.acres} ac · ${esc(p.crop)}</div></div></div>`).join('')||'<div class="empty">None.</div>'}</div></div>
  </div>
  <section class="sec"><div class="sech"><h2>Help & info</h2></div><div class="list">
   ${link('help',I.book,'Help','How BuckBase picks stands, grades and the forecast')}
   ${link('about',I.stand,'About BuckBase','Version '+APP_VERSION+' · what it is and isn’t')}
   ${link('privacy',I.lock,'Privacy','What’s stored, where, and what leaves your phone')}
   ${link('contact',I.chat,'Contact & feedback','Report a problem or suggest something')}
   ${link('sources',I.plug,'What’s connected','Weather, maps, cameras and their status')}</div></section>
  <section class="sec"><div class="sech"><h2>Your data</h2></div><div class="card"><div class="row"><button class="btn" data-act="copyJson">Copy all data</button>${c.demo?`<button class="btn" data-act="resetDemo">Reset sample camp</button>`:''}<a class="btn" href="#camps">Switch camp</a><button class="btn ghost" data-act="signout">Sign out</button></div></div></section>
  ${can(c,'admin')?`<section class="sec"><div class="danger-zone"><h2>Delete this camp</h2><p class="sm" style="margin-top:6px">Removes ${esc(c.name)} — stands, kills, photos, members and history — from this phone. This can't be undone.</p>
   <button class="btn danger" data-act="delCamp" style="margin-top:10px">Delete ${esc(c.name)}…</button></div></section>`:''}`);
}
function delCampDialog(c){
  const n={stands:c.stands.length,kills:allKills(c).length,members:c.members.length,photos:c.records.filter(r=>r.photo||r.photoId).length};
  openDialog(`Delete ${c.name}?`,`
   ${statusBox('bad','This is permanent',`Everything in ${c.name} is erased from this phone: ${n.stands} stands, ${n.kills} kills, ${n.members} members, the calendar, Wanted board and all history. There is no undo.`)}
   <p class="sm" style="margin-top:12px">Want a copy first? <button type="button" class="linkbtn" data-act="copyJson">Copy all data</button> and paste it somewhere safe.</p>
   <label for="delname">Type the camp name to confirm: <b>${esc(c.name)}</b></label><input id="delname" name="confirm" autocomplete="off" autocapitalize="off" spellcheck="false">`,
   {submit:'Delete camp forever',danger:true,onSubmit:v=>{
     if(String(v.confirm||'').trim().toLowerCase()!==c.name.trim().toLowerCase())throw Error('The name doesn’t match. Type it exactly as shown.');
     for(const r of c.records)for(const k of['photo','photoId'])if(r[k])try{PhotoDB.del(r[k])}catch(e){}
     STORE.camps=STORE.camps.filter(x=>x!==c);STORE.campId=STORE.camps[0]?.id||null;
     toast(`${c.name} deleted`);location.hash='camps';
   }});
}
function infoPage(route,title,body){return shell(route,`${head(title,'')}<article class="prose card">${body}</article>`)}
/* Ideas list: planned ones (same list as IDEAS.md in the repo) + your own notes, saved on this phone. */
const IDEAS=[
 ['Shared photo uploads','Kill, Wanted-poster and stand photos stored in Cloudflare file storage (free to 10 GB), shrunk and GPS-stripped, so every phone sees them. Today they stay on the phone that took them.'],
 ['Share all camp data between phones','Stands, camera-to-stand matches, calendar, kills, Wanted board and settings in the shared database, like photo tags already are.'],
 ['Buck/doe model trained on our cameras','Once there are a few hundred Buck and Doe tags each. Runs free on GitHub like the current tagging.'],
 ['Tag at full resolution','Run the wildlife AI on the full-size photo during each sync instead of the small copy, for fewer "not sure" calls.'],
 ['Keep the site fast as photos pile up','Split older months of photo details into separate files (about 5 MB a month at 24 cameras).'],
 ['Older Tactacam photos','Pull in photos from before Nov 19, 2026.'],
 ['Morning-of alerts on your phone','For example: "Wind now shifts SW at 7:40 — your stand grades D on SW."'],
 ['Season and year-over-year charts','Rut timing, this month vs. last year — once a season of data exists.'],
 ['Contact page email','Set the address Contact messages go to.']];
function vIdeas(){const mine=STORE.ideas||[];
  return shell('ideas',`${head('Ideas','Things we might add, depending on how BuckBase gets used.')}
   <section class="sec"><div class="sech"><h2>Your ideas · ${mine.length}</h2></div>
    <form id="ideaform" class="row nw" style="gap:8px"><input id="ideain" placeholder="Write an idea…" maxlength="200" style="flex:1"><button class="btn cu" type="submit">${I.plus}Add</button></form>
    <div class="list" style="margin-top:10px">${mine.map((x,i)=>`<div class="li"><div class="grow"><b>${esc(x.t)}</b><div class="sm mut">${esc(fDay(x.at,camp().tz))}</div></div><button class="btn ghost" data-act="ideaDel" data-i="${i}" aria-label="Remove">${I.close}</button></div>`).join('')||'<div class="empty">Nothing yet. Jot ideas here as they come up.</div>'}</div>
    <p class="hint">Saved on this phone.</p></section>
   <section class="sec"><div class="sech"><h2>On the list · ${IDEAS.length}</h2></div><div class="list">${IDEAS.map(([t,d],i)=>`<div class="li"><span class="rank">${i+1}</span><div class="grow"><b>${esc(t)}</b><div class="sm mut">${esc(d)}</div></div></div>`).join('')}</div></section>`)}
function vAbout(){return infoPage('about','About BuckBase',`
  <p><b>BuckBase</b> is a hunting camp's notebook: where the stands are, which ones suit today's wind, what the cameras saw, who killed what, and what needs doing before opening day.</p>
  <h3>What it does</h3><ul><li>Ranks your stands for a hunt from their wind grades, overall grade, recent activity and rest.</li><li>Keeps the property map, feeders, calendar, kills, Wanted board and Hall of Fame in one place.</li><li>Pulls the wind forecast automatically for your camp's location.</li></ul>
  <h3>What it doesn't do</h3><ul><li>It doesn't predict where deer are. The fit score ranks options; it isn't a chance of seeing deer.</li><li>Feeder levels are estimates from your fill dates, not sensor readings.</li><li>Forecasts can be wrong. Check the sky before you walk in.</li></ul>
  <h3>Version</h3><p>BuckBase ${APP_VERSION}. Made for The Bluffs and camps like it. Weather from the National Weather Service and Open-Meteo; maps by Esri; stream lines from USGS.</p>`)}
function vHelp(){const q=(t,a)=>`<details class="more"><summary>${t}</summary><div class="sm">${a}</div></details>`;return infoPage('help','Help',`
  ${q('How are stands graded?','Every stand gets a letter for each of the 8 wind directions (where the wind blows <b>from</b>): S is the best, then A, B, C, D, and F means don’t hunt it on that wind. A stand also has one overall grade. Edit both from the stand’s page → Edit stand.')}
  ${q('Can I grade all my stands at once?','Yes. Stands → All stands → <b>Grade stands</b>. Upload a photo or PDF of your chart (rows of stands, columns of winds, numbers 1–5) or type the rows. Chart numbers become letters: 5 = S, 4✓ = A, 4 = B, 3 = C, 2 = D, 1 = F. You’ll see everything on a “Check our work” screen before it’s saved, and if a name could be two stands on your map, BuckBase asks which.')}
  ${q('Where does the wind come from?','Auto (the default) loads the National Weather Service hourly forecast for your camp spot, and Open-Meteo if the Weather Service is down. It refreshes every few minutes while the app is open. Switch to Manual on Pick my stand to type it in yourself.')}
  ${q('What does “Forecast unavailable” mean?','Your phone couldn’t reach either weather service — usually no signal. Tap Retry, or switch to Manual.')}
  ${q('How does Pick my stand rank stands?','Wind 50 points, overall grade 20, recent activity 20, rest 10. Stands someone else reserved or marked unsafe are listed separately. Tap “How the fit score works” on that page for the details.')}
  ${q('How do I put my property on the map?','Property → Map → Import. Bring the KMZ/KML file from Google Earth; stands, trails and boundaries come in, and you can add, move or delete stands right on the map.')}
  ${q('How do I invite my camp?','Settings → Invite someone. Type their name and tap Text it.')}
  <p class="sm mut" style="margin-top:14px">Still stuck? <a href="#contact">Contact us</a>.</p>`)}
function vPrivacy(){return infoPage('privacy','Privacy',`
  <p class="sm mut">Plain-language summary of how this version of BuckBase handles your information.</p>
  <h3>Stored on your phone</h3><p>Your camps, stands, kills, members and settings are saved in this browser (local storage). Photos are saved in this browser's photo store (IndexedDB). There is no BuckBase account server yet, so we don't receive or keep any of it. Clearing your browser data or using “Delete this camp” erases it.</p>
  <h3>What leaves your phone</h3><ul>
   <li><b>Weather:</b> your camp's coordinates go to the National Weather Service (api.weather.gov) and Open-Meteo to fetch the forecast.</li>
   <li><b>Maps:</b> the map area you look at is requested from Esri's map and satellite tile servers; stream lines come from USGS.</li>
   <li><b>Reading a stand chart:</b> when you upload a chart photo or scanned PDF, that image is sent to our site's reader on Cloudflare (Workers AI) to turn it into text. It isn't saved there.</li>
   <li><b>Fonts and libraries</b> load from Google Fonts and cdnjs (Cloudflare), which see your IP address like any website.</li>
   <li><b>Invite texts</b> are sent by your own Messages app — BuckBase doesn't send them.</li></ul>
  <h3>Not collected</h3><p>No ads, no analytics, no tracking cookies, no selling of data.</p>
  <h3>Camera photos</h3><p>If your camp turns on Tactacam sync, photos are fetched by your camp's own GitHub automation using credentials stored as GitHub secrets — never in the app. GPS details are stripped from published photos.</p>
  <h3>Questions</h3><p><a href="#contact">Contact us</a>.</p>`)}
function vContact(){const c=camp();return infoPage('contact','Contact & feedback',`
  <p>Found something broken, or have an idea? Tell us. Include what you tapped and what you expected.</p>
  <form id="contactform" data-act="contactSend"><label for="ct">What's it about?</label><select id="ct" name="topic"><option>Something isn't working</option><option>Idea or request</option><option>Question</option><option>Privacy</option></select>
   <label for="cm">Message</label><textarea id="cm" name="msg" rows="6" required></textarea>
   <label class="check"><input type="checkbox" name="diag" checked>Include app version and device type (no camp data)</label>
   <div class="row" style="margin-top:12px"><button class="btn cu" type="submit">${I.chat}${SITE.contact?'Send email':'Copy message'}</button></div></form>
  <p class="sm mut" style="margin-top:10px">${SITE.contact?`Opens your email app addressed to ${esc(SITE.contact)}.`:'Paste it into a text or email to whoever runs your camp’s BuckBase.'}</p>`)}

/* ============ DIALOGS ============ */
const dlg=$('#dlg');
function openDialog(title,body,{submit='Save',onSubmit,cancel='Cancel',danger,extra=''}={}){
  dlg.innerHTML=`<form method="dialog" id="df" novalidate><div class="dh"><h2>${esc(title)}</h2><button type="button" class="btn ghost" data-act="close" aria-label="Close">${I.close}</button></div>
  <div class="db">${body}<p class="hint" id="derr" role="alert" style="color:var(--bad)"></p>${extra}</div>
  ${onSubmit?`<div class="df"><button type="button" class="btn" data-act="close">${cancel}</button><button type="submit" class="btn ${danger?'danger':'cu'}">${submit}</button></div>`:''}</form>`;
  if(!dlg.open)dlg.showModal();
  const f=$('#df');f.onsubmit=e=>{e.preventDefault();if(!onSubmit)return;try{const v=Object.fromEntries(new FormData(f));f.querySelectorAll('input[type=checkbox]').forEach(cb=>{if(cb.name&&!cb.dataset.multi)v[cb.name]=cb.checked});
    f.querySelectorAll('[data-multi]').forEach(cb=>{(v[cb.name+'[]']=v[cb.name+'[]']||[]);if(cb.checked)v[cb.name+'[]'].push(cb.value)});
    if(onSubmit(v)!==false){save();dlg.close();render()}}catch(err){$('#derr').textContent=err.message}};
  setTimeout(()=>{const fi=dlg.querySelector('.db input:not([type=hidden]),.db select,.db button');fi&&fi.focus()},30);
}
function confirmDialog(title,text,label,fn){openDialog(title,`<p style="margin-top:12px">${esc(text)}</p>`,{submit:label,danger:true,onSubmit:()=>{fn();}})}
function toast(t){const d=document.createElement('div');d.className='toast';d.setAttribute('role','status');d.textContent=t;document.body.appendChild(d);setTimeout(()=>d.remove(),2600)}
const fld=(n,l,v='',type='text',a='')=>`<label for="i_${n}">${l}</label><input id="i_${n}" name="${n}" type="${type}" value="${esc(v)}" ${a}>`;
const sel=(n,l,opts,v)=>`<label for="i_${n}">${l}</label><select id="i_${n}" name="${n}">${opts.map(o=>{const[val,lab]=Array.isArray(o)?o:[o,o];return `<option value="${esc(val)}" ${String(val)===String(v)?'selected':''}>${esc(lab)}</option>`}).join('')}</select>`;
const stepper=(n,l,v=0)=>`<label>${l}</label><div class="stepper"><button type="button" data-act="step" data-n="${n}" data-d="-1" aria-label="Fewer">−</button><output id="o_${n}">${v}</output><button type="button" data-act="step" data-n="${n}" data-d="1" aria-label="More">+</button></div><input type="hidden" name="${n}" id="h_${n}" value="${v}">`;

function planDialog(c,p){
  const isNew=!p;const ns=nextSession(c);
  p=p||{ymd:UI.pickYmd||ns.ymd,session:UI.pickSes||ns.ses,standIds:[...c.shortlist],brief:'04:30',depart:'05:15',end:'09:30',notify:{briefing:true,changes:true,depart:true,checkin:true}};
  const today=ymdOf(now(),c.tz);const days=Array.from({length:7},(_,i)=>addDays(today,i));
  const ids=[...new Set([...p.standIds,...c.shortlist])];
  openDialog(isNew?'Monitor these stands':'Edit hunt plan',`
   ${sel('ymd','Hunt day',days.map(d=>[d,fDay(atLocal(d,'12:00',c.tz),c.tz)]),p.ymd)}${sel('session','Session',[['AM','Morning'],['PM','Evening']],p.session)}
   <label>Candidate stands</label><div class="chips">${ids.map(id=>`<label><input type="checkbox" name="st" data-multi value="${esc(id)}" ${p.standIds.includes(id)?'checked':''}>${esc(standName(c,id)||id)}</label>`).join('')}</div>
   <p class="hint">Saving doesn't reserve a stand. Reserve from the picker if you want to hold it.</p>
   <div class="f3">${fld('brief','Briefing at',p.brief,'time','required')}${fld('depart','Leave camp',p.depart,'time')}${fld('end','Done by',p.end,'time','required')}</div>
   <label>Notify me about</label>${[['briefing','Morning-of briefing'],['changes','Meaningful changes only (wind shift ≥45°, best stand changes, stand unavailable, creek or rain changes)'],['depart','Departure reminder'],['checkin','“How was your hunt?” afterwards']].map(([k,l])=>`<label class="check"><input type="checkbox" name="n_${k}" ${p.notify[k]?'checked':''}>${l}</label>`).join('')}
   <p class="hint">${SI.unk} Push notifications aren't connected in this prototype — preferences are saved and the briefing can be previewed.</p>`,
   {submit:isNew?'Save plan':'Save changes',onSubmit:v=>{
     const st=v['st[]']||[];if(!st.length)throw Error('Choose at least one stand.');
     const np={...p,ymd:v.ymd,session:v.session,standIds:st,brief:v.brief,depart:v.depart,end:v.end,notify:{briefing:v.n_briefing,changes:v.n_changes,depart:v.n_depart,checkin:v.n_checkin}};
     np.snapshot=snapshotFor(c,np.ymd,np.session,st,wxFor(c),now());
     if(isNew){np.id=newId('pl');np.created=now();np.src='user';np.done=null;c.plans.unshift(np);c.shortlist=[];toast('Plan saved');location.hash='plans'}
     else Object.assign(p,np);
   }});
}
function checkinDialog(c,p){
  const first=`<p class="mut" style="margin:10px 0 14px">${esc(sesLabel(c,p.ymd,p.session))}</p><div class="outcome">
    <button type="button" class="btn" data-act="outcome" data-o="Saw nothing">${SI.unk}Didn't see anything</button>
    <button type="button" class="btn" data-act="outcome" data-o="Saw wildlife">${I.eye}Saw wildlife</button>
    <button type="button" class="btn" data-act="outcome" data-o="Harvested">${I.target}Harvested an animal</button></div>
    <p class="hint" style="margin-top:14px">Empty sits matter — they tell BuckBase which stands are quiet.</p>
    <button type="button" class="btn ghost" data-act="skipCheckin" data-id="${p.id}" style="margin-top:6px">Skip for now</button>`;
  openDialog('How was your hunt?',first);
  dlg.dataset.plan=p.id;
}
function checkinDetails(c,p,outcome){
  const opts=p.standIds.map(id=>[id,standName(c,id)||'Removed stand']).concat(c.stands.filter(s=>!p.standIds.includes(s.id)).map(s=>[s.id,s.name]));
  openDialog(outcome==='Saw nothing'?'Logged: nothing seen':outcome,`
   ${sel('stand','Stand you hunted',opts,p.standIds[0])}
   ${outcome!=='Saw nothing'?`<div class="f2"><div>${stepper('bucks','Bucks',0)}</div><div>${stepper('does','Does',outcome==='Saw wildlife'?1:0)}</div></div>
    <label>Other wildlife</label><div class="chips">${[...new Set([...(c.species||[]).filter(x=>!['Buck','Doe'].includes(x)),'Coyote'])].map(o=>`<label><input type="checkbox" name="oth" data-multi value="${o}">${o}</label>`).join('')}</div>
    <label>When</label><div class="chips">${['First hour','Mid-hunt','Last hour'].map(o=>`<label><input type="checkbox" name="tm" data-multi value="${o}">${o}</label>`).join('')}</div>`:''}
   ${outcome==='Harvested'?`${sel('sex','What did you kill?',[...new Set([...(c.species||[]),'Other'])],(c.species||['Buck'])[0])}<div class="f2"><div>${fld('hpts','Points','','number','min="0" inputmode="numeric"')}</div><div>${fld('hlb','Weight (lb)','','number','min="0" inputmode="numeric"')}</div></div>`:''}
   <details class="more" ${outcome==='Harvested'?'open':''}><summary>Notes & photos (optional)</summary>${fld('notes','Notes')}<label for="i_photos">Photos</label><input id="i_photos" type="file" accept="image/*" multiple></details>
   <p class="hint">Saved with the stand, you, the date and ${c.demo?'the demo forecast for that hunt':'any wind you entered'}.</p>`,
   {submit:'Save',onSubmit:v=>{
     const b=+v.bucks||0,d=+v.does||0;const {hrs}=windowHours(c,p.ymd,p.session,wxFor(c));const ws=summarizeWind(hrs);
     const files=[...($('#i_photos')?.files||[])];const ids=files.map(()=>newId('ph'));
     const r={id:newId('r'),kind:'sit',standId:v.stand,hunter:c.me,t:atLocal(p.ymd,p.session==='AM'?'06:00':'15:30',c.tz),session:p.session,outcome,deer:b+d,bucks:b,does:d,other:v['oth[]']||[],times:v['tm[]']||[],
       notes:v.notes||'',wx:ws?{dir:ws.dir,spd:ws.spd,src:wxFor(c).mode==='demo'?'demo':'manual'}:null,src:'user'};
     if(outcome==='Harvested')r.harvest={species:v.sex,pts:v.hpts?+v.hpts:null,lb:v.hlb?+v.hlb:null,spread:null,detail:'',photos:ids};
     c.records.unshift(r);if(!p.quick)p.done={outcome,standId:v.stand,at:now()};storePhotos(files,ids);if(outcome==='Harvested')setTimeout(()=>burst(),120);toast(outcome==='Harvested'?'Logged — it\'s on the Kills page':'Hunt logged');
   }});
}
function recordDialog(c,kind,standId){
  openDialog(kind==='harvest'?'Add kill':'Add record',`
   ${sel('kind','Type',[['sighting','Sighting'],['sit','Sit (stand hunt)'],['maint','Maintenance']],kind)}<p class="hint">Got one? Use <b>Add kill</b> so it lands on the Kills page with photos.</p>
   ${sel('stand','Stand',[['','Camp / other'],...c.stands.map(s=>[s.id,s.name])],standId)}
   ${fld('when','Date & time',fmtr(c.tz,{year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()).replace(/(\d+)\/(\d+)\/(\d+)/,'$3-$1-$2')+'T'+fmtr(c.tz,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date()),'datetime-local','required')}
   <div class="f2"><div>${stepper('bucks','Bucks',kind==='harvest'?1:0)}</div><div>${stepper('does','Does',0)}</div></div>
   ${fld('notes','Notes')}`,
   {submit:'Save record',onSubmit:v=>{
     const [d,tm]=v.when.split('T');if(!d)throw Error('Enter a date.');const t=atLocal(d,tm||'12:00',c.tz);if(t>now()+HOUR)throw Error('That time is in the future.');
     const b=+v.bucks||0,dd=+v.does||0;
     const r={id:newId('r'),kind:v.kind,standId:v.stand,hunter:c.me,t,deer:b+dd,bucks:b,does:dd,other:[],notes:v.notes,src:'user',outcome:v.kind==='harvest'?'Harvested':b+dd?'Saw wildlife':'Saw nothing',session:localHour(t,c.tz)<12?'AM':'PM'};
     c.records.unshift(r);c.records.sort((a,b)=>b.t-a.t);toast('Record saved');
   }});
}
/* S–F per-wind picker: 8 rows of letter chips (radio inputs, so it works in any form). */
function gradePicker(wind,pre='w_'){
  return `<div class="gpick">${DIRS.map(d=>`<div class="gprow" role="radiogroup" aria-label="${d} wind grade"><b>${d}</b>${[...GRADES].reverse().map(g=>{const v=gradeVal(g);return `<label class="gchip g-${g}"><input type="radio" name="${pre}${d}" value="${v}" ${(wind[d]||0)===v?'checked':''}><span>${g}</span></label>`}).join('')}</div>`).join('')}</div>`;
}
/* Deleting a stand never deletes what's tied to it: cameras, feeders, plots, hunts, kills and sightings
   move to the stand you pick (or stay on record under the old name). */
function delStandDialog(c,s){
  const cams=c.cameras.filter(x=>x.standId===s.id),feeds=c.feeders.filter(x=>x.standId===s.id),plots=c.plots.filter(x=>x.standId===s.id);
  const recs=c.records.filter(r=>r.standId===s.id&&r.src!=='tactacam');const sits=recs.filter(r=>r.kind==='sit').length,kills=recs.filter(r=>r.harvest).length,other=recs.length-sits-kills;
  const photos=c.records.filter(r=>r.src==='tactacam'&&cams.some(k=>k.id===r.cameraId)).length;
  const items=[cams.length&&`${cams.length} camera${cams.length>1?'s':''}${photos?` (${photos.toLocaleString()} photos)`:''}`,feeds.length&&`${feeds.length} feeder${feeds.length>1?'s':''}`,plots.length&&`${plots.length} food plot${plots.length>1?'s':''}`,sits&&`${sits} logged hunt${sits>1?'s':''}`,kills&&`${kills} kill${kills>1?'s':''}`,other&&`${other} other record${other>1?'s':''} (sightings, notes)`].filter(Boolean);
  if(!items.length)return confirmDialog(`Delete ${s.name}?`,'Nothing is tied to this stand. This can’t be undone.','Delete stand',()=>finishDel(c,s,null));
  openDialog(`Delete ${s.name}?`,`<p style="margin-top:12px"><b>${esc(s.name)}</b> has ${items.join(', ')}. Nothing gets deleted with it.</p>
   ${standPick({...c,stands:c.stands.filter(x=>x.id!==s.id)},'moveTo','','Move all of it to','Type a stand…')}
   <p class="hint">Pick where these belong now — for example the stand that replaced it. Photos always stay with their camera.</p>
   <label class="check"><input type="checkbox" name="keepOld">Don't move anything — keep the history under “${esc(s.name)} (removed)” and leave cameras and feeders without a stand</label>`,
   {submit:'Delete stand',danger:true,onSubmit:v=>{const to=v.moveTo&&v.moveTo!==s.id&&standById(c,v.moveTo);if(!to&&!v.keepOld)throw Error('Pick a stand to move everything to, or tick “Don’t move anything”.');finishDel(c,s,to||null)}});
}
function finishDel(c,s,to){
  for(const a of [c.cameras,c.feeders,c.plots])for(const x of a)if(x.standId===s.id){x.standId=to?to.id:null;x.edited=true}
  if(to){for(const r of c.records)if(r.standId===s.id&&r.src!=='tactacam'){r.standId=to.id;r.movedFrom=s.name}if(!to.cameraId&&c.cameras.some(k=>k.standId===to.id))to.cameraId=c.cameras.find(k=>k.standId===to.id).id}
  else{c.formerStands=c.formerStands||{};c.formerStands[s.id]=s.name+' (removed)'}
  (c.reservations||[]).forEach(r=>{if(r.standId===s.id)r.standId=to?to.id:r.standId});
  c.stands=c.stands.filter(x=>x.id!==s.id);c.shortlist=(c.shortlist||[]).filter(x=>x!==s.id);applyTacSync();
  if(location.hash.startsWith('#stand-'))location.hash='stands';toast(to?`${s.name} deleted — everything moved to ${to.name}`:`${s.name} deleted — history kept`)}
function standDialog(c,s){
  const isNew=!s;s=s||{name:'',tier:'B',type:'Ladder',wind:Object.fromEntries(DIRS.map(d=>[d,0])),travel:10,crossing:false,route:'',coords:'',link:'',notes:'',condition:'Good',feederId:null,cameraId:null,plotId:null};
  openDialog(isNew?'Add stand':'Edit stand',`
   ${fld('name','Stand name',s.name,'text','required maxlength="60"')}
   <div class="f2"><div>${sel('tier','Overall grade',[['S','S'],['A','A'],['B','B'],['C','C'],['D','D'],['F','F'],['Unrated','Not graded']],s.tier)}</div><div>${sel('type','Stand type',[...new Set([...STYPES,s.type].filter(Boolean))],s.type)}</div></div>
   <label>Grade for each wind</label><p class="hint" style="margin-top:0">Wind is where it blows <b>from</b>. S is the best, F means don't hunt it on that wind. Tap a letter.</p>
   ${gradePicker(s.wind)}
   <div class="f2"><div>${fld('travel','Travel from camp (min)',s.travel,'number','min="0" max="240" inputmode="numeric"')}</div><div>${sel('condition','Condition',['Good','Needs repair','Unsafe'],s.condition)}</div></div>
   ${fld('route','Access route',s.route)}
   ${fld('coords','GPS — paste coordinates or a Google Maps link',s.coords,'text','placeholder="30.7871, -91.3802"')}<p class="hint">In Google Maps, press and hold on the stand, then tap the coordinates to copy them.</p>
   ${fld('link','External map link (HuntStand, onX, Google Maps)',s.link,'url','placeholder="https://"')}
   ${sel('feederId','Feeder',[['','None'],...c.feeders.map(f=>[f.id,f.name])],s.feederId||'')}
   ${sel('cameraId','Camera',[['','None'],...c.cameras.map(k=>[k.id,k.name])],s.cameraId||'')}
   ${sel('plotId','Food plot',[['','None'],...c.plots.map(p=>[p.id,p.name])],s.plotId||'')}
   ${fld('notes','Notes',s.notes)}`,
   {submit:isNew?'Add stand':'Save stand',extra:!isNew&&can(c,'admin')?`<button type="button" class="btn danger" data-act="delStand" data-id="${esc(s.id)}" style="margin-top:18px;width:100%">Delete stand</button>`:'',onSubmit:v=>{
     if(!v.name.trim())throw Error('Give the stand a name.');
     let ll=null;if(v.coords.trim()){ll=parseLatLng(v.coords)||coordsOf(v.coords);if(!ll)throw Error('Couldn\'t find coordinates. Paste them like "30.7871, -91.3802" or a full Google Maps link.');v.coords=`${ll.lat.toFixed(6)}, ${ll.lng.toFixed(6)}`}
     if(v.link&&!/^https?:\/\//i.test(v.link))throw Error('Map link must start with http:// or https://');
     const wind=Object.fromEntries(DIRS.map(d=>[d,+v['w_'+d]||0]));
     const o={lat:ll?ll.lat:null,lng:ll?ll.lng:null,needsWind:DIRS.every(d=>!wind[d])&&!!s.needsWind,name:v.name.trim(),tier:v.tier,type:v.type,wind,travel:+v.travel||0,condition:v.condition,crossing:false,route:v.route,coords:v.coords.trim(),link:v.link.trim(),notes:v.notes,feederId:v.feederId||null,cameraId:v.cameraId||null,plotId:v.plotId||null};
     const sid=isNew?newId('s'):s.id;
     for(const[k,arr,fk]of[['feederId',c.feeders,'standId'],['cameraId',c.cameras,'standId'],['plotId',c.plots,'standId']]){
       arr.forEach(x=>{if(x[fk]===sid&&x.id!==o[k])x[fk]=null});const it=arr.find(x=>x.id===o[k]);
       if(it){const prev=c.stands.find(z=>z.id!==sid&&z[k]===it.id);if(prev)prev[k]=null;it[fk]=sid}}
     if(isNew){c.stands.push({...o,id:sid,x:500+Math.round((Math.random()-.5)*300),y:240,src:'user'});location.hash='stand-'+sid}
     else Object.assign(s,o,{edited:true});
     syncStandXY(c);toast('Stand saved');
   }});
}
function feederDialog(c,f,standId){
  const isNew=!f;f=f||{name:(standName(c,standId)||'New')+' feeder',standId:standId||'',capacity:300,fillLb:0,fillT:now(),rate:.2,sec:6,cycles:3,bagLb:50,notes:''};
  const k=feederCalc(f);
  openDialog(isNew?'Add feeder':'Edit feeder',`${fld('name','Feeder name',f.name,'text','required')}
   ${sel('standId','Assigned stand',[['','Unassigned'],...c.stands.map(s=>[s.id,s.name])],f.standId||'')}
   <div class="f2"><div>${fld('capacity','Capacity (lb)',f.capacity,'number','min="1" step="any" required')}</div><div>${fld('amount','Current amount (lb)',isNew?0:Math.round(k.rem),'number','min="0" step="any" required')}</div></div>
   <p class="hint">Changing the current amount resets the estimate from now.</p>
   <div class="f3"><div>${fld('rate','Rate (lb/sec)',f.rate,'number','min="0" step="any"')}</div><div>${fld('sec','Seconds/cycle',f.sec,'number','min="0" step="any"')}</div><div>${fld('cycles','Cycles/day',f.cycles,'number','min="0" step="1"')}</div></div>
   <p class="hint">Calibrate the rate by catching one cycle in a bucket and weighing it.</p>
   ${fld('bagLb','Feed bag (lb)',f.bagLb,'number','min="1"')}${fld('notes','Maintenance notes',f.notes)}`,
   {submit:'Save feeder',onSubmit:v=>{
     const cap=+v.capacity,amt=+v.amount;if(!(cap>0))throw Error('Capacity must be above zero.');if(amt>cap)throw Error('Current amount can\'t exceed capacity.');
     const o={name:v.name,standId:v.standId||null,capacity:cap,rate:+v.rate||0,sec:+v.sec||0,cycles:+v.cycles||0,bagLb:+v.bagLb||50,notes:v.notes};
     if(isNew||Math.round(amt)!==Math.round(k.rem)){o.fillLb=amt;o.fillT=now()}
     const id=isNew?newId('f'):f.id;
     c.stands.forEach(s=>{if(s.feederId===id&&s.id!==o.standId)s.feederId=null});const st=standById(c,o.standId);if(st)st.feederId=id;
     if(isNew)c.feeders.push({...o,id,src:'user',lastMaint:now()});else Object.assign(f,o);toast('Feeder saved');
   }});
}

/* ============ ACTIONS (event delegation) ============ */
const A={
  go:el=>{location.hash=el.dataset.h},
  demoLogin:()=>{STORE.signedIn=true;save();location.hash='camps'},
  signout:()=>{STORE.signedIn=false;STORE.campId=null;save();location.hash='login'},
  openCamp:(el,e)=>{e.preventDefault();STORE.campId=el.dataset.id;UI.homeKey=null;UI.pickYmd=null;UI.pickSes=null;save();location.hash='home';render()},
  createCamp:()=>openDialog('Set up your camp',`${fld('name','What do you call your camp?','','text','required maxlength="60" placeholder="e.g. The Bluffs"')}${fld('place','Nearest town (optional)','','text','placeholder="St. Francisville"')}
    <label>What do you hunt there?</label><div class="chips">${['Buck','Doe','Hog','Bear','Turkey','Duck','Squirrel','Rabbit','Coyote'].map(k=>`<label><input type="checkbox" name="sp" data-multi value="${k}" ${['Buck','Doe','Hog'].includes(k)?'checked':''}>${k}</label>`).join('')}</div>
    <p class="hint">Next you'll bring in your property from Google Earth — that sets the map and the sunrise times automatically.</p>`,
    {submit:'Next: my property',onSubmit:v=>{if(!v.name.trim())throw Error('Name the camp.');const sp=v['sp[]']||[];if(!sp.length)throw Error('Pick at least one animal.');
      const id=newId('camp');STORE.camps.push({id,ws5:1,species:sp,projects:[],events:[...laArea6Seasons()],draws:[],deleted:[],families:[],wanted:[],invites:[],name:v.name.trim(),place:v.place,lat:DEMO_GEO.lat,lon:DEMO_GEO.lon,tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'America/Chicago',demo:false,me:ME,role:'Admin',members:[{id:newId('m'),name:ME,role:'Admin',since:ymdOf(Date.now(),'America/Chicago'),familyId:''}],stands:[],feeders:[],cameras:[],plots:[],records:[],crossings:[],reservations:[],equipment:[],plans:[],shortlist:[],rules:''});
      if(TACSYNC&&!STORE.tacCamp){STORE.tacCamp=id;applyTacSync()}STORE.campId=id;UI.setupStep='property';dlg.close();save();location.hash='setup';render();return false}}),
  joinCamp:()=>openDialog('Join a camp',`${fld('code','Invite code','','text','autocomplete="off" placeholder="ABC-123" style="text-transform:uppercase;letter-spacing:.1em;font-weight:700"')}<p class="hint">It's in the text you were sent. Tapping the link in that text does the same thing.</p>`,
    {submit:'Continue',onSubmit:v=>{const k=(v.code||'').toUpperCase().replace(/[^A-Z0-9]/g,'');if(k.length!==6)throw Error('Codes are 6 letters and numbers.');dlg.close();location.hash='join-'+k;return false}}),
  invite:()=>{dlg.open&&dlg.close();inviteDialog(camp())},
  delCamp:()=>delCampDialog(camp()),
  shareInv:el=>{const c=camp();shareInvite(c,c.invites.find(i=>i.code===el.dataset.id))},
  revokeInv:el=>{const c=camp(),inv=c.invites.find(i=>i.code===el.dataset.id);inv.revoked=true;save();render();toast('Invite turned off')},
  copyText:async el=>{try{await navigator.clipboard.writeText(el.dataset.t);toast('Copied')}catch(e){const t=$('#invmsg');if(t){t.select();toast('Selected — press copy')}else toast('Copy was blocked')}},
  member:el=>{const c=camp();dlg.open&&dlg.close();memberDialog(c,c.members.find(m=>m.id===el.dataset.id))},
  saveMember:el=>{const c=camp(),m=c.members.find(x=>x.id===el.dataset.id);const n=$('#i_mname').value.trim();if(!n)return toast('Name can\'t be empty');
    const old=m.name;Object.assign(m,{name:n,role:$('#i_mrole').value,familyId:$('#i_mfam').value,since:$('#i_msince').value||m.since,edited:true});
    if(old!==n){c.records.forEach(r=>{if(r.hunter===old)r.hunter=n});c.reservations.forEach(r=>{if(r.by===old)r.by=n});if(c.me===old)c.me=n}
    save();dlg.close();render();toast('Member saved')},
  removeMember:el=>{const c=camp(),m=c.members.find(x=>x.id===el.dataset.id);dlg.close();confirmDialog(`Remove ${m.name}?`,'They lose access to this camp. Their kills and hunts stay in the camp history.','Remove',()=>{c.members=c.members.filter(x=>x!==m)})},
  homeSes:el=>{UI.homeKey={ymd:el.dataset.y,ses:el.dataset.s};render()},
  pickFrom:el=>{UI.pickYmd=el.dataset.y;UI.pickSes=el.dataset.s},
  pickSes:el=>{UI.pickSes=el.dataset.s;render()},
  wxMode:el=>{const c=camp();c.wxManual=el.dataset.m==='manual';save();render();if(!c.wxManual)loadForecast(c)},
  fcRetry:()=>{const c=camp();c.fcErr=null;render();loadForecast(c,true)},
  toggleSave:el=>{const c=camp(),id=el.dataset.id,i=c.shortlist.indexOf(id);if(i>=0)c.shortlist.splice(i,1);else c.shortlist.push(id);save();render();toast(i>=0?'Removed from saved':'Saved — not reserved')},
  reserve:el=>{const c=camp(),id=el.dataset.id;const ymd=UI.pickYmd||nextSession(c).ymd,ses=UI.pickSes||nextSession(c).ses;
    const i=c.reservations.findIndex(r=>r.standId===id&&r.ymd===ymd&&r.session===ses&&r.by===c.me);
    if(i>=0){c.reservations.splice(i,1);toast('Reservation released')}else{c.reservations.push({standId:id,ymd,session:ses,by:c.me,src:'user'});toast(`Reserved for ${sesLabel(c,ymd,ses).toLowerCase()}`)}save();render()},
  newPlan:()=>planDialog(camp()),
  editPlan:el=>planDialog(camp(),camp().plans.find(p=>p.id===el.dataset.id)),
  delPlan:el=>confirmDialog('Delete this plan?','The plan is removed. Journal records stay.','Delete plan',()=>{const c=camp();c.plans=c.plans.filter(p=>p.id!==el.dataset.id)}),
  preview:el=>{const c=camp(),p=c.plans.find(x=>x.id===el.dataset.id),b=briefing(c,p,wxFor(c));
    openDialog('Briefing preview',`<p class="mut" style="margin-top:12px">What a ${esc(p.brief)} notification would say, using current ${wxFor(c).mode==='demo'?'demo forecast':'manual wind'}:</p>
     <div class="card" style="margin-top:10px;border-left:4px solid var(--cu)"><div class="row sp"><b>BuckBase · ${esc(c.name)}</b><span class="sm mut">${esc(p.brief)}</span></div><p style="margin-top:6px">${esc(b.text)}</p></div>
     <h3 style="margin-top:16px">Would also notify</h3>${b.changes.length?why(b.changes.map(x=>['warn',x])):'<p class="mut">No meaningful changes — no extra alert would be sent.</p>'}
     <div style="margin-top:16px">${statusBox('unk','Not sent','Push delivery requires hosting, a service worker and a scheduler. This preview is generated in the page only.')}</div>`)},
  checkin:el=>{const c=camp();checkinDialog(c,c.plans.find(p=>p.id===el.dataset.id))},
  outcome:el=>{const c=camp();const p=c.plans.find(x=>x.id===dlg.dataset.plan)||UI.quickPlan;dlg.close();checkinDetails(c,p,el.dataset.o)},
  skipCheckin:el=>{dlg.open&&dlg.close();toast('Okay — it stays under Saved hunts until you log it')},
  step:el=>{const n=el.dataset.n,h=$('#h_'+n),o=$('#o_'+n);const v=Math.max(0,Math.min(99,(+h.value||0)+(+el.dataset.d)));h.value=v;o.textContent=v},
  close:()=>dlg.close(),
  wl:el=>{UI.wl=el.dataset.k;render()},
  logRec:el=>el.dataset.k==='harvest'?killDialog(camp(),null,el.dataset.id):recordDialog(camp(),el.dataset.k,el.dataset.id),
  roseDir:el=>{document.querySelectorAll('.wedge.sel').forEach(w=>w.classList.remove('sel'));el.classList.add('sel');const v=+el.dataset.v;
    const o=$('#roseOut');o.innerHTML=`${el.dataset.d} wind → grade <b style="color:var(--${v>=3?'ok':v>=2?'ink':v===1?'warn':'bad'})">${gradeOf(v)}</b>`;o.classList.remove('bump');void o.offsetWidth;o.classList.add('bump')},
  fame:el=>{UI.fame=el.dataset.k;render()},
  editFamily:el=>{const c=camp();familyDialog(c,el.dataset.id?c.families.find(f=>f.id===el.dataset.id):null)},
  delFamily:el=>{const c=camp(),f=c.families.find(x=>x.id===el.dataset.id);dlg.close();confirmDialog(`Delete the ${f.name} family?`,'Members stay in the camp; they just won\'t have a family set.','Delete',()=>{c.families=c.families.filter(x=>x!==f);c.members.forEach(m=>{if(m.familyId===f.id)m.familyId=''})})},
  drawFam:el=>{const c=camp(),D=UI.draw;const ms=c.members.filter(m=>(m.familyId||'')===el.dataset.id).map(m=>m.name);if(ms.every(n=>D.people.includes(n)))D.people=D.people.filter(n=>!ms.includes(n));else ms.forEach(n=>{if(!D.people.includes(n))D.people.push(n)});render()},
  editWanted:el=>{const c=camp();wantedDialog(c,el.dataset.id?c.wanted.find(w=>w.id===el.dataset.id):null)},
  delWanted:el=>{const c=camp(),w=c.wanted.find(x=>x.id===el.dataset.id);dlg.close();confirmDialog(`Take down “${w.name}”?`,'The poster and its sightings are removed.','Take down',()=>{c.wanted=c.wanted.filter(x=>x!==w);c.deleted.push(w.id);location.hash='wanted'})},
  addSighting:el=>{const c=camp();sightingDialog(c,c.wanted.find(w=>w.id===el.dataset.id))},
  wantedKill:el=>{const c=camp();UI.prefWanted=el.dataset.id;const w=c.wanted.find(x=>x.id===el.dataset.id);killDialog(c,null,(wSightings(c,w)[0]||{}).standId||'')},
  importMap:()=>importDialog(camp()),
  sat:el=>{UI.sat=el.dataset.k==='1';render()},
  editStandGo:(el,e)=>{e.preventDefault();location.hash='stand-'+el.dataset.id;setTimeout(()=>standDialog(camp(),standById(camp(),el.dataset.id)),250)},
  tacImport:()=>{if(!camp().cameras.length)return cameraDialog(camp());tacDialog(camp())},
  tacAll:el=>{TAC.items.forEach(it=>it.species=el.dataset.t);dlg.close();tacTag(camp())},
  ideaDel:el=>{STORE.ideas.splice(+el.dataset.i,1);save();render()},
  camMatch:()=>camMatchDialog(camp()),
  mlRoute:el=>{UI.routeTo=el.dataset.id;document.querySelectorAll('.maplibregl-popup').forEach(p=>p.remove());const box=$('.lmfind [data-ta]');if(box){const st=standById(camp(),UI.routeTo);box.querySelector('.ta-in').value=st?st.name:'';box.querySelector('input[type=hidden]').value=UI.routeTo}lmFitRoute(camp())},
  mlRouteClear:()=>{UI.routeTo=null;const box=$('.lmfind [data-ta]');if(box){box.querySelector('.ta-in').value='';box.querySelector('input[type=hidden]').value='';box.classList.remove('set')}lmFitRoute(camp())},
  travelSet:el=>{const c=camp();travelDialog(c,standById(c,el.dataset.id))},
  routeOnMap:el=>{UI.routeTo=el.dataset.id;location.hash='map'},
  editCam:el=>{const c=camp();cameraDialog(c,el.dataset.id?c.cameras.find(k=>k.id===el.dataset.id):null)},
  delCam:el=>{const c=camp(),k=c.cameras.find(x=>x.id===el.dataset.id);dlg.close();confirmDialog(`Remove ${k.name}?`,'Its photos and detections stay in the records.','Remove',()=>{c.cameras=c.cameras.filter(x=>x!==k);c.stands.forEach(s=>{if(s.cameraId===k.id)s.cameraId=null})})},
  tacUseCamp:()=>{STORE.tacCamp=camp().id;applyTacSync();save();render();toast('Tactacam photos now show in this camp')},
  tacPhoto:el=>{const c=camp();tacPhotoDialog(c,c.records.find(r=>r.id===el.dataset.id))},
  tacF:el=>{UI.tacF=el.dataset.k;UI.tacN=24;render()},
  tacMore:()=>{UI.tacN=(UI.tacN||24)+48;render()},
  condK:el=>{UI.condK=el.dataset.k;render()},
  condS:el=>{UI.condS=el.dataset.k;render()},
  statK:el=>{UI.statK=el.dataset.k;UI.statOpen=null;render()},
  statD:el=>{UI.statD=+el.dataset.d;render()},
  statOpen:el=>{UI.statOpen=UI.statOpen===el.dataset.k?null:el.dataset.k;render()},
  tagT:el=>{const D=UI.tagDraft;const t=el.dataset.t;if(t==='unsure'){D.unsure=!D.unsure}else if(t==='Nothing'){D.labels=D.labels.includes('Nothing')?[]:['Nothing']}else{D.labels=D.labels.filter(x=>x!=='Nothing');D.labels=D.labels.includes(t)?D.labels.filter(x=>x!==t):[...D.labels,t];if(t==='Buck'||t==='Doe'||t==='Fawn')D.labels=D.labels.filter(x=>x!=='Deer');if(t==='Deer')D.labels=D.labels.filter(x=>!['Buck','Doe','Fawn'].includes(x))}
    document.querySelectorAll('.tagchips [data-act=tagT]').forEach(b=>{const on=b.dataset.t==='unsure'?D.unsure:D.labels.includes(b.dataset.t);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});const bb=$('#buckbox');if(bb)bb.hidden=!D.labels.includes('Buck')},
  tagOk:()=>{const c=camp();const r=c.records.find(x=>x.revealPhoto===UI.tagDraft.id);if(r)tacSaveAndNext(c,r,{labels:r.labels,points:r.points,buck_name:r.buckName})},
  tagNext:()=>{const c=camp();const r=c.records.find(x=>x.revealPhoto===UI.tagDraft.id);const n=r&&tacNextAfter(c,r);dlg.close();if(n)setTimeout(()=>tacPhotoDialog(c,n),150)},
  mlStyle:el=>{UI.mapStyle=el.dataset.k;document.querySelectorAll('.lmseg button').forEach(b=>b.setAttribute('aria-pressed',b===el));const n=$('#tilenote');if(n)n.hidden=!UI.tilesBlocked;lmRebuild()},
  mlFit:()=>{const b=LM&&lmBounds(camp(),.08);if(b)LM.map.fitBounds(b,{padding:36,duration:RM()?0:800})},
  mlLocate:()=>{if(!navigator.geolocation)return toast('Location isn\'t available on this device');
    navigator.geolocation.getCurrentPosition(p=>{if(!LM)return;const ll=[p.coords.longitude,p.coords.latitude];if(LM.me)LM.me.remove();const el=document.createElement('div');el.className='mme';
      LM.me=new maplibregl.Marker({element:el}).setLngLat(ll).addTo(LM.map);LM.map.flyTo({center:ll,zoom:Math.max(LM.map.getZoom(),16),duration:RM()?0:900})},
      ()=>toast('Couldn\'t get your location here — it works on your own BuckBase site with location allowed'),{enableHighAccuracy:true,timeout:10000})},
  mlLayers:el=>{const p=$('#lmlayers');p.hidden=!p.hidden;el.setAttribute('aria-expanded',String(!p.hidden))},
  mlLayer:el=>{UI.layers[el.dataset.k]=el.checked;lmApplyLayers()},
  mlCreeks:()=>findCreeks(camp()),
  mlTrace:el=>{UI.setCamp=false;UI.trace={kind:el.dataset.k,pts:[]};lmTraceBar();$('.lmwrap')?.scrollIntoView({behavior:RM()?'auto':'smooth',block:'center'});toast('Tap the map along the '+(el.dataset.k==='creek'?'creek':'trail'))},
  mlSetCamp:()=>{UI.trace=null;UI.setCamp=true;lmTraceBar();$('.lmwrap')?.scrollIntoView({behavior:RM()?'auto':'smooth',block:'center'})},
  mlUndo:()=>{UI.trace&&UI.trace.pts.pop();lmRefresh(camp());lmTraceBar()},
  mlCancel:()=>{UI.trace=null;UI.setCamp=false;UI.addStand=false;lmRefresh(camp());lmTraceBar()},
  mlDone:()=>{const c=camp(),T=UI.trace;if(!T||T.pts.length<2)return;
    openDialog(T.kind==='creek'?'Name this creek':'Name this trail',`${fld('name','Name',T.kind==='creek'?'Creek':'Trail','text','required maxlength="50"')}${sel('kind','Type',[['creek','Creek / water'],['trail','Trail'],['road','Road']],T.kind)}`,
      {submit:'Save line',onSubmit:v=>{c.geo.lines=c.geo.lines||[];c.geo.lines.push({name:v.name.trim()||'Line',kind:v.kind,pts:T.pts,src:'drawn'});UI.trace=null;const ok=recomputeCrossings(c);toast(ok&&v.kind==='creek'?'Saved — crossing flags updated':'Line saved')}})},
  mlLineKind:el=>{const c=camp(),i=+el.dataset.i,l=c.geo.lines[i];if(!l)return;
    if(el.dataset.k==='remove'){c.geo.lines.splice(i,1)}else l.kind=el.dataset.k;
    const ok=recomputeCrossings(c);save();document.querySelectorAll('.maplibregl-popup').forEach(p=>p.remove());render();
    toast(el.dataset.k==='remove'?'Line removed':`Marked as ${el.dataset.k==='creek'?'creek':el.dataset.k}`)},
  themeFlip:()=>{STORE.prefs.theme=themeIsDark()?'light':'dark';applyTheme();save();if(LM){LM=null}render()},
  setupGo:(el,e)=>{e&&e.preventDefault&&e.preventDefault();UI.setupStep=el.dataset.k;if(location.hash!=='#setup')location.hash='setup';else render()},
  setupHide:()=>{camp().setupHidden=true;save();render()},
  setupFinish:()=>{UI.setupStep=null},
  bulkStands:()=>{dlg.open&&dlg.close();bulkDialog(camp())},
  bkOpt:el=>{BULK={...(BULK||{}),text:$('#bk')?.value||BULK?.text||''};BULK[el.dataset.k]=el.dataset.v;el.parentNode.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b===el))},
  logHunt:()=>{const c=camp();UI.quickPlan={id:'quick',ymd:ymdOf(now(),c.tz),session:localHour(now(),c.tz)<12?'AM':'PM',standIds:[],quick:true};const mine=c.reservations.find(r=>r.ymd===UI.quickPlan.ymd&&r.session===UI.quickPlan.session&&r.by===c.me);if(mine)UI.quickPlan.standIds=[mine.standId];checkinDialog(c,UI.quickPlan)},
  calM:el=>{UI.calMonth=el.dataset.m;render()},
  calView:el=>{UI.calView=el.dataset.v;render()},
  calmMotion:el=>{STORE.prefs.calm=el.checked;save();applyTheme();toast(el.checked?'Less motion':'Motion back on')},
  typeWind:el=>{camp().typeWind=el.checked;save();toast(el.checked?'Stand type now counts in wind scoring':'Stand type ignored in wind scoring')},
  mlAddStand:()=>{UI.trace=null;UI.setCamp=false;UI.editStands=false;UI.addStand=true;lmTraceBar();lmMarkers(camp());$('.lmwrap')?.scrollIntoView({behavior:RM()?'auto':'smooth',block:'center'})},
  mlEditStands:()=>{UI.trace=null;UI.setCamp=false;UI.addStand=false;UI.editStands=!UI.editStands;lmTraceBar();lmMarkers(camp());if(UI.editStands)toast('Drag any stand to move it')},
  homeAll:()=>{UI.homeAll=!UI.homeAll;render()},
  ssort:el=>{UI.ssort=el.dataset.k;render()},
  calYr:el=>{const c=camp();UI.calYear=(UI.calYear||seasonYearOf(ymdOf(now(),c.tz)))+(+el.dataset.d);render()},
  day:el=>dayDialog(camp(),el.dataset.y),
  addEvent:el=>{dlg.open&&dlg.close();eventDialog(camp(),null,el.dataset.k,el.dataset.y)},
  editEvent:el=>{const c=camp();eventDialog(c,c.events.find(e=>e.id===el.dataset.id))},
  delEvent:el=>{const c=camp(),e=c.events.find(x=>x.id===el.dataset.id);dlg.close();confirmDialog(`Delete "${e.name}"?`,'It will be removed from the calendar.','Delete',()=>{c.events=c.events.filter(x=>x!==e);c.deleted.push(e.id);c.projects.forEach(p=>{if(p.weekend===e.id)p.weekend=''})})},
  okEvent:el=>{const c=camp(),e=c.events.find(x=>x.id===el.dataset.id);e.status='Expected';e.edited=true;save();render();toast('On the schedule')},
  drawFor:el=>{dlg.close();const c=camp();drawState(c);Object.assign(UI.draw,{ymd:el.dataset.y,phase:'setup'});location.hash='draw'},
  vote:el=>{const c=camp(),p=c.projects.find(x=>x.id===el.dataset.id);const i=p.votes.indexOf(c.me);if(i>=0)p.votes.splice(i,1);else p.votes.push(c.me);p.edited=true;save();render()},
  pnext:el=>{const c=camp(),p=c.projects.find(x=>x.id===el.dataset.id);p.status=PST[Math.min(3,PST.indexOf(p.status)+1)];if(p.status==='In progress'&&!p.assignee)p.assignee=c.me;p.edited=true;save();render();toast(p.status==='Done'?'Nice work':'Moved to '+p.status);if(p.status==='Done')burst()},
  editProj:el=>{const c=camp();projectDialog(c,el.dataset.id?c.projects.find(x=>x.id===el.dataset.id):null)},
  delProj:el=>{const c=camp(),p=c.projects.find(x=>x.id===el.dataset.id);dlg.close();confirmDialog('Delete this project?',p.title,'Delete',()=>{c.projects=c.projects.filter(x=>x!==p);c.deleted.push(p.id)})},
  pf:el=>{UI.pf=el.dataset.k;render()},
  addKill:()=>killDialog(camp(),null,''),
  kill:el=>{const c=camp();killDetail(c,c.records.find(r=>r.id===el.dataset.id))},
  editKill:el=>{const c=camp();dlg.close();killDialog(c,c.records.find(r=>r.id===el.dataset.id))},
  delKill:el=>{const c=camp(),r=c.records.find(x=>x.id===el.dataset.id);dlg.close();confirmDialog('Delete this kill?','The record and its photos are removed. This can\'t be undone.','Delete',()=>{(r.harvest.photos||[]).forEach(id=>PhotoDB.del(id));c.records=c.records.filter(x=>x!==r)})},
  ks:el=>{UI.ks=el.dataset.k;render()},
  ksp:el=>{UI.ksp=el.dataset.k;render()},
  drawSes:el=>{UI.draw.ses=el.dataset.s;render()},
  drawWho:el=>{const D=UI.draw;if(el.checked){if(!D.people.includes(el.value))D.people.push(el.value)}else D.people=D.people.filter(n=>n!==el.value);render()},
  addGuest:()=>{const n=$('#guest').value.trim();if(!n)return;const D=UI.draw;D.guests.push(n);D.people.push(n);render()},
  drawMethod:el=>{UI.draw.method=el.dataset.k;render()},
  pullChips:()=>{const D=UI.draw;const nums=cryptoShuffle(D.people.map((_,i)=>i+1));const ppl=cryptoShuffle(D.people);
    D.order=ppl.map((n,i)=>({name:n,chip:nums[i]})).sort((a,b)=>a.chip-b.chip);D.display=ppl;D.phase='picking';D.turn=0;D.picks={};D.justDrew=true;render();
    setTimeout(()=>{document.querySelectorAll('#bag .pchip').forEach((ch,i)=>{ch.style.setProperty('--d',(i*450)+'ms');ch.classList.add('flip')});D.justDrew=false},1000)},
  useChips:()=>{const D=UI.draw;const vals=[...document.querySelectorAll('.chipin')].map(i=>({name:i.dataset.n,chip:+i.value}));
    if(vals.some(v=>!v.chip))return toast('Enter a chip number for everyone');if(new Set(vals.map(v=>v.chip)).size!==vals.length)return toast('Two people have the same number');
    D.order=vals.sort((a,b)=>a.chip-b.chip);D.phase='picking';D.turn=0;D.picks={};D.justDrew=false;render()},
  drawTake:el=>{const c=camp(),D=UI.draw,who=D.order[D.turn].name;D.picks[who]=el.dataset.id;
    c.reservations=c.reservations.filter(r=>!(r.ymd===D.ymd&&r.session===D.ses&&r.by===who));c.reservations.push({standId:el.dataset.id,ymd:D.ymd,session:D.ses,by:who,src:'user',draw:true});
    toast(`${who}: ${standById(c,el.dataset.id).name}`);D.turn++;UI.drawAll=false;if(D.turn>=D.order.length)finishDraw(c);save();render()},
  drawPass:()=>{const c=camp(),D=UI.draw;D.picks[D.order[D.turn].name]=null;D.turn++;if(D.turn>=D.order.length)finishDraw(c);save();render()},
  drawAll:()=>{UI.drawAll=true;render()},
  drawReset:()=>{UI.draw=null;render()},
  editStand:el=>standDialog(camp(),el.dataset.id?standById(camp(),el.dataset.id):null),
  delStand:el=>{const c=camp(),s=standById(c,el.dataset.id);dlg.close();setTimeout(()=>delStandDialog(c,s),120)},
  editFeeder:el=>{const c=camp();feederDialog(c,el.dataset.id?c.feeders.find(f=>f.id===el.dataset.id):null,el.dataset.stand)},
  refill:el=>{const c=camp(),f=c.feeders.find(x=>x.id===el.dataset.id),k=feederCalc(f);
    openDialog('Record refill',`${fld('added','Pounds added',Math.round(k.toFill),'number','min="0" step="any" required')}<p class="hint">Estimated ${Math.round(k.rem)} lb in it now · ${k.bags} bag${k.bags===1?'':'s'} of ${f.bagLb} lb fills it.</p>`,
      {submit:'Save refill',onSubmit:v=>{f.fillLb=Math.min(f.capacity,k.rem+(+v.added||0));f.fillT=now();f.src=f.src;toast('Refill recorded')}})},
  reportX:()=>{const c=camp();openDialog('Crossing report',`<label>What did you see?</label>
    ${[['Reported passable','Passable'],['Elevated risk','Risky — water up or fast'],['Reported impassable','Impassable'],['Unknown','Couldn\'t tell']].map(([v,l],i)=>`<label class="check"><input type="radio" name="status" value="${v}" ${i===0?'checked':''}>${l}</label>`).join('')}
    ${fld('notes','Water level / notes','','text','placeholder="e.g. at the second marker"')}`,{submit:'Save report',onSubmit:v=>{c.crossings.unshift({t:now(),status:v.status,by:c.me,notes:v.notes,src:'user'});toast('Crossing report saved')}})},
  addDet:()=>{const c=camp();openDialog('Add camera detection',`${sel('cam','Camera',c.cameras.map(k=>[k.id,k.name]),c.cameras[0]?.id)}
    ${fld('when','Photo date & time','','datetime-local','required')}${sel('species','Species',['Deer','Hog','Turkey','Raccoon','Coyote','Other'],'Deer')}${sel('sex','Deer',['Doe','Buck','Unknown'],'Doe')}${fld('count','Count',1,'number','min="1"')}${fld('buck','Individual buck name (optional)')}`,
    {submit:'Save',onSubmit:v=>{if(!v.cam)throw Error('Add a camera first.');const[d,tm]=(v.when||'').split('T');if(!d)throw Error('Enter the photo time.');const k=c.cameras.find(x=>x.id===v.cam);
      c.records.unshift({id:newId('r'),kind:'camera',cameraId:k.id,standId:k.standId,t:atLocal(d,tm,c.tz),species:v.species,count:+v.count||1,sex:v.species==='Deer'?v.sex:null,buckId:v.buck?('U-'+v.buck.toLowerCase().replace(/\W+/g,'-')):undefined,buckName:v.buck||undefined,src:'user'});c.records.sort((a,b)=>b.t-a.t);toast('Detection saved')}})},
  importCsv:()=>{const c=camp();openDialog('Paste camera CSV',`<label for="i_csv">One detection per line</label><textarea id="i_csv" name="csv" rows="7" placeholder="2026-11-28 06:42, CAM-01 Waterfall, Deer, 1, Buck"></textarea>`,{submit:'Import',onSubmit:v=>{
    let ok=0,bad=[];v.csv.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).forEach((l,i)=>{const p=l.split(',').map(x=>x.trim());const m=p[0]&&p[0].match(/^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}:\d{2})/);const k=c.cameras.find(x=>x.name.toLowerCase()===(p[1]||'').toLowerCase());
      if(!m||!k){bad.push(i+1);return}c.records.push({id:newId('r'),kind:'camera',cameraId:k.id,standId:k.standId,t:atLocal(m[1],m[2].padStart(5,'0'),c.tz),species:p[2]||'Deer',count:+p[3]||1,sex:p[4]||null,src:'user'});ok++});
    c.records.sort((a,b)=>b.t-a.t);if(!ok)throw Error('No lines matched. Check the date format and camera names.'+(bad.length?' Bad lines: '+bad.join(', '):''));toast(`Imported ${ok}${bad.length?`, skipped ${bad.length}`:''}`)}})},
  jf:el=>{UI.jf=el.dataset.k;render()},
  tier:el=>{UI.tier=el.dataset.t;render()},
  layer:el=>{UI.layers[el.dataset.k]=el.checked;render()},
  theme:el=>{STORE.prefs.theme=el.dataset.t;applyTheme();save();render()},
  editCamp:()=>{const c=camp();const STD=['Buck','Doe','Hog','Bear','Turkey','Duck','Squirrel','Rabbit','Coyote'];openDialog('Camp settings',`${fld('name','Name',c.name,'text','required')}${fld('place','Location',c.place)}<label>Game you hunt here</label><div class="chips">${['Buck','Doe','Hog','Bear','Turkey','Duck','Squirrel','Rabbit','Coyote'].map(k=>`<label><input type="checkbox" name="sp" data-multi value="${k}" ${(c.species||[]).includes(k)?'checked':''}>${k}</label>`).join('')}</div>${fld('spx','Anything else? (comma separated)',(c.species||[]).filter(x=>!STD.includes(x)).join(', '))}${fld('rules','Camp rules',c.rules)}
    <details class="more"><summary>Location for sunrise times (set automatically from your map)</summary><div class="f2"><div>${fld('lat','Latitude',c.lat)}</div><div>${fld('lon','Longitude',c.lon)}</div></div></details>`,{onSubmit:v=>{const lat=+v.lat,lon=+v.lon;if(isNaN(lat)||isNaN(lon))throw Error('Check the coordinates.');const sp=[...(v['sp[]']||[]),...(v.spx||'').split(',').map(x=>x.trim()).filter(Boolean)];if(!sp.length)throw Error('Pick at least one animal.');Object.assign(c,{name:v.name,place:v.place,rules:v.rules,lat,lon,species:sp})}})},
  copyJson:async()=>{try{await navigator.clipboard.writeText(JSON.stringify(STORE,null,1));toast('Copied to clipboard')}catch(e){toast('Copy was blocked by the browser')}},
  resetDemo:()=>confirmDialog('Reset the demo camp?','Everything you entered in The Bluffs is removed and fresh demo data is generated. Your own camps are untouched.','Reset demo',()=>{const i=STORE.camps.findIndex(c=>c.demo);STORE.camps[i]=buildDemoCamp();toast('Demo reset')}),
};
document.addEventListener('click',e=>{const el=e.target.closest('[data-act]');if(!el)return;const a=A[el.dataset.act];if(!a)return;
  if(el.tagName==='SELECT'||(el.tagName==='INPUT'&&el.type!=='checkbox'))return;
  if(el.tagName==='INPUT'||el.tagName==='A'){a(el,e);return} // checkboxes and links keep their default behaviour
  e.preventDefault();a(el,e)});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('svg [data-act]')){e.preventDefault();A[e.target.dataset.act](e.target,e)}});
document.addEventListener('submit',e=>{if(e.target.id==='ideaform'){e.preventDefault();const v=$('#ideain').value.trim();if(v){STORE.ideas=[{t:v,at:now()},...(STORE.ideas||[])];save();render();toast('Idea saved')}return}
  if(e.target.id==='contactform'){e.preventDefault();const f=new FormData(e.target);const msg=String(f.get('msg')||'').trim();if(!msg){toast('Write a message first');return}
    const body=`${msg}${f.get('diag')?`\n\n— BuckBase ${APP_VERSION} · ${navigator.userAgent}`:''}`;const subj=`BuckBase: ${f.get('topic')}`;
    if(SITE.contact){location.href=`mailto:${SITE.contact}?subject=${encodeURIComponent(subj)}&body=${encodeURIComponent(body)}`}else{navigator.clipboard.writeText(subj+'\n\n'+body).then(()=>toast('Message copied — paste it into a text or email'),()=>toast('Copy was blocked by the browser'))}return}
  if(e.target.id!=='joinform')return;e.preventDefault();const f=findInvite(location.hash.slice(6));const n=$('#jn').value.trim();if(!f||!n)return;
  const {c,inv}=f;if(inviteState(inv)!=='Active')return render();
  if(!c.members.some(m=>m.name.toLowerCase()===n.toLowerCase()))c.members.push({id:newId('m'),name:n,role:inv.role,familyId:inv.familyId||'',since:ymdOf(now(),c.tz),src:'user',via:inv.code});
  inv.uses++;STORE.signedIn=true;STORE.campId=c.id;save();location.hash='history';setTimeout(()=>{burst();toast(`Welcome to ${c.name}, ${n}`)},300)});
document.addEventListener('change',e=>{const el=e.target;
  if(el.dataset.bk!=null&&BULK&&BULK.rows){const r=BULK.rows[+el.dataset.bk];r[el.dataset.k]=el.value;if(el.dataset.k==='match'){r.loose=false;const y=dlg.querySelector('.db').scrollTop;bulkPreview(camp());dlg.querySelector('.db').scrollTop=y}return}
  if(el.dataset.bkg!=null&&BULK&&BULK.rows){const r=BULK.rows[+el.dataset.bkg];r.g[+el.dataset.gk]=+el.value;el.className='gsel wg'+el.value;const row=el.closest('.bkrow');const w=rowWind(r,BULK.cols);row.querySelector('.mrose')?.replaceWith(document.createRange().createContextualFragment(miniRose({wind:w},40)));const p=row.querySelector('.glist+p');if(p)p.innerHTML=bestWorst(w);return}
  if(el.dataset.bkcol!=null&&BULK){BULK.cols[+el.dataset.bkcol]=el.value;const y=dlg.querySelector('.db').scrollTop;bulkPreview(camp());dlg.querySelector('.db').scrollTop=y;return}
  if(el.dataset.act==='mlLineSel'){const c=camp(),l=c.geo.lines[+el.dataset.i];if(l){l.kind=el.value;const ok=recomputeCrossings(c);save();lmRefresh(c);el.closest('.li').querySelector('.lsw').className='lsw '+el.value;toast(`${l.name}: ${el.value==='creek'?'creek':el.value}`)}return}
  if(el.dataset.tac!=null&&TAC){const it=TAC.items[+el.dataset.tac];it[el.dataset.k]=el.type==='number'?+el.value:el.value;return}
  if(el.dataset.impKind!=null&&IMP){const p=IMP.g.points[+el.dataset.impKind];p.kind=el.value;p.match=el.value==='stand'?(matchStand(camp(),p.name)?.id||'new'):'';const y=dlg.querySelector('.db').scrollTop;dlg.close();importPreview(camp());dlg.querySelector('.db')&&(dlg.scrollTop=y);return}
  if(el.dataset.impMatch!=null&&IMP){IMP.g.points[+el.dataset.impMatch].match=el.value;return}
  if(el.dataset.impLine!=null&&IMP){IMP.g.lines[+el.dataset.impLine].kind=el.value;return}if(el.dataset.act==='pickDay'){UI.pickYmd=el.value;render()}
  else if(el.dataset.act==='drawDay'){UI.draw.ymd=el.value;render()}
  else if(el.dataset.act==='wantedPhotos'){const c=camp(),w=c.wanted.find(x=>x.id===el.dataset.id);const files=[...el.files];const ids=files.map(()=>newId('ph'));w.photos=[...(w.photos||[]),...ids];w.edited=true;save();toast('Saving photos…');storePhotos(files,ids)}
  else if(el.dataset.act==='killPhotos'){const c=camp(),r=c.records.find(x=>x.id===el.dataset.id);const files=[...el.files];const ids=files.map(()=>newId('ph'));r.harvest.photos=[...(r.harvest.photos||[]),...ids];save();toast('Saving photos…');storePhotos(files,ids).then(()=>killDetail(c,r))}
  else if(el.dataset.act==='wxIn'){UI.wx[el.dataset.k]=el.value;render();const n=document.getElementById(el.id);n&&n.focus()}});
document.addEventListener('toggle',e=>{if(e.target.id==='alertbox')UI.alertsOpen=e.target.open},true);
document.addEventListener('ta-change',e=>{const box=e.target;if(!box.closest||!box.closest('.lmfind'))return;const id=box.querySelector('input[type=hidden]').value;UI.routeTo=id||null;lmFitRoute(camp())});
let _ptrT=0,_ptrEl=null;document.addEventListener('pointerdown',e=>{_ptrT=Date.now();_ptrEl=e.target},true);
document.addEventListener('focusin',e=>{const el=e.target;if(el.classList&&el.classList.contains('ta-in')&&_ptrEl===el&&Date.now()-_ptrT<1500){taRender(el.closest('[data-ta]'),el.value===''?'':'');setTimeout(()=>el.select&&el.select(),0)}});
document.addEventListener('focusout',e=>{const el=e.target;if(!el.classList||!el.classList.contains('ta-in'))return;const box=el.closest('[data-ta]');setTimeout(()=>{if(box.contains(document.activeElement))return;box.querySelector('.ta-list').hidden=true;
  const c=camp();const hid=box.querySelector('input[type=hidden]');const st=standById(c,hid.value);if(el.value.trim()===''){hid.value='';box.classList.remove('set')}else if(!st||st.name!==el.value){const m=standSuggest(c,el.value,1)[0];if(m)taPick(box,m.id);else{el.value=st?st.name:'';}}},150)});
document.addEventListener('mousedown',e=>{if(e.target.closest('.ta-opt'))e.preventDefault()});
document.addEventListener('click',e=>{const o=e.target.closest('.ta-opt');if(o){taPick(o.closest('[data-ta]'),o.dataset.taId)}},true);
document.addEventListener('keydown',e=>{const el=e.target;if(!el.classList||!el.classList.contains('ta-in'))return;const box=el.closest('[data-ta]');const opts=[...box.querySelectorAll('.ta-opt')];let i=opts.findIndex(o=>o.classList.contains('hi'));
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(box.querySelector('.ta-list').hidden)taRender(box,el.value);i=Math.max(0,Math.min(opts.length-1,i+(e.key==='ArrowDown'?1:-1)));opts.forEach((o,j)=>o.classList.toggle('hi',j===i))}
  else if(e.key==='Enter'){e.preventDefault();const o=opts[i<0?0:i];if(o)taPick(box,o.dataset.taId)}else if(e.key==='Escape'){box.querySelector('.ta-list').hidden=true}});
document.addEventListener('input',e=>{const el=e.target;const q=(el.value||'').toLowerCase().trim();
  if(el.classList&&el.classList.contains('ta-in')){taRender(el.closest('[data-ta]'),el.value);return}
  if(el.dataset.act==='sq'){UI.q=el.value;document.querySelectorAll('#standlist .scard').forEach(a=>{a.hidden=!a.dataset.name.includes(q)})}
  if(el.dataset.act==='hq'){document.querySelectorAll('#hqlist a').forEach(a=>{a.hidden=q?!a.dataset.name.includes(q):(a.dataset.more&&!UI.homeAll)});const m=$('#hqmore');if(m)m.hidden=!!q}});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='hq'){const a=[...document.querySelectorAll('#hqlist a')].find(x=>!x.hidden);if(a)location.hash=a.getAttribute('href').slice(1)}});

/* ============ ROUTER ============ */
const VIEWS={ideas:vIdeas,stats:vStats,about:vAbout,help:vHelp,privacy:vPrivacy,contact:vContact,setup:vSetup,settings:vSettings,fame:vFame,families:vFamilies,wanted:vWanted,history:vHistory,calendar:()=>UI.calView==='season'?vCalendar():vCalMonth(),projects:vProjects,kills:vKills,draw:vDraw,home:vHome,pick:vPick,plans:vPlans,wildlife:vWildlife,stands:vStands,map:vMap,creek:()=>{location.replace('#map');return vMap()},cameras:vCameras,journal:vJournal,manage:vSettings,feeders:vFeeders,sources:vSources,more:vSettings};
let lastRoute='';
function render(){
  const h=location.hash.slice(1)||'';const app=$('#app');
  let html;
  if(h.startsWith('join-')){html=vJoin(h.slice(5))}
  else if(!STORE.signedIn){html=vLogin()}
  else if(h==='camps'||!camp()){html=vCamps()}
  else if(h.startsWith('stand-')){html=vStand(h.slice(6))}
  else if(h.startsWith('wanted-')){html=vWantedOne(h.slice(7))}
  else html=(VIEWS[h]||vHome)();
  const y=window.scrollY;app.innerHTML=html;afterRender();
  if(h!==lastRoute){window.scrollTo(0,0);const m=$('#main');if(m){m.focus({preventScroll:true});if(!RM())m.classList.add('pagein')}lastRoute=h}else window.scrollTo(0,y);
  document.title=STORE.signedIn&&camp()?`BuckBase · ${camp().name}`:'BuckBase';
}
function afterRender(){
  hydratePhotos();motionAfterRender();
  if(STORE.signedIn&&camp()&&(location.hash==='#wildlife'||location.hash==='#stats')&&UI.wl==='historical')loadWxHist(camp());
  const hd=$('.top');if(hd)document.documentElement.style.setProperty('--toph',hd.offsetHeight+'px');
  const tb=$('.tabbar');if(tb){const to=+tb.dataset.to;requestAnimationFrame(()=>requestAnimationFrame(()=>tb.style.setProperty('--i',to)));_tabPrev=to}
  if(STORE.signedIn&&camp())document.documentElement.dataset.tod=todOf(camp());
  if(STORE.signedIn&&camp()&&!camp().demo)loadForecast(camp());
  if($('#livemap'))initLiveMap(camp());else if(LM){try{LM.map.remove()}catch(e){}LM=null}
  if(RM())return;
  document.querySelectorAll('[data-count]').forEach(el=>{const to=+el.dataset.count;if(!(to>0))return;const t0=performance.now(),d=700;
    const step=t=>{const k=Math.min(1,(t-t0)/d);el.textContent=Math.round(to*(1-Math.pow(1-k,3)));if(k<1)requestAnimationFrame(step)};el.textContent='0';requestAnimationFrame(step)});
}
window.addEventListener('hashchange',render);
applyTheme();render();loadTacSync();
// keep the forecast fresh so it's already there when you open the app
setInterval(()=>{if(document.visibilityState==='visible'&&STORE.signedIn&&camp()&&!camp().demo)loadForecast(camp())},10*MIN);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&STORE.signedIn&&camp()&&!camp().demo)loadForecast(camp())});
}
