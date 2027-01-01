/* Offline visibility evidence: the exact BSP v30 world tree, sampled historical
 * poses, and native client-event timestamps. No dynamic brush/smoke/client
 * perception claim. No component runs until explicitly requested. */
const finite3=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sq=a=>dot(a,a);
const diff=(a,b)=>a.map((v,i)=>v-b[i]);
const norm=v=>Math.hypot(...v);
const rad=v=>v*Math.PI/180;
const deg=v=>v*180/Math.PI;
const forward=angles=>[Math.cos(rad(angles[0]))*Math.cos(rad(angles[1])),Math.cos(rad(angles[0]))*Math.sin(rad(angles[1])),-Math.sin(rad(angles[0]))];
const modelAngles=a=>finite3(a)?[clamp(-3*(((a[0]+180)%360+360)%360-180),-89,89),a[1],0]:null;
const team=t=>t==="CT"||t==="TERRORIST";
const fmt=(t,start)=>{const ms=Math.max(0,Math.round((t-start)*1000));return String(Math.floor(ms/60000)).padStart(2,"0")+":"+String(Math.floor(ms/1000)%60).padStart(2,"0")+"."+String(ms%1000).padStart(3,"0");};
export const VISIBILITY_WINDOW=3,VISIBILITY_STEP=.1,VISIBILITY_LIMIT=31;

/* Bounds-validated parser for hull 0 (world model only). Traverse segment
 * intervals exactly through the split tree, rather than screen-depth guesses.
 * Malformed trees/cycles and exceeded work budgets yield unknown, not clear. */
export function createWorldVisibility(bytes){
 const data=bytes instanceof ArrayBuffer?new DataView(bytes):ArrayBuffer.isView(bytes)?new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength):null;
 if(!data||data.byteLength<124||data.getInt32(0,true)!==30)throw Error("Expected BSP v30");
 function lump(index,size){const o=data.getInt32(4+index*8,true),l=data.getInt32(8+index*8,true);if(o<124||l<size||l%size||o+l>data.byteLength)throw Error("Invalid BSP geometry");return {o,n:l/size};}
 const planes=lump(1,20),nodes=lump(5,24),leaves=lump(10,28),models=lump(14,64);
 const root=data.getInt32(models.o+36,true);
 if(root<0||root>=nodes.n)throw Error("Invalid BSP world root");
 function trace(a,b){
  if(!finite3(a)||!finite3(b))return null;
  const stack=[[root,0,1,0]],v=diff(b,a);let operations=0;
  while(stack.length){
   const [id,lo,hi,depth]=stack.pop();
   if(++operations>4096||depth>128)return null;
   if(id<0){
    const leaf=-id-1;if(leaf>=leaves.n)return null;
    const contents=data.getInt32(leaves.o+leaf*28,true);
    if(contents===-2||contents===-6)return false; // solid/sky
    if(![-1,-3,-4,-5].includes(contents))return null;
    continue;
   }
   if(id>=nodes.n)return null;
   const node=nodes.o+id*24,pi=data.getUint32(node,true);
   if(pi>=planes.n)return null;
   const p=planes.o+pi*20,n=[data.getFloat32(p,true),data.getFloat32(p+4,true),data.getFloat32(p+8,true)],d=data.getFloat32(p+12,true);
   if(!finite3(n)||!Number.isFinite(d)||sq(n)<.5||sq(n)>1.5)return null;
   const front=data.getInt16(node+4,true),back=data.getInt16(node+6,true);
   const x=dot(n,a)-d,delta=dot(n,v),d0=x+delta*lo,d1=x+delta*hi;
   if(d0>=0&&d1>=0){stack.push([front,lo,hi,depth+1]);continue;}
   if(d0<=0&&d1<=0){stack.push([back,lo,hi,depth+1]);continue;}
   const mid=clamp(-x/delta,lo,hi);
   if(d0>0){stack.push([back,mid,hi,depth+1],[front,lo,mid,depth+1]);}
   else{stack.push([front,mid,hi,depth+1],[back,lo,mid,depth+1]);}
  }
  return true;
 }
 return {trace};
}
const compactPlayer=p=>({slot:p.slot,name:p.name,origin:p.origin,angles:p.angles,hull:p.hull,solid:p.solid,mins:p.mins,maxs:p.maxs});
const compactPov=p=>p&&({slot:p.slot,cameraPlayer:p.cameraPlayer,cameraPlayerSource:p.cameraPlayerSource,observerMode:p.observerMode,spectator:p.spectator,intermission:p.intermission,origin:p.origin,angles:p.angles,health:p.health,fov:p.fov});
/* Worker-only, single bounded request. Query stored times adjacent to a
 * deliberate 100-ms grid, not 30 interpolated copies of one packet.
 * Transfer only actors, not expensive effect arrays. */
