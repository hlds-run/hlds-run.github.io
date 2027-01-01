// Optional *estimated* pre-punch direction for continuous AK47 fire.
// GoldSrc PM_CheckParameters adds then exposes cmd angles + decayed punch;
// the AK event transmits the pre-KickBack pitch/yaw. Without usercmd msec,
// punch roll, and post-last-shot state there is no exact inverse. This module
// never changes camera, recorded trajectory, shot, or player input data.
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const wrap=n=>((n+180)%360+360)%360-180;
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const upper=(list,t)=>{let lo=0,hi=list.length;while(lo<hi){const m=(lo+hi)>>>1;if(list[m].time<=t)lo=m+1;else hi=m;}return lo;};
const AK='events/ak47.sc',MODEL='models/p_ak47.mdl';
const validPunch=p=>vector(p)&&p[2]===0&&Math.hypot(p[0],p[1])<=8;
export function reversePunchEstimate(time,first,next){
 if(!Number.isFinite(time)||!first||!next||!validPunch(first.punch)||!validPunch(next.punch)||!(next.time-first.time>=.075&&next.time-first.time<=.125)||time<first.time||time>next.time)return null;
 if(time===first.time)return first.punch.slice();
 const magnitude=Math.hypot(next.punch[0],next.punch[1]);
 if(magnitude<.01)return null; // zero endpoint can't establish earlier magnitude/direction
 // Continuous approximation of native discrete PM_DropPunchAngle: dL/dt = -10 - 0.5*L.
 // Direction is fixed only until the next perturbation; bounded to a single shot interval.
 const length=(magnitude+20)*Math.exp(.5*(next.time-time))-20;
 if(!Number.isFinite(length)||length>10)return null;
 return next.punch.map(n=>n*length/magnitude);
}
function anchor(row,raw){
 if(row.script!==AK||row.weapon!=='ak47'||!row.fire||!validPunch(row.viewPunch)||!vector(row.sound?.origin))return null;
 const matches=raw.filter(r=>r.script===AK&&r.serviceId===3&&r.argumentsPresent&&r.argumentsWirePresent&&Math.abs(r.time-row.time)<.00001&&(!r.delay||Math.abs(r.delay)<.00001)&&vector(r.arguments?.angles)&&vector(r.arguments?.origin)&&distance(r.arguments.origin,row.sound.origin)<.001&&Array.isArray(r.arguments.integerParameters)&&r.arguments.integerParameters.length===2&&r.arguments.integerParameters.every((n,i)=>Number.isInteger(n)&&Math.abs(n/100-row.viewPunch[i])<.00001));
 if(matches.length!==1)return null;const r=matches[0];return {time:row.time,angles:r.arguments.angles,origin:r.arguments.origin,punch:row.viewPunch,packetSequence:r.sourcePacketSequence};
}
function matchPose(a,rows){
 const candidates=rows.filter(r=>r.time<=a.time+.00001&&r.time>=a.time-.026&&r.model&&vector(r.model.angles)&&vector(r.model.origin)&&distance(r.model.origin,a.origin)<2&&Math.hypot(3*wrap(r.model.angles[0]-a.angles[0]),wrap(r.model.angles[1]-a.angles[1]))<=.15);
 if(candidates.length!==1)return null;return candidates[0];
}
function add(map,slot,row){if(!map.has(slot))map.set(slot,[]);map.get(slot).push(row);}
// Raw protocol rows have packet-relative entity indexes, not necessarily a
// resolved slot. Join only to a unique native normalized event by script,
// packet time, exact origin and encoded punch. A missing receipt is not evidence.
export class HltvRecoilEstimate {
 constructor(events=[],protocol=[],hud=[]){
  this.events=new Map();this.boundaries=new Map();this.global=[];this.cache=new Map();
  const raw=new Map();for(const r of protocol)if(r.script===AK)add(raw,r.time,r);
  for(const e of events)if(Number.isInteger(e.slot)&&Number.isFinite(e.time)&&e.fire){const a=anchor(e,raw.get(e.time)||[]);add(this.events,e.slot,{time:e.time,anchor:a});}
  for(const list of this.events.values())list.sort((a,b)=>a.time-b.time);
  const health=new Map(),weapon=new Map();
  for(const e of [...hud].sort((a,b)=>a.time-b.time)){
   if(!Number.isFinite(e.time))continue;
   if(e.kind==='roundOutcome'||e.kind==='roundStart'||e.kind==='health'&&e.slot===0){this.global.push(e);continue;}
   const slot=e.kind==='death'?e.victim:e.slot;if(!Number.isInteger(slot)||slot<=0)continue;
   let boundary=['identity','team','death','damageReceived','spectating'].includes(e.kind)||e.kind==='attributes'&&!!(e.flags&1);
   if(e.kind==='health'){const old=health.get(slot);boundary=e.health===0||old!==undefined&&old!==e.health;health.set(slot,e.health);}
   if(e.kind==='activeWeapon'){const old=weapon.get(slot);boundary=old!==undefined&&old!==e.weaponId;weapon.set(slot,e.weaponId);}
   if(boundary)add(this.boundaries,slot,e);
  }
 }
 pair(time,slot,readRows){
  const list=this.events.get(slot)||[],i=upper(list,time)-1;
  // At the last exact anchor use the *previous* proven interval, never
  // invent a post-last-shot correction or jump to a later burst.
  const a=list[i],b=list[i+1];let first=a?.anchor,next=b?.anchor;
  if(time===a?.time&&(!next||!reversePunchEstimate(time+.000001,first,next))){first=list[i-1]?.anchor;next=a.anchor;}
  const correction=reversePunchEstimate(time,first,next);if(!correction)return null;
  const key=`${slot}:${first.time}:${next.time}`;let certificate=this.cache.get(key);
  if(certificate===undefined){
   certificate=null;
   const start=first.time-.027,end=next.time+.001;
   const hasBoundary=list=>{const i=upper(list,start);return i<list.length&&list[i].time<=end;};
   if(!hasBoundary(this.global)&&!hasBoundary(this.boundaries.get(slot)||[])){
    const result=readRows(next.time+.001,Math.ceil((end-start)*1000),slot),rows=result?.rows||[];
    const m1=matchPose(first,rows),m2=matchPose(next,rows);
    if(!result?.sampled&&m1&&m2&&m1.time<m2.time&&m1.model.uid>0&&m1.model.uid===m2.model.uid){
     const interval=rows.filter(r=>r.time>=m1.time&&r.time<=next.time+.001);
     let continuous=interval.length>=2&&interval[0]===m1&&interval.at(-1).time>=m2.time;
     for(let j=0;j<interval.length&&continuous;j++){
      const p=interval[j],q=interval[j-1];continuous=p.model?.uid===m1.model.uid&&p.model.hull===m1.model.hull&&vector(p.model.origin)&&vector(p.model.angles)&&(!q||p.time>q.time&&p.time-q.time<=.04&&distance(p.model.origin,q.model.origin)<=128);
     }
     if(continuous)certificate={uid:m1.model.uid,matchedSampleTimes:[m1.time,m2.time],packetTimes:[first.time,next.time]};
    }
   }
   if(this.cache.size>=256)this.cache.delete(this.cache.keys().next().value);this.cache.set(key,certificate);
  }
  return certificate?{source:'estimatedHltvAk47ReversePunchDecay',slot,offset:correction,...certificate}:null;
 }
 at(frame,slot,readRows){
  const p=frame?.players?.find(p=>p.slot===slot),id=frame?.roster?.find(p=>p.slot===slot)?.userId;
  if(!p||p.solid===0||p.weapon!==MODEL||id==null)return null;
  const estimate=this.pair(frame.time,slot,readRows);return estimate?.uid===id&&!(Number.isFinite(frame.roundResetTime)&&frame.roundResetTime>estimate.packetTimes[0])?estimate:null;
 }
}
