import {renderClipAudio,clipAudioEvents} from "./replay-photo-audio.js";
import {sampleCameraPath} from "./replay-photo-keyframes.js";
import {createGifCameraTrack} from "./replay-photo-gif.js";
import {createPhotoMode} from "./replay-photo-mode.js";
import {FastcupAdrIndex,adrText,adrTitle} from "./replay-fastcup-adr.js";
import {attachReplayPerformance} from "./replay-performance.js";
import {attachRotationFullscreen} from "./replay-rotation-fullscreen.js";
import {createReviewMoments} from "./replay-review-moments.js";
import {eventReport,reviewFile,downloadReview} from "./replay-review-export.js";
import {createReplayWakeLock} from "./replay-wake-lock.js";
import {shortcutKey} from "./replay-shortcuts.js";
import {createJumpInspector} from "./replay-jump-inspector.js";
import {createMapMeasurement} from "./replay-measurement.js";
import {createTechniqueTimeline,movementTechniqueMap} from "./replay-movement-techniques.js";
import {createMovementTelemetry} from "./replay-movement.js";
import {POSE_HISTORY_MS,PLAYER_TRAIL_MS,attachReviewGeometryControls,drawReviewGeometry,trailPoseHistory} from "./replay-review-geometry.js";
import {createReplayContextMenu} from "./replay-context-menu.js";
import {createAimTelemetry,AIM_TELEMETRY_MS} from "./replay-aim-telemetry.js";
import {createVisibilityHistory} from "./replay-visibility-history.js";
import {createReplayBookmarks,recordingKey} from "./replay-bookmarks.js";
import {createSoundEvidence} from "./replay-sound-evidence.js";
import {ReviewLoop,attachReviewLoopUi} from "./replay-review-loop.js";
import {installReplayLayout} from "./replay-layout.js";
import {drawHltvRecoilEstimate} from "./replay-hltv-recoil-overlay.js";
import {attachMapViewport} from "./replay-map-viewport.js";
import {createViewportZoom} from "./replay-viewport-zoom.js";
import {SoundEspIndex,drawSoundEsp} from "./replay-sound-esp.js";
import {aimHistoryLength,AIM_HISTORY_DEFAULT,drawAimHistory,clearAimHistoryData} from "./replay-aim-history.js";
import {preciseClock,speedLabel} from "./replay-time.js";
import {SoundRadarIndex} from "./replay-sound-radar.js";
import {createDemoMetadata} from "./replay-demo-metadata.js";
import {createFreeCamera} from "./replay-free-camera.js";
import {createReplayMessages,createChatHistory} from "./replay-messages.js";
import {createPovAnalysis} from "./replay-pov-analysis.js";
import {createPlayerActions} from "./replay-player-actions.js";
import {updateRecordedSettings} from "./replay-recorded-settings.js";
import {installReplayControls,setControl,renderPlayerDetails,renderFollowDetails,appendKillWeapon,weaponGlyph,replayHeaderMode,roundOutcomeGlyph,roundOutcomeTitle,TimelineZoom,createRoundPreview} from "./replay-ui.js";
import {DirectorTimeline} from "./replay-director.js";
import {examples,fetchPinned,fetchExampleDemo,mergeExampleWads,readExampleLink,examplePositionUrl} from "./replay-examples.js";
import { ProtocolInspector } from "./replay-inspector.js";
import { ReplayAudio, withPlantKeypadSounds, importHdEffectPack, loadHdEffectPack, saveHdEffectPack } from "./replay-audio.js";
import { ReplayRadar, radarActors, radarDisplay, radarRoundBoundaries, radarRoundCutoff, RadarFovIndex, observedRadarFov } from "./replay-radar.js";
import {MAX_DEM_BYTES,DEM_INACTIVITY_MS,DEM_LIMIT_LABEL,readableMiB} from "./replay-upload.js";
import {drawActionProgress,drawFlash,drawXray,drawGrenadeTrails,xrayAimFocusEnabled} from "./replay-overlays.js";
import {
  HudTimeline,
  xrayDamagePulses,
  bombPlantMarkers,
  buildBombTimeline,
  bombDisplayAt,
  plantViewPose,
  replayTimelineSegments,
  roundEventSummary,
  eventIndex,
  latestEvent,
  drawClassicAim,
  assignObserverKeys,
  progressAt,
  equipmentAt,
  loadScopeSprite,
  localVisualAt,
  localNightVisionLight,
  localPredictionPose,
  recordedCameraPlayer,
  resolveHltvFollow,
  knifeCueIndex,
  knifeViewEvent,
} from "./replay-hud.js";
const $ = (id) => document.getElementById(id),
  canvas = $("canvas");
installReplayControls();
let photoMode=null,gifCapture=null,gifFramePending=null,gifFrameSerial=0,photoPathEnd=null,photoRecordingKey=null;
function receiveGifFrame(m){
 const p=gifFramePending;if(!p||p.id!==m.request)return;
 gifFramePending=null;clearTimeout(p.timer);p.signal.removeEventListener("abort",p.abort);
 m.error?p.reject(Error(m.error)):p.resolve(m.frame);
}
function decodeGifFrame(t,signal){
 if(signal.aborted||!worker)return Promise.reject(Error("GIF export canceled"));
 return new Promise((resolve,reject)=>{
  const id=++gifFrameSerial;
  const abort=()=>receiveGifFrame({request:id,error:"GIF export canceled"});
  gifFramePending={id,resolve,reject,signal,abort,timer:setTimeout(()=>receiveGifFrame({request:id,error:"GIF frame decoding timed out"}),30000)};
  signal.addEventListener("abort",abort,{once:true});
  try{worker.postMessage({kind:"photoFrame",time:t,request:id});}catch(error){receiveGifFrame({request:id,error:String(error.message||error)});}
 });
}
function photoGifRange(){
 if(!meta)return null;
 return {scope:mapBytes,recording:photoRecordingKey,min:meta.start,max:meta.end,time,ready:!previewActive,loop:reviewLoop.valid?{a:reviewLoop.a,b:reviewLoop.b}:null};
}
function showPhotoGifRange(range){
 const rail=$("timelineRail");let bar=$("photoGifRange");
 if(!range){if(bar)bar.hidden=true;return;}
 if(!bar){bar=document.createElement("div");bar.id="photoGifRange";bar.setAttribute("aria-hidden","true");rail.append(bar);}
 const duration=range.max-range.min;if(!(duration>0)){bar.hidden=true;return;}
 bar.style.left=(100*(range.start-range.min)/duration)+"%";bar.style.width=(100*(range.end-range.start)/duration)+"%";bar.hidden=false;
}
async function capturePhotoGifFrames(plan,spec,signal,onFrame){
 const instance=view3d,gen=generation,map=mapBytes;
 if(!instance||!mode3d||!photoMode?.active||!meta||previewActive||gifCapture)throw Error("3D photo capture is not available.");
 const task={instance};gifCapture=task;cancelScheduledDraws();
 const valid=()=>!signal.aborted&&!document.hidden&&mode3d&&photoMode?.active&&view3d===instance&&generation===gen&&mapBytes===map;
 const check=()=>{if(!valid())throw Error("GIF export canceled");};
 const abort=()=>instance.cancelPhoto();
 signal.addEventListener("abort",abort,{once:true});
 try {
  check();instance.cancelPhoto();
  // Exclusive renderer lease. Wait for the previous preview and any model
  // uploads, then decode independently of the visible replay playhead.
  while(drawing3d===instance||modelLoading){check();await new Promise(r=>setTimeout(r,20));}
  const size={width:plan.width,height:plan.height};let captureSpec=spec;
  const cameraTrack=plan.track?createGifCameraTrack(spec,plan.track,plan.rotate,plan.bounce):null;
  const cameras=[],soundEntities=plan.includeAudio?new Set(clipAudioEvents(audio,plan).map(e=>e.entity)):null;
  // A translation-only track preserves lens angle and photo composition
  // relative to the selected player's position when export was requested.
  // Missing network/PVS samples hold the last known camera position.
  for(let i=0;i<plan.frames.length;i++){
   check();const snapshot=await decodeGifFrame(plan.frames[i].time,signal);check();
   await instance.loadModels(snapshot.players||[],snapshot.entities||[],valid,snapshot.effects||[],snapshot.corpses||[]);
   check();
   if(plan.track){
    const actor=snapshot.players?.find(p=>p.slot===plan.track.slot);
    captureSpec=cameraTrack(actor,1/plan.fps);
   }
   if(plan.path)captureSpec=sampleCameraPath(spec,plan.path,plan.frames[i].time,{lensOnly:plan.motion==="first"});
   const first=plan.motion==="first",slot=first?plan.firstSlot:0;
   let sourceFrame=snapshot;const hudState=timeline.at(snapshot.time);
   if(first){
    const chosen=followTarget(snapshot,slot,false);if(!chosen)throw Error("Selected player has no recorded view at "+preciseClock(snapshot.time-meta.start));
    const prediction=meta?.hltv===false&&chosen.pov&&chosen.slot===meta.localSlot?localPredictionPose(snapshot.pov,latestEvent(localPredictionIndex,chosen.slot,snapshot.time),snapshot.time):null;
    const planting=plantViewPose(bombIndex,hudState,{...snapshot,pov:prediction?.pov??snapshot.pov},chosen,false);
    sourceFrame={...snapshot,players:planting.players,pov:planting.pov};
   }
   const renderFrame={...sourceFrame,matchMapCrc,replayEstimatedDecals,replayGazeTeams:hudState.teams,replayBob,replayPunch,directorCamera:first?null:captureSpec.pose};
   const result=await instance.renderPhoto(renderFrame,slot,{...captureSpec,firstPerson:first},size);
   if(soundEntities){const camera=result.camera??captureSpec.pose;cameras.push({origin:[...camera.origin],angles:[...camera.angles],slot:first?(recordedCameraPlayer(snapshot.pov)||slot):plan.track?.slot??snapshot.pov?.slot??-1,positions:new Map([...(snapshot.entities||[]),...(snapshot.players||[])].filter(e=>soundEntities.has(e.slot)&&e.origin).map(e=>[e.slot,e.origin]))});}
   if(!valid()){result.bitmap?.close();check();}
   // The encoder takes ownership of the bitmap; never accumulate uncompressed frames.
   if(!result.bitmap)throw Error("No rendered GIF frame");
   await onFrame(result.bitmap,i);
  }
  check();return cameras;
 }finally{
  signal.removeEventListener("abort",abort);
  if(gifCapture===task){gifCapture=null;if(view3d===instance){submittedSize=null;renderSize=null;schedule3d();}}
 }
}
const viewportZoom=createViewportZoom($("view3d"),$("viewportZoom"),()=>schedule3d(),()=>mode3d&&!!frame&&!photoMode?.active&&!inspector.open&&$("shortcutHelp").hidden&&$("scoreboard").hidden&&$("chatHistory").hidden&&!replayContextMenu?.open);
const freeCamera=createFreeCamera($("view3d"),$("freeCameraPad"),()=>{updateAudioListener();schedule3d();},()=>photoMode?.active||inspector.open||!$("shortcutHelp").hidden||!$("scoreboard").hidden||!$("chatHistory").hidden||!!replayContextMenu?.open);
const cameraModeLabels={"in-eye":"First-person",chase:"Chase camera",free:"Free camera"};
function cameraMode(){return freeCamera.active?"free":chase?"chase":"in-eye";}
function wantsPlayerTrail(){return playerTrailEnabled&&mode3d&&chase&&!freeCamera.active&&!directorView&&hudMode!=="clean";}
function wantsPoseHistory(){return wantsPlayerTrail()||mode3d&&replayLayout?.profile==="review"&&!!geometry?.state().history&&hudMode!=="clean";}
function canChase(){
  const target=followTarget(frame,selected,true);
  return !!target&&Array.isArray(target.origin)&&target.origin.length===3&&target.origin.every(Number.isFinite)&&Array.isArray(target.angles)&&target.angles.length===3&&target.angles.every(Number.isFinite);
}
function nextCameraMode(){
  const current=cameraMode();
  // A local POV may contain only the refdef, not its own world entity.
  // Never substitute a different player or invent the missing chase pose.
  return current==="free"?"in-eye":current==="chase"||!canChase()?"free":"chase";
}
function syncCameraControl(){
  const current=cameraMode(),next=nextCameraMode(),button=$("chase"),viewer=$("viewer");
  const label="Camera: "+cameraModeLabels[current]+" · Next: "+cameraModeLabels[next];
  setControl(button,"camera",label,"C");
  if(button.disabled!==!frame)button.disabled=!frame;
  const pressed=String(current==="chase");
  if(button.getAttribute("aria-pressed")!==pressed)button.setAttribute("aria-pressed",pressed);
  if(viewer.dataset.cameraMode!==current)viewer.dataset.cameraMode=current;
  if(viewer.dataset.nextCameraMode!==next)viewer.dataset.nextCameraMode=next;
}
function freeCameraUi(){
  const active=freeCamera.active;
  $("viewer").dataset.freeCamera=String(active);
  $("freeCameraToggle").setAttribute("aria-pressed",String(active));
  $("freeCameraHint").hidden=$("freeCameraPad").hidden=!active;measurement?.sync();
}
function leaveFreeCamera(){
  if(!freeCamera.active)return;
  freeCamera.stop();freeCameraUi();applyHudMode();syncCameraControl();
}
function setManualCamera(mode){
  if(!mode3d||!frame)return;
  if(photoMode?.active)photoMode.close();
  if(mode==="chase"&&!canChase())mode="free";
  if(mode==="free"){
    if(freeCamera.active)return;
    let rendered=null;try{rendered=JSON.parse($("view3d").dataset.cameraPose||"null");}catch{}
    const target=observedTarget(frame,selected,chase);
    if(!freeCamera.start(rendered,target)){shortcutNotice("No camera pose available");return;}
    setDirectorEnabled(false);chase=false;
    freeCameraUi();applyHudMode();
  }else{
    leaveFreeCamera();setDirectorEnabled(false);chase=mode==="chase";
  }
  syncCameraControl();reviewDataRetry="";if(meta&&wantsPlayerTrail()){urgentFrame=true;request();}updateHUD();updateAudioListener();draw();
  shortcutNotice(cameraModeLabels[cameraMode()]);
}
function cycleCamera(){setManualCamera(nextCameraMode());}
function toggleFreeCamera(){setManualCamera(freeCamera.active?"in-eye":"free");}
const timelineZoom = new TimelineZoom($("timelineViewport"),$("timelineContent"),$("timelineZoomInfo"),$("timelineZoomLabel"),$("timelineZoomReset"),$("timelineRail"),$("seek"));
const techniqueTimeline=createTechniqueTimeline({legend:$("movementTechniqueLegend"),markers:$("markers"),onSeek:t=>{stop();seek(t);}});
const roundPreview=createRoundPreview({rail:$("timelineRail"),viewport:$("timelineViewport"),popup:$("roundPreview"),zoom:timelineZoom,formatTime:t=>clock(t-(meta?.start??0)),onSeek:t=>{stop();seek(t);}});
const radar = new ReplayRadar();
const mapNavigator=attachMapViewport(canvas,$("mapViewportControls"),{
 enabled:()=>!mode3d&&!canvas.hidden&&!!frame&&!inspector.open&&$("scoreboard").hidden&&$("shortcutHelp").hidden&&$("chatHistory").hidden&&!replayContextMenu?.open,
 onChange:()=>{if(!mode3d)draw();},
 onSelect:slot=>choosePlayer(slot),
 hitPlayer:(x,y)=>radar.hitPlayer(canvas,x,y),
});
let customFirstPersonFov=null;
let rotationFullscreen=null,wakeLock=null,replayLayout=null,replayContextMenu=null, xrayNamesEnabled=true;
let measurement=null;
let performancePanel=null,demoInputBytes=null,hiddenPlayIntent=false,fastcupAdr=null;
const reviewLoop=new ReviewLoop();let reviewLoopUi=null,bookmarks=null,reviewMoments=null,soundEvidence=null,aimTelemetry=null,visibilityHistory=null,geometry=null,movement=null,jumpInspector=null,reviewDataRetry="",movementRetry="",jumpRetry="";
function markReviewLoop(edge){
  if(!meta)return;stop();reviewLoop.enabled=false;if(!reviewLoop.setEdge(edge,time))return;reviewLoopUi.refresh();
  const stamp=preciseClock(time-meta.start),label=edge.toUpperCase()+" set · "+stamp;
  if(reviewLoop.valid)shortcutNotice(label+" · Shift+L to repeat",3200);
  else if(reviewLoop.a===null)shortcutNotice(label+" · Seek earlier, Set A: Shift+I",3200);
  else if(reviewLoop.b===null)shortcutNotice(label+" · Seek to end, Set B: Shift+O",3200);
  else shortcutNotice("B must be after A · Set B with Shift+O",3200);
}
function toggleReviewLoop(){
  if(!reviewLoop.valid){shortcutNotice("Set A (Shift+I) and B (Shift+O) first",3200);return;}
  const enabled=reviewLoop.toggle();reviewLoopUi.refresh();if(enabled&&!reviewLoop.contains(time))seek(reviewLoop.a);
  shortcutNotice(enabled?(playing?"A–B repeat on · Shift+L to stop":"A–B repeat on · Space to play · Shift+L to stop"):"A–B repeat off · Shift+L to enable",3200);
}
function clearReviewLoop(){reviewLoop.clear();reviewLoopUi.refresh();shortcutNotice("A–B cleared");}
let soundEspEnabled=false,soundEspReceipts=[],soundEspIndex=null;
let radarRoundStarts=[],lastVisibleRadar="auto",soundRadar=new SoundRadarIndex(),radarFovIndex=new RadarFovIndex();
const chatHistory=createChatHistory($("chatHistory"),$("chatHistoryToggle"),{
  formatTime:t=>preciseClock(t-(meta?.start??0)),bounds:()=>meta,
  onSeek:t=>{stop();seek(t);},
  onOpen:()=>{freeCamera.cancelInputs();cancelFrameStep();showRecordedMessages();fullscreenControlsAwake();},
});
const recordedMessages=createReplayMessages($("recordedChat"),$("recordedHudText"),chatHistory);
for(const id of ["chatHistoryToggle","chatHistoryClose"])$(id).addEventListener("click",()=>showRecordedMessages());
function showRecordedMessages(){recordedMessages.draw(time,{chat:$("chatMessagesToggle").checked&&$("viewer").dataset.hudMode!=="clean",hud:$("hudMessagesToggle").checked&&$("viewer").dataset.hudMode!=="clean"});}
// Match the compact layout and touch-first devices, independent of pixel density.
const compactRadarLayout = matchMedia("(max-width: 700px), (max-width: 1000px) and (max-height: 480px), (pointer: coarse)");
const inspector = new ProtocolInspector((message)=>worker?.postMessage(message),(at)=>{stop();seek(at);},()=>time);
const audio = new ReplayAudio((s) => {
  const toggle = $("soundToggle"),
    label = $("soundStatus");
  setControl(toggle, s.enabled ? "sound" : "mute", s.enabled ? "Sound on" : "Sound off", "M");
  toggle.setAttribute("aria-pressed", String(s.enabled));
  const rate=s.outputSampleRate?Math.round(s.outputSampleRate/100)/10+" kHz output":"";
  const sourceRates=[...new Set((s.sourceFormats||[]).map(f=>Math.round(f.rate/100)/10))].join(" / ");
  label.textContent = s.events
    ? (s.effectiveAvailable??s.available).toLocaleString()+" scheduled effects · "+s.loaded+" loaded"+
      (s.failed?" · "+s.failed+" missing":"")+(sourceRates?" · source "+sourceRates+" kHz":"")+(rate?" · "+rate:"")
    : "No recorded effects";
  label.title=(s.sourceFormats||[]).map(f=>f.count+" "+(f.source==="localHD"?"local HD":"stock")+" samples: "+f.rate+" Hz, "+f.bits+" bit, "+f.channels+" channel(s)").join("\n")+(s.reconstructedKeypad?"\n"+s.reconstructedKeypad+" C4 keypad cues reconstructed from recorded plant animation":"");
  label.dataset.radioEnabled=String(s.radioEnabled??true);label.dataset.announcementsEnabled=String(s.announcementsEnabled??true);
  label.dataset.profile=s.profile||"enhanced";label.dataset.outputRate=String(s.outputSampleRate||0);
  label.dataset.events = String(s.events);
  label.dataset.reconstructedKeypad = String(s.reconstructedKeypad??0);
  label.dataset.available = String(s.available);
  label.dataset.started = String(s.started);
  label.dataset.active = String(s.active);
  label.dataset.hdMode=String(s.hdMode);label.dataset.hdPackFiles=String(s.hdPackFiles||0);
  label.dataset.hdMatching=String(s.hdMatching||0);
  label.dataset.hdLoaded=String((s.sourceFormats||[]).filter(f=>f.source==="localHD").reduce((n,f)=>n+f.count,0));
  if(s.hdMode&&s.events){
    const detail=" · "+(s.hdMatching||0)+" matching HD files"+(s.hdFailed?" · "+s.hdFailed+" fallback":"");
    label.textContent+=detail;
  }
});
const assetRoot =
  "https://raw.githubusercontent.com/hlds-run/goldsrc-builds/web-assets-v1/stock-assets/v1/";
let keySlots=new Map(), currentRows=[], scoreboardAllRows=[], scoreboardHeld=false, scoreboardPinned=false, scoreboardSignature="", scoreboardTab="match", scoreboardState=null, xrayEnabled=false, grenadeTrailsEnabled=true, playerTrailEnabled=false;
let exampleFetch=null, examplePlan=null, exampleSky=null;
let director=new DirectorTimeline(),directorEnabled=false,directorRate=false,directorView=null,lastDirectorScale=1,manualChase=false,directorTouched=false;
const playerActions=createPlayerActions(),povAnalysis=createPovAnalysis(),demoMetadata=createDemoMetadata();
let recordedSettingsEvidence=null;
let worker,
  generation = 0,
  meta,
  events = [],
  effectAssets = [],
  sprayInventory = {count:0,hashes:[]},
  sprayArchiveBytes = null,
  manualSprays = new Map(),
  sprayRosterSignature = "",

  timeline = new HudTimeline(),
  bombIndex={phases:[],actions:[]},
  clientIndex = new Map(),
  localPredictionIndex = new Map(),
  knifeIndex = new Map(),
  rosterSignature = "",
  feedSignature = "",
  playerSignature = "",
  hudMode = "broadcast",
  scopeStyle = "vector",
  replayGazeBeams = false,
  replayBob = false,
  replayFlash = true,
  replayPunch = true,
  hltvRecoilEstimateEnabled = false,
  hltvRecoilRetry = "",
  replayNoSpread = false,
  aimHistoryEnabled = false,
  aimHistoryMs = AIM_HISTORY_DEFAULT,
  aimHistoryRetry = "",
  replayEstimatedDecals = true,
  radarSize = "auto",
  rosterMode = "full",
  fpsLimit = 0,
  lastRenderedAt = 0,
  lastRequestedAt = -Infinity,
  lastClockUpdate = -Infinity,
  frame,
  polys = [],
  manualMap = false,
  selected = 0,
  time = 0,
  playing = false,
  audioWarming=false,
  audioWarmGeneration=0,
  previewActive = false,
  previewBuffering = false,
  speed = 1,
  pending = false,
  req = 0,
  drawnReq = 0,
  requestedTime = NaN,
  urgentFrame = false,
  playbackTick = null,
  last = 0,
  timer;
