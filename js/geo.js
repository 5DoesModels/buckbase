/* BuckBase geo — Google Maps / My Maps import (KML, KMZ, GeoJSON, GPX, CSV, pasted links),
   Web-Mercator projection, the real property map, and photo EXIF reading for Tactacam imports. */
'use strict';

/* ---------- Google Maps links ---------- */
const gmapsAt=(lat,lng)=>`https://www.google.com/maps/search/?api=1&query=${lat}%2C${lng}`;
const gmapsTo=(lat,lng)=>`https://www.google.com/maps/dir/?api=1&destination=${lat}%2C${lng}`;
function parseLatLng(s){
  s=String(s||'').trim();
  const pats=[/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/,/@(-?\d+\.\d+),(-?\d+\.\d+)/,/[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i,/^\s*\(?(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)\)?\s*$/];
  for(const p of pats){const m=s.match(p);if(m){const lat=+m[1],lng=+m[2];if(Math.abs(lat)<=90&&Math.abs(lng)<=180)return {lat,lng}}}
  return null;
}
const coordsOf=s=>{const m=String(s||'').match(/(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);return m?{lat:+m[1],lng:+m[2]}:null};

/* ---------- file parsing → {points:[{name,desc,folder,lat,lng}], lines:[{name,folder,pts:[[lng,lat]]}], polys:[...]} ---------- */
function emptyGeo(){return {points:[],lines:[],polys:[]}}
const txt=(el,tag)=>{const n=el.getElementsByTagName(tag)[0];return n?n.textContent.trim():''};
const kmlCoords=s=>s.trim().split(/\s+/).map(t=>t.split(',').map(Number)).filter(a=>a.length>=2&&!isNaN(a[0])&&!isNaN(a[1])).map(a=>[a[0],a[1]]);
function parseKML(text){
  const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.getElementsByTagName('parsererror').length)throw Error('That KML file could not be read.');
  const g=emptyGeo();
  // line colours (KML aabbggrr) so blue lines can be recognised as water
  const styles={};for(const st of doc.getElementsByTagName('Style')){const id=st.getAttribute('id');const ls=st.getElementsByTagName('LineStyle')[0];if(id&&ls)styles['#'+id]=txt(ls,'color')}
  for(const sm of doc.getElementsByTagName('StyleMap')){const id=sm.getAttribute('id');for(const pr of sm.getElementsByTagName('Pair'))if(txt(pr,'key')==='normal'&&id)styles['#'+id]=styles[txt(pr,'styleUrl')]}
  const lineColor=pm=>{const inl=pm.getElementsByTagName('LineStyle')[0];if(inl&&txt(inl,'color'))return txt(inl,'color');return styles[txt(pm,'styleUrl')]||''};
  for(const pm of doc.getElementsByTagName('Placemark')){
    const name=txt(pm,'name')||'Unnamed',desc=txt(pm,'description').replace(/<[^>]+>/g,' ').trim();
    let f=pm.parentNode,folder='';while(f&&f.nodeType===1){if(f.tagName==='Folder'||f.tagName==='Document'){const n=[...f.children].find(x=>x.tagName==='name');if(n){folder=n.textContent.trim();break}}f=f.parentNode}
    for(const p of pm.getElementsByTagName('Point')){const c=kmlCoords(txt(p,'coordinates'))[0];if(c)g.points.push({name,desc,folder,lng:c[0],lat:c[1]})}
    for(const l of pm.getElementsByTagName('LineString')){const pts=kmlCoords(txt(l,'coordinates'));if(pts.length>1)g.lines.push({name,folder,pts,color:lineColor(pm)})}
    for(const p of pm.getElementsByTagName('Polygon')){const ob=p.getElementsByTagName('outerBoundaryIs')[0]||p;const pts=kmlCoords(txt(ob,'coordinates'));if(pts.length>2)g.polys.push({name,folder,pts})}
  }
  return g;
}
function parseGPX(text){
  const doc=new DOMParser().parseFromString(text,'application/xml');const g=emptyGeo();
  for(const w of doc.getElementsByTagName('wpt'))g.points.push({name:txt(w,'name')||'Waypoint',desc:txt(w,'desc'),folder:'Waypoints',lat:+w.getAttribute('lat'),lng:+w.getAttribute('lon')});
  for(const t of doc.querySelectorAll('trk,rte')){const pts=[...t.querySelectorAll('trkpt,rtept')].map(p=>[+p.getAttribute('lon'),+p.getAttribute('lat')]);if(pts.length>1)g.lines.push({name:txt(t,'name')||'Track',folder:'Tracks',pts})}
  return g;
}
function parseGeoJSON(text){
  const j=JSON.parse(text);const g=emptyGeo();const feats=j.type==='FeatureCollection'?j.features:j.type==='Feature'?[j]:[{geometry:j,properties:{}}];
  for(const f of feats){const p=f.properties||{},usgs=p.fcode!=null||p.ftype!=null||p.gnis_name!==undefined,name=p.name||p.Name||p.title||p.gnis_name||(usgs?'Unnamed stream':'Unnamed'),geom=f.geometry;if(!geom)continue;
    const add=(t,c)=>{if(t==='Point')g.points.push({name,desc:p.description||'',folder:p.layer||'',lng:c[0],lat:c[1]});else if(t==='LineString')g.lines.push({name,folder:'',pts:c,water:usgs});else if(t==='Polygon')g.polys.push({name,folder:'',pts:c[0]})};
    if(geom.type.startsWith('Multi'))geom.coordinates.forEach(c=>add(geom.type.slice(5),c));else add(geom.type,geom.coordinates)}
  return g;
}
function parseWKT(w){
  const nums=s=>s.trim().split(',').map(p=>p.trim().split(/\s+/).map(Number)).filter(a=>a.length>=2);
  let m=w.match(/^\s*POINT\s*\(([^)]+)\)/i);if(m){const[a]=nums(m[1]);return {type:'Point',c:a}}
  m=w.match(/^\s*LINESTRING\s*\(([^)]+)\)/i);if(m)return {type:'LineString',c:nums(m[1])};
  m=w.match(/^\s*POLYGON\s*\(\(([^)]+)\)/i);if(m)return {type:'Polygon',c:nums(m[1])};return null;
}
function csvRows(text){const rows=[];let row=[],cur='',q=false;for(let i=0;i<text.length;i++){const ch=text[i];
  if(q){if(ch==='"'&&text[i+1]==='"'){cur+='"';i++}else if(ch==='"')q=false;else cur+=ch}
  else if(ch==='"')q=true;else if(ch===','){row.push(cur);cur=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cur);rows.push(row);row=[];cur=''}else cur+=ch}
  if(cur||row.length){row.push(cur);rows.push(row)}return rows.filter(r=>r.some(x=>x.trim()))}
