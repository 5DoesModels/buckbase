/* BuckBase UI kit — icons, provenance chips, instruments (wind strip, wind rose, feeder gauge, schematic map). */
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const P=(d,extra='')=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const I={
  home:P('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>'),
  pick:P('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>'),
  plans:P('<path d="M6 3h12v18l-6-4-6 4z"/>'),
  wild:P('<path d="M3 17l4-6 4 3 4-8 6 9"/><circle cx="7" cy="11" r="1"/><circle cx="15" cy="6" r="1"/>'),
  more:P('<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>'),
  map:P('<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'),
  cam:P('<rect x="4" y="5" width="16" height="15" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 5V3h8v2"/>'),
  creek:P('<path d="M2 9c3-2 5 2 8 0s5-2 8 0 4 0 4 0"/><path d="M2 15c3-2 5 2 8 0s5-2 8 0 4 0 4 0"/>'),
  stand:P('<path d="M7 21L9 3M17 21L15 3M8.4 8h7.2M7.8 13h8.4M7.2 18h9.6"/>'),
  feeder:P('<path d="M7 3h10v9l-3 3h-4l-3-3z"/><path d="M9 15l-4 6M15 15l4 6M12 17v4"/>'),
  book:P('<path d="M4 4h7a3 3 0 013 3v14a2 2 0 00-2-2H4z"/><path d="M20 4h-6"/><path d="M20 4v15h-6"/>'),
  gear:P('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>'),
  plug:P('<path d="M9 3v5M15 3v5"/><path d="M6 8h12v3a6 6 0 01-12 0z"/><path d="M12 17v4"/>'),
  users:P('<circle cx="9" cy="8" r="3.5"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6"/><path d="M16 4.5a3.5 3.5 0 010 7M19 15c2 .8 3 2.8 3 6"/>'),
  chev:P('<path d="M9 6l6 6-6 6"/>'),
  back:P('<path d="M15 6l-6 6 6 6"/>'),
  plus:P('<path d="M12 5v14M5 12h14"/>'),
  save:P('<path d="M6 3h12v18l-6-4-6 4z"/>'),
  saved:P('<path d="M6 3h12v18l-6-4-6 4z" fill="currentColor"/>'),
  lock:P('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>'),
  pin:P('<path d="M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
  edit:P('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  target:P('<circle cx="12" cy="12" r="9"/><path d="M12 7v10M7 12h10"/>'),
  eye:P('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  bell:P('<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 21h4"/>'),
  close:P('<path d="M6 6l12 12M18 6L6 18"/>'),
  chip:P('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>'),
  cal:P('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7 14h2M11 14h2M15 14h2M7 17h2M11 17h2"/>'),
  tool:P('<path d="M14.5 6.5a4 4 0 005 5L13 18a2.1 2.1 0 01-3-3z"/><path d="M14.5 6.5L17 4l3 3-2.5 2.5"/><path d="M4 20l6-6"/>'),
  photo:P('<rect x="3" y="5" width="18" height="15" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M21 17l-5-5-8 8"/>'),
  wanted:P('<path d="M5 3h14v18H5z"/><path d="M8 7h8M9 11c0 2 1.3 3.5 3 3.5S15 13 15 11"/><path d="M12 1.5v3"/>'),
  trophy:P('<path d="M7 4h10v5a5 5 0 01-10 0z"/><path d="M7 6H4v1a3 3 0 003 3M17 6h3v1a3 3 0 01-3 3"/><path d="M12 14v4M8 21h8M9.5 18h5"/>'),
  chat:P('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h8M8 13h5"/>'),
  hist:P('<path d="M3 12a9 9 0 103-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 3"/>'),
  moon:P('<path d="M20 14.5A8.5 8.5 0 019.5 4a8.5 8.5 0 1010.5 10.5z"/>'),
  sun:P('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>'),
};
const SI={
  ok:P('<circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/>'),
  warn:P('<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>'),
  bad:P('<path d="M8 3h8l5 5v8l-5 5H8l-5-5V8z"/><path d="M9 9l6 6M15 9l-6 6"/>'),
  unk:P('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5M12 17v.5"/>'),
};
/* provenance: every number on screen says where it came from */
const PROV={demo:'',fcst:'Sample forecast',est:'Estimate',user:'Member entry',comp:'Calculated',off:'Not connected',manual:'Your manual input'};
const prov=(k,label)=>k==='demo'?'':`<span class="chip p-${k==='manual'?'user':k}">${esc(label||PROV[k])}</span>`;
const srcChip=()=>'';
const stat=(code,text)=>`<span class="chip s-${code}">${SI[code]}${esc(text)}</span>`;
const statusBox=(code,title,detail)=>`<div class="status s-${code}">${SI[code]}<div><b>${esc(title)}</b>${detail?`<span class="sm">${esc(detail)}</span>`:''}</div></div>`;

const logo=()=>`<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" stroke-width="2.4"/>${[0,45,90,135,180,225,270,315].map(a=>`<line x1="16" y1="${a%90?5.5:3}" x2="16" y2="${a%90?7.5:8.5}" stroke="currentColor" stroke-width="2" transform="rotate(${a} 16 16)"/>`).join('')}<path d="M16 9l4 11-4-2.6-4 2.6z" fill="var(--cu)"/></svg>`;

/* wind arrow: drawn pointing where the wind is GOING (from + 180) */
const windArrow=(deg,size=26)=>`<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><g class="warr" style="--r:${(deg+180)%360}deg"><path d="M12 3l5 9h-3.4v9h-3.2v-9H7z" fill="currentColor"/></g></svg>`;
function windStrip(hrs,camp,stand){
  if(!hrs.length)return '';
  return `<div class="wstrip" role="list" aria-label="Hourly wind">${hrs.map(h=>{
    const r=stand?stand.wind[cardinal(h.dir)]??0:null;
    return `<div class="wcell ${r!=null?'wg'+r:''}" role="listitem" aria-label="${esc(fTime(h.t,camp.tz))}: ${cardinal(h.dir)} ${h.spd} mph${r!=null?', grade '+gradeOf(r):''}"><span class="t">${esc(fTime(h.t,camp.tz).replace(':00',''))}</span>${windArrow(h.dir)}<b>${cardinal(h.dir)}</b><span>${h.spd}${r!=null?` · <i class="gl">${gradeOf(r)}</i>`:''}</span></div>`}).join('')}</div>`;
}

/* wind rose: one wedge per direction; length + stipple = that wind's grade (F short … S long). Letter on each wedge. */
function rose(stand,curDeg){
  const cx=150,cy=150,R0=34,R1=112;const pt=(a,r)=>[cx+r*Math.sin(a*Math.PI/180),cy-r*Math.cos(a*Math.PI/180)];
  const wedge=(a,r)=>{const[a1,a2]=[a-20,a+20];const p=[pt(a1,R0),pt(a1,r),pt(a2,r),pt(a2,R0)];
    return `M${p[0]} L${p[1]} A${r} ${r} 0 0 1 ${p[2]} L${p[3]} A${R0} ${R0} 0 0 0 ${p[0]}Z`};
  const len=v=>R0+(R1-R0)*(.3+.14*v);
  let dots='';
  DIRS.forEach((d,i)=>{const v=stand.wind[d]||0;const n=[0,6,16,32,56,84][v];const rr=rng(i*97+v);
    for(let k=0;k<n;k++){const a=i*45+(rr()-.5)*36,r=R0+6+rr()*(len(v)-R0-6);const[x,y]=pt(a,r);dots+=`<circle class="dot" style="animation-delay:${(r/R1*.6).toFixed(2)}s" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${v>=4?1.6:1.3}"/>`}});
  const fill=v=>v>=4?'var(--okbg)':v===0?'var(--badbg)':v===1?'var(--warnbg)':'transparent';
  return `<svg class="rose" viewBox="-12 -12 324 324" role="img" aria-label="Wind grades: ${DIRS.map(d=>d+' '+gradeOf(stand.wind[d])).join(', ')}">
  <g fill="none" stroke="var(--line2)" stroke-width="1">${[R0,70,R1].map(r=>`<circle cx="${cx}" cy="${cy}" r="${r}" ${r===70?'stroke-dasharray="2 4"':''}/>`).join('')}</g>
  ${DIRS.map((d,i)=>{const v=stand.wind[d]||0;return `<path class="wedge" data-act="roseDir" data-d="${d}" data-v="${v}" tabindex="0" role="button" aria-label="${d} wind: grade ${gradeOf(v)}" d="${wedge(i*45,len(v))}" fill="${fill(v)}" stroke="${v===0?'var(--bad)':'var(--ink)'}" stroke-width="${v>=4?2:1}" ${v===0?'stroke-dasharray="3 3"':''}/>`}).join('')}
  <g fill="var(--ink)">${dots}</g>
  ${DIRS.map((d,i)=>{const[x,y]=pt(i*45,R1+24);const v=stand.wind[d]||0;return `<text x="${x}" y="${y-2}" text-anchor="middle" font-size="${i%2?12:14}" font-weight="600" fill="var(--ink2)">${d}</text><text x="${x}" y="${y+14}" text-anchor="middle" font-size="15" font-weight="800" fill="${v===0?'var(--bad)':v>=4?'var(--ok)':'var(--ink)'}">${gradeOf(v)}</text>`}).join('')}
  ${curDeg!=null?`<g class="needle" style="--r:${curDeg}deg"><line x1="${cx}" y1="${cy-R1-6}" x2="${cx}" y2="${cy-12}" stroke="var(--cu)" stroke-width="3"/><path d="M${cx} ${cy-6} l-7 -14 h14z" fill="var(--cu)"/></g><circle cx="${cx}" cy="${cy}" r="4" fill="var(--cu)"/>`:`<circle cx="${cx}" cy="${cy}" r="3" fill="var(--ink)"/>`}
  </svg>`;
}

/* feeder technical drawing; stippled grain fills to the estimated level */
let _uid=0;
function feederArt(pct){
  const id='g'+(++_uid);const top=28,bot=110,lvl=bot-(bot-top)*pct/100;
  return `<svg viewBox="0 0 140 190" role="img" aria-label="Feeder, estimated ${pct}% full">
  <defs><pattern id="${id}" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1.5" cy="1.5" r="1.1" fill="var(--cu)"/><circle cx="4.5" cy="4.5" r=".8" fill="var(--cu)"/></pattern>
  <clipPath id="${id}c"><path d="M38 ${top}h64v${bot-top-12}l-12 12H50l-12-12z"/></clipPath></defs>
  <g clip-path="url(#${id}c)"><g class="grain"><rect x="38" y="${lvl}" width="64" height="${bot-lvl}" fill="url(#${id})"/>
  ${pct>0?`<line x1="34" y1="${lvl}" x2="106" y2="${lvl}" stroke="var(--cu)" stroke-width="1.5"/>`:''}</g></g>
  <g fill="none" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round">
   <path d="M38 ${top}h64v${bot-top-12}l-12 12H50l-12-12z"/><path d="M32 ${top}l8-10h60l8 10z"/>
   ${pct>0?`<g class="drops" fill="var(--cu)" stroke="none">${[0,1,2,3,4].map(i=>`<circle cx="${62+i*4}" cy="${bot+16}" r="1.6" style="animation-delay:${i*.37}s"/>`).join('')}</g>`:''}
   <rect x="58" y="${bot}" width="24" height="8"/><path d="M54 ${bot+12}h32" stroke-width="2.4"/>
   <path d="M46 ${bot-4}L18 178M94 ${bot-4}l28 70M70 ${bot+14}V178M30 150h80" stroke-width="1.4"/>
  </g>
  <g stroke="var(--ink2)" stroke-width="1" fill="none"><path d="M118 ${top}h8M118 ${bot}h8M122 ${top}v${bot-top}"/></g>
  <path d="M6 182h128" stroke="var(--ink2)" stroke-dasharray="2 4"/>
  <text x="124" y="${(top+bot)/2}" font-size="10" fill="var(--ink2)" transform="rotate(90 124 ${(top+bot)/2})" text-anchor="middle">hopper</text>
  </svg>`;
}

/* login instrument: a field compass-dial built from the same wind/daylight language */
function instrument(){
  const cx=200,cy=200;let ticks='';for(let a=0;a<360;a+=5){const L=a%45===0?18:a%15===0?10:5;ticks+=`<line x1="${cx}" y1="${cy-170}" x2="${cx}" y2="${cy-170+L}" transform="rotate(${a} ${cx} ${cy})" stroke-width="${a%45?1:2}"/>`}
  const r=rng(7);let st='';for(let i=0;i<520;i++){const a=r()*Math.PI*2,d=120*Math.sqrt(r());const x=cx+d*Math.cos(a),y=cy+d*Math.sin(a);const w=Math.max(0,Math.cos(a+2.4));if(r()<.25+.6*w)st+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.6+r()*.9).toFixed(2)}"/>`}
  return `<svg viewBox="0 0 400 400" role="img" aria-label="BuckBase field instrument illustration">
  <g stroke="currentColor" fill="none" opacity=".9">${ticks}<circle cx="${cx}" cy="${cy}" r="170"/><circle cx="${cx}" cy="${cy}" r="128" stroke-dasharray="1 5"/><circle cx="${cx}" cy="${cy}" r="70" opacity=".5"/></g>
  <g fill="currentColor" opacity=".55">${st}</g>
  ${['N','E','S','W'].map((d,i)=>{const a=i*90*Math.PI/180;return `<text x="${cx+146*Math.sin(a)}" y="${cy-146*Math.cos(a)+6}" text-anchor="middle" font-size="17" font-weight="700" fill="currentColor">${d}</text>`}).join('')}
  <path d="M${cx+92} ${cy-92} A130 130 0 0 1 ${cx+128} ${cy+22}" stroke="var(--cu)" stroke-width="6" fill="none" stroke-linecap="round"/>
  <g class="swing"><path d="M${cx} ${cy-120}l10 24h-6v120h-8v-120h-6z" fill="var(--cu)"/></g>
  <circle cx="${cx}" cy="${cy}" r="6" fill="currentColor"/>
  </svg>`;
}

/* schematic map — NOT geographic. Positions are illustrative until real GPS/boundaries are imported. */
function mapSvg(camp,opt={}){
  const L=opt.layers||{stands:true,feeders:true,cameras:true,creek:true,routes:true,avail:true};
  const avail=opt.avail||{};
  let creek='';for(let x=0;x<=1000;x+=20)creek+=(x?'L':'M')+x+' '+creekY(x).toFixed(1)+' ';
  const fx=500,fy=creekY(500);
  const cs=crossingState(camp);
  return `<svg viewBox="0 0 1000 640" role="group" aria-label="Schematic camp layout — not to scale">
  <rect x="0" y="0" width="1000" height="640" fill="var(--surf)"/>
  <path d="M30 40L960 30L985 610L50 625Z" fill="none" stroke="var(--ink2)" stroke-width="2" stroke-dasharray="10 7"/>
  <text x="44" y="616" font-size="15" fill="var(--ink2)">Boundary: schematic placeholder — import real boundary</text>
  ${L.routes?`<g fill="none" stroke="var(--ink2)" stroke-width="3" stroke-dasharray="1 7" stroke-linecap="round"><path d="M80 70 L500 90 L${fx} ${fy-20}"/><path d="M${fx} ${fy+20} L520 520 L900 540"/><path d="M500 90 L940 120"/><path d="M520 520 L120 540"/></g>`:''}
  ${L.creek?`<path d="${creek}" fill="none" stroke="var(--water)" stroke-width="16" opacity=".35"/><path d="${creek}" fill="none" stroke="var(--water)" stroke-width="2.5"/><path class="flow" d="${creek}" fill="none" stroke="var(--bg)" stroke-width="2" stroke-linecap="round"/>
    <g class="mk" tabindex="0" role="link" data-act="go" data-h="creek" aria-label="Creek crossing: ${esc(cs.label)}"><rect x="${fx-18}" y="${fy-18}" width="36" height="36" fill="var(--bg)" stroke="var(--${cs.code==='ok'?'ok':cs.code==='bad'?'bad':cs.code==='warn'?'warn':'unk'})" stroke-width="3" transform="rotate(45 ${fx} ${fy})"/><text x="${fx}" y="${fy+6}" text-anchor="middle" font-size="17" font-weight="800" fill="var(--ink)">X</text></g>
    <text x="${fx+30}" y="${fy+44}" font-size="15" font-weight="700" fill="var(--ink)">Crossing · ${esc(cs.label)}</text>`:''}
  <g><rect x="58" y="52" width="40" height="30" fill="var(--slate)"/><text x="104" y="72" font-size="15" font-weight="700" fill="var(--ink)">Camp</text></g>
  ${L.stands?camp.stands.map(s=>{const a=avail[s.id];const cls=a==='out'?'var(--bad)':a==='res'?'var(--warn)':'var(--ink)';
    return `<g class="mk" tabindex="0" role="link" data-act="go" data-h="stand-${esc(s.id)}" aria-label="${esc(s.name)} stand${a==='res'?', reserved':a==='out'?', unavailable':''}">
     <circle cx="${s.x}" cy="${s.y}" r="13" fill="${s.tier==='A'?cls:'var(--bg)'}" stroke="${cls}" stroke-width="3" ${a==='out'?'stroke-dasharray="4 3"':''}/>
     <text x="${s.x}" y="${s.y+30}" text-anchor="middle" font-size="14" font-weight="650" fill="var(--ink)">${esc(s.name)}</text></g>`}).join(''):''}
  ${L.feeders?camp.feeders.map(f=>{const s=camp.stands.find(x=>x.id===f.standId);if(!s)return '';const c=feederCalc(f);return `<g class="mk" tabindex="0" role="link" data-act="go" data-h="feeders" aria-label="${esc(f.name)}, about ${c.pct}%"><rect x="${s.x+14}" y="${s.y-22}" width="12" height="12" fill="${c.pct<=25?'var(--cu)':'var(--bg)'}" stroke="var(--cu)" stroke-width="2.5"/></g>`}).join(''):''}
  ${L.cameras?camp.cameras.map(c=>{const s=camp.stands.find(x=>x.id===c.standId);if(!s)return '';return `<g class="mk" tabindex="0" role="link" data-act="go" data-h="cameras" aria-label="${esc(c.name)}"><path d="M${s.x-26} ${s.y-24}l10 0 0 9 -10 0z" fill="${c.status==='Offline'?'var(--bg)':'var(--water)'}" stroke="var(--water)" stroke-width="2"/></g>`}).join(''):''}
  </svg>`;
}

/* small wind rose for directory cards */
function miniRose(stand,size=56){
  const c=28,pt=(a,r)=>[c+r*Math.sin(a*Math.PI/180),c-r*Math.cos(a*Math.PI/180)];
  return `<svg viewBox="0 0 56 56" width="${size}" height="${size}" aria-hidden="true" class="mrose"><circle cx="28" cy="28" r="24" fill="none" stroke="var(--line2)"/>${DIRS.map((d,i)=>{const v=stand.wind[d]||0;if(v<2)return '';const r=4+v*4;const[a1,a2]=[i*45-18,i*45+18];const p1=pt(a1,r),p2=pt(a2,r);
    return `<path d="M28 28L${p1}A${r} ${r} 0 0 1 ${p2}Z" fill="${v>=4?'var(--cu)':'var(--ink)'}" opacity="${v===5?1:v===4?.8:v===3?.45:.18}"/>`}).join('')}<text x="28" y="9" text-anchor="middle" font-size="7" fill="var(--ink2)">N</text></svg>`;
}
/* poker chip — face shows the number, back shows the mark */
const CHIPC=['#A8441D','#263444','#1D6A50','#5B4A8A','#7D5200','#3E6E91','#8B1E3F','#20252B'];
function pokerChip(n,i,revealed,delay=0){
  return `<div class="pchip ${revealed?'flip':''}" style="--c:${CHIPC[i%CHIPC.length]};--d:${delay}ms"><div class="pin"><div class="pface pback">${logo()}</div><div class="pface pfront"><span>${n??'?'}</span></div></div></div>`;
}
/* placeholder when a kill has no photo */
function killArt(species,seed=1){
  const r=rng(seed);let d='';for(let i=0;i<160;i++){const x=r()*300,y=150+Math.pow(r(),1.6)*50;d+=`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(r()*1.2+.4).toFixed(1)}"/>`}
  return `<svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="300" height="200" fill="var(--surf2)"/><g fill="var(--ink2)" opacity=".5">${d}</g>
  <text x="150" y="112" text-anchor="middle" font-size="44" font-weight="800" fill="var(--ink)" opacity=".18" letter-spacing="-1">${esc(species||'')}</text></svg>`;
}
/* photos live in IndexedDB in this browser */
const PhotoDB={_db:null,mem:new Map(),urls:new Map(),
  open(){return this._db||(this._db=new Promise(res=>{try{const q=indexedDB.open('buckbase-photos',1);q.onupgradeneeded=()=>q.result.createObjectStore('p');q.onsuccess=()=>res(q.result);q.onerror=()=>res(null)}catch(e){res(null)}}))},
  async put(id,blob){const db=await this.open();if(!db){this.mem.set(id,blob);return}await new Promise(r=>{const t=db.transaction('p','readwrite');t.objectStore('p').put(blob,id);t.oncomplete=r;t.onerror=r})},
  async get(id){if(this.mem.has(id))return this.mem.get(id);const db=await this.open();if(!db)return null;return new Promise(r=>{try{const q=db.transaction('p').objectStore('p').get(id);q.onsuccess=()=>r(q.result||null);q.onerror=()=>r(null)}catch(e){r(null)}})},
  async url(id){if(this.urls.has(id))return this.urls.get(id);const b=await this.get(id);if(!b)return null;const u=URL.createObjectURL(b);this.urls.set(id,u);return u},
  async del(id){this.mem.delete(id);const db=await this.open();if(db)db.transaction('p','readwrite').objectStore('p').delete(id)}};
async function shrinkImage(file,max=1400){
  try{const bmp=await createImageBitmap(file);const k=Math.min(1,max/Math.max(bmp.width,bmp.height));const cv=document.createElement('canvas');cv.width=Math.round(bmp.width*k);cv.height=Math.round(bmp.height*k);
    cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);return await new Promise(r=>cv.toBlob(b=>r(b||file),'image/jpeg',.84))}catch(e){return file}
}
function hydratePhotos(root=document){root.querySelectorAll('img[data-photo]:not([src])').forEach(async img=>{const u=await PhotoDB.url(img.dataset.photo);if(u){img.src=u}else img.closest('.ph')?.classList.add('missing')})}
