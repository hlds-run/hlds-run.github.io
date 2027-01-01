// Offline POV-only movement timeline. The recorded refdef exposes sampled
// origin, velocity, input and ground flags, but not server touch traces or
// all engine physics ticks. Bug/zero-contact classifications are candidates.
// See xPaw/AMXX-Plugins plugins/EdgeBugStatsWithJumpBug.sma for the extra
// live server evidence (HamTouch, PreThink/PostThink, gravity and fall speed).
import {movementAdjacent} from "./replay-movement-fog.js";
import {preciseClock} from "./replay-time.js";
import {displayText} from "./replay-messages.js";
const finite=Number.isFinite,pressed=(r,bit)=>Number.isInteger(r?.sample?.buttons)&&Boolean(r.sample.buttons&bit);
const jump=r=>pressed(r,2),duck=r=>pressed(r,4),vz=r=>r.sample.velocity[2],speed=r=>Math.hypot(...r.sample.velocity.slice(0,2));
const valid=r=>r?.sample?.source==="recordedRefdef"&&r.sample.water===0&&typeof r.sample.ground==="boolean"&&
 Number.isInteger(r.sample.buttons)&&r.sample.velocity?.length===3&&r.sample.velocity.every(finite)&&r.sample.origin?.length===3&&r.sample.origin.every(finite);
