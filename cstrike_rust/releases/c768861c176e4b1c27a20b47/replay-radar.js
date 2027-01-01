import {vectorOverview,drawVectorOverview} from "./replay-vector-overview.js";
import {BuyZoneLayer,buyZoneLegend} from "./replay-buy-zones.js";
import {recordedCameraPlayer} from "./replay-hud.js";
import {drawSoundRadarRanges} from "./replay-sound-radar.js";
// Local entity snapshots in POV demos can contain a zero-origin placeholder.
 // In the recorded player's own view, use the same predicted position for
 // both overview modes; the camera cone must not point from another location.
export function radarActors(snapshot,state=null,meta=null){
  const players=snapshot?.players||[],pov=snapshot?.pov;
  if(!pov||pov.intermission||pov.spectator||pov.health<=0||pov.observerMode!=null&&pov.observerMode!==0||recordedCameraPlayer(pov)!==pov.slot||
     !pov.simulationOrigin?.every(Number.isFinite)||pov.simulationOrigin.length!==3)return players;
  const actor=players.find(p=>p.slot===pov.slot),identity=snapshot.roster?.find(p=>p.slot===pov.slot);
  const local={...actor,slot:pov.slot,name:actor?.name||identity?.name||"Recorded POV",origin:pov.simulationOrigin,angles:pov.angles,
    health:pov.health??actor?.health,solid:pov.health>0?2:actor?.solid};
  const actual=actor?players.map(p=>p===actor?local:p):[local,...players];
  // Radar packets carry the recorder's own last received teammate position,
  // including actors outside packet visibility. Never fabricate an angle,
  // overwrite a visible entity, or show old positions after a camera switch.
  const team=state?.teams?.[pov.slot];
  if(meta?.hltv!==false||pov.slot!==meta.localSlot||pov.spectator||pov.health<=0||!["CT","TERRORIST"].includes(team))return actual;
  const now=snapshot.time,seen=new Set(actual.map(p=>p.slot));
  for(const [key,r] of Object.entries(state.radarPositions||{})){
    const slot=+key,age=now-r.time,flags=state.attrs?.[slot]??null,health=state.health?.[slot]??null;
    if(seen.has(slot)||r.recipient!==pov.slot||state.teams[slot]!==team||state.spectating?.[slot]||flags&1||health===0||!(age>=0&&age<=2.5))continue;
    const identity=snapshot.roster?.find(p=>p.slot===slot);if(!identity)continue;
    actual.push({slot,name:identity.name,team,origin:r.origin,health,flags,radarPositionOnly:true,radarTime:r.time});
  }
  return actual;
}
// A compact vector C4 pictogram stays legible at radar size. The planted
// pulse follows replay time (including seeks and playback speed), not a second
// animation loop, so paused frames remain still.
export function bombPulse(elapsed){
  const t=Number.isFinite(elapsed)?Math.max(0,elapsed):0;
  return .5+.5*Math.cos(t*2*Math.PI/1.1);
}
export function drawRadarBomb(c,x,y,size,state,elapsed=0){
  const planted=state==="planted",pulse=planted?bombPulse(elapsed):0;
  c.save();c.translate(x,y);
  if(planted){
    // Fixed-size soft red glow; the planted icon never emits radar rings.
    c.shadowColor="#ff403d";c.shadowBlur=3+4*pulse;
    c.globalAlpha=.64+.36*pulse;
  }
  c.scale(size/16,size/16);
  c.fillStyle=planted?"#ff7666":"#edb45b";c.strokeStyle="#111923";c.lineWidth=1.4;c.lineJoin="round";
  // Case, loops/wires and keypad. No letter shorthand or competing labels.
  c.beginPath();if(c.roundRect)c.roundRect(-6,-5,12,12,2);else c.rect(-6,-5,12,12);c.fill();c.stroke();
  c.strokeStyle=planted?"#ffc4ac":"#f8d48b";c.lineWidth=1.7;c.beginPath();c.moveTo(-4,-5);c.lineTo(-4,-8);c.lineTo(1,-8);c.lineTo(3,-5);c.stroke();
  c.shadowBlur=0;c.fillStyle="#282b31";c.fillRect(-3,-2,6,2.4);
  for(let col=0;col<2;col++)for(let row=0;row<2;row++)c.fillRect(-2.8+3.1*col,1.3+2.6*row,2.5,1.8);
  c.restore();
}
const validOrigin=p=>Array.isArray(p?.origin)&&p.origin.length>=2&&p.origin.slice(0,2).every(Number.isFinite);
const liveActor=p=>validOrigin(p)&&!(p.flags&1)&&!(Number.isFinite(p.health)&&p.health<=0)&&p.solid!==0;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
// Scope animation is purely a function of recorded time and per-player
// event history: no wall-clock timers and no state from the previously
// observed player's camera. A missing FOV remains unknown.
const validFov=v=>Number.isFinite(v)&&v>=1&&v<=179;
const FOV_TRANSITION=.12;
function fovDisplayAt(row,time){
  if(!row||!validFov(row.value))return null;
  if(!validFov(row.from))return row.value;
  const u=clamp((time-row.time)/FOV_TRANSITION,0,1),p=u*u*(3-2*u);
  return row.from+(row.value-row.from)*p;
}
export class RadarFovIndex{
  constructor(events=[]){
    this.tracks=new Map();
    const identities=new Map(),add=(slot,time,value)=>{
      let track=this.tracks.get(slot);
      if(!track){track=[];this.tracks.set(slot,track);}
      const last=track.at(-1);
      if(last?.value===value)return;
      const from=fovDisplayAt(last,time);
      track.push({time,value,from});
    };
    for(const e of events.filter(e=>e.kind==="fov"||e.kind==="identity").sort((a,b)=>a.time-b.time)){
      if(!Number.isFinite(e.time))continue;
      if(e.kind==="identity"&&Number.isInteger(e.slot)&&e.slot>0&&e.slot<=32){
        const prior=identities.get(e.slot);
        if(!e.connected||prior!==undefined&&prior!==e.userId)add(e.slot,e.time,null);
        identities.set(e.slot,e.connected?e.userId:0);
      }else if(e.kind==="fov"&&Number.isInteger(e.slot)&&e.slot>=0&&e.slot<=32&&validFov(e.fov)){
        if(e.slot===0)for(let slot=1;slot<=32;slot++)add(slot,e.time,e.fov);
        else add(e.slot,e.time,e.fov);
      }
    }
  }
  at(slot,time){
    const track=this.tracks.get(slot);if(!track?.length||!Number.isFinite(time))return null;
    let low=0,high=track.length;
    while(low<high){const mid=(low+high)>>1;if(track[mid].time<=time)low=mid+1;else high=mid;}
    const row=track[low-1];if(!row||!validFov(row.value))return null;
    return {recorded:row.value,display:fovDisplayAt(row,time),eventTime:row.time};
  }
}
// Native R_SetFrustum keeps the recorded horizontal FOV at <=1.5 aspect,
// and widens it above that aspect with the same 4:3 vertical projection.
// Keep the original value alongside the actual visible horizontal sector.
export function horizontalRadarFov(fov,width,height){
  if(!validFov(fov))return null;
  const aspect=Number.isFinite(width)&&Number.isFinite(height)&&height>0?width/height:0;
  const horizontal=aspect>1.5?2*Math.atan(Math.tan(fov*Math.PI/360)*aspect*.75)*180/Math.PI:fov;
  return validFov(horizontal)?horizontal:90;
}
export function observedRadarFov(index,snapshot,chosen,third=false,recordedStateFov=null,width=null,height=null){
  if(third||!Number.isInteger(chosen?.slot)||chosen.slot<=0||!Number.isFinite(snapshot?.time))return null;
  let source,value,display,eventTime=null;
  const pov=snapshot.pov;
  if(chosen.pov&&recordedCameraPlayer(pov)===chosen.slot){
    if(!validFov(pov?.fov))return null;
    source="recordedPov";value=display=pov.fov;
    // The local SetFOV transition describes the recorder's own camera.
    // Do not attribute a smoothing source to someone being spectated.
    const transition=chosen.slot===pov.slot?index?.at(pov.slot,snapshot.time):null;
    if(transition?.recorded===value){display=transition.display;eventTime=transition.eventTime;}
  }else{
    // updateHUD uses a default 90 to render unknown data. Never take that
    // display fallback as a recorded sector; use the actual FOV receipt.
    if(!validFov(recordedStateFov))return null;
    source="recordedPlayer";value=display=recordedStateFov;
    const transition=index?.at(chosen.slot,snapshot.time);
    if(transition?.recorded===value){display=transition.display;eventTime=transition.eventTime;}
  }
  return {recorded:value,display,angle:horizontalRadarFov(display,width,height),source,eventTime};
}
// Full/Compact are information modes, not just different canvas sizes. Auto
// retains the existing compact-sized desktop map while showing full detail.
export function radarDisplay(setting,mobile=false){
  if(setting==="auto")return mobile?{size:"off",mode:"off"}:{size:"small",mode:"full"};
  if(setting==="large")return {size:"large",mode:"full"};
  if(setting==="small")return {size:"small",mode:"compact"};
  return {size:"off",mode:"off"};
}
// Pre-index round starts, including genuine game restarts. A local ResetHUD
// fallback is used only when there is no recorded round clock: it can also
// be sent when respawning or changing camera in custom POV recordings.
export function radarRoundBoundaries(timeline){
  const starts=(timeline?.roundStarts||[]).map(r=>r.time);
  const restarts=(timeline?.events||[]).filter(e=>e.kind==="roundOutcome"&&e.result==="RESTART").map(e=>e.time);
  const fallback=starts.length?[]:(timeline?.events||[]).filter(e=>e.kind==="hudReset"&&e.slot!=null).map(e=>e.time);
  return [...new Set([...starts,...restarts,...fallback].filter(Number.isFinite))].sort((a,b)=>a-b);
}
export function radarRoundCutoff(boundaries,time,recordedReset=null){
  let low=0,high=boundaries.length;
  while(low<high){const mid=(low+high)>>1;if(boundaries[mid]<=time)low=mid+1;else high=mid;}
  return Math.max(low?boundaries[low-1]:-Infinity,Number.isFinite(recordedReset)&&recordedReset<=time?recordedReset:-Infinity);
}
const grenadeModel=/^models\/w_(flashbang|hegrenade|smokegrenade)\.mdl$/i;
const bombModel=/^models\/w_(backpack|c4)\.mdl$/i;
const grenadeColors={flashbang:"#fff0a1",hegrenade:"#ff6857",smokegrenade:"#bccadd"};
const effectAge=(e,time,cutoff)=>Number.isFinite(e.time)&&e.time>=cutoff&&e.time<=time?time-e.time:Infinity;
const distance2=(a,b)=>a.slice(0,2).reduce((d,v,i)=>d+(v-b[i])**2,0);
// Visual lifetimes deliberately shorter than the decoder's generic sprite
// receipt window. Never label an arbitrary steam sprite as a smoke grenade.
export function radarUtilityState(effects=[],entities=[],trails=[],time=0,cutoff=-Infinity,sampleTime=time){
  const markers=[],explosions=[];
  for(const e of effects){
    if(!validOrigin(e))continue;
    const age=effectAge(e,time,cutoff);
    if(e.kind==="smokeGrenade"){
      const life=clamp(Number(e.life??e.window)||30,1,32);
      if(age>=life)continue;
      markers.push({kind:"smoke",origin:e.origin,time:e.time,age,alpha:Math.min(1,Math.max(0,(life-age)/Math.min(4,life))),radius:clamp(Number(e.radius)||180,40,360),entity:e.entity});
    }else if(e.kind==="flashDeployment"||e.kind==="flash"){
      if(age>=2.2)continue;
      markers.push({kind:"flash",origin:e.origin,time:e.time,age,alpha:(1-age/2.2)**1.5,radius:180,entity:e.entity});
    }else if(e.kind==="explosion"&&age<1.4)explosions.push(e);
  }
  // Stock HE records two offset fire/explosion sprites at the same time.
  // Merge nearby sprite pairs to one cosmetic centre instead of displaying
  // two grenade blasts. This is not a reconstructed damage radius.
  const groups=[];
  for(const e of explosions.sort((a,b)=>a.time-b.time)){
    const paired=/^sprites\/(?:fexplo|eexplo)\.spr$/i.test(e.sprite||"");
    const g=paired?groups.find(g=>g.paired&&g.events.length===1&&g.events[0].sprite!==e.sprite&&Math.abs(g.time-e.time)<.08&&distance2(g.events[0].origin,e.origin)<=128**2):null;
    if(g)g.events.push(e);else groups.push({time:e.time,paired,events:[e]});
  }
  for(const g of groups){
    const age=time-g.time,origin=[0,1,2].map(i=>g.events.reduce((s,e)=>s+(e.origin[i]||0),0)/g.events.length);
    markers.push({kind:g.paired?"he":"blast",origin,time:g.time,age,alpha:(1-age/1.4)**1.5,radius:g.paired?220:260});
  }
  // Suppress stale discrete entities until the underlying entity packet has
  // reached the new round. A still-bouncing deployed smoke canister is not a
  // second grenade. Match recorded slot/model and recent deployment only.
  const seen=new Set(),projectiles=[];
  if(sampleTime>=cutoff)for(const e of entities){
    const name=grenadeModel.exec(e.model||"")?.[1]?.toLowerCase();
    if(!name||!validOrigin(e)||seen.has(e.slot))continue;
    const track=trails.find(t=>t.slot===e.slot&&t.model===e.model);
    if(track?.points?.length&&track.points[0][0]<cutoff)continue;
    if(track?.deployed!=null&&track.deployed<=time)continue;
    if(markers.some(m=>m.entity===e.slot&&m.kind===(name==="smokegrenade"?"smoke":name==="flashbang"?"flash":"he")))continue;
    seen.add(e.slot);projectiles.push({name,origin:e.origin,slot:e.slot,
      points:(track?.points||[]).filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&p[0]>=cutoff&&p[0]<=time&&Array.isArray(p[1])&&p[1].slice(0,2).every(Number.isFinite))});
  }
  return {markers,projectiles};
}
function visualRadius(project,origin,radius,min,max){
  const a=project(origin),b=project([origin[0]+radius,origin[1],origin[2]||0]);
  return clamp(Math.hypot(a[0]-b[0],a[1]-b[1]),min,max);
}
function radarCloud(c,x,y,r,alpha){
  c.save();c.globalAlpha=.85*alpha;
  // A scalloped cloud silhouette, not the generic circular marker used for
  // moving grenades. Multiple lobes are deterministic when seeking.
  const lobes=[[-.48,.13,.43],[-.2,-.34,.4],[.25,-.28,.45],[.56,.04,.39],[.25,.36,.38],[-.19,.39,.39],[0,0,.58]];
  const silhouette=padding=>{c.beginPath();for(const [dx,dy,rr] of lobes){
    const radius=rr*r+padding;c.moveTo(x+dx*r+radius,y+dy*r);c.arc(x+dx*r,y+dy*r,radius,0,Math.PI*2);
  }c.fill("nonzero");};
  // Outer union plus inner union produce an actual cloud silhouette without
  // drawing internal circle outlines that would look like a flower.
  c.fillStyle="#dbe5f4";silhouette(.75);
  c.fillStyle="#a5b2c9";silhouette(0);
  c.fillStyle="#e9eef8";c.globalAlpha=.20*alpha;c.beginPath();c.arc(x-.14*r,y-.18*r,.33*r,0,Math.PI*2);c.fill();
  c.restore();
}
function radarFlash(c,x,y,r,alpha){
  c.save();c.globalAlpha=alpha;c.translate(x,y);
  const g=c.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,"#ffffff");g.addColorStop(.34,"#fff4ad");g.addColorStop(1,"#fff4ad00");
  c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();
  c.strokeStyle="#fff6c4";c.lineWidth=1.5;
  c.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,d=i%2?r*.62:r;c.moveTo(Math.cos(a)*r*.31,Math.sin(a)*r*.31);c.lineTo(Math.cos(a)*d,Math.sin(a)*d);}c.stroke();
  c.restore();
}
function radarBlast(c,x,y,r,alpha,age){
  c.save();c.globalAlpha=alpha;c.translate(x,y);
  const reach=r*(.32+.68*clamp(age/.65,0,1));
  const g=c.createRadialGradient(0,0,0,0,0,reach);g.addColorStop(0,"#fff0ae");g.addColorStop(.22,"#ff9866bb");g.addColorStop(.65,"#e8313b66");g.addColorStop(1,"#e8313b00");
  c.fillStyle=g;c.beginPath();c.arc(0,0,reach,0,Math.PI*2);c.fill();
  c.strokeStyle="#ff624f";c.lineWidth=1.6;c.beginPath();c.arc(0,0,reach,0,Math.PI*2);c.stroke();
  c.strokeStyle="#ffd09a";c.lineWidth=1;c.beginPath();c.arc(0,0,Math.max(2,reach*.36),0,Math.PI*2);c.stroke();
  c.restore();
}

