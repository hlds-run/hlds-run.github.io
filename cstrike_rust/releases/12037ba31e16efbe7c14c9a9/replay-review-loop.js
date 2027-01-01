import {preciseClock} from "./replay-time.js";

// All values live on the decoder's original clock. This is a playback
// selection, not an assertion that either boundary is a stored entity frame.
export class ReviewLoop {
  constructor(){this.reset();}
  reset(){this.start=this.end=this.a=this.b=null;this.enabled=false;}
  setBounds(start,end){
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start){this.reset();return;}
    this.start=start;this.end=end;
    if(this.a!==null&&(this.a<start||this.a>end))this.a=null;
    if(this.b!==null&&(this.b<start||this.b>end))this.b=null;
    if(!this.valid)this.enabled=false;
  }
  get ready(){return this.start!==null;}
  get valid(){return this.ready&&this.a!==null&&this.b!==null&&this.b-this.a>=.05;}
  setEdge(which,t){
    if(!this.ready||!Number.isFinite(t)||!["a","b"].includes(which))return false;
    this[which]=Math.min(this.end,Math.max(this.start,t));
    if(!this.valid)this.enabled=false;
    return true;
  }
  clear(){this.a=this.b=null;this.enabled=false;}
  // Drag constraints preserve the selected duration when moving the whole
  // segment and prevent an edge from crossing its counterpart.
  drag(which,t,a=this.a,b=this.b){
    if(!this.ready||!Number.isFinite(t))return false;
    const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
    if(which==="range"&&a!==null&&b!==null&&b-a>=.05){
      const d=clamp(t,this.start-a,this.end-b);this.a=a+d;this.b=b+d;return true;
    }
    if(which==="a"&&a!==null){this.a=clamp(a+t,this.start,b!==null&&b>=this.start+.05?b-.050001:this.end);if(!this.valid)this.enabled=false;return true;}
    if(which==="b"&&b!==null){this.b=clamp(b+t,a!==null&&a<=this.end-.05?a+.050001:this.start,this.end);if(!this.valid)this.enabled=false;return true;}
    return false;
  }
  toggle(){this.enabled=this.valid&&!this.enabled;return this.enabled;}
  contains(t){return this.valid&&t>=this.a&&t<this.b;}
  manualSeek(t){if(this.enabled&&!this.contains(t)){this.enabled=false;return true;}return false;}
  wraps(time,target){return this.enabled&&this.valid&&this.contains(time)&&target>=this.b;}
}
export function attachReviewLoopUi(loop,root,rail,{onMark,onToggle,onClear,onGo,onDragStart=()=>{},onDragEnd=()=>{}}){
  const button=(id,label,fn)=>{const e=document.createElement("button");e.id=id;e.type="button";e.textContent=label;e.onclick=fn;return e;};
  const status=document.createElement("small");status.id="reviewLoopStatus";status.setAttribute("role","status");
  const edges=document.createElement("div");edges.className="review-loop-buttons";
  const a=button("reviewLoopA","Set A",()=>onMark("a")),b=button("reviewLoopB","Set B",()=>onMark("b"));
  const go=button("reviewLoopGo","Go to A",onGo),toggle=button("reviewLoopToggle","Repeat A–B",onToggle),clear=button("reviewLoopClear","Clear",onClear);
  edges.append(a,b,go,toggle,clear);root.append(status,edges);
  const hint=document.createElement("small");root.append(hint);
  // Contextual action appears only while a segment exists. No extra permanent
  // control; this also works in 2D and on touch screens outside Review.
  const prompt=document.createElement("div");prompt.id="reviewLoopPrompt";prompt.className="review-loop-prompt";prompt.hidden=true;
  const promptText=document.createElement("span");promptText.setAttribute("role","status");
  const next=button("reviewLoopNext","Set B",()=>{
    if(loop.a===null)onMark("a");else if(!loop.valid)onMark("b");else onToggle();
  });
  const dismiss=button("reviewLoopPromptClear","×",onClear);dismiss.setAttribute("aria-label","Clear A–B segment");
  prompt.append(promptText,next,dismiss);rail.closest(".controls")?.append(prompt);
  const range=document.createElement("div");range.id="reviewLoopRange";
  const grip=document.createElement("button");grip.type="button";grip.className="review-loop-grip";grip.setAttribute("aria-label","Move A–B selection");grip.title="Drag to move the entire A–B selection";range.append(grip);
  const marker=edge=>{const el=document.createElement("button");el.type="button";el.className="review-loop-edge";el.dataset.edge=edge;el.textContent=edge.toUpperCase();el.setAttribute("aria-label","Move "+edge.toUpperCase()+" boundary");el.title="Drag "+edge.toUpperCase()+" boundary";return el;};
  const edgeA=marker("a"),edgeB=marker("b");rail.append(range,edgeA,edgeB);
  let dragging=null;
  function railTime(clientX){
    const box=rail.getBoundingClientRect();return box.width>0?loop.start+(clientX-box.left)/box.width*(loop.end-loop.start):null;
  }
  function bindDrag(el,which){
    el.addEventListener("pointerdown",e=>{
      if(!loop.ready||dragging||e.button!==0&&e.pointerType!=="touch")return;
      const t=railTime(e.clientX);if(!Number.isFinite(t))return;
      e.stopPropagation();e.preventDefault();dragging={which,id:e.pointerId,x:e.clientX,time:t,a:loop.a,b:loop.b,enabled:loop.enabled,moved:false,state:null};
      try{el.setPointerCapture(e.pointerId);}catch{}
    });
    el.addEventListener("pointermove",e=>{
      const d=dragging;if(!d||d.id!==e.pointerId)return;e.stopPropagation();e.preventDefault();
      if(!d.moved&&Math.abs(e.clientX-d.x)<3)return;
      if(!d.moved){d.moved=true;d.state=onDragStart();rail.dataset.loopDragging="true";}
      const t=railTime(e.clientX);if(Number.isFinite(t)&&loop.drag(d.which,t-d.time,d.a,d.b))refresh();
    });
    const finish=(e,cancelled)=>{
      const d=dragging;if(!d||d.id!==e.pointerId)return;e.stopPropagation();e.preventDefault();dragging=null;rail.dataset.loopDragging="false";
      if(d.moved){
        if(cancelled){loop.a=d.a;loop.b=d.b;loop.enabled=d.enabled;refresh();}
        onDragEnd(d.state,!cancelled);
      }
    };
    el.addEventListener("pointerup",e=>finish(e,false));el.addEventListener("pointercancel",e=>finish(e,true));el.addEventListener("lostpointercapture",e=>finish(e,true));
    // Do not bubble a synthetic click to the normal rail scrub or bomb hit.
    el.addEventListener("click",e=>{e.preventDefault();e.stopPropagation();});
    el.addEventListener("keydown",e=>{
      if(!["ArrowLeft","ArrowRight"].includes(e.key))return;e.preventDefault();e.stopPropagation();
      const saved=onDragStart(),amount=(e.key==="ArrowLeft"?-1:1)*(e.shiftKey?1:.1);loop.drag(which,amount);refresh();onDragEnd(saved,true);
    });
  }
  bindDrag(edgeA,"a");bindDrag(edgeB,"b");bindDrag(grip,"range");
  function refresh(){
    const fmt=t=>t===null?"—":preciseClock(t-loop.start);
    status.textContent=!loop.ready?"Open a recording first.":`A ${fmt(loop.a)} · B ${fmt(loop.b)}`+(loop.valid?` · ${((loop.b-loop.a)).toFixed(3)} s`:loop.a!==null&&loop.b!==null?" · B must be after A (≥ 50 ms)":"");
    a.disabled=b.disabled=!loop.ready;go.disabled=loop.a===null;toggle.disabled=!loop.valid;clear.disabled=loop.a===null&&loop.b===null;
    toggle.textContent=loop.enabled?"Stop repeat · Shift+L":"Repeat A–B · Shift+L";toggle.setAttribute("aria-pressed",String(loop.enabled));
    a.title="Set start point · Shift+I";b.title="Set end point · Shift+O";toggle.title="Toggle segment repetition · Shift+L";
    prompt.hidden=!loop.ready||loop.a===null&&loop.b===null;
    let message,action;
    if(loop.a===null){message=loop.b===null?"Seek to the start, then Set A (Shift+I).":"B set · Seek to an earlier start";action="Set A · Shift+I";}
    else if(!loop.valid){message=loop.b===null?"A set · Seek to the end of the segment":"B must be after A · Seek to a later end";action="Set B · Shift+O";}
    else if(loop.enabled){message="Repeating A–B · "+(loop.b-loop.a).toFixed(2)+" s";action="Stop · Shift+L";}
    else{message="A–B ready · "+(loop.b-loop.a).toFixed(2)+" s";action="Repeat · Shift+L";}
    promptText.textContent=loop.valid?"A–B · "+(loop.b-loop.a).toFixed(2)+"s":loop.a===null?"B set":loop.b===null?"A set":"B ≤ A";
    promptText.title=message+(loop.valid?" · Drag A or B to resize; drag the purple top strip to move the segment.":"");
    const [label,keys]=action.split(" · ");const shortcut=document.createElement("kbd");shortcut.textContent=" · "+keys;next.replaceChildren(document.createTextNode(label),shortcut);next.title=message+" · "+action;next.setAttribute("aria-pressed",String(loop.enabled));prompt.dataset.repeating=String(loop.enabled);
    hint.textContent=message+(loop.valid&&!loop.enabled?" · Use Repeat then Play.":" · "+action);
    range.hidden=!loop.valid;
    if(loop.valid){range.style.left=100*(loop.a-loop.start)/(loop.end-loop.start)+"%";range.style.width=100*(loop.b-loop.a)/(loop.end-loop.start)+"%";}
    range.dataset.enabled=String(loop.enabled);
    for(const [el,t] of [[edgeA,loop.a],[edgeB,loop.b]]){el.hidden=t===null;if(t!==null){el.style.left=100*(t-loop.start)/(loop.end-loop.start)+"%";el.setAttribute("aria-label","Move "+el.dataset.edge.toUpperCase()+" boundary at "+fmt(t));}}
  }
  refresh();return {refresh};
}
