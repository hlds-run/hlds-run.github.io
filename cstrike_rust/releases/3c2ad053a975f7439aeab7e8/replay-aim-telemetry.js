import {preciseClock} from "./replay-time.js";
import {aimHistoryPoints,angleBasis} from "./replay-aim-history.js";

// A telemetry interval joins two recorded angles. Never append the presented
// (possibly interpolated, bobbed, punched or estimated) camera as a sample.
export const AIM_TELEMETRY_MS=1500;
const wrap=a=>((a+180)%360+360)%360-180;
const validAngles=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
const finite=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):"—";
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function directionAngle(a,b){
  const u=angleBasis(a).forward,v=angleBasis(b).forward;
  return Math.atan2(Math.hypot(...cross(u,v)),dot(u,v))*180/Math.PI;
}
// Two stored samples can be compared without asserting a continuous path.
export function compareAimReference(a,b){
  if(!a||!b||!a.identity||a.identity!==b.identity||a.source!==b.source||!validAngles(a.angles)||!validAngles(b.angles)||!Number.isFinite(a.time)||!Number.isFinite(b.time))return null;
  return {elapsedMs:(b.time-a.time)*1000,yaw:wrap(b.angles[1]-a.angles[1]),pitch:wrap(b.angles[0]-a.angles[0]),direction:directionAngle(a.angles,b.angles)};
}
export function summarizeAimSamples(frame,camera,slot,{duration=AIM_TELEMETRY_MS}={}){
  // The continuity checks used by the existing aim history also handle
  // identities, observed camera cuts, missing samples, teleports and rounds.
  // Keep the measurements raw, even with display-only No Recoil enabled.
  const history=aimHistoryPoints(frame,camera,slot,duration,false);
  if(!history)return null;
  const samples=[];
  let yawDelta=0,pitchDelta=0;
  let previous=null;
  for(const sample of [...history.frameMarks].reverse()){
    if(!Number.isFinite(sample.time)||!validAngles(sample.angles))continue;
    if(previous&&sample.time<=previous.time+1e-5)continue; // duplicate timestamps aren't intervals
    if(sample.time>frame.time+1e-5)continue;
    const [pitch,yaw]=sample.angles;
    const dt=previous?sample.time-previous.time:null;
    const dy=previous?wrap(yaw-previous.yaw):0,dp=previous?wrap(pitch-previous.pitch):0;
    yawDelta+=dy;pitchDelta+=dp;
    const turn=previous?directionAngle(previous.angles,sample.angles):null;
    const entry={time:sample.time,angles:sample.angles,pitch:wrap(pitch),yaw:wrap(yaw),
      yawDelta,pitchDelta,angularSpeed:dt?turn/dt:null,intervalMs:dt?dt*1000:null,
      yawSpeed:dt?dy/dt:null,pitchSpeed:dt?dp/dt:null,turn};
    samples.push(entry);previous=entry;
  }
  const span=samples.length>1?samples.at(-1).time-samples[0].time:0;
  const rates=samples.filter(p=>p.angularSpeed!==null);
  return {source:history.source,sampled:history.sampled,storedCount:history.storedCount??samples.length,
    samples,span,latest:samples.at(-1)??null,peak:rates.length?Math.max(...rates.map(p=>p.angularSpeed)):null,
    average:span?rates.reduce((sum,p)=>sum+p.turn,0)/span:null};
}
export function aimTelemetrySource(source,hltv=null){
  switch(source){
    case "recordedClientAngles":return ["POV · Pre-shake client angles","Recorded client view angles, not physical mouse input."];
    case "recordedObserverRefdef":return ["POV · Observer camera","Recorded observer camera angles, not the followed player's raw input."];
    case "recordedRefdef":return ["POV · View angles","Recorded local camera angles; may include camera punch."];
    case "recordedModelPose":return [hltv===true?"HLTV · Model pose":hltv===false?"POV · Model fallback":"Model pose · Derived angles","Model-angle samples; pitch is decoded from model pose. Not raw mouse input."];
    default:return ["Unavailable","No continuous stored angles for this camera."];
  }
}

