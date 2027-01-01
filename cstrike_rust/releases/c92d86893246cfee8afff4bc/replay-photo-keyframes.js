import {preciseClock} from "./replay-time.js";
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=v=>((v+180)%360+360)%360-180;
const copySpec=s=>({...s,pose:{...s.pose,origin:[...s.pose.origin],angles:[...s.pose.angles]},optics:{...s.optics}});
export const DEFAULT_CAMERA_EASING="smooth";
const KEY_EPSILON=.0005;
export const EASINGS=Object.freeze({smooth:"Smooth · continuous",linear:"Linear","ease-in":"Ease in","ease-out":"Ease out","ease-in-out":"Ease in out",hold:"Hold"});
export const CAMERA_TRACKS=Object.freeze([
 ...["X","Y","Z"].map((label,i)=>({id:"p"+i,label:"Position "+label,group:"Transform",kind:"number",read:s=>s.pose.origin[i],write:(s,v)=>s.pose.origin[i]=v})),
 ...["Pitch","Yaw","Roll"].map((label,i)=>({id:"a"+i,label,group:"Transform",kind:i?"angle":"number",read:s=>s.pose.angles[i],write:(s,v)=>s.pose.angles[i]=v})),
 {id:"fov",label:"FOV",group:"Transform",kind:"number",read:s=>s.pose.fov,write:(s,v)=>s.pose.fov=v},
 ...[["dof","Depth of field","discrete"],["focus","Focus distance"],["aperture","Aperture"],["shape","Bokeh shape","discrete"],["fisheye","Fisheye"],["chromatic","Chromatic aberration"]].map(([id,label,kind="number"])=>({id,label,group:"Lens",kind,read:s=>s.optics[id],write:(s,v)=>s.optics[id]=v})),
 ...[["exposure","Exposure"],["contrast","Contrast"],["saturation","Saturation"],["warmth","Warmth"],["tint","Tint"],["bloom","Bloom"],["vignette","Vignette"],["grain","Grain"]].map(([id,label])=>({id,label,group:"Grade",kind:"number",read:s=>s.optics[id],write:(s,v)=>s.optics[id]=v}))
]);
const defs=new Map(CAMERA_TRACKS.map(d=>[d.id,d]));
const STORAGE="cstrike.replay.photo.paths.v1",MAX_KEYS=128,MAX_FILES=12;
const limits={p0:[-32768,32768],p1:[-32768,32768],p2:[-32768,32768],a0:[-89,89],a1:[-180,180],a2:[-180,180],fov:[20,160],focus:[16,4096],aperture:[0,100],fisheye:[-100,100],chromatic:[0,100],exposure:[-2,2],contrast:[50,150],saturation:[0,200],warmth:[-100,100],tint:[-100,100],bloom:[0,100],vignette:[0,100],grain:[0,100]};
const shapes=["Round","Triangle","Square","Hexagon","Star","Heart"];
function validValue(id,value){if(id==="dof")return typeof value==="boolean"?value:undefined;if(id==="shape")return shapes.includes(value)?value:undefined;if(!Number.isFinite(value))return undefined;const [min,max]=limits[id];return clamp(value,min,max);}
function readSaved(key,min,max){try{const data=JSON.parse(localStorage.getItem(STORAGE)||"{}")[key]||{},tracks={};for(const d of CAMERA_TRACKS)if(Array.isArray(data[d.id]))for(const k of data[d.id].slice(0,MAX_KEYS))if(k&&Number.isFinite(k.time)&&k.time>=min&&k.time<=max)putCameraKey(tracks,d.id,k.time,k.value,k.easing);return tracks;}catch{return {};}}
function saveTracks(key,tracks){if(!key)return;try{const data=JSON.parse(localStorage.getItem(STORAGE)||"{}");const next=Object.fromEntries(Object.entries(data&&typeof data==="object"?data:{}).filter(([k])=>k!==key).slice(-(MAX_FILES-1)));next[key]=tracks;localStorage.setItem(STORAGE,JSON.stringify(next));}catch{}}