// Intentional taps are distinct; held-key repeats are generated only when
// the previous stored snapshot has actually been presented.
let stepKey=null,stepDirection=0,stepAfter=0,stepHoldAt=0,stepRaf=null,stepEpoch=0;
const stepTaps=[];
function releaseFrameStep(key=null){
  if(key!==null&&key!==stepKey)return;
  stepKey=null;stepDirection=0;
}
function cancelFrameStep(){
  releaseFrameStep();stepTaps.length=0;stepEpoch++;
  if(stepRaf!==null){cancelAnimationFrame(stepRaf);stepRaf=null;}
}
function pumpFrameStep(now){
  stepRaf=null;
  if(document.hidden||!meta||playing||(!stepTaps.length&&!stepDirection))return;
  // Never enqueue OS autorepeats, parallel decodes or unpresented snapshots.
  if(!pending&&!drawing3d&&!drawScheduled&&draw2dRaf===null){
    const tap=stepTaps.shift();
    const direction=tap?.direction||(now>=stepAfter?stepDirection:0);
    if(direction){
      const heldDelta=tap?null:Math.max(.001,(now-stepHoldAt)/1000);
      if(!tap)stepHoldAt=now;
      pending=true;
      urgentFrame=false;
      worker.postMessage({kind:"step",time,direction,rate:tap?.rate??speed,heldDelta,request:++req,epoch:stepEpoch,start:meta.start,end:meta.end,measure:performancePanel?.enabled===true,...aimHistoryRequest()});
    }
  }
  scheduleFrameStep();
}
function scheduleFrameStep(){
  if(!document.hidden&&stepRaf===null&&(stepTaps.length||stepDirection))stepRaf=requestAnimationFrame(pumpFrameStep);
}
function startFrameStep(key,direction){
  if(!meta||stepKey===key)return;
  if(playing||previewBuffering)stop();
  stepKey=key;stepDirection=direction;stepHoldAt=stepAfter=performance.now()+200;
  // A real press is retained even if the decoder or GPU is currently busy.
  stepTaps.push({direction,rate:speed});
  shortcutNotice((direction<0?"Backward":"Forward")+" · "+speedLabel(speed));
  scheduleFrameStep();
}
let mapBytes,
  mapWad,
  mapSky,
  mapManifest,
  mapAsset,
  matchMapCrc = false,
  mode3d = false,
  chase = false,
  view3d,
  viewRequest = 0,
  preparing3d = false,
  modelLoading = false,
  drawing3d = null,
  renderDirty = false,
  drawScheduled = false,
  draw3dRaf = null,
  draw3dTimer = null,
  draw2dRaf = null,
  lastModelScanSnapshot = null,
  submittedFrame = null,
  renderSize = null,
  renderScaleDpr = 0,
  submittedSize = null;
function updateSprayControls(){
  const slot=Number($("sprayPlayer").value);
  const ready=!!view3d&&matchMapCrc;
  $("sprayArchive").disabled=!ready||!sprayInventory.hashes.length;
  $("sprayWad").disabled=!ready||!(slot>=1&&slot<=32);
  $("sprayClear").disabled=!ready||!manualSprays.has(slot);
}
function updateSprayRoster(rows){
  const signature=JSON.stringify(rows.map(p=>[p.slot,p.name]));
  if(signature!==sprayRosterSignature){
    sprayRosterSignature=signature;
    const select=$("sprayPlayer"),old=select.value;
    select.replaceChildren(new Option("Select slot",""));
    for(const p of rows)if(p.slot>=1&&p.slot<=32)select.add(new Option(p.slot+" · "+(p.name||"Player"),String(p.slot)));
    if(rows.some(p=>String(p.slot)===old))select.value=old;
  }
  updateSprayControls();
}
function spraySummary(){
  const {count,hashes}=sprayInventory;
  return count.toLocaleString()+" recorded spray placements · "+hashes.length+" original logo digests";
}
async function reapplyLocalSprays(instance){
  if(view3d!==instance)return;
  if(sprayArchiveBytes&&sprayInventory.hashes.length){
    const res=await instance.importSprayArchive(sprayArchiveBytes,sprayInventory.hashes);
    if(view3d===instance)$("sprayStatus").textContent=spraySummary()+" · recovered "+res.matched+"/"+res.requested;
  }
  for(const [slot,bytes] of manualSprays){
    if(view3d!==instance)return;
    await instance.importSprayWad(slot,bytes);
  }
}
// HD textures are a display-only resource layer. Retain the current renderer,
 // replay clock, camera and all original GPU materials across the toggle.
let hdLocalFile=null,hdSession=null;
function updateHDControls(){
  $("hdTextures").disabled=!view3d||!matchMapCrc;
  $("hdTextureClear").disabled=!hdLocalFile;
}
function hdText(value,mode){
  $("hdTexturesStatus").textContent=value;
  $("view3d").dataset.hdTextures=mode;
}
function cancelHD(){
  hdSession?.abort();hdSession=null;
}
async function setHDMode(){
  const target=view3d;
  cancelHD();
  if(!target||!matchMapCrc){hdText("Open a checksum-matching map in 3D.","original");return;}
  const controller=new AbortController();hdSession=controller;
  const active=()=>view3d===target&&hdSession===controller&&!controller.signal.aborted;
  try{
    // Commands are ordered in both main and worker transports; a preceding
    // canceled upload cannot survive the restore.
    await target.restoreHD();
    if(!active())return;
    if($("hdTextures").value!=="hd"){hdText(hdLocalFile?"Original · local pack selected.":"Original textures.","original");draw();return;}
    hdText("Loading HD textures…","loading");draw();
    const result=await target.loadHD({
      file:hdLocalFile,signal:controller.signal,active,
      progress:({phase,loaded,total})=>{
        if(!active())return;
        if(phase==="download")hdText("Downloading HD pack · "+Math.round(loaded/total*100)+"%","loading");
        else {hdText("Applying HD textures · "+loaded+"/"+total,"loading");if(loaded%8===0)draw();}
      }
    });
    if(!active())return;
    hdText("HD · "+result.textures+" textures"+(result.sky?" + sky":"")+" · "+result.model+(result.local?" (local)":""),
      "hd");draw();
  }catch(error){
    if(!active())return;
    // A bad or incomplete pack can never leave a mixed replacement layer.
    try{await target.restoreHD();}catch{}
    if(!active())return;
    $("hdTextures").value="original";
    hdText("Original · "+String(error.message||error),"unavailable");draw();
  }
}
$("hdTextures").onchange=()=>void setHDMode();
$("hdTextureFile").onchange=e=>{
  const file=e.target.files[0];e.target.value="";
  if(!file)return;
  hdLocalFile=file;updateHDControls();$("hdTextures").value="hd";
  if(view3d&&matchMapCrc){void setHDMode();}
  else hdText("Local pack selected. Open a checksum-matching map in 3D.","original");
};
$("hdTextureClear").onclick=()=>{
  hdLocalFile=null;updateHDControls();
  if(view3d&&matchMapCrc){$("hdTextures").value="hd";void setHDMode();}
  else hdText("Open a checksum-matching map in 3D.","original");
};
function dispose3d() {
  photoMode?.syncAvailable(false);
  cancelHD();cancelScheduledDraws();lastModelScanSnapshot=null;
  try {
    view3d?.free();
  } catch {}
  view3d = null;
  drawing3d = null;
  renderDirty = false;
  submittedFrame = renderSize = submittedSize = null;
  delete $("view3d").dataset.renderedModels;
  delete $("view3d").dataset.replayFrameTime;
  delete $("view3d").dataset.viewAnimation;
  delete $("view3d").dataset.viewAnimationSource;
  delete $("view3d").dataset.viewAnimationEventTime;
  delete $("view3d").dataset.cameraPose;
  delete $("view3d").dataset.samples;
  delete $("view3d").dataset.renderWidth;
  delete $("view3d").dataset.renderHeight;
  delete $("view3d").dataset.backend;
  delete $("view3d").dataset.thread;
  delete $("view3d").dataset.renderMs;
  $("cameraInfo").textContent = "";
  modelLoading = false;
  updateSprayControls();updateHDControls();
  hdText("Open a checksum-matching map in 3D.","original");
  const old = $("canvas3d");
  old.replaceWith(old.cloneNode(false));
}
function reset3d() {
  viewportZoom.reset(false);
  leaveFreeCamera();$("freeCameraToggle").hidden=true;
  viewRequest++;
  mode3d = false;
  preparing3d = false;
  modelLoading = false;
  dispose3d();
  $("view3d").hidden = true;
  $("canvas").hidden = false;
  $("view2").setAttribute("aria-pressed", "true");
  $("view3").setAttribute("aria-pressed", "false");
  $("view3").disabled = true;
  $("chase").hidden = true;
  $("xrayToggle").hidden=true;
  $("aimReviewControls").hidden=true;
  $("lighting").hidden = true;
  $("hudModeLabel").hidden = true;
  $("scopeStyleLabel").hidden = true;
  $("handLabel").hidden = true;
  $("classicPlayerLabel").hidden = true;
  $("viewer").dataset.hudMode = replayLayout?.profile==="clean"?"clean":"broadcast";
  $("radarBox").hidden = true;
  $("observedPlayer").hidden = true;
  setControl($("reset"), "users", "All players", "Escape");
  $("noFrame").hidden = true;
  mapBytes = null;measurement?.setMap(null,false);
  exampleSky = null;
  mapWad = null;
  mapSky = null;
  mapManifest = null;
  mapAsset = null;
  matchMapCrc = false;
  $("hdTextures").value="original";updateHDControls();
}
function setMode3d(value) {
  if(!value)photoMode?.syncAvailable(false);
  mapNavigator.cancel();
  if(!value){leaveFreeCamera();viewportZoom.finish();}$("freeCameraToggle").hidden=!value;
  mode3d = value;measurement?.sync();
  if(!value){aimTelemetry?.clear();geometry?.refresh({mode3d:false});}else if(meta&&(wantsPoseHistory()||replayLayout?.profile==="review"&&aimTelemetry?.enabled)){urgentFrame=true;request();}
  renderSize = null;
  $("view3d").hidden = !value;
  $("canvas").hidden = value;
  $("view2").setAttribute("aria-pressed", String(!value));
  $("view3").setAttribute("aria-pressed", String(value));
  $("chase").hidden = !value;syncCameraControl();
  $("xrayToggle").hidden = !value;
  $("aimReviewControls").hidden = !value;
  syncAimReviewControls();
  $("lighting").hidden = !value;
  $("hudModeLabel").hidden = !value;
  $("scopeStyleLabel").hidden = !value;
  $("handLabel").hidden = !value;
  applyHudMode();
  setControl($("reset"), value ? "target" : "users", value ? (meta?.hltv === false ? "Recorded POV" : "Auto follow") : "All players", "Escape");
  draw();
  if (!value && playing && requestedTime !== time) request();
}
function resize3d() {
  const c = $("canvas3d"), dpr = devicePixelRatio || 1;
  if (renderSize && renderScaleDpr === dpr) return renderSize;
  const width = Math.max(1, c.clientWidth), height = Math.max(1, c.clientHeight);
  // One uniform render scale: independent width/height clamps stretch the
  // image on ultrawide monitors and when the fullscreen overlay reduces height.
  const scale = Math.min(dpr, 1.5, 1920 / width, 1080 / height);
  const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
  // The HUD is a separate 2D layer: keep its text and thin lines sharp on
  // high-density phones without increasing the expensive 3D GPU render size.
  const compact = width <= 700 || width <= 1000 && height <= 480;
  const hudScale = compact ? Math.min(dpr, 2, 1920 / width, 1080 / height) : scale;
  const hudSize = { width: Math.max(1, Math.round(width * hudScale)), height: Math.max(1, Math.round(height * hudScale)) };
  if (view3d?.thread !== "worker") {
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
  }
  $("view3d").dataset.renderWidth = String(w);
  $("view3d").dataset.renderHeight = String(h);
  renderScaleDpr = dpr;
  return renderSize = { width: w, height: h, hudSize, cssWidth: width, cssHeight: height };
}
async function open3d(forcedThread) {
  if (!mapBytes || !meta || preparing3d) return;
  if (view3d) {
    setMode3d(true);
    return;
  }
  const token = ++viewRequest,
    gen = generation;
  preparing3d = true;
  $("view3").disabled = true;
  try {
    status("Loading Rust 3D renderer and map textures…");
    const api = await import("./view3d.js");
    const wad =
      mapWad ||
      (/^maps\/[a-z0-9_-]+\.wad$/i.test(mapAsset?.wad || "")
        ? await api.fetchAsset(mapManifest, mapAsset.wad).catch(() => null)
        : null);
    if (token !== viewRequest || gen !== generation) return;
    mapWad = wad;
    void loadScopeSprite(mapManifest).then(loaded=>{if(loaded&&mode3d) schedule3d();});
    const c = $("canvas3d");
    $("view3d").hidden = false;
    $("canvas").hidden = true;
    resize3d();
    let timeout;
    const creating = api.createView(
      c,
      meta.map,
      mapBytes,
      mapWad,
      frame?.lighting?.skyName || mapSky,
      mapManifest,
      $("gpuBackend").value,
      forcedThread === "main" ? "main" : $("renderThread").value,
      $("antiAlias").value === "off" ? 1 : 4,
      exampleSky,
    );
    creating.then(
      (r) => {
        if (token !== viewRequest || gen !== generation)
          try {
            r.free();
          } catch {}
      },
      () => {},
    );
    let result;
    try {
      result = await Promise.race([
        creating,
        new Promise((_, reject) => {
          timeout = setTimeout(
            () =>
              reject(
                Error("3D renderer preparation timed out. Use 2D or retry."),
              ),
            45000,
          );
        }),
      ]);
    } finally {
      clearTimeout(timeout);
    }
    if (token !== viewRequest || gen !== generation) {
      return;
    }
    view3d = result;
    $("view3d").dataset.backend = view3d.backend;
    $("view3d").dataset.thread = view3d.thread;
    $("view3d").dataset.samples = String(view3d.samples);
    view3d.gamma(Number($("gamma3d").value), Number($("brightness3d").value));
    view3d.visibility(Number($("visibility3d").value));
    view3d.shadowLift(Number($("shadowLift3d").value));
    view3d.hand($("rightHand").value === "right");
    // Preload recorded transient sprite/fragment assets as soon as 3D opens.
    // Short-lived effects may otherwise expire before the next network download.
    modelLoading = true;
    const instance = view3d;
    lastModelScanSnapshot=frame;
    void instance.loadModels([...(frame?.pov?[frame.pov]:[]),...(frame?.players||[])], frame?.entities || [],
      () => view3d === instance&&!document.hidden, effectAssets.slice(0, 192),frame?.corpses||[],()=>schedule3d())
      .then(async changed => { if (view3d === instance) {await reapplyLocalSprays(instance);if(changed||manualSprays.size||sprayArchiveBytes)schedule3d();} })
      .catch(e => console.warn("Effect asset loading failed:", e.message))
      .finally(() => { if (view3d === instance) { modelLoading = false; schedule3d(); } });
    setMode3d(true);
    updateSprayControls();updateHDControls();
    if(matchMapCrc)void setHDMode();
    status(
      "3D ready · " +
        (view3d.backend === "webgpu" ? "WebGPU" : "WebGL 2") +
        (view3d.thread === "worker" ? " worker" : " main thread") +
        (view3d.samples > 1 ? " · 4× MSAA" : " · AA off") +
        " · " +
        (matchMapCrc
          ? "BSP geometry CRC matches recording."
          : "Map revision not confirmed; dynamic brush transforms disabled."),
    );
  } catch (e) {
    if (token === viewRequest) {
      viewRequest++;
      preparing3d = false;
      dispose3d();
      setMode3d(false);
      $("view3").disabled = !mapBytes;
      status("3D unavailable: " + String(e.message || e));
    }
  } finally {
    if (token === viewRequest) {
      preparing3d = false;
      $("view3").disabled = !mapBytes;
    }
  }
}
// Local POV recordings include their actual refdef even when the local
// player entity is omitted. Do not silently substitute another player's eyes.
function followTarget(snapshot, slot, third = false) {
  const local = snapshot?.pov;
  if (
    !third &&
    local &&
    (!slot || slot === local.slot) &&
    Array.isArray(local.origin) &&
    Array.isArray(local.angles)
  ) {
    const cameraSlot=recordedCameraPlayer(local);
    const actor = snapshot.players?.find((p) => p.slot === cameraSlot);
    const identity = snapshot.roster?.find((p) => p.slot === cameraSlot);
    const own=cameraSlot===local.slot;
    return {
      ...actor,
      slot: cameraSlot??0,
      name: actor?.name || identity?.name || (own?"Recorded POV":"Recorded spectator camera"),
      origin: local.origin,
      angles: local.angles,
      health: own?(local.health ?? actor?.health ?? null):(actor?.health??null),
      weapon: cameraSlot?local.viewModel?.replace(/^models\/v_/, "models/p_") || actor?.weapon || null:null,
      viewModel: cameraSlot?local.viewModel:null,
      fov: local.fov ?? actor?.fov ?? 90,
      solid: own?(local.health > 0 ? 2 : 0):(actor?.solid??(cameraSlot?2:0)),
      pov: true,
    };
  }
  // Chase the actor the original client actually observes, if its world
  // entity was included. Keep the original POV selection as the in-eye anchor.
  if(third&&local&&(!slot||slot===local.slot)){
    const cameraSlot=recordedCameraPlayer(local);
    return cameraSlot==null?null:snapshot.players?.find(p=>p.slot===cameraSlot);
  }
  if(meta?.hltv&&snapshot)return resolveHltvFollow(snapshot,slot,third?{}:timeline.at(snapshot.time).teams,third);
  return slot
    ? snapshot?.players?.find((p) => p.slot === slot)
    : snapshot?.players?.[0];
}
function observedTarget(snapshot,slot,third){
  if(mode3d&&freeCamera.active&&snapshot===frame)return {...freeCamera.pose(),slot:0,name:"Free camera",solid:0,health:null};
  if(directorEnabled&&directorView&&snapshot===frame)return {...directorView,slot:0,name:"Recorded director camera",solid:0,health:null};
  return followTarget(snapshot,slot,third);
}
function setDirectorEnabled(value,manual=true){
  if(manual)directorTouched=true;
  const enabled=!!value&&!!meta?.hltv&&director.available;
  if(enabled)leaveFreeCamera();
  if(enabled&&!directorEnabled)manualChase=chase;
  if(!enabled&&directorEnabled){chase=manualChase;$("chase").setAttribute("aria-pressed",String(chase));}
  directorEnabled=enabled;$("directorFollow").checked=directorEnabled;
  $("directorAuto").setAttribute("aria-pressed",String(directorEnabled));
  if(!directorEnabled)directorView=null;
}
function updateDirector(){
  const controls=$("directorStatus"),banner=$("directorIndicator");
  const now=frame?.time??time,players=frame?.players||[],state=director.at(now);
  let name="",target=null;
  if(directorEnabled&&frame){
    directorView=director.cameraAt(now,[...players,...(frame.entities||[])]);
    target=director.playerAt(now,players);
    selected=directorView?0:target??0;
    chase=!!directorView||director.chaseAt(now);
    if($("chase").getAttribute("aria-pressed")!==String(chase))$("chase").setAttribute("aria-pressed",String(chase));
    name=directorView?(directorView.source==="recordedDirectorCut"?"Recorded camera":"Recorded waypoint path"):
      target!==null?(players.find(p=>p.slot===target)?.name||("Player "+target)):(state.event?"Recorded target unavailable · auto follow":"Waiting for recorded target · auto follow");
  }else directorView=null;
  const scale=directorRate?state.scale:1;
  const data={directorTarget:target==null?"":String(target),directorEvent:state.event?.kind||"",recordedScale:String(state.scale),effectiveRate:String(speed*scale),spectators:state.spectators==null?"":String(state.spectators)};
  for(const [key,value] of Object.entries(data))if(controls.dataset[key]!==value)controls.dataset[key]=value;
  const detail=[state.event?state.event.kind:"No recorded target",state.spectators==null?null:state.spectators.toLocaleString()+" recorded spectators",director.scales.length?"Recorded rate "+state.scale+"×":null].filter(Boolean).join(" · ");
  if(controls.textContent!==detail)controls.textContent=detail;
  const hidden=!(directorEnabled||directorRate&&state.scale!==1);
  if(banner.hidden!==hidden)banner.hidden=hidden;
  const title=[directorEnabled?"Director · "+name:null,directorRate&&state.scale!==1?"Recorded "+state.scale+"×":null].filter(Boolean).join(" · ");
  if(banner.textContent!==title)banner.textContent=title;
  syncCameraControl();
}
async function render3d() {
  if (document.hidden || !view3d || !mode3d || !frame || gifCapture?.instance===view3d) return;
  if (drawing3d) {
    renderDirty = true;
    return;
  }
  const mainStart=performancePanel?.enabled?performance.now():null;
  const instance = view3d,
    snapshot = frame,
    slot = selected,
    photo=photoMode?.renderSpec(playing?snapshot.time:time),
    recordedDirector=directorEnabled?directorView:null,
    freePose=photo?.firstPerson?null:photo?.pose??freeCamera.pose(),
    third = photo?.firstPerson?false:chase||!!recordedDirector||!!freePose;
  const chosen = photo?.firstPerson?followTarget(snapshot,photo.slot,false):photo?(observedTarget(snapshot,slot,third)||{slot:0,origin:photo.pose.origin,angles:photo.pose.angles,solid:0}):observedTarget(snapshot, slot, third);
  const size = resize3d();
  // Release the waiting snapshot when it is actually consumed. The decoder
  // may prepare one more while the GPU is busy, not an unbounded stream of
  // intermediary snapshots which will never be shown.
  submittedFrame = snapshot;
  if (playing && requestedTime !== time) request();
  if ($("noFrame").hidden !== !!chosen) $("noFrame").hidden = !!chosen;
  if (!chosen) {
    photoMode?.syncAvailable(false);
    // The old framebuffer must not be presented as the newly selected time.
    // The opaque no-frame cover remains until a recorded camera is available.
    delete $("view3d").dataset.cameraPose;
    delete $("view3d").dataset.viewAnimation;
    delete $("view3d").dataset.renderedModels;
    delete $("view3d").dataset.replayFrameTime;
    delete $("view3d").dataset.viewAnimationSource;
    delete $("view3d").dataset.viewAnimationEventTime;
    clearAimHistoryData($("hudAim"));clearAimHistoryData($("hudUnderlay"));
    for(const canvas of [$("hudAim"),$("hudUnderlay")])for(const key of ["hltvRecoilEstimateSource","hltvRecoilEstimatePoint","hltvRecoilEstimateOffset"])delete canvas.dataset[key];
    drawClassicAim($("hudAim"), null, size.hudSize, snapshot.time, [], true, scopeStyle, null, false, null, $("hudUnderlay"));
    for(const key of ["progress","flashAlpha","flashSource","xrayActors","grenadeTrailSegments","soundEspCount","soundEspMarkers"])delete $("hudAim").dataset[key];
    for(const canvas of [$("hudAim"),$("hudUnderlay")])for(const key of ["playerTrailSegments","playerTrailSource"])delete canvas.dataset[key];
    delete $("hudUnderlay").dataset.soundEspCount;delete $("hudUnderlay").dataset.soundEspMarkers;
    return;
  }
  const hudState=timeline.at(snapshot.time);
  // Timeline maps may advance while awaiting a worker render. Snapshot just
  // the overlay data needed by this submitted frame before that await.
  const radarPlayers=radarActors(snapshot,hudState,chosen.pov&&!third&&chosen.slot===meta?.localSlot?meta:null);
  for(const p of radarPlayers){const row=currentRows.find(r=>r.slot===p.slot);if(row&&p.hotkey==null)p.hotkey=row.hotkey;}
  const radarFrameOptions=radarOptions(snapshot);
  const reviewGeometry=replayLayout?.profile==="review"?(geometry?.state()||{}):{};
  const trailActive=!photo&&wantsPlayerTrail()&&chosen.slot>0&&chosen.solid!==0&&chosen.health!==0;
  const poseHistory=trailActive&&!reviewGeometry.history?trailPoseHistory(snapshot.poseHistory):snapshot.poseHistory;
  const radarFieldOfView=observedRadarFov(radarFovIndex,snapshot,chosen,third,hudState.fov[chosen.slot],size.cssWidth,size.cssHeight);
  const bomb=hudState.bomb, trailTeams={...hudState.teams},
    actionProgress=third?null:progressAt(hudState,chosen.slot,snapshot.time);
  const localVisual=localVisualAt(hudState,meta,chosen,third);
  const nvgLight=localNightVisionLight(localVisual,snapshot);
  const xrayAim={enabled:xrayAimFocusEnabled(chosen,third,hudMode==="clean"),
    css:[size.cssWidth,size.cssHeight],center:[Math.floor(size.hudSize.width/2)/size.hudSize.width,Math.floor(size.hudSize.height/2)/size.hudSize.height]};
  const prediction=meta?.hltv===false&&chosen.pov&&chosen.slot===meta.localSlot&&!third
    ?localPredictionPose(snapshot.pov,latestEvent(localPredictionIndex,chosen.slot,snapshot.time),snapshot.time):null;
  const planting=plantViewPose(bombIndex,hudState,{...snapshot,pov:prediction?.pov??snapshot.pov},chosen,third);
  drawing3d = instance;
  renderDirty = false;
  try {
    const beforeSubmit=mainStart!==null?performance.now():null;
    const renderFrame={ ...snapshot, players:planting.players, pov:planting.pov, effects:nvgLight?[nvgLight,...(snapshot.effects||[])]:snapshot.effects, matchMapCrc, replayXray:xrayEnabled&&hudMode!=="clean",replayXrayAim:xrayAim,replayXrayDamage:xrayDamagePulses(hudState,planting.players,snapshot.time,radarFrameOptions.roundCutoff),replayGazeBeams:replayGazeBeams&&hudMode!=="clean",replayGazeTeams:trailTeams,replayBob,replayFlash,replayPunch,replayEstimatedDecals,replayViewportZoom:viewportZoom.factor(),replayFirstPersonFov:customFirstPersonFov,replayMdlHitboxes:!!reviewGeometry.hitboxes&&hudMode!=="clean",replayHistoricalPoses:(!!reviewGeometry.history||trailActive)&&hudMode!=="clean"&&poseHistory?.slot===chosen.slot,poseHistory,poseRoundCutoff:radarFrameOptions.roundCutoff,directorCamera:freePose||recordedDirector };
    const renderSlot=photo?.firstPerson?photo.slot:chosen.pov?slot:chosen.slot;
    let result;
    if(photo){
      try{result=await instance.renderPhoto(renderFrame,renderSlot,photo,size);}
      catch(error){if(view3d===instance&&String(error?.message||error)!=="Photo render superseded")photoMode?.fail(error);return;}
    }else result=await instance.render(renderFrame,renderSlot,third,submittedSize?.width===size.width&&submittedSize?.height===size.height?undefined:size);
    const {count,animation,camera,ms}=result;
    const afterSubmit=mainStart!==null?performance.now():null;
    if (view3d !== instance || !mode3d || document.hidden) {result.bitmap?.close();if(document.hidden&&view3d===instance)submittedSize=null;return;}
    if(photo){if(!photoMode.active||snapshot!==frame&&!playing){result.bitmap?.close();renderDirty=true;return;}photoMode.accept(photo,result);}
    else if(photoMode.active){renderDirty=true;return;}
    else photoMode.syncAvailable(!!camera);
    submittedSize=size;
    $("view3d").dataset.renderedModels = String(count);
    $("view3d").dataset.replayFrameTime = String(snapshot.time);
    $("view3d").dataset.renderMs = String(ms);
    $("view3d").dataset.viewAnimation = JSON.stringify(animation);
    const renderData=$("view3d").dataset;
    delete renderData.viewAnimationSource;delete renderData.viewAnimationEventTime;
    if(camera?.recorded&&animation&&prediction&&animation.sequence===prediction.pov?.weaponAnimation){
      renderData.viewAnimationSource=prediction.source;
      if(prediction.eventTime!==null)renderData.viewAnimationEventTime=String(prediction.eventTime);
    }
    if(camera?.knifeView&&animation&&!camera.recorded){renderData.viewAnimationSource=camera.knifeView.source;renderData.viewAnimationEventTime=String(camera.knifeView.time);}
    if(camera?.weaponDeploy&&animation){renderData.viewAnimationSource=camera.weaponDeploy.source;renderData.viewAnimationEventTime=String(camera.weaponDeploy.time);}
    if(planting.animation&&animation?.sequence===planting.animation.sequence&&!camera?.weaponDeploy){renderData.viewAnimationSource=planting.animation.source;renderData.viewAnimationEventTime=String(planting.animation.time);}
    $("view3d").dataset.cameraPose = JSON.stringify(camera);
    if(!photo){
    const markers=[...(snapshot.effects || []),...(bomb?[{kind:"bomb",origin:bomb.origin,planted:bomb.planted,time:bomb.time}]:[])];
    if (!$("radarBox").hidden)
      radar.draw($("radarCanvas"), radarPlayers, chosen.slot, true, {
        origin: chosen.pov&&chosen.slot===snapshot.pov?.slot&&recordedCameraPlayer(snapshot.pov)===chosen.slot?(snapshot.pov.simulationOrigin??chosen.origin):chosen.origin,
        angles: chosen.angles,fov:radarFieldOfView,
      },markers,snapshot.entities||[],snapshot.time,radarFrameOptions);
    const hud=$("hudAim"),underlay=$("hudUnderlay");
    const overlayKeys=["progress","flashAlpha","flashSource","xrayActors","grenadeTrailSegments","aimHistorySource","aimHistorySegments","aimHistoryPoints","aimHistorySampled","aimHistoryStoredCount","aimHistoryHead","aimHistoryFrameMarks","soundEspCount","soundEspMarkers","hltvRecoilEstimateSource","hltvRecoilEstimatePoint","hltvRecoilEstimateOffset","reviewPathSegments","reviewGhostPoses","reviewHitboxActors","reviewGeometrySource","playerTrailSegments","playerTrailSource"];
    const recoilKey=`${snapshot.time}:${chosen.slot}`;
    if(hltvRecoilEstimateEnabled&&!replayPunch&&meta?.hltv&&!third&&hudMode!=="clean"&&chosen.slot>0&&snapshot.hltvRecoilEstimate?.slot!==chosen.slot&&!playing&&!pending&&hltvRecoilRetry!==recoilKey){hltvRecoilRetry=recoilKey;urgentFrame=true;request();}
    const aimKey=`${snapshot.time}:${chosen.slot}:${aimTelemetry?.enabled?AIM_TELEMETRY_MS:aimHistoryMs}`;
    if((aimHistoryEnabled||aimTelemetry?.enabled)&&!third&&hudMode!=="clean"&&chosen.slot>0&&snapshot.aimHistory?.slot!==chosen.slot&&!playing&&!pending&&aimHistoryRetry!==aimKey){aimHistoryRetry=aimKey;urgentFrame=true;request();}
    drawClassicAim(hud,chosen,size.hudSize,snapshot.time,clientIndex.get(chosen.slot)||[],third||hudMode==="clean",scopeStyle,localVisual,hudMode==="classic",safeArea=>{
      for(const key of overlayKeys){delete hud.dataset[key];delete underlay.dataset[key];}
      const displayedFlash=snapshot.flash?.slot===chosen.slot?snapshot.flash:camera?.estimatedFlash;
      drawFlash(underlay,displayedFlash,chosen,third);
      $("flashEstimate").hidden=!(displayedFlash?.estimated&&displayedFlash.alpha>0&&!third);
      if(hudMode!=="clean"){
        drawGrenadeTrails(underlay,camera,trailTeams,grenadeTrailsEnabled);
        drawReviewGeometry(underlay,camera,{...reviewGeometry,trail:trailActive,slot:chosen.slot,team:hudState.teams[chosen.slot]});
        measurement?.draw(camera);
        drawXray(underlay,camera,snapshot.players||[],xrayEnabled&&xrayNamesEnabled,safeArea,xrayAimFocusEnabled(chosen,third,hudMode==="clean"));
        if(soundEspEnabled&&!third&&camera?.firstPersonPlayer>0&&chosen.solid!==0&&chosen.health!==0)drawSoundEsp(underlay,camera,soundEspIndex?.at(snapshot.time,radarFrameOptions.roundCutoff)||[],safeArea);
        if(!third)drawActionProgress(underlay,actionProgress);
        if(hltvRecoilEstimateEnabled&&!replayPunch&&meta?.hltv&&!third&&chosen.solid!==0&&chosen.health!==0)drawHltvRecoilEstimate(underlay,camera,snapshot.hltvRecoilEstimate?.estimate);
        if(aimHistoryEnabled&&!third&&chosen.solid!==0&&chosen.health!==0)drawAimHistory(underlay,snapshot,camera,chosen.slot,aimHistoryMs,!replayPunch);
      }
    },underlay,replayNoSpread);
    for(const key of overlayKeys)if(key in underlay.dataset)hud.dataset[key]=underlay.dataset[key];
    const recoilHint=!hltvRecoilEstimateEnabled?"Off":replayPunch||!meta?.hltv?"Requires HLTV and No Recoil.":underlay.dataset.hltvRecoilEstimateSource?"Estimated AK47 pre-punch direction; camera remains recorded.":"No matching consecutive shot anchors.";
    if($("hltvRecoilEstimateStatus").textContent!==recoilHint)$("hltvRecoilEstimateStatus").textContent=recoilHint;
    const aimSource=underlay.dataset.aimHistorySource;
    const aimHint=!aimHistoryEnabled?"Off":aimSource==="recordedModelPose"?(replayPunch?"Recorded model angles; current camera may include visual recoil.":"Recorded model angles."):aimSource==="recordedClientAngles"?"Recorded pre-shake client angles.":aimSource==="recordedObserverRefdef"?"Recorded observer camera angles.":aimSource==="recordedRefdef"?"Recorded local camera angles.":"No continuous first-person angle history.";
    const aimText=aimHint+(underlay.dataset.aimHistorySampled==="true"?" · Sampled to 320 stored frames.":"");
    if($("aimHistoryStatus").textContent!==aimText)$("aimHistoryStatus").textContent=aimText;
    geometry?.refresh({camera,slot:chosen.slot,mode3d:true,clean:replayLayout?.profile!=="review"});
    aimTelemetry?.update(snapshot,camera,chosen.slot,{hltv:meta?.hltv,available:!third&&hudMode!=="clean"&&chosen.solid!==0&&chosen.health!==0});
    }
    const cameraLabel=photo?"Photo camera":freePose?"Free camera":(recordedDirector?"Director · ":third?"Chase · ":chosen.pov?"Recorded POV · ":"Follow · ")+chosen.name;
    if($("cameraInfo").textContent!==cameraLabel)$("cameraInfo").textContent=cameraLabel;
    if(mainStart!==null){const now=performance.now();performancePanel?.drawn({main:beforeSubmit-mainStart+now-afterSubmit,render:ms,now,backend:instance.backend});}
  } catch (e) {
    if (view3d === instance) {
      setMode3d(false);
      status("3D rendering stopped: " + String(e.message || e));
      const retryMain = instance.thread === "worker";
      dispose3d();
      if (retryMain) void open3d("main");
    }
  } finally {
    if (drawing3d === instance) {
      drawing3d = null;
      if (renderDirty && view3d === instance && mode3d) schedule3d();
    }
  }
  if (!document.hidden && view3d === instance && !modelLoading && mode3d && snapshot!==lastModelScanSnapshot) {
    lastModelScanSnapshot=snapshot;modelLoading = true;
    instance
      .loadModels(
        [...(snapshot.players || []), ...(chosen.pov ? [chosen] : [])],
        snapshot.entities || [],
        () => view3d === instance&&!document.hidden, snapshot.effects || [], snapshot.corpses||[],()=>schedule3d(),
      )
      .then((changed) => {
        if (view3d === instance && changed) schedule3d();
      })
      .catch((e) => console.warn("Model loading failed:", e.message))
      .finally(() => {
        if(view3d===instance){modelLoading=false;if(!document.hidden&&lastModelScanSnapshot!==frame)schedule3d();}
      });
  }
}
function cancelScheduledDraws(){
  if(draw3dRaf!==null)cancelAnimationFrame(draw3dRaf);
  if(draw3dTimer!==null)clearTimeout(draw3dTimer);
  if(draw2dRaf!==null)cancelAnimationFrame(draw2dRaf);
  draw3dRaf=draw3dTimer=draw2dRaf=null;drawScheduled=false;
}
function schedule3d() {
  if (document.hidden||!mode3d || !view3d || !frame || gifCapture?.instance===view3d) return;
  if (drawing3d) { renderDirty = true; return; }
  if (drawScheduled) return;
  drawScheduled = true;
  const next = (now) => {
    draw3dRaf=null;
    if(document.hidden||!mode3d||!view3d||!frame){drawScheduled=false;return;}
    const wait=playing&&fpsLimit&&lastRenderedAt?1000/fpsLimit-(now-lastRenderedAt):0;
    if(wait>.8){
      // A low frame cap should not spin a RAF loop on a high-refresh screen.
      if(wait>8)draw3dTimer=setTimeout(()=>{draw3dTimer=null;draw3dRaf=requestAnimationFrame(next);},Math.max(1,wait-8));
      else draw3dRaf=requestAnimationFrame(next);
      return;
    }
    drawScheduled = false;
    lastRenderedAt = now;
    render3d();
  };
  draw3dRaf=requestAnimationFrame(next);
}