const NS="http://www.w3.org/2000/svg";
const svgElement=(tag,attrs={},text=null)=>{
  const el=document.createElementNS(NS,tag);
  Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,String(v)));
  if(text!==null)el.textContent=text;return el;
};
const element=(tag,attrs={},text=null)=>{
  const el=document.createElement(tag);Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,String(v)));
  if(text!==null)el.textContent=text;return el;
};
const X0=37,X1=310,TOP=10,SPEED_BOTTOM=64,DELTA_TOP=88,DELTA_BOTTOM=137;
const scaleX=(t,min,max)=>X0+(X1-X0)*((t-min)/Math.max(max-min,.001));
const cleanMax=v=>{if(!(v>0))return 1;const pow=10**Math.floor(Math.log10(v));return Math.ceil(v/pow)*pow;};
const pathFor=(samples,x,y,key)=>samples.filter(s=>s[key]!==null).map((s,i)=>(i?"L":"M")+x(s.time).toFixed(2)+" "+y(s[key]).toFixed(2)).join(" ");
const dotPath=(samples,x,y,key)=>samples.filter(s=>s[key]!==null).map(s=>{const a=x(s.time).toFixed(2),b=y(s[key]).toFixed(2);return `M${a} ${b}h.01`;}).join(" ");

function drawChart(svg,data){
  const samples=data.samples,first=samples[0].time,last=samples.at(-1).time,x=t=>scaleX(t,first,last);
  const maxSpeed=cleanMax(data.peak??0),maxDelta=cleanMax(Math.max(0,...samples.flatMap(s=>[Math.abs(s.yawDelta),Math.abs(s.pitchDelta)])));
  const speedY=n=>SPEED_BOTTOM-(SPEED_BOTTOM-TOP)*n/maxSpeed;
  const deltaY=n=>(DELTA_TOP+DELTA_BOTTOM)/2-(DELTA_BOTTOM-DELTA_TOP)/2*n/maxDelta;
  const grid=(y,label)=>[svgElement("line",{x1:X0,x2:X1,y1:y,y2:y,class:"aim-telemetry-grid"}),svgElement("text",{x:X0-4,y:y+3,"text-anchor":"end",class:"aim-telemetry-axis"},label)];
  const lines=[
    ...grid(TOP,finite(maxSpeed,maxSpeed<10?1:0)),...grid((TOP+SPEED_BOTTOM)/2,finite(maxSpeed/2,maxSpeed<20?1:0)),...grid(SPEED_BOTTOM,"0"),
    ...grid(DELTA_TOP,"+"+finite(maxDelta,maxDelta<10?1:0)),...grid(deltaY(0),"0"),...grid(DELTA_BOTTOM,"−"+finite(maxDelta,maxDelta<10?1:0)),
    svgElement("text",{x:X0,y:78,class:"aim-telemetry-axis"},`−${Math.round(data.span*1000)} ms`),
    svgElement("text",{x:X1,y:78,"text-anchor":"end",class:"aim-telemetry-axis"},"latest"),
    svgElement("text",{x:X0,y:151,class:"aim-telemetry-axis"},"Yaw / pitch change (°) from first sample"),
  ];
  for(const [key,y,klass] of [["angularSpeed",speedY,"speed"],["yawDelta",deltaY,"yaw"],["pitchDelta",deltaY,"pitch"]]){
    lines.push(svgElement("path",{d:pathFor(samples,x,y,key),class:`aim-telemetry-trace ${klass}`}));
    lines.push(svgElement("path",{d:dotPath(samples,x,y,key),class:`aim-telemetry-dots ${klass}`}));
  }
  const cursor=svgElement("line",{x1:x(last),x2:x(last),y1:TOP,y2:DELTA_BOTTOM,class:"aim-telemetry-cursor"});
  svg.replaceChildren(...lines,cursor);
  return {cursor,x,first,last};
}