export function collectVisibilitySamples(decoder,{time,start,slot}){
 if(!Number.isFinite(time)||!Number.isFinite(start)||time<start||!Number.isInteger(slot)||slot<1||slot>32||!decoder)return [];
 // frame() initializes the lazy native timestamp index if not yet queried.
 decoder.frame(time);
 const from=Math.max(start,time-VISIBILITY_WINDOW),rows=[],seen=new Set();
 for(let i=0;i<VISIBILITY_LIMIT;i++){
  const target=time-i*VISIBILITY_STEP;if(target<from-.00001)break;
  const at=decoder.adjacent_frame_time(target+.000021,-1);
  if(!Number.isFinite(at)||at<from-.00001||at>target+.00005||seen.has(at))continue;
  seen.add(at);
  const s=JSON.parse(decoder.frame(at));
  const actual=s.sampleTime;
  if(!Number.isFinite(actual)||Math.abs(actual-at)>.0001)continue;
  rows.push({time:actual,roundResetTime:s.roundResetTime,players:(s.players||[]).slice(0,32).map(compactPlayer),pov:compactPov(s.pov),roster:(s.roster||[]).slice(0,32).map(p=>({slot:p.slot,userId:p.userId,name:p.name}))});
 }
 return rows.sort((a,b)=>a.time-b.time);
}
function actorIdentity(row,slot){
 const p=row.roster?.find(x=>x.slot===slot),m=row.players?.find(x=>x.slot===slot);
 return p?.userId!=null&&p.userId!==0?`${slot}:${p.userId}`:p?.name||m?.name?`${slot}:name:${p?.name||m.name}`:null;
}
function living(actor,health){
 return actor&&finite3(actor.origin)&&actor.solid!==0&&health!==0;
}
function eyePose(row,slot,context){
 const a=row.players?.find(p=>p.slot===slot),p=row.pov,health=context.health?.[slot];
 if(p?.cameraPlayer===slot&&!p.intermission&&finite3(p.origin)&&finite3(p.angles)){
  // An inferred observer target is not an authoritative camera association.
  const source=p.cameraPlayerSource;
  if(["recordedViewEntity","recordedLocalPlayer","recordedObserverTarget"].includes(source)&&
   (p.slot!==slot||p.health>0)&&health!==0&&(a?.solid!==0)){
   const fov=p.fov??context.fov?.[slot];
   return {origin:p.origin,direction:forward(p.angles),fov:validFov(fov),source:"Recorded refdef"};
  }
 }
 if(!living(a,health)||!finite3(a.angles))return null;
 const fov=context.fov?.[slot];
 return {origin:[a.origin[0],a.origin[1],a.origin[2]+(a.hull===1?12:17)],direction:forward(modelAngles(a.angles)),fov:validFov(fov),source:"Model-derived eye"};
}
function validFov(fov){return Number.isFinite(fov)&&fov>=1&&fov<179?fov:fov===0?90:null;}
function targetPoints(a){
 let lo=a.hull===1?-17:-35,hi=a.hull===1?17:35;
 if(finite3(a.mins)&&finite3(a.maxs)&&a.maxs[2]-a.mins[2]>=20&&a.maxs[2]-a.mins[2]<=80){lo=a.mins[2];hi=a.maxs[2];}
 return [hi*.8,(lo+hi)*.5,lo*.65].map(z=>[a.origin[0],a.origin[1],a.origin[2]+z]);
}
/* Use a conservative 3D cone, not screen bounds at an arbitrary aspect.
 * FOV is unknown when missing; a 90° estimate is explicit. */