function parseCSV(text){
  const rows=csvRows(text);if(rows.length<2)throw Error('The CSV has no rows.');const h=rows[0].map(x=>x.trim().toLowerCase());const g=emptyGeo();
  const ix=k=>h.findIndex(x=>k.includes(x));const iN=ix(['name','title','stand']),iLa=ix(['latitude','lat']),iLo=ix(['longitude','lng','lon','long']),iW=ix(['wkt']),iU=ix(['url','link']),iD=ix(['description','note','notes']);
  for(const r of rows.slice(1)){const name=(r[iN]||'Unnamed').trim();const desc=iD>=0?r[iD]:'';
    if(iW>=0&&r[iW]){const w=parseWKT(r[iW]);if(w){if(w.type==='Point')g.points.push({name,desc,folder:'',lng:w.c[0],lat:w.c[1]});else if(w.type==='LineString')g.lines.push({name,folder:'',pts:w.c});else g.polys.push({name,folder:'',pts:w.c});continue}}
    if(iLa>=0&&iLo>=0&&r[iLa]&&r[iLo]){g.points.push({name,desc,folder:'',lat:+r[iLa],lng:+r[iLo]});continue}
    const ll=iU>=0&&parseLatLng(r[iU]);if(ll)g.points.push({name,desc,folder:'',...ll});
  }
  return g;
}
async function parseGeoFile(file){
  const n=file.name.toLowerCase();
  if(n.endsWith('.kmz')){if(!window.JSZip)throw Error('The KMZ reader did not load. Try again with a connection, or export as KML.');
    const z=await JSZip.loadAsync(file);const k=Object.keys(z.files).find(f=>f.toLowerCase().endsWith('.kml'));if(!k)throw Error('No map data inside that KMZ.');return parseKML(await z.files[k].async('string'))}
  const text=await file.text();
  if(n.endsWith('.kml'))return parseKML(text);if(n.endsWith('.gpx'))return parseGPX(text);
  if(n.endsWith('.geojson')||n.endsWith('.json'))return parseGeoJSON(text);if(n.endsWith('.csv'))return parseCSV(text);
  const t=text.trim();if(t.startsWith('{'))return parseGeoJSON(t);if(t.startsWith('<')){return /<gpx/i.test(t)?parseGPX(t):parseKML(t)}
  throw Error('Use a KML, KMZ, GPX, GeoJSON or CSV file.');
}
/* guess what each pin is from its name and layer */
function guessKind(p){const s=(p.name+' '+p.folder).toLowerCase();
  if(/\b(cam|camera|reveal|tactacam)\b/.test(s))return 'camera';if(/feeder/.test(s))return 'feeder';if(/\b(camp|cabin|house|lodge|clubhouse)\b/.test(s))return 'camp';
  if(/gate/.test(s))return 'gate';if(/park/.test(s))return 'parking';if(/cross|ford/.test(s))return 'crossing';if(/plot/.test(s))return 'plot';
  if(/stand|blind|box|ladder|tower|tripod|lock.?on/.test(s)||/stands?/.test(p.folder.toLowerCase()))return 'stand';return 'stand'}
