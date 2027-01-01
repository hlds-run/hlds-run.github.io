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
const pct=(n,total)=>total?Math.round(n/total*100):null;
const EPS=.001;
function crossedReset(a,b,resets){
 let lo=0,hi=resets.length;while(lo<hi){const m=(lo+hi)>>1;if(resets[m]<=a)lo=m+1;else hi=m;}
 return lo<resets.length&&resets[lo]<=b;
}
function adjacent(a,b,resets){return valid(a)&&valid(b)&&movementAdjacent(a,b)&&!crossedReset(a.time,b.time,resets);}
function stats(air,land,fog,ground){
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
 // Distance is origin-to-origin in XY, not block-edge distance (+ hull).
 const distance=Math.hypot(land.sample.origin[0]-ground.sample.origin[0],land.sample.origin[1]-ground.sample.origin[1]);
 const hasJump=jumpInput(first.sample)||jumpInput(ground.sample);
 const label=!hasJump?"Air segment":fog.complete&&fog.count<=3?"Hop":"Jump";
 return {start,end,pre,peak,endSpeed,distance,gain,loss,net:gain-loss,sync:pct(positive,intervals),
  inputMatch:known===intervals?pct(match,known):null,known,unknown,intervals,overlapMs:Math.round(overlap*1000),deadAirMs:Math.round(deadAir*1000),
  label,fog:fogPresentation(fog),fogCount:fog.count,fogComplete:fog.complete,airMs:Math.round((end-start)*1000),airSamples:air.length,
  strafes:groups.filter(g=>g.key==="A"||g.key==="D").length,groups,points,
  height:Math.max(...air.map(r=>r.sample.origin[2]))-ground.sample.origin[2],
  landingHeight:land.sample.origin[2]-ground.sample.origin[2],jumpInput:hasJump};
}
export function collectJumps(rows,resets=[]){
 const out=[];let run=null,groundStart=null,groundComplete=false;
 for(let i=0;i<rows.length;i++){
  const r=rows[i],a=rows[i-1],connected=i>0&&adjacent(a,r,resets);
  if(!connected){run=null;groundStart=valid(r)&&r.sample.ground?i:null;groundComplete=false;continue;}
  if(r.sample.ground){
   if(run&&run.air.length>=3&&r.time-run.air[0].time<=3&&r.time-run.air[0].time>=.08){
    out.push(stats(run.air,r,run.fog,run.ground));
   }
   run=null;
   if(!a.sample.ground){groundStart=i;groundComplete=true;}
   else if(groundStart===null){groundStart=i;groundComplete=false;}
  }else if(a.sample.ground){
   // Takeoff must have a positive vertical velocity. A walk off a ledge,
   // ladder, water transition, death, teleport or missing sample isn't LJ.
   if(r.sample.velocity[2]>100&&(jumpInput(r.sample)||jumpInput(a.sample)||r.sample.velocity[2]>150)){
    const j=groundStart??i-1;
    run={air:[r],ground:a,fog:{count:i-j,spanMs:Math.round((a.time-rows[j].time)*1000),complete:groundComplete}};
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
 clear(){this.cache=null;}
 at(decoder,slot,time,cutoff,end,resets){
  const bucket=Math.floor(time/2)*2,begin=Math.max(cutoff,bucket-16),limit=Math.min(end,bucket+2);
  const c=this.cache;
  if(!c||c.slot!==slot||c.bucket!==bucket||c.cutoff!==cutoff||c.limit!==limit){
   this.cache={slot,bucket,cutoff,limit,jumps:collectJumps(readMovementRange(decoder,slot,begin,limit),resets)};
  }
  const jump=this.cache.jumps.filter(j=>j.end<=time&&j.end>=time-6).at(-1)??null;
  return {slot,jump};
 }
 search(decoder,{slot,time,direction,start,end,resets}){
  // Explicit navigation searches 20 seconds in either direction. A later
  // request can move the search cursor beyond that range without seeking.
  const a=Math.max(start,time-(direction>0?4:20)-12),b=Math.min(end,time+(direction<0?4:20));
  const jumps=collectJumps(readMovementRange(decoder,slot,a,b),resets);
  const best=direction<0?jumps.filter(j=>j.start<time-.00001&&j.end>=time-20).at(-1):
   direction>0?jumps.find(j=>j.start>time+.00001&&j.start<=time+20):
   jumps.find(j=>j.start<=time&&j.end>=time)??jumps.filter(j=>j.end<=time).at(-1)??jumps[0];
  return {jump:best??null,from:a,to:b};
 }
}
