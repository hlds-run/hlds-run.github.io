// Fullscreen marking menu. All actions delegate to the existing controls or
// explicit application callbacks: there is no second replay state.
const NS="http://www.w3.org/2000/svg";
const directions=["play","camera","next","speed","xray","review","prev","layers"];
const icons={
  play:'M8 5l12 7-12 7z',pause:'M8 5v14m8-14v14',
  camera:'M3 6h14v12H3zM17 10l4-2v8l-4-2',
  next:'M5 5l10 7-10 7zM19 5v14',prev:'M19 5l-10 7 10 7zM5 5v14',
  speed:'M4 19a10 10 0 1 1 16 0zM12 15l4-6',
  xray:'M2 12c4-5 7-7 10-7s6 2 10 7c-4 5-7 7-10 7s-6-2-10-7zm7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0z',
  review:'M3 6V3h3m12 0h3v3m0 12v3h-3M6 21H3v-3M12 6v12m-6-6h12',
  layers:'M3 8l9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5',
  more:'M5 7h14M5 12h14M5 17h14',
};
const node=(tag,attrs={},text="")=>{
  const e=document.createElement(tag);
  for(const [key,value] of Object.entries(attrs))e.setAttribute(key,value);
  if(text)e.textContent=text;
  return e;
};
const svgNode=(tag,attrs)=>{
  const e=document.createElementNS(NS,tag);
  for(const [key,value] of Object.entries(attrs))e.setAttribute(key,value);
  return e;
};
function icon(name){
  const svg=svgNode("svg",{viewBox:"0 0 24 24",fill:"none",stroke:"currentColor","stroke-width":1.8,"stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true","focusable":"false"});
  svg.append(svgNode("path",{d:icons[name]||icons.more}));return svg;
}
function point(radius,angle){const theta=angle*Math.PI/180;return [176+radius*Math.sin(theta),176-radius*Math.cos(theta)];}
export function radialSector(index){
  const a=index*45-21,b=index*45+21;
  const outerA=point(172,a),outerB=point(172,b),innerB=point(47,b),innerA=point(47,a);
  return `M${outerA.join(" ")} A172 172 0 0 1 ${outerB.join(" ")} L${innerB.join(" ")} A47 47 0 0 0 ${innerA.join(" ")} Z`;
}
export function clampContextBox(x,y,width,height,bounds){
  const fit=(n,size,min,max)=>Math.min(Math.max(min,max-size),Math.max(min,n-size/2));
  return {left:fit(x,width,bounds.left,bounds.right),top:fit(y,height,bounds.top,bounds.bottom)};
}
function available(element){return !!element&&!element.disabled&&!element.hidden;}
function valueLabel(select){return select?.selectedOptions?.[0]?.textContent?.trim()||"";}
function pressed(element){return element?.getAttribute("aria-pressed")==="true"||element?.checked===true;}
function button(name){const b=node("button",{type:"button"});b.dataset.action=name;return b;}
function interactive(target){
  return !!target.closest?.("button,input,textarea,select,summary,label,a,[contenteditable=true],dialog,[role=dialog],#radarBox,#chatHistory,#shortcutHelp,#scoreboard,.roster,.observedPlayer");
}