export function createAimTelemetry(root,{onEnable=()=>{},onSeek=null,panelRoot=null,getStart=()=>0}={}){
  const section=element("section",{class:"aim-telemetry","aria-label":"Aim telemetry"});
  const label=element("label",{class:"aim-telemetry-toggle",for:"aimTelemetryToggle"},"Aim telemetry");
  const checkbox=element("input",{type:"checkbox",id:"aimTelemetryToggle"});label.append(checkbox);
  const panel=element("div",{id:"aimTelemetryPanel",class:"aim-telemetry-panel",hidden:""});
  const header=element("div",{class:"aim-telemetry-header"});
  const source=element("strong",{id:"aimTelemetrySource",class:"aim-telemetry-source"},"Unavailable");
  const dismiss=element("button",{type:"button",class:"aim-telemetry-close","aria-label":"Hide aim telemetry",title:"Hide aim telemetry"},"×");
  header.append(source,dismiss);
  const caveat=element("small",{class:"aim-telemetry-caveat"},"Recorded angles, not raw input.");
  const empty=element("p",{class:"aim-telemetry-empty"},"Waiting for a first-person sample…");
  const charts=element("div",{class:"aim-telemetry-chart",hidden:""});
  const metrics=element("div",{class:"aim-telemetry-metrics"});
  const value=(name,id)=>{const box=element("div",{});box.append(element("small",{},name));const out=element("strong",{id},"—");box.append(out);metrics.append(box);return out;};
  const speed=value("Latest interval","aimTelemetrySpeed"),peak=value("Peak interval","aimTelemetryPeak"),yaw=value("Yaw","aimTelemetryYaw"),pitch=value("Pitch","aimTelemetryPitch");
  const legend=element("div",{class:"aim-telemetry-legend"});
  for(const [cls,text] of [["speed","Direction speed (°/s)"],["yaw","Yaw Δ"],["pitch","Pitch Δ"]])legend.append(element("span",{class:cls},text));
  const graph=svgElement("svg",{viewBox:"0 0 320 156",role:"img","aria-label":"Average direction speed per stored interval and relative yaw and pitch over recorded time"});
  const fields=element("div",{class:"aim-telemetry-inspection"});
  const sampleSlider=element("input",{id:"aimTelemetrySample",type:"range",min:"0",max:"0",step:"1",value:"0","aria-label":"Inspect recorded aim sample"});
  const info=element("small",{id:"aimTelemetrySampleInfo"},"");
  const seek=element("button",{type:"button",id:"aimTelemetrySeek"},"Go to sample");
  if(onSeek)fields.append(sampleSlider,info,seek);else fields.append(sampleSlider,info);
  charts.append(metrics,legend,graph,fields);
  panel.append(header,caveat,empty,charts);section.append(label);root.append(section);(panelRoot||section).append(panel);
  // Comparison controls stay in the disclosed Review group; keep the
  // video overlay unchanged. A reference is local to this recording.
  const compare=element("section",{class:"aim-reference",id:"aimReference"});
  const compareTitle=element("strong",{},"Compare aim samples"),compareHelp=element("small",{},"Pin the selected stored sample, then seek or inspect another. Same actor and source only.");
  const compareControls=element("div",{class:"review-moment-actions"});
  const pin=element("button",{id:"aimReferencePin",type:"button"},"Pin reference"),go=element("button",{id:"aimReferenceGo",type:"button"},"Go to reference"),unpin=element("button",{id:"aimReferenceClear",type:"button"},"Clear");
  const comparison=element("small",{id:"aimReferenceResult",role:"status"},"Enable Aim telemetry to compare.");
  compareControls.append(pin,go,unpin);compare.append(compareTitle,compareHelp,compareControls,comparison);root.append(compare);
  let current=null,map=null,active=true,selected=0,inspect=false,lastSignature="",identity=null,reference=null;
  const sample=()=>current?.samples[selected]&&identity?{time:current.samples[selected].time,angles:[...current.samples[selected].angles],identity,source:current.source}:null;
  function refreshReference(){
    const b=sample();pin.disabled=!b;go.disabled=!reference||!onSeek;unpin.disabled=!reference;
    const d=compareAimReference(reference,b);
    const text=!reference?"Pin a recorded sample first.":("Reference "+preciseClock(reference.time-getStart())+" · "+(d?((d.elapsedMs>=0?"+":"")+finite(d.elapsedMs,1)+" ms · Yaw "+finite(d.yaw,2)+"° · Pitch "+finite(d.pitch,2)+"° · Direction "+finite(d.direction,2)+"°"):"Select a sample from the same actor and source."));
    if(comparison.textContent!==text)comparison.textContent=text;
    comparison.dataset.comparable=String(!!d);
  }
  pin.onclick=()=>{reference=sample();refreshReference();};go.onclick=()=>{if(reference)onSeek?.(reference.time);};unpin.onclick=()=>{reference=null;refreshReference();};refreshReference();
  function clear(message="Waiting for a first-person sample…"){
    current=map=null;identity=null;lastSignature="";inspect=false;source.textContent="Unavailable";refreshReference();
    caveat.textContent="Recorded angles, not raw input.";empty.textContent=message;
    empty.hidden=false;charts.hidden=true;
    for(const node of [speed,peak,yaw,pitch])node.textContent="—";
    for(const key of ["source","samples","sampled","peak"])delete panel.dataset[key];
  }
  function select(index,lock=true){
    if(!current?.samples.length||!map)return;
    selected=Math.max(0,Math.min(current.samples.length-1,Math.round(index)));inspect=lock;
    const p=current.samples[selected],x=map.x(p.time);
    sampleSlider.value=String(selected);map.cursor.setAttribute("x1",String(x));map.cursor.setAttribute("x2",String(x));
    const offset=Math.max(0,current.samples.at(-1).time-p.time)*1000;
    const rate=p.angularSpeed===null?"First sample":`${finite(p.angularSpeed)} °/s · Δt ${finite(p.intervalMs,2)} ms`;
    const detail=`${offset<.5?"Latest":`−${Math.round(offset)} ms`} · Yaw ${finite(p.yaw,2)}° · Pitch ${finite(p.pitch,2)}° · ${rate}`;
    info.textContent=detail;sampleSlider.setAttribute("aria-valuetext",detail);refreshReference();
  }
  sampleSlider.oninput=()=>select(Number(sampleSlider.value));
  sampleSlider.onblur=()=>{inspect=false;};
  graph.addEventListener("pointermove",e=>{
    if(!current?.samples.length||!map||e.pointerType==="touch")return;
    const rect=graph.getBoundingClientRect();
    const x=(e.clientX-rect.left)/rect.width*320;
    const at=map.first+(map.last-map.first)*Math.max(0,Math.min(1,(x-X0)/(X1-X0)));
    let best=0;current.samples.forEach((s,i)=>{if(Math.abs(s.time-at)<Math.abs(current.samples[best].time-at))best=i;});
    select(best,true);
  });
  graph.addEventListener("pointerleave",()=>{inspect=false;if(current)select(current.samples.length-1,false);});
  seek.onclick=()=>{const p=current?.samples[selected];if(p&&onSeek)onSeek(p.time);};
  checkbox.onchange=()=>{panel.hidden=!checkbox.checked||!active;clear();onEnable(checkbox.checked&&active);};
  dismiss.onclick=()=>{checkbox.checked=false;checkbox.dispatchEvent(new Event("change"));};
  return {
    get enabled(){return checkbox.checked&&active;},
    get checked(){return checkbox.checked;},
    set enabled(v){if(checkbox.checked!==!!v){checkbox.checked=!!v;checkbox.dispatchEvent(new Event("change"));}},
    setActive(v){
      v=!!v;if(v===active)return;active=v;panel.hidden=!checkbox.checked||!active;
      if(!active)clear("Aim telemetry is available in first-person review.");
      if(checkbox.checked)onEnable(active);
    },
    clear,resetReference(){reference=null;refreshReference();},
    update(frame,camera,slot,{available=true,hltv=null}={}){
      if(!checkbox.checked)return;
      if(!active||!available||!frame||!camera||camera.firstPersonPlayer!==slot){clear("Aim telemetry is available in first-person review.");return;}
      if(!panel.getClientRects().length)return; // avoid hidden panel redraws
      const data=summarizeAimSamples(frame,camera,slot);
      if(!data||!data.samples.length){clear("No continuous stored angles for this camera yet.");return;}
      const uid=frame.roster?.find(x=>x.slot===slot)?.userId;
      identity=Number.isInteger(uid)&&uid>0?"player:"+slot+":"+uid:hltv===false&&frame.pov?.slot===slot&&frame.pov?.cameraPlayer===slot&&data.source!=="recordedModelPose"?"local:"+slot:null;
      const signature=JSON.stringify([slot,identity,hltv,data.source,data.sampled,data.samples.map(s=>[s.time,...s.angles])]);
      if(signature===lastSignature)return;
      lastSignature=signature;
      const previousTime=inspect?current?.samples[selected]?.time:null;
      const [name,note]=aimTelemetrySource(data.source,hltv);
      source.textContent=name;source.title=note;
      caveat.textContent=note+` · ${data.samples.length} continuous stored sample(s)`+(data.sampled?` · Decimated from ${data.storedCount}; interval peaks may be missed.`:"");
      panel.dataset.source=data.source;panel.dataset.samples=String(data.samples.length);panel.dataset.sampled=String(data.sampled);panel.dataset.peak=data.peak===null?"":String(data.peak);
      if(data.samples.length<2){empty.textContent="Only one recorded sample. Angular speed needs two.";empty.hidden=false;}else empty.hidden=true;
      charts.hidden=false;speed.textContent=data.latest.angularSpeed===null?"—":finite(data.latest.angularSpeed)+" °/s";peak.textContent=data.peak===null?"—":finite(data.peak)+" °/s";
      yaw.textContent=finite(data.latest.yaw,2)+"°";pitch.textContent=finite(data.latest.pitch,2)+"°";
      current=data;map=drawChart(graph,data);
      sampleSlider.max=String(data.samples.length-1);
      const old=previousTime===null?-1:data.samples.findIndex(s=>Math.abs(s.time-previousTime)<.00001);
      select(old>=0?old:data.samples.length-1,old>=0&&inspect);
    }
  };
}
