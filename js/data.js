/* BuckBase data layer — local prototype store + FICTIONAL demo camp.
   Every demo record carries src:'demo'. Nothing in here is real property data. */
'use strict';
const STORE_KEY='buckbase.v05';
const ME='You';

/* Approximate public town-centre coordinate of St. Francisville, LA — used only for sunrise/sunset maths.
   It is NOT a property location. */
const DEMO_GEO={lat:30.787,lon:-91.380,tz:'America/Chicago'};

const creekY=x=>385+38*Math.sin(x/150)+14*Math.sin(x/53);

function buildDemoCamp(now=Date.now()){
  const R=rng(20261202);
  const tz=DEMO_GEO.tz, today=ymdOf(now,tz);
  // name, tier, type, best winds, minutes from camp
  const T=[
   ['Big Oak','A','Box blind','N NW',9],['Pipeline','A','Ladder','N NE',12],['Creek Bottom','A','Box blind','W NW',18],
   ['Waterfall','A','Ladder','S SW',22],['North Ridge','B','Lock-on','E SE',7],['Cedar Point','B','Box blind','S SE',10],
   ['Old Road','C','Ladder','W SW',6],['South Bluff','B','Box blind','N NE',26],['East Field','B','Box blind','W NW',14],
   ['West Gate','C','Ground blind','E NE',5],['Magnolia Flat','B','Ladder','N NW',11],['Hickory Ladder','B','Ladder','S SW',13],
   ['Beaver Slough','A','Box blind','E SE',24],['Powerline','B','Box blind','N NE',15],['Cane Break','C','Lock-on','W NW',20],
   ['Upper Bench','B','Ladder','S SE',8],['Lower Bench','C','Ladder','N NW',21],['Sawmill','C','Ground blind','SW W',9],
   ['Persimmon','B','Lock-on','E NE',16],['Long Shot','A','Box blind','S SW',12],['Gum Pond','B','Ladder','N NE',27],
   ['Hollow Box','C','Box blind','W SW',19],['Twin Pines','B','Ladder','NW W',10],['Fence Line','C','Lock-on','S SE',8],
   ['Turnip Patch','A','Box blind','N NW',17],['Rye Plot','B','Box blind','E SE',23],['Back Gate','C','Ladder','S SW',25],
   ['Switchback','B','Lock-on','N NE',28],['Ironwood','C','Ladder','W NW',21],['Spring Head','A','Box blind','E NE',30]];
  const rowsY=[130,215,300,470,560];
  const stands=T.map(([name,tier,type,best,travel],i)=>{
    const wind={};DIRS.forEach(d=>wind[d]=0);const bs=best.split(' ');
    bs.forEach((b,j)=>{const k=DIRS.indexOf(b);wind[b]=Math.max(wind[b],j===0?(tier==='A'?5:4):(tier==='C'?3:4));
      for(const o of[-1,1]){const n=DIRS[(k+o+8)%8];wind[n]=Math.max(wind[n],3)}
      for(const o of[-2,2]){const n=DIRS[(k+o+8)%8];wind[n]=Math.max(wind[n],2)}
      for(const o of[-3,3]){const n=DIRS[(k+o+8)%8];wind[n]=Math.max(wind[n],1)}});
    const row=Math.floor(i/6),col=i%6;
    const x=Math.round(110+col*160+(R()-.5)*60),y=Math.round(rowsY[row]+(R()-.5)*36);
    return {id:'s'+(i+1),name,tier,type,wind,travel,x,y,crossing:false,
      route:y>creekY(x)?'Main road → south lane':'Main road → north lane',
      coords:'',link:'',feederId:null,cameraId:null,plotId:null,notes:'',condition:i===21?'Needs repair':'Good',src:'demo'};
  });
  const sid=n=>stands.find(s=>s.name===n).id;
  const plots=[['Turnip Patch',1.2,'Turnips / radish'],['Rye Plot',2.0,'Cereal rye'],['East Field',3.5,'Clover / oats']].map(([n,ac,crop],i)=>({id:'p'+(i+1),name:n+' plot',acres:ac,crop,standId:sid(n),planted:now-(40+i*6)*DAY,src:'demo'}));
  plots.forEach(p=>stands.find(s=>s.id===p.standId).plotId=p.id);
  const camNames=['Waterfall','Big Oak','Pipeline','Creek Bottom','North Ridge','Beaver Slough','Turnip Patch','Spring Head'];
  const cameras=camNames.map((n,i)=>({id:'c'+(i+1),name:`CAM-${String(i+1).padStart(2,'0')} ${n}`,model:['Tactacam Reveal X','Tactacam Reveal Ultra','Tactacam Reveal X-Pro'][i%3],standId:sid(n),
    battery:[82,64,91,23,77,0,58,70][i],signal:[4,3,4,2,3,0,3,1][i],lastSync:i===5?now-6*DAY-5*HOUR:now-(1+i)*47*MIN,
    uptimeDays14:i===5?8:14,status:i===5?'Offline':i===3?'Low battery':'Reporting',src:'demo'}));
  cameras.forEach(c=>stands.find(s=>s.id===c.standId).cameraId=c.id);
  const fNames=['Big Oak','Pipeline','Creek Bottom','Waterfall','North Ridge','Cedar Point','Hickory Ladder','Beaver Slough','Powerline','Spring Head'];
  const feeders=fNames.map((n,i)=>({id:'f'+(i+1),name:n+' feeder',standId:sid(n),capacity:[300,300,400,300,250,300,200,400,300,300][i],
    fillLb:[300,250,400,180,250,300,160,400,220,300][i],fillT:now-[4,9,6,13,2,11,15,8,5,19][i]*DAY,
    rate:+(.16+R()*.08).toFixed(2),sec:[6,6,8,5,6,6,5,8,6,7][i],cycles:[3,3,4,3,2,3,3,4,3,3][i],bagLb:50,
    lastMaint:now-[30,52,20,75,12,40,90,33,61,44][i]*DAY,notes:i===6?'Spinner motor intermittent':'',src:'demo'}));
  feeders.forEach(f=>stands.find(s=>s.id===f.standId).feederId=f.id);
  const families=[['f-heb','Hebert','#A8441D'],['f-car','Carter','#3E6E91'],['f-lan','Landry','#1D6A50'],['f-fon','Fontenot','#5B4A8A'],['f-bro','Broussard','#9A6A00']].map(([id,name,color])=>({id,name,color,src:'demo'}));
  const M=(id,name,fam,since,role='Member',note='')=>({id,name,familyId:fam,since,role,note,src:'demo'});
  const members=[M('m1',ME,'f-bro','2019-08-01','Admin'),M('m2','J. Carter','f-car','2012-09-15','Member','Carter family head'),M('m3','M. Landry','f-lan','2016-08-20'),
    M('m4','R. Hebert','f-heb','2008-08-01','Admin','Founding member'),M('m5','T. Fontenot','f-fon','2021-10-02'),
    M('m6','Mike Hebert','f-heb','2008-08-01'),M('m7','Anne Hebert','f-heb','2010-10-01'),M('m8','Cole Hebert','f-heb','2014-09-01'),M('m9','Luke Hebert','f-heb','2019-10-12','Member','Youth hunter'),M('m10','Beau Hebert','f-heb','2022-10-29','Member','Youth hunter'),
    M('m11','Dana Carter','f-car','2012-09-15'),M('m12','Wes Carter','f-car','2013-10-05'),M('m13','Jake Carter','f-car','2017-11-01'),M('m14','Ella Carter','f-car','2020-10-31','Member','Youth hunter'),M('m15','Sam Carter','f-car','2023-11-04','Member','Youth hunter'),
    M('m16','Renee Landry','f-lan','2016-08-20'),M('m17','Paul Landry','f-lan','2016-08-20'),M('m18','Nick Landry','f-lan','2018-10-01'),M('m19','Tess Landry','f-lan','2021-11-06'),M('m20','Cade Landry','f-lan','2024-11-02','Member','Youth hunter'),
    M('m21','Lisa Fontenot','f-fon','2021-10-02'),M('m22','Ray Fontenot','f-fon','2021-10-02'),M('m23','Gage Fontenot','f-fon','2022-11-05'),M('m24','June Fontenot','f-fon','2024-10-30','Member','Youth hunter'),
    M('m25','Claire Broussard','f-bro','2019-08-01'),M('m26','Ben Broussard','f-bro','2019-08-01'),M('m27','Will Broussard','f-bro','2020-10-03'),M('m28','Henry Broussard','f-bro','2022-10-29','Member','Youth hunter'),M('m29','Kate Broussard','f-bro','2025-11-01','Member','Youth hunter')];
  const hunters=members.map(m=>m.name);
  const act={};members.forEach(m=>act[m.name]=.3+R()*1.4);act[ME]=1.3;act['R. Hebert']=1.6;act['J. Carter']=1.2;
  const actSum=sum(Object.values(act));
  const pickHunter=(list=hunters)=>{const tot=sum(list.map(h=>act[h]));let x=R()*tot;for(const h of list){x-=act[h];if(x<=0)return h}return list[0]};
  const buckDet=()=>{const pts=4+2*Math.floor(R()*4)+(R()<.15?1:0),lb=120+Math.floor(R()*75);return {pts,lb,spread:R()<.6?+(11+R()*8).toFixed(1):null}};

  // ---------- fictional history ----------
  const records=[];let rid=1;
  const prod={};stands.forEach(s=>prod[s.id]=({A:1.6,B:1.0,C:.6})[s.tier]*(.5+R()));
  const pois=l=>{let L=Math.exp(-l),k=0,p=1;do{k++;p*=R()}while(p>L);return k-1};
  const weight=s=>({A:3,B:2,C:1})[s.tier];const tw=sum(stands.map(weight));
  const pick=()=>{let x=R()*tw;for(const s of stands){x-=weight(s);if(x<=0)return s}return stands[0]};
  for(let d=45;d>=1;d--){
    const ymd=addDays(today,-d);
    for(const ses of['AM','PM']){
      if(R()>.75)continue;
      const n=2+Math.floor(R()*5);const used=new Set();
      for(let k=0;k<n;k++){
        const s=pick();if(used.has(s.id))continue;used.add(s.id);
        const deer=pois(prod[s.id]);const bucks=Math.min(deer,Math.round(deer*R()*.4));
        const t=atLocal(ymd,ses==='AM'?'06:00':'15:30',tz);
        records.push({id:'r'+rid++,kind:'sit',standId:s.id,hunter:pickHunter(),t,session:ses,
          outcome:deer?'Saw wildlife':'Saw nothing',deer,bucks,does:deer-bucks,other:R()<.2?['Hogs']:[],
          times:deer?[ses==='AM'?'First hour':'Last hour']:[],notes:'',wx:{dir:DIRS[Math.floor(R()*8)],src:'demo'},src:'demo'});
      }
    }
  }
  // three harvests attached to productive sits
  const sitsWithDeer=records.filter(r=>r.deer>0);
  for(const r of sitsWithDeer){if(R()>.13)continue;const x=R();const species=x<.45&&r.bucks?'Buck':x<.85?'Doe':'Hog';
    const b=species==='Buck'?buckDet():{pts:null,lb:species==='Doe'?88+Math.floor(R()*45):80+Math.floor(R()*150),spread:null};
    r.outcome='Harvested';r.harvest={species,...b,detail:'',photos:[]}}
  // older seasons — all-time kill history
  const firstYear={};members.forEach(m=>firstYear[m.name]=+m.since.slice(0,4)+(+m.since.slice(5,7)>=8?0:-1));
  for(let yr=2008;yr<=2025;yr++){
    const n=(yr<2016?3:yr<2021?6:9)+Math.floor(R()*5);
    const elig=hunters.filter(h=>firstYear[h]<=yr);
    for(let k=0;k<n;k++){
      const day=Math.floor(R()*108);const ymd=addDays(`${yr}-10-16`,day);const am=R()<.6;
      const x=R();const species=x<.42?'Buck':x<.8?'Doe':'Hog';const s=pick();
      const b=species==='Buck'?buckDet():{pts:null,lb:species==='Doe'?88+Math.floor(R()*45):80+Math.floor(R()*150),spread:null};
      records.push({id:'r'+rid++,kind:'harvest',standId:s.id,hunter:pickHunter(elig),t:atLocal(ymd,am?'07:'+String(10+Math.floor(R()*49)):'16:'+String(10+Math.floor(R()*49)),tz),
        session:am?'AM':'PM',deer:species==='Hog'?0:1,bucks:species==='Buck'?1:0,does:species==='Doe'?1:0,other:[],notes:'',harvest:{species,...b,detail:'',photos:[]},src:'demo'});
    }
  }
  // camera detections
  const hourW=h=>h>=5&&h<=8?5:h>=16&&h<=19?5:h>=20||h<=4?2.5:.7;const hw=Array.from({length:24},(_,h)=>hourW(h));const hws=sum(hw);
  const randHour=()=>{let x=R()*hws;for(let h=0;h<24;h++){x-=hw[h];if(x<=0)return h}return 6};
  cameras.forEach((c,ci)=>{
    const lam=[3.2,2.4,2.8,1.6,1.4,1.8,2.6,1.2][ci];
    for(let d=30;d>=0;d--){
      if(c.uptimeDays14<14&&d<=6)continue; // offline camera recorded nothing
      const n=pois(lam);
      for(let k=0;k<n;k++){
        const ymd=addDays(today,-d);const h=randHour();const t=atLocal(ymd,String(h).padStart(2,'0')+':'+String(Math.floor(R()*60)).padStart(2,'0'),tz);
        if(t>now)continue;
        const x=R();const species=x<.76?'Deer':x<.86?'Hog':x<.94?'Raccoon':'Turkey';
        records.push({id:'r'+rid++,kind:'camera',cameraId:c.id,standId:c.standId,t,species,count:1+Math.floor(R()*(species==='Hog'?5:2)),
          sex:species==='Deer'?(R()<.3?'Buck':'Doe'):null,src:'demo'});
      }
    }
  });
  // The brief's example: one identifiable buck at Waterfall — Sat 2 PM, Wed 3 AM, the next Sat 2 PM.
  const wd=weekdayOf(now,tz);const lastSat=addDays(today,-((wd+1)%7||7));
  [[addDays(lastSat,-7),'14:05'],[addDays(lastSat,-3),'03:12'],[lastSat,'14:21']].forEach(([y,hm])=>{
    const t=atLocal(y,hm,tz);if(t<now)records.push({id:'r'+rid++,kind:'camera',cameraId:'c1',standId:sid('Waterfall'),t,species:'Deer',count:1,sex:'Buck',buckId:'WF-8',buckName:'"Split Brow" 8-pt',src:'demo'});
  });
  records.sort((a,b)=>b.t-a.t);

  const camp={id:'demo-bluffs',ws5:1,founded:2008,invites:[],appUrl:'',families,wanted:demoWanted(now,today,tz,sid),name:'The Bluffs',place:'St. Francisville, Louisiana',...DEMO_GEO,demo:true,me:ME,role:'Admin',builtYmd:today,
    members,stands,feeders,cameras,plots,records,
    crossings:[{t:now-2*DAY-14*HOUR,status:'Reported passable',by:'M. Landry',notes:'Water just below the second marker post.',src:'demo'}],
    reservations:[{standId:sid('Pipeline'),ymd:addDays(today,1),session:'AM',by:'R. Hebert',src:'demo'}],
    equipment:[{id:'e1',name:'UTV (Polaris)',status:'Good',due:now+20*DAY,notes:'Oil change at 600 h'},{id:'e2',name:'Chainsaw',status:'Needs service',due:now-3*DAY,notes:'Chain dull'},
      {id:'e3',name:'Box blind windows (12)',status:'Good',due:now+60*DAY,notes:''},{id:'e4',name:'Tractor + bush hog',status:'Good',due:now+35*DAY,notes:''}].map(e=>({...e,src:'demo'})),
    plans:[],shortlist:[],species:['Buck','Doe','Hog','Turkey','Squirrel'],
    projects:demoProjects(now),events:[...laArea6Seasons(),...demoEvents()],draws:[],
    rules:'Sign in on the board before leaving camp. No shooting toward the camp road.'};
  // sample saved plans
  const tomorrow=addDays(today,1),yesterday=addDays(today,-1);
  const ids=['Big Oak','Pipeline','Creek Bottom'].map(sid);
  camp.plans.push({id:'pl1',ymd:tomorrow,session:'AM',standIds:ids,brief:'04:30',depart:'05:15',end:'09:30',
    notify:{briefing:true,changes:true,depart:true,checkin:true},created:now-2*HOUR,
    snapshot:snapshotFor(camp,tomorrow,'AM',ids,{mode:'manual',dir:'W',spd:5,gust:8},now-2*HOUR),done:null,src:'demo'});
  camp.plans.push({id:'pl2',ymd:yesterday,session:'PM',standIds:['Waterfall','Spring Head'].map(sid),brief:'13:00',depart:'14:15',end:'17:45',
    notify:{briefing:true,changes:true,depart:false,checkin:true},created:now-DAY-6*HOUR,snapshot:null,done:null,src:'demo'});
  return camp;
}