function classify(world,eye,a){
 const halfFov=(eye.fov??90)/2;
 let clear=0,inside=0,unknown=0,minAngle=Infinity;
 for(const p of targetPoints(a)){
  const delta=diff(p,eye.origin),distance=norm(delta);if(distance<1){unknown++;continue;}
  const angle=deg(Math.acos(clamp(dot(delta,eye.direction)/distance,-1,1)));
  const state=world.trace(eye.origin,p);
  if(state===null){unknown++;continue;}
  if(state===true){clear++;minAngle=Math.min(minAngle,angle);if(angle<=halfFov)inside++;}
 }
 return {state:inside?"cone":clear?"clear":unknown?"unknown":"blocked",minAngle:Number.isFinite(minAngle)?minAngle:null,estimatedFov:eye.fov===null};
}
export function summarizeVisibility(rows,{world,slot,stateAt,shots=[],start,time}){
 if(!world||!rows.length)return {available:false,reason:"No matching BSP or stored actor samples."};
 const current=rows.at(-1),ownKey=actorIdentity(current,slot),round=current.roundResetTime;
 if(time-current.time>.30)return {available:false,reason:"No stored actor sample close to the selected time."};
 if(!ownKey)return {available:false,reason:"Observed player identity unavailable."};
 const currentState=stateAt(current.time),ownTeam=currentState.teams?.[slot],tracks=new Map(),sampleTimes=[],sources=new Set();
 if(!team(ownTeam))return {available:false,reason:"Recorded team unavailable for this player."};
 let estimatedFov=false;
 // Do not join respawns, round cuts, slot reuse or too sparse historical data.
 let last=null;
 const continuous=[];
 for(const row of [...rows].reverse()){
  if(row.roundResetTime!==round||actorIdentity(row,slot)!==ownKey||last&&last.time-row.time>.30)break;
  const context=stateAt(row.time),eye=eyePose(row,slot,context);
  if(!eye||context.teams?.[slot]!==ownTeam||last&&norm(diff(last.eye.origin,eye.origin))>128)break;
  continuous.push({row,eye,context});last={time:row.time,eye};
 }
 if(!continuous.length)return {available:false,reason:"No continuous living-player pose at the selected time."};
 for(const {row,eye,context} of continuous.reverse()){
  sources.add(eye.source);sampleTimes.push(row.time);
  for(const a of row.players||[]){
   if(a.slot===slot||!team(context.teams?.[a.slot])||context.teams[a.slot]===ownTeam||!living(a,context.health?.[a.slot]))continue;
   const id=actorIdentity(row,a.slot);if(!id)continue;
   let t=tracks.get(id);if(!t){t={slot:a.slot,name:a.name||row.roster?.find(r=>r.slot===a.slot)?.name||"Player "+a.slot,identity:id,samples:new Map()};tracks.set(id,t);}
   const c=classify(world,eye,a);estimatedFov||=c.estimatedFov;t.samples.set(row.time,c);
  }
 }
 const first=sampleTimes[0],lastTime=sampleTimes.at(-1),fire=shots.filter(e=>e.slot===slot&&e.fire===true&&Number.isFinite(e.time)&&e.time>=first&&e.time<=time).sort((a,b)=>a.time-b.time);
 const results=[...tracks.values()].map(t=>{
  const samples=sampleTimes.map(time=>({time,...(t.samples.get(time)||{state:"missing",minAngle:null})}));
  const lastCone=samples.findLastIndex(s=>s.state==="cone"),firstCone=lastCone<0?null:(()=>{let i=lastCone;while(i>0&&samples[i-1].state==="cone")i--;return samples[i].time;})();
  // Closest sampled direction within 2°, not actual hitboxes or input.
  const aim=firstCone===null?null:samples.find(s=>s.time>=firstCone&&s.state==="cone"&&s.minAngle<=2)?.time??null;
  const shot=firstCone===null?null:fire.find(e=>e.time>=firstCone&&e.time<=samples[lastCone].time+VISIBILITY_STEP)?.time??null;
  return {slot:t.slot,name:t.name,samples,firstCone,aim,shot,latest:samples.at(-1)?.state};
 }).sort((a,b)=>(b.firstCone!==null)-(a.firstCone!==null)||a.slot-b.slot);
 return {available:true,results,sampleTimes,first,last:lastTime,fire,source:[...sources].join(" / "),estimatedFov,start,time};
}
const text=(tag,content)=>{const e=document.createElement(tag);e.textContent=content;return e;};
const states={cone:"Clear · within cone",clear:"Clear · outside cone",blocked:"Static world blocked",unknown:"Unknown trace",missing:"Not recorded"};
export function createVisibilityHistory(root,{request,seek,context,notice}){
 const button=text("button","Analyze last 3 seconds");button.type="button";button.id="visibilityAnalyze";button.disabled=true;
 const status=text("small","Pause at an episode and analyze the previous three seconds.");status.id="visibilityStatus";status.setAttribute("role","status");
 const output=document.createElement("div");output.className="visibility-results";output.id="visibilityResults";
 const note=text("small","Sampled static world BSP only. Dynamic doors, smoke, flash, actual perception and exact hitboxes are not modeled. Fire receipts identify the firing player, not the intended target. A clear ray is not proof of visibility, and missing entities are not evidence of absence.");
 root.append(button,status,output,note);
 let token=0,pending=null,map=null,mapSource=null,anchor=null;
 function setMap(bytes,matching){map=null;mapSource=bytes&&matching?bytes:null;invalidate(mapSource?"Matching BSP available. Analyze a paused episode.":"Requires checksum-matching BSP.");update();}
 function invalidate(message="Context changed. Analyze again."){
  token++;pending=null;anchor=null;output.replaceChildren();status.textContent=message;
 }
 function update(){
  if(!pending&&!anchor&&(!root.isConnected||root.closest("[hidden],details:not([open])")))return;
  const c=context();const disabled=!mapSource||!c?.slot||!Number.isFinite(c.time)||!Number.isFinite(c.start)||c.available===false;if(button.disabled!==disabled)button.disabled=disabled;
  if(pending&&(!c||pending.slot!==c.slot||Math.abs(pending.time-c.time)>.001))invalidate();
  if(anchor&&output.dataset.stale!=="true"&&(!c||anchor.slot!==c.slot||Math.abs(anchor.time-c.time)>.001)){output.dataset.stale="true";status.textContent="Historical result · playhead changed. Analyze again.";}
 }
 button.onclick=()=>{
  const c=context();if(!mapSource||!c?.slot||c.available===false)return;
  if(!map)try{map=createWorldVisibility(mapSource);}catch{status.textContent="Unsupported or malformed BSP world.";return;}
  invalidate();const id=++token;pending={...c,id};status.textContent="Sampling native entity frames…";request({kind:"visibilityHistory",request:id,time:c.time,start:c.start,slot:c.slot});update();
 };
 function receive(m){
  if(!pending||m.request!==pending.id)return;
  const c=context(),p=pending;pending=null;
  if(!c||p.slot!==c.slot||Math.abs(p.time-c.time)>.001||!map){invalidate();return;}
  if(!m.rows){status.textContent="Historical samples unavailable.";return;}
  const r=summarizeVisibility(m.rows,{world:map,slot:p.slot,stateAt:c.stateAt,shots:c.shots,start:p.start,time:p.time});
  output.replaceChildren();delete output.dataset.stale;
  if(!r.available){status.textContent=r.reason;return;}
  anchor=p;status.textContent=`${r.sampleTimes.length} sampled frames · ${fmt(r.first,p.start)}–${fmt(r.last,p.start)} · ${r.source}`+(r.estimatedFov?" · 90° cone estimated":" · recorded FOV cone");
  if(!r.results.length){output.append(text("small","No recorded opposing actors in this interval."));return;}
  const legend=document.createElement("div");legend.className="visibility-legend";
  for(const [key,label] of [["cone","In cone"],["clear","Outside"],["blocked","Blocked"],["unknown","Unknown"],["missing","Missing"]]){const entry=text("small",label);entry.dataset.state=key;legend.append(entry);}
  output.append(legend);
  for(const t of r.results){
   const card=document.createElement("div");card.className="visibility-card";
   const title=text("strong",t.name);card.append(title,text("small",states[t.latest]||"Unknown"));
   const strip=document.createElement("div");strip.className="visibility-strip";strip.setAttribute("aria-label","Historical samples, oldest to newest");
   for(const s of t.samples){const mark=text("button","");mark.type="button";mark.dataset.state=s.state;mark.title=`${fmt(s.time,p.start)}: ${states[s.state]}`;mark.setAttribute("aria-label",mark.title);mark.onclick=()=>seek(s.time);strip.append(mark);}
   card.append(strip);
   const parts=[];
   if(t.firstCone!==null)parts.push("Cone "+fmt(t.firstCone,p.start));
   if(t.aim!==null)parts.push("≤2° sampled "+fmt(t.aim,p.start));
   if(t.shot!==null)parts.push("Fire receipt (not target-linked) "+fmt(t.shot,p.start)+" (+"+Math.round((t.shot-t.firstCone)*1000)+" ms from cone sample)");
   if(parts.length)card.append(text("small",parts.join(" · ")));
   const jumps=document.createElement("div");jumps.className="visibility-jumps";
   for(const [t0,label] of [[t.firstCone,"Cone"],[t.aim,"≤2°"],[t.shot,"Fire"]])if(t0!==null){const jump=text("button",label);jump.type="button";jump.title="Seek "+fmt(t0,p.start);jump.onclick=()=>seek(t0);jumps.append(jump);}
   if(jumps.childElementCount)card.append(jumps);
   output.append(card);
  }
 }
 queueMicrotask(()=>{if(!root.isConnected)return;const observer=new MutationObserver(update);for(let parent=root;parent;parent=parent.parentElement)observer.observe(parent,{attributes:true,attributeFilter:["hidden","open"]});update();});
 return {setMap,invalidate,update,receive,get mapSource(){return mapSource;}};
}
