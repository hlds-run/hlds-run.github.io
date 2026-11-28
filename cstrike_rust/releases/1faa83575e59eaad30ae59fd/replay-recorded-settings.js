// Recorded client settings are not the viewer's settings. A DEM command is
// evidence of an assignment request, not a proof of the initial/active cvar.
const SETTINGS=[
 ["cl_righthand","Weapon hand"],["cl_crosshair_size","Crosshair size"],
 ["cl_crosshair_color","Crosshair color"],["cl_crosshair_translucent","Crosshair translucency"],
 ["cl_dynamiccrosshair","Dynamic crosshair"],["crosshair","Crosshair"],
 ["cl_bob","Weapon bob"],["cl_bobcycle","Bob cycle"],["cl_bobup","Bob up"],
 ["sensitivity","Mouse sensitivity"],["zoom_sensitivity_ratio","Zoom sensitivity ratio"],
 ["m_pitch","Mouse pitch"],["m_yaw","Mouse yaw"],["m_filter","Mouse filter"],["m_rawinput","Raw mouse input"],
 ["cl_lw","Local weapon prediction"],["cl_lc","Lag compensation"],["cl_minmodels","Minimal player models"],
 ["viewsize","View size"],["hud_fastswitch","Fast weapon switch"],["hud_draw","HUD enabled"],
 ["fps_max","FPS limit"],["cl_cmdrate","Command rate"],["cl_updaterate","Update rate"],["ex_interp","Interpolation"],
];
const ACTIONS=["Attack","Jump","Duck","Forward","Back","Use","Cancel","Turn left","Turn right","Move left","Move right","Secondary attack","Run","Reload","Alt 1","Scoreboard"];
export function recordedSettingsView(meta,recorded,frame,chosen,fov=null){
 const local=frame?.pov, recorder=meta?.localSlot;
 const hltv=meta?.hltv===true, known=new Map();
 if(!hltv&&meta)for(const e of recorded?.changes||[])if(SETTINGS.some(([key])=>key===e.name))known.set(e.name,e);
 const rows=SETTINGS.map(([key,label])=>{
  const e=known.get(key);let value=e?.value;
  if(key==="cl_righthand"&&(value===0||value===1))value=value===1?"Right":"Left";
  else if(Array.isArray(value))value=value.join(" ");
  return {key,label,value:e?String(value):"Not recorded",time:e?.fileTime??null};
 });
 // Usercmd describes only the original recording client. Do not attribute
 // its button bits to another observed player, physical keyboard or binds.
 const cmd=!hltv&&chosen?.pov&&chosen.slot===recorder&&local?.slot===recorder?local.usercmd:null;
 const actions=cmd&&Number.isInteger(cmd.buttons)?ACTIONS.filter((_,i)=>cmd.buttons&(1<<i)):null;
 const viewFov=chosen?.pov&&Number.isFinite(local?.fov)?local.fov:Number.isFinite(fov)?fov:null;
 return {loaded:!!meta,hltv,recorder:recorder??null,rows,changes:recorded?.matched??0,consoleRecords:recorded?.consoleRecords??0,
   complete:recorded?.complete??false,actions,movement:cmd?.movement??null,commandMsec:cmd?.msec??null,viewFov,
   cameraAngles:chosen?.pov&&Array.isArray(local?.angles)?local.angles:null};
}
let panel=null, body=null, latest=null, dynamic=null, staticKey="", dynamicSignature="";
function appendText(parent,tag,text){const n=document.createElement(tag);n.textContent=text;parent.append(n);return n;}
function draw(){
 if(!panel?.open||!latest)return;
 const data=recordedSettingsView(...latest);
 const key=JSON.stringify([data.loaded,data.hltv,data.recorder,data.rows,data.changes,data.consoleRecords,data.complete]);
 if(key!==staticKey){
  staticKey=key;dynamicSignature="";body.replaceChildren();
  if(!data.loaded){appendText(body,"p","Load a demo to inspect its recorded settings.");return;}
  appendText(body,"p",data.hltv?"HLTV does not contain individual player client settings.":"Recording client's settings · slot "+(data.recorder??"unknown")+". Not the viewer or observed teammate's settings.");
  appendText(body,"small","Exact recorded cvar assignments only. Initial values and command acceptance are not recorded. Values below are the last assignment found in the file, not a timed config snapshot.");
  const dl=document.createElement("dl");dl.style.margin="8px 0";dl.style.display="grid";dl.style.gridTemplateColumns="minmax(0,1fr) minmax(0,1fr)";dl.style.gap="4px 8px";
  for(const r of data.rows){
   const dt=appendText(dl,"dt",r.label);dt.title=r.key;
   const dd=appendText(dl,"dd",r.value);dd.style.margin="0";dd.style.textAlign="right";
   dd.dataset.cvar=r.key;if(r.time!==null)dd.title="Recorded file time "+r.time.toFixed(3)+" s";
  }
  body.append(dl);
  appendText(body,"small",data.hltv?"Visual cvars remain unknown; manual observer controls are independent.":data.changes+" validated assignments among "+data.consoleRecords+" console records."+(data.complete?"":" Scan or settings index incomplete."));
  appendText(body,"h4","Current recorded camera / input");
  dynamic=document.createElement("div");body.append(dynamic);
  appendText(body,"small","Recorded action flags are not physical keys, binds or mouse sensitivity.");
 }
 if(!data.loaded)return;
 const sig=JSON.stringify([data.viewFov,data.cameraAngles,data.actions,data.movement]);
 if(sig===dynamicSignature)return;dynamicSignature=sig;
 dynamic.replaceChildren();
 const f=appendText(dynamic,"p","FOV: "+(data.viewFov===null?"Not recorded":data.viewFov.toFixed(1)+"°"));f.dataset.recordedFov=data.viewFov??"unknown";
 if(data.cameraAngles)appendText(dynamic,"p","View pitch / yaw: "+data.cameraAngles.slice(0,2).map(v=>v.toFixed(1)+"°").join(" / "));
 const a=appendText(dynamic,"p","Actions: "+(data.actions===null?"Not available for this camera":data.actions.join(" · ")||"None"));a.dataset.recordedActions=data.actions?.join(",")??"unknown";
 if(data.movement&&data.movement.every(Number.isFinite))appendText(dynamic,"p","Forward / side / up: "+data.movement.map(v=>v.toFixed(0)).join(" / ")+" units/s");
}
export function updateRecordedSettings(meta,recorded,frame,chosen,fov=null){
 if(!panel){
  const parent=document.querySelector("#observerSettings .observer-advanced");if(!parent)return;
  panel=document.createElement("details");panel.id="recordedSettings";panel.style.margin="6px 0";
  appendText(panel,"summary","Recorded settings");body=document.createElement("div");body.style.fontSize="12px";body.style.padding="6px 0";panel.append(body);
  panel.addEventListener("toggle",draw);parent.prepend(panel);
 }
 latest=[meta,recorded,frame,chosen,fov];
 draw();
}
