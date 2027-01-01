import {recordedCameraPlayer} from "./replay-hud.js";

const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)?v:null;
const validNumber=Number.isFinite;
const positiveSlot=x=>Number.isInteger(x)&&x>0;
const unknown={source:"unavailable",reason:"No stored movement sample for this player."};
const maxGap=.25,maxDistance=128;
function ownRefdef(meta,frame,slot){
 const p=frame?.pov;
 return meta?.hltv===false&&slot===meta.localSlot&&p?.slot===slot&&recordedCameraPlayer(p)===slot&&!p.spectator&&!p.intermission&&p.health>0&&(p.observerMode==null||p.observerMode===0);
}
function adjacent(a,b){
 if(!a?.sample||!b?.sample||a.sample.source!==b.sample.source)return false;
 const dt=b.time-a.time;
 if(!(dt>0&&dt<=maxGap))return false;
 const x=vector(a.sample.origin),y=vector(b.sample.origin);
 if(!x||!y||Math.hypot(...x.map((v,i)=>y[i]-v))>maxDistance)return false;
 // The recorder is one known local slot; remote slot IDs alone are not
 // identities. Never differentiate remote samples across a slot reuse.
 if(a.sample.source==="storedEntityPose")return Number.isInteger(a.sample.identity)&&a.sample.identity===b.sample.identity;
 return a.sample.identity==null||b.sample.identity==null||a.sample.identity===b.sample.identity;
}
function speedAt(rows,i){
 const s=rows[i].sample;
 if(s.source==="recordedRefdef"){const v=vector(s.velocity);return v?{horizontal:Math.hypot(v[0],v[1]),vertical:v[2]}:null;}
 if(i===0)return null;
 const a=rows[i-1],b=rows[i],dt=b.time-a.time;
 if(!adjacent(a,b))return null;
 const d=b.sample.origin.map((v,j)=>(v-a.sample.origin[j])/dt);
 return {horizontal:Math.hypot(d[0],d[1]),vertical:a.sample.hull===b.sample.hull?d[2]:null};
}
function groundRun(rows,end){
 if(end<0||rows[end].sample.ground!==true)return null;
 let start=end;
 while(start>0&&rows[start-1].sample.ground===true)start--;
 const count=end-start+1;
 return {count,spanMs:Math.round((rows[end].time-rows[start].time)*1000),complete:start>0&&rows[start-1].sample.ground===false};
}
const bit=(s,n)=>Number.isInteger(s?.buttons)&&s.buttons>=0&&s.buttons<=65535?Boolean(s.buttons&(1<<n)):null;
function presses(rows,bitIndex){
 const times=[];
 for(let i=1;i<rows.length;i++)if(bit(rows[i-1].sample,bitIndex)===false&&bit(rows[i].sample,bitIndex)===true)times.push(rows[i].time);
 return {count:times.length,lastIntervalMs:times.length>1?Math.round((times.at(-1)-times.at(-2))*1000):null};
}
export function movementTelemetryState(meta,frame,chosen){
 if(!meta||!frame||!positiveSlot(chosen?.slot)||chosen.solid===0)return unknown;
 const slot=chosen.slot,h=frame.movementHistory;
 if(h?.slot!==slot||!Array.isArray(h?.rows)||!validNumber(frame.sampleTime))return {source:"unavailable",reason:"Waiting for stored movement samples."};
 const rows=h.rows;
 const last=rows.at(-1);
 // Frame requests for a previous selected player/clock may still be in flight.
 if(!last||Math.abs(last.time-frame.sampleTime)>1e-4||!last.sample)return unknown;
 if(last.sample.source==="recordedRefdef"&&!ownRefdef(meta,frame,slot))return unknown;
 if(last.sample.source!=="recordedRefdef"&&last.sample.source!=="storedEntityPose")return unknown;
 const cutoff=validNumber(frame.roundResetTime)?frame.roundResetTime:-Infinity;
 if(last.time<cutoff)return unknown;
 let i=rows.length-1;
 while(i>0&&rows[i-1].time>=cutoff&&adjacent(rows[i-1],rows[i]))i--;
 const continuous=rows.slice(i),s=last.sample,recorded=s.source==="recordedRefdef";
 const speeds=continuous.map((r,j)=>({time:r.time,value:speedAt(continuous,j)?.horizontal??null}));
 const speed=speedAt(continuous,continuous.length-1);
 const prev=speedAt(continuous,continuous.length-2<0?continuous.length-1:continuous.length-2);
 const previousValid=continuous.length>1&&prev;
 let currentFog=null,lastFog=null;
 const ground=recorded?(typeof s.ground==="boolean"?s.ground:null):null;
 if(ground===true)currentFog=groundRun(continuous,continuous.length-1);
 if(ground===false)currentFog={count:0,spanMs:0,complete:true};
 if(recorded){
  for(let n=continuous.length-1;n>0;n--){
   if(continuous[n].sample.ground===false&&continuous[n-1].sample.ground===true){
    const fog=groundRun(continuous,n-1),jumpInput=bit(continuous[n].sample,1)===true||bit(continuous[n-1].sample,1)===true;
    lastFog={...fog,time:continuous[n].time,withJumpInput:jumpInput};
    break;
   }
  }
 }
 const jump=recorded?bit(s,1):null,duck=recorded?bit(s,2):null;
 const peak=speeds.reduce((best,p)=>p.value===null?best:Math.max(best??0,p.value),null);
 return {source:recorded?"recorded":"derived",name:chosen.name||"Player "+slot,slot,sampleTime:last.time,
  speed:speed?.horizontal??null,vertical:speed?.vertical??null,
  speedDelta:speed&&previousValid?speed.horizontal-prev.horizontal:null,peak,
  ground,currentFog,lastFog,jump,duck,water:recorded?s.water:null,
  hull:recorded?null:s.hull,eyeHeight:recorded?s.eyeHeight:null,
  duckPresses:recorded?presses(continuous,2):null,jumpPresses:recorded?presses(continuous,1):null,
  commandMs:recorded?s.commandMs:null,speeds,continuousCount:continuous.length,
  coverageMs:Math.round((last.time-continuous[0].time)*1000),truncated:h.truncated===true,storedCount:h.storedCount};
}
function fmt(v,d=0){return validNumber(v)?v.toFixed(d):"—";}
const signed=v=>validNumber(v)?(v>0?"+":"")+v.toFixed(0):"—";
const fogLabel=f=>f?(f.complete?"":"≥")+f.count:"—";
function speedPath(points){
 const values=points.filter(p=>validNumber(p.value));
 if(values.length<2)return "";
 const first=points[0].time,end=points.at(-1).time,span=end-first;
 if(!(span>0))return "";
 const top=Math.max(300,...values.map(p=>p.value));
 const selected=values.length<=80?values:Array.from({length:80},(_,i)=>values[Math.round(i*(values.length-1)/79)]);
 return selected.map((p,i)=>(i?"L":"M")+((p.time-first)/span*160).toFixed(2)+" "+(30-Math.max(0,p.value)/top*28).toFixed(2)).join(" ");
}

