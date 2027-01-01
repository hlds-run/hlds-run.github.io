import {displayText} from "./replay-messages.js";
import {preciseClock} from "./replay-time.js";
const finite=Number.isFinite,fmt=(n,d=1)=>finite(n)?n.toFixed(d):"—",signed=n=>finite(n)?(n>=0?"+":"")+n.toFixed(1):"—",percent=n=>finite(n)?n+"%":"—";
const ns="http://www.w3.org/2000/svg";
const colors={A:"#77b8fb",D:"#e8b66d",both:"#e790a4",none:"#586879",unknown:"#424d59"};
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
  add("rect",{x:a+.5,y:108,width:Math.max(.5,b-a-1),height:15,rx:2,fill:c});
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
 head.append(title,badge,close);
 const message=make("p","jump-status");message.setAttribute("role","status");
 const summary=make("div","jump-summary"),plot=make("div","jump-chart"),selection=make("div","jump-selection"),list=make("div","jump-table-scroll");
 const recorded=make("details","jump-recorded-hud");recorded.hidden=true;
 const nav=make("div","jump-nav"),prev=button("jumpPrev","← Prev jump",()=>search(-1)),next=button("jumpNext","Next jump →",()=>search(1)),loop=button("jumpLoop","Loop A–B",()=>{if(current)onLoop(current.start,current.end);});
 nav.append(prev,next,loop);
 const caveat=make("small","jump-caveat","POV only. Distance is horizontal recorded origin displacement, not a KZ block-edge result. Gain Sync = positive speed intervals; Input Match = A/D action and command-yaw direction agreement. FOG counts stored samples, not engine ticks.");
 detail.append(head,message,summary,plot,selection,list,recorded,nav,caveat);viewer.append(detail);
 let context=null,enabled=false,current=null,latest=null,pending=0,serial=0,focusTime=null,searchAnchor=null,searchDirection=0,lastCompactKey="",receipts=[],graph=null,range=null,sampleLabel=null;
 const permitted=()=>context?.meta?.hltv===false&&context.slot===context.meta.localSlot;
 const review=()=>viewer.dataset.profile==="review"&&viewer.dataset.hudMode!=="clean";
 const setStatus=s=>{if(status.textContent!==s)status.textContent=s;};
 function hide(){detail.hidden=true;pending=0;serial++;current=null;focusTime=null;searchAnchor=null;searchDirection=0;lastCompactKey="";drawCompact();}
 function reset(){hide();receipts=[];context=null;latest=null;compact.hidden=true;setStatus("Open a POV recording to analyze jumps.");openButton.disabled=true;}
 function controls(){
  const unavailable=!permitted();openButton.disabled=unavailable;check.disabled=unavailable;fallback.hidden=!context?.meta||!unavailable;
  if(!context?.meta)setStatus("Open a POV recording to analyze jumps.");
  else if(unavailable)setStatus("HLTV / remote player: original ground contact and input unavailable.");
  else setStatus("Recorded local POV · complete sampled takeoffs and landings.");
 }
 function drawCompact(){
  const show=enabled&&review()&&permitted()&&!!latest&&detail.hidden;
  compact.hidden=!show;if(!show)return;
  const j=latest,id=j.start+":"+j.end;if(id===lastCompactKey)return;lastCompactKey=id;
  const top=make("div","jump-compact-head");top.append(make("strong","",j.label.toUpperCase()),make("span","jump-badge","POV"));
  const hero=make("div","jump-compact-hero");metric(hero,"Distance · u",fmt(j.distance));metric(hero,"Gain Sync",percent(j.sync),j.sync>=80?"good":j.sync>=60?"fair":"poor");
  const stats=make("div","jump-compact-metrics");metric(stats,"Pre",fmt(j.pre));metric(stats,"Peak",fmt(j.peak));metric(stats,"Net",signed(j.net),j.net>=0?"good":"poor");
  const strip=make("div","jump-mini-strip");
  for(const g of j.groups){const bar=make("span");bar.style.background=colors[g.key];bar.style.flex=String(Math.max(1,g.ms));strip.append(bar);}
  const foot=make("div","jump-compact-foot");foot.append(make("small","",j.strafes+" strafes · "+j.airMs+"ms · FOG "+j.fog.label),button("jumpCompactDetails","Details ↗",()=>inspect(j.start)));
  compact.replaceChildren(top,hero,stats,strip,foot);
 }
 function showDetails(j){
  current=j;summary.replaceChildren();plot.replaceChildren();selection.replaceChildren();list.replaceChildren();recorded.replaceChildren();recorded.hidden=true;recorded.open=false;graph=range=sampleLabel=null;loop.disabled=!j;
  if(!j)return;
  title.textContent=j.label+" · "+preciseClock(j.start-context.meta.start);
  const items=[["Distance · u",fmt(j.distance)],["Pre · u/s",fmt(j.pre)],["Peak · u/s",fmt(j.peak)],["Net gain",signed(j.net),j.net>=0?"good":"poor"],["Gain Sync",percent(j.sync),j.sync>=80?"good":j.sync>=60?"fair":"poor"],
   ["Gain / loss",signed(j.gain)+" / −"+fmt(j.loss)],["Input Match",percent(j.inputMatch)],["FOG",j.fog.label,j.fog.quality],["Air time",j.airMs+" ms"],["Strafes",String(j.strafes)]];
  for(const a of items)metric(summary,...a);
  const stat=make("small","jump-coverage",j.airSamples+" stored air samples · A+D "+j.overlapMs+" ms · no A/D "+j.deadAirMs+" ms · height "+fmt(j.height)+" u · landing ΔZ "+signed(j.landingHeight)+" u"+(j.unknown?" · "+j.unknown+" input intervals unknown":""));
  summary.append(stat);
  graph=graphFor(j,i=>select(i,true));plot.append(graph.chart);
  range=make("input");range.type="range";range.min=0;range.max=j.points.length-1;range.step=1;range.id="jumpFrameSlider";range.setAttribute("aria-label","Inspect stored jump sample");range.addEventListener("input",()=>select(Number(range.value),true));
  sampleLabel=make("small","jump-sample");selection.append(range,sampleLabel);
  const table=make("table","jump-table"),thead=make("thead"),tr=make("tr");for(const h of ["Strafe","Gain","Loss","Net","Sync","Match","Air"])tr.append(make("th","",h));thead.append(tr);table.append(thead);const body=make("tbody");
  let n=0;for(const g of j.groups){const row=make("tr");const cell=make("td"),b=button("","",()=>{const i=j.points.findIndex(p=>p.time===g.seekTime);if(i>=0)select(i,true);});b.removeAttribute("id");b.textContent=(g.key==="A"||g.key==="D"?String(++n).padStart(2,"0")+" ":"")+labels[g.key];b.style.color=colors[g.key];cell.append(b);row.append(cell);
   for(const [s,q] of [[signed(g.gain),"good"],["−"+fmt(g.loss),"poor"],[signed(g.net),g.net>=0?"good":"poor"],[percent(g.sync),""],[percent(g.inputMatch),""],[g.ms+"ms",""]]){const td=make("td","",s);if(q)td.dataset.quality=q;row.append(td);}body.append(row);}
  table.append(body);list.append(table);
  // A server plugin's HUD is an exact receipt, but it can arrive earlier or
  // later than the locally sampled landing. Show it separately, never
  // substitute its distance or sync for the derived sample metrics.
  const nearby=receipts.filter(e=>Math.abs(e.time-j.end)<=.35).slice(0,4);
  if(nearby.length){recorded.hidden=false;recorded.append(make("summary","","Recorded jump HUD · "+nearby.length+" nearby"));
   for(const e of nearby){const pre=make("pre","",e.text),seek=button("","At "+preciseClock(e.time-context.meta.start),()=>onSeek(e.time));seek.removeAttribute("id");recorded.append(seek,pre);}
   recorded.append(make("small","jump-caveat","Original server text near this landing. Timing and metrics may differ; association is not guaranteed."));}

  // Inspect the exact stored frame closest to the playhead.
  let i=0;for(let k=1;k<j.points.length;k++)if(Math.abs(j.points[k].time-context.time)<Math.abs(j.points[i].time-context.time))i=k;select(i,false);
 }
 function select(i,seek){
  if(!current||!current.points[i])return;const p=current.points[i];range.value=i;graph.pick(i);
  sampleLabel.textContent="+"+Math.round((p.time-current.start)*1000)+" ms · "+fmt(p.speed)+" u/s · Δ "+signed(p.delta)+" · "+labels[p.key]+" · yaw "+signed(p.yawDelta)+"°";
  if(seek){onSeek(p.time);focusTime=p.time;}
 }
 function search(direction=0,t=null){
  if(!permitted()||!review())return;
  const ref=t??(direction?(searchDirection===direction&&finite(searchAnchor)?searchAnchor:current?.start??focusTime??context.time):context.time);const id=++serial;pending=id;focusTime=ref;searchDirection=direction;searchAnchor=null;
  message.textContent="Reading stored jump samples…";prev.disabled=next.disabled=loop.disabled=true;
  request({kind:"jumpSearch",request:id,slot:context.slot,time:ref,direction,start:context.meta.start,end:context.meta.end,resets:context.resets});
 }
 function inspect(t=null){
  if(!permitted())return;onOpen();detail.hidden=false;compact.hidden=true;showDetails(null);title.textContent="Jump Inspector";search(0,t);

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
  context={meta,slot,time:frame?.sampleTime??frame?.time??meta.start,resets};controls();
  latest=frame?.jumpStats?.slot===slot?frame.jumpStats.jump:null;
  drawCompact();
 },receive,reset,setRecordedMessages(rows){
  receipts=(rows||[]).filter(e=>e.kind==="hud"&&finite(e.time)&&/distance\s*:/i.test(e.format||"")&&/prestrafe\s*:/i.test(e.format||"")&&/sync\s*:/i.test(e.format||""))
    .map(e=>({time:e.time,text:displayText(e)})).filter(e=>e.text);
 },refresh(){drawCompact();},get wantsHistory(){return enabled&&review()&&permitted();},get open(){return !detail.hidden;},hide};
}