function clock(t) {
  t = Math.max(0, Math.floor(t || 0));
  return (
    String(Math.floor(t / 60)).padStart(2, "0") +
    ":" +
    String(t % 60).padStart(2, "0")
  );
}
function status(s) {
  $("status").textContent = s;$("status").title=s;
}
function setExamplesExpanded(expanded){
  $("examplesSection").dataset.expanded=String(expanded);$("examplesToggle").setAttribute("aria-expanded",String(expanded));$("examplesToggle").textContent=expanded?"Hide examples ▴":"Examples ▾";
}
function setPlayerReady(ready){
  $("replayMain").dataset.replayReady=String(ready);setExamplesExpanded(!ready);
  if(!ready)replayLayout?.close();
  rotationFullscreen?.setReady(ready);
  updateShareButton();
}
function updateShareButton(){
  const button=$("shareMoment");if(!button)return;
  button.hidden=!(examplePlan&&meta&&!manualMap&&!previewActive);button.disabled=button.hidden;
}
function clearExampleUrl(){const url=new URL(location.href);for(const k of ["example","t","slot","paused","clock"])url.searchParams.delete(k);history.replaceState(null,"",url);}
if($("shareMoment")){
  $("shareMoment").onclick=()=>{
    if(!examplePlan||!meta||manualMap)return;stop();
    const target=observedTarget(frame,selected,chase||!!directorView);const slot=target?.slot||null;
    const link=examplePositionUrl(location.href,examplePlan.example.id,{elapsed:Math.max(0,time-meta.start),slot,autoplay:false,playbackClock:meta.start!==meta.rawStart});if(!link)return;
    $("shareLinkValue").value=link.href;$("shareLinkStatus").textContent="Public example only; the local file is never uploaded. The link opens paused at this moment.";
    $("shareLinkDialog").showModal();$("shareLinkValue").focus();$("shareLinkValue").select();
  };
  $("shareLinkCopy").onclick=async()=>{try{await navigator.clipboard.writeText($("shareLinkValue").value);$("shareLinkStatus").textContent="Link copied.";}catch{$("shareLinkValue").focus();$("shareLinkValue").select();$("shareLinkStatus").textContent="Select and copy the link.";}};
  $("shareLinkClose").onclick=()=>$("shareLinkDialog").close();
}
function setReplayHeader(meta,events=[]){
  povAnalysis.setType(meta);demoMetadata.update(meta,previewActive);const mode=replayHeaderMode(meta,events);$("viewer").dataset.headerMode=mode;$("povHeader").hidden=mode!=="pov";
  if(mode==="pov"){$("povMap").textContent=meta.map;$("povElapsed").textContent="00:00";$("povDuration").textContent="/ "+clock(meta.end-meta.start);}
}
$("examplesToggle").onclick=()=>setExamplesExpanded($("examplesSection").dataset.expanded!=="true");
function stop(present=true) {
  photoPathEnd=null;photoMode?.stopPath();hiddenPlayIntent=false;
  audioWarmGeneration++;audioWarming=false;
  previewBuffering=false;
  audio.stop(time);
  playing = false;wakeLock?.setPlaying(false);
  if(playbackTick!==null){cancelAnimationFrame(playbackTick);playbackTick=null;}
  // Flush a pending cap delay; intentional paused work is not throttled.
  if(draw3dTimer!==null){cancelScheduledDraws();if(present)draw();}
  if(meta)updateReplayClock(false);performancePanel?.sync();
  // Present the exact paused clock even if the last playback sample was
  // coalesced under render backpressure.
  if(present&&meta&&frame&&requestedTime!==time)request();
  setControl($("play"), "play", "Play", "Space");
}
function clear() {
  mapNavigator.reset();
  replayContextMenu?.close({restoreFocus:false});resetRosterDamage();
  aimHistoryRetry="";hltvRecoilRetry="";
  playerActions.update(null,null,null);povAnalysis.update(null,null,null);
  cancelFrameStep();
  recordedSettingsEvidence=null;
  updateRecordedSettings(null,null,null,null);
  examplePlan?.assetController.abort();examplePlan=null;exampleSky=null;
  if($("shareLinkDialog")?.open)$("shareLinkDialog").close();
  reset3d();
  stop();demoInputBytes=null;photoRecordingKey=null;performancePanel?.reset();
  meta = null;movement?.update(null,null,null);jumpInspector?.reset();jumpRetry=movementRetry=reviewDataRetry="";geometry?.refresh({mode3d:false,clean:true});aimTelemetry?.clear();aimTelemetry?.resetReference();visibilityHistory?.setMap(null,false);visibilityHistory?.update();bookmarks?.reset();reviewMoments?.reset();soundEvidence?.reset();reviewLoop.reset();reviewLoopUi?.refresh();previewActive=false;previewBuffering=false;$("previewNotice").hidden=true;
  setPlayerReady(false);setReplayHeader(null);$("viewer").dataset.soloPov="false";
  frame = null;
  recordedMessages.setMessages([]);chatHistory.reset();
  events = [];
  effectAssets = [];
  sprayInventory={count:0,hashes:[]};sprayArchiveBytes=null;manualSprays.clear();sprayRosterSignature="";
  $("sprayPlayer").replaceChildren(new Option("Select slot",""));$("sprayStatus").textContent="No DEM loaded.";
  $("sprayArchive").value=$("sprayWad").value="";
  updateSprayControls();
  inspector.reset();
  $("bulletMarks").disabled=true;$("bulletMarksHint").textContent="Requires checksum-matching BSP";
  timeline = new HudTimeline();fastcupAdr=null;soundEspReceipts=[];soundEspIndex=null;radarRoundStarts=[];soundRadar=new SoundRadarIndex();radarFovIndex=new RadarFovIndex();
  bombIndex={phases:[],actions:[]};updateBombHeader(null,0,null,[]);
  director=new DirectorTimeline();directorEnabled=directorRate=false;directorView=null;lastDirectorScale=1;manualChase=chase=false;directorTouched=false;
  freeCameraUi();syncCameraControl();
  $("directorAuto").hidden=$("directorAuto").disabled=true;$("directorAuto").setAttribute("aria-pressed","false");
  $("directorFollow").checked=$("directorTimescale").checked=false;$("directorFollow").disabled=$("directorTimescale").disabled=true;$("directorIndicator").hidden=true;$("directorStatus").textContent="No director data loaded.";
  clientIndex = new Map();
  localPredictionIndex = new Map();
  knifeIndex = new Map();
  rosterSignature = feedSignature = playerSignature = "";
  keySlots.clear();currentRows=[];scoreboardAllRows=[];scoreboardSignature="";scoreboardHeld=scoreboardPinned=false;showScoreboard();
  audio.setEvents([]);
  audio.setCatalog(null);inspector.setCatalog(null);
  $("soundToggle").disabled = true;
  polys = [];
  radar.setMap();
  selected = 0;
  pending = false;
  urgentFrame = false;
  requestedTime = NaN;
  manualMap = false;
  $("markers").replaceChildren();techniqueTimeline.reset();
  timelineZoom.setBounds(0,0);roundPreview.set([],null);
  $("rosterT").replaceChildren();
  $("rosterCT").replaceChildren();
  $("feed").replaceChildren();
  $("scoreT").textContent = $("scoreCT").textContent = "—";
  $("mapname").textContent = "NO MAP";
  $("clock").textContent = "00:00";
  $("roundClock").textContent = "ROUND —";
  $("empty").hidden = false;
  for (const id of ["seek", "play", "prev", "next", "prevRound", "nextRound"])
    $(id).disabled = true;
  draw();
}
function restart() {
  worker?.terminate();
  worker = new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  const current=worker,gen=generation;
  worker.onmessage = ({ data: m }) => {if(worker===current&&gen===generation)receive(m);};
  worker.onerror = (e) => {if(worker!==current||gen!==generation)return;
    if(previewActive)clear();else if(playing||previewBuffering)stop(false);
    status("Decoder error: "+(e.message||"Browser memory may be exhausted."));
    clearTimeout(timer);
    $("progress").hidden = $("cancel").hidden = true;
    current.terminate();
  };
}
function armDecodeWatchdog(gen){
  clearTimeout(timer);
  timer=setTimeout(()=>{
    if(gen!==generation)return;
    ++generation;worker?.terminate();clear();
    status("Decoder stopped responding. Reload the page or try a smaller demo.");
    $("progress").hidden=$("cancel").hidden=true;
  },DEM_INACTIVITY_MS);
}
function decode(file, example=null,position=null) {
  if (!file) return;
  exampleFetch?.abort();exampleFetch=null;
  if(!example&&new URL(location.href).searchParams.has("example"))clearExampleUrl();
  if (file.size > MAX_DEM_BYTES) {
    status("DEM exceeds the "+DEM_LIMIT_LABEL+" limit.");
    return;
  }
  const gen = ++generation;
  clear();
  demoInputBytes=file.size;demoMetadata.setFile(file);void bookmarks?.setFile(file,example);void recordingKey(file,example).then(key=>{if(generation===gen){photoRecordingKey=key;photoMode?.refreshPath();}}).catch(()=>{});
  if(example)examplePlan={example,gen,ready:false,started:false,position,autoplay:position?.autoplay!==false,assetController:new AbortController()};
  restart();
  $("progress").removeAttribute("value");$("cancel").textContent="Cancel decoding";
  $("empty").textContent = "Decoding local demo…";
  $("progress").hidden = $("cancel").hidden = false;
  status("Reading " + file.name);
  armDecodeWatchdog(gen);
  try{worker.postMessage({kind:"load",file,preview:!example&&file.size>=16*1024*1024});}
  catch(e){clearTimeout(timer);worker?.terminate();$("progress").hidden=$("cancel").hidden=true;status("Could not read DEM: "+String(e.message||e));}

}
function receive(m) {
  if(m.kind==="photoFrame"){receiveGifFrame(m);return;}
  if (m.kind === "progress") {
    armDecodeWatchdog(generation);
    if(m.phase==="reading"){
      $("progress").max=m.total;$("progress").value=m.read;
      status("Reading DEM · "+readableMiB(m.read)+" / "+readableMiB(m.total));
    }else{
      $("progress").removeAttribute("value");
      status(m.phase==="preparing"?"Preparing playback data…":"Decoding "+Number(m.meta?.frames||0).toLocaleString()+" entity frames…");
      if(previewActive&&!previewBuffering)$("previewNotice").textContent="Preview · "+Number(m.meta?.frames||0).toLocaleString()+" frames decoded";
    }
    return;
  }
  if (m.kind === "error") {
    if (m.operation === "frame"||m.operation==="step") {pending=false;cancelFrameStep();if(playing||previewBuffering)stop(false);}
    if (m.operation === "load") {
      if(previewActive){clear();previewActive=false;}
      clearTimeout(timer);
      $("progress").hidden = $("cancel").hidden = true;
      $("empty").textContent = "Unable to decode demo.";
      worker?.terminate();
    }
    status(m.message);
    return;
  }
  if(m.kind==="movementTechniques"){techniqueTimeline.receive(m);return;}
  if(m.kind==="jumpSearch"){jumpInspector?.receive(m);return;}
  if(m.kind==="visibilityHistory"){visibilityHistory?.receive(m);return;}
  if(m.kind==="protocolOccurrences"){inspector.receive(m);return;}
  if(m.kind==="resourceReceipt"){inspector.receiveResource(m);return;}
  if(m.kind==="snapshot"||m.kind==="baselineReceipt"){inspector.receiveSnapshot(m);return;}
  if(m.kind==="clientReceipt"){inspector.receiveClientReceipt(m);return;}
  if (m.kind === "loaded"||m.kind==="preview") {
    cancelFrameStep();
    recordedSettingsEvidence=m.recordedSettings??null;
    const partial=m.kind==="preview",upgrading=previewActive,oldTime=time,oldSelected=selected;
    const resume=upgrading&&previewBuffering;
    previewActive=partial;previewBuffering=false;
    $("previewNotice").hidden=!partial;$("previewNotice").textContent="Preview · decoding remaining demo";
    if(!partial){clearTimeout(timer);$("progress").hidden=$("cancel").hidden=true;}
    // Keep the original decoder clock for event/pose lookup and older links,
    // but present only the actual recorded Playback section to POV viewers.
    const rawStart=m.meta.start;
    const start=!m.meta.hltv&&Number.isFinite(m.meta.playbackStart)&&m.meta.playbackStart>=rawStart&&m.meta.playbackStart<m.meta.end?m.meta.playbackStart:rawStart;
    meta={...m.meta,rawStart,start};performancePanel?.refresh(true);
    if(!upgrading&&!meta.hltv)selected=meta.localSlot??0;
    if(!partial)inspector.load(m.inventory||[],meta,m.wireSummary);
    effectAssets = m.effectAssets || [];
    sprayInventory=m.sprayInventory||{count:0,hashes:[]};
    $("sprayStatus").textContent=spraySummary();
    updateSprayControls();
    events = [...m.events,...(m.localHudEvents||[])].sort((a, b) => a.time - b.time);
    recordedMessages.setMessages(m.displayMessages||[]);fastcupAdr=new FastcupAdrIndex(meta,m.displayMessages||[]);jumpInspector?.setRecordedMessages(m.displayMessages||[]);soundEspReceipts=m.sounds||[];soundEvidence?.setRecording(soundEspReceipts,meta.start);soundEspIndex=soundEspEnabled?new SoundEspIndex(soundEspReceipts):null;soundRadar=new SoundRadarIndex(soundEspReceipts);
    timeline = new HudTimeline(events);radarRoundStarts=radarRoundBoundaries(timeline);radarFovIndex=new RadarFovIndex(events);bombIndex=buildBombTimeline(timeline,m.sounds||[],m.plantEvidence||[]);setReplayHeader(meta,m.events);if(!upgrading)setPlayerReady(true);if(fullscreenActive())fullscreenControlsAwake();
    director=new DirectorTimeline(m.directorEvents||[]);
    const directorAvailable=!!meta.hltv&&director.available;
    $("directorFollow").disabled=!directorAvailable;$("directorAuto").hidden=$("directorAuto").disabled=!directorAvailable;
    $("directorTimescale").disabled=!director.scales.length;
    if(!directorTouched&&directorAvailable&&director.hasExplicitTrack(meta.start)&&!Number.isInteger(examplePlan?.position?.slot))setDirectorEnabled(true,false);
    else if(!directorAvailable)setDirectorEnabled(false,false);
    clientIndex = eventIndex(m.clientEvents || []);
    knifeIndex=knifeCueIndex(m.sounds||[]);
    localPredictionIndex=eventIndex((m.clientEvents||[]).filter(e=>e.source==="recordedLocalPrediction"));
    rosterSignature = feedSignature = playerSignature = "";
    keySlots.clear();currentRows=[];scoreboardAllRows=[];scoreboardSignature="";
    if(!upgrading)scoreboardHeld=scoreboardPinned=false;showScoreboard();
    $("prevRound").disabled = $("nextRound").disabled = !timeline.rounds.length;
    const sample=examplePlan?.example;
    if(sample&&sample.map!==meta.map){status("Public example map mismatch.");examplePlan.assetController.abort();examplePlan=null;}
    time=upgrading?Math.max(meta.start,Math.min(meta.end,oldTime)):sample&&examplePlan?Math.max(meta.start,Math.min(meta.end,Number.isFinite(examplePlan.position?.elapsed)?(examplePlan.position.playbackClock?meta.start:meta.rawStart)+examplePlan.position.elapsed:sample.startAt??meta.start)):meta.start;
    if(upgrading)selected=oldSelected;
    else if(examplePlan)selected=meta.hltv?(examplePlan.position?.slot??sample.slot??0):(meta.localSlot??sample.slot??0);
    updateShareButton();
    audio.setEvents(withPlantKeypadSounds(m.sounds || [],bombIndex), time);
    $("soundToggle").disabled = false;
    for (const id of ["seek", "play", "prev", "next"]) $(id).disabled = false;
    $("seek").min = meta.start;
    $("seek").step = "any";
    $("seek").max = meta.end;
    timelineZoom.setBounds(meta.start,meta.end,upgrading);bookmarks?.setBounds(meta.start,meta.end);reviewLoop.setBounds(meta.start,meta.end);reviewLoopUi?.refresh();
    $("seek").value = time;
    $("mapname").textContent = meta.map;
    $("empty").hidden = true;
    status(
      meta.frames.toLocaleString() +
        " recorded entity frames · " +
        (meta.hltv ? "HLTV" : "POV"),
    );
    const f = document.createDocumentFragment(),rail=$("markers");
    const percent=t=>100*(t-meta.start)/Math.max(.001,meta.end-meta.start)+"%";
    const span=(start,end)=>100*(end-start)/Math.max(.001,meta.end-meta.start)+"%";
    const roundSpans=replayTimelineSegments(timeline,meta.start,meta.end);
    reviewMoments?.setRecording({meta,events,clientEvents:m.clientEvents||[],rounds:roundSpans,bombIndex});
    rail.dataset.segmented=String(roundSpans.length>0);
    for(const round of roundSpans){
      const segment=document.createElement("span");
      segment.className="timeline-round";
      segment.dataset.result=round.result||"unknown";
      segment.style.left=percent(round.start);segment.style.width=span(round.start,round.end);
      segment.dataset.reason=round.reason??"pending";segment.dataset.title=roundOutcomeTitle(round);
      segment.setAttribute("role","img");segment.setAttribute("aria-label",segment.dataset.title);
      const label=document.createElement("span");label.className="timeline-round-label";label.textContent=round.number===null?"–":String(round.number);
      if(round.result)label.append(roundOutcomeGlyph(round.reason));
      segment.append(label);
      f.append(segment);
    }
    const plants=bombPlantMarkers(events,timeline.rounds);
    for(const e of plants){
      if(e.time<meta.start||e.time>meta.end)continue;
      const recordedEnd=timeline.rounds.find(r=>r.time>=e.time)?.time;
      // A restart is also a real end to the countdown. Never invent a fuse length.
      const restart=events.find(r=>r.kind==="roundOutcome"&&r.result==="RESTART"&&r.time>=e.time)?.time;
      const nextPlant=plants.find(r=>r.time>e.time)?.time;
      const end=Math.min(meta.end,recordedEnd??Infinity,restart??Infinity,nextPlant??Infinity);
      if(!e.postRound&&end>e.time){
        const shade=document.createElement("button");shade.type="button";shade.className="timeline-bomb-phase";
        shade.style.left=percent(e.time);shade.style.width=span(e.time,end);shade.title="Bomb planted · "+clock(e.time-meta.start);
        shade.setAttribute("aria-label",shade.title);if(roundSpans.length)shade.removeAttribute("title");shade.dataset.time=String(e.time);
        shade.addEventListener("click",()=>{stop();seek(e.time);});
        f.append(shade);
      }
    }
    for(const a of bombIndex.actions){
      if(a.start<meta.start||a.start>meta.end||a.end<=a.start)continue;
      const mark=document.createElement("button");mark.type="button";mark.className="timeline-objective-action";mark.dataset.action=a.kind;mark.dataset.confirmed=String(a.confirmed);mark.dataset.time=String(a.start);
      mark.style.left=percent(a.start);mark.style.width=span(a.start,Math.min(meta.end,a.end));mark.title=(a.kind==="plant"?"Planting":"Defusing")+" · "+clock(a.start-meta.start)+" · "+a.source;
      mark.setAttribute("aria-label",mark.title);if(roundSpans.length)mark.removeAttribute("title");mark.addEventListener("click",()=>{stop();seek(a.start);});f.append(mark);
    }
    for (const e of timeline.deaths.filter(e=>e.time>=meta.start&&e.time<=meta.end)) {
      const mark = document.createElement("span");
      mark.className = "marker kill-marker";
      mark.dataset.team=timeline.at(e.time).teams[e.killer]||"UNKNOWN";
      mark.style.left=percent(e.time);mark.title="Kill · "+clock(e.time-meta.start);if(roundSpans.length){mark.setAttribute("aria-label",mark.title);mark.removeAttribute("title");}
      f.append(mark);
    }
    if(!roundSpans.length)for (const e of timeline.rounds.filter(e=>e.time>=meta.start&&e.time<=meta.end)) {
      const mark = document.createElement("span");
      mark.className = "marker round-marker";mark.style.left=percent(e.time);
      mark.title = e.result + " · " + clock(e.time - meta.start);f.append(mark);
    }
    for(const e of [...director.scales.filter((e,i,a)=>i===0||e.scale!==a[i-1].scale),...director.targets.filter(e=>["CAMERA","CAMPATH","WAYPOINTS"].includes(e.kind))]){
      if(e.time<meta.start||e.time>meta.end)continue;
      const mark=document.createElement("span");mark.className="marker director-marker";
      mark.style.left=percent(e.time);
      mark.title=(e.kind==="TIMESCALE"?"Recorded speed "+e.scale+"×":"Recorded director "+e.kind)+" · "+clock(e.time-meta.start);
      if(roundSpans.length){mark.setAttribute("aria-label",mark.title);mark.removeAttribute("title");}
      f.append(mark);
    }
    rail.replaceChildren(f);techniqueTimeline.reset(meta);
    roundPreview.set(roundSpans,(round,first)=>roundEventSummary(timeline,round,bombIndex,first));
    if(upgrading){
      // Do not reload the player or jump back to time zero. Ignore any
      // queued prefix frame and rebuild the exact final map-dependent index.
      frame=null;pending=false;drawnReq=req+1;
      if(!partial&&mapBytes&&polys.length){const bytes=mapBytes.slice(0);worker.postMessage({kind:"map",bytes,source:manualMap?"local":sample?.bsp?"example":"stock"},[bytes]);}
      if(resume){if(document.hidden)hiddenPlayIntent=true;else{playing=true;wakeLock?.setPlaying(true);last=performance.now();setControl($("play"),"pause","Pause","Space");ensurePlaybackTick();}}
    }
    seek(time);
    if(!partial&&movementTechniqueMap(meta))worker?.postMessage({kind:"movementTechniqueScan",meta,resets:radarRoundStarts,messages:m.displayMessages||[],damage:events.filter(e=>e.kind==="damageReceived"&&e.slot===meta.localSlot&&e.healthTaken>0),visible:!document.hidden});
    if(!upgrading)loadStock(meta.map, generation);
    return;
  }
  if (m.kind === "map") {
    polys = m.map.polygons;
    radar.setMap(polys, m.map.sites || [],m.map.landmarks||[],m.map.playable,m.overviewSeeds||[],m.map.overviewDetails||[],m.map.buyZones||null);
    mapSky = m.map.sky;
    matchMapCrc = !!meta?.mapCrc && m.map.mapCrc === meta.mapCrc;
    visibilityHistory?.setMap(mapBytes,matchMapCrc);measurement?.setMap(mapBytes,matchMapCrc);
    updateSprayControls();updateHDControls();
    const marks=m.surfaceMarks||{available:false,count:0};
    $("bulletMarks").disabled=!marks.available;
    $("bulletMarksHint").textContent=marks.available?marks.count.toLocaleString()+" estimated placements"+(Number.isFinite(marks.metalImpactCount)?" · "+marks.metalImpactCount.toLocaleString()+" estimated metal impacts":""):"Requires checksum-matching BSP";
    if(examplePlan&&examplePlan.gen===generation)examplePlan.ready=true;
    // The map-dependent visual state changed even when paused at the same time.
    frame=null;request();
    $("view3").disabled = !mapBytes;
    draw();
    status(
      m.source === "stock"
        ? "Stock map loaded; exact historical revision not guaranteed."
        : m.source==="example"?"Public example map loaded.":"Local BSP loaded.",
    );
    return;
  }
  if (m.kind === "frame") {
    performancePanel?.decoder(m.decodeMs);
    if(m.stepEpoch!==undefined&&m.stepEpoch!==stepEpoch){
      // A seek/play/load superseded this operation. Do not move its clock.
      if(m.request===req){pending=false;request();}
      return;
    }
    pending = false;
    if(m.stepEpoch!==undefined){
      if(m.stepTime===time&&stepDirection===m.stepDirection&&!stepTaps.length)releaseFrameStep();
      if(photoMode?.active&&m.stepTime!==time)photoMode.timeChanged(m.stepTime);
      time=requestedTime=m.stepTime;
      if(reviewLoop.manualSeek(time)){reviewLoopUi.refresh();shortcutNotice("A–B repeat off · left segment",2400);}
      updateReplayClock();
    }
    if (m.request >= drawnReq) {
      drawnReq = m.request;
      const changed = !frame || frame.time !== m.frame.time || (photoMode?.active&&m.stepEpoch!==undefined) || ((aimHistoryEnabled||aimTelemetry?.enabled)&&m.frame.aimHistory!==undefined)||(hltvRecoilEstimateEnabled&&m.frame.hltvRecoilEstimate!==undefined)||(wantsPoseHistory()&&m.frame.poseHistory!==undefined)||(movement?.wantsHistory&&m.frame.movementHistory!==undefined)||(jumpInspector?.wantsHistory&&m.frame.jumpStats!==undefined);
      frame = changed ? m.frame : frame;
      if(examplePlan&&!examplePlan.positionValidated&&frame){
        examplePlan.positionValidated=true;
        if(selected&&frame.pov?.slot!==selected&&!frame.players?.some(p=>p.slot===selected)){
          examplePlan.slotUnavailable=Number.isInteger(examplePlan.position?.slot);selected=0;
        }
      }
      if (changed&&!document.hidden) {
        updateHUD();
        updateAudioListener();
        draw();
      }
      startVisibleExample();
    }
    if (urgentFrame || requestedTime !== time) request();
  }
}
// A fetched example may finish while its tab is hidden. Retain the data,
// but avoid creating a GPU renderer or starting playback until it is visible.
function startVisibleExample(){
  if(document.hidden||!examplePlan?.ready||examplePlan.started||!frame)return;
  const plan=examplePlan;plan.started=true;
  void open3d().then(()=>{if(examplePlan===plan&&generation===plan.gen){
    if(plan.autoplay!==false&&!playing){if(document.hidden)hiddenPlayIntent=true;else toggle();}
    if(plan.slotUnavailable&&!document.hidden)shortcutNotice("Player unavailable at this time · auto follow");
    if(innerWidth<800&&!document.hidden)$("viewer").scrollIntoView({block:"start",behavior:"instant"});
  }});
}
async function loadStock(name, gen) {
  if (!/^[a-z0-9_-]+$/i.test(name)) return;
  try {
    const manifest = await fetch(assetRoot + "manifest.json").then((r) =>
      r.ok ? r.json() : Promise.reject(Error("catalog unavailable")),
    );
    if (gen !== generation) return;
    audio.setCatalog(manifest);inspector.setCatalog(manifest);
    mapManifest = manifest;
    const plan=examplePlan,example=plan?.example;
    if(example?.bsp&&example.map===name&&plan.gen===gen){
      status("Loading public example map…");
      const signal=plan.assetController.signal;
      const [bytes,sky,wads]=await Promise.all([
        fetchPinned(example.bsp,{signal}),
        Promise.all((example.sky||[]).map(file=>fetchPinned(file,{signal}))).catch(()=>null),
        Promise.all((example.wads||[]).map(file=>fetchPinned(file,{signal})))
      ]);
      if(gen!==generation||manualMap||examplePlan!==plan)return;
      mapBytes=bytes.buffer.slice(0);exampleSky=sky?.length===6?sky:null;
      mapWad=wads.length?mergeExampleWads(wads):null;
      worker.postMessage({kind:"map",bytes:bytes.buffer,source:"example"},[bytes.buffer]);return;
    }
    const map = manifest.maps[name.toLowerCase()];
    if (!map || !/^maps\/[a-z0-9_-]+\.bsp$/i.test(map.bsp)) {
      if (gen === generation && !manualMap)
        status("Custom map: add the exact BSP for a map background.");
      return;
    }
    const bytes = await fetch(assetRoot + map.bsp).then((r) =>
      r.ok ? r.arrayBuffer() : Promise.reject(Error("map unavailable")),
    );
    const hash = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    )
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("");
    if (hash !== map.sha256) throw Error("Map hash mismatch");
    if (gen !== generation || manualMap) return;
    mapBytes = bytes.slice(0);
    mapManifest = manifest;
    mapAsset = map;
    worker.postMessage({ kind: "map", bytes, source: "stock" }, [bytes]);
  } catch (e) {
    if (gen === generation && !manualMap)
      status("Map unavailable. Add a local BSP. " + e.message);
  }
}
function aimHistoryRequest(){
 const followed=observedTarget(frame,selected,chase),observed=followed?.slot||(!freeCamera.active&&!directorView?selected:0)||0;
 const extra={...(wantsPoseHistory()&&observed>0?{poseHistoryMs:wantsPlayerTrail()?PLAYER_TRAIL_MS:POSE_HISTORY_MS,poseHistorySlot:observed}:{}),...(movement?.wantsHistory&&observed>0?{movementSlot:observed}:{}),...(jumpInspector?.wantsHistory&&observed===meta?.localSlot?{jumpSlot:observed,jumpResets:radarRoundStarts}:{})};
 if(chase||directorView||freeCamera.active)return extra;
 const target=observedTarget(frame,selected,false),slot=target?.slot||selected||0;
 return {...extra,...((aimHistoryEnabled||mode3d&&aimTelemetry?.enabled)?{aimHistoryMs:aimTelemetry?.enabled?AIM_TELEMETRY_MS:aimHistoryMs,aimHistorySlot:slot,aimHistoryPov:meta?.hltv===false&&(!selected||selected===meta.localSlot)}:{}),...(hltvRecoilEstimateEnabled&&!replayPunch&&meta?.hltv?{hltvRecoilSlot:slot}:{})};
}
function request() {
  if (document.hidden||!meta || pending) return;
  const now=performance.now();
  if(playing&&!mode3d&&!urgentFrame&&fpsLimit&&now-lastRequestedAt<1000/fpsLimit-2)return;
  // Manual seeks, pause and map invalidations remain exact. Backpressure
  // applies only to intermediate playback samples on a ready 3D renderer.
  if (!urgentFrame && playing && mode3d && view3d && frame && submittedFrame!==frame) return;
  if (!urgentFrame && frame && requestedTime===time) return;
  urgentFrame = false;
  pending = true;
  requestedTime = time;lastRequestedAt=now;
  worker.postMessage({ kind: "frame", time, request: ++req,measure:performancePanel?.enabled===true,...aimHistoryRequest() });
}
function seek(t, continuous = false, inspectorSeek = false) {
  if (!meta) return;
  if(photoMode?.active&&Math.max(meta.start,Math.min(meta.end,t))!==time){photoMode.timeChanged(Math.max(meta.start,Math.min(meta.end,t)),continuous);if(!continuous)view3d?.cancelPhoto();}
  if(!continuous){resetRosterDamage();radar.resetFocus();}
  if(!continuous)cancelFrameStep();
  time = Math.max(meta.start, Math.min(meta.end, t));
  if(!continuous){
    if(reviewLoop.manualSeek(time)){reviewLoopUi.refresh();shortcutNotice("A–B repeat off · left segment",2400);}
    urgentFrame = true;
    audio.stop(time);
    if(previewBuffering&&time<meta.end){previewBuffering=false;playing=true;last=performance.now();$("previewNotice").textContent="Preview · decoding remaining demo";ensurePlaybackTick();}
  }
  updateReplayClock(continuous, !continuous&&!inspectorSeek,inspectorSeek);
  request();
}
function updateReplayClock(continuous=false,externalJumpSeek=false,inspectorSeek=false){
  if(photoMode?.active)photoMode.refreshGif(playing);
  const now=performance.now();
  if(continuous&&now-lastClockUpdate<1000/60-.8)return;
  lastClockUpdate=now;
  soundEvidence?.update(time);visibilityHistory?.update();
  showRecordedMessages();
  if(Number($("seek").value)!==time)$("seek").value = time;
  timelineZoom.playhead(time,continuous);
  jumpInspector?.follow(time,externalJumpSeek,inspectorSeek);
  const elapsed=clock(time-meta.start), label=elapsed+" / "+clock(meta.end-meta.start), precise=preciseClock(time-meta.start)+" / "+preciseClock(meta.end-meta.start);
  if($("seek").getAttribute("aria-valuetext")!==precise)$("seek").setAttribute("aria-valuetext",precise);
  if($("time").textContent!==label)$("time").textContent=label;
  if($("clock").textContent!==elapsed)$("clock").textContent=elapsed;
}
function effectiveRadarSize() {
  return radarDisplay(radarSize,compactRadarLayout.matches).size;
}
function radarOptions(snapshot){
  const solo=meta?.hltv===false&&($("viewer").dataset.soloPov==="true"||/^kz_/i.test(meta.map||""));
  const roundCutoff=radarRoundCutoff(radarRoundStarts,snapshot?.time??time,snapshot?.roundResetTime);
  return {mode:radarDisplay(radarSize,compactRadarLayout.matches).mode,solo,adaptive:meta?.hltv===true,roundCutoff,
    soundRanges:$("radarSoundRange").checked?soundRadar.at(snapshot?.time??time,roundCutoff):[],
    sampleTime:snapshot?.sampleTime??snapshot?.time??time,trails:snapshot?.trails||[]};
}
function applyHudMode() {
  const size = effectiveRadarSize();
  $("viewer").dataset.hudMode = mode3d || replayLayout?.profile==="clean" ? hudMode : "broadcast";
  $("classicPlayerLabel").hidden = !mode3d || hudMode !== "classic";
  $("classicTarget").hidden = !mode3d || hudMode !== "classic" || freeCamera.active;
  $("radarBox").hidden = !mode3d || hudMode === "clean" || size === "off";
  $("radarBox").dataset.size = size;
  $("radarBox").dataset.mode=radarDisplay(radarSize,compactRadarLayout.matches).mode;
  $("viewer").dataset.radar = mode3d && hudMode !== "clean" ? size : "off";
  $("viewer").dataset.rosterMode = rosterMode;
  $("observedPlayer").hidden = !mode3d || hudMode !== "broadcast" || freeCamera.active;
  measurement?.sync();showRecordedMessages();
}
function choosePlayer(slot) {
  leaveFreeCamera();setDirectorEnabled(false);
  selected = slot;
  photoMode?.refreshGif();
  updateAudioListener();
  updateHUD();
  draw();
}
// Damage is a presentation-only effect on the existing health strip.
const reducedRosterMotion=matchMedia("(prefers-reduced-motion: reduce)");
let rosterDamageCards=new WeakMap(),rosterDamageClock=null,rosterDamageSkipThrough=0;
function resetRosterDamage(){
  rosterDamageClock=null;rosterDamageSkipThrough=req+1;
  for(const trail of document.querySelectorAll(".roster .damage-trail"))trail.getAnimations().forEach(a=>a.cancel());
  rosterDamageCards=new WeakMap();
  rosterSignature="";
}
function rosterDamageContinuous(now){
  const previous=rosterDamageClock;rosterDamageClock=now;
  let reset=previous===null||now<previous||now-previous>.75;
  const slots=new Set();
  if(!reset&&now>previous){
    // Visit only newly crossed messages, not the whole DEM for each player.
    const events=timeline.events;let lo=0,hi=events.length;
    while(lo<hi){const middle=(lo+hi)>>1;if(events[middle].time<=previous)lo=middle+1;else hi=middle;}
    for(let i=lo;i<events.length&&events[i].time<=now;i++){
      const e=events[i];
      if(e.kind==="health"){
        if(e.slot===0)reset=true;
        else if(Number.isInteger(e.slot)&&e.slot>0)slots.add(e.slot);
      }
      if(e.kind==="roundOutcome"&&e.result==="RESTART")reset=true;
    }
    reset ||= timeline.roundStarts.some(r=>r.time>previous&&r.time<=now);
  }
  if(reset&&previous!==null){
    for(const trail of document.querySelectorAll(".roster .damage-trail"))trail.getAnimations().forEach(a=>a.cancel());
    rosterDamageCards=new WeakMap();rosterSignature="";
  }
  const enabled=!reset&&playing&&now>previous&&drawnReq>rosterDamageSkipThrough&&!reducedRosterMotion.matches;
  return {enabled,slots};
}
function updateRosterDamage(card,p,animate,recordedPov){
  const health=Number.isFinite(p.health)?Math.max(0,Math.min(100,p.health)):null;
  const identity=p.identity+":"+p.name+":"+p.team,loss=p.observedHealthLoss??0;
  let trail=card.querySelector(".damage-trail");
  if(!trail){
    trail=document.createElement("span");trail.className="damage-trail";trail.setAttribute("aria-hidden","true");card.append(trail);
  }
  const old=rosterDamageCards.get(card);
  if(old&&old.identity===identity&&old.health===health&&old.loss===loss)return;
  const hp=(health??0)/100;
  const fromHp=(old?.health??0)/100;
  // A broadcast reset (slot 0) isn't individual damage evidence. Likewise
  // a new identity, unknown health or a heal establishes a new baseline.
  const damage=animate.enabled&&old?.identity===identity&&old.health!==null&&health!==null&&health<old.health&&
    (animate.slots.has(p.slot)||recordedPov);
  let from=fromHp;
  if(damage&&old.animation?.playState==="running"){
    const transform=getComputedStyle(trail).transform;
    if(transform!=="none")from=Math.max(from,new DOMMatrixReadOnly(transform).a);
  }
  old?.animation?.cancel();
  trail.style.transform="scaleX(0)";
  const animation=damage?trail.animate([
    {transform:"scaleX("+from+")",offset:0},
    {transform:"scaleX("+from+")",offset:.14},
    {transform:"scaleX("+hp+")",offset:1}
  ],{duration:480,easing:"ease-out"}):null;
  rosterDamageCards.set(card,{health,identity,loss,animation});
}

