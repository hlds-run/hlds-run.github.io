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
  toggle(){this.enabled=this.valid&&!this.enabled;return this.enabled;}
  contains(t){return this.valid&&t>=this.a&&t<this.b;}
  manualSeek(t){if(this.enabled&&!this.contains(t)){this.enabled=false;return true;}return false;}
  wraps(time,target){return this.enabled&&this.valid&&this.contains(time)&&target>=this.b;}
}
export function attachReviewLoopUi(loop,root,rail,{onMark,onToggle,onClear,onGo}){
  const button=(id,label,fn)=>{const e=document.createElement("button");e.id=id;e.type="button";e.textContent=label;e.onclick=fn;return e;};
  const status=document.createElement("small");status.id="reviewLoopStatus";status.setAttribute("role","status");
  const edges=document.createElement("div");edges.className="review-loop-buttons";
  const a=button("reviewLoopA","Set A",()=>onMark("a")),b=button("reviewLoopB","Set B",()=>onMark("b"));
  const go=button("reviewLoopGo","Go to A",onGo),toggle=button("reviewLoopToggle","Repeat A–B",onToggle),clear=button("reviewLoopClear","Clear",onClear);
  edges.append(a,b,go,toggle,clear);root.append(status,edges);
  const hint=document.createElement("small");hint.textContent="Pause or seek to a moment, set A and B, then repeat. Shift+I / Shift+O set boundaries; Shift+L repeats.";root.append(hint);
  const range=document.createElement("div");range.id="reviewLoopRange";range.setAttribute("aria-hidden","true");
  const marker=edge=>{const el=document.createElement("span");el.className="review-loop-edge";el.dataset.edge=edge;el.textContent=edge.toUpperCase();el.setAttribute("aria-hidden","true");return el;};
  const edgeA=marker("a"),edgeB=marker("b");rail.append(range,edgeA,edgeB);
  function refresh(){
    const fmt=t=>t===null?"—":preciseClock(t-loop.start);
    status.textContent=!loop.ready?"Open a recording first.":`A ${fmt(loop.a)} · B ${fmt(loop.b)}`+(loop.valid?` · ${((loop.b-loop.a)).toFixed(3)} s`:loop.a!==null&&loop.b!==null?" · B must be after A (≥ 50 ms)":"");
    a.disabled=b.disabled=!loop.ready;go.disabled=loop.a===null;toggle.disabled=!loop.valid;clear.disabled=loop.a===null&&loop.b===null;
    toggle.textContent=loop.enabled?"Stop repeat":"Repeat A–B";toggle.setAttribute("aria-pressed",String(loop.enabled));
    range.hidden=!loop.valid;
    if(loop.valid){range.style.left=100*(loop.a-loop.start)/(loop.end-loop.start)+"%";range.style.width=100*(loop.b-loop.a)/(loop.end-loop.start)+"%";}
    range.dataset.enabled=String(loop.enabled);
    for(const [el,t] of [[edgeA,loop.a],[edgeB,loop.b]]){el.hidden=t===null;if(t!==null)el.style.left=100*(t-loop.start)/(loop.end-loop.start)+"%";}
  }
  refresh();return {refresh};
}
