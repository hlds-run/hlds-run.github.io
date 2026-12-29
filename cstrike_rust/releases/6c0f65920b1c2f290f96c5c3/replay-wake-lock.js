// Treat visible DEM playback like video playback. Never fight a power-saving
// decision or keep a paused/background tab awake. No hidden video workaround.
export class ReplayWakeLock{
 constructor({request,visible=()=>true,onStatus=()=>{}}={}){
  this.request=request;this.visible=visible;this.onStatus=onStatus;
  this.playing=false;this.enabled=true;this.sentinel=null;this.pending=false;this.epoch=0;
  this.status="idle";this.publish();
 }
 publish(){this.onStatus(!this.request?"unsupported":!this.enabled?"disabled":this.status);}
 get wanted(){return this.playing&&this.enabled&&this.visible();}
 setPlaying(v){v=!!v;if(v===this.playing)return;this.playing=v;this.sync();}
 setEnabled(v){v=!!v;if(v===this.enabled)return;this.enabled=v;this.sync();}
 sync(){
  if(!this.wanted){++this.epoch;this.release();this.status="idle";this.publish();return;}
  if(!this.request||this.pending||this.sentinel&&!this.sentinel.released)return;
  void this.acquire();
 }
 release(){
  const lock=this.sentinel;this.sentinel=null;
  if(lock&&!lock.released)void Promise.resolve(lock.release()).catch(()=>{});
 }
 async acquire(){
  const epoch=this.epoch;
  this.pending=true;this.status="requesting";this.publish();
  try{
   const lock=await this.request("screen");
   if(epoch!==this.epoch||!this.wanted){
    if(!lock.released)await lock.release();
    return;
   }
   if(lock.released){this.status="released";this.publish();return;}
   this.sentinel=lock;
   lock.addEventListener("release",()=>{
    if(this.sentinel!==lock)return;
    this.sentinel=null;this.status=this.wanted?"released":"idle";this.publish();
    // OS may have released for low battery or power-saving. Retry only
    // on an explicit playback, visibility, fullscreen or user gesture.
   },{once:true});
   this.status="active";this.publish();
  }catch{
   if(epoch===this.epoch&&this.wanted){this.status="blocked";this.publish();}
  }finally{
   this.pending=false;
   // Pause/resume or tab switching while request() was pending: the old
   // sentinel must be released, then acquire a fresh one if wanted.
   if(epoch!==this.epoch&&this.wanted)this.sync();
  }
 }
}
const labels={
 idle:"Screen follows device timeout while paused.",
 disabled:"Screen follows device timeout during playback.",
 requesting:"Requesting screen wake lock…",
 active:"Screen stays on during playback.",
 released:"Device released wake lock. Retry on the next interaction.",
 blocked:"Browser or device did not grant wake lock.",
 unsupported:"Screen Wake Lock is not supported in this browser."
};
export function createReplayWakeLock(root,{doc=document,nav=navigator,win=window}={}){
 const label=doc.createElement("label");label.textContent="Keep screen awake";
 const checkbox=doc.createElement("input");checkbox.id="keepScreenAwake";checkbox.type="checkbox";
 const status=doc.createElement("small");status.id="wakeLockStatus";status.className="layout-note";status.setAttribute("role","status");
 let enabled=true;try{enabled=win.localStorage.getItem("replay-lab:screen-awake")!=="false";}catch{}
 checkbox.checked=enabled;label.append(checkbox);root.append(label,status);
 const controller=new ReplayWakeLock({request:nav.wakeLock?.request?type=>nav.wakeLock.request(type):null,visible:()=>doc.visibilityState==="visible",
  onStatus:state=>{status.dataset.state=state;status.textContent=labels[state];}});
 controller.setEnabled(enabled);
 checkbox.addEventListener("change",()=>{try{win.localStorage.setItem("replay-lab:screen-awake",String(checkbox.checked));}catch{}controller.setEnabled(checkbox.checked);});
 for(const type of ["visibilitychange","fullscreenchange"])doc.addEventListener(type,()=>controller.sync());
 win.addEventListener("pagehide",()=>controller.setPlaying(false));
 win.addEventListener("pageshow",()=>controller.sync());
 // Throttle user-triggered retries; never reacquire on a timer.
 let lastRetry=-Infinity;
 doc.addEventListener("pointerdown",()=>{const t=performance.now();if(controller.wanted&&!controller.sentinel&&!controller.pending&&t-lastRetry>2000){lastRetry=t;controller.sync();}},{passive:true});
 return controller;
}
