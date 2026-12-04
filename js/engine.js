/* BuckBase engine — pure functions. No DOM. Ported 1:1 to the production backend later.
   Everything here is deterministic and explainable; nothing here fetches data. */
'use strict';
const DIRS = ['N','NE','E','SE','S','SW','W','NW'];
const DAY = 864e5, HOUR = 36e5, MIN = 6e4;
const clamp = (v,a,b)=>Math.max(a,Math.min(b,v));
const sum = a=>a.reduce((x,y)=>x+y,0);
const avg = a=>a.length?sum(a)/a.length:0;
const cardinal = deg=>DIRS[Math.round(((deg%360)+360)%360/45)%8];
const dirDeg = d=>DIRS.indexOf(d)*45;
const angDiff = (a,b)=>{const d=Math.abs(((a-b)%360+360)%360);return d>180?360-d:d};
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function hashStr(s){let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}

/* ---------- time zones: everything is stored as UTC ms, displayed in the camp's zone ---------- */
const _fmt={};
function fmtr(tz,opts){const k=tz+JSON.stringify(opts);return _fmt[k]||(_fmt[k]=new Intl.DateTimeFormat('en-US',{timeZone:tz,...opts}))}
function parts(ms,tz){const o={};for(const p of fmtr(tz,{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',weekday:'short'}).formatToParts(new Date(ms)))o[p.type]=p.value;return o}
function tzOffset(ms,tz){const p=parts(ms,tz);return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute,+p.second)-Math.floor(ms/1000)*1000}
function ymdOf(ms,tz){const p=parts(ms,tz);return `${p.year}-${p.month}-${p.day}`}
function localHour(ms,tz){return +parts(ms,tz).hour}
function weekdayOf(ms,tz){return ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(parts(ms,tz).weekday)}
/* UTC ms of local wall-clock time on a camp date */
function atLocal(ymd,hhmm,tz){const [y,m,d]=ymd.split('-').map(Number);const [H,M]=(hhmm||'00:00').split(':').map(Number);const guess=Date.UTC(y,m-1,d,H,M);let ms=guess-tzOffset(guess,tz);ms=guess-tzOffset(ms,tz);return ms}
function addDays(ymd,n){const [y,m,d]=ymd.split('-').map(Number);const t=new Date(Date.UTC(y,m-1,d+n));return t.toISOString().slice(0,10)}
const fTime=(ms,tz)=>fmtr(tz,{hour:'numeric',minute:'2-digit'}).format(new Date(ms));
const fDay=(ms,tz)=>fmtr(tz,{weekday:'short',month:'short',day:'numeric'}).format(new Date(ms));
const fDayLong=(ms,tz)=>fmtr(tz,{weekday:'long',month:'long',day:'numeric'}).format(new Date(ms));
const fDT=(ms,tz)=>fDay(ms,tz)+', '+fTime(ms,tz);
function fAgo(ms,now=Date.now()){const d=now-ms;if(d<0){const a=-d;if(a<HOUR)return 'in '+Math.round(a/MIN)+' min';if(a<DAY)return 'in '+Math.round(a/HOUR)+' h';return 'in '+Math.round(a/DAY)+' days'}
  if(d<HOUR)return Math.max(1,Math.round(d/MIN))+' min ago';if(d<DAY)return Math.round(d/HOUR)+' h ago';const n=Math.round(d/DAY);return n===1?'yesterday':n+' days ago'}

/* ---------- sun: NOAA "Almanac for Computers" algorithm (accurate to ~1–2 min at this latitude) ---------- */
function sunEvent(ymd,lat,lon,zenith,rising){
  const [y,m,d]=ymd.split('-').map(Number);const R=Math.PI/180;
  const N=Math.floor((Date.UTC(y,m-1,d)-Date.UTC(y,0,0))/DAY);
  const lh=lon/15, t=N+((rising?6:18)-lh)/24;
  const M=0.9856*t-3.289;
  let L=(M+1.916*Math.sin(M*R)+0.020*Math.sin(2*M*R)+282.634)%360;if(L<0)L+=360;
  let RA=Math.atan(0.91764*Math.tan(L*R))/R;RA=(RA+360)%360;RA+=Math.floor(L/90)*90-Math.floor(RA/90)*90;RA/=15;
  const sd=0.39782*Math.sin(L*R),cd=Math.cos(Math.asin(sd));
  const cosH=(Math.cos(zenith*R)-sd*Math.sin(lat*R))/(cd*Math.cos(lat*R));
  if(cosH>1||cosH<-1)return null;
  let H=rising?360-Math.acos(cosH)/R:Math.acos(cosH)/R;H/=15;
  let UT=(H+RA-0.06571*t-6.622-lh)%24;if(UT<0)UT+=24;
  if(!rising&&lon<0&&UT<12)UT+=24; // western hemisphere sunset falls after 00:00 UTC
  if(rising&&lon>0&&UT>12)UT-=24;
  return Date.UTC(y,m-1,d)+UT*HOUR;
}
function daylight(ymd,lat,lon){
  const rise=sunEvent(ymd,lat,lon,90.833,true),set=sunEvent(ymd,lat,lon,90.833,false);
  return {firstLight:sunEvent(ymd,lat,lon,96,true),rise,set,lastLight:sunEvent(ymd,lat,lon,96,false),
    legalStart:rise-30*MIN,legalEnd:set+30*MIN};
}
/* A session's hunting window. AM: legal start → sunrise+3h. PM: sunset−3h → legal end. */
function sessionWindow(camp,ymd,session){
  const dl=daylight(ymd,camp.lat,camp.lon);
  return session==='AM'?{start:dl.legalStart,end:dl.rise+3*HOUR,dl}:{start:dl.set-3*HOUR,end:dl.legalEnd,dl};
}

/* ---------- DEMO forecast: fictional, deterministic, clearly labelled. Never shown as real weather. ---------- */
function demoForecast(camp,ymd){
  const r=rng(hashStr(camp.id+ymd));const start=atLocal(ymd,'00:00',camp.tz);
  const dayIx=Math.round((Date.UTC(...ymd.split('-').map((v,i)=>i===1?v-1:+v))/DAY))%9;
  const base=[0,315,300,200,170,140,330,20,250][dayIx];      // morning wind, degrees
  const swing=[20,30,-40,30,60,-30,10,40,-90][dayIx];         // rotation through the day
  const rainy=dayIx===3||dayIx===4;
  const out=[];
  for(let h=0;h<24;h++){
    const t=start+h*HOUR,frac=h/23;
    const dir=(base+swing*frac+(r()-.5)*24+360)%360;
    const diurnal=Math.sin(Math.PI*clamp((h-6)/12,0,1));
    const spd=Math.round(3+7*diurnal+r()*3+(rainy?4:0));
    out.push({t,dir:Math.round(dir),spd,gust:Math.round(spd*(1.4+r()*.5)),
      tempF:Math.round(41+16*diurnal+(rainy?3:0)+r()*2),
      presHpa:+(1021-(rainy?9*frac:0)+(dayIx===5?6*frac:0)+r()).toFixed(1),
      pop:rainy?Math.round(40+40*frac):Math.round(r()*15),
      src:'demo'});
  }
  return out;
}
/* Hours in a session window, from either the demo forecast or a manual entry. */
function windowHours(camp,ymd,session,wx){
  const w=sessionWindow(camp,ymd,session);
  const s=Math.floor(w.start/HOUR)*HOUR,hrs=[];
  if(wx.mode==='manual'){
    for(let t=s;t<=w.end;t+=HOUR){
      const shifted=wx.shiftDir&&wx.shiftAt&&t>=atLocal(ymd,wx.shiftAt,camp.tz);
      hrs.push({t,dir:dirDeg(shifted?wx.shiftDir:wx.dir),spd:+wx.spd||0,gust:+wx.gust||+wx.spd||0,pop:null,tempF:null,presHpa:null,src:'manual'});
    }
    return {w,hrs};
  }
  if(wx.mode==='live'&&camp.fc&&camp.fc.hours){ // National Weather Service hourly forecast
    for(const h of camp.fc.hours) if(h.t>=s&&h.t<=w.end) hrs.push(h);
    return {w,hrs};
  }
  if(!camp.demo) return {w,hrs:[]}; // no forecast loaded
  const fc=demoForecast(camp,ymd);
  for(const h of fc) if(h.t>=s&&h.t<=w.end) hrs.push(h);
  return {w,hrs};
}
function summarizeWind(hrs){
  if(!hrs.length)return null;
  // vector mean so N and NW don't average to S
  let x=0,y=0;for(const h of hrs){x+=Math.sin(h.dir*Math.PI/180);y+=Math.cos(h.dir*Math.PI/180)}
  const mean=(Math.atan2(x,y)*180/Math.PI+360)%360;
  const first=hrs[0].dir;
  // a shift = the first hour the wind has turned 35°+ from where the hunt started and stays turned
  let shift=null;for(let i=1;i<hrs.length;i++){if(angDiff(first,hrs[i].dir)>=35&&hrs.slice(i).every(h=>angDiff(first,h.dir)>=25)){shift={from:cardinal(first),to:cardinal(hrs[hrs.length-1].dir),at:hrs[i].t,i};break}}
  if(shift&&shift.from===shift.to)shift=null;
  return {dir:cardinal(mean),deg:mean,spd:Math.round(avg(hrs.map(h=>h.spd))),gust:Math.max(...hrs.map(h=>h.gust||0)),
    shift,
    pop:hrs[0].pop==null?null:Math.max(...hrs.map(h=>h.pop)),
    tempF:hrs[0].tempF==null?null:[Math.min(...hrs.map(h=>h.tempF)),Math.max(...hrs.map(h=>h.tempF))],
    presTrend:hrs[0].presHpa==null?null:+(hrs[hrs.length-1].presHpa-hrs[0].presHpa).toFixed(1)};
}

/* ---------- creek ---------- */
function crossingState(camp,now=Date.now()){
  const r=(camp.crossings||[])[0];
  if(!r)return {code:'unk',label:'Unknown',detail:'No member has reported the crossing.',age:null};
  const age=now-r.t, map={'Reported passable':'ok','Reported impassable':'bad','Elevated risk':'warn','Unknown':'unk'};
  let code=map[r.status]||'unk';
  const stale=age>18*HOUR;
  return {code,label:r.status,stale,age,report:r,
    detail:`Last checked ${fAgo(r.t,now)} by ${r.by}.`+(stale&&code!=='bad'?' Not verified for today.':'')};
}

/* ---------- stand scoring ----------
   Fit score 0–100 is a RANKING AID, not a probability of seeing deer.
   Wind 50 · Tier 20 · Recent activity 20 · Rest/pressure 10.
   Hard rules run first: reserved by someone else, unsafe stand. */
const TIERS=['S','A','B','C','D','F'];
/* Per-wind grades. Stored as 0–5: F=0 D=1 C=2 B=3 A=4 S=5. Shown only as letters. */
const GRADES=['F','D','C','B','A','S'];
const gradeOf=v=>GRADES[clamp(Math.round(+v||0),0,5)];
const gradeVal=g=>{const i=GRADES.indexOf(String(g||'').trim().toUpperCase());return i<0?null:i};
const TIER_PTS={S:20,A:17,B:13,C:9,D:5,F:1,Unrated:10};
function standActivity(camp,stand,refMs){
  const since=refMs-30*DAY;
  const sits=camp.records.filter(r=>r.kind==='sit'&&r.t>=since&&r.t<refMs);
  const mine=sits.filter(r=>r.standId===stand.id);
  const campDps=sits.length?sum(sits.map(r=>r.deer||0))/sits.length:0;
  const dps=mine.length?sum(mine.map(r=>r.deer||0))/mine.length:null;
  const cam=camp.cameras.find(c=>c.standId===stand.id);
  let camRate=null,camAvg=null,v7=0;
  if(cam){
    // deer VISITS (photos ≤15 min apart on one camera count once); the last 7 days count double
    const visits=c=>{const rs=camp.records.filter(r=>r.kind==='camera'&&r.cameraId===c.id&&r.species==='Deer'&&r.t>=refMs-14*DAY&&r.t<refMs).sort((a,b)=>a.t-b.t);
      let w=0,n7=0,last=-Infinity;for(const r of rs){if(r.t-last>15*MIN){const recent=r.t>=refMs-7*DAY;w+=recent?2:1;if(recent)n7++}last=r.t}return {w,n7}};
    const up=c=>Math.max(0,Math.min(14,c.uptimeDays14??14));
    if(up(cam)>=3){const v=visits(cam);camRate=v.w/up(cam);v7=v.n7}
    const rates=camp.cameras.filter(c=>c.standId&&up(c)>=3).map(c=>visits(c).w/up(c));camAvg=avg(rates);
  }
  return {sits:mine.length,dps,campDps,cam,camRate,camAvg,v7};
}
function scoreStand(camp,stand,ctx){
  const {hrs,ymd,session,w,now}=ctx;
  const reasons=[],flags=[];let excluded=null;
  // hard rules
  const resv=camp.reservations.find(r=>r.standId===stand.id&&r.ymd===ymd&&r.session===session);
  if(resv&&resv.by!==camp.me)excluded=excluded||`Reserved by ${resv.by}`;
  if(stand.condition==='Unsafe')excluded=excluded||'Marked unsafe — needs repair';
  // wind
  const adj=ctx.typeWind===false?{k:0}:typeWindRule(stand.type);
  const raw=hrs.map(h=>stand.wind[cardinal(h.dir)]??0);
  const rs=raw.map(r=>(r===1||r===2)&&adj.k?clamp(r+adj.k,0,5):r);
  const ws=summarizeWind(hrs);
  // when the wind shifts mid-hunt, a box blind holds scent better after the change; a ground blind worse
  if(ws&&ws.shift&&ctx.typeWind!==false){const k=/box/i.test(stand.type||'')?.5:/ground/i.test(stand.type||'')?-.5:0;if(k)for(let i=ws.shift.i;i<rs.length;i++)rs[i]=clamp(rs[i]+k,0,5)}
  // a stand must work on BOTH sides of a shift: 60% overall average + 40% the weaker half
  let windAvg=rs.length?avg(rs):null;
  const pre=ws&&ws.shift?avg(rs.slice(0,ws.shift.i)):null,post=ws&&ws.shift?avg(rs.slice(ws.shift.i)):null;
  if(ws&&ws.shift)windAvg=.6*windAvg+.4*Math.min(pre,post);
  const windPts=windAvg==null?null:Math.round(50*windAvg/5);
  if(windAvg==null){flags.push(['unk','No wind data for this session — wind not evaluated'])}
  else{
    const good=DIRS.filter(d=>stand.wind[d]>=3).sort((a,b)=>stand.wind[b]-stand.wind[a]).map(d=>d+' '+gradeOf(stand.wind[d]));
    const g=gradeOf(stand.wind[ws.dir]);
    if(windAvg>=3)reasons.push(['ok',`${ws.dir} wind grades ${g} here (best: ${good.join(', ')||'none set'})`]);
    else if(windAvg>=2)reasons.push(['ok',`${ws.dir} wind grades ${g} — workable (best: ${good.join(', ')||'none set'})`]);
    else reasons.push(['bad',`${ws.dir} wind grades ${g} — poor match (best: ${good.join(', ')||'— not set'})`]);
    if(adj.k&&raw.some(r=>r===1||r===2))reasons.push([adj.k>0?'ok':'warn',adj.note]);
    if(ws.shift){const gA=gradeOf(stand.wind[ws.shift.from]),gB=gradeOf(stand.wind[ws.shift.to]);const at=fTime(ws.shift.at,camp.tz);
      if(post>=3&&pre>=3)reasons.push(['ok',`Works through the wind shift: ${ws.shift.from} ${gA} at the start, ${ws.shift.to} ${gB} from ~${at}`]);
      else if(post<2)flags.push(['warn',`Wind shifts ${ws.shift.from} → ${ws.shift.to} around ${at} — ${ws.shift.to} grades ${gB} here. Plan to leave or move by then.`]);
      else if(pre<2)flags.push(['warn',`Starts on a poor wind (${ws.shift.from} ${gA}); gets better after ~${at} when it turns ${ws.shift.to} (${gB})`]);
      else reasons.push(['ok',`Wind shift ${ws.shift.from} ${gA} → ${ws.shift.to} ${gB} around ${at}`]);
      if(/box/i.test(stand.type||''))reasons.push(['ok','Box blind — holds your scent better when the wind changes']);
      if(/ground/i.test(stand.type||''))flags.push(['warn','Ground blind — scent shows more when the wind changes']);}
    else{const badAt=hrs.find((h,i)=>rs[i]<=1&&rs[0]>=2);
    if(badAt)flags.push(['warn',`Wind turns ${cardinal(badAt.dir)} around ${fTime(badAt.t,camp.tz)} — poor for this stand from then`]);}
    if(ws.spd<3)flags.push(['unk','Light winds; direction may swirl and be unreliable']);
    if(ws.gust>=22)flags.push(['warn',`Gusts to ${ws.gust} mph`]);
  }
  // tier
  const tierPts=TIER_PTS[stand.tier]??10;
  // activity
  const a=standActivity(camp,stand,atLocal(ymd,'00:00',camp.tz)+DAY);
  const sig=[];
  if(a.sits>=3){sig.push(clamp(10+10*(a.dps-a.campDps)/Math.max(a.campDps,.5),0,20));
    reasons.push([a.dps>=a.campDps?'ok':'unk',`${a.dps.toFixed(1)} deer per sit over ${a.sits} recent sits (camp ${a.campDps.toFixed(1)})`]);}
  else if(a.sits>0)reasons.push(['unk',`Only ${a.sits} sit${a.sits>1?'s':''} logged in 30 days — too few to weigh`]);
  if(a.camRate!=null){sig.push(clamp(10+10*(a.camRate-a.camAvg)/Math.max(a.camAvg,.3),0,20));
    reasons.push([a.camRate>=a.camAvg?'ok':'unk',a.camRate>=a.camAvg*1.5&&a.v7?`Busy camera: ${a.v7} deer visits in 7 days — well above your other stands`:a.camRate<a.camAvg*.5?`Quiet camera: ${a.v7} deer visit${a.v7===1?'':'s'} in 7 days — below your other stands`:`Camera: ${a.v7} deer visit${a.v7===1?'':'s'} in 7 days (about average)`]);}
  else if(a.cam)flags.push(['unk',`${a.cam.name} has too little uptime to compare`]);
  const actPts=sig.length?Math.round(avg(sig)):10;
  if(!sig.length)reasons.push(['unk','Not enough activity data — scored neutral']);
  // pressure
  const recent=camp.records.filter(r=>r.kind==='sit'&&r.standId===stand.id&&r.t<w.start&&r.t>=w.start-3*DAY).length;
  const kill=camp.records.filter(r=>r.harvest&&r.standId===stand.id&&r.t<w.start&&r.t>=w.start-7*DAY).sort((a,b)=>b.t-a.t)[0];
  const restPts=clamp(10-5*recent-(kill?6:0),0,10);
  if(recent)flags.push(['warn',`Hunted ${recent}× in the last 3 days`]);
  if(kill)flags.push(['warn',`Deer killed here ${Math.max(1,Math.round((w.start-kill.t)/DAY))} day${Math.round((w.start-kill.t)/DAY)>1?'s':''} ago — may be pressured`]);
  // access
  if(resv&&resv.by===camp.me)reasons.push(['ok','Reserved by you']);
  const leave=session==='AM'?w.start-(stand.travel||0)*MIN-15*MIN:null;
  const fit=windPts==null?null:windPts+tierPts+actPts+restPts;
  return {stand,fit,parts:{wind:windPts,tier:tierPts,act:actPts,rest:restPts},windAvg,rs,reasons,flags,excluded,leave,resv};
}
/* How a stand's build changes a marginal (C or D) wind grade by half a grade. A camp rule of thumb, shown on every pick and switchable in Camp settings. */
function typeWindRule(type){
  const t=String(type||'').toLowerCase();
  if(/box/.test(t))return {k:+.5,label:'Box blind',note:'Box blind: an enclosed blind with windows shut is a little more forgiving of a marginal wind'};
  if(/ground|pop/.test(t))return {k:-.5,label:'Ground blind',note:'Ground blind: at ground level your scent carries with the wind — a marginal wind counts against it more'};
  if(/tree|lock|hang|ladder|climb|tripod|tower/.test(t))return {k:0,label:'Elevated stand',note:''};
  return {k:0,label:'',note:''};
}
const POOR=1.5; // below this average grade (between D and C) a stand goes in the 'poor wind' group
function rankStands(camp,ymd,session,wx,now=Date.now()){
  const {w,hrs}=windowHours(camp,ymd,session,wx);
  const ctx={hrs,ymd,session,w,now,crossing:crossingState(camp,now),typeWind:camp.typeWind!==false};
  const all=camp.stands.map(s=>scoreStand(camp,s,ctx));
  const unavailable=all.filter(x=>x.excluded);
  const ok=all.filter(x=>!x.excluded);
  const poor=ok.filter(x=>x.windAvg!=null&&x.windAvg<POOR).sort((a,b)=>b.fit-a.fit);
  const rec=ok.filter(x=>!(x.windAvg!=null&&x.windAvg<POOR)).sort((a,b)=>(b.fit??0)-(a.fit??0)||a.stand.name.localeCompare(b.stand.name));
  return {w,hrs,wind:summarizeWind(hrs),crossing:ctx.crossing,rec,poor,unavailable,all};
}

/* ---------- briefing + "meaningful change" rules (what a push would say) ---------- */
function briefing(camp,plan,wx,now=Date.now()){
  const R=rankStands(camp,plan.ymd,plan.session,wx,now);
  const cands=plan.standIds.map(id=>R.all.find(x=>x.stand.id===id)).filter(Boolean);
  const usable=cands.filter(c=>!c.excluded&&!(c.windAvg!=null&&c.windAvg<POOR)).sort((a,b)=>b.fit-a.fit);
  const best=usable[0],second=usable[1];
  const when=plan.session==='AM'?'this morning':'this evening';
  let text;
  if(!R.wind)text=`No forecast is connected for ${camp.name}. Your saved stands: ${cands.map(c=>c.stand.name).join(', ')}.`;
  else if(best)text=`${best.stand.name} ${plan.snapshot&&plan.snapshot.bestId===best.stand.id?'remains':'is'} your best option ${when}. ${R.wind.dir} winds around ${R.wind.spd} mph.`+(second?` ${second.stand.name} is also favorable.`:'');
  else text=`None of your saved stands suit the ${R.wind.dir} wind ${when}. Consider re-picking.`;
  // change detection vs. snapshot taken when plan was saved
  const changes=[];const s=plan.snapshot;
  if(s&&R.wind){
    if(angDiff(s.windDeg,R.wind.deg)>=45)changes.push(`Wind changed from ${s.windDir} to ${R.wind.dir}`);
    if(best&&s.bestId&&s.bestId!==best.stand.id){const prev=camp.stands.find(x=>x.id===s.bestId);changes.push(`Best stand changed: ${prev?prev.name:'removed stand'} → ${best.stand.name}`)}
    if(s.pop!=null&&R.wind.pop!=null&&R.wind.pop-s.pop>=30)changes.push(`Rain chance rose to ${R.wind.pop}%`);
  }
  for(const c of cands)if(c.excluded&&!(s&&s.excludedIds||[]).includes(c.stand.id))changes.push(`${c.stand.name} became unavailable: ${c.excluded}`);
  return {text,changes,R,cands,best};
}
function snapshotFor(camp,ymd,session,standIds,wx,now){
  const R=rankStands(camp,ymd,session,wx,now);
  const c=standIds.map(id=>R.all.find(x=>x.stand.id===id)).filter(x=>x&&!x.excluded).sort((a,b)=>b.fit-a.fit);
  return R.wind?{windDir:R.wind.dir,windDeg:R.wind.deg,pop:R.wind.pop,bestId:c[0]?.stand.id,crossing:R.crossing.label,
    excludedIds:standIds.filter(id=>R.all.find(x=>x.stand.id===id)?.excluded),at:now,src:camp.demo?'demo':'manual'}:null;
}

/* ---------- feeders: estimates from manual fills and a calibrated rate ---------- */
function feederCalc(f,now=Date.now()){
  const daily=(+f.rate||0)*(+f.sec||0)*(+f.cycles||0);
  const days=(now-f.fillT)/DAY;
  const rem=clamp(f.fillLb-daily*days,0,f.capacity);
  const pct=f.capacity?Math.round(100*rem/f.capacity):0;
  const daysLeft=daily>0?rem/daily:null;
  return {daily,rem,pct,daysLeft,empty:daysLeft==null?null:now+daysLeft*DAY,
    refillBy:daysLeft==null?null:now+Math.max(0,daysLeft-3)*DAY,
    toFill:f.capacity-rem,bags:Math.ceil((f.capacity-rem)/(f.bagLb||50))};
}

/* ---------- wildlife patterns: only flag a pattern when evidence repeats ---------- */
function buckPatterns(camp){
  const det=camp.records.filter(r=>r.kind==='camera'&&r.buckId);
  const by={};for(const d of det)(by[d.buckId]=by[d.buckId]||[]).push(d);
  return Object.entries(by).map(([id,ds])=>{
    ds.sort((a,b)=>a.t-b.t);
    const key=d=>weekdayOf(d.t,camp.tz)+'@'+Math.round(localHour(d.t,camp.tz)/2);
    const groups={};for(const d of ds)(groups[key(d)]=groups[key(d)]||[]).push(d);
    const rep=Object.values(groups).filter(g=>g.length>=2).sort((a,b)=>b.length-a.length)[0];
    const weeks=rep?new Set(rep.map(d=>Math.floor(d.t/(7*DAY)))).size:0;
    const level=rep&&rep.length>=4&&weeks>=3?'established':rep?'candidate':'none';
    return {id,name:ds[0].buckName||id,ds,rep,level,weeks};
  });
}