function updateBombHeader(state,now,slot,rows){
  const header=$("roundClock").closest(".scoreline"),badge=$("bombBadgeIcon"),track=$("bombClockTrack"),pill=$("bombAction"),tick=$("bombActionTick");
  const display=state?bombDisplayAt(bombIndex,state,now,slot):null,phase=display?.phase,result=display?.finished,a=display?.action;
  const mode=phase?"planted":result?result.kind:a?.kind==="plant"?"planting":"normal";
  if(header.dataset.bombMode!==mode)header.dataset.bombMode=mode;
  function text(id,value){const el=$(id);if(el.textContent!==value)el.textContent=value;}
  function icon(el,key){if(el.dataset.icon!==key){el.dataset.icon=key;el.replaceChildren(weaponGlyph(key,true));}}
  badge.hidden=mode==="normal"||mode==="planting";
  if(!badge.hidden)icon(badge,mode==="defused"?"defuser":"c4");
  const clockEl=$("roundClock");
  if(phase){text("roundClock",display.remaining===null?"C4":(display.estimated?"~":"")+Math.ceil(display.remaining));clockEl.title=display.remaining===null?"Fuse duration not recorded":display.estimated?"Estimated from explosion timing in this recording":"Recorded plant-to-explosion interval";}
  else if(result){text("roundClock",result.kind==="defused"?"DEFUSED":"BOOM");clockEl.title=result.kind==="defused"?"Recorded bomb defused":"Recorded bomb explosion";}
  else {text("roundClock",state?.timerShown===false?(state.bomb?.planted?"C4":"—:—"):Number.isFinite(state?.roundEnd)?clock(state.roundEnd-now):"—:—");clockEl.removeAttribute("title");}
  track.hidden=!phase||display.fraction===null;
  if(!track.hidden)$("bombClockFill").style.transform="scaleX("+display.fraction.toFixed(4)+")";
  tick.hidden=!phase||!a||a.kind!=="defuse"||display.remaining===null||a.remaining===null||display.fraction===null;
  if(!tick.hidden){const fuse=phase.fuse??phase.estimatedFuse;tick.style.left=(100*Math.max(0,Math.min(1,(display.remaining-a.remaining)/fuse)))+"%";}
  pill.hidden=!a;
  if(a){
    pill.dataset.action=a.kind;pill.dataset.evidence=a.source;
    pill.title=a.source;
    icon($("bombActionIcon"),a.kind==="plant"?"c4":"defuser");
    const name=rows.find(p=>p.slot===a.slot)?.name??(a.slot?"Player "+a.slot:"");
    text("bombActionName",(a.kind==="plant"?"Planting":"Defusing")+(name?" · "+name:""));
    text("bombActionTime",a.remaining===null?"Attempt":(a.estimated?"~":"")+a.remaining.toFixed(1)+"s");
    text("bombActionMargin",display.margin===null?"":(display.estimated||a.estimated?"~":"")+(display.margin>=0?"✓ +":"−")+Math.abs(display.margin).toFixed(1)+"s");
    $("bombActionMargin").dataset.safe=String(display.margin!==null&&display.margin>=0);
    pill.dataset.timed=String(a.fraction!==null);
    $("bombActionFill").style.transform="scaleX("+(a.fraction??0).toFixed(4)+")";
  }
}