const air=r=>!r.sample.ground,round=n=>Math.round(n),deltaZ=(a,b)=>Math.abs(a.sample.origin[2]-b.sample.origin[2]);
const strict=(a,b)=>b.time-a.time<=.05&&deltaZ(a,b)<=24;
const event=(kind,time,source,evidence)=>({kind,time,source,evidence});
const groups={
 jump:{label:"Jump",short:"Jump",color:"#95a5ba",default:false},
 bhop:{label:"Bhop",short:"Bhop",color:"#6ed2aa",default:true},
 jumpbug:{label:"JumpBug",short:"JumpBug?",color:"#ffc66d",default:true},
 edgebug:{label:"EdgeBug",short:"EdgeBug?",color:"#75c4ff",default:true},
 duckhop:{label:"Duck hop",short:"Duck hop?",color:"#c5a5ff",default:true},
};
export function movementTechniqueMap(meta){return meta?.hltv===false&&Number.isInteger(meta.localSlot)&&meta.localSlot>0&&/^(?:kz|bkz|bhop|xc|climb|kzra|hns|cg|fu|kzro|kzru|drewbie)[_-]/i.test(meta.map||"");}
export class MovementTechniqueDetector{
 constructor(resets=[]){this.resets=[...resets].filter(finite).sort((a,b)=>a-b);this.resetIndex=0;this.last=-Infinity;this.clearRun();this.count=0;}
 clearRun(){this.previous=null;this.before=null;this.groundCount=0;this.groundStart=null;this.landingKnown=false;this.airPeak=null;}
 push(rows){
  const output=[];
  for(const r of rows||[]){
   if(!finite(r.time)||r.time<=this.last)continue;
   this.last=r.time;this.count++;
   let cutoff=false;while(this.resetIndex<this.resets.length&&this.resets[this.resetIndex]<=r.time){this.resetIndex++;cutoff=true;}
   if(cutoff)this.clearRun();
   if(!valid(r)){this.clearRun();continue;}
   const a=this.previous,p=this.before;
   if(!a||!movementAdjacent(a,r)||r.time-a.time>.075){
    this.clearRun();this.previous=r;
    if(r.sample.ground){this.groundCount=1;this.groundStart=r.time;}else this.airPeak=r.sample.origin[2];
    continue;
   }
   const peak=this.airPeak??a.sample.origin[2];
   if(air(a)&&air(r)&&strict(a,r)){
    const upward=vz(r)>=140&&vz(a)<=-65&&vz(r)-vz(a)>=205&&jump(r);
    const released=(duck(a)||p&&r.time-p.time<=.05&&duck(p))&&!duck(r),jumpEdge=!jump(a)&&jump(r);
    // A rapid fall followed by a jump on the duck-release edge,
    // with no stored grounded sample. A true JumpBug also requires exact
    // sub-frame ground contact, which a POV recording cannot prove.
    if(upward&&vz(a)<=-150&&released&&jumpEdge){
     const risk=vz(a)<=-500?"Damaging-speed fall.":"Low fall speed; damage avoidance not established.";
     output.push(event("jumpbug",r.time,"candidate",`Air → air; fall ${round(vz(a))}, rise +${round(vz(r))} u/s; duck released and jump pressed; no stored ground sample. ${risk}`));
     this.airPeak=r.sample.origin[2];
    }else if(upward&&jumpEdge){
     output.push(event("bhop",r.time,"candidate",`Zero-contact hop candidate; fall ${round(vz(a))}, rise +${round(vz(r))} u/s; no stored ground sample.`));
     this.airPeak=r.sample.origin[2];
    }else if(p&&valid(p)&&air(p)&&strict(p,a)&&
      vz(p)<=-150&&vz(a)>=-45&&vz(a)<=12&&vz(r)<vz(a)-3&&peak-a.sample.origin[2]>=17&&
      speed(p)>30&&speed(a)>=speed(p)*.55&&speed(r)>=speed(p)*.45&&!jump(p)&&!jump(a)&&!jump(r)&&duck(p)===duck(a)&&duck(a)===duck(r)){
     // Falling velocity nearly zeroes while still airborne, then continues
     // falling; no jump or duck transition explains the velocity change.
     const zfrac=Math.abs(a.sample.origin[2]-Math.trunc(a.sample.origin[2]));
     const edgeSignature=Math.min(Math.abs(zfrac-.03125),Math.abs(zfrac-.96875))<=.0078125;
     output.push(event("edgebug",a.time,"candidate",`Air → air → air; vertical ${round(vz(p))} → ${round(vz(a))} → ${round(vz(r))} u/s; horizontal momentum retained; no stored ground sample.${edgeSignature?" Recorded edge-coordinate signature.":""}`));
    }
   }
   if(!air(r)){
    if(air(a)){this.groundCount=1;this.groundStart=r.time;this.landingKnown=true;}
    else{this.groundCount++;this.groundStart??=r.time;}
    this.airPeak=null;
   }else if(!air(a)){
    const duration=r.time-(this.groundStart??a.time);
    if(vz(r)>=100&&(jump(a)||jump(r))&&strict(a,r)){
     const hop=this.landingKnown&&this.groundCount<=3&&duration<=.09;
     output.push(event(hop?"bhop":"jump",r.time,"observed",`Recorded ground → air, jump command, ${round(speed(r))} u/s. ${this.landingKnown?this.groundCount+" stored ground sample(s).":"Ground contact start unknown."}`));
    }else if(!jump(a)&&!jump(r)&&duck(a)&&!duck(r)&&strict(a,r)&&vz(r)>=20&&vz(r)<170){
     output.push(event("duckhop",r.time,"candidate",`Duck released without jump; ground → air; rise +${round(vz(r))} u/s.`));
    }
    this.groundCount=0;this.groundStart=null;this.landingKnown=false;this.airPeak=r.sample.origin[2];
   }else this.airPeak=Math.max(this.airPeak??r.sample.origin[2],r.sample.origin[2]);
   this.before=a;this.previous=r;
  }
  return output;
 }
}
// Canonical server HUD receipt, distinct from a detector result. Never
// interpret arbitrary chat, player nicknames or a command string as proof.
export function movementTechniqueReports(rows,start,end){
 const out=[];
 for(const e of rows||[]){
  if(e.kind!=="hud"||!finite(e.time)||e.time<start||e.time>end)continue;
  const text=(displayText(e)||"").trim();
  const match=/^Successful\s+(?:(?:Double|Triple|\d+x)\s+)?(JumpBug|EdgeBug)\s+was made!\s+Fall Distance:\s*\d+\s+units\s+Fall Speed:\s*\d+\s+u\/s\s+Engine FPS:\s*\d+/i.exec(text);
  if(match)out.push(event(match[1].toLowerCase(),e.time,"hud",text.replace(/\s+/g," ").slice(0,180)));
 }
 return out;
}
export function mergeTechniqueEvents(detected,reports,damage=[]){
 // Prefer a receipt when it closely corroborates a candidate, but preserve
 // the candidate's actual sampled timestamp for accurate replay seeking.
 const rows=detected.map(e=>{
  const copy={...e};
  if(e.kind==="jumpbug"||e.kind==="edgebug"){
   const hit=damage.find(d=>Math.abs(d.time-e.time)<=.08&&d.healthTaken>0);
   if(hit)copy.evidence+=" · "+hit.healthTaken+" HP damage recorded nearby; success unproven.";
  }
  return copy;
 });for(const report of reports){
  const match=rows.find(e=>e.kind===report.kind&&e.source==="candidate"&&Math.abs(e.time-report.time)<=.25);
  if(match){match.source="candidate+hud";match.evidence+=" · Server HUD: "+report.evidence;}
  else rows.push(report);
 }
 return rows.sort((a,b)=>a.time-b.time||a.kind.localeCompare(b.kind));
}
export function createTechniqueTimeline({legend,markers,onSeek,formatTime=preciseClock}){
 const enabled=new Set(Object.entries(groups).filter(([,v])=>v.default).map(([k])=>k));
 let meta=null,events=[],progress=0,done=false,clipped=false,error=null;
 const status=document.createElement("span");status.className="movement-technique-status";status.setAttribute("role","status");
 const filters=new Map();
 for(const [kind,g] of Object.entries(groups)){
  const b=document.createElement("button");b.type="button";b.className="movement-technique-filter";b.style.setProperty("--technique",g.color);
  b.addEventListener("click",()=>{enabled.has(kind)?enabled.delete(kind):enabled.add(kind);render();});
  filters.set(kind,b);
 }
 legend.append(status,...filters.values());
 const render=()=>{
  const visible=movementTechniqueMap(meta);legend.hidden=!visible;
  markers.querySelector(".movement-technique-layer")?.remove();
  if(!visible)return;
  status.textContent=error?"KZ scan incomplete":done?(clipped?"KZ events · limit reached":"KZ events"):"KZ scan "+Math.round(progress*100)+"%";status.title=error??"";
  const layer=document.createElement("div");layer.className="movement-technique-layer";
  const counts={};
  for(const e of events){const g=groups[e.kind];if(!g)continue;counts[e.kind]=(counts[e.kind]||0)+1;
   if(!enabled.has(e.kind))continue;
   const b=document.createElement("button");b.type="button";b.className="timeline-technique-marker";b.dataset.kind=e.kind;b.dataset.source=e.source;b.dataset.time=String(e.time);
   b.style.left=100*(e.time-meta.start)/Math.max(.001,meta.end-meta.start)+"%";b.style.setProperty("--technique",g.color);
   const name=g.label+(e.source==="candidate"?"?":e.source==="hud"?" · HUD":e.source==="candidate+hud"?" · HUD corroborated":"");
   b.title=name+" · "+formatTime(e.time-meta.start)+" · "+e.evidence; b.setAttribute("aria-label",b.title);
   b.addEventListener("click",()=>onSeek(e.time));layer.append(b);
  }
  for(const [kind,b] of filters){const g=groups[kind];b.textContent=g.short+" "+(counts[kind]||0);b.title=g.label+(kind==="jumpbug"||kind==="edgebug"||kind==="duckhop"?" · candidate, not proof":" · recorded sample evidence");b.setAttribute("aria-pressed",String(enabled.has(kind)));b.setAttribute("aria-label",g.label+" · "+(counts[kind]||0)+" markers");}
  markers.append(layer);
 };
 return {reset(next=null){meta=next;events=[];progress=0;done=false;clipped=false;error=null;render();},receive(m){if(!movementTechniqueMap(meta))return;events=m.events||[];progress=m.progress??0;done=!!m.done;clipped=!!m.clipped;error=m.error??null;render();},render};
}
