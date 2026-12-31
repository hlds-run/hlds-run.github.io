// Render the recorded game-effect timeline offline, without moving or
// recording the visible replay or the device microphone.
import {ambientAt,stereoGain,effectGain,qualityFilter,movementMix,detailMix,isMovementEffect,isKnifeSwingEffect,isSprayEffect,connectPeakGuard} from "./replay-audio.js";
const channel=e=>e.source==="recordedRadio"?"radio:"+e.sender:e.entity+":"+e.channel;
const changed=e=>(e.flags&192)!==0;
const rate=48000;
const lower=(events,time)=>{let l=0,h=events.length;while(l<h){const m=(l+h)>>1;if(events[m].time<time)l=m+1;else h=m;}return l;};
export function clipAudioEvents(audio,plan){
 const {start,end}=plan,events=audio.events;
 const rows=events.slice(lower(events,start-30),lower(events,end));
 const ambient=ambientAt(audio.ambientEvents,start-30);
 return [...ambient.map(r=>({...r.event,time:start-30,resumeOffset:r.offset})),...rows];
}
export async function renderClipAudio(audio,plan,cameras,signal,notify=()=>{}){
 const check=()=>{if(signal.aborted)throw Error("Clip export canceled");};check();
 const ctx=new OfflineAudioContext(2,Math.max(1,Math.round(plan.seconds*rate)),rate);
 const rows=clipAudioEvents(audio,plan),paths=[...new Set(rows.filter(e=>e.kind==="sound"&&audio.effectEnabled(e.path)&&e.path).map(e=>e.path))];
 const samples=new Map(),generation=audio.assetGeneration;
 let loaded=0;for(let i=0;i<paths.length;i+=6){
  await Promise.all(paths.slice(i,i+6).map(async path=>{
   const raw=await audio.getRaw(path,generation);if(raw){try{const buffer=await ctx.decodeAudioData(raw.bytes.slice(0));samples.set(path,{buffer,info:raw.info});}catch{}}
   notify(++loaded,paths.length);
  }));check();
 }
 if(generation!==audio.assetGeneration)throw Error("Sound pack changed during export");
 const master=ctx.createGain();master.gain.value=1;
 const quality=qualityFilter(ctx,master,audio.profile),movement=movementMix(ctx,master,audio.profile),detail=detailMix(ctx,master,audio.profile);
 connectPeakGuard(ctx,quality.output,ctx.destination);
 // Group recorded changes with their existing channel voice. Replacements
 // and explicit stops are already bounded by prepareEffects' endAt.
 const voices=[],active=new Map();
 for(const event of rows){
  const key=channel(event),prev=active.get(key);
  if(event.kind==="stop"){active.delete(key);continue;}
  if(changed(event)&&prev?.event.path===event.path){prev.changes.push(event);continue;}
  const sample=samples.get(event.path);if(!sample||!(event.pitch>0))continue;
  const voice={event,sample,changes:[]};voices.push(voice);
  if(event.channel!==0||event.static||event.source==="recordedRadio")active.set(key,voice);
 }
 let scheduled=0;
 for(const {event:e,sample,changes} of voices){
  check();
  const finish=Math.min(plan.end,e.endAt??Infinity);if(finish<=plan.start)continue;
  let pitch=e.pitch/100,volume=e.volume,elapsed=e.resumeOffset??0,previous=e.time;
  for(const c of changes){if(c.time>=plan.start)break;elapsed+=(c.time-previous)*pitch;previous=c.time;if(c.flags&128&&c.pitch>0)pitch=c.pitch/100;if(c.flags&64)volume=c.volume;}
  const first=Math.max(e.time,plan.start),at=(first-plan.start)/plan.speed;
  elapsed+=Math.max(0,first-previous)*pitch;
  const buf=sample.buffer,rawLoop=sample.info.loop,loop=rawLoop&&rawLoop[0]>=0&&rawLoop[0]<(rawLoop[1]??buf.duration)&&(rawLoop[1]??buf.duration)<=buf.duration+1/rate?[rawLoop[0],Math.min(rawLoop[1]??buf.duration,buf.duration)]:null;
  if(elapsed>=buf.duration&&!loop)continue;
  if(loop&&elapsed>=loop[1])elapsed=loop[0]+(elapsed-loop[0])%(loop[1]-loop[0]);
  const source=ctx.createBufferSource(),left=ctx.createGain(),right=ctx.createGain(),merge=ctx.createChannelMerger(2);source.buffer=buf;source.playbackRate.value=pitch*plan.speed;
  if(loop){source.loop=true;[source.loopStart,source.loopEnd]=loop;}
  source.connect(left);source.connect(right);left.connect(merge,0,0);right.connect(merge,0,1);
  merge.connect(isMovementEffect(e.path)&&movement?movement.input:isKnifeSwingEffect(e.path)&&detail?detail.knife:isSprayEffect(e.path)&&detail?detail.spray:master);
  let ci=changes.findIndex(c=>c.time>=first);if(ci<0)ci=changes.length;
  const end=Math.min(plan.seconds,(finish-plan.start)/plan.speed);
  // Dynamic positional mixing follows the actual authored clip camera, sampled
  // at output frame cadence. Local-only predicted cues retain recorder identity.
  const gainAt=(t,cam,initial=false)=>{
   const listener=cam?{origin:cam.origin,angles:cam.angles,slot:(e.source==="recordedReload"||e.source==="reconstructedPlantAnimation")?cam.slot:-1}:null;
   const pos=e.static?e.origin:(cam?.positions.get(e.entity)||e.origin);
   const g=stereoGain({...e,volume},listener,pos);
   const method=initial?"setValueAtTime":"linearRampToValueAtTime";
   left.gain[method](effectGain(g[0],sample.info.bits,audio.profile),t);right.gain[method](effectGain(g[1],sample.info.bits,audio.profile),t);
  };
  const n=Math.max(0,Math.min(cameras.length-1,Math.floor(at*plan.fps)));gainAt(at,cameras[n],true);
  // Buffer-source pitch automation uses recorded replay-time changes.
  for(const c of changes.slice(ci)){const t=(c.time-plan.start)/plan.speed;if(t>end)break;if(c.flags&128&&c.pitch>0)source.playbackRate.setValueAtTime(c.pitch/100*plan.speed,t);}
  for(let i=n+1;i<cameras.length;i++){const t=i/plan.fps;if(t>=end)break;while(ci<changes.length&&changes[ci].time<=plan.start+t*plan.speed){if(changes[ci].flags&64)volume=changes[ci].volume;ci++;}gainAt(t,cameras[i]);}
  try{source.start(at,elapsed);source.stop(end);scheduled++;}catch{}
 }
 check();const rendered=await ctx.startRendering();check();
 const pcm=new Float32Array(rendered.length*2),l=rendered.getChannelData(0),r=rendered.getChannelData(1);
 for(let i=0;i<rendered.length;i++){pcm[i*2]=l[i];pcm[i*2+1]=r[i];}
 return {pcm,scheduled,missing:paths.length-samples.size};
}
