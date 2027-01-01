import {preciseClock} from "./replay-time.js";
const FPS=[10,15,20,24,30],SIZES=[480,640,960],SPEEDS=[.25,.5,1,2],MAX_FRAMES=240,MAX_SECONDS=12;
const KEY="cstrike.replay.photo.gif.v1";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function gifFramePlan({start,end,min,max,fps,size,speed,aspect,loop}){
 if(![start,end,min,max,aspect].every(Number.isFinite)||start<min-1e-6||end>max+1e-6||end<=start||aspect<=0||!FPS.includes(fps)||!SIZES.includes(size)||!SPEEDS.includes(speed))throw Error("Set a valid start and end inside this demo.");
 start=Math.max(start,min);end=Math.min(end,max);
 const duration=(end-start)/speed,count=Math.ceil(duration*fps-1e-7);
 if(count<2)throw Error("Select at least two output frames.");
 if(duration>MAX_SECONDS+1e-6||count>MAX_FRAMES)throw Error("Maximum 12 seconds or 240 output frames. Shorten the range or reduce FPS.");
 const width=Math.max(1,Math.round(aspect>=1?size:size*aspect)),height=Math.max(1,Math.round(aspect>=1?size/aspect:size));
 // GIF stores centiseconds. Alternate 6/7cs etc. instead of rounding
 // every individual frame to the same delay (which drifts at 15/24/30fps).
 const frames=Array.from({length:count},(_,i)=>({time:Math.min(end,start+i*speed/fps),delay:10*(Math.round((i+1)*100/fps)-Math.round(i*100/fps))}));
 return {start,end,width,height,fps,speed,loop:!!loop,frames,seconds:frames.reduce((n,f)=>n+f.delay,0)/1000};
}
function createEncoder(plan,signal){
 const worker=new Worker(new URL("./replay-photo-gif-worker.js",import.meta.url),{type:"module"});
 let id=0,pending=null,closed=false;
 function fail(error){if(pending){const p=pending;pending=null;clearTimeout(p.timer);p.reject(error);}}
 function close(){if(closed)return;closed=true;fail(Error("GIF export canceled"));worker.terminate();signal.removeEventListener("abort",close);}
 signal.addEventListener("abort",close,{once:true});
 worker.onmessage=({data:m})=>{if(!pending||m.id!==pending.id)return;const p=pending;pending=null;clearTimeout(p.timer);m.error?p.reject(Error(m.error)):p.resolve(m);};
 worker.onerror=e=>fail(Error(e.message||"GIF encoder failed"));
 function call(kind,args={},transfer=[]){
  if(closed||signal.aborted){for(const item of transfer)item.close?.();return Promise.reject(Error("GIF export canceled"));}
  if(pending)throw Error("GIF encoder is busy");
  const request=++id;
  return new Promise((resolve,reject)=>{
   pending={id:request,resolve,reject,timer:setTimeout(()=>fail(Error("GIF encoder timed out")),30000)};
   try{worker.postMessage({kind,id:request,...args},transfer);}catch(error){for(const item of transfer)item.close?.();fail(error);}
  });
 }
 return {init:()=>call("init",{width:plan.width,height:plan.height,loop:plan.loop}),
  add:(bitmap,delay)=>call("frame",{bitmap,delay},[bitmap]),finish:()=>call("finish"),close};
}
const el=(tag,attrs={},text="")=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);e.textContent=text;return e;};
const button=(id,label,fn)=>{const b=el("button",{id,type:"button"},label);b.onclick=fn;return b;};
export function createPhotoGif(root,{getRange,getAspect,getSpec,getTrackTarget,captureFrames,getFilename,onRange,onNotice,onBusy,onAvailability}){
 let prefs={};try{prefs=JSON.parse(localStorage.getItem(KEY)||"{}")||{};}catch{}
 let start=null,end=null,scope=null,active=false,selected=false,job=null;
 const fields=[];
 const hint=el("small",{class:"photo-gif-hint"},"Scrub the replay, then set the beginning and end. All lens and color settings apply. The selected range is marked on the timeline.");
 root.append(hint);
 const timeRow=(id,label,action)=>{
  const wrap=el("div",{class:"photo-gif-time"}),own=el("label",{for:id},label),input=el("input",{id,type:"number",min:0,step:".001","aria-label":label+" (seconds)"});
  const mark=button(id+"-mark","Set "+label.toLowerCase(),()=>{const r=getRange();if(r){action(r.time);refresh();}});
  own.append(input);wrap.append(own,mark);root.append(wrap);fields.push(input,mark);
  input.onchange=()=>{const r=getRange();if(r&&input.value!==""&&Number.isFinite(Number(input.value)))action(clamp(r.min+Number(input.value),r.min,r.max));input.blur();refresh();};
  return input;
 };
 const inTime=timeRow("photoGifStart","Start",v=>start=v),outTime=timeRow("photoGifEnd","End",v=>end=v);
 const useLoop=button("photoGifUseAB","Use A–B selection",()=>{const r=getRange();if(r?.loop){start=r.loop.a;end=r.loop.b;refresh();}});fields.push(useLoop);root.append(useLoop);
 function select(id,label,values,labels,value){
  const row=el("label",{class:"photo-select"},label),input=el("select",{id,"aria-label":label});
  values.forEach((v,i)=>input.append(el("option",{value:v},labels[i])));input.value=String(values.includes(value)?value:values[0]);row.append(input);root.append(row);fields.push(input);input.onchange=()=>{persist();refresh();};return input;
 }
 const fps=select("photoGifFps","Frame rate",FPS,FPS.map(v=>v+" FPS"),FPS.includes(prefs.fps)?prefs.fps:15);
 const size=select("photoGifSize","Long edge",SIZES,SIZES.map(v=>v+" px"),SIZES.includes(prefs.size)?prefs.size:640);
 const speed=select("photoGifSpeed","Animation speed",SPEEDS,["¼×","½×","1×","2×"],SPEEDS.includes(prefs.speed)?prefs.speed:1);
 const motion=select("photoGifMotion","Camera motion",["fixed","follow"],["Fixed","Follow player"],prefs.motion==="follow"?"follow":"fixed");
 motion.title="Fixed camera or translate with the selected player; holds the last known position if a player is missing from the recorded view.";
 const repeat=el("input",{id:"photoGifLoop",type:"checkbox"}),repeatRow=el("label",{class:"photo-check"},"Loop forever");repeatRow.prepend(repeat);repeat.checked=prefs.loop!==false;repeat.onchange=()=>{persist();refresh();};root.append(repeatRow);fields.push(repeat);
 const detail=el("small",{id:"photoGifDetail",class:"photo-gif-hint",role:"status"}),progress=el("progress",{id:"photoGifProgress",max:1,value:0,hidden:""}),status=el("small",{id:"photoGifStatus",class:"photo-gif-hint",role:"status"}),exportButton=button("photoGifExport","Export GIF",()=>void run()),cancelButton=button("photoGifCancel","Cancel",()=>cancel("GIF export canceled"));
 cancelButton.hidden=true;root.append(detail,exportButton,progress,cancelButton,status);
 function persist(){try{localStorage.setItem(KEY,JSON.stringify({fps:Number(fps.value),size:Number(size.value),speed:Number(speed.value),loop:repeat.checked,motion:motion.value}));}catch{}}
 function plan(){
  const r=getRange();if(!r?.ready)throw Error("Wait until the demo has finished decoding.");
  const p=gifFramePlan({start,end,min:r.min,max:r.max,fps:Number(fps.value),size:Number(size.value),speed:Number(speed.value),aspect:getAspect(),loop:repeat.checked});
  const target=motion.value==="follow"?getTrackTarget():null;if(motion.value==="follow"&&!target)throw Error("Select a player with a recorded position to follow.");return {...p,track:target};
 }
 function refresh(){
  if(!active)return;const r=getRange();if(!r)return;
  if(scope!==r.scope||start===null||end===null){scope=r.scope;start=clamp(r.time,r.min,Math.max(r.min,r.max-3));end=Math.min(r.max,start+3);}
  start=clamp(start,r.min,r.max);end=clamp(end,r.min,r.max);
  for(const [input,value] of [[inTime,start],[outTime,end]]){input.max=String(r.max-r.min);if(document.activeElement!==input||job)input.value=(value-r.min).toFixed(3);}
  for(const input of fields)input.disabled=!!job;
  useLoop.disabled=!!job||!r.loop;
  try{const p=plan();detail.textContent=preciseClock(start-r.min)+" – "+preciseClock(end-r.min)+" · "+p.width+" × "+p.height+" · "+p.frames.length+" frames · "+p.seconds.toFixed(2)+" s";exportButton.disabled=!!job;onAvailability(!job);}
  catch(error){detail.textContent=error.message;exportButton.disabled=true;onAvailability(false);}
  onRange(selected&&end>start?{start,end,min:r.min,max:r.max}:null);
 }
 function cancel(reason="GIF export canceled"){if(!job)return;job.reason=reason;job.controller.abort();status.textContent=reason+"…";}
 async function run(){
  if(job||!active)return;let p,spec;
  try{p=plan();spec=getSpec();if(!spec)throw Error("Photo camera not ready.");}catch(error){status.textContent=error.message;return;}
  const current={controller:new AbortController(),reason:"GIF export canceled"};job=current;const signal=current.controller.signal;
  let encoder;
  onBusy(true);refresh();progress.hidden=false;progress.max=p.frames.length;progress.value=0;cancelButton.hidden=false;status.textContent="Preparing GIF · keep this tab visible";
  try{
   encoder=createEncoder(p,signal);await encoder.init();
   await captureFrames(p,spec,signal,async(bitmap,i)=>{
    const result=await encoder.add(bitmap,p.frames[i].delay);
    if(signal.aborted)throw Error(current.reason);
    progress.value=i+1;status.textContent="Rendering "+(i+1)+" / "+p.frames.length+" · "+(result.bytes/1048576).toFixed(1)+" MiB";
   });
   const result=await encoder.finish();
   if(signal.aborted||!active||job!==current)throw Error(current.reason);
   const url=URL.createObjectURL(new Blob([result.bytes],{type:"image/gif"})),a=el("a",{href:url,download:getFilename(p.start)});
   a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);
   status.textContent="GIF saved · "+p.width+" × "+p.height+" · "+result.frames+" frames · "+(result.bytes.byteLength/1048576).toFixed(1)+" MiB";
   onNotice("GIF exported");
  }catch(error){status.textContent=signal.aborted?current.reason:"GIF export failed · "+String(error.message||error);}
  finally{encoder?.close();if(job===current){job=null;cancelButton.hidden=true;progress.hidden=true;onBusy(false);if(active)refresh();}}
 }
 return {get busy(){return !!job;},get canExport(){return !exportButton.disabled;},run,open(){active=true;refresh();},close(){active=false;selected=false;onRange(null);cancel();},select(v){selected=v;if(active)refresh();},refresh,cancel};
}
