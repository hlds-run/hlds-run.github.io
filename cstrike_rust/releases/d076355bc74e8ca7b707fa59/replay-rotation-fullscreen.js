// Device orientation is distinct from a responsive viewport resize (e.g.
// mobile keyboard or desktop window). Prefer Screen Orientation API or
// legacy handset angle; viewport orientation is only a final fallback.
export function screenLandscape(screen,legacyAngle,viewportLandscape){
 const type=screen?.orientation?.type;
 if(typeof type==="string"&&/^(portrait|landscape)-/.test(type))return type.startsWith("landscape");
 if(Number.isFinite(legacyAngle))return Math.abs(legacyAngle)%180===90;
 return !!viewportLandscape;
}
export class RotationFullscreen{
 constructor({active,enter,exit}){this.active=active;this.enter=enter;this.exit=exit;this.owned=false;this.eligible=false;this.landscape=null;}
 sync({mobile,landscape,ready,enabled},native=false){
  const eligible=!!(mobile&&ready&&enabled),changed=this.landscape!==landscape,started=eligible&&!this.eligible;
  this.eligible=eligible;this.landscape=landscape;
  if(!eligible||!landscape){if(this.owned){this.owned=false;this.exit();}return;}
  // Never claim a manual fullscreen session. An explicit exit remains in
  // effect through resizes and secondary landscape orientations.
  if((changed||started)&&!this.active()){this.owned=true;if(this.enter(native)===false)this.owned=false;}
 }
 manualExit(){this.owned=false;}
 observeExit(){if(this.owned&&!this.active())this.owned=false;}
}
export function attachRotationFullscreen(root,{active,enter,exit,doc=document,win=window,nav=navigator}={}){
 const label=doc.createElement("label");label.textContent="Fullscreen on rotation";
 const check=doc.createElement("input");check.type="checkbox";check.id="autoRotateFullscreen";label.append(check);
 const note=doc.createElement("small");note.className="layout-note";note.textContent="Rotate to landscape to expand the replay; rotate back to return. Native fullscreen when permitted.";
 root.append(label,note);
 const coarse=win.matchMedia("(pointer: coarse)"),viewport=win.matchMedia("(orientation: landscape)");
 const mobile=()=>coarse.matches&&nav.maxTouchPoints>0;
 let ready=false;try{check.checked=win.localStorage.getItem("replay-lab:fullscreen-on-rotation")!=="false";}catch{check.checked=true;}
 const controller=new RotationFullscreen({active,enter,exit});
 function sync(native=false,force=false){
  const touch=mobile();label.hidden=note.hidden=!touch;
  if(doc.hidden&&!force)return;
  controller.sync({mobile:touch,landscape:screenLandscape(win.screen,win.orientation,viewport.matches),ready,enabled:check.checked},native);
 }
 check.addEventListener("change",()=>{try{win.localStorage.setItem("replay-lab:fullscreen-on-rotation",String(check.checked));}catch{}sync(false,true);});
 // Use the real orientation event task for native fullscreen, since some
 // browsers allow a request specifically during a user-generated rotation.
 const orientation=win.screen?.orientation;
 if(orientation&&typeof orientation.addEventListener==="function")orientation.addEventListener("change",()=>sync(true));
 else if(Number.isFinite(win.orientation))win.addEventListener("orientationchange",()=>sync(true));
 else viewport.addEventListener("change",()=>sync(false));
 coarse.addEventListener("change",()=>sync(false));
 doc.addEventListener("visibilitychange",()=>{if(!doc.hidden)sync(false);});
 sync();
 return {setReady(v){ready=!!v;sync(false,true);},manualExit:()=>controller.manualExit(),observeExit:()=>controller.observeExit(),get owned(){return controller.owned;}};
}