export function createMovementTelemetry(root,{onChange=()=>{},viewer=document.querySelector("#viewer")}={}){
 const make=(tag,cls="",value="")=>{const e=document.createElement(tag);if(cls)e.className=cls;if(value)e.textContent=value;return e;};
 const label=make("label","","Show movement panel"),check=make("input");check.type="checkbox";check.id="movementTelemetryToggle";
 label.append(check);root.append(label);
 const description=make("small","layout-note","Visible only in Review mode. FOG counts stored POV samples on ground, not engine ticks. Remote ground/input are unavailable.");
 root.append(description);
 const panel=make("section","movement-telemetry");panel.id="movementTelemetry";panel.hidden=true;panel.setAttribute("aria-label","Movement telemetry");
 const head=make("div","movement-head"),title=make("strong","","Movement"),source=make("span","movement-source","—");head.append(title,source);
 const name=make("div","movement-name");const metrics=make("div","movement-metrics");
 const fields={},fieldLabels={};
 function field(key,label,hint,primary=false){
  const block=make("div",primary?"movement-primary":""),l=make("small","",label),val=make("b","","—");
  l.title=block.title=hint;val.dataset.movementValue=key;fields[key]=val;fieldLabels[key]=l;block.append(l,val);metrics.append(block);
 }
 field("speed","Speed","Horizontal velocity in GoldSrc units per second; recorded POV simvel or derived from two stored origins.",true);
 field("fog","FOG","Consecutive stored on-ground samples, not engine ticks. ≥ indicates start outside known continuity.",true);
 field("takeoff","Last lift-off","Stored grounded samples before the most recent observed air transition. Walking off a ledge can also cause this.");
 field("state","State","Recorded local onGround; remote entity hull only.");
 field("vertical","Vertical","Recorded local velocity Z or derived between matching hull samples.");
 field("delta","Δ speed","Change in horizontal speed from the preceding stored sample.");
 field("duck","Duck","Recorded POV action; recent rising edges, not physical keys. Remote input unavailable.");
 field("jump","Jump","Recorded POV action; recent rising edges, not physical keys.");
 const ns="http://www.w3.org/2000/svg",graph=document.createElementNS(ns,"svg");graph.setAttribute("viewBox","0 0 160 32");graph.setAttribute("preserveAspectRatio","none");graph.setAttribute("aria-hidden","true");graph.classList.add("movement-graph");
 const guide=document.createElementNS(ns,"path");guide.setAttribute("d","M0 30H160 M0 16H160");guide.classList.add("movement-guide");
 const plot=document.createElementNS(ns,"path");plot.classList.add("movement-plot");graph.append(guide,plot);
 const footer=make("small","movement-footer");
 const note=make("small","movement-note");
 panel.append(head,name,metrics,graph,footer,note);const stageField=viewer.querySelector(".field");stageField.append(panel);
 // The desktop roster can fill most of the viewport height. Prefer its
 // interior side lane when there is enough room; otherwise clamp vertically.
 // The portrait roster is in-flow below the video and never reserves space.
 // Measure only on element resize, not during the playback frame loop.
 const roster=viewer.querySelector("#rosterT"),card=viewer.querySelector("#observedPlayer");
 if(typeof ResizeObserver==="function"){
  const ro=new ResizeObserver(()=>{
   const f=stageField.getBoundingClientRect(),r=roster?.getBoundingClientRect(),c=card?.getBoundingClientRect();
   const intersects=b=>b?.width>0&&b.height>0&&b.bottom>f.top&&b.top<f.bottom&&b.right>f.left&&b.left<f.right;
   const rosterVisible=intersects(r),rosterWidth=rosterVisible?r.width:0;
   const lane=rosterVisible&&f.width/2-rosterWidth-24>=148;
   const reserve=lane?(intersects(c)?c.height:0):rosterVisible?r.height:0;
   const vars={"--movement-roster-width":(lane?rosterWidth:0)+"px","--movement-roster":reserve+"px","--movement-panel-height":panel.offsetHeight+"px"};
   for(const [key,value] of Object.entries(vars))if(panel.style.getPropertyValue(key)!==value)panel.style.setProperty(key,value);
  });
  for(const node of [stageField,roster,card,panel].filter(Boolean))ro.observe(node);
 }
 let enabled=false,latest=null,lastHistory=null,lastSlot=0,lastMeta=null,lastName="",wasVisible=false;
 const visible=()=>enabled&&viewer.dataset.profile==="review"&&viewer.dataset.hudMode!=="clean";
 const set=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
 function draw(force=false){
  const shown=visible()&&!!latest?.[0];
  panel.hidden=!shown;if(!shown){wasVisible=false;return;}
  const [meta,frame,chosen]=latest;
  if(!force&&wasVisible&&lastHistory===frame?.movementHistory&&lastSlot===chosen?.slot&&lastMeta===meta&&lastName===chosen?.name)return;
  wasVisible=true;lastHistory=frame?.movementHistory;lastSlot=chosen?.slot;lastMeta=meta;lastName=chosen?.name;
  const state=movementTelemetryState(meta,frame,chosen);
  panel.dataset.source=state.source;
  if(state.source==="unavailable"){
   set(source,"Unavailable");set(name,chosen?.name||"No player");set(note,state.reason);
   for(const e of Object.values(fields))set(e,"—");set(fieldLabels.fog,"FOG");plot.removeAttribute("d");set(footer,"");
   for(const key of ["speed","fog","lastFog","sampleTime","ground"])delete panel.dataset[key];
   return;
  }
  set(source,state.source==="recorded"?"Recorded POV":"Derived pose");
  set(name,state.name);
  set(fields.speed,validNumber(state.speed)?fmt(state.speed)+" u/s":"—");
  set(fields.fog,fogLabel(state.currentFog));
  set(fieldLabels.fog,state.currentFog?.count>0?"FOG · "+state.currentFog.spanMs+" ms":"FOG");
  const takeoff=state.lastFog;
  set(fields.takeoff,takeoff?fogLabel(takeoff)+(takeoff.withJumpInput?" · Jump":""):"—");
  fields.takeoff.title=takeoff?"Observed on-ground span "+takeoff.spanMs+" ms; transition "+(takeoff.withJumpInput?"with recorded jump action":"without recorded jump evidence"):"No observed takeoff in contiguous history";
  const posture=state.source==="recorded"?(state.ground==null?"Unknown":state.ground?"Ground":"Air")+(state.water>0?" · Water "+state.water:""):(state.hull==null?"Unknown":state.hull===1?"Crouched hull":"Hull 0");
  set(fields.state,posture);
  set(fields.vertical,validNumber(state.vertical)?signed(state.vertical)+" u/s":"—");
  set(fields.delta,validNumber(state.speedDelta)?signed(state.speedDelta)+" u/s":"—");
  const action=(held,p)=>held==null?"—":(held?"Held":"Off")+" · "+p.count+(p.count===1?" tap":" taps")+(p.lastIntervalMs==null?"":" / "+p.lastIntervalMs+"ms");
  set(fields.duck,action(state.duck,state.duckPresses));set(fields.jump,action(state.jump,state.jumpPresses));
  if(state.duckPresses?.lastIntervalMs!=null)fields.duck.title="Last two observed Duck rising edges: "+state.duckPresses.lastIntervalMs+" ms apart. Not an automatic doubleduck diagnosis.";
  else fields.duck.title="Duck game action, observed rising edges within the history window.";
  if(state.jumpPresses?.lastIntervalMs!=null)fields.jump.title="Last two observed Jump rising edges: "+state.jumpPresses.lastIntervalMs+" ms apart.";
  else fields.jump.title="Jump game action, observed rising edges within the history window.";
  const d=speedPath(state.speeds);if(plot.getAttribute("d")!==d)plot.setAttribute("d",d);
  set(footer,fmt(state.peak)+" peak · "+state.continuousCount+" samples / "+state.coverageMs+" ms");
  set(note,state.source==="recorded"?"FOG = stored ground samples. ≥ = partial run.":"Ground / input unavailable. Speed from stored origins.");
  panel.dataset.speed=state.speed??"";panel.dataset.fog=state.currentFog?.count??"";panel.dataset.lastFog=state.lastFog?.count??"";panel.dataset.sampleTime=state.sampleTime;panel.dataset.ground=state.ground??"";
 }
 const observer=new MutationObserver(()=>{draw(true);});observer.observe(viewer,{attributes:true,attributeFilter:["data-profile","data-hud-mode"]});
 check.addEventListener("change",()=>{enabled=check.checked;draw(true);onChange(enabled);});
 return {
  update(meta,frame,chosen){latest=[meta,frame,chosen];draw();},
  refreshLayout(){draw(true);},
  toggle(){enabled=!enabled;check.checked=enabled;draw(true);onChange(enabled);return enabled;},
  get enabled(){return enabled;},
  get wantsHistory(){return visible();},
 };
}
