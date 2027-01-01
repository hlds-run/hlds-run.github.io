import {displayText} from "./replay-messages.js";
import {preciseClock} from "./replay-time.js";
import {parseJumpHudReports,resolveJumpDistance} from "./replay-jump-stats.js";
const finite=Number.isFinite,fmt=(n,d=1)=>finite(n)?n.toFixed(d):"—",signed=n=>finite(n)?(n>=0?"+":"")+n.toFixed(1):"—",percent=n=>finite(n)?n+"%":"—";
const ns="http://www.w3.org/2000/svg";
const distanceLabel=d=>d.source==="recorded"?"KZ distance · HUD":d.source==="estimated"?"KZ distance · est.":"Center travel · u";
const distanceValue=d=>d.source==="estimated"?"≈"+fmt(d.value,2):fmt(d.value,d.source==="recorded"?2:1);
const distanceHint=d=>d.source==="recorded"?"Recorded server JumpStats HUD; block is a separate measurement.":d.source==="estimated"?"Sampled horizontal center displacement + 32-unit player hull. Not a measured block.":"Sampled horizontal center displacement. No verified KZ distance for this landing.";
function distanceMetric(root,d){const box=metric(root,distanceLabel(d),distanceValue(d));box.title=distanceHint(d);box.dataset.distanceSource=d.source;return box;}
const colors={A:"#77b8fb",D:"#e8b66d",none:"#586879",unknown:"#424d59"};
const lateral=k=>k==="A"||k==="D";
// An overlap is literally both recorded commands across the same interval.
// Follow the preceding/following direction when changing keys; otherwise
// use a deterministic A/D ordering, never invent a third input color.
function overlapKeys(groups,i){const prev=groups[i-1]?.key,next=groups[i+1]?.key;return lateral(prev)&&lateral(next)&&prev!==next?[prev,next]:lateral(prev)?[prev,prev==="A"?"D":"A"]:lateral(next)?[next==="A"?"D":"A",next]:["A","D"];}
const labels={A:"A / Left",D:"D / Right",both:"A+D",none:"No A/D",unknown:"Unknown"};
const make=(tag,cls="",value="")=>{const el=document.createElement(tag);if(cls)el.className=cls;if(value)el.textContent=value;return el;};
const svg=(tag,attrs={})=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el;};
const button=(id,label,fn)=>{const b=make("button","",label);b.type="button";b.id=id;b.addEventListener("click",fn);return b;};
function metric(root,label,value,quality){
 const box=make("div","jump-metric"),name=make("small","",label),val=make("b","",value);if(quality)val.dataset.quality=quality;box.append(name,val);root.append(box);return box;
}
function graphFor(j,onSeek,onHover){
 const chart=svg("svg",{viewBox:"0 0 640 262",id:"jumpGraph",role:"slider",tabindex:0,"aria-valuemin":0,"aria-valuemax":j.trace.length-1,"aria-valuenow":0,"aria-label":"Inspect stored jump samples. Drag the graph to seek. Arrow keys move one sample."});
 const points=j.trace,first=points[0].time,span=j.end-first,left=86,right=632,width=right-left;
 const x=t=>left+width*Math.max(0,Math.min(1,(t-first)/span)),min=Math.max(0,Math.floor(Math.min(...points.map(p=>p.speed))/25)*25-10),max=Math.max(min+25,Math.ceil(Math.max(...points.map(p=>p.speed))/25)*25);
 const y=v=>90-(v-min)/(max-min)*64;
 const add=(tag,at,value)=>{const el=svg(tag,at);if(value!=null)el.textContent=value;chart.append(el);return el;};
 add("rect",{x:left,y:15,width,height:216,rx:4,fill:"#101923"});
 for(let i=0;i<4;i++){const value=min+(max-min)*i/3,yy=y(value);add("path",{d:"M"+left+" "+yy+"H"+right,stroke:"#2d3b49"});add("text",{x:left-6,y:yy+3,"text-anchor":"end",class:"jump-svg-label"},Math.round(value));}
 const takeoff=x(j.start);
 add("rect",{x:left,y:15,width:takeoff-left,height:216,fill:"#304760",opacity:.34,"data-phase":"preparation"});
 if(takeoff-left>75)add("text",{x:(left+takeoff)/2,y:12,"text-anchor":"middle",class:"jump-svg-label"},"PREPARATION");
 if(right-takeoff>55)add("text",{x:(takeoff+right)/2,y:12,"text-anchor":"middle",class:"jump-svg-label"},"FLIGHT");
 function lateralBar(k,a,b,order=["A","D"]){
  const w=Math.max(.4,b-a);
  if(k==="both"){for(const [lane,key] of order.entries())add("rect",{x:a,y:102+lane*7.5,width:w,height:7.5,fill:colors[key],"data-overlap":"true","data-key":key});}
  else add("rect",{x:a,y:102,width:w,height:15,rx:1,fill:colors[k]});
 }
 // Preserve the airborne grouping and show the actual preceding A/D samples.
 for(let i=1;i<points.length&&points[i].time<=j.start;i++)lateralBar(points[i].key,x(points[i-1].time),x(points[i].time));
 for(const [i,g] of j.groups.entries()){
  const a=x(g.start),b=x(g.end);add("path",{d:"M"+a+" 15V164",stroke:"#354355","stroke-width":.6});
  lateralBar(g.key,a,b,g.key==="both"?overlapKeys(j.groups,i):undefined);
  if(b-a>18)add("text",{x:(a+b)/2,y:113,"text-anchor":"middle",fill:"#121a23","font-size":10,"font-weight":700},g.key==="none"?"–":g.key==="both"?"A+D":g.key==="unknown"?"?":g.key);
 }
 for(let i=1;i<points.length;i++){
  const p=points[i],a=x(points[i-1].time),b=x(p.time),w=Math.max(.4,b-a-.35),dir=p.yawDelta===null?"unknown":p.yawDelta>.001?"A":p.yawDelta<-.001?"D":"none";
  add("rect",{x:a,y:121,width:w,height:15,fill:colors[dir]});
  add("rect",{x:a,y:140,width:w,height:15,fill:p.delta===null?colors.unknown:p.delta>.001?"#57d6a0":p.delta<-.001?"#f17c83":"#586879"});
 }
 // Render sampled action state as independent lanes: Duck and Jump can
 // overlap, and missing command bits are unknown, not released.
 for(const [field,row,color] of [["duck",159,"#c3a9ff"],["jump",178,"#77b8fb"],["ground",197,"#57d6a0"]]){
  add("rect",{x:left,y:row,width,height:15,rx:2,fill:"#233140"});
  let begin=0;
  while(begin<points.length){
   const state=points[begin][field];let end=begin+1;while(end<points.length&&points[end][field]===state)end++;
   const a=x(points[begin].time),b=x(points[Math.min(end,points.length-1)].time);
   if(state!==false){
    const rect=add("rect",{x:Math.min(a,right-1),y:row,width:Math.max(1,b-a),height:15,rx:1,fill:state===null?"#586879":color,"data-action":field,"data-state":state===null?"unknown":"active","data-start":points[begin].time,"data-end":points[Math.min(end,points.length-1)].time});
    rect.append(svg("title"));rect.lastChild.textContent=field+" · "+(state===null?"unknown":"active")+" · "+Math.round((points[begin].time-j.start)*1000)+" ms";
   }
   begin=end;
  }
 }
 add("path",{d:points.map((p,i)=>(i?"L":"M")+x(p.time).toFixed(2)+" "+y(p.speed).toFixed(2)).join(" "),fill:"none",stroke:"#57d6a0","stroke-width":1.8,"stroke-linejoin":"round"});
 for(const [row,lab] of [[109,"A / D"],[128,"View Δyaw"],[147,"Δ speed"],[166,"Duck"],[185,"Jump"],[204,"On Ground"]])add("text",{x:left-6,y:row+4,"text-anchor":"end",class:"jump-svg-label"},lab);
 add("line",{x1:takeoff,x2:takeoff,y1:15,y2:231,stroke:"#e8b66d","stroke-width":1.2,"stroke-dasharray":"3 3","data-takeoff":"true"});
 const cursor=add("line",{x1:left,x2:left,y1:15,y2:231,stroke:"#c3a9ff","stroke-width":1.6});
 const dot=add("circle",{cx:left,cy:y(points[0].speed),r:3,fill:"#c3a9ff"});
 const hoverLine=add("line",{x1:left,x2:left,y1:15,y2:231,stroke:"#c3a9ff","stroke-width":1,"stroke-dasharray":"3 3",opacity:0,"pointer-events":"none"});
 const hover=i=>{hoverLine.setAttribute("opacity",i===null?0:.55);if(i!==null){hoverLine.setAttribute("x1",x(points[i].time));hoverLine.setAttribute("x2",x(points[i].time));}onHover(i);};
 for(const [t,anchor] of [...(takeoff-left>45?[[first,"start"]]:[]),[j.start,takeoff-left>45?"middle":"start"],[j.end,"end"]])add("text",{x:x(t),y:248,"text-anchor":anchor,class:"jump-svg-label"},Math.round((t-j.start)*1000)+" ms");
 let selected=0,dragId=null;
 const pick=i=>{const p=points[i];selected=i;chart.setAttribute("aria-valuenow",i);chart.setAttribute("aria-valuetext",Math.round((p.time-j.start)*1000)+" ms · "+fmt(p.speed)+" u/s");chart.dataset.sampleTime=String(p.time);cursor.setAttribute("x1",x(p.time));cursor.setAttribute("x2",x(p.time));dot.setAttribute("cx",x(p.time));dot.setAttribute("cy",y(p.speed));};
 const indexAt=(e,clamp=false)=>{const matrix=chart.getScreenCTM();if(!matrix)return null;const at=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());if(!clamp&&(at.x<left||at.x>right||at.y<15||at.y>231))return null;const t=first+span*Math.max(0,Math.min(1,(at.x-left)/width));let lo=0,hi=points.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(points[mid].time<t)lo=mid+1;else hi=mid;}return lo>0&&Math.abs(points[lo-1].time-t)<=Math.abs(points[lo].time-t)?lo-1:lo;};
 chart.addEventListener("pointerdown",e=>{if(e.button!==0||dragId!==null)return;const i=indexAt(e);if(i===null)return;e.preventDefault();chart.focus({preventScroll:true});dragId=e.pointerId;chart.setPointerCapture(e.pointerId);hover(null);onSeek(i);});
 chart.addEventListener("pointermove",e=>{if(dragId===e.pointerId){const i=indexAt(e,true);if(i!==null&&i!==selected)onSeek(i);}else if(dragId===null&&e.pointerType!=="touch")hover(indexAt(e));});
 const endDrag=e=>{if(dragId!==e.pointerId)return;dragId=null;hover(null);};
 for(const event of ["pointerup","pointercancel","lostpointercapture"])chart.addEventListener(event,endDrag);
 chart.addEventListener("pointerleave",()=>{if(dragId===null)hover(null);});
 chart.addEventListener("keydown",e=>{const step={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key];if(step===undefined&&e.key!=="Home"&&e.key!=="End")return;e.preventDefault();e.stopPropagation();hover(null);onSeek(e.key==="Home"?0:e.key==="End"?points.length-1:Math.max(0,Math.min(points.length-1,selected+step)));});
 return {chart,pick};
}
export function createJumpInspector(root,{dock,viewer,onChange=()=>{},onOpen=()=>{},request,onSeek,onLoop,onMovement=()=>{}}){
 const check=make("input");check.type="checkbox";check.id="jumpOverlayToggle";
 const checkLabel=make("label","","Show last jump on landing");checkLabel.append(check);
 const openButton=button("jumpInspectorOpen","Inspect jumps",()=>inspect());
 const fallback=button("jumpMovementFallback","Open trajectory telemetry",onMovement);fallback.hidden=true;
 const status=make("small","layout-note","Open a POV recording to analyze jumps.");
 root.append(checkLabel,openButton,status,fallback);
 const compact=make("section","jump-compact");compact.id="jumpCompact";compact.hidden=true;compact.setAttribute("aria-label","Last recorded jump");
 dock.append(compact);
 const detail=make("section","jump-inspector");detail.id="jumpInspector";detail.hidden=true;detail.setAttribute("aria-label","Jump inspector");
 const head=make("header","jump-inspector-head"),title=make("strong","","Jump Inspector"),badge=make("span","jump-badge","POV"),close=button("jumpInspectorClose","×",()=>hide());close.setAttribute("aria-label","Close jump inspector");
 const grip=button("jumpInspectorGrip","⠿",()=>{}),dockButton=button("jumpInspectorDock","↘",()=>resetPanelPosition());
 grip.className="jump-inspector-grip";grip.title="Drag to move · arrow keys to nudge";grip.setAttribute("aria-label","Move Jump Inspector");
 dockButton.className="jump-inspector-dock";dockButton.title="Dock or reset panel position";dockButton.setAttribute("aria-label","Dock or reset Jump Inspector position");
 const dockIcon=svg("svg",{viewBox:"0 0 24 24",width:16,height:16,fill:"none",stroke:"currentColor","stroke-width":1.8,"stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"});
 dockIcon.append(svg("rect",{x:3,y:4,width:18,height:16,rx:2}),svg("path",{d:"M15 4v16 M8 10l3 2-3 2"}));dockButton.replaceChildren(dockIcon);
 head.append(grip,title,badge,dockButton,close);
 const message=make("p","jump-status");message.setAttribute("role","status");
 const summary=make("div","jump-summary"),plot=make("div","jump-chart"),selection=make("div","jump-selection"),list=make("div","jump-table-scroll");
 const recorded=make("details","jump-recorded-hud");recorded.hidden=true;
 const nav=make("div","jump-nav"),prev=button("jumpPrev","← Prev jump",()=>search(-1)),next=button("jumpNext","Next jump →",()=>search(1)),loop=button("jumpLoop","Loop A–B",()=>{if(current){pinned=true;onLoop(current.prepStart,current.end);}});
 loop.title="Repeat preparation and flight";nav.append(prev,next,loop);
 const caveat=make("small","jump-caveat","POV only. KZ distance uses a matching recorded JumpStats HUD when available, otherwise equal-height center displacement + 32-unit hull (estimate). Different-height or unknown landings show center travel. Block is only shown from a paired recorded HUD. Gain Sync = positive speed intervals; Input Match = A/D action and command-yaw direction agreement. FOG counts stored samples, not engine ticks (0–1 perfect, 2 normal, 3+ bad). Preparation shows up to 1 s of contiguous recorded samples before takeoff. Duck / Jump are recorded actions; On Ground is recorded contact. Air stats exclude preparation and landing.");
 const panelBody=make("div","jump-inspector-body");
 panelBody.append(message,summary,plot,selection,list,recorded,caveat);
 detail.append(head,panelBody,nav);viewer.append(detail);
 let context=null,enabled=false,current=null,latest=null,pending=0,serial=0,focusTime=null,searchAnchor=null,searchDirection=0,lastCompactKey="",receipts=[],jumpReports=[],graph=null,sampleLabel=null;
 let selectedSample=-1,lastPlayhead=null,hoverSample=null,pinned=false,following=false,followGap=null,followTime=null,outside=false;
 const controlsBar=viewer.querySelector(".controls"),scoreBar=viewer.querySelector(".scoreline");
 const fullscreen=()=>document.fullscreenElement===viewer||viewer.classList.contains("immersive");
 const desktop=()=>matchMedia("(min-width:701px) and (min-height:481px)").matches;
 const floating=()=>fullscreen()||detail.dataset.floating==="true";
 let position=null,drag=null,layoutFrame=0;
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 // The panel is in the fullscreen element's coordinate system, and never
 // overlaps the transport. Reserve the actual control height even when the
 // overlay slides away, so the inspector doesn't jump as controls wake.
 function bounds(){
  const v=viewer.getBoundingClientRect(),width=viewer.clientWidth,height=viewer.clientHeight;
  const score=scoreBar?.getBoundingClientRect(),controls=controlsBar?.getBoundingClientRect();
  const top=Math.max(8,score&&score.height?score.bottom-v.top+8:8);
  const controlHeight=controlsBar?.offsetHeight||0;
  let bottom=height-8;
  if(controls&&controlHeight){
   const relative=controls.top-v.top;
   // Portrait fullscreen may lay transport out immediately below the video.
   const before=relative-8,after=controls.bottom-v.top+8;
   if(before-top>=140) bottom=Math.min(bottom,before);
   else if(height-after>=140)return {left:8,right:width-8,top:after,bottom:height-8,viewer:v};
   else bottom=Math.min(bottom,height-controlHeight-8);
   if(fullscreen()&&relative>height-controlHeight)bottom=Math.min(bottom,height-controlHeight-8);
  }
  return {left:8,right:width-8,top,bottom:Math.max(top+48,bottom),viewer:v};
 }
 function layoutPanel(){
  layoutFrame=0;if(detail.hidden)return;
  dockButton.hidden=!floating();
  grip.hidden=!fullscreen()&&!desktop();
  if(!floating()||!fullscreen()&&!desktop()){
   if(!fullscreen()&&!desktop()){delete detail.dataset.floating;position=null;}
   for(const property of ["left","top","right","bottom","height","max-height"])detail.style.removeProperty(property);return;
  }
  const b=bounds(),available=Math.max(48,b.bottom-b.top);
  detail.style.right="auto";detail.style.bottom="auto";
  detail.style.height=Math.min(570,available)+"px";detail.style.maxHeight=available+"px";
  const w=detail.offsetWidth,h=detail.offsetHeight,maxX=Math.max(b.left,b.right-w),maxY=Math.max(b.top,b.bottom-h);
  const x=b.left+(maxX-b.left)*(position?.x??1),y=b.top+(maxY-b.top)*(position?.y??1);
  detail.style.left=x+"px";detail.style.top=y+"px";
 }
 function schedulePanelLayout(){if(detail.hidden||layoutFrame)return;layoutFrame=requestAnimationFrame(layoutPanel);}
 function placeAt(x,y){
  const b=bounds(),maxX=Math.max(b.left,b.right-detail.offsetWidth),maxY=Math.max(b.top,b.bottom-detail.offsetHeight);
  x=clamp(x,b.left,maxX);y=clamp(y,b.top,maxY);
  position={x:maxX>b.left?(x-b.left)/(maxX-b.left):0,y:maxY>b.top?(y-b.top)/(maxY-b.top):0};
  detail.style.left=x+"px";detail.style.top=y+"px";
 }
 function resetPanelPosition(){
  position=null;delete detail.dataset.floating;layoutPanel();
 }
 function liftPanel(){
  if(!floating()){detail.dataset.floating="true";layoutPanel();}
 }
 head.addEventListener("pointerdown",e=>{
  if(e.button!==0||!fullscreen()&&!desktop()||e.target.closest("button")&&e.target!==grip)return;
  const p=detail.getBoundingClientRect();
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:e.clientX-p.left,dy:e.clientY-p.top,moved:false};
  head.setPointerCapture?.(e.pointerId);e.preventDefault();
 });
 head.addEventListener("pointermove",e=>{
  if(drag?.id!==e.pointerId)return;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
  if(!drag.moved){drag.moved=true;liftPanel();detail.dataset.dragging="true";}
  const v=viewer.getBoundingClientRect();
  placeAt(e.clientX-v.left-Math.min(drag.dx,detail.offsetWidth-16),e.clientY-v.top-drag.dy);
 });
 const endDrag=e=>{if(drag?.id!==e.pointerId)return;drag=null;delete detail.dataset.dragging;schedulePanelLayout();};
 for(const event of ["pointerup","pointercancel","lostpointercapture"])head.addEventListener(event,endDrag);
 grip.addEventListener("keydown",e=>{
  if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
  e.preventDefault();e.stopPropagation();liftPanel();
  const v=viewer.getBoundingClientRect(),p=detail.getBoundingClientRect(),step=e.shiftKey?40:10;
  placeAt(p.left-v.left+(e.key==="ArrowLeft"?-step:e.key==="ArrowRight"?step:0),p.top-v.top+(e.key==="ArrowUp"?-step:e.key==="ArrowDown"?step:0));
 });
 const resize=new ResizeObserver(schedulePanelLayout);
 for(const el of [viewer,detail,controlsBar,scoreBar])if(el)resize.observe(el);
 document.addEventListener("fullscreenchange",schedulePanelLayout);
 const panelObserver=new MutationObserver(schedulePanelLayout);panelObserver.observe(viewer,{attributes:true,attributeFilter:["class","data-controls-idle"]});
 const permitted=()=>context?.meta?.hltv===false&&context.slot===context.meta.localSlot;
 const review=()=>viewer.dataset.profile==="review"&&viewer.dataset.hudMode!=="clean";
 const setStatus=s=>{if(status.textContent!==s)status.textContent=s;};
 function hide(){detail.hidden=true;pending=0;serial++;current=null;focusTime=null;searchAnchor=null;searchDirection=0;lastCompactKey="";selectedSample=-1;lastPlayhead=null;hoverSample=null;pinned=false;following=false;followGap=null;followTime=null;outside=false;drag=null;delete detail.dataset.dragging;drawCompact();}
 function reset(){hide();position=null;delete detail.dataset.floating;receipts=[];jumpReports=[];context=null;latest=null;compact.hidden=true;setStatus("Open a POV recording to analyze jumps.");openButton.disabled=true;}
 function controls(){
  const unavailable=!permitted();openButton.disabled=unavailable;check.disabled=unavailable;fallback.hidden=!context?.meta||!unavailable;
  if(!context?.meta)setStatus("Open a POV recording to analyze jumps.");
  else if(unavailable)setStatus("HLTV / remote player: original ground contact and input unavailable.");
  else setStatus("Recorded local POV · complete sampled takeoffs and landings.");
 }
 function drawCompact(){
  const show=enabled&&review()&&permitted()&&!!latest&&detail.hidden;
  compact.hidden=!show;if(!show)return;
  const j=latest,d=resolveJumpDistance(j,jumpReports,context.time),id=j.start+":"+j.end+":"+d.source;if(id===lastCompactKey)return;lastCompactKey=id;
  const top=make("div","jump-compact-head");top.append(make("strong","",d.label.toUpperCase()),make("span","jump-badge","POV"));
  const hero=make("div","jump-compact-hero");distanceMetric(hero,d);metric(hero,"Gain Sync",percent(j.sync),j.sync>=80?"good":j.sync>=60?"fair":"poor");
  const stats=make("div","jump-compact-metrics");metric(stats,"Pre",fmt(j.pre));metric(stats,"Peak",fmt(j.peak));metric(stats,"Net",signed(j.net),j.net>=0?"good":"poor");
  const strip=make("div","jump-mini-strip");
  for(const [i,g] of j.groups.entries()){const bar=make("span");
   if(g.key==="both"){const [a,b]=overlapKeys(j.groups,i);bar.style.background=`linear-gradient(to bottom,${colors[a]} 0 50%,${colors[b]} 50% 100%)`;bar.dataset.overlap="true";}
   else bar.style.background=colors[g.key];
   bar.style.flex=String(Math.max(1,g.ms));strip.append(bar);}
  const foot=make("div","jump-compact-foot"),caption=make("small","",(d.block!==null?"Block "+d.block+" · ":"")+j.strafes+" strafes · "+j.airMs+"ms · "),fog=make("span","","FOG "+j.fog.label);fog.dataset.quality=j.fog.quality;caption.append(fog);foot.append(caption,button("jumpCompactDetails","Details ↗",()=>inspect(j.start)));
  compact.replaceChildren(top,hero,stats,strip,foot);
 }
 function showDetails(j){
  current=j;outside=false;if(j){detail.dataset.jumpStart=String(j.start);detail.dataset.jumpEnd=String(j.end);}else{delete detail.dataset.jumpStart;delete detail.dataset.jumpEnd;}panelBody.scrollTop=0;list.scrollTop=0;summary.replaceChildren();plot.replaceChildren();selection.replaceChildren();list.replaceChildren();recorded.replaceChildren();recorded.hidden=true;recorded.open=false;graph=sampleLabel=null;selectedSample=-1;lastPlayhead=null;hoverSample=null;loop.disabled=!j;
  if(!j)return;
  const d=resolveJumpDistance(j,jumpReports);
  title.textContent=d.label+" · "+preciseClock(j.start-context.meta.start);
  distanceMetric(summary,d);
  const items=[["Pre · u/s",fmt(j.pre)],["Peak · u/s",fmt(j.peak)],["Net gain",signed(j.net),j.net>=0?"good":"poor"],["Gain Sync",percent(j.sync),j.sync>=80?"good":j.sync>=60?"fair":"poor"],
   ["Gain / loss",signed(j.gain)+" / −"+fmt(j.loss)],["Input Match",percent(j.inputMatch)],["FOG",j.fog.label,j.fog.quality],["Air time",j.airMs+" ms"],["Strafes",String(j.strafes)]];
  for(const a of items)metric(summary,...a);
  const stat=make("small","jump-coverage",(d.source!=="travel"?"Center travel "+fmt(j.centerDistance,2)+" u · ":"")+j.airSamples+" stored air samples · A+D "+j.overlapMs+" ms · no A/D "+j.deadAirMs+" ms · center height "+fmt(j.height)+" u · "+(finite(j.landingLevelDelta)?"landing level ΔZ "+signed(j.landingLevelDelta):"center landing ΔZ "+signed(j.landingHeight))+" u"+(j.unknown?" · "+j.unknown+" input intervals unknown":""));
  if(d.block!==null){const block=make("strong","jump-block-summary","Block · HUD "+d.block);block.title="Recorded block gap from the paired JumpStats HUD";stat.prepend(block," · ");}
  summary.append(stat);
  graph=graphFor(j,i=>select(i,true),i=>{hoverSample=i;renderSample();});plot.append(graph.chart);
  sampleLabel=make("small","jump-sample");selection.append(sampleLabel);
  const table=make("table","jump-table"),thead=make("thead"),tr=make("tr");for(const h of ["Strafe","Gain","Loss","Net","Sync","Match","Air"])tr.append(make("th","",h));thead.append(tr);table.append(thead);const body=make("tbody");
  let n=0;for(const g of j.groups){const row=make("tr");const cell=make("td"),b=button("","",()=>{const i=j.trace.findIndex(p=>p.time===g.seekTime);if(i>=0)select(i,true);});b.removeAttribute("id");if(g.key==="both"){const aa=make("span","","A"),dd=make("span","","D");aa.style.color=colors.A;dd.style.color=colors.D;b.append(aa,"+",dd);}
   else{b.textContent=(g.key==="A"||g.key==="D"?String(++n).padStart(2,"0")+" ":"")+labels[g.key];b.style.color=colors[g.key];}
   cell.append(b);row.append(cell);
   for(const [s,q] of [[signed(g.gain),"good"],["−"+fmt(g.loss),"poor"],[signed(g.net),g.net>=0?"good":"poor"],[percent(g.sync),""],[percent(g.inputMatch),""],[g.ms+"ms",""]]){const td=make("td","",s);if(q)td.dataset.quality=q;row.append(td);}body.append(row);}
  table.append(body);list.append(table);
  // Keep raw nearby receipts available even when matching is ambiguous.
  // Only a corroborated landing report supplies the main KZ distance/type;
  // the graph and input statistics remain independently derived.
  const nearby=receipts.filter(e=>Math.abs(e.time-j.end)<=.35).slice(0,4);
  if(nearby.length){recorded.hidden=false;recorded.append(make("summary","","Recorded jump HUD · "+nearby.length+" nearby"));
   for(const e of nearby){const pre=make("pre","",e.text),seek=button("","At "+preciseClock(e.time-context.meta.start),()=>onSeek(e.time));seek.removeAttribute("id");recorded.append(seek,pre);}
   recorded.append(make("small","jump-caveat","Original server text near this landing. Only a matched report sets KZ distance and block; graph stats remain derived. Other nearby receipts may be unrelated."));}

  // The graph uses real recorded samples, never invented interpolation.
  syncPlayhead(context.time);schedulePanelLayout();
 }
 function renderSample(){
  const p=current?.trace[hoverSample??selectedSample];if(!p||!sampleLabel)return;
  const ms=Math.round((p.time-current.start)*1000),state=(v,label)=>v===null?label+" ?":v?label:"";
  sampleLabel.textContent=(ms>=0?"+":"")+ms+" ms · "+fmt(p.speed)+" u/s · Δ "+signed(p.delta)+" · "+labels[p.key]+" · "+[state(p.duck,"Duck"),state(p.jump,"Jump"),p.ground?"Ground":"Air"].filter(Boolean).join(" / ")+" · yaw "+signed(p.yawDelta)+"°"+(outside&&hoverSample===null?" · Outside jump":"");
 }
 function select(i,seek){
  if(!current||!current.trace[i]||!graph)return;const p=current.trace[i];
  if(selectedSample!==i){selectedSample=i;graph.pick(i);detail.dataset.sampleTime=String(p.time);renderSample();}
  if(seek){pinned=true;hoverSample=null;renderSample();focusTime=p.time;onSeek(p.time);}
 }
 function syncPlayhead(t){
  if(detail.hidden||!current||!finite(t)||!graph||t===lastPlayhead)return;
  lastPlayhead=t;
  const points=current.trace;let lo=0,hi=points.length-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(points[mid].time<t)lo=mid+1;else hi=mid;}
  select(lo>0&&Math.abs(points[lo-1].time-t)<=Math.abs(points[lo].time-t)?lo-1:lo,false);
 }
 function setOutside(value){if(outside!==value){outside=value;renderSample();}if(value&&!current)message.textContent="No complete jump at playhead.";}
 function inFlight(j,t){return !!j&&j.start<=t&&t<=j.end;}
 function follow(t,external=false,lock=false){
  if(!permitted()||!review()||detail.hidden||!finite(t))return;
  context.time=t;
  if(lock&&current&&current.prepStart-.000001<=t&&t<=current.end+.000001)pinned=true;
  if(external){pinned=false;if(pending&&!following){pending=0;serial++;prev.disabled=next.disabled=false;loop.disabled=!current;}searchAnchor=null;searchDirection=0;}
  if(pending&&!following)return;
  if(pinned&&current&&current.prepStart-.000001<=t&&t<=current.end+.000001||inFlight(current,t)){
   setOutside(false);syncPlayhead(t);if(!pending)message.textContent="";return;
  }
  pinned=false;
  if(pending)return;
  if(followGap&&followGap.from<t&&t<followGap.to){if(current&&current.prepStart-.000001<=t&&t<=current.end+.000001)syncPlayhead(t);setOutside(true);return;}
  if(followTime===t)return;
  following=true;followTime=t;pending=++serial;
  request({kind:"jumpSearch",request:pending,slot:context.slot,time:t,direction:0,follow:true,start:context.meta.start,end:context.meta.end,resets:context.resets});
 }
 function search(direction=0,t=null){
  if(!permitted()||!review())return;
  following=false;followGap=null;followTime=null;const ref=t??(direction?(searchDirection===direction&&finite(searchAnchor)?searchAnchor:current?.start??focusTime??context.time):context.time);const id=++serial;pending=id;focusTime=ref;searchDirection=direction;searchAnchor=null;
  message.textContent="Reading stored jump samples…";prev.disabled=next.disabled=loop.disabled=true;
  request({kind:"jumpSearch",request:id,slot:context.slot,time:ref,direction,start:context.meta.start,end:context.meta.end,resets:context.resets});
 }
 function inspect(t=null){
  if(!permitted())return;onOpen();detail.hidden=false;compact.hidden=true;showDetails(null);title.textContent="Jump Inspector";layoutPanel();search(0,t);

 }
 function receive(m){
  if(m.request!==pending||detail.hidden||!review()||!permitted())return;
  pending=0;prev.disabled=next.disabled=false;
  if(following){following=false;const t=context.time;
   if(pinned&&current&&current.prepStart-.000001<=t&&t<=current.end+.000001||inFlight(current,t)){setOutside(false);syncPlayhead(t);return;}
   if(inFlight(m.jump,t)){followGap=null;message.textContent="";showDetails(m.jump);return;}
   if(!m.jump&&finite(m.from)&&finite(m.to)){followGap={from:m.from,to:m.to};if(t===followTime||m.from<t&&t<m.to){if(current&&current.prepStart-.000001<=t&&t<=current.end+.000001)syncPlayhead(t);setOutside(true);return;}}
   if(t!==followTime)follow(t);else if(m.error)message.textContent=m.error;else setOutside(true);return;
  }
  if(!m.jump){if(searchDirection)searchAnchor=Math.min(context.meta.end,Math.max(context.meta.start,focusTime+searchDirection*20));message.textContent=m.error||"No complete jump in this 20 s window. Continue with Prev / Next.";if(!current)title.textContent="Jump Inspector";loop.disabled=!current;return;}
  message.textContent="";searchAnchor=null;const old=current;pinned=true;showDetails(m.jump);
  // Prev/next moves to the start of the recorded lead-in. Opening inspection
  // alone leaves the current replay clock unchanged.
  if(searchDirection&&(!old||old.start!==m.jump.start)){onSeek(m.jump.prepStart);select(0,false);}
 }
 check.addEventListener("change",()=>{enabled=check.checked;lastCompactKey="";drawCompact();onChange();});
 const observer=new MutationObserver(()=>{if(!review())hide();drawCompact();});observer.observe(viewer,{attributes:true,attributeFilter:["data-profile","data-hud-mode"]});
 controls();
 return {update(meta,frame,chosen,resets=[],clock=frame?.time){
  if(!meta){reset();return;}
  const slot=chosen?.slot||0;
  if(context&&(context.slot!==slot||context.meta!==meta&&context.meta.map!==meta.map)){hide();latest=null;lastCompactKey="";}
  context={meta,slot,time:clock??frame?.sampleTime??meta.start,resets};controls();
  follow(context.time);
  latest=frame?.jumpStats?.slot===slot?frame.jumpStats.jump:null;
  drawCompact();
 },follow,receive,reset,setRecordedMessages(rows){
  jumpReports=parseJumpHudReports(rows);
  receipts=(rows||[]).filter(e=>e.kind==="hud"&&finite(e.time)&&/distance\s*:/i.test(e.format||"")&&/prestrafe\s*:/i.test(e.format||"")&&/sync\s*:/i.test(e.format||""))
    .map(e=>({time:e.time,text:displayText(e)})).filter(e=>e.text);
 },refresh(){drawCompact();},get wantsHistory(){return enabled&&review()&&permitted();},get open(){return !detail.hidden;},hide};
}