export function easeCamera(t,easing){t=clamp(t,0,1);switch(easing){case "ease-in":return t*t*t;case "ease-out":return 1-(1-t)**3;case "ease-in-out":return t<.5?4*t*t*t:1-(-2*t+2)**3/2;case "hold":return t<1?0:1;default:return t;}}
// Monotone cubic Hermite interpolation: shared tangent at each interior
// key gives continuous velocity without overshooting authored values.
// Angle differences use the shortest route across the ±180° seam.
function smoothTangent(keys,i,kind){
 if(i===0||i===keys.length-1||keys[i-1].easing!=="smooth"||keys[i].easing!=="smooth")return 0;
 const a=keys[i-1],b=keys[i],c=keys[i+1],h0=b.time-a.time,h1=c.time-b.time;
 if(h0<=0||h1<=0)return 0;
 const delta=(x,y)=>kind==="angle"?wrap(y-x):y-x;
 const d0=delta(a.value,b.value)/h0,d1=delta(b.value,c.value)/h1;
 if(!d0||!d1||Math.sign(d0)!==Math.sign(d1))return 0;
 const w0=2*h1+h0,w1=h1+2*h0;
 return (w0+w1)/(w0/d0+w1/d1);
}
export function sampleCameraTrack(keys,time,kind){
 if(!keys?.length)return undefined;
 if(time<=keys[0].time+(kind==="discrete"?KEY_EPSILON:0))return keys[0].value;
 if(time>=keys.at(-1).time-(kind==="discrete"?KEY_EPSILON:0))return keys.at(-1).value;
 let lo=0,hi=keys.length-1;while(lo+1<hi){const m=(lo+hi)>>1;if(keys[m].time<=time)lo=m;else hi=m;}
 const a=keys[lo],b=keys[hi];
 // The editable timeline exposes milliseconds, while the decoder keeps
 // fractional timestamps. Treat a key within half a millisecond as exact.
 if(kind==="discrete")return Math.abs(time-b.time)<KEY_EPSILON?b.value:a.value;
 if(a.easing==="smooth"){
  const h=b.time-a.time,t=clamp((time-a.time)/h,0,1),t2=t*t,t3=t2*t;
  const delta=kind==="angle"?wrap(b.value-a.value):b.value-a.value;
  const v=a.value+(3*t2-2*t3)*delta+(t3-2*t2+t)*h*smoothTangent(keys,lo,kind)+(t3-t2)*h*smoothTangent(keys,hi,kind);
  return kind==="angle"?wrap(v):v;
 }
 const t=easeCamera((time-a.time)/(b.time-a.time),a.easing);
 const value=a.value+(kind==="angle"?wrap(b.value-a.value):b.value-a.value)*t;
 return kind==="angle"?wrap(value):value;
}
export function cameraPathTimes(tracks){return [...new Set(Object.values(tracks||{}).flatMap(keys=>keys.map(k=>k.time)))].sort((a,b)=>a-b);}
export function sampleCameraPath(spec,tracks,time,{lensOnly=false}={}){
 const next=copySpec(spec);for(const d of CAMERA_TRACKS){if(lensOnly&&d.group==="Transform")continue;const value=sampleCameraTrack(tracks?.[d.id],time,d.kind);if(value!==undefined)d.write(next,value);}
 return next;
}
export function putCameraKey(tracks,id,time,value,easing=DEFAULT_CAMERA_EASING){
 if(!defs.has(id)||!Number.isFinite(time)||!Object.hasOwn(EASINGS,easing))return false;
 const d=defs.get(id);value=validValue(id,value);if(value===undefined)return false;
 const keys=tracks[id]||=[];const i=keys.findIndex(k=>Math.abs(k.time-time)<.0005);
 if(i>=0)keys[i]={time,value,easing:d.kind==="discrete"?"hold":easing};else if(keys.length>=MAX_KEYS)return false;else keys.push({time,value,easing:d.kind==="discrete"?"hold":easing});keys.sort((a,b)=>a.time-b.time);return true;
}
// Record only explicitly changed channels. Existing keys retain outgoing
// easing, and repeat slider/drag events at the playhead replace one key.
export function autoCameraKeys(tracks,before,after,time,defaultEase=DEFAULT_CAMERA_EASING){
 const edits=CAMERA_TRACKS.flatMap(d=>{
  const a=validValue(d.id,d.read(before)),b=validValue(d.id,d.read(after));
  if(a===undefined||b===undefined||(typeof b==="number"?Math.abs(d.kind==="angle"?wrap(b-a):b-a)<1e-7:a===b))return [];
  const existing=tracks[d.id]?.find(k=>Math.abs(k.time-time)<.0005);
  return [{id:d.id,time:existing?.time??time,value:b,easing:existing?.easing??defaultEase,existing:!!existing}];
 });
 if(!Number.isFinite(time)||edits.some(e=>!e.existing&&(tracks[e.id]?.length||0)>=MAX_KEYS))return null;
 for(const e of edits)putCameraKey(tracks,e.id,e.time,e.value,e.easing);
 return edits;
}
export function moveCameraKeys(tracks,ids,from,to){
 if(!Number.isFinite(to))return false;
 const changes=ids.flatMap(id=>{const key=tracks[id]?.find(k=>k.time===from);return key?[[id,key]]:[];});
 if(!changes.length||changes.some(([id,key])=>tracks[id].some(k=>k!==key&&Math.abs(k.time-to)<.0005)))return false;
 for(const [id,key] of changes){key.time=to;tracks[id].sort((a,b)=>a.time-b.time);}return true;
}
const keyToken=({id,time})=>id+"@"+time;
export function cameraKeyRefs(tracks,id,time){
 const ids=id==="all"?CAMERA_TRACKS.map(d=>d.id):[id];
 return ids.flatMap(id=>(tracks[id]||[]).filter(k=>k.time===time).map(k=>({id,time:k.time})));
}
export function cameraKeyRange(tracks,anchor,target){
 const lo=Math.min(anchor.time,target.time),hi=Math.max(anchor.time,target.time);
 const ids=anchor.id==="all"||target.id==="all"?CAMERA_TRACKS.map(d=>d.id):
 CAMERA_TRACKS.slice(Math.min(CAMERA_TRACKS.findIndex(d=>d.id===anchor.id),CAMERA_TRACKS.findIndex(d=>d.id===target.id)),Math.max(CAMERA_TRACKS.findIndex(d=>d.id===anchor.id),CAMERA_TRACKS.findIndex(d=>d.id===target.id))+1).map(d=>d.id);
 return ids.flatMap(id=>(tracks[id]||[]).filter(k=>k.time>=lo&&k.time<=hi).map(k=>({id,time:k.time})));
}
export function applyCameraEasing(tracks,refs,easing){
 if(!Object.hasOwn(EASINGS,easing))return 0;let count=0;
 for(const {id,time} of refs)if(defs.get(id)?.kind!=="discrete"){
  const k=tracks[id]?.find(k=>k.time===time);if(k){k.easing=easing;count++;}
 }
 return count;
}
const el=(tag,attrs={},text="")=>{const node=document.createElement(tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);node.textContent=text;return node;};
const btn=(id,label,fn)=>{const b=el("button",{id,type:"button"},label);b.onclick=fn;return b;};
export function createCameraPathEditor(root,{timeline,rail,getRange,getSpec,onSeek,onSelect,onChange,onPreview,onPlay,onPause,onFit,onClip,isBusy,isPlaying}){
 let tracks={},scope=null,recording=null,active=false,expanded=false,preview=false,selection=null,batch=null,anchor=null,multiMode=false,lastTime=null,drag=null,autoKey=false,autoChoice=null,saveTimer=null,defaultEase=DEFAULT_CAMERA_EASING;
 try{const saved=localStorage.getItem("cstrike.replay.photo.autokey");if(saved!==null)autoChoice=saved==="true";}catch{}
 const toolbar=el("div",{class:"photo-inline photo-key-actions"}),add=btn("photoKeyAdd","＋ Key all",()=>addKeys()),prev=btn("photoKeyPrev","‹ Key",()=>adjacent(-1)),next=btn("photoKeyNext","Key ›",()=>adjacent(1));
 toolbar.append(add,prev,next);
 const help=el("small",{class:"photo-gif-hint"},"Scrub and edit to key changes. Command/Ctrl-click to toggle keys, Shift-click to select a range.");
 const autoInput=el("input",{type:"checkbox",id:"photoAutoKey"}),autoRow=el("label",{class:"photo-check"},"Auto Key");autoRow.prepend(autoInput);
 autoInput.onchange=()=>setAuto(autoInput.checked,true);
 const multiInput=el("input",{type:"checkbox",id:"photoKeyMultiSelect"}),multiRow=el("label",{class:"photo-check"},"Select multiple keys");multiRow.prepend(multiInput);
 multiInput.onchange=()=>{multiMode=multiInput.checked;sync();};
 const selectedParam=el("select",{id:"photoKeyParameter","aria-label":"Keyframe parameter"});selectedParam.append(el("option",{value:"all"},"All parameters"));for(const d of CAMERA_TRACKS)selectedParam.append(el("option",{value:d.id},d.group+" · "+d.label));
 const paramRow=el("label",{class:"photo-select"},"Parameter");paramRow.append(selectedParam);
 const easing=el("select",{id:"photoKeyEase","aria-label":"Keyframe easing"});easing.append(el("option",{value:"mixed",disabled:""},"Mixed"));for(const [k,v] of Object.entries(EASINGS))easing.append(el("option",{value:k},v));easing.value=defaultEase;
 const easeRow=el("label",{class:"photo-select"},"Ease to next key");easeRow.append(easing);
 const timeInput=el("input",{id:"photoKeyTime",type:"number",step:".001",min:"0","aria-label":"Selected key time in seconds"});
 const timeRow=el("label",{class:"photo-key-time"},"Selected key time");timeRow.append(timeInput);
 const keyValue=el("input",{id:"photoKeyValue",type:"number",step:".1","aria-label":"Selected key value"}),keyChoice=el("select",{id:"photoKeyChoice","aria-label":"Selected key option"}),valueRow=el("label",{class:"photo-key-time",hidden:""},"Value at key");valueRow.append(keyValue,keyChoice);
 const selectionInfo=el("small",{id:"photoKeyInfo",class:"photo-gif-hint",role:"status"});
 const update=btn("photoKeyUpdate","Update value",()=>updateSelected()),remove=btn("photoKeyRemove","",()=>deleteSelected());
 const trash=document.createElementNS("http://www.w3.org/2000/svg","svg");trash.setAttribute("viewBox","0 0 24 24");trash.setAttribute("width","17");trash.setAttribute("height","17");trash.setAttribute("fill","none");trash.setAttribute("stroke","currentColor");trash.setAttribute("stroke-width","1.7");trash.setAttribute("stroke-linecap","round");trash.setAttribute("stroke-linejoin","round");trash.setAttribute("aria-hidden","true");const trashPath=document.createElementNS(trash.namespaceURI,"path");trashPath.setAttribute("d","M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7");trash.append(trashPath);remove.append(trash);remove.className="photo-key-delete";remove.setAttribute("aria-label","Delete selected keys");remove.title="Delete selected keys";
 const edit=el("div",{class:"photo-inline"});edit.append(update,remove);
 const previewInput=el("input",{type:"checkbox",id:"photoKeyPreview"}),previewRow=el("label",{class:"photo-check"},"Preview animation");previewRow.prepend(previewInput);
 const play=btn("photoKeyPlay","Play camera",()=>{if(isPlaying()){onPause?.();return;}const times=cameraPathTimes(tracks);if(times.length<2)return;setPreview(true);onPlay(times[0],times.at(-1));});
 const clip=btn("photoKeyClip","Use path for clip",()=>{const times=cameraPathTimes(tracks);if(times.length>=2){setPreview(true);onClip(times[0],times.at(-1));}});
 const fit=btn("photoKeyFit","Fit keys",()=>{const times=cameraPathTimes(tracks);if(times.length)onFit(times[0],times.at(-1));});
 const transport=el("div",{class:"photo-inline"});transport.append(play,clip,fit);
 root.append(autoRow,multiRow,help,toolbar,paramRow,easeRow,timeRow,valueRow,selectionInfo,edit,previewRow,transport);
 const lane=el("section",{id:"photoCameraLane","aria-label":"Camera animation timeline",hidden:""});
 const header=el("div",{class:"photo-key-row photo-key-header",role:"group","aria-label":"Camera keyframes"});
 const expand=btn("photoKeyExpand","▸ Camera",()=>{expanded=!expanded;if(expanded)armAuto();render();});expand.setAttribute("aria-expanded","false");
 const headerLabel=el("div",{class:"photo-key-label"});const autoToggle=btn("photoAutoKeyToggle","Auto",()=>setAuto(!autoKey,true));autoToggle.title="Auto Key · record changed parameters at the playhead";autoToggle.setAttribute("aria-label","Toggle Auto Key");
 headerLabel.append(expand,autoToggle);
 const summary=el("div",{class:"photo-key-diamonds","data-track":"all"});header.append(summary,headerLabel);
 const detail=el("div",{class:"photo-key-track-scroll",hidden:""});lane.append(header,detail);timeline.append(lane);
 const trackRows=new Map();
 const viewport=timeline.parentElement;const syncScroll=()=>lane.style.setProperty("--camera-scroll",viewport.scrollLeft+"px");viewport.addEventListener("scroll",syncScroll,{passive:true});
 detail.addEventListener("wheel",e=>{if(!e.ctrlKey&&Math.abs(e.deltaY)>Math.abs(e.deltaX))e.stopPropagation();},{passive:true});
 for(const group of ["Transform","Lens","Grade"]){
  const title=el("div",{class:"photo-key-group"},group);detail.append(title);
  for(const d of CAMERA_TRACKS.filter(d=>d.group===group)){
   const row=el("div",{class:"photo-key-row"}),line=el("div",{class:"photo-key-diamonds","data-track":d.id}),label=el("div",{class:"photo-key-label"}),select=btn("photoKeyTrack-"+d.id,d.label,()=>{selectedParam.value=d.id;clearSelection();onSelect?.();render();}),plus=btn("photoKeyAt-"+d.id,"＋",()=>{selectedParam.value=d.id;onSelect?.();addKeys(d.id);});
   plus.title="Add "+d.label+" key at playhead";line.setAttribute("aria-label",d.label+" keyframes");label.append(select,plus);row.append(line,label);detail.append(row);trackRows.set(d.id,line);
  }
 }
 const idsFor=id=>id==="all"?CAMERA_TRACKS.map(d=>d.id):[id];
 const setPreview=value=>{const before=preview;preview=!!value;previewInput.checked=preview;if(before!==preview)onPreview(preview);};
 function timeAt(e){const r=getRange(),rect=rail.getBoundingClientRect();return r&&rect.width?Math.round((r.min+(r.max-r.min)*clamp((e.clientX-rect.left)/rect.width,0,1))*1000)/1000:null;}
 function timePct(time){const r=getRange();return r&&r.max>r.min?clamp((time-r.min)/(r.max-r.min)*100,0,100):0;}
 function selectedRefs(){return batch?[...batch.values()].filter(ref=>tracks[ref.id]?.some(k=>k.time===ref.time)):selection?cameraKeyRefs(tracks,selection.id,selection.time):[];}
 function selectedKeys(){return selectedRefs().map(({id,time})=>tracks[id].find(k=>k.time===time));}
 function clearSelection(){selection=null;batch=null;anchor=null;}
 function selectSingle(id,time){selection={id,time};batch=null;anchor={id,time};}
 function markerSelected(id,time,selected=new Set(selectedRefs().map(keyToken))){const refs=cameraKeyRefs(tracks,id,time);return refs.some(ref=>selected.has(keyToken(ref)));}
 function modifySelection(id,time,event){
  const target={id,time},refs=cameraKeyRefs(tracks,id,time);
  if(event.shiftKey&&anchor){
   const next=event.metaKey||event.ctrlKey?new Map(selectedRefs().map(ref=>[keyToken(ref),ref])):new Map();
   for(const ref of cameraKeyRange(tracks,anchor,target))next.set(keyToken(ref),ref);
   batch=next;
  }else{
   const next=new Map(selectedRefs().map(ref=>[keyToken(ref),ref])),all=refs.every(ref=>next.has(keyToken(ref)));
   for(const ref of refs)if(all)next.delete(keyToken(ref));else next.set(keyToken(ref),ref);
   batch=next;anchor=target;
  }
  selection=null;selectedParam.value=id;
  if(!batch.size)clearSelection();
  onSelect?.();render();
 }
 function flushSave(){clearTimeout(saveTimer);saveTimer=null;saveTracks(recording,tracks);}
 function changed(){flushSave();onChange();render();}
 function setAuto(value,explicit=false){autoKey=!!value;if(explicit){autoChoice=autoKey;try{localStorage.setItem("cstrike.replay.photo.autokey",String(autoKey));}catch{}}if(explicit&&autoKey&&cameraPathTimes(tracks).length)setPreview(true);sync();}
 function armAuto(){if(autoChoice===null)setAuto(true);if(autoKey&&cameraPathTimes(tracks).length)setPreview(true);}
 function recordAuto(before,after){
  const r=getRange();if(!active||!autoKey||!r?.ready||isBusy())return false;
  const t=clamp(r.time,r.min,r.max),at=cameraPathTimes(tracks).find(k=>Math.abs(k-t)<KEY_EPSILON)??t;
  const edits=autoCameraKeys(tracks,before,after,at,defaultEase);if(edits===null){selectionInfo.textContent="Maximum "+MAX_KEYS+" keys per parameter.";return false;}
  if(!edits.length)return true;
  clearTimeout(saveTimer);saveTimer=setTimeout(()=>{flushSave();if(active&&!drag)render();},180);
  // A repeated drag or slider update replaces the same key without rebuilding
  // all 21 rows on every animation frame.
  const newTime=edits.some(e=>!e.existing),next={id:edits.length===1?edits[0].id:"all",time:edits[0].time};
  const selectionChanged=batch!==null||selection?.id!==next.id||selection?.time!==next.time;
  selectSingle(next.id,next.time);selectedParam.value=next.id;
  setPreview(true);if(newTime||selectionChanged)render();else sync();
  return true;
 }
 function selectKey(id,time,seek=true,event=null){if(event&&(event.metaKey||event.ctrlKey||event.shiftKey||multiMode)){modifySelection(id,time,event);return;}selectSingle(id,time);selectedParam.value=id;setPreview(true);if(seek)onSeek(time);onSelect?.();render();}
 function addKeys(id=selectedParam.value){const r=getRange(),spec=getSpec();if(!active||!r||!spec||isBusy())return;const now=clamp(r.time,r.min,r.max),t=cameraPathTimes(tracks).find(k=>Math.abs(k-now)<KEY_EPSILON)??now;if(idsFor(id).some(key=>(tracks[key]?.length||0)>=MAX_KEYS&&!tracks[key].some(k=>Math.abs(k.time-t)<.0005))){selectionInfo.textContent="Maximum "+MAX_KEYS+" keys per parameter.";return;}for(const key of idsFor(id))putCameraKey(tracks,key,t,defs.get(key).read(spec),tracks[key]?.find(k=>Math.abs(k.time-t)<KEY_EPSILON)?.easing??defaultEase);selectSingle(id,t);selectedParam.value=id;setPreview(true);changed();}
 function updateSelected(){if(!selection||isBusy())return;const spec=getSpec();if(!spec)return;for(const id of idsFor(selection.id)){const k=tracks[id]?.find(k=>k.time===selection.time);if(k)putCameraKey(tracks,id,k.time,defs.get(id).read(spec),k.easing);}setPreview(true);changed();}
 function deleteSelected(){if(isBusy())return;for(const {id,time} of selectedRefs())tracks[id]=tracks[id].filter(k=>k.time!==time);clearSelection();if(!cameraPathTimes(tracks).length)setPreview(false);changed();}
 function retime(id,from,to){const r=getRange();if(!r||isBusy())return;to=clamp(to,r.min,r.max);if(!moveCameraKeys(tracks,idsFor(id),from,to)){selectionInfo.textContent="A key already exists at that time.";return;}selectSingle(id,to);setPreview(true);onSeek(to);changed();}
 function adjacent(dir){const r=getRange(),times=cameraPathTimes(tracks);if(!r||!times.length)return;const t=dir<0?times.findLast(t=>t<r.time-.0005):times.find(t=>t>r.time+.0005);if(t!==undefined)selectKey("all",t);}
 function marker(id,time,value,selected){const b=el("button",{type:"button",class:"photo-key-marker","data-track":id,"data-time":String(time),"aria-label":(id==="all"?"Camera":defs.get(id).label)+" key "+preciseClock(time-getRange().min)});
  b.style.left=timePct(time)+"%";b.title=(id==="all"?"Camera key":defs.get(id).label+" · "+String(value))+" · "+preciseClock(time-getRange().min);
  b.dataset.selected=String(markerSelected(id,time,selected));b.setAttribute("aria-pressed",b.dataset.selected);
  b.onpointerdown=e=>{if(isBusy()||e.button!==0&&e.pointerType!=="touch")return;e.preventDefault();e.stopPropagation();drag={id,time,x:e.clientX,move:false,target:b,modifiers:{metaKey:e.metaKey,ctrlKey:e.ctrlKey,shiftKey:e.shiftKey},modified:multiMode||e.metaKey||e.ctrlKey||e.shiftKey};b.setPointerCapture?.(e.pointerId);};
  b.onpointermove=e=>{if(drag?.target!==b||drag.modified)return;const to=timeAt(e);if(to==null)return;if(Math.abs(e.clientX-drag.x)>3)drag.move=true;if(drag.move)b.style.left=timePct(to)+"%";};
  b.onpointerup=e=>{if(drag?.target!==b)return;const d=drag;drag=null;e.preventDefault();e.stopPropagation();if(d.move)retime(id,time,timeAt(e));else selectKey(id,time,true,d.modifiers);render();};
  b.onpointercancel=()=>{drag=null;render();};b.onclick=e=>{e.stopPropagation();if(e.detail===0)selectKey(id,time,true,e);};
  b.onkeydown=e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.stopPropagation();e.preventDefault();retime(id,time,time+(e.key==="ArrowLeft"?-1:1)*(e.shiftKey?1:.1));}else if(e.key==="Delete"){e.stopPropagation();e.preventDefault();if(!markerSelected(id,time))selectSingle(id,time);deleteSelected();}};
  return b;
 }
 function fillLine(line,id,keys,selected){line.replaceChildren(...keys.map(k=>marker(id,k.time,k.value,selected)));line.onclick=e=>{if(e.target===line){const t=timeAt(e);if(t!==null){clearSelection();setPreview(true);onSeek(t);render();}}};}
 function sync(){
  if(!active)return;const r=getRange(),times=cameraPathTimes(tracks),keys=selectedKeys(),refs=selectedRefs(),bulk=batch!==null,busy=isBusy();
  add.textContent=selectedParam.value==="all"?"＋ Key all":"＋ Key "+defs.get(selectedParam.value).label;
  for(const b of [add,prev,next,update,remove,clip,play])b.disabled=busy;
  remove.disabled=busy||!keys.length;update.disabled=busy||bulk||!keys.length;remove.title=keys.length>1?"Delete "+keys.length+" selected keys":"Delete selected key";remove.setAttribute("aria-label",remove.title);prev.disabled=next.disabled=busy||!times.length;play.disabled=clip.disabled=busy||times.length<2;fit.disabled=busy||!times.length;play.textContent=isPlaying()?"Pause camera":"Play camera";
  autoInput.checked=autoKey;autoInput.disabled=autoToggle.disabled=busy;autoToggle.setAttribute("aria-pressed",String(autoKey));
  selectedParam.disabled=previewInput.disabled=multiInput.disabled=busy;easing.disabled=busy||keys.length>0&&refs.every(ref=>defs.get(ref.id).kind==="discrete");timeInput.disabled=busy||bulk||!keys.length;timeRow.hidden=bulk;
  if(selection&&r&&document.activeElement!==timeInput)timeInput.value=(selection.time-r.min).toFixed(3);
  if(!selection)timeInput.value="";
  const one=selection&&selection.id!=="all"&&keys.length===1,d=one?defs.get(selection.id):null;
  valueRow.hidden=!one;keyValue.hidden=!one||d.kind==="discrete";keyChoice.hidden=!one||d.kind!=="discrete";keyValue.disabled=keyChoice.disabled=busy;
  if(one){if(d.kind==="discrete"){
    const values=d.id==="dof"?["false","true"]:shapes;if(keyChoice.options.length!==values.length||keyChoice.options[0]?.value!==values[0])keyChoice.replaceChildren(...values.map(v=>el("option",{value:v},v==="true"?"On":v==="false"?"Off":v)));keyChoice.value=String(keys[0].value);
   }else{const [min,max]=limits[d.id];keyValue.min=String(min);keyValue.max=String(max);if(document.activeElement!==keyValue)keyValue.value=String(keys[0].value);}}
  if(keys.length){const adjustable=refs.filter(ref=>defs.get(ref.id).kind!=="discrete").map(({id,time})=>tracks[id].find(k=>k.time===time).easing),distinct=[...new Set(adjustable.length?adjustable:keys.map(k=>k.easing))];easing.value=distinct.length===1?distinct[0]:"mixed";}else easing.value=defaultEase;
  selectionInfo.textContent=bulk&&keys.length?keys.length+" selected keys · "+new Set(refs.map(ref=>ref.time)).size+" time positions":selection&&keys.length?(selection.id==="all"?keys.length+" parameter keys":defs.get(selection.id).label+" · "+String(keys[0].value))+" at "+preciseClock(selection.time-r.min):times.length+" key times · "+Object.values(tracks).reduce((n,k)=>n+k.length,0)+" parameter keys";
  previewInput.checked=preview;previewInput.disabled=busy||!times.length;
 }
 function render(){if(!active)return;syncRecording();syncScroll();const times=cameraPathTimes(tracks),selected=new Set(selectedRefs().map(keyToken));expand.textContent=(expanded?"▾":"▸")+" Camera · "+times.length;expand.setAttribute("aria-expanded",String(expanded));detail.hidden=!expanded;fillLine(summary,"all",times.map(time=>({time})),selected);if(expanded)for(const d of CAMERA_TRACKS)fillLine(trackRows.get(d.id),d.id,tracks[d.id]||[],selected);sync();updateTime(getRange()?.time);}
 function updateTime(time){if(!active||!Number.isFinite(time))return;lastTime=time;lane.style.setProperty("--camera-playhead",timePct(time)+"%");}
 selectedParam.onchange=()=>{clearSelection();render();};
 easing.onchange=()=>{if(!Object.hasOwn(EASINGS,easing.value))return;const refs=selectedRefs();if(!refs.length){defaultEase=easing.value;return;}if(applyCameraEasing(tracks,refs,easing.value))changed();};
 timeInput.onchange=()=>{if(!selection)return;const r=getRange(),to=Number(timeInput.value);if(r&&timeInput.value!==""&&Number.isFinite(to))retime(selection.id,selection.time,r.min+to);else sync();};
 function editValue(value){if(!selection||selection.id==="all"||isBusy())return;const key=tracks[selection.id]?.find(k=>k.time===selection.time);if(!key)return;const v=validValue(selection.id,value);if(v===undefined){sync();return;}key.value=v;setPreview(true);changed();}
 keyValue.onchange=()=>{if(keyValue.value!=="")editValue(Number(keyValue.value));};keyChoice.onchange=()=>editValue(selection?.id==="dof"?keyChoice.value==="true":keyChoice.value);
 previewInput.onchange=()=>{setPreview(previewInput.checked);sync();};
 function syncRecording(){const r=getRange();if(!r?.ready||!r.recording||r.recording===recording)return false;recording=r.recording;if(!cameraPathTimes(tracks).length)tracks=readSaved(recording,r.min,r.max);else saveTracks(recording,tracks);if(autoChoice!==false&&cameraPathTimes(tracks).length)armAuto();return true;}
 return {open(){const r=getRange();if(scope!==r?.scope){scope=r?.scope;recording=null;tracks={};clearSelection();preview=false;autoKey=autoChoice??false;}active=true;syncRecording();timeline.dataset.cameraTracks="true";lane.hidden=false;render();},close(){flushSave();active=false;lane.hidden=true;delete timeline.dataset.cameraTracks;},get preview(){return preview;},get autoKey(){return autoKey;},armAuto,recordAuto,flushSave,setPreview,edit(){if(preview){preview=false;previewInput.checked=false;sync();}},get tracks(){return tracks;},snapshot(){return structuredClone(tracks);},times:()=>cameraPathTimes(tracks),add:addKeys,render,refresh(){if(active){if(syncRecording())render();else sync();}},updateTime,sync};
}