function updateHUD() {
  if (!meta || !frame) return;
  showRecordedMessages();
  updateDirector();
  const now = frame.time ?? time,
    players = frame.players || [];
  const state=timeline.at(now);
  scoreboardState=state;
  const {
    teams,
    scores,
    stats,
    health,
    accounts,
    fov,
    attrs,
    deaths,
    roundEnd,
  } = state;
  const setText = (id, text) => {
    text = String(text);
    if ($(id).textContent !== text) $(id).textContent = text;
  };
  setText("scoreT", scores.TERRORIST ?? "—");
  setText("scoreCT", scores.CT ?? "—");
  const completed=Number.isFinite(scores.CT)&&Number.isFinite(scores.TERRORIST)&&scores.CT>=0&&scores.TERRORIST>=0?scores.CT+scores.TERRORIST:null;
  const activeRound=(roundEnd!==null&&roundEnd>now)||state.bomb?.planted;
  setText("roundNumber",completed===null||completed===0&&!activeRound?"Round —":"Round "+(completed+(activeRound?1:0)));
  if($("viewer").dataset.headerMode==="pov"){setText("povElapsed",clock(now-meta.start));setText("povDuration","/ "+clock(meta.end-meta.start));}
  const visible = new Map();
  for (const p of players) {
    p.team = teams[p.slot] || "UNKNOWN";
    const local = frame.pov?.slot === p.slot ? frame.pov : null;
    p.health = health[p.slot] ?? local?.health ?? null;
    p.location=state.locations[p.slot]??null;p.spectating=state.spectating[p.slot]??null;p.statusIcons=state.statusIcons[p.slot]??null;
    p.fov = local?.fov ?? fov[p.slot] ?? 90;
    p.account = accounts[p.slot] ?? null;
    p.flags = attrs[p.slot] ?? null;
    const recordedEvent=latestEvent(clientIndex,p.slot,now);
    p.viewEvent=p.weapon?.toLowerCase()==="models/p_knife.mdl"?knifeViewEvent(knifeIndex,p.slot,now,recordedEvent):recordedEvent;
    visible.set(p.slot, p);
  }
  // An HLTV frame can omit dead/occluded entities, but the historical userinfo
  // still identifies roster members. Keep their row without fabricating a pose.
  const roster = new Map((frame.roster || []).map((p) => [p.slot, p]));
  if(!frame.roster?.length||!meta.hltv)for (const p of players) roster.set(p.slot,p);
  if(frame.pov&&!roster.has(frame.pov.slot))roster.set(frame.pov.slot,{slot:frame.pov.slot,name:"Recorded POV"});
  const adr=fastcupAdr?.at(now)??null;
  const allRows = [...roster.values()]
    .map((p) => {
      const v = visible.get(p.slot),equipment=equipmentAt(state,p.slot);
      return {
        slot: p.slot,
        name: p.name,
        team: teams[p.slot] || "UNKNOWN",
        visible: !!v || frame.pov?.slot===p.slot,
        health:
          health[p.slot] ??
          (frame.pov?.slot === p.slot && recordedCameraPlayer(frame.pov)===p.slot ? frame.pov.health : null) ??
          null,
        account: accounts[p.slot] ?? null,
        flags: attrs[p.slot] ?? null,
        weapon: equipment.activeSource==="clientdata_t"&&equipment.weaponId===0?null:(frame.pov?.slot===p.slot && recordedCameraPlayer(frame.pov)===p.slot ? frame.pov.viewModel?.replace(/^models\/v_/,"models/p_") : null) ?? v?.weapon ?? equipment.weaponName ?? null,
        ...equipment,
        flashAlpha:frame.flash?.slot===p.slot?frame.flash.alpha:0,
        kills: stats[p.slot]?.kills ?? null,
        deaths: stats[p.slot]?.deaths ?? null,
        adr:p.slot===fastcupAdr?.slot?adr:null,
        combat:state.combat[p.slot]??null,
        network:state.network[p.slot]??null,
        location:state.locations[p.slot]??null,spectating:state.spectating[p.slot]??null,damageReceived:state.damageReceived[p.slot]??null,observedHealthLoss:state.observedHealthLoss[p.slot]??null,
        identity:state.identities[p.slot]?`u${state.identities[p.slot]}`:`s${p.slot}`,
      };
    })
    .sort((a, b) => a.slot - b.slot);
  const soloPov=String(!meta.hltv&&!!frame.pov&&allRows.length===1&&allRows[0].slot===frame.pov.slot);
  if($("viewer").dataset.soloPov!==soloPov)$("viewer").dataset.soloPov=soloPov;
  const rows=allRows.filter(p=>["TERRORIST","CT"].includes(p.team));
  scoreboardAllRows=allRows.filter(p=>p.team!=="SPECTATOR");
  keySlots=assignObserverKeys(rows);
  currentRows=rows;replayLayout?.updatePlayers(rows,selected);
  updateSprayRoster(scoreboardAllRows);
  for(const p of players){const row=rows.find(r=>r.slot===p.slot);p.hotkey=row?.hotkey??null;p.flashAlpha=row?.flashAlpha||0;}
  if(selected&&!frame.pov&& !roster.has(selected))selected=0;
  if(chase&&!directorEnabled&&!freeCamera.active&&!canChase())chase=false;
  syncCameraControl();
  const followed = observedTarget(frame, selected, chase);
  movement?.update(meta,frame,followed);
  jumpInspector?.update(meta,frame,followed,radarRoundStarts,time);
  if(jumpInspector?.wantsHistory&&followed?.slot>0&&frame.jumpStats?.slot!==followed.slot&&!playing&&!pending){const key=frame.time+":"+followed.slot;if(key!==jumpRetry){jumpRetry=key;urgentFrame=true;request();}}
  if(movement?.wantsHistory&&followed?.slot>0&&frame.movementHistory?.slot!==followed.slot&&!playing&&!pending){
    const key=`movement:${frame.time}:${followed.slot}`;if(key!==movementRetry){movementRetry=key;urgentFrame=true;request();}
  }
  visibilityHistory?.update();
  if(followed?.slot>0&&wantsPoseHistory()&&frame.poseHistory?.slot!==followed.slot&&!playing&&!pending){
    const key=`pose:${frame.time}:${followed.slot}`;if(key!==reviewDataRetry){reviewDataRetry=key;urgentFrame=true;request();}
  }
  updateRecordedSettings(meta,recordedSettingsEvidence,frame,followed,state.fov[followed?.slot]);
  playerActions.update(meta,frame,followed,chase||!!directorView);povAnalysis.update(meta,frame,followed,chase||!!directorView,state);
  const displayedSlot=followed?.slot??0;
  updateBombHeader(state,now,displayedSlot,allRows);
  const alive=p=>p.flags!=null?!(p.flags&1):p.health!=null?p.health>0:null;
  for(const [team,id] of [["CT","aliveCT"],["TERRORIST","aliveT"]]){
    const members=rows.filter(p=>p.team===team);
    const values=members.map(alive);
    if($(id))setText(id,values.some(v=>v===null)?"—":values.filter(Boolean).length);
  }
  updateScoreboard();
  const animateRosterDamage=rosterDamageContinuous(now);
  const signature = JSON.stringify([displayedSlot, rows.map(p=>[p.slot,p.identity,p.observedHealthLoss,p.team,p.name,p.flags,p.visible,p.health,p.hotkey,p.location,p.spectating,p.weapon,p.activeSource,p.armor>0,p.helmet,p.inventory,Number(p.flashAlpha)>10,p.account,p.kills,p.deaths])]);
  if (signature !== rosterSignature) {
    rosterSignature = signature;
    for (const [team, id] of [
      ["TERRORIST", "rosterT"],
      ["CT", "rosterCT"],
    ]) {
      const root = $(id),
        existing = new Map(
          [...root.children].map((el) => [Number(el.dataset.slot), el]),
        );
      const keep = [];
      for (const p of rows.filter((p) => p.team === team)) {
        let b = existing.get(p.slot);
        if (!b) {
          b = document.createElement("button");
          b.dataset.slot = p.slot;
          for (const name of ["slot", "name", "stat", "detail"]) {
            const span = document.createElement("span");
            span.className = name;
            b.append(span);
          }
          b.onclick = () => choosePlayer(Number(b.dataset.slot));
        }
        b.className =
          "player" +
          (p.slot === displayedSlot ? " selected" : "") +
          (p.flags !== null && p.flags & 1 ? " absent" : "") +
          (!p.visible ? " not-recorded" : "");
        b.style.setProperty("--team", team === "CT" ? "var(--ct)" : "var(--t)");
        b.disabled = !p.visible;
        b.title = p.visible ? p.name : "Not recorded in this frame";
        b.children[0].textContent=p.hotkey??"·";
        b.children[1].textContent=p.name;
        b.children[2].textContent=p.health===null?"—":String(p.health);
        b.children[2].setAttribute("aria-label",p.health===null?"Health not recorded":"HP "+p.health);
        renderPlayerDetails(b.children[3],p);
        b.title=p.name+(p.location?" · "+p.location:"")+(p.spectating?" · Spectating":"")+(p.visible?"":" · Not recorded in this frame");
        b.style.setProperty(
          "--hp",
          p.health === null ? "0%" : Math.max(0, Math.min(100, p.health)) + "%",
        );
        updateRosterDamage(b,p,animateRosterDamage,health[p.slot]==null&&frame.pov?.slot===p.slot);
        keep.push(b);
      }
      // Move only changed nodes, preserving keyboard focus and the user's scroll.
      let cursor = root.firstChild;
      for (const b of keep) {
        if (b !== cursor) root.insertBefore(b, cursor);
        cursor = b.nextSibling;
      }
      const set = new Set(keep);
      for (const n of [...root.children]) if (!set.has(n)) n.remove();
    }
  }
  const options = rows.filter((p) => p.visible),
    optionSignature = JSON.stringify(options.map((p) => [p.slot, p.name]));
  if (optionSignature !== playerSignature) {
    playerSignature = optionSignature;
    const auto = document.createElement("option");
    auto.value = "0";
    auto.textContent = "Auto follow";
    $("classicPlayer").replaceChildren(
      auto,
      ...options.map((p) => {
        const o = document.createElement("option");
        o.value = p.slot;
        o.textContent = p.name;
        return o;
      }),
    );
  }
  const displaySelection=selected?displayedSlot:0;
  if($("classicPlayer").value!==String(displaySelection))$("classicPlayer").value = String(displaySelection);
  const followedStats = followed ? stats[followed.slot] : null;
  const followedEquipment=followed?equipmentAt(state,followed.slot):null;
  // HUD names and packet equipment must not mutate the recorded render target.
  const followedDetails=followed?{...followed,...followedEquipment,adr:followed.slot===fastcupAdr?.slot?adr:null,weapon:followedEquipment.activeSource==="clientdata_t"&&followedEquipment.weaponId===0?null:followedEquipment.weaponName??followed.weapon,health:health[followed.slot]??followed.health,team:teams[followed.slot]??followed.team,flags:attrs[followed.slot]??followed.flags,location:state.locations[followed.slot]??null,statusIcons:state.statusIcons[followed.slot]??null,localVisual:localVisualAt(state,meta,followed,chase)}:null;
  setText("observedName", followed?.name || "No player recorded");
  renderFollowDetails($("observedStats"),followedDetails,followedStats);
  setText(
    "classicTarget",
    followed
      ? followed.name +
          (followedDetails?.health != null ? " (" + followedDetails.health + ")" : "")
      : "No recorded target",
  );
  const deathSignature = JSON.stringify(deaths);
  if (deathSignature !== feedSignature) {
    feedSignature = deathSignature;
    $("feed").replaceChildren(
      ...deaths.map((e) => {
        const el = document.createElement("div");
        el.className = "kill";
        const part = (text, team) => {
          const s = document.createElement("span");
          s.textContent = text;
          s.className = team === "CT" ? "ct" : team === "TERRORIST" ? "t" : "";
          return s;
        };
        const name = (slot) => roster.get(slot)?.name || "Player " + slot;
        el.append(
          part(
            e.killer ? e.killerName || name(e.killer) : "World",
            teams[e.killer],
          ),
        );
        const weapon = document.createElement("span");
        weapon.className = "death-weapon";
        appendKillWeapon(weapon, e.weapon, e.headshot);
        el.append(weapon);
        el.append(part(e.victimName || name(e.victim), teams[e.victim]));
        return el;
      }),
    );
  }
}
function draw() {
  if(document.hidden)return;
  playerActions.refreshLayout();povAnalysis.refreshLayout();
  if (mode3d) {schedule3d();return;}
  if(playing){
    if(draw2dRaf!==null)cancelAnimationFrame(draw2dRaf);
    draw2dRaf=null;paint2d();return;
  }
  if(draw2dRaf!==null)return;
  draw2dRaf=requestAnimationFrame(()=>{draw2dRaf=null;paint2d();});
}
function paint2d(){
  if(document.hidden||mode3d)return;
  const start=performancePanel?.enabled?performance.now():null;
  const state=frame?timeline.at(frame.time):null,bomb=state?.bomb;
  radar.draw(canvas,radarActors(frame,state,meta),observedTarget(frame,selected,chase)?.slot??0,false,null,[...(frame?.effects||[]),...(bomb?[{kind:"bomb",origin:bomb.origin,planted:bomb.planted,time:bomb.time}]:[])],frame?.entities||[],frame?.time??0,{...radarOptions(frame),mapView:mapNavigator.camera});
  if(start!==null){const now=performance.now();performancePanel?.drawn({main:now-start,now,backend:"2d"});}
}

