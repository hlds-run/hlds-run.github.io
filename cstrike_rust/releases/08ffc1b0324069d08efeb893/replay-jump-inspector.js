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
function graphFor(j,onSeek){
 const chart=svg("svg",{viewBox:"0 0 640 204",role:"img","aria-label":"Stored speed, lateral commands, recorded command yaw and gain by adjacent sample. Select a frame using the slider."});
 const points=j.points,first=j.start,span=j.end-first,left=78,right=632,width=right-left;
 const x=t=>left+width*Math.max(0,Math.min(1,(t-first)/span)),min=Math.max(0,Math.floor(Math.min(...points.map(p=>p.speed))/25)*25-10),max=Math.max(min+25,Math.ceil(j.peak/25)*25);
 const y=v=>94-(v-min)/(max-min)*72;
 const add=(tag,at,value)=>{const el=svg(tag,at);if(value!=null)el.textContent=value;chart.append(el);return el;};
 add("rect",{x:left,y:15,width,height:153,rx:4,fill:"#101923"});
 for(let i=0;i<4;i++){const value=min+(max-min)*i/3,yy=y(value);add("path",{d:"M"+left+" "+yy+"H"+right,stroke:"#2d3b49"});add("text",{x:left-6,y:yy+3,"text-anchor":"end",class:"jump-svg-label"},Math.round(value));}
 for(const [i,g] of j.groups.entries()){
  const a=x(g.start),b=x(g.end),c=colors[g.key];
  add("path",{d:"M"+a+" 15V168",stroke:"#354355","stroke-width":.6});
  if(g.key==="both"){
   const [prior,following]=overlapKeys(j.groups,i);
   for(const [lane,k] of [prior,following].entries())add("rect",{x:a,y:108+lane*7.5,width:Math.max(.5,b-a),height:7.5,fill:colors[k],"data-overlap":"true","data-key":k});
  }else add("rect",{x:a+.5,y:108,width:Math.max(.5,b-a-1),height:15,rx:2,fill:c});
  if(b-a>18)add("text",{x:(a+b)/2,y:119,"text-anchor":"middle",fill:"#121a23","font-size":9,"font-weight":700},g.key==="none"?"–":g.key==="both"?"A+D":g.key==="unknown"?"?":g.key);
  if(g.key==="A"||g.key==="D"&&b-a>16){if(b-a>18)add("text",{x:(a+b)/2,y:12,"text-anchor":"middle",fill:c,"font-size":9},g.key);}
 }
 for(let i=1;i<points.length;i++){
  const p=points[i],a=x(points[i-1].time),b=x(p.time),w=Math.max(.4,b-a-.35),dir=p.yawDelta===null?"unknown":p.yawDelta>.001?"A":p.yawDelta<-.001?"D":"none";
  add("rect",{x:a,y:128,width:w,height:15,fill:colors[dir],opacity:p.match===false?.65:1});
  add("rect",{x:a,y:148,width:w,height:15,fill:p.delta>.001?"#57d6a0":p.delta<-.001?"#f17c83":"#586879"});
 }
 add("path",{d:points.map((p,i)=>(i?"L":"M")+x(p.time).toFixed(2)+" "+y(p.speed).toFixed(2)).join(" "),fill:"none",stroke:"#57d6a0","stroke-width":1.8,"stroke-linejoin":"round"});
 for(const [row,lab] of [[116,"A / D"],[136,"View Δyaw"],[156,"Δ speed"]])add("text",{x:left-6,y:row+3,"text-anchor":"end",class:"jump-svg-label"},lab);
 const cursor=add("line",{x1:left,x2:left,y1:16,y2:168,stroke:"#c3a9ff","stroke-width":1.6});
 const dot=add("circle",{cx:left,cy:y(points[0].speed),r:3,fill:"#c3a9ff"});
 for(let i=0;i<=4;i++){const t=first+span*i/4;add("text",{x:x(t),y:184,"text-anchor":i===0?"start":i===4?"end":"middle",class:"jump-svg-label"},Math.round((t-first)*1000)+" ms");}
 const pick=i=>{const p=points[i];cursor.setAttribute("x1",x(p.time));cursor.setAttribute("x2",x(p.time));dot.setAttribute("cx",x(p.time));dot.setAttribute("cy",y(p.speed));};
 chart.addEventListener("pointerdown",e=>{const matrix=chart.getScreenCTM();if(!matrix)return;const at=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()).x;if(at<left||at>right)return;const t=first+span*(at-left)/width;let i=0;for(let k=1;k<points.length;k++)if(Math.abs(points[k].time-t)<Math.abs(points[i].time-t))i=k;onSeek(i);});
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
 const nav=make("div","jump-nav"),prev=button("jumpPrev","← Prev jump",()=>search(-1)),next=button("jumpNext","Next jump →",()=>search(1)),loop=button("jumpLoop","Loop A–B",()=>{if(current)onLoop(current.start,current.end);});
 nav.append(prev,next,loop);
 const caveat=make("small","jump-caveat","POV only. KZ distance uses a matching recorded JumpStats HUD when available, otherwise equal-height center displacement + 32-unit hull (estimate). Different-height or unknown landings show center travel. Block is only shown from a paired recorded HUD. Gain Sync = positive speed intervals; Input Match = A/D action and command-yaw direction agreement. FOG counts stored samples, not engine ticks.");
 const panelBody=make("div","jump-inspector-body");
 panelBody.append(message,summary,plot,selection,list,recorded,caveat);
 detail.append(head,panelBody,nav);viewer.append(detail);
 let context=null,enabled=false,current=null,latest=null,pending=0,serial=0,focusTime=null,searchAnchor=null,searchDirection=0,lastCompactKey="",receipts=[],jumpReports=[],graph=null,range=null,sampleLabel=null;
 let selectedSample=-1,lastPlayhead=null,seekPending=null;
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
 function hide(){detail.hidden=true;pending=0;serial++;current=null;focusTime=null;searchAnchor=null;searchDirection=0;lastCompactKey="";selectedSample=-1;lastPlayhead=null;seekPending=null;drag=null;delete detail.dataset.dragging;drawCompact();}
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
  const foot=make("div","jump-compact-foot");foot.append(make("small","",(d.block!==null?"Block "+d.block+" · ":"")+j.strafes+" strafes · "+j.airMs+"ms · FOG "+j.fog.label),button("jumpCompactDetails","Details ↗",()=>inspect(j.start)));
  compact.replaceChildren(top,hero,stats,strip,foot);
 }
 function showDetails(j){
  current=j;panelBody.scrollTop=0;list.scrollTop=0;summary.replaceChildren();plot.replaceChildren();selection.replaceChildren();list.replaceChildren();recorded.replaceChildren();recorded.hidden=true;recorded.open=false;graph=range=sampleLabel=null;selectedSample=-1;lastPlayhead=null;seekPending=null;loop.disabled=!j;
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
  graph=graphFor(j,i=>select(i,true));plot.append(graph.chart);
  range=make("input");range.type="range";range.min=0;range.max=j.points.length-1;range.step=1;range.id="jumpFrameSlider";range.setAttribute("aria-label","Inspect stored jump sample");range.addEventListener("input",()=>select(Number(range.value),true));
  sampleLabel=make("small","jump-sample");selection.append(range,sampleLabel);
  const table=make("table","jump-table"),thead=make("thead"),tr=make("tr");for(const h of ["Strafe","Gain","Loss","Net","Sync","Match","Air"])tr.append(make("th","",h));thead.append(tr);table.append(thead);const body=make("tbody");
  let n=0;for(const g of j.groups){const row=make("tr");const cell=make("td"),b=button("","",()=>{const i=j.points.findIndex(p=>p.time===g.seekTime);if(i>=0)select(i,true);});b.removeAttribute("id");if(g.key==="both"){const aa=make("span","","A"),dd=make("span","","D");aa.style.color=colors.A;dd.style.color=colors.D;b.append(aa,"+",dd);}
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
 function select(i,seek){
  if(!current||!current.points[i]||!range)return;const p=current.points[i];
  if(selectedSample!==i){selectedSample=i;range.value=i;graph.pick(i);
   range.dataset.sampleTime=String(p.time);detail.dataset.sampleTime=String(p.time);
   sampleLabel.textContent="+"+Math.round((p.time-current.start)*1000)+" ms · "+fmt(p.speed)+" u/s · Δ "+signed(p.delta)+" · "+labels[p.key]+" · yaw "+signed(p.yawDelta)+"°";
  }
  if(seek){seekPending={from:context.time,to:p.time};onSeek(p.time);focusTime=p.time;}
 }
 function syncPlayhead(t){
  if(detail.hidden||!current||!finite(t)||!range)return;
  // Do not jump the slider back to the old snapshot while an explicit
  // slider/graph seek is still being decoded. All subsequent committed
  // replay frames (including B/U and A–B repeat) drive the same selection.
  if(seekPending&&Math.abs(t-seekPending.from)<.000001&&Math.abs(t-seekPending.to)>.000001)return;
  seekPending=null;if(t===lastPlayhead)return;lastPlayhead=t;
  const points=current.points;
  let lo=0,hi=points.length-1;
  while(lo<hi){const mid=(lo+hi)>>1;if(points[mid].time<t)lo=mid+1;else hi=mid;}
  const i=lo>0&&Math.abs(points[lo-1].time-t)<=Math.abs(points[lo].time-t)?lo-1:lo;
  select(i,false);
 }
 function search(direction=0,t=null){
  if(!permitted()||!review())return;
  const ref=t??(direction?(searchDirection===direction&&finite(searchAnchor)?searchAnchor:current?.start??focusTime??context.time):context.time);const id=++serial;pending=id;focusTime=ref;searchDirection=direction;searchAnchor=null;
  message.textContent="Reading stored jump samples…";prev.disabled=next.disabled=loop.disabled=true;
  request({kind:"jumpSearch",request:id,slot:context.slot,time:ref,direction,start:context.meta.start,end:context.meta.end,resets:context.resets});
 }
 function inspect(t=null){
  if(!permitted())return;onOpen();detail.hidden=false;compact.hidden=true;showDetails(null);title.textContent="Jump Inspector";layoutPanel();search(0,t);

 }
 function receive(m){
  if(m.request!==pending||detail.hidden||!review()||!permitted())return;pending=0;prev.disabled=next.disabled=false;
  if(!m.jump){if(searchDirection)searchAnchor=Math.min(context.meta.end,Math.max(context.meta.start,focusTime+searchDirection*20));message.textContent=m.error||"No complete jump in this 20 s window. Continue with Prev / Next.";if(!current)title.textContent="Jump Inspector";loop.disabled=!current;return;}
  message.textContent="";searchAnchor=null;const old=current;showDetails(m.jump);
  // Prev/next moves to the start of the selected jump. Opening inspection
  // alone leaves the current replay clock unchanged.
  if(searchDirection&&(!old||old.start!==m.jump.start)){onSeek(m.jump.start);select(0,false);}
 }
 check.addEventListener("change",()=>{enabled=check.checked;lastCompactKey="";drawCompact();onChange();});
 const observer=new MutationObserver(()=>{if(!review())hide();drawCompact();});observer.observe(viewer,{attributes:true,attributeFilter:["data-profile","data-hud-mode"]});
 controls();
 return {update(meta,frame,chosen,resets=[]){
  if(!meta){reset();return;}
  const slot=chosen?.slot||0;
  if(context&&(context.slot!==slot||context.meta!==meta&&context.meta.map!==meta.map)){hide();latest=null;lastCompactKey="";}
  context={meta,slot,time:frame?.time??frame?.sampleTime??meta.start,resets};controls();
  syncPlayhead(context.time);
  latest=frame?.jumpStats?.slot===slot?frame.jumpStats.jump:null;
  drawCompact();
 },receive,reset,setRecordedMessages(rows){
  jumpReports=parseJumpHudReports(rows);
  receipts=(rows||[]).filter(e=>e.kind==="hud"&&finite(e.time)&&/distance\s*:/i.test(e.format||"")&&/prestrafe\s*:/i.test(e.format||"")&&/sync\s*:/i.test(e.format||""))
    .map(e=>({time:e.time,text:displayText(e)})).filter(e=>e.text);
 },refresh(){drawCompact();},get wantsHistory(){return enabled&&review()&&permitted();},get open(){return !detail.hidden;},hide};
}