/* Louisiana Deer Area 6 (all of West Feliciana Parish), 2026–27, from the LDWF 2026–27 hunting dates.
   Members should still check the official pamphlet — either-sex vs bucks-only days are not all captured here. */
function laArea6Seasons(){
  const S=(name,cat,start,end,note='')=>({id:'ev-'+cat+start,kind:'season',cat,name,start,end,note,src:'ldwf'});
  return [S('Velvet archery — bucks only','arch','2026-09-12','2026-09-20','Private land inside CWD management zones only.'),
    S('Archery — bucks only','arch','2026-10-01','2026-10-15'),S('Archery — either sex','arch','2026-10-16','2027-02-15'),
    S('Youth & veterans — either sex','youth','2026-10-31','2026-11-06'),
    S('Primitive firearms','prim','2026-11-14','2026-11-20'),S('Primitive firearms','prim','2027-01-25','2027-01-31'),
    S('Firearms — still hunt only','gun','2026-11-21','2026-12-11'),S('Firearms — with or without dogs','gun','2026-12-12','2027-01-24'),
    S('Rabbit & squirrel','small','2026-10-03','2027-02-28')];
}
function demoEvents(){
  const E=(name,kind,start,end,status,by,note='')=>({id:'ev-'+start+kind,kind,name,start,end,status,by,note,src:'demo'});
  return [E('Pre-season work weekend','work','2026-08-15','2026-08-16','Expected','R. Hebert','Straps, blind windows, shooting lanes.'),
    E('Fill feeders + check cameras','work','2026-09-26','2026-09-27','Expected','J. Carter'),
    E('Camp fish fry','event','2026-12-19','2026-12-19','Expected','M. Landry','Families welcome.'),
    E('Post-season cleanup','work','2027-02-20','2027-02-21','Suggested','T. Fontenot','Pull cameras, close up blinds.'),
    E('Plant summer plots','work','2027-04-17','2027-04-18','Suggested','You')];
}
function demoWanted(now,today,tz,sid){
  const S=(daysAgo,hm,stand,by,note)=>({id:'ws'+hashStr(stand+daysAgo+hm),t:atLocal(addDays(today,-daysAgo),hm,tz),standId:sid(stand),by,note,src:'demo'});
  return [
   {id:'w-split',name:'Split Brow',desc:'Heavy 8 pt. Left brow tine splits into two. Dark rack, gray face.',pts:8,age:'4½+',rule:'Shooter — any adult member',status:'Wanted',buckId:'WF-8',photos:[],postedBy:'J. Carter',created:now-40*DAY,
     sightings:[S(9,'16:58','Waterfall','J. Carter','Chasing two does along the bench at last light, 120 yd.'),S(17,'07:05','Long Shot','Tess Landry','Crossed the lane heading toward Waterfall.')],src:'demo'},
   {id:'w-ghost',name:'The Ghost',desc:'Tall 10 pt, white rack, almost all night photos. Big body, swayed back.',pts:10,age:'5½+',rule:'Shooter — any adult member',status:'Wanted',photos:[],postedBy:'R. Hebert',created:now-70*DAY,
     sightings:[S(6,'02:14','Creek Bottom','camera','CAM-04 night photo.'),S(13,'05:48','Creek Bottom','Mike Hebert','Heard grunting, saw him at first light for 10 seconds.'),S(26,'23:40','Big Oak','camera','CAM-02 night photo.'),S(33,'06:31','Creek Bottom','Cole Hebert','Walked past the box at 40 yd, no shot.')],src:'demo'},
   {id:'w-kick',name:'Kickstand',desc:'Young 7 pt with a kicker off the right G2. Great genetics — give him a year.',pts:7,age:'2½',rule:'Let him walk — 2027',status:'Pass',photos:[],postedBy:'M. Landry',created:now-30*DAY,
     sightings:[S(4,'07:40','Persimmon','Ella Carter','Fed with does for 20 minutes.'),S(11,'16:20','North Ridge','Ben Broussard','')],src:'demo'},
   {id:'w-crab',name:'Ol\' Crab Claw',desc:'Palmated left beam, 9 pt. Hunted three seasons.',pts:9,age:'6½',rule:'Shooter — any adult member',status:'Harvested',killedBy:'R. Hebert',killedOn:'2025-11-22',photos:[],postedBy:'R. Hebert',created:now-400*DAY,
     sightings:[S(390,'06:55','East Field','Paul Landry',''),S(380,'17:02','East Field','R. Hebert','')],src:'demo'}];
}
function demoProjects(now){
  const P=(title,status,by,due,timeframe,priority,notes,assignee='',votes=[])=>({id:'pj'+hashStr(title),title,status,by,due,timeframe,priority,notes,assignee,votes,created:now-20*DAY,src:'demo'});
  return [P('Replace ratchet straps on all ladder stands','Planned','R. Hebert','2027-08-14','Before bow season','High','Straps are 4+ years old on most ladders.','R. Hebert',['J. Carter','T. Fontenot']),
    P('Repair Hollow Box floor','Suggested','J. Carter','','Before next season','High','Soft spot by the door — marked Needs repair.','',['You']),
    P('New marker posts at the creek crossing','Suggested','M. Landry','2027-02-21','Post-season cleanup','Normal','Paint depth rings every 6 in. so reports are consistent.','',['R. Hebert','You','M. Landry']),
    P('Bush-hog the south lane','In progress','T. Fontenot','2026-12-18','This month','Normal','Half done.','T. Fontenot'),
    P('Plant clover in East Field','Done','You','2026-10-05','Early fall','Normal','','You')];
}

