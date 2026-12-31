// Offline analysis of original, contiguous stored movement samples.
// The DEM clock and original commands are evidence; no simulated input,
// FPS-based interpolation, or inference of engine-frame ground contact.
import {movementAdjacent, fogPresentation} from "./replay-movement-fog.js";
const finite=Number.isFinite;
const speed=s=>Math.hypot(s.velocity[0],s.velocity[1]);
const valid=r=>r?.sample?.source==="recordedRefdef"&&r.sample.water===0&&typeof r.sample.ground==="boolean"&&r.sample.velocity?.length===3&&r.sample.velocity.every(finite);
const key=s=>Number.isInteger(s.buttons)?(s.buttons&512?(s.buttons&1024?"both":"A"):s.buttons&1024?"D":"none"):"unknown";
const yaw=s=>finite(s.commandAngles?.[1])?s.commandAngles[1]:null;
const angleDelta=(a,b)=>((b-a+180)%360+360)%360-180;
const jumpInput=s=>Number.isInteger(s.buttons)&&!!(s.buttons&2);
export const PREPARATION_SECONDS=1;
const action=(s,bit)=>Number.isInteger(s.buttons)?Boolean(s.buttons&bit):null;
function tracePoint(r,previous){
 const s=r.sample,v=speed(s),y=yaw(s),prior=previous?.sample,py=prior?yaw(prior):null;
 return {time:r.time,speed:v,key:key(s),yaw:y,delta:prior?v-speed(prior):null,
  yawDelta:y===null||py===null?null:angleDelta(py,y),duck:action(s,4),jump:action(s,2),ground:s.ground};
}
const pct=(n,total)=>total?Math.round(n/total*100):null;
const EPS=.001;
export const KZ_HULL_WIDTH=32;
// GoldSrc standing/crouching origins differ by 18 units at the same floor.
// Refdef view height is 17 standing / 12 crouched; other heights are often
// transitioning and cannot safely establish an equal-height landing.
function standingZ(s){
 if(!finite(s?.origin?.[2])||!finite(s.eyeHeight))return null;
 if(Math.abs(s.eyeHeight-17)<.05)return s.origin[2];
 if(Math.abs(s.eyeHeight-12)<.05)return s.origin[2]+18;
 return null;
}
export function kzDistanceEstimate(ground,land){
 const a=standingZ(ground),b=standingZ(land);
 if(a===null||b===null||Math.abs(a-b)>.1)return null;
 const center=Math.hypot(land.origin[0]-ground.origin[0],land.origin[1]-ground.origin[1]);
 return finite(center)?center+KZ_HULL_WIDTH:null;
}
// Recognize only actual server HUD jump summaries, not chat or arbitrary
// occurrences of "distance". Original plugin reports remain distinct from
// reconstructed samples and block dimensions.
const jumpTypes=new Map([
 ["lj","LongJump"],["longjump","LongJump"],["hj","HighJump"],["highjump","HighJump"],
 ["cj","CountJump"],["countjump","CountJump"],["dcj","Double CountJump"],["doublecountjump","Double CountJump"],
 ["mcj","Multi CountJump"],["multicountjump","Multi CountJump"],["scj","StandUp CountJump"],["standupcountjump","StandUp CountJump"],
 ["dscj","Double StandUp CountJump"],["doublestandupcountjump","Double StandUp CountJump"],["mscj","Multi StandUp CountJump"],["multistandupcountjump","Multi StandUp CountJump"],
 ["bj","Bhop"],["bhop","Bhop"],["bhopjump","Bhop"],["sbj","StandUp Bhop"],["standupbhop","StandUp Bhop"],
 ["dbj","Duck Bhop"],["duckbhop","Duck Bhop"],["bid","Bhop in Duck"],["bhopinduck","Bhop in Duck"],
 ["mbj","Multi Bhop"],["multibhop","Multi Bhop"],["msbj","Multi StandUp Bhop"],["multistandupbhop","Multi StandUp Bhop"],
 ["wj","WeirdJump"],["weirdjump","WeirdJump"],["ldj","LadderJump"],["ladderjump","LadderJump"],
]);
const normalizeType=value=>value.trim().toLowerCase().replace(/[-_ ]+/g,"");
export function parseJumpHudReports(rows){
 const summaries=[],blocks=[];
 for(const e of rows||[]){
  if(e.kind!=="hud"||e.source!=="TE_TEXTMESSAGE"||!finite(e.time)||typeof e.format!=="string")continue;
  const lines=e.format.split(/\r?\n/),first=lines[0].match(/^\s*([A-Za-z _-]{0,48}?)\s*Distance:\s*(\d+(?:\.\d+)?)\s*(?:u(?:nits)?)?\s*$/i);
  if(first&&lines.some(l=>/^\s*Prestrafe:\s*(?:\(\d+(?:\.\d+)?\)\s*)*\d+(?:\.\d+)?\s*$/i.test(l))&&lines.some(l=>/^\s*Sync:\s*(?:100|\d{1,2})%\s*$/i.test(l))&&lines.some(l=>/^\s*Strafes:\s*\d+\s*$/i.test(l))){
   const raw=first[1].trim(),modifier=raw.match(/^(Up|Drop)\s+/i),t=normalizeType(modifier?raw.slice(modifier[0].length):raw),name=jumpTypes.get(t);
   const distance=Number(first[2]);if((name||!t)&&distance>0&&distance<4096)summaries.push({time:e.time,distance,type:name?(modifier?modifier[1]+" ":"")+name:null,text:e.format});
  }
  const block=lines.find(l=>/^\s*Block\s*--\s*\d+(?:\.\d+)?\s*$/i.test(l));
  if(block&&lines.some(l=>/^\s*Jumpoff\s*--\s*\d+(?:\.\d+)?\s*$/i.test(l))){const value=Number(block.match(/\d+(?:\.\d+)?/)[0]);if(value>0&&value<=4096)blocks.push({time:e.time,block:value});}
 }
 // Avoid duplicate identical repeated messages; conflicting same-time
 // summaries/blocks stay ambiguous rather than choosing a convenient value.
 const unique=items=>[...new Map(items.map(e=>[JSON.stringify(e),e])).values()];
 return unique(summaries).map(r=>{const b=[...new Set(blocks.filter(e=>Math.abs(e.time-r.time)<=.001).map(e=>e.block))];return {...r,block:b.length===1?b[0]:null};}).sort((a,b)=>a.time-b.time);
}
export function resolveJumpDistance(j,reports=[],until=Infinity){
 // The HUD arrives on the landing packet in many POVs, but some reports
 // refer to another crossing (e.g. a failstat during a drop). Require close
 // timing and agreement with the sampled KZ distance for level jumps.
 const matches=reports.filter(r=>r.time<=until+.00001&&Math.abs(r.time-j.end)<=.06&&
  (j.kzDistance!==null&&finite(j.kzDistance)?Math.abs(r.distance-j.kzDistance)<=1:Math.abs(r.time-j.end)<=.002));
 const receipt=matches.length===1?matches[0]:null;
 if(receipt)return {label:receipt.type||j.label,value:receipt.distance,source:"recorded",block:receipt.block,receipt};
 if(finite(j.kzDistance))return {label:j.label,value:j.kzDistance,source:"estimated",block:null,receipt:null};
 return {label:j.label,value:j.centerDistance??j.distance,source:"travel",block:null,receipt:null};
}
function crossedReset(a,b,resets){
 let lo=0,hi=resets.length;while(lo<hi){const m=(lo+hi)>>1;if(resets[m]<=a)lo=m+1;else hi=m;}
 return lo<resets.length&&resets[lo]<=b;
}
function adjacent(a,b,resets){return valid(a)&&valid(b)&&movementAdjacent(a,b)&&!crossedReset(a.time,b.time,resets);}
function stats(air,land,fog,ground,preparation){
 const first=air[0],last=air.at(-1),start=first.time,end=land.time;
 const pre=speed(first.sample),peak=Math.max(...air.map(r=>speed(r.sample))),endSpeed=speed(last.sample);
 const points=[{time:start,speed:pre,key:key(first.sample),yaw:yaw(first.sample),delta:null,yawDelta:null,match:null}];
 const groups=[];let group=null,gain=0,loss=0,positive=0,intervals=0,match=0,known=0,overlap=0,deadAir=0,unknown=0;
 for(let i=1;i<air.length;i++){
  const a=air[i-1],b=air[i],s=b.sample,k=key(s),v=speed(s),dv=v-speed(a.sample),dt=b.time-a.time;
  const ya=yaw(a.sample),yb=yaw(s),dy=ya===null||yb===null?null:angleDelta(ya,yb);
  const agrees=dy===null||k==="unknown"?null:(k==="A"&&dy>EPS)||(k==="D"&&dy< -EPS);
  const plus=Math.max(0,dv),minus=Math.max(0,-dv);gain+=plus;loss+=minus;positive+=Number(dv>EPS);intervals++;
  if(agrees!==null){known++;match+=Number(agrees);}else unknown++;
  if(k==="both")overlap+=dt;if(k==="none")deadAir+=dt;
  if(!group||group.key!==k){group={key:k,start:a.time,seekTime:b.time,end:b.time,gain:0,loss:0,peak:v,positive:0,intervals:0,match:0,known:0};groups.push(group);}
  group.end=b.time;group.gain+=plus;group.loss+=minus;group.peak=Math.max(group.peak,v);group.positive+=Number(dv>EPS);group.intervals++;
  if(agrees!==null){group.known++;group.match+=Number(agrees);}
  points.push({time:b.time,speed:v,key:k,yaw:yb,delta:dv,yawDelta:dy,match:agrees});
 }
 for(const g of groups){g.net=g.gain-g.loss;g.sync=pct(g.positive,g.intervals);g.inputMatch=g.known===g.intervals?pct(g.match,g.known):null;g.ms=Math.round((g.end-g.start)*1000);}
 // Ground transition is a recorded boundary, not a simulated collision.
 // Keep measured origin distance separate from the KZ hull-width convention.
 const centerDistance=Math.hypot(land.sample.origin[0]-ground.sample.origin[0],land.sample.origin[1]-ground.sample.origin[1]);
 const kzDistance=kzDistanceEstimate(ground.sample,land.sample);
 const zFrom=standingZ(ground.sample),zTo=standingZ(land.sample),landingLevelDelta=zFrom===null||zTo===null?null:zTo-zFrom;
 // Include the contiguous lead-in (including short duck hops), plus the
 // landing receipt. Keep it independent of the existing airborne metrics.
 const traceRows=[...preparation,...air,land];
 const trace=traceRows.map((r,i)=>tracePoint(r,traceRows[i-1]));
 const hasJump=jumpInput(first.sample)||jumpInput(ground.sample);
 const label=!hasJump?"Air segment":fog.complete&&fog.count<=3?"Hop":"Jump";
 return {start,end,pre,peak,endSpeed,distance:kzDistance??centerDistance,centerDistance,kzDistance,landingLevelDelta,gain,loss,net:gain-loss,sync:pct(positive,intervals),
  inputMatch:known===intervals?pct(match,known):null,known,unknown,intervals,overlapMs:Math.round(overlap*1000),deadAirMs:Math.round(deadAir*1000),
  label,fog:fogPresentation(fog),fogCount:fog.count,fogComplete:fog.complete,airMs:Math.round((end-start)*1000),airSamples:air.length,
  strafes:groups.filter(g=>g.key==="A"||g.key==="D").length,groups,points,trace,prepStart:trace[0].time,
  height:Math.max(...air.map(r=>r.sample.origin[2]))-ground.sample.origin[2],
  landingHeight:land.sample.origin[2]-ground.sample.origin[2],jumpInput:hasJump};
}
export function collectJumps(rows,resets=[]){
 const out=[];let run=null,groundStart=null,groundComplete=false,segmentStart=0;
 for(let i=0;i<rows.length;i++){
  const r=rows[i],a=rows[i-1],connected=i>0&&adjacent(a,r,resets);
  if(!connected){segmentStart=i;run=null;groundStart=valid(r)&&r.sample.ground?i:null;groundComplete=false;continue;}
  if(r.sample.ground){
   if(run&&run.air.length>=3&&r.time-run.air[0].time<=3&&r.time-run.air[0].time>=.08){
    out.push(stats(run.air,r,run.fog,run.ground,run.preparation));
   }
   run=null;
   if(!a.sample.ground){groundStart=i;groundComplete=true;}
   else if(groundStart===null){groundStart=i;groundComplete=false;}
  }else if(a.sample.ground){
   // Takeoff must have a positive vertical velocity. A walk off a ledge,
   // ladder, water transition, death, teleport or missing sample isn't LJ.
   if(r.sample.velocity[2]>100&&(jumpInput(r.sample)||jumpInput(a.sample)||r.sample.velocity[2]>150)){
    const j=groundStart??i-1;
    let prep=i-1;
    while(prep>segmentStart&&rows[prep-1].time>=r.time-PREPARATION_SECONDS)prep--;
    run={air:[r],ground:a,preparation:rows.slice(prep,i),fog:{count:i-j,spanMs:Math.round((a.time-rows[j].time)*1000),complete:groundComplete}};
   }else run=null;
   groundStart=null;
  }else if(run){
   // Rising rapidly after falling without a recorded ground sample may be
   // a zero-FOG bhop; don't merge two distinct jumps or fabricate landing.
   if(r.time-run.air[0].time>3||(a.sample.velocity[2]<0&&r.sample.velocity[2]>=150&&r.sample.velocity[2]-a.sample.velocity[2]>=200))run=null;
   else run.air.push(r);
  }
 }
 return out;
}
// Decoder histories are capped at 320 rows / three seconds. Walk backward
// by the actual oldest sample, not the requested window size, preserving
// every stored sample even at high recording rates. Null samples split runs.
export function readMovementRange(decoder,slot,start,end){
 const chunks=[];let cursor=end;
 for(let i=0;i<64&&cursor>=start;i++){
  const h=JSON.parse(decoder.movement_history(cursor,3000,slot)),rows=h.rows??[];
  if(!rows.length){cursor-=3;continue;}
  const earliest=rows[0].time;
  chunks.push(rows.filter(r=>r.time>=start&&r.time<=end));
  if(earliest<=start||!(earliest<=cursor))break;
  cursor=earliest-.000001;
 }
 return chunks.reverse().flat();
}
export class JumpWindowIndex{
 constructor(){this.clear();}
 clear(){this.cache=null;this.followCache=null;}
 at(decoder,slot,time,cutoff,end,resets){
  const bucket=Math.floor(time/2)*2,begin=Math.max(cutoff,bucket-16),limit=Math.min(end,bucket+2);
  const c=this.cache;
  if(!c||c.slot!==slot||c.bucket!==bucket||c.cutoff!==cutoff||c.limit!==limit){
   this.cache={slot,bucket,cutoff,limit,jumps:collectJumps(readMovementRange(decoder,slot,begin,limit),resets)};
  }
  const jump=this.cache.jumps.filter(j=>j.end<=time&&j.end>=time-6).at(-1)??null;
  return {slot,jump};
 }
 // During playback or scrubbing, only resolve the actual airborne interval.
 // Cache a small two-second window; margins cover a full flight plus lead-in.
 // A miss reports the contiguous gap, so the UI need not query every frame.
 follow(decoder,{slot,time,start,end,resets=[]}){
  const bucket=Math.floor(time/2)*2,from=Math.max(start,bucket),to=Math.min(end,bucket+2),c=this.followCache;
  if(!c||c.slot!==slot||c.from!==from||c.to!==to||c.start!==start||c.end!==end){
   this.followCache={slot,from,to,start,end,jumps:collectJumps(readMovementRange(decoder,slot,Math.max(start,from-16),Math.min(end,to+3.01)),resets)};
  }
  const jumps=this.followCache.jumps,jump=jumps.find(j=>j.start<=time&&time<=j.end)??null;
  if(jump)return {jump,from:jump.start,to:jump.end};
  return {jump:null,from:Math.max(from,jumps.filter(j=>j.end<time).at(-1)?.end??from),to:Math.min(to,jumps.find(j=>j.start>time)?.start??to)};
 }
 search(decoder,{slot,time,direction,start,end,resets}){
  // Explicit navigation searches 20 seconds in either direction. A later
  // request can move the search cursor beyond that range without seeking.
  const a=Math.max(start,time-(direction>0?4:20)-12),b=Math.min(end,time+(direction<0?4:20));
  const jumps=collectJumps(readMovementRange(decoder,slot,a,b),resets);
  const best=direction<0?jumps.filter(j=>j.start<time-.00001&&j.end>=time-20).at(-1):
   direction>0?jumps.find(j=>j.start>time+.00001&&j.start<=time+20):
   jumps.find(j=>j.start<=time&&j.end>=time)??jumps.find(j=>j.prepStart<=time&&j.start>time)??jumps.filter(j=>j.end<=time).at(-1)??jumps[0];
  return {jump:best??null,from:a,to:b};
 }
}