function updateAudioListener() {
  const photo=photoMode?.renderSpec(frame?.time??time);
  const p = photo&&!photo.firstPerson?{...photo.pose,slot:-1}:photo?.firstPerson?followTarget(frame,photo.slot,false):observedTarget(frame, selected, chase);
  const positions = new Map(
    [...(frame?.entities || []), ...(frame?.players || [])].map((e) => [
      e.slot,
      e.origin,
    ]),
  );
  audio.updateListener(p, positions);
}
function toggle() {
  if (!meta) return;
  if(photoMode?.active){
    if(photoMode.gifBusy)return;
    if(playing){stop();schedule3d();return;}
    if(photoMode.motionPreview)photoMode.startPath();
    else photoMode.close();
  }
  if(document.hidden){hiddenPlayIntent=!hiddenPlayIntent;return;}
  cancelFrameStep();
  if(previewBuffering){stop();$("previewNotice").textContent="Preview · decoding remaining demo";return;}
  if (playing) {
    stop();
    return;
  }
  playing = true;wakeLock?.setPlaying(true);lastRequestedAt=-Infinity;performancePanel?.sync();
  if(photoPathEnd===null&&reviewLoop.enabled&&!reviewLoop.contains(time))seek(reviewLoop.a);
  updateAudioListener();
  if (playing && time >= meta.end) {
    if(previewActive){playing=false;wakeLock?.setPlaying(false);performancePanel?.sync();previewBuffering=true;$("previewNotice").textContent="Buffering · waiting for decoded frames";setControl($("play"),"pause","Pause","Space");return;}
    seek(meta.start);
  }
  setControl($("play"), playing ? "pause" : "play", playing ? "Pause" : "Play", "Space");
  const token=++audioWarmGeneration;audioWarming=audio.enabled;
  if(audioWarming)void audio.warmStart(time).catch(()=>{}).finally(()=>{if(token===audioWarmGeneration){audioWarming=false;last=performance.now();}});
  last = performance.now();
  ensurePlaybackTick();
}
function ensurePlaybackTick(){
  if(!document.hidden&&playing&&playbackTick===null)playbackTick=requestAnimationFrame(tick);
}
function tick(t) {
  playbackTick=null;
  if (!document.hidden && playing && meta && !audioWarming) {
    // The first RAF timestamp can precede performance.now() from Play.
    // Never rewind outside a selected jump loop on that first tick.
    const dt = Math.max(0, Math.min(0.25, (t - last) / 1000));
    const scale=directorRate?director.at(time).scale:1,rate=speed*scale;
    if(scale!==lastDirectorScale){audio.stop(time);lastDirectorScale=scale;}
    const target=Math.min(meta.end,photoPathEnd??Infinity,directorRate?director.advance(time,dt,speed):time+dt*speed);
    const boundary=directorRate?director.nextScale(time):Infinity;
    if(photoPathEnd===null&&reviewLoop.wraps(time,target)){
      // A discontinuity must reset effect/audio state just like a manual seek.
      seek(reviewLoop.a,false,true);last=t;ensurePlaybackTick();return;
    }
    audio.schedule(Math.min(meta.end,target+0.1*rate,boundary-0.000001,reviewLoop.enabled&&photoPathEnd===null?reviewLoop.b:Infinity,photoPathEnd??Infinity),rate,time);
    seek(target, true);
    if(photoPathEnd!==null&&time>=photoPathEnd){stop();schedule3d();}
    else if(time>=meta.end){
      if(previewActive){audio.stop(time);playing=false;wakeLock?.setPlaying(false);previewBuffering=true;performancePanel?.sync();$("previewNotice").textContent="Buffering · waiting for decoded frames";}
      else stop();
    }
  }
  last = t;
  ensurePlaybackTick();
}
function jump(direction, round = false) {
  if (!meta) return;
  const kills = round ? (timeline.roundStarts.length?timeline.roundStarts:timeline.rounds) : timeline.deaths;
  const e =
    direction > 0
      ? kills.find((e) => e.time > time + 0.25)
      : kills.findLast((e) => e.time < time - 0.25);
  if (e) seek(e.time);
}
async function openExample(example,position=null){
  if(!example)return;
  exampleFetch?.abort();
  ++generation;worker?.terminate();clearTimeout(timer);clear();
  const controller=new AbortController();exampleFetch=controller;
  stop();$("progress").hidden=$("cancel").hidden=false;
  $("cancel").textContent="Cancel download";$("progress").max=example.demo.bytes;$("progress").value=0;
  const link=examplePositionUrl(location.href,example.id,position||{});history.replaceState(null,"",link);
  status("Downloading "+example.label+"…");
  let timedOut=false;const timeout=setTimeout(()=>{timedOut=true;controller.abort();},90000);
  try{
    const bytes=await fetchExampleDemo(example.demo,{signal:controller.signal,onExtract:()=>{if(exampleFetch===controller){status("Unpacking "+example.label+"…");$("progress").removeAttribute("value");}},onProgress:(done,total)=>{
      if(exampleFetch!==controller)return;
      $("progress").value=done;
      status("Downloading "+example.label+" · "+Math.round(done/total*100)+"%");
    }});
    if(exampleFetch!==controller)return;
    exampleFetch=null;
    history.replaceState(null,"",link);
    $("progress").removeAttribute("value");
    decode(new File([bytes],example.filename,{type:"application/octet-stream"}),example,position);
  }catch(e){
    if(exampleFetch!==controller)return;exampleFetch=null;
    $("progress").hidden=$("cancel").hidden=true;
    status(timedOut?"Public example download timed out. Try again.":e.name==="AbortError"?"Example download cancelled.":"Public example unavailable: "+e.message+". Use Open demo or try another example.");
  }finally{clearTimeout(timeout);}
}
function installExamples(){
  const root=$("examplesList"),filter=$("examplesFilter"),count=$("examplesCount");
  for(const example of examples){
    const card=document.createElement("div");card.className="example-card";card.dataset.search=(example.label+" "+example.detail+" "+example.map).toLowerCase();
    const link=document.createElement("a");link.className="example-open";link.href="?example="+encodeURIComponent(example.id);link.dataset.example=example.id;
    const icon=document.createElement("span");icon.className="example-play";icon.setAttribute("aria-hidden","true");
    const title=document.createElement("span");title.className="example-title";
    const name=document.createElement("strong"),detail=document.createElement("small");name.textContent=example.label;detail.textContent=example.detail+" · "+(example.demo.bytes/1048576).toFixed(1)+" MiB"+(example.demo.entry?" ZIP":"");
    title.append(name,detail);link.append(icon,title);
    link.addEventListener("click",e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();void openExample(example);});
    const source=document.createElement("a");source.className="example-source";source.href=example.source;source.target="_blank";source.rel="noopener noreferrer";source.textContent="Source";source.title="Public source: "+example.label;source.setAttribute("aria-label",source.title);
    card.append(link,source);root.append(card);
  }
  const updateFilter=()=>{
    const query=filter.value.trim().toLowerCase();let shown=0;
    for(const card of root.children){card.hidden=!!query&&!card.dataset.search.includes(query);if(!card.hidden)shown++;}
    count.textContent=shown+" of "+examples.length+" recordings";
  };
  filter.addEventListener("input",updateFilter);updateFilter();
  const position=readExampleLink(location.search);
  if(position)void openExample(position.example,position);
}
$("demo").onchange = (e) => {const file=e.target.files[0];e.target.value="";decode(file);};
$("bsp").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (!meta) {
    status("Open a demo first.");
    return;
  }
  if (file.size > 64 * 1024 * 1024) {
    status("BSP exceeds 64 MiB.");
    return;
  }
  const oldManifest = mapManifest;
  reset3d();
  mapManifest = oldManifest;
  manualMap = true;updateShareButton();
  const token = viewRequest,
    gen = generation;
  const bytes = await file.arrayBuffer();
  if (token !== viewRequest || gen !== generation) return;
  mapBytes = bytes.slice(0);
  worker.postMessage({ kind: "map", bytes, source: "local" }, [bytes]);
};
$("sprayPlayer").onchange=updateSprayControls;
$("sprayArchive").onchange=async e=>{
  const file=e.target.files[0],instance=view3d,gen=generation;
  e.target.value="";
  if(!file||!instance||!sprayInventory.hashes.length)return;
  if(file.size>128*1024*1024){$("sprayStatus").textContent="HPAK exceeds 128 MiB.";return;}
  try{
    const bytes=await file.arrayBuffer();
    if(instance!==view3d||gen!==generation)return;
    const result=await instance.importSprayArchive(bytes,sprayInventory.hashes);
    if(instance!==view3d||gen!==generation)return;
    sprayArchiveBytes=bytes;
    $("sprayStatus").textContent=spraySummary()+" · recovered "+result.matched+"/"+result.requested+" digest-matched logos";
    draw();
  }catch(err){$("sprayStatus").textContent="HPAK not loaded: "+String(err.message||err);}
};
$("sprayWad").onchange=async e=>{
  const file=e.target.files[0],instance=view3d,gen=generation,slot=Number($("sprayPlayer").value);
  e.target.value="";
  if(!file||!instance||!(slot>=1&&slot<=32))return;
  if(file.size<1024||file.size>20480){$("sprayStatus").textContent="Expected a 1–20 KiB GoldSrc tempdecal.wad.";return;}
  try{
    const bytes=await file.arrayBuffer();
    if(instance!==view3d||gen!==generation)return;
    const result=await instance.importSprayWad(slot,bytes);
    if(instance!==view3d||gen!==generation)return;
    manualSprays.set(slot,bytes);
    $("sprayStatus").textContent="Manual slot "+slot+" logo: "+result.width+"×"+result.height+" (not verified)";
    updateSprayControls();draw();
  }catch(err){$("sprayStatus").textContent="Spray not loaded: "+String(err.message||err);}
};
$("sprayClear").onclick=async()=>{
  const slot=Number($("sprayPlayer").value),instance=view3d;
  if(!manualSprays.has(slot)||!instance)return;
  await instance.removeSprayWad(slot);
  if(instance!==view3d)return;
  manualSprays.delete(slot);
  $("sprayStatus").textContent=spraySummary();updateSprayControls();draw();
};
$("wad").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file || !mapBytes) return;
  if (file.size > 64 * 1024 * 1024) {
    status("WAD exceeds 64 MiB.");
    return;
  }
  const was3d = mode3d;
  const token = ++viewRequest,
    gen = generation;
  dispose3d();
  preparing3d = false;
  modelLoading = false;
  setMode3d(false);
  const bytes = await file.arrayBuffer();
  if (token !== viewRequest || gen !== generation) return;
  mapWad = bytes;
  $("view3").disabled = false;
  if (was3d) open3d();
  else status("Local WAD loaded.");
};
$("view2").onclick = () => {
  if(examplePlan){examplePlan.autoplay=false;if(!examplePlan.started)examplePlan.started=true;}
  if (preparing3d) {
    viewRequest++;
    preparing3d = false;
    dispose3d();
    $("view3").disabled = !mapBytes;
  }
  setMode3d(false);
};
$("view3").onclick = open3d;
for (const id of ["gamma3d", "brightness3d", "visibility3d", "shadowLift3d"])
  $(id).oninput = () => {
    $("gammaValue").value = Number($("gamma3d").value).toFixed(1);
    $("brightnessValue").value = Number($("brightness3d").value).toFixed(1);
    $("visibilityValue").value = $("visibility3d").value;
    $("shadowLiftValue").value = Math.round(Number($("shadowLift3d").value)*100)+"%";
    view3d?.gamma(Number($("gamma3d").value), Number($("brightness3d").value));
    view3d?.visibility(Number($("visibility3d").value));
    view3d?.shadowLift(Number($("shadowLift3d").value));
    schedule3d();
  };