/* ---------- local store (one browser only; production replaces this with the API) ---------- */
let STORE=null;
function loadStore(){
  let s=null;
  try{const raw=localStorage.getItem(STORE_KEY);if(raw){const p=JSON.parse(raw);if(p&&p.v===5)s=p}}catch(e){}
  if(!s)return freshStore();
  // v0.13: per-wind ratings moved from 0–3 (Avoid/Poor/Good/Best) to letter grades F–S (0–5)
  for(const c of s.camps)if(!c.ws5){c.stands.forEach(st=>{for(const d of DIRS)st.wind[d]=[0,1,3,4][st.wind[d]||0]??0});c.ws5=1}
  // Demo history is generated relative to "today". On a new day, regenerate it and carry over anything a person entered.
  const i=s.camps.findIndex(c=>c.demo);
  if(i>=0&&s.camps[i].builtYmd!==ymdOf(Date.now(),DEMO_GEO.tz)){
    const old=s.camps[i],nc=buildDemoCamp();
    for(const k of['records','crossings','reservations'])nc[k]=[...old[k].filter(x=>x.src==='user'),...nc[k]].sort((a,b)=>(b.t||0)-(a.t||0));
    nc.plans=[...old.plans.filter(p=>p.src==='user'),...nc.plans];
    nc.stands=nc.stands.map(st=>{const o=old.stands.find(x=>x.id===st.id&&x.edited);return o?{...st,...o}:st});
    nc.stands.push(...old.stands.filter(x=>x.src==='user'));
    for(const k of['projects','events','draws'])if(old[k])nc[k]=[...old[k].filter(x=>x.src==='user'),...nc[k].filter(x=>!old[k].some(o=>o.id===x.id&&o.src==='user'))];
    if(old.species)nc.species=old.species;
    nc.invites=old.invites||[];if(old.geo){nc.geo=old.geo;nc.lat=old.lat;nc.lon=old.lon;nc.stands=[...nc.stands.filter(st=>old.stands.some(o=>o.id===st.id)),...old.stands.filter(o=>o.src==='user'&&!nc.stands.some(x=>x.id===o.id))].map(st=>old.stands.find(o=>o.id===st.id&&o.edited)||st);nc.cameras=[...nc.cameras,...old.cameras.filter(k=>k.src==='user')]}nc.families=[...nc.families.map(f=>(old.families||[]).find(o=>o.id===f.id&&o.edited)||f),...(old.families||[]).filter(f=>f.src==='user')];
    nc.wanted=[...(old.wanted||[]).filter(w=>w.src==='user'),...nc.wanted.map(w=>{const o=(old.wanted||[]).find(x=>x.id===w.id&&x.edited);return o||w})];nc.appUrl=old.appUrl||'';nc.members=[...nc.members.map(m=>old.members.find(o=>o.id===m.id&&o.edited)||m),...(old.members||[]).filter(m=>m.src==='user')];
    for(const k of['projects','events'])if(old[k])nc[k]=nc[k].map(x=>old[k].find(o=>o.id===x.id&&o.edited)||x).filter(x=>!(old.deleted||[]).includes(x.id));
    nc.deleted=old.deleted||[];
    s.camps[i]=nc;
  }
  for(const c of s.camps){c.stands.forEach(st=>{st.crossing=false;if(st.lat==null&&st.coords){const m=st.coords.match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);if(m){st.lat=+m[1];st.lng=+m[2]}}});c.cameras.forEach(k=>{k.model=k.model||'Tactacam Reveal'});c.families=c.families||[];c.wanted=c.wanted||[];c.invites=c.invites||[];c.members.forEach((m,i)=>{m.id=m.id||'m'+(i+1)+Math.random().toString(36).slice(2,6);m.since=m.since||ymdOf(Date.now(),c.tz)});c.species=c.species||['Buck','Doe','Hog'];c.projects=c.projects||[];c.events=c.events||[];c.draws=c.draws||[];c.deleted=c.deleted||[]}
  return s;
}
function freshStore(){return {v:5,signedIn:false,campId:null,prefs:{theme:'system'},camps:[buildDemoCamp()],ui:{}}}
function persist(){try{localStorage.setItem(STORE_KEY,JSON.stringify(STORE,(k,v)=>k==='records'&&Array.isArray(v)?v.filter(r=>r.src!=='tactacam'):k==='_heat'||k==='_heatK'||k==='_rt'?undefined:v))}catch(e){}}
function newId(p){return p+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36)}
