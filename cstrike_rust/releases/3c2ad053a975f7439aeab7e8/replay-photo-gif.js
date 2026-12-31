import {preciseClock} from "./replay-time.js";
const FPS=[10,15,20,24,30],SIZES=[480,640,960,1280,1600,1920],SPEEDS=[.25,.5,1,2],MAX_FRAMES=900,MAX_SECONDS=30;
const KEY="cstrike.replay.photo.gif.v1";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function gifFramePlan({start,end,min,max,fps,size,speed,aspect,loop}){
 if(![start,end,min,max,aspect].every(Number.isFinite)||start<min-1e-6||end>max+1e-6||end<=start||aspect<=0||!FPS.includes(fps)||!SIZES.includes(size)||!SPEEDS.includes(speed))throw Error("Set a valid start and end inside this demo.");
 start=Math.max(start,min);end=Math.min(end,max);
 const duration=(end-start)/speed,count=Math.ceil(duration*fps-1e-7);
 if(count<2)throw Error("Select at least two output frames.");
 if(duration>MAX_SECONDS+1e-6||count>MAX_FRAMES)throw Error("Maximum 30 seconds or 900 output frames. Shorten the range or reduce FPS.");
 const width=Math.max(1,Math.round(aspect>=1?size:size*aspect)),height=Math.max(1,Math.round(aspect>=1?size/aspect:size));
 // GIF stores centiseconds. Alternate 6/7cs etc. instead of rounding
 // every individual frame to the same delay (which drifts at 15/24/30fps).
 const frames=Array.from({length:count},(_,i)=>({time:Math.min(end,start+i*speed/fps),delay:10*(Math.round((i+1)*100/fps)-Math.round(i*100/fps))}));
 return {start,end,width,height,fps,speed,loop:!!loop,frames,seconds:frames.reduce((n,f)=>n+f.delay,0)/1000};
}
const wrapAngle=a=>((a+180)%360+360)%360-180;
export function createGifCameraTrack(spec,anchor,rotate=false,bounce=0){
 const base=spec.pose,offset=base.origin.map((v,k)=>v-anchor.origin[k]),yaw=anchor.yaw;
 let target=0,angle=0,velocity=0,lastYaw=yaw,lastOrigin=[...anchor.origin],first=true;
 const strength=clamp(Number(bounce)||0,0,100)/100;
 return (actor,dt)=>{
  if(actor?.origin?.length===3&&actor.origin.every(Number.isFinite))lastOrigin=[...actor.origin];
  if(rotate&&Number.isFinite(actor?.angles?.[1])){
   target+=wrapAngle(actor.angles[1]-lastYaw);lastYaw=actor.angles[1];
  }
  if(!rotate){angle=0;}
  else if(first||strength===0){angle=target;velocity=0;}
  else {
   // Underdamped angular spring, integrated at fixed steps irrespective of
   // export throughput. No discontinuity when angles cross ±180°.
   const omega=18-9*strength,zeta=1-.48*strength;
   const steps=Math.max(1,Math.ceil(dt*240)),step=dt/steps;
   for(let j=0;j<steps;j++){velocity+=(omega*omega*(target-angle)-2*zeta*omega*velocity)*step;angle+=velocity*step;}
  }
  first=false;
  const r=angle*Math.PI/180,c=Math.cos(r),sn=Math.sin(r);
  return {...spec,pose:{...base,origin:[lastOrigin[0]+c*offset[0]-sn*offset[1],lastOrigin[1]+sn*offset[0]+c*offset[1],lastOrigin[2]+offset[2]],angles:[base.angles[0],wrapAngle(base.angles[1]+angle),base.angles[2]]}};
 };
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
 let start=null,end=null,scope=null,active=false,selected=false,job=null,preview=null,anchor=null;
 const fields=[];
 const hint=el("small",{class:"photo-gif-hint"},"Scrub the replay, then set the beginning and end. All lens and color settings apply. The selected range is marked on the timeline.");
 root.append(hint);
 const timeRow=(id,label,action)=>{
  const wrap=el("div",{class:"photo-gif-time"}),own=el("label",{for:id},label),input=el("input",{id,type:"number",min:0,step:".001","aria-label":label+" (seconds)"});
  const mark=button(id+"-mark","Set "+label.toLowerCase(),()=>{const r=getRange();if(r){action(r.time);invalidate();refresh();}});
  own.append(input);wrap.append(own,mark);root.append(wrap);fields.push(input,mark);
  input.onchange=()=>{const r=getRange();if(r&&input.value!==""&&Number.isFinite(Number(input.value)))action(clamp(r.min+Number(input.value),r.min,r.max));input.blur();invalidate();refresh();};
  return input;
 };
 const inTime=timeRow("photoGifStart","Start",v=>start=v),outTime=timeRow("photoGifEnd","End",v=>end=v);
 const useLoop=button("photoGifUseAB","Use A–B selection",()=>{const r=getRange();if(r?.loop){start=r.loop.a;end=r.loop.b;invalidate();refresh();}});fields.push(useLoop);root.append(useLoop);
 function select(id,label,values,labels,value){
  const row=el("label",{class:"photo-select"},label),input=el("select",{id,"aria-label":label});
  values.forEach((v,i)=>input.append(el("option",{value:v},labels[i])));input.value=String(values.includes(value)?value:values[0]);row.append(input);root.append(row);fields.push(input);input.onchange=()=>{invalidate();persist();refresh();};return input;
 }
 const fps=select("photoGifFps","Frame rate",FPS,FPS.map(v=>v+" FPS"),FPS.includes(prefs.fps)?prefs.fps:15);
 const size=select("photoGifSize","Long edge",SIZES,SIZES.map(v=>v+" px"),SIZES.includes(prefs.size)?prefs.size:640);
 const speed=select("photoGifSpeed","Animation speed",SPEEDS,["¼×","½×","1×","2×"],SPEEDS.includes(prefs.speed)?prefs.speed:1);
 const motion=select("photoGifMotion","Camera motion",["fixed","follow","angle"],["Fixed","Follow player","Follow player angle"],prefs.motion);
 motion.title="Follow player angle orbits with the recorded player yaw, retaining the relative composition.";
 const bounceRow=el("label",{class:"photo-slider"}),bounceHeader=el("span",{},"Camera bounce"),bounceValue=el("output"),bounce=el("input",{id:"photoGifBounce",type:"range",min:0,max:100,step:5,"aria-label":"Camera bounce"});
 bounceHeader.append(bounceValue);bounceRow.append(bounceHeader,bounce);root.append(bounceRow);bounce.value=String(clamp(Number(prefs.bounce)||0,0,100));fields.push(bounce);
 bounce.oninput=()=>{invalidate();persist();refresh();};
 const anchorRow=el("div",{class:"photo-gif-anchor"}),anchorButton=button("photoGifAnchor","Anchor current view",()=>{const r=getRange(),target=getTrackTarget();if(r&&target){anchor={...target,time:r.time};invalidate();refresh();}}),anchorHint=el("small",{class:"photo-gif-hint"});
 anchorRow.append(anchorButton,anchorHint);root.append(anchorRow);fields.push(anchorButton);
 const repeat=el("input",{id:"photoGifLoop",type:"checkbox"}),repeatRow=el("label",{class:"photo-check"},"Loop forever");repeatRow.prepend(repeat);repeat.checked=prefs.loop!==false;repeat.onchange=()=>{invalidate();persist();refresh();};root.append(repeatRow);fields.push(repeat);
 const detail=el("small",{id:"photoGifDetail",class:"photo-gif-hint",role:"status"}),progress=el("progress",{id:"photoGifProgress",max:1,value:0,hidden:""}),status=el("small",{id:"photoGifStatus",class:"photo-gif-hint",role:"status"}),exportButton=button("photoGifExport","Export GIF",()=>void run()),previewButton=button("photoGifPreview","Preview GIF",()=>void run(true)),cancelButton=button("photoGifCancel","Cancel",()=>cancel("GIF export canceled"));
 const actions=el("div",{class:"photo-inline"});actions.append(previewButton,exportButton);
 const previewBox=el("div",{class:"photo-gif-preview",hidden:""}),previewImage=el("img",{id:"photoGifPreviewImage",alt:"Rendered GIF preview"}),previewMeta=el("small",{class:"photo-gif-hint"});
 const expanded=el("dialog",{id:"photoGifExpanded","aria-label":"GIF preview"}),largeImage=el("img",{alt:"Rendered GIF preview at larger size"}),largeActions=el("div",{class:"photo-inline"});
 function replayImage(){if(!preview)return;URL.revokeObjectURL(preview.url);preview.url=URL.createObjectURL(preview.blob);previewImage.src=preview.url;if(expanded.open)largeImage.src=preview.url;}
 const replay=button("photoGifReplay","Replay",replayImage),enlarge=button("photoGifEnlarge","Enlarge",()=>{if(preview){largeImage.src=preview.url;expanded.showModal();}});
 largeActions.append(button("photoGifLargeReplay","Replay",replayImage),button("photoGifLargeSave","Download GIF",download),button("photoGifLargeClose","Close",()=>expanded.close()));
 expanded.append(largeImage,largeActions);expanded.addEventListener("keydown",e=>e.stopPropagation());expanded.addEventListener("close",()=>largeImage.removeAttribute("src"));
 const previewActions=el("div",{class:"photo-inline"});previewActions.append(replay,enlarge);previewBox.append(previewImage,previewMeta,previewActions);
 cancelButton.hidden=true;root.append(detail,actions,progress,cancelButton,status,previewBox,expanded);
 function invalidate(){if(!preview)return;if(expanded.open)expanded.close();largeImage.removeAttribute("src");URL.revokeObjectURL(preview.url);preview=null;previewImage.removeAttribute("src");previewBox.hidden=true;exportButton.textContent="Export GIF";status.textContent="Preview needs an update";}
 function download(){if(!preview)return;el("a",{href:preview.url,download:preview.filename}).click();status.textContent=preview.label.replace("GIF ready","GIF saved");onNotice("GIF exported");}
 function persist(){try{localStorage.setItem(KEY,JSON.stringify({fps:Number(fps.value),size:Number(size.value),speed:Number(speed.value),loop:repeat.checked,motion:motion.value,bounce:Number(bounce.value)}));}catch{}}
 function plan(){
  const r=getRange();if(!r?.ready)throw Error("Wait until the demo has finished decoding.");
  const p=gifFramePlan({start,end,min:r.min,max:r.max,fps:Number(fps.value),size:Number(size.value),speed:Number(speed.value),aspect:getAspect(),loop:repeat.checked});
  const target=motion.value!=="fixed"?(anchor||getTrackTarget()):null;
  if(motion.value!=="fixed"&&!target)throw Error("Select a player with a recorded position to follow.");
  if(motion.value==="angle"&&!Number.isFinite(target?.yaw))throw Error("The selected player has no recorded angle.");
  return {...p,track:target,rotate:motion.value==="angle",bounce:Number(bounce.value)};
 }
 function signature(p){const {frames,...options}=p;return JSON.stringify(options);}
 function refresh(){
  if(!active)return;const r=getRange();if(!r)return;
  if(scope!==r.scope||start===null||end===null){scope=r.scope;anchor=null;invalidate();start=clamp(r.time,r.min,Math.max(r.min,r.max-3));end=Math.min(r.max,start+3);}
  start=clamp(start,r.min,r.max);end=clamp(end,r.min,r.max);
  for(const [input,value] of [[inTime,start],[outTime,end]]){input.max=String(r.max-r.min);if(document.activeElement!==input||job)input.value=(value-r.min).toFixed(3);}
  for(const input of fields)input.disabled=!!job;
  useLoop.disabled=!!job||!r.loop;
  bounceRow.hidden=motion.value!=="angle";bounceValue.textContent=bounce.value==="0"?"Locked":bounce.value+"%";
  anchorRow.hidden=motion.value==="fixed";anchorButton.disabled=!!job||!getTrackTarget();
  anchorHint.textContent=anchor?"Anchored at "+preciseClock(anchor.time-r.min)+" · player "+anchor.slot:"Uses the current playhead and selected player. Anchor before scrubbing.";
  previewButton.disabled=!!job;
  try{const p=plan();if(preview&&preview.key!==signature(p))invalidate();detail.textContent=preciseClock(start-r.min)+" – "+preciseClock(end-r.min)+" · "+p.width+" × "+p.height+" · "+p.frames.length+" frames · "+p.seconds.toFixed(2)+" s · max "+Math.min(MAX_SECONDS,MAX_FRAMES/p.fps)+" s output";exportButton.disabled=!!job;onAvailability(!job);}
  catch(error){detail.textContent=error.message;exportButton.disabled=true;previewButton.disabled=true;onAvailability(false);}
  onRange(selected&&end>start?{start,end,min:r.min,max:r.max}:null);
 }
 function cancel(reason="GIF export canceled"){if(!job)return;job.reason=reason;job.controller.abort();status.textContent=reason+"…";}
 async function run(previewOnly=false){
  if(job||!active)return;if(preview&&!previewOnly){download();return;}invalidate();let p,spec;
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
   const blob=new Blob([result.bytes],{type:"image/gif"}),url=URL.createObjectURL(blob);
   const label="GIF ready · "+p.width+" × "+p.height+" · "+result.frames+" frames · "+(result.bytes.byteLength/1048576).toFixed(1)+" MiB";
   preview={url,blob,key:signature(p),filename:getFilename(p.start),label};
   previewImage.src=url;previewBox.hidden=false;previewMeta.textContent=label;exportButton.textContent="Download GIF";
   status.textContent=label;onNotice("GIF preview ready");
   if(!previewOnly)download();else previewBox.scrollIntoView({block:"nearest"});

  }catch(error){status.textContent=signal.aborted?current.reason:"GIF export failed · "+String(error.message||error);}
  finally{encoder?.close();if(job===current){job=null;cancelButton.hidden=true;progress.hidden=true;onBusy(false);if(active)refresh();}}
 }
 return {get busy(){return !!job;},get canExport(){return !exportButton.disabled;},run,open(){active=true;refresh();},close(){active=false;selected=false;onRange(null);cancel();invalidate();},select(v){selected=v;if(active)refresh();},refresh,cancel,invalidate, get hasPreview(){return !!preview;}};
}