// Focus in full-map pixel coordinates: a cached static raster can be panned
// and scaled while actor glyphs remain at their original readable size.
export function radarFocus(previous,w,h,points,time){
  const maxZoom=3,margin=Math.min(24,Math.min(w,h)*.18);
  if(!points.length)return {x:w/2,y:h/2,zoom:1,time,w,h};
  const minX=Math.min(...points.map(p=>p[0])),maxX=Math.max(...points.map(p=>p[0])),
    minY=Math.min(...points.map(p=>p[1])),maxY=Math.max(...points.map(p=>p[1]));
  const fit=Math.min(maxZoom,(w-2*margin)/Math.max(1,maxX-minX),(h-2*margin)/Math.max(1,maxY-minY));
  // Do not crop a broadly spread opening: retain the complete map until
  // the combat envelope comfortably fits a closer view.
  const targetZoom=Math.min(fit*.94,1+Math.max(0,fit-1.6)*1.3);
  // A central spread already occupying the full map should keep the familiar
  // overview; large spreads always get enough room rather than clipping.
  const targetX=targetZoom<=1.05?w/2:(minX+maxX)/2;
  const targetY=targetZoom<=1.05?h/2:(minY+maxY)/2;
  const dt=time-(previous?.time??time);
  const fresh=!previous||previous.w!==w||previous.h!==h||dt<0||dt>1.5;
  const smoothing=fresh?1:1-Math.exp(-dt/0.55);
  const zoom=fresh?targetZoom:Math.min(fit,previous.zoom+(targetZoom-previous.zoom)*smoothing);
  const halfX=(w/2-margin)/zoom,halfY=(h/2-margin)/zoom;
  const x=clamp(fresh?targetX:previous.x+(targetX-previous.x)*smoothing,maxX-halfX,minX+halfX);
  const y=clamp(fresh?targetY:previous.y+(targetY-previous.y)*smoothing,maxY-halfY,minY+halfY);
  return {x,y,zoom,time,w,h};
}
// Smooth the sampled elevation field in world units, not screen pixels.
// Premultiplied sums keep missing neighbours from appearing as low floors.
// The reachable mask is never expanded: smoothing only feathers its interior;
// exact vector BSP coverage is applied separately, after this operation.
export function smoothReachableField(data,width,height,radius){
  radius=Math.max(1,Math.round(radius));
  const n=width*height,side=2*radius+1,area=side*side;
  const hAlpha=new Float32Array(n),hDepth=new Float32Array(n);
  const a=new Uint8ClampedArray(n),z=new Uint8ClampedArray(n);
  for(let y=0;y<height;y++){
    let sumA=0,sumZ=0;
    for(let x=0;x<=Math.min(radius,width-1);x++){
      const i=4*(y*width+x),v=data[i+3];sumA+=v;sumZ+=v*data[i];
    }
    for(let x=0;x<width;x++){
      const j=y*width+x;hAlpha[j]=sumA;hDepth[j]=sumZ;
      const left=x-radius,right=x+radius+1;
      if(left>=0){const i=4*(y*width+left),v=data[i+3];sumA-=v;sumZ-=v*data[i];}
      if(right<width){const i=4*(y*width+right),v=data[i+3];sumA+=v;sumZ+=v*data[i];}
    }
  }
  for(let x=0;x<width;x++){
    let sumA=0,sumZ=0;
    for(let y=0;y<=Math.min(radius,height-1);y++){const j=y*width+x;sumA+=hAlpha[j];sumZ+=hDepth[j];}
    for(let y=0;y<height;y++){
      const j=y*width+x,original=data[4*j+3];
      if(original&&sumA>0){
        const t=clamp((sumA/(255*area)-.32)/.44,0,1);
        a[j]=original*t*t*(3-2*t);
        z[j]=sumZ/sumA;
      }
      const top=y-radius,bottom=y+radius+1;
      if(top>=0){const k=top*width+x;sumA-=hAlpha[k];sumZ-=hDepth[k];}
      if(bottom<height){const k=bottom*width+x;sumA+=hAlpha[k];sumZ+=hDepth[k];}
    }
  }
  return {a,z};
}
// One immutable static raster per map/viewport size. Playback updates only an
// image blit and the recorded actors, not thousands of BSP face paths each frame.
export class ReplayRadar {
  constructor() {
    this.polygons = [];
    this.sites = [];
    this.buyZones=null;this.buyZoneLayer=new BuyZoneLayer();
    this.landmarks = [];
    this.bounds = null;
    this.relief = [];
    this.heightRange = [0,1];
    this.cache = new WeakMap();
    this.vectorCache = new WeakMap();
    this.mapTileCache = new WeakMap();
    this.playerHits = new WeakMap();
    this.rasters = 0;
    this.playable = null;
    this.routeSamples = [];
    this.geometryMode = "playable";
    this.focus = null;
  }
  resetFocus(){this.focus=null;}
  setMap(polygons = [], sites = [], landmarks = [], playable = null, routeSamples = [], details = [], buyZones = null) {
    this.details=details;this.buyZones=buyZones;this.buyZoneLayer.reset();
    this.routeSamples=routeSamples.filter(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)).slice(0,5000);
    this.polygons = polygons;
    this.sites = sites;
    this.landmarks=landmarks;
    this.playable=playable;
    this.rebuildGeometry();
  }
  setGeometryMode(mode){this.geometryMode=mode;this.rebuildGeometry();}
  rebuildGeometry(){
    const polygons=this.polygons;
    const playable=this.geometryMode==="playable"&&this.playable?.cells?.length>=30;
    this.filtered=!!playable;
    const radius=playable?this.playable.step*.5+12:0;
    const shapes=playable?this.playable.cells.map(([x,y,z])=>[[x-radius,y-radius,z],[x+radius,y-radius,z],[x+radius,y+radius,z],[x-radius,y+radius,z]]):polygons;
    this.cache = new WeakMap();
    this.vectorCache = new WeakMap();
    this.mapTileCache = new WeakMap();
    this.playerHits = new WeakMap();
    this.resetFocus();
    this.bounds = null;
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const poly of shapes)
      for (const p of poly) {
        if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
        minX = Math.min(minX, p[0]);
        minY = Math.min(minY, p[1]);
        maxX = Math.max(maxX, p[0]);
        maxY = Math.max(maxY, p[1]);
      }
    if (Number.isFinite(minX) && maxX > minX && maxY > minY)
      this.bounds = { minX, minY, maxX, maxY };
    // Draw the higher face last. The height field is derived from the exact
    // recorded map surfaces, not from invented routes or an external image.
    this.relief = shapes.filter(poly=>poly.length>=3&&poly.every(p=>Number.isFinite(p[2])))
      .map(poly=>({poly,z:poly.reduce((sum,p)=>sum+p[2],0)/poly.length}))
      .sort((a,b)=>a.z-b.z);
    const elevations=this.relief.map(f=>f.z);
    const percentile=q=>elevations[Math.floor((elevations.length-1)*q)];
    this.heightRange=elevations.length?[percentile(.02),percentile(.98)]:[0,1];
    this.vector=typeof Path2D==="function"?vectorOverview(polygons,this.playable,this.filtered,this.details):null;

  }
  projection(width, height, players = [], compact = false) {
    let b = this.bounds;
    if (!b) {
      const points = players
        .map((p) => p.origin)
        .filter(
          (p) =>
            Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]),
        );
      if (!points.length) return null;
      b = {
        minX: Math.min(...points.map((p) => p[0])),
        maxX: Math.max(...points.map((p) => p[0])),
        minY: Math.min(...points.map((p) => p[1])),
        maxY: Math.max(...points.map((p) => p[1])),
      };
    }
    const scale = Math.min(
      (width * (compact ? 0.87 : 0.82)) / Math.max(500, b.maxX - b.minX),
      (height * (compact ? 0.87 : 0.88)) / Math.max(500, b.maxY - b.minY),
    );
    const cx = (b.minX + b.maxX) / 2,
      cy = (b.minY + b.maxY) / 2;
    const project=p=>[width/2+(p[0]-cx)*scale,height/2-(p[1]-cy)*scale];
    return Object.assign(project,{scale,center:[cx,cy]});
  }
  raster(canvas, w, h, ratio, project, compact, solo=false) {
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    let cached = this.cache.get(canvas);
    if (cached?.width === width && cached?.height === height && cached.solo===solo)
      return cached.image;
    const image =
      typeof OffscreenCanvas === "function"
        ? new OffscreenCanvas(width, height)
        : Object.assign(document.createElement("canvas"), { width, height });
    const c = image.getContext("2d");
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    // Keep the cached map itself transparent outside its playable geometry.
    // Rasterize once at device resolution, encoding elevation in grayscale.
    // Neighbouring pixel height differences form a stable directional relief,
    // a thin silhouette border, and dark ledges instead of triangle seams.
    const heightCanvas=typeof OffscreenCanvas==="function"?new OffscreenCanvas(width,height):
      Object.assign(document.createElement("canvas"),{width,height});
    const depth=heightCanvas.getContext("2d",{willReadFrequently:true});
    depth.setTransform(ratio,0,0,ratio,0,0);
    const routeZ=solo?this.routeSamples.map(p=>p[2]):[],
      [low,high]=routeZ.length>=4?[Math.min(...routeZ),Math.max(...routeZ)]:this.heightRange,span=Math.max(128,high-low);
    for(const {poly,z} of this.relief){
      const elevation=Math.round(12+220*Math.max(0,Math.min(1,(z-low)/span)));
      depth.fillStyle=`rgb(${elevation},${elevation},${elevation})`;
      if(this.filtered){const a=project(poly[0]),b=project(poly[2]);depth.fillRect(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]));}
      else {depth.beginPath();poly.forEach((p,i)=>{const [x,y]=project(p);i?depth.lineTo(x,y):depth.moveTo(x,y)});depth.closePath();depth.fill();depth.strokeStyle=depth.fillStyle;depth.lineWidth=.55;depth.stroke();}
    }
    let filteredField=null;
    if(this.filtered){
      // Preserve actual BSP surface boundaries while removing disconnected
      // rooftops and technical islands outside the reachable collision sketch.
      const mask=typeof OffscreenCanvas==="function"?new OffscreenCanvas(width,height):Object.assign(document.createElement("canvas"),{width,height});
      const mc=mask.getContext("2d",{willReadFrequently:true});mc.setTransform(ratio,0,0,ratio,0,0);mc.fillStyle="#fff";
      // Union consistently wound vector paths in one fill. Individually
      // antialiased adjacent faces otherwise leave dark triangle seams.
      mc.beginPath();
      for(const poly of this.polygons){
        let signedArea=0;
        for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];signedArea+=a[0]*b[1]-b[0]*a[1];}
        for(let i=0;i<poly.length;i++){
          const [x,y]=project(poly[signedArea>=0?i:poly.length-1-i]);
          i?mc.lineTo(x,y):mc.moveTo(x,y);
        }
        mc.closePath();
      }
      mc.fill("nonzero");
      const origin=project([0,0]),step=project([this.playable.step,0]);
      const pixelRadius=Math.max(1,Math.round(Math.abs(step[0]-origin[0])*ratio*(solo?.78:1.25)));
      filteredField=smoothReachableField(depth.getImageData(0,0,width,height).data,width,height,pixelRadius);
      const vectorMask=mc.getImageData(0,0,width,height).data;
      for(let j=0;j<filteredField.a.length;j++)filteredField.a[j]*=vectorMask[j*4+3]/255;
    }
    const heights=filteredField?null:depth.getImageData(0,0,width,height).data;
    const al=i=>filteredField?filteredField.a[i/4]:heights[i+3];
    const elevation=i=>filteredField?filteredField.z[i/4]:heights[i];
    const output=c.getImageData(0,0,width,height);
    const pixels=output.data;
    const offset=Math.max(1,Math.round(ratio*(compact ? .36 : 1)));
    const at=(x,y)=>4*(Math.max(0,Math.min(height-1,y))*width+Math.max(0,Math.min(width-1,x)));
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=at(x,y),alpha=al(i)/255;
      const l=at(x-offset,y),r=at(x+offset,y),u=at(x,y-offset),d=at(x,y+offset);
      const near=Math.max(al(l),al(r),al(u),al(d));
      if(alpha===0){
        if(!this.filtered&&near>15){
          const a=near/255*.5;
          pixels[i]=70;pixels[i+1]=87;pixels[i+2]=109;pixels[i+3]=Math.round(255*a);
        }
        continue;
      }
      const z=elevation(i)/255;
      // Do not mistake a floor's silhouette for a sudden elevation change.
      const dz=j=>al(j)>15?elevation(j):elevation(i);
      const gx=(dz(r)-dz(l))/255,gy=(dz(d)-dz(u))/255;
      const outline=1-Math.min(al(l),al(r),al(u),al(d))/255;
      const ledge=Math.min(1,Math.hypot(gx,gy)*3);
      const directional=Math.max(-20,Math.min(24,18*(gx+gy)));
      const base=37+z*48+directional-ledge*6;
      const edge=outline*(solo?74:compact ? 30 : 48) + ledge*(solo?34:10);
      if(solo){
        // Higher and lower KZ/single-player surfaces use visibly distinct
        // hues as well as a stronger silhouette/ledge outline. The plane
        // is still top-down; stacked floors are not falsely flattened into a route.
        const v=clamp((elevation(i)-12)/220,0,1),t=v<.5?v*2:(v-.5)*2;
        const a=v<.5?[27,52,84]:[38,105,116],b=v<.5?[38,105,116]:[169,132,72];
        const shade=directional-ledge*12+edge;
        const rgb=a.map((n,j)=>clamp(n+(b[j]-n)*t+shade,0,255));
        pixels[i]=Math.round(rgb[0]);
        pixels[i+1]=Math.round(rgb[1]);
        pixels[i+2]=Math.round(rgb[2]);
      }else{
        pixels[i]=Math.round(base+edge);
        pixels[i+1]=Math.round(base+11+edge);
        pixels[i+2]=Math.round(base+25+edge);
      }
      pixels[i+3]=Math.round(alpha*255);
    }
    c.putImageData(output,0,0);
    if(solo&&this.routeSamples.length){
      // These are unique, bounded samples from actual POV positions, not
      // interpolated path segments. Plot the sampled coverage without joining
      // visits separated by a respawn, teleport, or overlapping floor.
      c.save();
      for(const p of this.routeSamples){
        const [x,y]=project(p),z=clamp((p[2]-low)/span,0,1);
        c.fillStyle=`hsl(${Math.round(195-151*z)} 82% 72% / .58)`;
        c.beginPath();c.arc(x,y,compact?1.05:1.6,0,Math.PI*2);c.fill();
      }
      c.restore();
    }
    if(!compact&&!solo){
      const labels={ct:"#8ac9ff",t:"#ffd07b",hostage:"#c3b6ff",rescue:"#72e1a3",vip:"#d5b6ff"};
      for(const point of this.landmarks){
        if(this.buyZones?.areas?.length&&["ct","t"].includes(point.kind))continue;
        const [x,y]=project(point.origin);
        if(!Number.isFinite(x)||!Number.isFinite(y)) continue;
        c.fillStyle=labels[point.kind]||"#d6e0e9";
        c.strokeStyle="#131c2c";c.lineWidth=2;
        c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.stroke();c.fill();
        c.font="600 12px system-ui";c.textAlign="center";c.textBaseline="bottom";
        c.lineWidth=3;c.strokeText(point.label,x,y-9);c.fillText(point.label,x,y-9);
      }
      c.font="bold 12px system-ui";c.fillStyle="#aebed2";c.textAlign="left";c.fillText("N ↑",12,20);
      c.font="11px system-ui";c.fillText("ELEVATION",12,40);
      const gradient=c.createLinearGradient(12,0,112,0);gradient.addColorStop(0,"#253044");gradient.addColorStop(1,"#5b6680");
      c.fillStyle=gradient;c.fillRect(12,45,100,5);
      c.fillStyle="#aebed2";c.fillText("LOW",12,63);c.fillText("HIGH",85,63);
    }
    this.cache.set(canvas, { image, width, height, solo });
    this.rasters++;
    return image;
  }
  vectorDecorations(c,project,compact,solo,legend=true){
    const routeZ=solo?this.routeSamples.map(p=>p[2]):[],[low,high]=routeZ.length>=4?[Math.min(...routeZ),Math.max(...routeZ)]:this.heightRange,span=Math.max(128,high-low);
    if(solo&&this.routeSamples.length){
      // These are unique, bounded samples from actual POV positions, not
      // interpolated path segments. Plot the sampled coverage without joining
      // visits separated by a respawn, teleport, or overlapping floor.
      c.save();
      for(const p of this.routeSamples){
        const [x,y]=project(p),z=clamp((p[2]-low)/span,0,1);
        c.fillStyle=`hsl(${Math.round(195-151*z)} 82% 72% / .58)`;
        c.beginPath();c.arc(x,y,compact?1.05:1.6,0,Math.PI*2);c.fill();
      }
      c.restore();
    }
    if(!compact&&!solo){
      const labels={ct:"#8ac9ff",t:"#ffd07b",hostage:"#c3b6ff",rescue:"#72e1a3",vip:"#d5b6ff"};
      for(const point of this.landmarks){
        if(this.buyZones?.areas?.length&&["ct","t"].includes(point.kind))continue;
        const [x,y]=project(point.origin);
        if(!Number.isFinite(x)||!Number.isFinite(y)) continue;
        c.fillStyle=labels[point.kind]||"#d6e0e9";
        c.strokeStyle="#131c2c";c.lineWidth=2;
        c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.stroke();c.fill();
        c.font="600 12px system-ui";c.textAlign="center";c.textBaseline="bottom";
        c.lineWidth=3;c.strokeText(point.label,x,y-9);c.fillText(point.label,x,y-9);
      }
      if(legend)this.vectorLegend(c);
    }
  }
  vectorLegend(c){
      c.font="bold 12px system-ui";c.fillStyle="#aebed2";c.textAlign="left";c.fillText("N ↑",12,20);
      c.font="11px system-ui";c.fillText("ELEVATION",12,40);
      const gradient=c.createLinearGradient(12,0,112,0);gradient.addColorStop(0,"#253044");gradient.addColorStop(1,"#5b6680");
      c.fillStyle=gradient;c.fillRect(12,45,100,5);
      c.fillStyle="#aebed2";c.fillText("LOW",12,63);c.fillText("HIGH",85,63);
  }
  // Overscanned viewport-sized tiles keep vector edges sharp while following a moving actor.
  mapTile(canvas,c,project,w,h,ratio,solo){
    const origin=project([0,0]),scale=Math.abs(project([1,0])[0]-origin[0]);
    const padding=Math.max(0,Math.floor(Math.min(180,w*.22,h*.22,(4096/ratio-w)/2,(4096/ratio-h)/2)));
    const tw=w+2*padding,th=h+2*padding,pr=Math.min(ratio,4096/Math.max(tw,th),Math.sqrt(5_000_000/(tw*th)));
    const key=[w,h,pr,scale.toPrecision(12),solo].join("/");let tile=this.mapTileCache.get(canvas);
    if(!tile||tile.key!==key||Math.abs(origin[0]-tile.origin[0])>padding||Math.abs(origin[1]-tile.origin[1])>padding){
      const image=typeof OffscreenCanvas==="function"?new OffscreenCanvas(Math.ceil(tw*pr),Math.ceil(th*pr)):Object.assign(document.createElement("canvas"),{width:Math.ceil(tw*pr),height:Math.ceil(th*pr)});
      const ctx=image.getContext("2d");ctx.setTransform(image.width/tw,0,0,image.height/th,0,0);
      const shifted=p=>{const [x,y]=project(p);return [x+padding,y+padding];};
      drawVectorOverview(ctx,this.vector,shifted,this.heightRange,{compact:false,solo});this.vectorDecorations(ctx,shifted,false,solo,false);
      tile={key,origin,image};this.mapTileCache.set(canvas,tile);this.rasters++;
    }
    c.drawImage(tile.image,origin[0]-tile.origin[0]-padding,origin[1]-tile.origin[1]-padding,tw,th);
    if(!solo)this.vectorLegend(c);
  }
  drawSites(c,project,compact,w){
    for (const site of this.sites) {
      let x, y;
      c.strokeStyle = "#ff9072";
      c.fillStyle = "#b7443b50";
      c.lineWidth = compact ? 1 : 1.6;
      if(site.footprint?.length){
        const paths=site.footprint.filter(poly=>poly.length>=3&&poly.every(p=>Array.isArray(p)&&p.slice(0,2).every(Number.isFinite)));
        if(paths.length){
          const path=new Path2D(),pts=[];
          for(const poly of paths){
            for(let i=0;i<poly.length;i++){const q=project(poly[i]);pts.push(q);i?path.lineTo(...q):path.moveTo(...q);}path.closePath();
          }
          // Fill the union in consistent winding. A single projected polygon
          // can be outlined exactly. For compounds keep a perimeter glow
          // instead of tracing spurious internal face seams.
          c.save();if(paths.length>1){c.shadowColor="#ff9072";c.shadowBlur=1.5;}
          c.fill(path,"nonzero");if(paths.length===1)c.stroke(path);c.restore();
          x=pts.reduce((a,p)=>a+p[0],0)/pts.length;y=pts.reduce((a,p)=>a+p[1],0)/pts.length;
        }
      } else if(site.mins&&site.maxs){
        // No validated brush geometry: a label at the recorded bounds centre,
        // never a fabricated rectangular site outline.
        [x,y]=project(site.mins.map((v,i)=>(v+site.maxs[i])/2));
      } else if (site.origin) {
        [x, y] = project(site.origin);
        c.beginPath();
        c.arc(x, y, compact ? 5 : 9, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      c.font = "bold " + (compact ? 10 : 17) + "px system-ui";
      c.fillStyle = "#ff9e86";
      c.textAlign = "center";
      c.textBaseline = "middle";
      if(!compact || (w>=140 && /^[AB]$/i.test(site.label||""))) c.fillText(site.label || "Site", x, y);
    }
  }
  // Use the glyphs from the actual displayed snapshot and projection, not
  // a recomputed map coordinate or hidden teammate Radar receipt. Nearest
  // live actor wins when markers are close together.
  hitPlayer(canvas,clientX,clientY){
    const hits=this.playerHits.get(canvas),rect=canvas.getBoundingClientRect();
    if(!hits||!rect.width||!rect.height)return null;
    const x=(clientX-rect.left)*hits.w/rect.width,y=(clientY-rect.top)*hits.h/rect.height;
    if(x<0||y<0||x>hits.w||y>hits.h)return null;
    let best=null,dist=Infinity;
    for(const p of hits.players){const d=(x-p.x)**2+(y-p.y)**2;if(d<=p.radius**2&&d<dist){best=p.slot;dist=d;}}
    return best;
  }
  draw(canvas, players, selected, compact = false, camera = null, effects = [], entities = [], time = 0, options = {}) {
    const detail=!compact||options.mode!=="compact",solo=!!options.solo;
    const utility=radarUtilityState(effects,entities,options.trails||[],time,options.roundCutoff??-Infinity,options.sampleTime??time);
    const ratio = Math.min(compact?3:2, devicePixelRatio || 1),
      w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h){this.playerHits.delete(canvas);return;}
    const hits={w,h,players:[]};this.playerHits.set(canvas,hits);
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const c = canvas.getContext("2d");
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    const baseProject = this.projection(w, h, players, compact);
    let project=baseProject;
    const bomb=effects.findLast(e=>e.kind==="bomb"&&validOrigin(e));
    if(compact&&!solo&&options.adaptive!==false&&baseProject&&this.bounds){
      const points=players.filter(liveActor).map(p=>baseProject(p.origin));
      if(bomb?.planted)points.push(baseProject(bomb.origin));
      const focus=this.focus=radarFocus(this.focus,w,h,points,time);
      project=p=>{const [x,y]=baseProject(p);return [w/2+(x-focus.x)*focus.zoom,h/2+(y-focus.y)*focus.zoom];};
      canvas.dataset.focusZoom=focus.zoom.toFixed(3);
      canvas.dataset.focusCenter=JSON.stringify([focus.x,focus.y]);
    }else{
      this.focus=null;delete canvas.dataset.focusZoom;delete canvas.dataset.focusCenter;
    }
    const selectedPlayer=players.find(p=>p.slot===selected)||(!selected?players[0]:null);
    const mapView=!compact?options.mapView:null;
    if(mapView){
      const actor=selected>0&&selectedPlayer&&!selectedPlayer.radarPositionOnly&&liveActor(selectedPlayer)?selectedPlayer.origin:null;
      project=mapView.sync(baseProject,w,h,actor);
      canvas.dataset.mapZoom=String(mapView.zoom);
      canvas.dataset.mapFollow=String(mapView.follow);
      canvas.dataset.mapCenter=JSON.stringify(mapView.currentCenter()??null);
      canvas.dataset.mapScale=String(mapView.scale);
      canvas.dataset.mapFollowSlot=String(mapView.follow&&actor?selectedPlayer.slot:0);
    }
    c.clearRect(0,0,w,h);
    // The standalone 2D view retains its neutral backdrop, the 3D radar doesn't.
    if(!compact){c.fillStyle="#0c111a";c.fillRect(0,0,w,h);}
    delete canvas.dataset.sectorFov;delete canvas.dataset.recordedFov;
    delete canvas.dataset.sectorSource;delete canvas.dataset.displayFov;
    canvas.dataset.soundRangeCount="0";
    canvas.dataset.buyZones="0";canvas.dataset.buyZoneMethod="unavailable";delete canvas.dataset.buyZoneLegend;delete canvas.dataset.buyZoneClip;
    if (!project) return;
    if (this.bounds) {
      if(this.vector?.bands.length){
        // Rasterize the immutable vector paths at the current DPR and a
        // nearby zoom bucket; translate the cached map when focus pans.
        // Unlike a low-resolution overview bitmap, the cache is regenerated
        // as zoom grows. Avoid oversized textures on high-DPI screens.
        const manual=mapView&&project!==baseProject;
        if(manual){this.mapTile(canvas,c,project,w,h,ratio,solo);}else{
        const zoom=compact&&this.focus?this.focus.zoom:1;
        const bucket=Math.ceil(zoom*8)/8,iw=Math.ceil(w*ratio*bucket),ih=Math.ceil(h*ratio*bucket);
        if(iw*ih<=5_000_000&&Math.max(iw,ih)<=4096){
          let tile=this.vectorCache.get(canvas);
          if(tile?.iw!==iw||tile?.ih!==ih||tile?.solo!==solo||tile?.compact!==compact){
            const image=typeof OffscreenCanvas==='function'?new OffscreenCanvas(iw,ih):Object.assign(document.createElement('canvas'),{width:iw,height:ih});
            const ctx=image.getContext('2d');ctx.setTransform(iw/w,0,0,ih/h,0,0);
            drawVectorOverview(ctx,this.vector,baseProject,this.heightRange,{compact,solo,strokeScale:bucket});
            this.vectorDecorations(ctx,baseProject,compact,solo);
            tile={image,iw,ih,solo,compact};this.vectorCache.set(canvas,tile);this.rasters++;
          }
          if(compact&&this.focus){const {x,y}=this.focus;c.drawImage(tile.image,w/2-x*zoom,h/2-y*zoom,w*zoom,h*zoom);}else c.drawImage(tile.image,0,0,w,h);
        }else {drawVectorOverview(c,this.vector,project,this.heightRange,{compact,solo});this.vectorDecorations(c,project,compact,solo);}
        }
        canvas.dataset.staticVector=String(this.vector.bands.length);
        canvas.dataset.staticVectorDetails=String(this.vector.brushes.length);

      }else{
        delete canvas.dataset.staticVector;delete canvas.dataset.staticVectorDetails;
        const rasterRatio=compact&&!solo&&options.adaptive!==false?Math.max(ratio,Math.min(ratio*3,1400/Math.max(w,h))):ratio;
        const image=this.raster(canvas,w,h,rasterRatio,baseProject,compact,solo);
        if(compact&&this.focus){const {x,y,zoom}=this.focus;c.drawImage(image,w/2-x*zoom,h/2-y*zoom,w*zoom,h*zoom);}else if(mapView&&project!==baseProject){const p=project(baseProject.center),z=mapView.zoom;c.drawImage(image,p[0]-w*z/2,p[1]-h*z/2,w*z,h*z);}else c.drawImage(image,0,0,w,h);
      }
      const buyCount=!solo?this.buyZoneLayer.draw(c,project,this.buyZones,w,h,compact,this.vector?.bands.length?this.vector.outline:null,this.relief):0;
      canvas.dataset.buyZones=String(buyCount);
      if(buyCount){canvas.dataset.buyZoneMethod=this.buyZones.method;canvas.dataset.buyZoneLegend=buyZoneLegend(this.buyZones);canvas.dataset.buyZoneClip=this.vector?.bands.length?"vectorOutline":"relief";}
      this.drawSites(c,project,compact,w);
    }
    // Optional sound ranges are rendered under player/utility glyphs.
    drawSoundRadarRanges(c,project,options.soundRanges||[],w,h,compact);
    canvas.dataset.soundRangeCount=String(options.soundRanges?.length||0);
    const fov=camera?.fov;
    if (camera && selectedPlayer && validFov(fov?.angle) && validOrigin(camera) && Number.isFinite(camera.angles?.[1])) {
      const [x, y] = project(camera.origin),
        yaw = camera.angles[1]*Math.PI/180,half=fov.angle*Math.PI/360;
      const r = compact ? 22 : 34;
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, r, -yaw - half, -yaw + half);
      c.closePath();
      c.fillStyle = "#d6e5ff45";
      c.fill();
      canvas.dataset.sectorFov=fov.angle.toFixed(3);
      canvas.dataset.recordedFov=String(fov.recorded);
      canvas.dataset.displayFov=fov.display.toFixed(3);
      canvas.dataset.sectorSource=fov.source;
    }
    // Utility markers are deterministic in replay time and round-scoped.
    // The full information mode adds in-flight markers/trails and player
    // numbers. Compact keeps bomb, teams and active grenade effects legible.
    const carried=players.some(p=>p.flags!=null&&(p.flags&2)&&!(p.flags&1)&&p.health!==0&&p.solid!==0);
    const worldBomb=!bomb&&!carried?entities.find(e=>bombModel.test(e.model||"")&&validOrigin(e)):null;
    if(detail)for(const e of utility.projectiles){
      const [x,y]=project(e.origin);
      c.save();c.strokeStyle=grenadeColors[e.name];c.fillStyle=grenadeColors[e.name];
      if(e.points.length>1){
        c.globalAlpha=.5;c.lineWidth=1;c.beginPath();
        for(let i=0;i<e.points.length;i++){const [px,py]=project(e.points[i][1]);i?c.lineTo(px,py):c.moveTo(px,py);}c.stroke();
      }
      c.globalAlpha=1;c.translate(x,y);const r=compact?3:5;
      c.beginPath();c.moveTo(0,-r);c.lineTo(r,0);c.lineTo(0,r);c.lineTo(-r,0);c.closePath();
      c.fill();c.strokeStyle="#0a111b";c.lineWidth=1;c.stroke();c.restore();
    }
    for(const effect of utility.markers){
      const [x,y]=project(effect.origin);
      const r=visualRadius(project,effect.origin,effect.radius,compact?9:14,compact?Math.min(34,w*.19):58);
      if(effect.kind==="smoke")radarCloud(c,x,y,r*(.75+.25*clamp(effect.age/.45,0,1)),effect.alpha);
      else if(effect.kind==="flash")radarFlash(c,x,y,r,effect.alpha);
      else radarBlast(c,x,y,r,effect.alpha,effect.age);
    }
    let numberedPlayers=0;
    for (const p of players) {
      if (!p.origin?.slice(0, 2).every(Number.isFinite)) continue;
      const [x, y] = project(p.origin),
        color =
          p.team === "CT"
            ? "#78b5e7"
            : p.team === "TERRORIST"
              ? "#edb45b"
              : "#b9c9d6";
      const chosen = p === selectedPlayer,
        dead =
          (p.flags !== null && p.flags & 1) ||
          (p.health !== null && p.health <= 0) ||
          p.solid === 0;
      const angle = ((p.angles?.[1] || 0) * Math.PI) / 180;
      c.globalAlpha = dead ? 0.36 : chosen ? 1 : compact ? 0.88 : 1;
      const radius = compact ? (detail?(chosen?6:5):(chosen?4.5:3.3)) : chosen ? 7 : 4.5;
      if(!dead&&!p.radarPositionOnly&&Number.isInteger(p.slot)&&p.slot>0&&x>=0&&y>=0&&x<=w&&y<=h)hits.players.push({slot:p.slot,x,y,radius:Math.max(radius+4,10)});
      if (!dead&&!p.radarPositionOnly&&(detail||chosen)) {
        c.strokeStyle = color;
        c.lineWidth = compact ? 1.5 : 2;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(
          x + Math.cos(angle) * (compact ? 9 : 14),
          y - Math.sin(angle) * (compact ? 9 : 14),
        );
        c.stroke();
      }
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, radius, 0, Math.PI * 2);
      if(p.radarPositionOnly){c.strokeStyle=color;c.lineWidth=1.5;c.stroke();c.globalAlpha*=.48;}
      c.fill();
      if (chosen) {
        c.strokeStyle = "#fff";
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(x, y, radius + 2, 0, Math.PI * 2);
        c.stroke();
      }
      if (detail || chosen) {
        numberedPlayers++;
        c.fillStyle = "#0c111a";
        c.font = "bold " + (compact ? (detail?8.5:7) : 8) + "px system-ui";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(String(p.hotkey ?? p.slot), x, y);
      }
      if(!dead&&!bomb&&p.flags!=null&&(p.flags&2)){
        drawRadarBomb(c,x+radius+4,y-radius-4,compact?13:17,"carried");
      }
      if(Number(p.flashAlpha)>10){
        c.beginPath();c.arc(x,y,radius+4,0,Math.PI*2);
        c.strokeStyle="#fff";c.lineWidth=2;c.stroke();
      }
      if (chosen && !compact) {
        c.fillStyle = "#fff";
        c.font = "12px system-ui";
        c.fillText(p.name, x, y - 14);
      }
    }
    c.globalAlpha = 1;
    if(solo&&selectedPlayer&&Number.isFinite(selectedPlayer.origin?.[2])){
      const z=Math.round(selectedPlayer.origin[2]),font=compact?10:13;
      c.save();c.font=`600 ${font}px system-ui`;c.textAlign="left";c.textBaseline="bottom";
      const text=`Z ${z}`;
      c.strokeStyle="#0c1423";c.lineWidth=2;c.strokeText(text,8,h-4);
      c.fillStyle="#e1edf9";c.fillText(text,8,h-4);
      if(detail&&w>=136){
        const gw=Math.min(62,w*.25),gx=w-gw-7,gy=h-15;
        const g=c.createLinearGradient(gx,0,gx+gw,0);
        g.addColorStop(0,"#2780b3");g.addColorStop(.5,"#5abcc4");g.addColorStop(1,"#e8c486");
        c.font="8px system-ui";c.strokeStyle="#0c1423";c.lineWidth=2;
        c.fillStyle=g;c.fillRect(gx,gy,gw,3);c.fillStyle="#c9d6e5";c.strokeText("LOW",gx,gy+11);c.fillText("LOW",gx,gy+11);
        c.textAlign="right";c.strokeText("HIGH",gx+gw,gy+11);c.fillText("HIGH",gx+gw,gy+11);
      }
      c.restore();canvas.dataset.soloElevation=String(z);
    }else delete canvas.dataset.soloElevation;
    canvas.dataset.solo=String(solo);canvas.dataset.routeSamples=String(solo?this.routeSamples.length:0);
    const ground=bomb||worldBomb;
    if(ground){
      const [x,y]=project(ground.origin),state=bomb?.planted?"planted":"dropped";
      drawRadarBomb(c,x,y,compact?16:22,state,time-(ground.time??time));
      canvas.dataset.bomb=state;
      if(state==="planted")canvas.dataset.bombPulse=bombPulse(time-(ground.time??time)).toFixed(3);
      else delete canvas.dataset.bombPulse;
    }else{
      canvas.dataset.bomb=carried?"carried":"none";delete canvas.dataset.bombPulse;
    }
    canvas.dataset.staticRasters = String(this.rasters);
    canvas.dataset.players = String(players.length);
    canvas.dataset.radarReceipts=JSON.stringify(players.filter(p=>p.radarPositionOnly).map(p=>({slot:p.slot,time:p.radarTime,origin:p.origin})));
    canvas.dataset.sites = String(this.sites.length);
    canvas.dataset.siteFootprints=String(this.sites.filter(s=>s.footprint?.length).length);
    canvas.dataset.reliefFaces=String(this.relief.length);
    canvas.dataset.geometry=this.filtered?"playable":"all";
    canvas.dataset.landmarks=String(this.landmarks.length);
    canvas.dataset.mode=detail?"full":"compact";
    canvas.dataset.numberedPlayers=String(numberedPlayers);
    canvas.dataset.utility=String(utility.markers.length+utility.projectiles.length);
    canvas.dataset.utilityMarkers=JSON.stringify(utility.markers.map(({kind,time,alpha})=>({kind,time,alpha})));
    canvas.dataset.utilityProjectiles=String(detail?utility.projectiles.length:0);
    canvas.dataset.roundCutoff=Number.isFinite(options.roundCutoff)?String(options.roundCutoff):"";
  }
}