export function createReplayContextMenu({viewer,fullscreenActive=()=>document.fullscreenElement===viewer||viewer.classList.contains("immersive"),ready=()=>true,blocked=()=>false,onOpen=()=>{},onClose=()=>{},actions={}}){
  const get=id=>document.getElementById(id);
  const control=(id,label,opts={})=>{
    const e=get(id),enabled=available(e);
    return {id,label,enabled,state:opts.toggle?pressed(e):null,shortcut:opts.shortcut||"",run:()=>{if(available(e))e.click();}};
  };
  const custom=(id,label,fn,enabled=true,state=null,shortcut="")=>({id,label,enabled:!!fn&&enabled,state,shortcut,run:fn});
  const sub=(id,label,detail="")=>({id,label,enabled:true,state:null,detail,submenu:id});
  const selector=(id,selectId,option,label=null)=>{
    const s=get(selectId);return {id,label:label||option.textContent?.trim()||option.value,enabled:available(s)&&!option.disabled&&!option.hidden,state:s?.value===option.value,run:()=>{if(!available(s)||option.disabled||option.hidden)return;s.value=option.value;s.dispatchEvent(new Event("change",{bubbles:true}));}};
  };
  const openControls=(page)=>()=>{
    if(actions.openControls){actions.openControls(page);return;}
    // Existing controls own disclosure and state. No synthetic keyboard events.
    const host=get("observerSettings");
    if(!host?.open)host?.querySelector("summary")?.click();
    get("control-tab-"+page)?.click();
  };
  const play=()=>control("play",get("play")?.getAttribute("aria-label")==="Pause"?"Pause":"Play",{shortcut:"Space"});
  const loopControls=()=>[
    control("reviewLoopA","Set repeat A",{shortcut:"Shift+I"}),
    control("reviewLoopB","Set repeat B",{shortcut:"Shift+O"}),
    control("reviewLoopGo","Go to A"),
    control("reviewLoopToggle",get("reviewLoopToggle")?.textContent?.trim()||"Repeat A–B",{toggle:true,shortcut:"Shift+L"}),
    control("reviewLoopClear","Clear repeat"),
  ];
  const profileControls=()=>["match","review","clean"].map(id=>control("profile-"+id,id[0].toUpperCase()+id.slice(1),{toggle:true}));
  const currentProfile=()=>viewer.dataset.profile?.replace(/^./,c=>c.toUpperCase())||"Match";
  const cameraLabel=()=>({"in-eye":"First-person",chase:"Chase",free:"Free"}[viewer.dataset.cameraMode]||"Camera");
  function rows(page){
    switch(page){
      case "speed":return [...(get("speed")?.options||[])].map(o=>selector("speed-"+o.value,"speed",o));
      case "playback":return [play(),sub("speed","Speed",valueLabel(get("speed"))),control("prev","Previous kill",{shortcut:"Shift+N"}),control("next","Next kill",{shortcut:"N"}),control("prevRound","Previous round",{shortcut:"["}),control("nextRound","Next round",{shortcut:"]"}),sub("loop","A–B repeat")];
      case "camera":{
        const hasCamera=available(get("chase"));
        const choices=actions.setCamera?[
          custom("first-person","First-person",()=>actions.setCamera("in-eye"),hasCamera,viewer.dataset.cameraMode==="in-eye"),
          custom("chase-camera","Chase camera",()=>actions.setCamera("chase"),hasCamera&&(!actions.canChase||actions.canChase()),viewer.dataset.cameraMode==="chase"),
          custom("free-camera","Free camera",()=>actions.setCamera("free"),hasCamera,viewer.dataset.cameraMode==="free"),
        ]:[control("chase","Cycle camera",{shortcut:"C"}),control("freeCameraToggle","Free camera",{toggle:true,shortcut:"O"})];
        return [...choices,control("directorAuto","Auto director",{toggle:true,shortcut:"A"}),
          control("reset","Auto follow / all players"),
          ...(actions.previousPlayer?[custom("previous-player","Previous player",actions.previousPlayer,true,null,"↑")]:[]),
          ...(actions.nextPlayer?[custom("next-player","Next player",actions.nextPlayer,true,null,"↓")]:[]),
          custom("follow-controls","Choose player…",openControls("watch"))];
      }
      case "layers":return [control("xrayToggle","X-ray silhouettes",{toggle:true,shortcut:"X"}),control("xrayNameToggle","Player names",{toggle:true}),control("trailsToggle","Grenade trails",{toggle:true,shortcut:"G"}),sub("radar","Radar",valueLabel(get("radarSize"))),control("killfeedToggle","Kill feed",{toggle:true}),control("chatMessagesToggle","Chat messages",{toggle:true}),custom("layer-controls","All layer controls…",openControls("layers"))];
      case "radar":return [...(get("radarSize")?.options||[])].map(o=>selector("radar-"+o.value,"radarSize",o));
      case "view":return [control("view2","2D overview",{toggle:true}),control("view3","3D map",{toggle:true}),sub("profile","Viewing profile",currentProfile()),sub("layers","Layers"),control("soundToggle",pressed(get("soundToggle"))?"Mute":"Unmute",{shortcut:"M"}),control("scoreboardToggle","Scoreboard",{shortcut:"Tab"}),control("chatHistoryToggle","Recorded chat",{shortcut:"Y"})];
      case "profile":return profileControls();
      case "review":return [control("profile-review","Review profile",{toggle:true}),sub("loop","A–B repeat"),
        control("aimHistoryToggle","Aim history",{toggle:true}),control("soundEspToggle","Sound ESP",{toggle:true,shortcut:"Z"}),
        ...(actions.reviewRows?.()||[]),custom("review-controls","All review tools…",openControls("review"))];
      case "loop":return loopControls();
      default:return [
        sub("playback","Playback",valueLabel(get("speed"))),
        sub("camera","Camera",cameraLabel()),
        sub("view","View & audio"),
        sub("layers","Overlay layers"),
        sub("review","Review"),
        sub("profile","Viewing profile",currentProfile()),
        control("shareMoment","Share moment"),control("helpToggle","Keyboard shortcuts",{shortcut:"?"}),
        custom("settings","Settings…",openControls("settings")),
        control("fullscreen","Exit fullscreen",{shortcut:"F"}),
      ];
    }
  }
  function ringRows(){
    const x=control("xrayToggle","X-ray",{toggle:true,shortcut:"X"}),p=play();
    return [
      {...p,icon:p.label==="Pause"?"pause":"play"},
      {...sub("camera","Camera",cameraLabel()),icon:"camera"},
      {...control("next","Next kill",{shortcut:"N"}),icon:"next"},
      {...sub("speed","Speed",valueLabel(get("speed"))),icon:"speed"},
      {...x,detail:x.enabled?(x.state?"On":"Off"):"3D only",icon:"xray"},
      {...sub("review","Review"),icon:"review"},
      {...control("prev","Prev kill",{shortcut:"Shift+N"}),icon:"prev"},
      {...sub("layers","Layers"),icon:"layers"},
    ];
  }
  const root=node("div",{id:"replayContextMenu",class:"replay-context",role:"dialog","aria-label":"Fullscreen replay shortcuts","aria-modal":"true",hidden:""});
  const ring=node("div",{class:"replay-context-ring",role:"group","aria-label":"Quick actions"});
  const list=node("div",{class:"replay-context-list",role:"group","aria-label":"Replay menu",hidden:""});
  root.append(ring,list);viewer.append(root);
  let mode="ring",pageStack=[],origin={x:0,y:0},previousFocus=null,ringButtons=[],focusables=[];
  const open=()=>!root.hidden;
  function geometry(){
    const rect=root.getBoundingClientRect(),css=getComputedStyle(root);
    return {rect,left:parseFloat(css.paddingLeft)||8,top:parseFloat(css.paddingTop)||8,right:rect.width-(parseFloat(css.paddingRight)||8),bottom:rect.height-(parseFloat(css.paddingBottom)||8)};
  }
  function place(){
    const bounds=geometry(),x=origin.x-bounds.rect.left,y=origin.y-bounds.rect.top;
    const minSide=Math.min(bounds.right-bounds.left,bounds.bottom-bounds.top);
    if(mode==="ring"&&minSide<316){showList(["main"]);return;}
    if(mode==="ring"){
      const size=Math.min(352,minSide);
      Object.assign(ring.style,{width:size+"px",height:size+"px",...Object.fromEntries(Object.entries(clampContextBox(x,y,size,size,bounds)).map(([k,v])=>[k,v+"px"]))});
    }else{
      list.style.width=Math.max(0,Math.min(304,bounds.right-bounds.left))+"px";
      list.style.maxHeight=Math.max(0,bounds.bottom-bounds.top)+"px";
      const r=list.getBoundingClientRect(),p=clampContextBox(x,y,r.width,r.height,bounds);
      list.style.left=p.left+"px";list.style.top=p.top+"px";
    }
  }
  function restore(){
    if(previousFocus?.isConnected&&viewer.contains(previousFocus)&&previousFocus.getClientRects().length&&!previousFocus.closest("[inert]")){
      previousFocus.focus({preventScroll:true});
    }else{
      if(!viewer.hasAttribute("tabindex"))viewer.tabIndex=-1;
      viewer.focus({preventScroll:true});
    }
  }
  function close({restoreFocus=true}={}){
    if(!open())return false;
    root.hidden=true;delete viewer.dataset.replayContextOpen;
    onClose();
    if(restoreFocus)restore();
    previousFocus=null;return true;
  }
  function activate(action){
    if(!action.enabled)return;
    if(action.submenu){showList(mode==="ring"?["main",action.submenu]:[...pageStack,action.submenu]);return;}
    close();action.run?.();
  }
  function paintButton(b,action,radial=false){
    b.disabled=!action.enabled;
    b.setAttribute("aria-label",action.detail?action.label+" · "+action.detail:action.label);
    if(action.state!==null&&action.state!==undefined)b.setAttribute("aria-pressed",String(action.state));
    if(action.submenu)b.setAttribute("aria-haspopup","true");
    if(action.shortcut)b.title=action.label+" · "+action.shortcut;
    if(radial){
      b.append(icon(action.icon),node("span",{class:"replay-context-label"},action.label));
      if(action.detail)b.append(node("small",{},action.detail));
    }else{
      b.append(node("span",{class:"replay-context-label"},action.label));
      const detail=action.detail||action.shortcut||(action.state===true?"✓":"");
      if(detail)b.append(node("small",{},detail));
      if(action.submenu)b.append(node("span",{class:"replay-context-chevron","aria-hidden":"true"},"›"));
    }
    b.onclick=()=>activate(action);
  }
  function focusFirst(listing=focusables){listing.find(e=>!e.disabled)?.focus({preventScroll:true});}
  function showRing(){
    mode="ring";pageStack=[];list.hidden=true;ring.hidden=false;ring.replaceChildren();ringButtons=[];
    const canvas=svgNode("svg",{class:"replay-context-sectors",viewBox:"0 0 352 352","aria-hidden":"true",focusable:"false"});
    ring.append(canvas);
    ringRows().forEach((a,i)=>{
      const sector=svgNode("path",{d:radialSector(i),class:"replay-context-sector","data-active":"false","data-disabled":String(!a.enabled)});
      const b=button(directions[i]);b.className="replay-context-wedge";b.dataset.index=String(i);
      if(a.state===true)sector.dataset.selected="true";
      const [x,y]=point(107,i*45);
      b.style.left=(x/352*100)+"%";b.style.top=(y/352*100)+"%";
      paintButton(b,a,true);
      const highlight=()=>{canvas.querySelectorAll("path[data-active=true]").forEach(p=>p.dataset.active="false");sector.dataset.active="true";};
      b.addEventListener("focus",highlight);b.addEventListener("pointerenter",highlight);
      sector.addEventListener("pointerenter",highlight);sector.addEventListener("click",()=>activate(a));
      ring.append(b);canvas.append(sector);ringButtons.push(b);
    });
    const center=button("more");center.className="replay-context-center";
    center.append(icon("more"),node("span",{},"All actions"));center.setAttribute("aria-label","All replay actions");center.setAttribute("aria-haspopup","true");
    center.onclick=()=>showList(["main"]);
    ring.append(center);focusables=[...ringButtons,center];place();
    if(mode==="ring")center.focus({preventScroll:true});
  }
  const titles={main:"Replay actions",playback:"Playback",speed:"Playback speed",camera:"Camera",view:"View & audio",layers:"Overlay layers",radar:"Radar",review:"Review",profile:"Viewing profile",loop:"Repeat a segment"};
  function showList(stack){
    mode="list";pageStack=stack;ring.hidden=true;list.hidden=false;list.replaceChildren();
    const page=stack.at(-1),head=node("div",{class:"replay-context-list-head"});
    const back=button("back");back.className="replay-context-back";back.textContent="‹";back.title=stack.length>1?"Back":"Radial menu";back.setAttribute("aria-label",back.title);
    const small=geometry();
    back.hidden=stack.length===1&&Math.min(small.right-small.left,small.bottom-small.top)<316;
    back.onclick=()=>stack.length>1?showList(stack.slice(0,-1)):showRing();
    const heading=node("strong",{},titles[page]||"Replay actions"),dismiss=button("dismiss");dismiss.textContent="×";dismiss.setAttribute("aria-label","Close replay menu");
    dismiss.className="replay-context-dismiss";dismiss.onclick=()=>close();
    head.append(back,heading,dismiss);list.append(head);
    const options=node("div",{class:"replay-context-list-options"});list.append(options);
    const buttons=rows(page).map(a=>{const b=button(a.id);paintButton(b,a);options.append(b);return b;});
    focusables=[...buttons,...(back.hidden?[]:[back]),dismiss];place();focusFirst();
  }
  function showAt(x,y,ordinary=false){
    if(!fullscreenActive()||!ready()||blocked())return false;
    const wasOpen=open();
    if(!wasOpen){previousFocus=document.activeElement;root.hidden=false;viewer.dataset.replayContextOpen="true";onOpen();}
    origin={x,y};if(ordinary)showList(["main"]);else showRing();return true;
  }
  function canOpen(target){return !!target.closest?.(".field")&&!interactive(target);}
  // Fullscreen reserves RMB for shortcuts, including free camera. Left drag
  // remains the free camera's look gesture; outside fullscreen behavior stays native.
  // Touch parity: a stationary, single-finger hold in fullscreen opens
  // the ordinary action list. Drag, pinch, timeline and free camera remain
  // unaffected; touch never emulates an RMB click on a player.
  let touchHold=null,touchOpened=null,touchOpenAt=0;
  const touches=new Set();
  function cancelHold(){if(touchHold){clearTimeout(touchHold.timer);touchHold=null;}}
  viewer.addEventListener("pointerdown",e=>{
    if(e.pointerType==="touch"){
      touchOpened=null;touches.add(e.pointerId);
      if(touches.size!==1){cancelHold();return;}
      if(open()||!canOpen(e.target)||!fullscreenActive()||!ready()||blocked()||viewer.dataset.freeCamera==="true")return;
      const hold={id:e.pointerId,x:e.clientX,y:e.clientY,timer:null};
      hold.timer=setTimeout(()=>{
        if(touchHold!==hold||touches.size!==1||viewer.dataset.freeCamera==="true")return;
        touchHold=null;
        if(showAt(hold.x,hold.y,true)){touchOpened=hold.id;touchOpenAt=performance.now();}
      },550);
      touchHold=hold;return;
    }
    if(e.button!==2||open()||!canOpen(e.target))return;
    if(showAt(e.clientX,e.clientY)){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  window.addEventListener("pointermove",e=>{
    if(touchHold?.id===e.pointerId&&Math.hypot(e.clientX-touchHold.x,e.clientY-touchHold.y)>10)cancelHold();
  },{capture:true,passive:true});
  for(const name of ["pointerup","pointercancel"])window.addEventListener(name,e=>{
    if(e.pointerType!=="touch")return;
    touches.delete(e.pointerId);if(touchHold?.id===e.pointerId)cancelHold();
    // The release that ends a long press must not activate a menu item.
    if(touchOpened===e.pointerId&&performance.now()-touchOpenAt<2000&&e.type==="pointerup"){e.preventDefault();}
  },true);
  viewer.addEventListener("click",e=>{
    if(touchOpened===e.pointerId&&performance.now()-touchOpenAt<750&&e.pointerType==="touch"){touchOpened=null;e.preventDefault();e.stopImmediatePropagation();}
  },true);
  viewer.addEventListener("contextmenu",e=>{
    if(open()){e.preventDefault();e.stopImmediatePropagation();return;}
    const touch=e.pointerType==="touch"||e.sourceCapabilities?.firesTouchEvents;
    if(touch){
      if(touchHold&&fullscreenActive()&&canOpen(e.target)&&viewer.dataset.freeCamera!=="true"){e.preventDefault();e.stopImmediatePropagation();}
      return;
    }
    if(!canOpen(e.target))return;
    if(showAt(e.clientX,e.clientY)){e.preventDefault();e.stopImmediatePropagation();}
  },true);
  root.addEventListener("pointerdown",e=>{
    if(e.target===root){e.preventDefault();e.stopPropagation();close();}
  });
  document.addEventListener("keydown",e=>{
    const keyboardOpen=e.key==="ContextMenu"||(e.key==="F10"&&e.shiftKey);
    if(!open()){
      if(keyboardOpen&&!interactive(e.target)&&fullscreenActive()&&ready()){
        const r=viewer.getBoundingClientRect();
        if(showAt(r.left+r.width/2,r.top+r.height/2,true)){e.preventDefault();e.stopImmediatePropagation();}
      }
      return;
    }
    e.stopImmediatePropagation();
    if(e.key==="Escape"){e.preventDefault();close();return;}
    if(e.key===" "||e.key==="Enter")return; // preserve native focused-button activation
    const enabled=focusables.filter(e=>!e.disabled&&!e.hidden),current=enabled.indexOf(document.activeElement);
    const delta=e.key==="Tab"?(e.shiftKey?-1:1):(["ArrowRight","ArrowDown"].includes(e.key)?1:["ArrowLeft","ArrowUp"].includes(e.key)?-1:0);
    if(delta||["Home","End","Backspace"].includes(e.key)){
      e.preventDefault();
      if(e.key==="Backspace"&&mode==="list"&&pageStack.length>1){showList(pageStack.slice(0,-1));return;}
      if(e.key==="Home")focusFirst(enabled);
      else if(e.key==="End")enabled.at(-1)?.focus({preventScroll:true});
      else if(delta)enabled[(current+delta+enabled.length)%enabled.length]?.focus({preventScroll:true});
    }else e.preventDefault();
  },true);
  const fullscreenChanged=()=>{if(!fullscreenActive())cancelHold();if(open()&&!fullscreenActive())close({restoreFocus:false});else if(open())place();};
  document.addEventListener("fullscreenchange",fullscreenChanged);
  window.addEventListener("resize",fullscreenChanged);
  window.addEventListener("blur",()=>{cancelHold();touches.clear();close({restoreFocus:false});});
  document.addEventListener("visibilitychange",()=>{if(document.hidden){cancelHold();touches.clear();close({restoreFocus:false});}});
  new MutationObserver(fullscreenChanged).observe(viewer,{attributes:true,attributeFilter:["class"]});
  return {get open(){return open();},close,showAt};
}