$("freeCameraToggle").onclick=toggleFreeCamera;
$("chase").onclick=cycleCamera;
$("cancel").onclick = () => {
  if(exampleFetch){exampleFetch.abort();exampleFetch=null;$("progress").hidden=$("cancel").hidden=true;clearExampleUrl();status("Example download cancelled.");return;}
  ++generation;
  worker?.terminate();
  clearTimeout(timer);
  clear();
  $("progress").hidden = $("cancel").hidden = true;
  status("Decoding cancelled.");
  $("empty").textContent = "Open a demo to watch recorded players.";
};
$("play").onclick = toggle;
$("seek").oninput = (e) => seek(Number(e.target.value));
// TimelineZoom intentionally focuses its native accessible range on pointer
// down. In Photo Mode, return focus to the viewport after the gesture; a
// keyboard-only user can still tab to the range and operate it natively.
for(const type of ["pointerup","pointercancel"]){
 $("timelineRail").addEventListener(type,()=>{if(photoMode?.active&&document.activeElement===$("seek"))$("canvas3d")?.focus({preventScroll:true});});
}
$("speed").onchange = (e) => {
  audio.stop(time);
  speed = Number(e.target.value);updateDirector();
};
$("soundToggle").onclick = () => audio.setEnabled(!audio.enabled, time);
$("soundVolume").oninput = (e) => audio.setVolume(Number(e.target.value));
$("soundQuality").onchange=e=>audio.setQuality(e.target.value);
// Only boolean display/mix preferences are stored, never demo message text.
for(const [id,apply] of [["chatMessagesToggle",showRecordedMessages],["hudMessagesToggle",showRecordedMessages],["radioCallsToggle",()=>audio.setRadioEnabled($("radioCallsToggle").checked)],["announcementsToggle",()=>audio.setAnnouncementsEnabled($("announcementsToggle").checked)]]){
 const el=$(id);try{const saved=localStorage.getItem("replay."+id);if(saved!==null)el.checked=saved==="true";}catch{}
 el.onchange=()=>{try{localStorage.setItem("replay."+id,String(el.checked));}catch{}apply();};apply();
}
let hdSoundOperation=0,hdSoundPack=new Map(),hdSoundStorage="",hdSoundBusy=false;
function hdSoundStatus(note=""){
  const select=$("hdSoundSource");select.options[1].disabled=!hdSoundPack.size;
  $("hdSoundClear").disabled=hdSoundBusy||!hdSoundPack.size;
  $("hdSoundFolderButton").disabled=$("hdSoundFilesButton").disabled=hdSoundBusy;
  select.disabled=hdSoundBusy;
  const formats=[...new Set([...hdSoundPack.values()].map(({info})=>Math.round(info.rate/100)/10+" kHz/"+info.bits+"-bit"))].sort().join(" · ");
  $("hdSoundPackStatus").textContent=note||(hdSoundPack.size?hdSoundPack.size+" local effects · "+formats+(hdSoundStorage?" · "+hdSoundStorage:""):"No local pack imported.");
}
function setHdSoundSource(enabled){
  audio.setHdPack(hdSoundPack,enabled,time);$("hdSoundSource").value=enabled&&hdSoundPack.size?"local":"original";
}
async function importHdSounds(input){
  const files=Array.from(input.files||[]);input.value="";if(!files.length)return;
  const operation=++hdSoundOperation;hdSoundBusy=true;hdSoundStatus("Validating local WAV files…");
  try{
    const result=await importHdEffectPack(files);if(operation!==hdSoundOperation)return;
    if(!result.pack.size){hdSoundStatus("No compatible WAVs found ("+result.invalid+" invalid, "+result.skipped+" unmatched).");return;}
    hdSoundPack=result.pack;setHdSoundSource(true);hdSoundStorage="session only";
    try{await saveHdEffectPack(hdSoundPack);if(operation!==hdSoundOperation)return;hdSoundStorage="cached on this device";}catch{}
    const excluded=result.invalid+result.duplicates+result.overLimit;
    hdSoundStatus(hdSoundPack.size+" local effects · "+[...new Set([...hdSoundPack.values()].map(({info})=>Math.round(info.rate/100)/10+" kHz/"+info.bits+"-bit"))].join(" · ")+" · "+hdSoundStorage+(excluded?" · "+excluded+" invalid, duplicate, or over limit":""));
  }catch(e){if(operation===hdSoundOperation)hdSoundStatus(String(e?.message||"Could not import local pack"));}
  finally{if(operation===hdSoundOperation){hdSoundBusy=false;hdSoundStatus($("hdSoundPackStatus").textContent);}}
}
$("hdSoundSource").onchange=e=>setHdSoundSource(e.target.value==="local");
$("hdSoundFolderButton").onclick=()=>$("hdSoundFolder").click();
$("hdSoundFilesButton").onclick=()=>$("hdSoundFiles").click();
$("hdSoundFolder").onchange=e=>void importHdSounds(e.target);
$("hdSoundFiles").onchange=e=>void importHdSounds(e.target);
$("hdSoundClear").onclick=async()=>{
  const operation=++hdSoundOperation;hdSoundBusy=true;hdSoundPack=new Map();hdSoundStorage="";setHdSoundSource(false);hdSoundStatus("Removing local pack…");
  try{await saveHdEffectPack(hdSoundPack);if(operation===hdSoundOperation)hdSoundStatus("No local pack imported.");}catch{if(operation===hdSoundOperation)hdSoundStatus("Pack removed for this session; persistent storage could not be cleared.");}
  finally{if(operation===hdSoundOperation){hdSoundBusy=false;hdSoundStatus($("hdSoundPackStatus").textContent);}}
};
// Importing is an explicit choice; reopening starts in Original mode while
// previously imported high-rate assets remain ready locally for one-click use.
void (async()=>{
  const operation=hdSoundOperation;
  try{const pack=await loadHdEffectPack();if(operation!==hdSoundOperation)return;hdSoundPack=pack;hdSoundStorage=pack.size?"cached on this device":"";setHdSoundSource(false);hdSoundStatus();}
  catch{if(operation===hdSoundOperation)hdSoundStatus("No local pack imported; persistent storage unavailable.");}
})();
$("prev").onclick = () => jump(-1);
$("next").onclick = () => jump(1);
$("prevRound").onclick = () => jump(-1, true);
$("nextRound").onclick = () => jump(1, true);
$("radarGeometry").onchange=(e)=>{radar.setGeometryMode(e.target.value);draw();};
$("radarSoundRange").onchange=()=>draw();
$("radarSize").onchange = (e) => {
  radarSize = e.target.value;
  if(effectiveRadarSize()!=="off")lastVisibleRadar=radarSize;
  applyHudMode();
  draw();
};
$("radarCanvas").addEventListener("click",e=>{
  if($("radarBox").hidden)return;
  const slot=radar.hitPlayer($("radarCanvas"),e.clientX,e.clientY);
  if(slot!=null){e.stopPropagation();choosePlayer(slot);}
});
$("radarCanvas").addEventListener("pointermove",e=>{
  $("radarCanvas").style.cursor=radar.hitPlayer($("radarCanvas"),e.clientX,e.clientY)!=null?"pointer":"default";
});
compactRadarLayout.addEventListener("change", () => {
  if (radarSize !== "auto") return;
  applyHudMode();
  draw();
});
$("rosterMode").onchange = (e) => {
  rosterMode = e.target.value;
  applyHudMode();
};
$("barsSize").onchange = (e) => {
  $("viewer").style.setProperty("--bar-scale", e.target.value);
};
try {
  const saved=localStorage.getItem("replay.fpsLimit");
  if(["0","30","60","120"].includes(saved)){$("fpsLimit").value=saved;fpsLimit=Number(saved);}
}catch{}
function syncFirstPersonFov(){
 const label=customFirstPersonFov===null?"Recorded":customFirstPersonFov+"°";
 $("firstPersonFovValue").textContent=label;
 $("firstPersonFov").setAttribute("aria-valuetext",label);
 $("firstPersonFovReset").disabled=customFirstPersonFov===null;
}
try{
 const saved=Number(localStorage.getItem("replay.firstPersonFov"));
 if(Number.isInteger(saved)&&saved>=20&&saved<=179){customFirstPersonFov=saved;$("firstPersonFov").value=String(saved);}
}catch{}
syncFirstPersonFov();
$("firstPersonFov").oninput=()=>{customFirstPersonFov=Number($("firstPersonFov").value);syncFirstPersonFov();schedule3d();};
$("firstPersonFov").onchange=()=>{try{localStorage.setItem("replay.firstPersonFov",String(customFirstPersonFov??0));}catch{}};
$("firstPersonFovReset").onclick=()=>{customFirstPersonFov=null;$("firstPersonFov").value="90";syncFirstPersonFov();try{localStorage.removeItem("replay.firstPersonFov");}catch{}schedule3d();};
$("fpsLimit").onchange = (e) => {
  fpsLimit = Number(e.target.value);
  lastRenderedAt = 0;lastRequestedAt=-Infinity;performancePanel?.sync();
  try{localStorage.setItem("replay.fpsLimit",String(fpsLimit));}catch{}
};
$("gpuBackend").onchange = $("renderThread").onchange = $("antiAlias").onchange = () => {
  if (!mode3d) return;
  dispose3d();
  setMode3d(false);
  void open3d();
};
$("rightHand").onchange = (e) => {
  view3d?.hand(e.target.value === "right");
  draw();
};
function toggleDirector(value){
  setDirectorEnabled(value);
  if(meta&&frame){updateHUD();updateAudioListener();draw();}
  shortcutToggle("Auto Director",directorEnabled);
}
$("directorFollow").onchange=e=>toggleDirector(e.target.checked);
$("directorAuto").onclick=()=>toggleDirector(!directorEnabled);
$("directorTimescale").onchange=e=>{directorRate=e.target.checked;lastDirectorScale=directorRate?director.at(time).scale:1;audio.stop(time);updateDirector();shortcutToggle("Recorded slow motion",directorRate);};
$("flashMode").onchange=(e)=>{replayFlash=e.target.value==="estimated";$("flashEstimate").hidden=true;draw();};
$("aimHistoryToggle").onchange=e=>{aimHistoryEnabled=e.target.checked;aimHistoryRetry="";$("aimHistoryMs").disabled=!aimHistoryEnabled;if(aimHistoryEnabled){urgentFrame=true;request();}draw();};
$("aimHistoryMs").onchange=e=>{aimHistoryMs=aimHistoryLength(e.target.value);aimHistoryRetry="";e.target.value=aimHistoryMs;if(aimHistoryEnabled){urgentFrame=true;request();}draw();};
function syncAimReviewControls(){
  $("noRecoil").checked=!replayPunch;
  $("noSpread").checked=replayNoSpread;
  $("cameraPunch").value=replayPunch?"on":"off";
  $("noSpreadSetting").checked=replayNoSpread;
  $("hltvRecoilEstimateToggle").checked=hltvRecoilEstimateEnabled;
  $("hltvRecoilEstimateToggle").disabled=replayPunch||!meta?.hltv;
}
function setNoRecoil(value){replayPunch=!value;syncAimReviewControls();if(value&&hltvRecoilEstimateEnabled&&meta?.hltv){hltvRecoilRetry="";urgentFrame=true;request();}draw();shortcutToggle("No Recoil",value);}
function setNoSpread(value){replayNoSpread=value;syncAimReviewControls();draw();shortcutToggle("No Spread",value);}
$("cameraPunch").onchange=e=>setNoRecoil(e.target.value==="off");
$("noRecoil").onchange=e=>setNoRecoil(e.target.checked);
$("noSpreadSetting").onchange=e=>setNoSpread(e.target.checked);
$("noSpread").onchange=e=>setNoSpread(e.target.checked);
$("hltvRecoilEstimateToggle").onchange=e=>{hltvRecoilEstimateEnabled=e.target.checked;hltvRecoilRetry="";if(hltvRecoilEstimateEnabled){urgentFrame=true;request();}draw();};
syncAimReviewControls();
function setSoundEsp(enabled){soundEspEnabled=enabled;$("soundEspToggle").checked=enabled;if(enabled&&!soundEspIndex)soundEspIndex=new SoundEspIndex(soundEspReceipts);else if(!enabled)soundEspIndex=null;draw();shortcutToggle("Sound ESP",enabled);}
$("soundEspToggle").onchange=e=>setSoundEsp(e.target.checked);
$("gazeBeams").onchange=(e)=>{replayGazeBeams=e.target.checked;draw();};
$("weaponBob").onchange=(e)=>{replayBob=e.target.value==="on";draw();};
$("bulletMarks").onchange=(e)=>{replayEstimatedDecals=e.target.value==="estimated";draw();};
$("scopeStyle").onchange=(e)=>{scopeStyle=e.target.value;draw();};
$("hudMode").onchange = (e) => {
  if(e.target.value==="clean"&&replayLayout?.profile!=="clean"){replayLayout.selectProfile("clean");return;}
  if(replayLayout?.profile==="clean"&&e.target.value!=="clean"){const chosen=e.target.value;replayLayout.selectProfile(lastViewingProfile);e.target.value=chosen;}
  hudMode = e.target.value;
  applyHudMode();
  draw();
};
$("classicPlayer").onchange = (e) => choosePlayer(Number(e.target.value));
function applyLightingPreset(gamma, brightness, visibility, lift) {
  $("gamma3d").value = gamma;
  $("brightness3d").value = brightness;
  $("visibility3d").value = visibility;
  $("shadowLift3d").value = lift;
  $("gamma3d").oninput();
}
$("lightingReset").onclick = () => applyLightingPreset("2.7","1.5","48",".75");
$("lightingNative").onclick = () => applyLightingPreset("2.2","1.0","0","0");
$("reset").onclick = () => {
  leaveFreeCamera();setDirectorEnabled(false);
  selected = 0;
  updateAudioListener();
  updateHUD();
  draw();
};
let fullscreenPending=false,autoNativePending=false;
const fullscreenControls=$("viewer").querySelector(".controls");
let fullscreenIdleTimer,fullscreenPointerHeld=false,fullscreenPointerOverControls=false;
const fullscreenActive=()=>document.fullscreenElement===$("viewer")||$("viewer").classList.contains("immersive");
function controlsBusy(){
  return !!photoMode?.active||!!replayContextMenu?.open||fullscreenPointerHeld||fullscreenPointerOverControls||
    !!fullscreenControls.querySelector(":focus-visible,#observerSettings[open]")||
    !!$("viewer").querySelector("dialog[open]")||!$("shortcutHelp").hidden||chatHistory.open;
}
function fullscreenControlsAwake(){
  clearTimeout(fullscreenIdleTimer);
  const viewer=$("viewer");
  viewer.dataset.controlsIdle="false";fullscreenControls.inert=false;
  if(document.hidden||!fullscreenActive()||!meta)return;
  fullscreenIdleTimer=setTimeout(function idle(){
    if(document.hidden||!fullscreenActive()||!meta)return;
    if(controlsBusy()){fullscreenIdleTimer=setTimeout(idle,500);return;}
    roundPreview.hide();viewer.dataset.controlsIdle="true";fullscreenControls.inert=true;
  },2500);
}
function fullscreenModeChanged(){
  wakeLock?.sync();
  fullscreenPointerHeld=fullscreenPointerOverControls=false;
  fullscreenControlsAwake();
  setControl($("fullscreen"),fullscreenActive()?"exitFullscreen":"fullscreen",fullscreenActive()?"Exit fullscreen":"Fullscreen","F");
}
const viewerPointer=$("viewer");
viewerPointer.addEventListener("pointermove",e=>{
  if(!fullscreenActive())return;
  fullscreenPointerOverControls=e.pointerType==="mouse"&&fullscreenControls.contains(e.target);
  fullscreenControlsAwake();
},{passive:true});
viewerPointer.addEventListener("pointerdown",e=>{
  if(!fullscreenActive())return;
  fullscreenPointerHeld=true;fullscreenPointerOverControls=e.pointerType==="mouse"&&fullscreenControls.contains(e.target);fullscreenControlsAwake();
},{passive:true});
for(const event of ["pointerup","pointercancel"])window.addEventListener(event,()=>{
  if(fullscreenPointerHeld){fullscreenPointerHeld=false;if(fullscreenActive())fullscreenControlsAwake();}
},{passive:true});
viewerPointer.addEventListener("pointerleave",()=>{fullscreenPointerOverControls=false;if(fullscreenActive())fullscreenControlsAwake();});
viewerPointer.addEventListener("focusin",()=>{if(fullscreenActive())fullscreenControlsAwake();});
viewerPointer.addEventListener("wheel",()=>{if(fullscreenActive())fullscreenControlsAwake();},{passive:true});
window.addEventListener("blur",()=>{fullscreenPointerHeld=fullscreenPointerOverControls=false;if(fullscreenActive())fullscreenControlsAwake();});
document.addEventListener("keydown",e=>{if(fullscreenActive()&&(e.key==="Tab"||e.key==="Escape"))fullscreenControlsAwake();},true);
new ResizeObserver(()=>viewerPointer.style.setProperty("--hud-controls",fullscreenControls.offsetHeight+"px")).observe(fullscreenControls);
function setImmersive(enabled,notice=true){
  $("viewer").classList.toggle("immersive",enabled);document.body.classList.toggle("replay-immersive",enabled);
  fullscreenModeChanged();
  draw();if(meta&&notice)shortcutToggle("Immersive view",enabled);
}
// Automatic entry first uses the existing immersive viewport, so a denied
// native Fullscreen API never leaves a rotated phone with a tiny player.
// Try native fullscreen in the actual orientation-change event if allowed.
function enterRotationFullscreen(native){
  const viewer=$("viewer");
  if(fullscreenActive()||document.fullscreenElement||fullscreenPending)return false;
  setImmersive(true);
  if(native&&typeof viewer.requestFullscreen==="function"&&!autoNativePending){
    autoNativePending=true;
    void (async()=>{
      try{
        await viewer.requestFullscreen();
        if(document.fullscreenElement!==viewer)return;
        if(rotationFullscreen?.owned)setImmersive(false,false);
        else{try{await document.exitFullscreen();}catch{}}
      }catch{}finally{autoNativePending=false;}
    })();
  }
  return true;
}
function exitRotationFullscreen(){
  if($("viewer").classList.contains("immersive"))setImmersive(false);
  if(document.fullscreenElement===$("viewer"))void document.exitFullscreen().catch(()=>{});
}
$("fullscreen").onclick=async()=>{
  const viewer=$("viewer");
  if(fullscreenPending)return;
  // A manual exit wins over orientation, including a pending native request.
  rotationFullscreen?.manualExit();
  if(viewer.classList.contains("immersive")){setImmersive(false);if(document.fullscreenElement===viewer)try{await document.exitFullscreen();}catch{}return;}
  if(document.fullscreenElement){try{await document.exitFullscreen();}catch{}return;}
  if(autoNativePending)return;
  fullscreenPending=true;
  try{if(typeof viewer.requestFullscreen==="function"){try{await viewer.requestFullscreen();if(document.fullscreenElement===viewer)return;}catch{}}setImmersive(true);}
  finally{fullscreenPending=false;}
};
const scoreboardRoundCache=new WeakMap();
function updateScoreboard(){
  const target=$("scoreboardRows"),table=$("scoreboard");if(!target||!table||table.hidden)return;
  const rows=scoreboardAllRows.slice().sort((a,b)=>(a.team==="CT"?0:a.team==="TERRORIST"?1:2)-(b.team==="CT"?0:b.team==="TERRORIST"?1:2)||(b.kills??-1)-(a.kills??-1)||a.slot-b.slot);
  const s=scoreboardState||{},opponents=rows.filter(p=>p.team==="TERRORIST"),weapons=[...new Set(rows.flatMap(p=>Object.keys(s.weaponKills?.[p.identity]||{})))].sort((a,b)=>rows.reduce((n,p)=>n+(s.weaponKills?.[p.identity]?.[b]||0)-(s.weaponKills?.[p.identity]?.[a]||0),0)).slice(0,12);
  let roundData=scoreboardRoundCache.get(timeline);
  if(!roundData){roundData={segments:replayTimelineSegments(timeline,meta.start,meta.end).filter(r=>r.result&&r.number!=null),restarts:timeline.events.filter(e=>e.kind==="roundOutcome"&&e.result==="RESTART").map(e=>e.time)};scoreboardRoundCache.set(timeline,roundData);}
  const lastRestart=roundData.restarts.findLast(t=>t<=time)??-Infinity;
  const roundHistory=roundData.segments.filter(r=>r.end<=time&&r.end>lastRestart);
  const signature=JSON.stringify([scoreboardTab,rows,s.duels,s.weaponKills,roundHistory,s.scores]);if(signature===scoreboardSignature)return;scoreboardSignature=signature;
  const columns={match:["Player","HP","Armor","Equipment","Clip","Money","K / Frags","D","A","+/−","K/D Ratio","HS%"],combat:["Player","Recorded kills","Deaths","Headshots","HS %","Teamkills","Suicides","Ping","Loss","Recorded damage taken","Observed HP lost","Location","Observer"],duels:["CT / opponent",...opponents.map(p=>p.name)],weapons:["Player",...weapons,"Total recorded kills"],economy:["Player","Money","Armor","Weapon","Clip","Reserve","Gear"]}[scoreboardTab];
  const showAdr=!!fastcupAdr?.hasReports&&["match","combat"].includes(scoreboardTab);if(showAdr)columns.push("ADR");
  $("scoreboardColumns").replaceChildren(...columns.map(label=>{const th=document.createElement("th");th.scope="col";th.textContent=label;return th;}));
  const missing=meta?.hltv
    ?"This HLTV recording does not identify per-player armor, magazine counts, or damage dealt. — means not recorded."
    :"Armor and clip are available only for the recorded POV when transmitted. — means not recorded.";
  $("scoreboardHint").textContent={match:missing,combat:"Observed HP lost sums decreases in reported health, not damage dealt; it can miss losses between reports.",duels:"Kills for each CT against each T, followed by the reverse count. Recorded DeathMsg only.",weapons:"Kills grouped by the weapon explicitly recorded in DeathMsg, not inferred hits.",economy:missing+" Held weapon is not a full inventory."}[scoreboardTab]+(showAdr?" ADR: recorded private FASTCUP POV only; * partial (unreported rounds excluded).":"");
  const rounds=document.createElement("div");rounds.id="scoreboardRounds";rounds.className="scoreboard-rounds";rounds.setAttribute("aria-label","Recorded round outcomes");rounds.replaceChildren(...roundHistory.map(r=>{const b=document.createElement("button");b.type="button";b.className=r.result==="CT"?"ct":r.result==="TERRORIST"?"t":"draw";b.textContent=String(r.number);b.append(roundOutcomeGlyph(r.reason));b.dataset.reason=r.reason??"unknown";b.title=roundOutcomeTitle(r);b.setAttribute("aria-label",b.title);b.onclick=()=>seek(r.end);return b;}));
  const playerRow=p=>{
    const row=document.createElement("tr");row.className="scoreboard-player-row "+(p.team==="CT"?"ct":p.team==="TERRORIST"?"t":"");
    const ratio=Number.isFinite(p.kills)&&Number.isFinite(p.deaths)&&p.deaths>0?(p.kills/p.deaths).toFixed(2):"—";
    const label=(p.hotkey!=null?p.hotkey+" · ":"")+p.name,c=p.combat,delta=Number.isFinite(p.kills)&&Number.isFinite(p.deaths)?p.kills-p.deaths:null, cash=p.account==null?"—":"$"+p.account.toLocaleString("en-US"),hs=c?.kills>0?(100*c.headshots/c.kills).toFixed(0)+"%":"—";
    const weaponName=p.weapon?.replace(/^models\/p_/,"").replace(/\.mdl$/,"")??"—";
    const noMagazine=["knife","hegrenade","flashbang","smokegrenade","c4"].includes(weaponName)||p.clipSource&&p.clip===null;
    const clipLabel=p.clip??(noMagazine?"N/A":"—");
    const data=scoreboardTab==="match"?[label,p.health??"—",p.armor??"—",weaponName,clipLabel,cash,p.kills??"—",p.deaths??"—","—",delta===null?"—":(delta>0?"+":"")+delta,ratio,hs]:scoreboardTab==="combat"?[label,c?.kills??"—",c?.deaths??"—",c?.headshots??"—",hs,c?.teamkills??"—",c?.suicides??"—",p.network?.ping??"—",p.network?.loss==null?"—":p.network.loss+"%",p.damageReceived?.health??"—",p.observedHealthLoss??"—",p.location||"—",p.spectating==null?"—":p.spectating?"Spectating":"Player"]:scoreboardTab==="duels"?[label,...opponents.map(o=>`${s.duels?.[p.identity+":"+o.identity]??0} : ${s.duels?.[o.identity+":"+p.identity]??0}`)]:scoreboardTab==="weapons"?[label,...weapons.map(w=>s.weaponKills?.[p.identity]?.[w]??0),c?.kills??0]:[label,cash,p.armor??"—",weaponName,clipLabel,p.ammo??"—",[p.flags&2?"C4":"",p.flags&8?"Kit":""].filter(Boolean).join(" · ")||"—"];
    if(showAdr)data.push(adrText(p.adr));
    for(let i=0;i<data.length;i++){const td=document.createElement("td");td.textContent=data[i];if(i===0){td.className="scoreboard-player";td.title=p.name;}if(columns[i]==="Money")td.className="scoreboard-money";if(columns[i]==="ADR"){td.className="scoreboard-adr";td.title=adrTitle(p.adr);if(p.adr)td.dataset.adrReports=String(p.adr.count);}if((columns[i]==="Weapon"||columns[i]==="Equipment")&&p.weapon){td.replaceChildren(weaponGlyph(p.weapon,true));for(const item of p.inventory||[]){if(item!==p.weapon&&!p.weapon.endsWith('/p_'+item+'.mdl'))td.append(weaponGlyph(item,true));}if(p.flags&2)td.append(weaponGlyph("c4",true));if(p.flags&8)td.append(weaponGlyph("defuser",true));}if(columns[i]==="Clip")td.title=p.clipSource?"Recorded "+p.clipSource:noMagazine?"This weapon has no magazine":"Clip not recorded by this demo";if(columns[i]==="Armor")td.title=p.armor==null?"Armor not recorded for this player":"Recorded Battery";if(columns[i]==="Observed HP lost")td.title="Sum of decreases between individual reported health values since last recorded restart; includes non-combat losses and can miss unobserved damage.";if(columns[i]==="Reserve")td.title=p.ammoSource?"Recorded "+p.ammoSource:"Reserve not recorded";row.append(td);}
    return row;
  };
  const grouped=[];
  const roundRow=document.createElement("tr"),roundCell=document.createElement("td");
  roundRow.className="scoreboard-round-row";roundCell.colSpan=columns.length;roundCell.append(rounds);roundRow.append(roundCell);
  let roundsPlaced=false;
  for(const [team,name] of [["CT","Counter-Terrorists"],["TERRORIST","Terrorists"],["UNKNOWN","Unassigned"]]){
    if(scoreboardTab==="duels"&&team!=="CT")continue;
    const members=rows.filter(p=>team==="UNKNOWN"?!["CT","TERRORIST"].includes(p.team):p.team===team);if(!members.length)continue;
    const row=document.createElement("tr"),th=document.createElement("th");row.className="scoreboard-team "+(team==="CT"?"ct":team==="TERRORIST"?"t":"");th.colSpan=columns.length;const score=document.createElement("strong");score.textContent=s.scores?.[team]??"—";th.append(score,document.createTextNode("  "+name));row.append(th);grouped.push(row,...members.map(playerRow));
    if(team==="CT"&&roundHistory.length){grouped.push(roundRow);roundsPlaced=true;}
  }
  if(!roundsPlaced&&roundHistory.length)grouped.push(roundRow);
  target.replaceChildren(...grouped);
}
for(const tab of document.querySelectorAll("[data-score-tab]"))tab.addEventListener("click",()=>{scoreboardPinned=true;scoreboardTab=tab.dataset.scoreTab;for(const b of document.querySelectorAll("[data-score-tab]"))b.setAttribute("aria-selected",String(b===tab));scoreboardSignature="";showScoreboard();});
$("scoreboardClose").onclick=()=>{scoreboardPinned=scoreboardHeld=false;showScoreboard();};
function showScoreboard(){
  const el=$("scoreboard");if(!el)return;
  el.hidden=!(scoreboardHeld||scoreboardPinned);
  $("scoreboardToggle")?.setAttribute("aria-pressed",String(!el.hidden));
  if(!el.hidden){scoreboardSignature="";updateScoreboard();}
}
if($("scoreboardToggle"))$("scoreboardToggle").onclick=()=>{scoreboardPinned=!scoreboardPinned;showScoreboard();};
if($("xrayToggle"))$("xrayToggle").onclick=()=>{xrayEnabled=!xrayEnabled;$("xrayToggle").setAttribute("aria-pressed",String(xrayEnabled));draw();};
const shortcuts=[
 ["Shift+P","Enter / exit Photo Mode"],["Space","Play / pause"],["← / →","Seek ±5 seconds"],["J / L","Seek ±15 seconds"],["Shift+I / Shift+O","Set repeat A / B"],["Shift+L","Toggle A–B repeat"],[", / .","Step at selected speed (1× exact; hold to scrub)"],["Q / E","Slower / faster"],["[ / ]","Previous / next round"],["R","Restart current round"],["N / Shift+N","Next / previous kill"],["End","End of recording"],["1–0","Choose player"],["↑ / ↓","Adjacent available player"],["C","Cycle first-person → chase → free camera"],["O","Free spectator camera"],["W A S D / Q E / Shift","Free camera: fly, descend / ascend, boost"],["Drag","Free camera: look around"],["Wheel / pinch","Observer zoom in 3D"],["Double-click","Reset 3D observer zoom"],["A","Toggle Auto Director (D also works outside free camera)"],["V","3D / 2D"],["F","Fullscreen"],["Right click / Shift+F10","Fullscreen replay actions"],["Touch and hold","Fullscreen replay actions on touch screens"],["Tab","Match scoreboard"],["Y","Recorded chat history"],["X","Player outlines"],["G","Grenade trails"],["Z","Sound ESP"],["B","Radar"],["H","HUD panels"],["P","Player key labels"],["K","Observed player actions"],["I","POV analysis"],["M","Sound"],["?","Keyboard shortcuts"],["Esc","Close panel / immersive view / auto follow"]
];
const shortcutLayoutNote=document.createElement("small");shortcutLayoutNote.className="muted";shortcutLayoutNote.textContent="Shortcuts follow physical keys, regardless of keyboard language.";$("shortcutGrid").before(shortcutLayoutNote);
$("shortcutGrid").replaceChildren(...shortcuts.map(([key,label])=>{const row=document.createElement("div"),k=document.createElement("kbd"),span=document.createElement("span");k.textContent=key;span.textContent=label;row.append(k,span);return row;}));
function showHelp(value){$("shortcutHelp").hidden=!value;$("helpToggle").setAttribute("aria-pressed",String(value));if(value)$("helpClose").focus();}
$("helpToggle").onclick=()=>showHelp($("shortcutHelp").hidden);$("helpClose").onclick=()=>showHelp(false);
$("trailsToggle").onclick=()=>{grenadeTrailsEnabled=!grenadeTrailsEnabled;$("trailsToggle").setAttribute("aria-pressed",String(grenadeTrailsEnabled));draw();};
let shortcutToastTimer;
function shortcutNotice(label,duration=1300){
  const el=$("shortcutToast");clearTimeout(shortcutToastTimer);
  el.textContent=label;el.hidden=false;
  shortcutToastTimer=setTimeout(()=>{el.hidden=true;},duration);
}
function shortcutToggle(label,value){shortcutNotice(label+(value?" on":" off"));}
function playerNotice(){const player=currentRows.find(p=>p.slot===selected);shortcutNotice(player?player.name:"Auto follow");}
function isTextControl(e){return e.target?.matches?.("input,textarea,select")||e.target?.isContentEditable;}
function speedStep(dir){const el=$("speed"),i=Math.max(0,Math.min(el.options.length-1,el.selectedIndex+dir));el.selectedIndex=i;el.dispatchEvent(new Event('change'));}
function nextPlayer(dir){const rows=currentRows.filter(p=>p.visible);if(!rows.length)return;const i=rows.findIndex(p=>p.slot===selected);choosePlayer(rows[(i<0?(dir>0?0:rows.length-1):(i+dir+rows.length)%rows.length)].slot);}
document.addEventListener("keydown", (e) => {
  if(!inspector.open&&$("shortcutHelp").hidden&&photoMode?.handleKey(e))return;
  if(photoMode?.active&&e.code!=="KeyF"&&e.code!=="Space"&&!["ArrowLeft","ArrowRight","Comma","Period"].includes(e.code))return;
  if(e.key==="Escape"&&jumpInspector?.open){e.preventDefault();jumpInspector.hide();return;}
  if(replayLayout?.handleKey(e))return;
  // Native keyboard scrolling/focus and select controls work in the history.
  // Escape closes it before any fullscreen or camera action.
  if(chatHistory.open){
    if(e.key==="Escape"||e.code==="KeyY"&&!e.isComposing&&e.keyCode!==229&&!isTextControl(e)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
      e.preventDefault();chatHistory.close();showRecordedMessages();
    }
    return;
  }
  const frameFromControl=!e.shiftKey&&["Comma","Period"].includes(e.code)&&(["seek","speed","jumpGraph"].includes(e.target?.id)||photoMode?.active&&e.target?.matches?.("input[type=range],input[type=checkbox],input[type=radio]"));
  const loopFromTimeline=e.shiftKey&&["KeyI","KeyO","KeyL"].includes(e.code)&&["seek","speed","jumpGraph"].includes(e.target?.id);
  if(inspector.open||e.isComposing||e.keyCode===229||e.ctrlKey||e.altKey||e.metaKey||isTextControl(e)&&!frameFromControl&&!loopFromTimeline)return;
  const key=shortcutKey(e);
  if(key==="?"||key==="f1"){e.preventDefault();showHelp($("shortcutHelp").hidden);shortcutToggle("Help",!$("shortcutHelp").hidden);return;}
  if(!$("shortcutHelp").hidden){if(key==="escape"){e.preventDefault();showHelp(false);shortcutNotice("Help closed");}return;}
  if(key==="tab"&&meta&&!e.shiftKey){e.preventDefault();scoreboardHeld=true;showScoreboard();if(!e.repeat)shortcutNotice("Scoreboard");return;}
  if(key==="escape"){
    if(scoreboardPinned||scoreboardHeld){scoreboardPinned=scoreboardHeld=false;showScoreboard();shortcutNotice("Scoreboard closed");return;}
    if(measurement?.active){e.preventDefault();measurement.close();return;}
    if(freeCamera.active){e.preventDefault();toggleFreeCamera();return;}
    if($("viewer").classList.contains("immersive")){e.preventDefault();rotationFullscreen?.manualExit();setImmersive(false);return;}
    if(!document.fullscreenElement){setDirectorEnabled(false);selected=0;updateAudioListener();updateHUD();draw();shortcutNotice("Auto follow");}
    return;
  }
  if(!meta)return;
  if(e.shiftKey&&["KeyI","KeyO","KeyL"].includes(e.code)){e.preventDefault();if(!e.repeat){if(e.code==="KeyL")toggleReviewLoop();else markReviewLoop(e.code==="KeyI"?"a":"b");}return;}
  if(e.code==="KeyY"){e.preventDefault();if(!e.repeat)chatHistory.show(true);return;}
  if(mode3d&&e.code==="KeyO"){e.preventDefault();if(!e.repeat)toggleFreeCamera();return;}
  if(freeCamera.keyDown(e))return;
  if(e.code==="Space"&&photoMode?.active&&e.target?.closest?.("#photoCameraLane button"))return;
  if(e.code==="Space"){e.preventDefault();if(!e.repeat){toggle();shortcutNotice(playing?"Play":"Paused");}return;}
  if(key==="arrowleft"||key==="arrowright"){e.preventDefault();const delta=(key==="arrowleft"?-5:5)*(e.shiftKey?0.2:1);seek(time+delta);shortcutNotice((delta>0?"+":"−")+Math.abs(delta)+" s");return;}
  if(key==="j"||key==="l"){e.preventDefault();seek(time+(key==="j"?-15:15));shortcutNotice(key==="j"?"−15 s":"+15 s");return;}
  if(key===","||key==="."||!e.shiftKey&&["Comma","Period"].includes(e.code)){
    // Physical comma/period are Б/Ю on a Russian keyboard. B stays radar;
    // Shift+comma/period still selects playback speed on English layouts.
    e.preventDefault();if(!e.repeat)startFrameStep(e.code||key,e.code==="Comma"||key===","?-1:1);return;
  }
  if(key==="q"||key==="e"||key==="<"||key===">"){e.preventDefault();speedStep(key==="q"||key==="<"?-1:1);shortcutNotice("Speed "+speedLabel(speed));return;}
  if(key==="arrowup"||key==="arrowdown"){e.preventDefault();nextPlayer(key==="arrowup"?-1:1);playerNotice();return;}
  if(key==="[") {e.preventDefault();jump(-1,true);shortcutNotice("Previous round");return;}
  if(key==="]") {e.preventDefault();jump(1,true);shortcutNotice("Next round");return;}
  if(key==="r"){e.preventDefault();const start=timeline.roundStarts.findLast(r=>r.time<=time);seek(start?.time??meta.start);shortcutNotice("Restart round");return;}
  if(key==="n"){e.preventDefault();jump(e.shiftKey?-1:1);shortcutNotice(e.shiftKey?"Previous kill":"Next kill");return;}
  if(key==="end"){e.preventDefault();seek(meta.end);shortcutNotice("End of recording");return;}
  if(key==="f"){e.preventDefault();$("fullscreen").click();return;}
  if(key==="v"){e.preventDefault();if(mode3d){$("view2").click();shortcutNotice("2D overview");}else if(!$("view3").disabled){shortcutNotice("Loading 3D…");void Promise.resolve(open3d()).then(()=>shortcutNotice(mode3d?"3D view":"3D unavailable"));}else shortcutNotice("3D unavailable");return;}
  if(!freeCamera.active&&["KeyA","KeyD"].includes(e.code)){
    e.preventDefault();if(!e.repeat){if(!$("directorAuto").disabled)toggleDirector(!directorEnabled);else shortcutNotice("No recorded director");}return;
  }
  if(e.code==="KeyC"&&mode3d){e.preventDefault();if(!e.repeat)cycleCamera();return;}
  if(key==="m"){e.preventDefault();$("soundToggle").click();shortcutNotice($("soundToggle").disabled?"Sound unavailable":audio.enabled?"Sound on":"Sound off");return;}
  if(key==="x"){e.preventDefault();$("xrayToggle")?.click();shortcutToggle("X-ray",xrayEnabled);return;}
  if(e.code==="KeyZ"&&mode3d){e.preventDefault();if(!e.repeat)setSoundEsp(!soundEspEnabled);return;}
  if(key==="g"){e.preventDefault();$("trailsToggle").click();shortcutToggle("Grenade trails",grenadeTrailsEnabled);return;}
  if(key==="b"){e.preventDefault();$("radarSize").value=effectiveRadarSize()==="off"?(radarDisplay(lastVisibleRadar,compactRadarLayout.matches).size==="off"?(compactRadarLayout.matches?"small":"auto"):lastVisibleRadar):"off";$("radarSize").dispatchEvent(new Event("change"));shortcutToggle("Radar",effectiveRadarSize()!=="off");return;}
  if(key==="i"){e.preventDefault();if(!meta.hltv)shortcutToggle("POV analysis",povAnalysis.toggle());else shortcutNotice("No original HLTV input");return;}
  if(key==="k"){e.preventDefault();shortcutToggle("Player actions",playerActions.toggle());return;}
  if(key==="p"){e.preventDefault();const hidden=$("viewer").classList.toggle("hide-player-keys");shortcutToggle("Player keys",!hidden);return;}
  if(key==="h"){e.preventDefault();replayLayout.selectProfile(replayLayout.profile==="clean"?lastViewingProfile:"clean");return;}
  if(/^[0-9]$/.test(key)&&keySlots.has(key)){
    e.preventDefault();const slot=keySlots.get(key);if(currentRows.some(p=>p.slot===slot&&p.visible)){choosePlayer(slot);playerNotice();}else shortcutNotice("Player unavailable");
  }
});
document.addEventListener("keyup",e=>{photoMode?.keyUp(e);freeCamera.keyUp(e);releaseFrameStep(e.code||e.key);if(e.key==="Tab"){scoreboardHeld=false;showScoreboard();}});
window.addEventListener("blur",()=>{releaseFrameStep();scoreboardHeld=false;showScoreboard();});
document.addEventListener("fullscreenchange",()=>{rotationFullscreen?.observeExit();fullscreenModeChanged();draw();if(meta)shortcutToggle("Fullscreen",!!document.fullscreenElement);});
new ResizeObserver(()=>{if(!mode3d)draw();}).observe(canvas);
new ResizeObserver(() => {
  renderSize = null;
  if (mode3d) schedule3d();
}).observe($("view3d"));
document.addEventListener("dragover", (e) => {
  if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
});
document.addEventListener("drop", (e) => {
  e.preventDefault();
  const f = e.dataTransfer?.files[0];
  if (f?.name.toLowerCase().endsWith(".dem")) decode(f);
});
document.addEventListener("visibilitychange", () => {
  if(movementTechniqueMap(meta))worker?.postMessage({kind:"movementTechniqueVisibility",visible:!document.hidden});
  if(document.hidden){
    const wasPlaying=playing||previewBuffering||hiddenPlayIntent;
    cancelFrameStep();viewportZoom.finish();cancelScheduledDraws();lastModelScanSnapshot=null;clearTimeout(fullscreenIdleTimer);
    if(playing||previewBuffering)stop(false);
    hiddenPlayIntent=wasPlaying;
    performancePanel?.sync();return;
  }
  const resume=hiddenPlayIntent;hiddenPlayIntent=false;
  performancePanel?.sync();if(!meta)return;if(fullscreenActive())fullscreenControlsAwake();
  // A hidden in-flight reply may have updated the logical snapshot without
  // presenting it. One visible invalidation restores the exact still image.
  renderSize=null;if(frame){updateHUD();updateAudioListener();}draw();if(requestedTime!==time||!frame||urgentFrame)request();
  if(resume)toggle();
  startVisibleExample();
});
const hoverReplay=$("viewer");
hoverReplay.addEventListener("pointerover",e=>{
  if(document.hidden||playing||!meta||e.pointerType==="touch")return;
  const interactive=e.target.closest?.("button,input,select,summary,.field");
  if(interactive&&!interactive.contains(e.relatedTarget))draw();
});
// Only review presentation options are profile-specific. Match and Review
// remember their own values during the session; Clean is strictly visual.
// Time, target, 2D/3D, zoom, decoder, audio, and shared layer choices survive.
let lastViewingProfile="match";
const defaultReviewProfile={aimHistory:false,noRecoil:false,noSpread:false,soundEsp:false,rays:false,estimate:false,hud:"broadcast"};
const profileState=new Map([["review",{...defaultReviewProfile}]]);
function applyViewingProfile(next,previous){
  if(previous!=="clean")profileState.set(previous,{aimHistory:aimHistoryEnabled,noRecoil:!replayPunch,noSpread:replayNoSpread,soundEsp:soundEspEnabled,rays:replayGazeBeams,estimate:hltvRecoilEstimateEnabled,hud:hudMode});
  if(next!=="clean")lastViewingProfile=next;
  const saved=profileState.get(next)||defaultReviewProfile;
  const state=next==="clean"?{...defaultReviewProfile,hud:"clean"}:saved;
  aimHistoryEnabled=state.aimHistory;replayPunch=!state.noRecoil;replayNoSpread=state.noSpread;
  soundEspEnabled=state.soundEsp;replayGazeBeams=state.rays;hltvRecoilEstimateEnabled=state.estimate;
  soundEspIndex=soundEspEnabled?new SoundEspIndex(soundEspReceipts):null;
  $("aimHistoryToggle").checked=aimHistoryEnabled;$("aimHistoryMs").disabled=!aimHistoryEnabled;
  $("soundEspToggle").checked=soundEspEnabled;$("gazeBeams").checked=replayGazeBeams;
  hudMode=state.hud;$("hudMode").value=hudMode;
  aimHistoryRetry="";hltvRecoilRetry="";syncAimReviewControls();applyHudMode();
  measurement?.sync();aimTelemetry?.setActive(next==="review");movement?.refreshLayout();jumpInspector?.refresh();jumpRetry=movementRetry=reviewDataRetry="";
  if(meta&&(aimHistoryEnabled||aimTelemetry?.enabled||hltvRecoilEstimateEnabled||wantsPlayerTrail()||next==="review"&&(geometry?.state().history||movement?.wantsHistory||jumpInspector?.wantsHistory))){urgentFrame=true;request();}
  performancePanel?.sync();draw();if(meta)shortcutNotice(next[0].toUpperCase()+next.slice(1)+" profile");
}
replayLayout=installReplayLayout({
  onProfile:applyViewingProfile,
  onDisplay:root=>{performancePanel=attachReplayPerformance(root,$("viewer"),()=>{
    const c=mode3d?$("canvas3d"):canvas,cssWidth=c.clientWidth,width=mode3d?renderSize?.width:c.width,height=mode3d?renderSize?.height:c.height;
    return {playing, fpsLimit, demoBytes:demoInputBytes, width,height,scale:cssWidth&&width?width/cssWidth:null,backend:mode3d&&view3d?view3d.backend.toUpperCase()+" · "+view3d.thread+" · "+view3d.samples+"× MSAA":"Canvas 2D · main",adapter:mode3d?view3d?.adapter:null,time:meta?preciseClock(time-meta.start)+" / "+(Number.isFinite(frame?.sampleTime)?frame.sampleTime.toFixed(3)+" s stored":"—"):null,frames:meta?.frames};
  });wakeLock=createReplayWakeLock(root);rotationFullscreen=attachRotationFullscreen(root,{active:()=>fullscreenActive()||!!document.fullscreenElement||fullscreenPending,enter:enterRotationFullscreen,exit:exitRotationFullscreen});},
  onNameLabels:value=>{xrayNamesEnabled=value;draw();},
  onPlayerTrail:value=>{playerTrailEnabled=value;reviewDataRetry="";if(meta&&wantsPlayerTrail()){urgentFrame=true;request();}draw();},
  onKeyLabels:value=>{$("viewer").classList.toggle("hide-player-keys",!value);},
  onKillfeed:value=>{$("viewer").classList.toggle("hide-killfeed",!value);},
  onChoosePlayer:slot=>{if(slot)choosePlayer(slot);else $("reset").click();},
  onReviewLoop:root=>{reviewLoopUi=attachReviewLoopUi(reviewLoop,root,$("timelineRail"),{onMark:markReviewLoop,onToggle:toggleReviewLoop,onClear:clearReviewLoop,onGo:()=>{if(reviewLoop.a!==null){stop();seek(reviewLoop.a);}},
    onDragStart:()=>{const wasPlaying=playing;roundPreview.hide();stop();return wasPlaying;},
    onDragEnd:(resume,changed)=>{if(changed){if(photoPathEnd===null&&reviewLoop.enabled&&!reviewLoop.contains(time))seek(reviewLoop.a);shortcutNotice(reviewLoop.valid?"A–B adjusted · "+(reviewLoop.b-reviewLoop.a).toFixed(2)+" s":"A–B boundary adjusted",2400);}if(resume&&!playing)toggle();}
  });},
  reviewTools:{
    moments:root=>{bookmarks=createReplayBookmarks(root,{
      getMoment:()=>{if(!meta)return null;const p=observedTarget(frame,selected,chase||!!directorView);return {elapsed:time-meta.start,slot:p?.slot||selected||0,name:p?.name||""};},
      onSeek:(elapsed,slot)=>{if(!meta)return;stop();seek(meta.start+elapsed);if(slot)choosePlayer(slot);},
      getLink:row=>examplePlan&&!manualMap?examplePositionUrl(location.href,examplePlan.example.id,{elapsed:row.elapsed,slot:row.slot||null,autoplay:false,playbackClock:meta?.start!==meta?.rawStart})?.href:null,
      onCopy:link=>{replayLayout.close();$("shareLinkValue").value=link;$("shareLinkStatus").textContent="Public example bookmark · opens paused.";$("shareLinkDialog").showModal();$("shareLinkValue").focus();$("shareLinkValue").select();},
      onAdd:()=>shortcutNotice("Moment bookmarked"),
      getExportContext:()=>({meta,exampleId:examplePlan?.example.id??null,loop:reviewLoop})});},
    find:root=>{reviewMoments=createReviewMoments(root,{
      getTime:()=>time,
      onSeek:(t,slot)=>{if(!meta)return;stop();if(slot)choosePlayer(slot);seek(t);replayLayout.close();},
      onLoop:(a,b,slot)=>{if(!meta)return;stop();reviewLoop.clear();reviewLoop.setEdge("a",a);reviewLoop.setEdge("b",b);if(slot)choosePlayer(slot);seek(a);reviewLoopUi.refresh();shortcutNotice("A–B segment ready");replayLayout.close();},
      onExport:rows=>{if(meta)downloadReview(eventReport(meta,rows),reviewFile(meta,"events.json"));}
    });},
    aim:(root,dock)=>{aimTelemetry=createAimTelemetry(root,{panelRoot:dock,getStart:()=>meta?.start??0,onEnable:()=>{aimHistoryRetry="";if(meta&&mode3d&&aimTelemetry.enabled){urgentFrame=true;request();}draw();},onSeek:t=>{stop();seek(t);}});aimTelemetry.setActive(false);},
    visibility:root=>{visibilityHistory=createVisibilityHistory(root,{request:m=>{stop();worker?.postMessage(m)},seek:t=>{stop();seek(t)},context:()=>{if(!meta)return null;const slot=observedTarget(frame,selected,false)?.slot||0;return {slot,time,start:meta.start,stateAt:t=>timeline.peek(t),shots:clientIndex.get(slot)||[],available:!!frame};},notice:shortcutNotice});},
    jumps:(root,dock)=>{jumpInspector=createJumpInspector(root,{dock,viewer:$("viewer"),
      onChange:()=>{jumpRetry="";if(meta&&jumpInspector.wantsHistory){urgentFrame=true;request();}updateHUD();},
      onOpen:()=>{stop();replayLayout.close();fullscreenControlsAwake();},
      onMovement:()=>replayLayout.openTab("review","movement"),
      request:m=>{if(!m.follow)stop();worker?.postMessage(m);},
      onSeek:t=>{stop();seek(t,false,true);},
      onLoop:(a,b)=>{if(!meta)return;stop();reviewLoop.clear();reviewLoop.setEdge("a",a);reviewLoop.setEdge("b",b);if(reviewLoop.valid){reviewLoop.toggle();seek(a,false,true);reviewLoopUi.refresh();shortcutNotice("Jump A–B repeat enabled");}}
    });},
    movement:root=>{movement=createMovementTelemetry(root,{onChange:()=>{movementRetry="";if(meta&&movement.wantsHistory){urgentFrame=true;request();}updateHUD();draw();}});},
    measure:root=>{measurement=createMapMeasurement(root,{surface:$("view3d"),panel:$("mapMeasure"),canvas:$("hudUnderlay"),getCamera:()=>{try{return JSON.parse($("view3d").dataset.cameraPose||"null");}catch{return null;}},available:()=>mode3d&&freeCamera.active&&!!frame&&replayLayout?.profile==="review"&&hudMode!=="clean",onChange:()=>schedule3d(),onOpen:()=>{freeCamera.cancelInputs();replayLayout.close();fullscreenControlsAwake();}});measurement.sync();},
    geometry:root=>{geometry=attachReviewGeometryControls(root,()=>{reviewDataRetry="";if(meta&&mode3d&&replayLayout?.profile==="review"&&geometry.state().history){urgentFrame=true;request();}draw();});},
    sound:root=>{soundEvidence=createSoundEvidence(root,{getTime:()=>time,onSeek:t=>{stop();seek(t);}});}
  }
});
photoMode=createPhotoMode({viewer:$("viewer"),surface:$("view3d"),toggle:$("photoToggle"),
 getCamera:()=>{try{return JSON.parse($("view3d").dataset.cameraPose||"null");}catch{return null;}},
 getMap:()=>mapBytes,timeline:$("timelineContent"),rail:$("timelineRail"),
 getFirstPersonSlot:()=>{const p=followTarget(frame,selected,false);return p?.origin?.length===3?(frame?.pov&&(!selected||selected===frame.pov.slot)?frame.pov.slot:p.slot):null;},
 onPathSeek:t=>{stop();seek(t);},
 onFitPath:(a,b)=>{if(!meta||!(meta.end>meta.start))return;const viewport=$("timelineViewport"),rail=$("timelineRail"),gutter=parseFloat(getComputedStyle($("timelineContent")).getPropertyValue("--camera-gutter"))||0;
  const span=Math.max(.2,(b-a)*1.25+.15),duration=meta.end-meta.start;timelineZoom.zoomAt(duration/span,viewport.clientWidth/2);
  const rect=rail.getBoundingClientRect(),vrect=viewport.getBoundingClientRect(),target=rect.left+((a+b)/2-meta.start)/duration*rect.width;viewport.scrollLeft+=target-(vrect.left+(viewport.clientWidth+gutter)/2);},
 onPlayPath:(a,b)=>{stop();setDirectorEnabled(false,false);seek(a);photoMode.startPath();photoPathEnd=b;toggle();},
 onStopPhoto:()=>{if(playing)stop();},
 getGifRange:photoGifRange,onGifRange:showPhotoGifRange,captureGifFrames:capturePhotoGifFrames,
 getGifTrackTarget:()=>{const p=followTarget(frame,selected,true);return p?.slot>0&&p.origin?.length===3&&p.origin.every(Number.isFinite)?{slot:p.slot,origin:[...p.origin],yaw:p.angles?.[1]}:null;},
 mixClipAudio:(plan,cameras,signal,notify)=>renderClipAudio(audio,plan,cameras,signal,notify),
 getGifFilename:(t,format)=>("replay-"+(meta?.map||"photo")+"-"+Math.max(0,t-(meta?.start??0)).toFixed(3).replace(".","-")+"."+(format==="mp4"?"mp4":format==="gif"?"gif":"webm")).replace(/[^a-zA-Z0-9._-]/g,"_"),
 getTarget:()=>{const p=followTarget(frame,selected,true);return p?.origin?.map((v,i)=>i===2?v+16:v)??null;},
 getFilename:()=>("replay-"+(meta?.map||"photo")+"-"+Math.max(0,time-(meta?.start??0)).toFixed(3).replace(".","-")+".png").replace(/[^a-zA-Z0-9._-]/g,"_"),
 onOpen:()=>{stop();freeCamera.cancelInputs();viewportZoom.finish();replayLayout.close();jumpInspector?.hide();scoreboardHeld=scoreboardPinned=false;showScoreboard();chatHistory.close();measurement?.close();fullscreenControlsAwake();},
 onClose:()=>{if(playing)stop();if(timelineZoom.scale>timelineZoom.maximum)timelineZoom.zoomAt(timelineZoom.maximum,$("timelineViewport").clientWidth/2);fullscreenControlsAwake();applyHudMode();},
 onChange:()=>{view3d?.cancelPhoto();schedule3d();},onNotice:shortcutNotice
});
replayContextMenu=createReplayContextMenu({
 viewer:$("viewer"),fullscreenActive,ready:()=>!!meta,
 blocked:()=>photoMode?.active||inspector.open||!$("shortcutHelp").hidden||!$("scoreboard").hidden||chatHistory.open||!!$("viewer").querySelector("dialog[open]"),
 onOpen:()=>{freeCamera.cancelInputs();cancelFrameStep();replayLayout.close();roundPreview.hide();fullscreenControlsAwake();},
 onClose:fullscreenControlsAwake,
 actions:{setCamera:setManualCamera,canChase,previousPlayer:()=>nextPlayer(-1),nextPlayer:()=>nextPlayer(1),
   openControls:page=>replayLayout.openTab(page),
   reviewRows:()=>[["moments","Moments & bookmarks"],["find","Find match events"],["movement","Movement telemetry"],["jumps","Jump Inspector"],["aim","Aim telemetry"],["visibility","Visibility history"],["geometry","Historical poses & hitboxes"],["measure","Map measurements"],["sound","Sound evidence"]].map(([id,label])=>({id,label,enabled:true,state:null,run:()=>{replayLayout.selectProfile("review");replayLayout.openTab("review",id);}}))
 }
});
restart();

installExamples();