/* Line type from the line's OWN name (not its folder — a folder or map called "…Creek Camp" made every line water),
   then a category folder, then a blue line colour. Default: trail. */
function kmlBlue(c){const m=String(c||'').match(/^[0-9a-f]{2}([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);if(!m)return false;const b=parseInt(m[1],16),g=parseInt(m[2],16),r=parseInt(m[3],16);return b>130&&b>r+40&&b>=g-10}
function guessLine(l){const n=String(l.name||'').toLowerCase(),f=String(l.folder||'').trim().toLowerCase();
  if(/\b(creek|bayou|branch|river|slough|stream|drain|ditch|coulee)\b/.test(n)||l.water)return 'creek';
  if(/\b(road|rd|lane|ln|hwy|highway|drive|dr|driveway|gravel)\b/.test(n))return 'road';
  if(/\b(trail|path|walk|atv|lane to|route)\b/.test(n))return 'trail';
  if(/^(creeks?|water|streams?|waterways?)$/.test(f))return 'creek';if(/^roads?$/.test(f))return 'road';if(/^(trails?|paths?|routes?)$/.test(f))return 'trail';
  if(kmlBlue(l.color))return 'creek';return 'trail'}

/* ---------- geometry ---------- */
const R_EARTH_MI=3958.8;
function distMi(a,b){const r=Math.PI/180,dLa=(b.lat-a.lat)*r,dLo=(b.lng-a.lng)*r;const h=Math.sin(dLa/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dLo/2)**2;return 2*R_EARTH_MI*Math.asin(Math.sqrt(h))}
function segX(p1,p2,p3,p4){const d=(a,b,c)=>(c[0]-a[0])*(b[1]-a[1])-(b[0]-a[0])*(c[1]-a[1]);const d1=d(p3,p4,p1),d2=d(p3,p4,p2),d3=d(p1,p2,p3),d4=d(p1,p2,p4);return d1*d2<0&&d3*d4<0}
/* does the straight line from camp to the stand cross a creek line? (a hint, not a route) */
function crossesCreek(geo,from,to){if(!from||!to)return false;const a=[from.lng,from.lat],b=[to.lng,to.lat];
  return (geo.lines||[]).filter(l=>l.kind==='creek').some(l=>l.pts.some((p,i)=>i&&segX(a,b,l.pts[i-1],p)))}
function geoCenter(geo){const all=[...(geo.polys||[]).flatMap(p=>p.pts),...(geo.points||[]).map(p=>[p.lng,p.lat])];if(!all.length)return null;
  return {lng:avg(all.map(a=>a[0])),lat:avg(all.map(a=>a[1]))}}
/* Web Mercator → pixel space fitted to the property, so satellite tiles line up exactly */
function projector(geo,stands,W=560,H=null){
  const pts=[...(geo.polys||[]).flatMap(p=>p.pts),...(geo.lines||[]).flatMap(l=>l.pts),...(geo.points||[]).map(p=>[p.lng,p.lat]),...stands.filter(s=>s.lat!=null).map(s=>[s.lng,s.lat])];
  if(!pts.length)return null;
  const wx=lng=>(lng+180)/360,wy=lat=>{const s=Math.sin(lat*Math.PI/180);return .5-Math.log((1+s)/(1-s))/(4*Math.PI)};
  const xs=pts.map(p=>wx(p[0])),ys=pts.map(p=>wy(p[1]));let x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const pad=Math.max(x1-x0,y1-y0,2e-6)*.08;x0-=pad;x1+=pad;y0-=pad;y1+=pad;
  if(!H)H=Math.round(Math.max(W*.6,Math.min(W*1.3,W*(y1-y0)/(x1-x0))));
  const k=Math.min(W/(x1-x0),H/(y1-y0));const ox=(W-(x1-x0)*k)/2,oy=(H-(y1-y0)*k)/2;
  const P=(lng,lat)=>[ox+(wx(lng)-x0)*k,oy+(wy(lat)-y0)*k];
  const z=Math.max(1,Math.min(19,Math.floor(Math.log2(k/256))));
  const mpp=(lat)=>(40075016.686*Math.cos(lat*Math.PI/180))/k; // metres per pixel
  return {P,k,x0,y0,ox,oy,z,W,H,mpp,lat:avg(pts.map(p=>p[1]))};
}
function tileLayer(pr){
  // Esri World Imagery tiles; only draws where the host allows remote images (your own site, not the Claude preview)
  const n=2**pr.z,ts=pr.k/n;const tx0=Math.floor(pr.x0*n),ty0=Math.floor(pr.y0*n),tx1=Math.floor((pr.x0+pr.W/pr.k)*n),ty1=Math.floor((pr.y0+pr.H/pr.k)*n);
  let out='';if((tx1-tx0+1)*(ty1-ty0+1)>80)return '';
  for(let x=tx0;x<=tx1;x++)for(let y=ty0;y<=ty1;y++)out+=`<image href="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${pr.z}/${y}/${x}" x="${(pr.ox+(x/n-pr.x0)*pr.k).toFixed(1)}" y="${(pr.oy+(y/n-pr.y0)*pr.k).toFixed(1)}" width="${(ts+.6).toFixed(1)}" height="${(ts+.6).toFixed(1)}" preserveAspectRatio="none" onerror="this.remove()"/>`;
  return `<g class="tiles">${out}</g>`;
}
function scaleBar(pr){
  const m=pr.mpp(pr.lat);const opts=[50,100,200,250,500,1000,1609.34,3218.7];const want=pr.W*.18*m;const len=opts.reduce((a,b)=>Math.abs(b-want)<Math.abs(a-want)?b:a);
  const px=len/m;const lab=len>=1609?`${(len/1609.34).toFixed(0)} mi`:`${Math.round(len*3.28084/10)*10} ft`;
  return `<g transform="translate(16 ${pr.H-18})"><rect x="-6" y="-19" width="${px+12}" height="30" rx="4" fill="var(--bg)" opacity=".85"/><path d="M0 0h${px}M0 -5v10M${px} -5v10" stroke="var(--ink)" stroke-width="2.5"/><text x="${px/2}" y="-7" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">${lab}</text></g>
   <g transform="translate(${pr.W-30} 30)"><circle r="19" fill="var(--bg)" opacity=".85"/><path d="M0 -13l6 16-6-4-6 4z" fill="var(--cu)"/><text y="15" text-anchor="middle" font-size="10" font-weight="800" fill="var(--ink)">N</text></g>`;
}
/* the real property map */
function geoMapSvg(c,opt={}){
  const geo=c.geo,L=opt.layers||{},avail=opt.avail||{};const W=opt.W||Math.round(Math.min(760,Math.max(330,(document.querySelector('main')?.clientWidth||innerWidth)-40)));const pr=projector(geo,c.stands,W);if(!pr)return '';
  const path=pts=>pts.map((p,i)=>(i?'L':'M')+pr.P(p[0],p[1]).map(v=>v.toFixed(1)).join(' ')).join('');
  const lab=(x,y,t,cls='')=>`<text class="glab ${cls}" x="${x}" y="${y}" text-anchor="middle">${esc(t)}</text>`;
  const sat=opt.sat;
  let s=`<svg viewBox="0 0 ${pr.W} ${pr.H}" class="geomap ${sat?'sat':''}" role="group" aria-label="Property map">
   <rect width="${pr.W}" height="${pr.H}" fill="${sat?'#2b3326':'var(--surf)'}"/>${sat?tileLayer(pr):''}
   ${(geo.polys||[]).map(p=>`<path d="${path(p.pts)}Z" fill="${sat?'none':'var(--surf2)'}" stroke="${sat?'#fff':'var(--ink)'}" stroke-width="2" stroke-dasharray="8 5"/>`).join('')}`;
  if(L.routes!==false)s+=(geo.lines||[]).filter(l=>l.kind!=='creek').map(l=>`<path d="${path(l.pts)}" fill="none" stroke="${l.kind==='road'?(sat?'#F3EEE2':'var(--ink2)'):(sat?'#E4784A':'var(--cu)')}" stroke-width="${l.kind==='road'?3:2.5}" stroke-dasharray="${l.kind==='road'?'none':'1 8'}" stroke-linecap="round"/>`).join('');
  if(L.creek!==false)s+=(geo.lines||[]).filter(l=>l.kind==='creek').map(l=>`<path d="${path(l.pts)}" fill="none" stroke="var(--water)" stroke-width="8" opacity=".45" stroke-linecap="round"/><path d="${path(l.pts)}" fill="none" stroke="#7FB2D6" stroke-width="3"/><path class="flow" d="${path(l.pts)}" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`).join('');
  const others=(geo.points||[]).filter(p=>!['stand','skip'].includes(p.kind));
  s+=others.map(p=>{const[x,y]=pr.P(p.lng,p.lat);const ic={camp:'⌂',gate:'G',parking:'P',crossing:'X',plot:'F',camera:'C',feeder:'f'}[p.kind]||'•';
    if(p.kind==='camera'&&L.cameras===false||p.kind==='feeder'&&L.feeders===false)return '';
    return `<g class="mk" ${p.kind==='crossing'?'tabindex="0" role="link" data-act="go" data-h="creek"':p.kind==='camera'?'tabindex="0" role="link" data-act="go" data-h="cameras"':''}><rect x="${x-9}" y="${y-9}" width="18" height="18" rx="${p.kind==='camp'?3:9}" fill="${p.kind==='camera'?'var(--water)':p.kind==='crossing'?'var(--bg)':'var(--slate)'}" stroke="#fff" stroke-width="2.5"/><text x="${x}" y="${y+4}" text-anchor="middle" font-size="11" font-weight="800" fill="${p.kind==='crossing'?'var(--ink)':'#fff'}">${ic}</text>${opt.labels!==false?lab(x,y+24,p.name,'small'):''}</g>`}).join('');
  if(L.stands!==false)s+=c.stands.filter(st=>st.lat!=null).map(st=>{const[x,y]=pr.P(st.lng,st.lat);const a=avail[st.id];const col=a==='out'?'var(--bad)':a==='res'?'var(--warn)':'var(--cu)';
    return `<g class="mk" tabindex="0" role="link" data-act="go" data-h="stand-${esc(st.id)}" aria-label="${esc(st.name)}"><circle class="halo" cx="${x}" cy="${y}" r="14" fill="${col}" opacity=".25"/><circle cx="${x}" cy="${y}" r="8" fill="${st.tier==='A'?col:'#fff'}" stroke="${col}" stroke-width="3"/>${opt.labels!==false?lab(x,y-14,st.name):''}</g>`}).join('');
  s+=scaleBar(pr)+(sat?`<text x="${pr.W-8}" y="${pr.H-8}" text-anchor="end" font-size="9" fill="#fff" opacity=".85">Imagery: Esri, Maxar, Earthstar Geographics</text>`:'')+'</svg>';
  return s;
}

/* ---------- photo EXIF: capture time (+GPS when the camera writes it) ---------- */
async function readExif(file){
  try{const buf=await file.slice(0,262144).arrayBuffer();const v=new DataView(buf);if(v.getUint16(0)!==0xFFD8)return {};
    let o=2;while(o<v.byteLength-4){const mk=v.getUint16(o),len=v.getUint16(o+2);if(mk===0xFFE1&&v.getUint32(o+4)===0x45786966){return parseTiff(v,o+10)}o+=2+len}
  }catch(e){}return {};
}
function parseTiff(v,t){
  const le=v.getUint16(t)===0x4949;const u16=o=>v.getUint16(t+o,le),u32=o=>v.getUint32(t+o,le);
  const ifd=(off)=>{const n=u16(off),m={};for(let i=0;i<n;i++){const e=off+2+i*12;m[u16(e)]={type:u16(e+2),cnt:u32(e+4),val:e+8}}return m};
  const str=(en)=>{const off=en.cnt>4?u32(en.val):en.val;let s='';for(let i=0;i<en.cnt-1;i++)s+=String.fromCharCode(v.getUint8(t+off+i));return s};
  const rat=(en,i)=>{const off=u32(en.val)+i*8;return u32(off)/u32(off+4)};
  const out={};const i0=ifd(u32(4));
  let dt=i0[0x0132]&&str(i0[0x0132]);
  if(i0[0x8769]){const ex=ifd(u32(i0[0x8769].val));if(ex[0x9003])dt=str(ex[0x9003])}
  if(dt){const m=dt.match(/(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})/);if(m)out.local=`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}`}
  if(i0[0x8825]){try{const g=ifd(u32(i0[0x8825].val));const dms=en=>rat(en,0)+rat(en,1)/60+rat(en,2)/3600;
    if(g[2]&&g[4]){let lat=dms(g[2]),lng=dms(g[4]);if(g[1]&&str({...g[1],cnt:2})==='S')lat=-lat;if(g[3]&&str({...g[3],cnt:2})==='W')lng=-lng;if(lat&&lng)out.gps={lat,lng}}}catch(e){}}
  return out;
}

/* ---------- Route from camp to a stand along your trails and roads ----------
   Builds a graph from trail/road lines (densified every ~20 m; vertices within ~25 m of each other
   are joined so crossing trails connect), then finds the shortest walk. Off-trail legs (camp → nearest
   trail, trail → stand) count 1.6× so the route prefers trails. Returns null if there's nothing to route on. */
function routeOnTrails(geo,from,to){
  const lines=(geo&&geo.lines||[]).filter(l=>l.kind==='trail'||l.kind==='road');
  const P=[],adj=[],key=new Map();const OFF=1.6,STEP=0.0125,JOIN=0.0155; // miles
  const node=(lng,lat)=>{const k=lng.toFixed(6)+','+lat.toFixed(6);let i=key.get(k);if(i==null){i=P.length;P.push({lng,lat});adj.push([]);key.set(k,i)}return i};
  const link=(a,b,w)=>{if(a===b)return;adj[a].push([b,w]);adj[b].push([a,w])};
  for(const l of lines){let prev=null;for(let j=0;j<l.pts.length;j++){const [lng,lat]=l.pts[j];
      if(prev!==null){const a=P[prev],d=distMi(a,{lng,lat});const n=Math.max(1,Math.ceil(d/STEP));let last=prev;
        for(let k=1;k<=n;k++){const t=k/n;const id=node(a.lng+(lng-a.lng)*t,a.lat+(lat-a.lat)*t);link(last,id,d/n);last=id}prev=last}
      else prev=node(lng,lat)}}
  if(!P.length)return null;
  // join nearby vertices (grid buckets ~30 m)
  const cell=0.0003,grid=new Map(),gk=(x,y)=>x+'|'+y;
  P.forEach((p,i)=>{const k=gk(Math.floor(p.lng/cell),Math.floor(p.lat/cell));(grid.get(k)||grid.set(k,[]).get(k)).push(i)});
  P.forEach((p,i)=>{const cx=Math.floor(p.lng/cell),cy=Math.floor(p.lat/cell);for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(const j of grid.get(gk(cx+dx,cy+dy))||[]){if(j<=i)continue;const d=distMi(p,P[j]);if(d<JOIN&&!adj[i].some(e=>e[0]===j))link(i,j,d)}});
  const S=P.length,T=S+1;P.push(from,to);adj.push([],[]);
  const near=(pt,k)=>P.slice(0,S).map((p,i)=>[i,distMi(pt,p)]).sort((a,b)=>a[1]-b[1]).slice(0,k);
  for(const [i,d] of near(from,4)){adj[S].push([i,d*OFF]);adj[i].push([S,d*OFF])}
  for(const [i,d] of near(to,4)){adj[T].push([i,d*OFF]);adj[i].push([T,d*OFF])}
  const direct=distMi(from,to);adj[S].push([T,direct*OFF]);
  // Dijkstra with a small binary heap
  const dist=new Float64Array(P.length).fill(Infinity),prv=new Int32Array(P.length).fill(-1),h=[[0,S]];dist[S]=0;
  const push=x=>{h.push(x);let i=h.length-1;while(i){const p=(i-1)>>1;if(h[p][0]<=h[i][0])break;[h[p],h[i]]=[h[i],h[p]];i=p}};
  const pop=()=>{const top=h[0],last=h.pop();if(h.length){h[0]=last;let i=0;for(;;){const l=2*i+1,r=l+1;let m=i;if(l<h.length&&h[l][0]<h[m][0])m=l;if(r<h.length&&h[r][0]<h[m][0])m=r;if(m===i)break;[h[m],h[i]]=[h[i],h[m]];i=m}}return top};
  while(h.length){const [d,u]=pop();if(d>dist[u])continue;if(u===T)break;for(const [v,w] of adj[u]){const nd=d+w;if(nd<dist[v]){dist[v]=nd;prv[v]=u;push([nd,v])}}}
  if(!isFinite(dist[T]))return null;
  const path=[];for(let u=T;u!==-1;u=prv[u])path.push(u);path.reverse();
  let onTrail=0,off=0;for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i];const d=distMi(P[a],P[b]);if(a>=S||b>=S)off+=d;else onTrail+=d}
  return {pts:path.map(i=>[P[i].lng,P[i].lat]),onTrail:+onTrail.toFixed(2),off:+off.toFixed(2),mi:+(onTrail+off).toFixed(2),direct:+direct.toFixed(2)};
}
/* Walking estimate: 2.5 mph on trails/roads, 1.5 mph through the woods. */
function walkMin(r){return r?Math.max(1,Math.round(r.onTrail/2.5*60+r.off/1.5*60)):null}
