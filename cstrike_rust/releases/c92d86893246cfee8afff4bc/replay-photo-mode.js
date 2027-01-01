import {createCameraPathEditor,sampleCameraPath} from "./replay-photo-keyframes.js";
import {createPhotoGif} from "./replay-photo-gif.js";
import {BOKEH_SHAPES,PHOTO_DEFAULTS,PHOTO_LOOKS,PHOTO_GRADE_KEYS,blendPhotoLook,normalizePhotoSettings,focusPlaneDistance,warpPhotoUv} from "./replay-photo-optics.js";
import {cameraRay,createMeasurementWorld} from "./replay-measurement.js";
import {moveFreeCamera} from "./replay-free-camera.js";

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),wrap=v=>((v+180)%360+360)%360-180;
const STORAGE_KEY="cstrike.replay.photo.v1";
const copy=p=>({...p,origin:[...p.origin],angles:[...p.angles]});
// Range/checkbox controls are not text editors: camera movement and frame
// stepping remain available after dragging a slider or clicking a toggle.
const editable=e=>e.target?.matches?.("textarea,select,input:not([type=range]):not([type=checkbox]):not([type=radio]):not([type=button])")||e.target?.isContentEditable;
const flyKeys=new Set(["KeyW","KeyA","KeyS","KeyD","KeyQ","KeyE","ShiftLeft","ShiftRight"]);
export function seedPhotoCamera(camera){
 if(!camera?.origin?.every(Number.isFinite)||!camera?.angles?.every(Number.isFinite)||camera.origin.length!==3||camera.angles.length!==3)return null;
 return {origin:[...camera.origin],angles:[clamp(wrap(camera.angles[0]),-89,89),wrap(camera.angles[1]),wrap(camera.angles[2])],fov:clamp(camera.projectionFov??camera.fov??90,20,160),source:"photoCamera"};
}
const el=(tag,attrs={},value="")=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs)){if(k==="class")e.className=v;else e.setAttribute(k,v);}e.textContent=value;return e;};
const button=(label,fn,attrs={})=>{const b=el("button",{type:"button",...attrs},label);b.onclick=fn;return b;};
export function createPhotoMode({viewer,surface,toggle,getCamera,getMap,getTarget,getFilename,getGifRange,onGifRange,captureGifFrames,mixClipAudio,getGifFilename,getGifTrackTarget,getFirstPersonSlot,timeline,rail,onPathSeek,onPlayPath,onFitPath,onStopPhoto,onOpen,onClose,onChange,onNotice}){
 const canvas=el("canvas",{id:"photoCanvas","aria-label":"Photo preview",hidden:""});
 const grid=el("div",{id:"photoGrid","aria-hidden":"true",hidden:""});
 const panel=el("section",{id:"photoPanel",class:"photo-panel","aria-label":"Photo mode",hidden:""});
 const head=el("header",{class:"photo-head"}),title=el("strong",{},"Photo Mode"),collapse=button("Settings",()=>showSettings(body.hidden),{"aria-controls":"photoSettings","aria-expanded":"true"}),save=button("PNG",()=>{if(gif.busy)gif.cancel();else if(selectedTab==="gif")void gif.run();else requestExport();},{"aria-label":"Export photo PNG",title:"Export PNG · Enter"}),exit=button("×",()=>close(),{"aria-label":"Exit photo mode",title:"Exit photo mode · Esc"});
 save.id="photoExport";head.append(title,collapse,save,exit);
 const body=el("div",{id:"photoSettings",class:"photo-settings"});
 const tabbar=el("div",{class:"photo-tabs",role:"group","aria-label":"Photo settings"}),pages={};
 function tab(id,label){const b=button(label,()=>selectTab(id),{"data-photo-tab":id,"aria-pressed":String(id==="camera")});tabbar.append(b);const page=el("div",{class:"photo-settings-page","data-photo-page":id});page.hidden=id!=="camera";pages[id]=page;return page;}
 const cameraTab=tab("camera","Camera"),pathTab=tab("path","Path"),lensTab=tab("lens","Lens"),gradeTab=tab("grade","Grade"),gifTab=tab("gif","Clip");
 function selectTab(id){if(id==="path")pathEditor.armAuto();selectedTab=id;for(const [key,p] of Object.entries(pages))p.hidden=key!==id;for(const b of tabbar.children)b.setAttribute("aria-pressed",String(b.dataset.photoTab===id));gif.select(id==="gif");resolutionLabel.hidden=id==="gif";syncExportButton();queueSave();}
 const status=el("small",{class:"photo-status",role:"status"},"Paused · free lens camera");
 body.append(tabbar,cameraTab,pathTab,lensTab,gradeTab,gifTab,status);panel.append(head,body);surface.append(canvas,grid,panel);
 const controls=new Map(),outputs=new Map();
 let stored=null;try{stored=JSON.parse(localStorage.getItem(STORAGE_KEY)||"null");}catch{}
 const restored=normalizePhotoSettings(stored);
 let savedPose=null,savedScope=null,savedFov=restored.fov,selectedTab=restored.tab,settingsVisible=null,look=restored.look,intensity=restored.intensity,saveTimer=null;
 let pose=null,initial=null,pathPlaying=false,optics=restored.optics,session=0,revision=0,lastDisplayed=-1,exportRevision=null,settleTimer=null,draft=false,bypass=restored.bypass,gridOn=restored.grid,drag=null,raf=null,lastTick=null,pickFocus=false,focusBytes=null,focusWorld=null;
 const held=new Set(),touchHeld=new Map();
 const active=()=>pose!==null;
 function baseSpec(){return {session,revision,pose:copy(pose),optics:{...optics},bypass,export:false,exportScale:1};}
 function effectiveSpec(t=getGifRange()?.time){const base=baseSpec(),first=gif.motion==="first";return pathEditor.preview&&Number.isFinite(t)?sampleCameraPath(base,pathEditor.tracks,t,{lensOnly:first}):base;}
 function freezeAnimation({camera=false}={}){
  if(pathEditor.preview){const s=effectiveSpec();pose=copy(s.pose);optics={...s.optics};pathEditor.edit();look="Custom";}
  if(camera&&gif.motion==="first")gif.setMotion("fixed");
  if(pathPlaying){pathPlaying=false;onStopPhoto?.();}
 }

 // User edits, not playback or programmatic UI synchronization, enter
 // this transaction. Sample the current pose before the mutation so only
 // the channels actually changed by this gesture get keys.
 function editParameters(mutate,{camera=false,moving=false}={}){
  if(!active()||gif.busy)return;
  const before=effectiveSpec(),auto=pathEditor.autoKey&&getGifRange()?.ready;
  if(auto){
   if(pathPlaying){pathPlaying=false;onStopPhoto?.();}
   if(camera&&gif.motion==="first")gif.setMotion("fixed");
   pose=copy(before.pose);optics={...before.optics};
  }else freezeAnimation({camera});
  const result=mutate();if(result===false)return;
  if(auto&&!pathEditor.recordAuto(before,baseSpec())){pose=copy(before.pose);optics={...before.optics};notify("Could not add key · track limit reached");}
  changed({moving});
 }
 function persist(){
  clearTimeout(saveTimer);saveTimer=null;
  if(active()){savedPose=copy(pose);savedScope=getMap?.();savedFov=pose.fov;}
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify({optics,look,intensity,grid:gridOn,bypass,resolution:Number(resolution.value),tab:selectedTab,fov:savedFov}));}catch{}
 }
 function queueSave(){clearTimeout(saveTimer);saveTimer=setTimeout(persist,250);}
 window.addEventListener("pagehide",()=>{if(active()){pathEditor.flushSave();persist();}});
 const notify=text=>{status.textContent=text;};
 function layoutPanel(){
  if(!active())return;const c=surface.querySelector("#canvas3d")?.getBoundingClientRect(),s=surface.getBoundingClientRect(),v=viewer.getBoundingClientRect();if(!c||!c.height)return;
  const score=viewer.querySelector(".scoreline")?.getBoundingClientRect(),transport=viewer.querySelector(".controls")?.getBoundingClientRect();
  // Portrait fullscreen already has its transport under the 16:9 video.
  // Use that otherwise empty lower region as a real inspector instead of
  // covering the composition or shoving the transport down.
  const portrait=matchMedia("(max-width:700px) and (orientation:portrait)").matches;
  const full=!!document.fullscreenElement||viewer.classList.contains("immersive");
  if(portrait&&!full){
   if(panel.parentElement!==viewer)viewer.append(panel);delete panel.dataset.portraitDock;panel.dataset.portraitInline="true";
   panel.style.top="";panel.style.maxHeight="";return;
  }
  delete panel.dataset.portraitInline;
  if(portrait&&transport&&transport.bottom>=c.bottom-2&&v.bottom-transport.bottom>72){
   if(panel.parentElement!==viewer)viewer.append(panel);panel.dataset.portraitDock="true";
   panel.style.top=(transport.bottom-v.top+6)+"px";panel.style.maxHeight=Math.max(44,v.bottom-transport.bottom-12)+"px";return;
  }
  if(panel.parentElement!==surface)surface.append(panel);delete panel.dataset.portraitDock;
  let top=c.top+6,bottom=c.bottom-6;if(score&&score.bottom>c.top&&score.bottom<c.bottom)top=Math.max(top,score.bottom+6);if(transport&&transport.top>top&&transport.top<c.bottom)bottom=Math.min(bottom,transport.top-6);
  panel.style.top=(top-s.top)+"px";panel.style.maxHeight=Math.max(44,bottom-top)+"px";
 }
 const panelResize=new ResizeObserver(layoutPanel);for(const node of [surface,viewer,viewer.querySelector(".scoreline"),viewer.querySelector(".controls")])if(node)panelResize.observe(node);
 document.addEventListener("fullscreenchange",layoutPanel);
 function syncExportButton(){
  const isGif=selectedTab==="gif",busy=gif.busy;
  save.textContent=busy?"Cancel":isGif?gif.hasPreview?"Save":gif.formatLabel.split(" ")[0]:"PNG";save.setAttribute("aria-label",busy?"Cancel clip export":isGif?"Export animation "+gif.formatLabel:"Export photo PNG");
  save.title=busy?"Cancel clip export":isGif?gif.hasPreview?"Download rendered clip":"Export animation "+gif.formatLabel:"Export PNG · Enter";
  save.disabled=busy?false:isGif?!gif.canExport:exportRevision!==null;
 }
 function showSettings(show){settingsVisible=show;body.hidden=!show;collapse.setAttribute("aria-expanded",String(show));collapse.textContent=show?"Hide":"Settings";layoutPanel();}
 function updateControls(){
  const current=active()?effectiveSpec():null;
  for(const [key,input] of controls){const value=key==="fov"?current?.pose.fov:key.startsWith("p")?current?.pose.origin[Number(key[1])]:key.startsWith("a")&&key.length===2?current?.pose.angles[Number(key[1])]:current?.optics[key]??optics[key];
   if(input.type==="checkbox")input.checked=!!value;else if(value!=null&&document.activeElement!==input)input.value=String(Number.isFinite(value)?+value.toFixed(2):value);
   if(outputs.has(key))outputs.get(key).textContent=input.type==="range"?String(Number.isFinite(value)?+value.toFixed(2):value??"")+(key==="fov"?"°":key==="focus"?" u":key==="exposure"?" EV":"%"):"";
  }
  lookSelect.value=look;lookStrength.value=String(intensity);lookAmount.textContent=intensity+"%";lookStrengthRow.hidden=look==="Custom";firstPersonButton.setAttribute("aria-pressed",String(gif.motion==="first"));
  grid.hidden=!active()||!gridOn;compare.setAttribute("aria-pressed",String(bypass));gridButton.setAttribute("aria-pressed",String(gridOn));
 }
 function changed({moving=false}={}){
  if(!active())return;gif.cancel("Clip canceled · photo settings changed");gif.invalidate();
  revision++;if(exportRevision!==null){exportRevision=null;notify("Export canceled · settings changed");}
  clearTimeout(settleTimer);draft=!!(moving&&optics.dof&&!bypass);
  if(draft)settleTimer=setTimeout(()=>{if(active()){draft=false;revision++;onChange();}},170);
  updateControls();queueSave();onChange();
 }
 function setVal(key,value,move=false){editParameters(()=>{if(key==="fov")pose.fov=clamp(Number(value),20,160);
  else if(key.startsWith("p")&&key.length===2)pose.origin[Number(key[1])]=clamp(Number(value),-32768,32768);
  else if(key.startsWith("a")&&key.length===2)pose.angles[Number(key[1])]=Number(key[1])===0?clamp(Number(value),-89,89):wrap(Number(value));
  else {optics[key]=value;if(PHOTO_GRADE_KEYS.includes(key))look="Custom";}
  },{camera:key==="fov"||/^[pa][0-2]$/.test(key),moving:move});
 }
 function range(parent,key,label,min,max,step=1){const row=el("label",{class:"photo-slider"}),header=el("span",{},label),value=el("output"),input=el("input",{type:"range",id:"photo-"+key,min,max,step,"aria-label":label});header.append(value);row.append(header,input);parent.append(row);controls.set(key,input);outputs.set(key,value);input.oninput=()=>setVal(key,Number(input.value),true);input.onchange=()=>setVal(key,Number(input.value));return input;}
 function triple(parent,keys,labels,title,min,max){const field=el("fieldset",{class:"photo-triplet"}),legend=el("legend",{},title);field.append(legend);
  keys.forEach((key,i)=>{const label=el("label",{},labels[i]),input=el("input",{type:"number",id:"photo-"+key,min,max,step:".1","aria-label":title+" "+labels[i]});controls.set(key,input);input.onchange=()=>{if(input.value!==""&&Number.isFinite(Number(input.value)))setVal(key,Number(input.value));else updateControls();};label.append(input);field.append(label);});parent.append(field);}
 range(cameraTab,"fov","Field of view",20,160);
 triple(cameraTab,["p0","p1","p2"],["X","Y","Z"],"Position · units",-32768,32768);
 triple(cameraTab,["a0","a1","a2"],["Pitch","Yaw","Roll"],"Rotation · °",-180,180);
 const pad=el("div",{class:"photo-move-pad",role:"group","aria-label":"Camera movement"});
 for(const [code,label] of [["KeyQ","↓ Z"],["KeyW","↑"],["KeyE","↑ Z"],["KeyA","←"],["KeyS","↓"],["KeyD","→"]]){
  const b=button(label,()=>{},{"data-photo-fly":code,"aria-label":"Move "+code.slice(3)});pad.append(b);
  b.addEventListener("pointerdown",e=>{if(!active())return;e.preventDefault();touchHeld.set(e.pointerId,code);b.setPointerCapture?.(e.pointerId);wakeMovement();});
  for(const event of ["pointerup","pointercancel","lostpointercapture"])b.addEventListener(event,e=>touchHeld.delete(e.pointerId));
 }
 cameraTab.append(pad);
 const cameraTools=el("div",{class:"photo-inline"});
 const firstPersonButton=button("First-person lens",()=>{gif.setMotion(gif.motion==="first"?"fixed":"first");},{"aria-pressed":"false",title:"Use the recorded eye and weapon camera with image-space optics"});cameraTab.prepend(firstPersonButton);
 const gridButton=button("Grid",()=>{gridOn=!gridOn;updateControls();queueSave();},{"aria-pressed":"false",title:"Composition grid · M"}),horizon=button("Level",()=>setVal("a2",0),{title:"Reset horizon · R"}),resetCamera=button("Reset camera",()=>editParameters(()=>{pose=copy(initial);},{camera:true}));
 const currentView=button("Use current view",()=>editParameters(()=>{pose={...copy(initial),fov:pose.fov,angles:[initial.angles[0],initial.angles[1],pose.angles[2]]};},{camera:true}),{title:"Use the observer view from when Photo Mode opened, retaining FOV, roll, lens and grade"});
 cameraTools.append(gridButton,horizon,currentView,resetCamera);cameraTab.append(cameraTools);
 const dof=el("input",{id:"photo-dof",type:"checkbox"}),dofLabel=el("label",{class:"photo-check"},"Depth of field");dofLabel.prepend(dof);lensTab.append(dofLabel);controls.set("dof",dof);dof.onchange=()=>setVal("dof",dof.checked);
 const shape=el("select",{id:"photo-shape","aria-label":"Bokeh shape"});for(const key of BOKEH_SHAPES)shape.append(el("option",{value:key},key));
 const shapeLabel=el("label",{class:"photo-select"},"Bokeh shape");shapeLabel.append(shape);lensTab.append(shapeLabel);controls.set("shape",shape);
 shape.onchange=()=>{const value=shape.value;editParameters(()=>{optics.dof=true;optics.shape=value;});};
 range(lensTab,"focus","Focus distance",16,4096,1);
 const focusAction=button("Focus selected player",()=>{const d=focusPlaneDistance(effectiveSpec().pose,getTarget());if(d==null){notify("No selected player ahead of the lens");return;}editParameters(()=>{optics.dof=true;optics.focus=clamp(Math.round(d),16,4096);});});
 lensTab.append(focusAction);
 const pickButton=button("Pick map focus",()=>{pickFocus=!pickFocus;surface.dataset.photoFocusPick=String(pickFocus);pickButton.setAttribute("aria-pressed",String(pickFocus));notify(pickFocus?"Click a static world surface":"Focus selection canceled");},{"aria-pressed":"false"});lensTab.append(pickButton);range(lensTab,"aperture","Aperture strength",0,100);
 const fish=range(lensTab,"fisheye","Lens distortion",-100,100);fish.title="Pincushion −100 · neutral 0 · barrel/fisheye +100";const fishLabels=el("div",{class:"photo-distortion-labels"});fishLabels.append(el("small",{},"Reverse"),el("small",{},"0"),el("small",{},"Fisheye"));fish.parentElement.append(fishLabels);range(lensTab,"chromatic","Chromatic aberration",0,100);
 // Only the grading tab owns looks. Selecting one never changes camera or lens.
 const lookSelect=el("select",{id:"photo-look","aria-label":"Color look"});
 for(const name of [...Object.keys(PHOTO_LOOKS),"Custom"])lookSelect.append(el("option",{value:name},name));
 const lookRow=el("label",{class:"photo-select"},"Color look");lookRow.append(lookSelect);gradeTab.append(lookRow);
 const lookStrengthRow=el("label",{class:"photo-slider"}),lookHeader=el("span",{},"Look intensity"),lookAmount=el("output"),lookStrength=el("input",{id:"photo-look-intensity",type:"range",min:0,max:100,step:1,"aria-label":"Look intensity"});
 lookHeader.append(lookAmount);lookStrengthRow.append(lookHeader,lookStrength);gradeTab.append(lookStrengthRow);
 function applyLook(moving=false){const chosen=look;editParameters(()=>{look=chosen;Object.assign(optics,blendPhotoLook(look,intensity));bypass=false;},{moving});}
 lookSelect.onchange=()=>{look=lookSelect.value;if(look==="Custom"){updateControls();queueSave();return;}intensity=100;applyLook();};
 lookStrength.oninput=()=>{intensity=Number(lookStrength.value);applyLook(true);};
 lookStrength.onchange=()=>{intensity=Number(lookStrength.value);applyLook();};
 range(gradeTab,"exposure","Exposure",-2,2,.01);range(gradeTab,"contrast","Contrast",50,150,.1);range(gradeTab,"saturation","Saturation",0,200,.1);
 range(gradeTab,"warmth","Warmth",-100,100,.1);range(gradeTab,"tint","Tint",-100,100,.1);
 range(gradeTab,"bloom","Bloom / halation",0,100);range(gradeTab,"vignette","Vignette",0,100);range(gradeTab,"grain","Film grain",0,100);
 const gradeTools=el("div",{class:"photo-inline"}),compare=button("Before / after",()=>{bypass=!bypass;changed();},{"aria-pressed":"false",title:"Toggle all optics · V"}),resetOptics=button("Reset optics",()=>editParameters(()=>{optics={...PHOTO_DEFAULTS};look="Neutral";intensity=100;bypass=false;}));gradeTools.append(compare,resetOptics);gradeTab.append(gradeTools);
 const gif=createPhotoGif(gifTab,{getRange:getGifRange,getAspect:()=>{const c=surface.querySelector("#canvas3d");return c.clientWidth/Math.max(1,c.clientHeight);},
  getSpec:()=>active()&&exportRevision===null?baseSpec():null,
  captureFrames:captureGifFrames,mixAudio:mixClipAudio,getFilename:getGifFilename,getTrackTarget:getGifTrackTarget,getPath:()=>pathEditor.snapshot(),getPathPreview:()=>pathEditor.preview,getFirstPersonSlot,onMotionChange:mode=>{if(active()){if(mode==="path")pathEditor.setPreview(true);else if(mode==="first"){pathEditor.setPreview(pathEditor.times().length>0);}else if(pathEditor.preview){const current=effectiveSpec();pose=copy(current.pose);optics={...current.optics};pathEditor.edit();}changed();}},onRange:onGifRange,onNotice,onAvailability:()=>syncExportButton(),
  onBusy:busy=>{syncExportButton();if(busy){if(pathPlaying){onStopPhoto?.();pathPlaying=false;}cancelInputs();clearTimeout(settleTimer);draft=false;pathEditor.sync();}else if(active()){revision++;pathEditor.sync();onChange();}}});
 const pathEditor=createCameraPathEditor(pathTab,{timeline,rail,getRange:getGifRange,getSpec:()=>active()?effectiveSpec():null,isBusy:()=>gif.busy||!getGifRange()?.ready,isPlaying:()=>pathPlaying,onPause:()=>onStopPhoto?.(),
  onSeek:t=>{onPathSeek(t);},onSelect:()=>{showSettings(true);selectTab("path");},onChange:()=>{if(active()){gif.invalidate();gif.refresh();changed();}},
  onPreview:enabled=>{if(active()){if(enabled&&pathEditor.times().length&&gif.motion!=="path"&&gif.motion!=="first")gif.setMotion("path");changed();}},onPlay:(a,b)=>{if(gif.busy)return;onPlayPath(a,b);},onFit:onFitPath,
  onClip:(a,b)=>{gif.usePath(a,b);selectTab("gif");},});
 const resolution=el("select",{id:"photoResolution","aria-label":"PNG output size"});resolution.append(el("option",{value:1},"Viewport"),el("option",{value:2},"2× · max 4K"));const resolutionLabel=el("label",{class:"photo-select"},"PNG resolution");resolutionLabel.append(resolution);body.append(resolutionLabel);resolution.value=String(restored.resolution);resolution.onchange=queueSave;
 const help=el("details",{class:"photo-help"}),summary=el("summary",{},"Photo shortcuts");help.append(summary,el("p",{},"Drag: look · WASD: move · Q/E: down/up · Shift: boost · Wheel: FOV · , / . (Б / Ю): frame step · Shift+, / Shift+.: tilt · R: level horizon · M: grid · [ / ]: exposure · V: before/after · G: Clip settings · Shift+K: key current parameters · Enter: PNG · Esc: exit · Shift+P: toggle Photo Mode. Physical keys work in any layout."));body.append(help);
 function enter(){
  if(active())return true;const seed=seedPhotoCamera(getCamera());if(!seed){onNotice("3D camera not available yet");return false;}
  session++;revision=0;lastDisplayed=-1;initial=copy(seed);const scope=getMap?.();
  // Keep the photo camera separate from the observer, but never reuse a
  // world-space pose in a different recording/map. The lens/grade survive.
  pose=savedPose&&scope!=null&&savedScope===scope?copy(savedPose):{...seed,fov:savedFov??seed.fov};
  save.disabled=false;draft=false;exportRevision=null;
  viewer.dataset.photoMode="true";toggle.setAttribute("aria-pressed","true");panel.hidden=false;canvas.hidden=true;showSettings(settingsVisible??(matchMedia("(max-width:700px) and (orientation:portrait)").matches||!matchMedia("(max-width:700px), (max-height:480px)").matches));pathEditor.open();gif.open();selectTab(selectedTab);updateControls();notify("Paused · free lens camera");onOpen();onChange();surface.querySelector("#canvas3d")?.setAttribute("tabindex","-1");surface.querySelector("#canvas3d")?.focus({preventScroll:true});return true;
 }
 function close(redraw=true){
  if(!active())return;pathPlaying=false;gif.close();pathEditor.close();persist();session++;pose=null;initial=null;clearTimeout(settleTimer);cancelInputs();exportRevision=null;canvas.hidden=panel.hidden=grid.hidden=true;if(panel.parentElement!==surface)surface.append(panel);delete panel.dataset.portraitDock;delete panel.dataset.portraitInline;
  const c=canvas.getContext("2d");c?.clearRect(0,0,canvas.width,canvas.height);canvas.width=canvas.height=1;
  delete viewer.dataset.photoMode;delete viewer.dataset.photoSamples;delete surface.dataset.photoFocusPick;pickFocus=false;pickButton.setAttribute("aria-pressed","false");focusBytes=focusWorld=null;toggle.setAttribute("aria-pressed","false");
  if(redraw){onClose();onChange();if(!toggle.hidden)toggle.focus({preventScroll:true});}
 }
 toggle.onclick=()=>active()?close():enter();
 function syncAvailable(available){toggle.hidden=!available;toggle.disabled=!available;if(!available&&active())close(false);}
 function cancelInputs(){held.clear();touchHeld.clear();drag=null;if(raf!==null)cancelAnimationFrame(raf);raf=null;lastTick=null;}
 function wakeMovement(){if(raf===null)raf=requestAnimationFrame(moveTick);}
 function moveTick(now){raf=null;if(!active())return;const keys=new Set([...held,...touchHeld.values()]);if(![...keys].some(k=>!k.startsWith("Shift"))){lastTick=null;return;}const dt=lastTick==null?1/60:(now-lastTick)/1000;lastTick=now;editParameters(()=>{const next=moveFreeCamera(pose,keys,dt);if(next===pose)return false;pose=next;},{camera:true,moving:true});raf=requestAnimationFrame(moveTick);}
 surface.addEventListener("pointerdown",e=>{if(!active()||e.target.id!=="canvas3d"||e.button!==0&&e.button!==2)return;
  if(pickFocus&&e.button===0){if(gif.motion==="first"){notify("Map focus is available in free/keyframed camera mode.");pickFocus=false;delete surface.dataset.photoFocusPick;pickButton.setAttribute("aria-pressed","false");return;}e.preventDefault();pickFocus=false;delete surface.dataset.photoFocusPick;pickButton.setAttribute("aria-pressed","false");try{
    const bytes=getMap?.();if(!bytes)throw Error("No 3D map loaded");if(bytes!==focusBytes){focusWorld=createMeasurementWorld(bytes);focusBytes=bytes;}
    const r=e.target.getBoundingClientRect(),current=effectiveSpec();let x=e.clientX-r.left,y=e.clientY-r.top;
    // Invert the displayed radial grading map before tracing a world surface.
    if(!bypass&&current.optics.fisheye){const uv=warpPhotoUv(x/r.width,y/r.height,current.optics.fisheye);x=uv[0]*r.width;y=uv[1]*r.height;}
    const ray=cameraRay(current.pose,x,y,r.width,r.height),hit=ray&&focusWorld.ray(current.pose.origin,ray),d=hit&&focusPlaneDistance(current.pose,hit.point);
    if(!d)throw Error("No static surface in front of camera");editParameters(()=>{optics.dof=true;optics.focus=clamp(Math.round(d),16,4096);});
   }catch(error){notify(error.message);}return;}
  e.target.focus({preventScroll:true});drag={id:e.pointerId,x:e.clientX,y:e.clientY};e.target.setPointerCapture?.(e.pointerId);e.preventDefault();});
 surface.addEventListener("pointermove",e=>{if(!active()||drag?.id!==e.pointerId)return;editParameters(()=>{pose.angles[0]=clamp(pose.angles[0]+(e.clientY-drag.y)*.18,-89,89);pose.angles[1]=wrap(pose.angles[1]-(e.clientX-drag.x)*.18);},{camera:true,moving:true});drag.x=e.clientX;drag.y=e.clientY;});
 for(const type of ["pointerup","pointercancel","lostpointercapture"])surface.addEventListener(type,e=>{if(drag?.id===e.pointerId)drag=null;});
 surface.addEventListener("wheel",e=>{if(!active()||e.target.id!=="canvas3d")return;e.preventDefault();setVal("fov",effectiveSpec().pose.fov*Math.exp(Math.sign(e.deltaY)*.06),true);},{passive:false});
 surface.addEventListener("contextmenu",e=>{if(active()&&e.target.id==="canvas3d")e.preventDefault();});
 window.addEventListener("blur",cancelInputs);document.addEventListener("visibilitychange",()=>{if(document.hidden){cancelInputs();gif.cancel("Clip canceled · tab hidden");}});
 function handleKey(e){
  if(e.code==="KeyP"&&e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.isComposing&&!editable(e)){if(toggle.disabled)return false;e.preventDefault();if(!e.repeat){if(active())close();else enter();}return true;}
  if(!active())return false;
  if(e.key==="Escape"){e.preventDefault();if(gif.busy)gif.cancel();else close();return true;}
  if(editable(e)||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||e.keyCode===229)return false;
  const key=e.code;
  if(flyKeys.has(key)){e.preventDefault();held.add(key);wakeMovement();return true;}
  if(key==="Enter"&&e.target?.matches?.("button,input"))return false;
  if(key==="Space"&&e.target?.closest?.("#photoCameraLane button"))return false;
  if(["Comma","Period"].includes(key)&&!e.shiftKey)return false;
  if(key==="KeyK"&&e.shiftKey){e.preventDefault();if(!e.repeat){showSettings(true);selectTab("path");pathEditor.add();}return true;}
  const action={KeyG:()=>{showSettings(true);selectTab("gif");},KeyV:()=>{bypass=!bypass;changed();},KeyM:()=>{gridOn=!gridOn;updateControls();queueSave();},KeyR:()=>setVal("a2",0),Comma:()=>setVal("a2",effectiveSpec().pose.angles[2]-1),Period:()=>setVal("a2",effectiveSpec().pose.angles[2]+1),BracketLeft:()=>setVal("exposure",clamp(effectiveSpec().optics.exposure-.1,-2,2)),BracketRight:()=>setVal("exposure",clamp(effectiveSpec().optics.exposure+.1,-2,2)),Enter:()=>selectedTab==="gif"?void gif.run():requestExport()}[key];
  if(action){e.preventDefault();if(!e.repeat||["Comma","Period","BracketLeft","BracketRight"].includes(key))action();return true;}
  return false;
 }
 function requestExport(){if(!active()||exportRevision!==null||gif.busy)return;if(pathPlaying){onStopPhoto?.();pathPlaying=false;}clearTimeout(settleTimer);draft=false;exportRevision=++revision;save.disabled=true;notify("Rendering high-quality PNG…");onChange();}
 function renderSpec(t){if(!active())return null;const spec=effectiveSpec(t);return {...spec,firstPerson:gif.motion==="first",slot:getFirstPersonSlot(),optics:{...spec.optics,...(draft?{dof:false}:{})},realtime:pathPlaying,export:exportRevision===revision,exportScale:Number(resolution.value)};}
 function accept(spec,result){const bitmap=result.bitmap;if(!bitmap)return;
  try{
   if(!active()||spec.session!==session||spec.revision!==revision||spec.revision<lastDisplayed)return;
   lastDisplayed=spec.revision;canvas.width=bitmap.width;canvas.height=bitmap.height;canvas.getContext("2d",{alpha:false}).drawImage(bitmap,0,0);canvas.hidden=false;layoutPanel();viewer.dataset.photoSamples=String(result.photoSamples);
   if(spec.export&&exportRevision===spec.revision){const exportSession=session,exportVersion=spec.revision,filename=getFilename();canvas.toBlob(blob=>{
    if(!active()||session!==exportSession||exportRevision!==exportVersion)return;
    exportRevision=null;syncExportButton();
    if(!blob){notify("PNG export failed");return;}const a=el("a",{href:URL.createObjectURL(blob),download:filename});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);notify("PNG saved · "+canvas.width+" × "+canvas.height);
   },"image/png");}
   else if(exportRevision===null&&spec.revision===revision){syncExportButton();notify((draft?"Moving · sharp preview":result.photoSamples>1?result.photoSamples+" aperture samples · preview":"Sharp preview")+" · "+canvas.width+" × "+canvas.height);}
  }finally{bitmap.close();}
 }
 function timeChanged(next,continuous=false){if(!active())return;pathEditor.updateTime(next);if(pathEditor.preview)look="Custom";if(continuous){return;}gif.cancel("Clip canceled · replay time changed");gif.invalidate();gif.refresh();revision++;updateControls();if(exportRevision!==null){exportRevision=null;syncExportButton();notify("Export canceled · replay time changed");}}
 function fail(error){if(!active())return;exportRevision=null;syncExportButton();canvas.hidden=true;notify("Photo effect unavailable · "+String(error?.message||error));onNotice("Photo capture unavailable; exit Photo Mode to resume");}
 return {get active(){return active();},get gifBusy(){return gif.busy;},get motionPreview(){return pathPlaying||gif.motion==="first"||pathEditor.preview;},get pathPlaying(){return pathPlaying;},refreshPath:()=>pathEditor.render(),startPath(){pathPlaying=true;gif.invalidate();pathEditor.sync();},stopPath(){pathPlaying=false;pathEditor.sync();},refreshGif:(playing=false)=>{pathEditor.updateTime(getGifRange()?.time);if(!playing){pathEditor.refresh();gif.refresh();updateControls();}},enter,close,syncAvailable,renderSpec,accept,fail,timeChanged,handleKey,keyUp:e=>held.delete(e.code),cancelInputs};
}
