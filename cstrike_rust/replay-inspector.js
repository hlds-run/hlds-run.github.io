const $=id=>document.getElementById(id);
const fmt=n=>Number(n||0).toLocaleString();
const clock=t=>{
  const ms=Math.max(0,Math.round(t*1000));
  return Math.floor(ms/60000)+":"+String(Math.floor(ms/1000)%60).padStart(2,"0")+"."+String(ms%1000).padStart(3,"0");
};
export class ProtocolInspector {
  constructor(send,seek){
    this.send=send;this.seek=seek;this.dialog=$("protocolDialog");this.request=0;
    $("protocolToggle").onclick=()=>{if(this.rows.length){this.dialog.showModal();this.render();}};
    $("protocolClose").onclick=()=>this.dialog.close();
    $("protocolGroup").onchange=$("protocolFilter").oninput=()=>this.render();
    $("protocolPrev").onclick=()=>this.page(Math.max(0,this.offset-100));
    $("protocolNext").onclick=()=>this.page(this.offset+100);
    this.reset();
  }
  get open(){return this.dialog.open;}
  reset(){
    this.request++;
    this.rows=[];this.meta=null;this.selected=null;this.offset=0;
    if(this.open)this.dialog.close();
    $("protocolToggle").disabled=true;
    $("protocolRows").replaceChildren();$("protocolOccurrences").replaceChildren();
    $("protocolSelected").textContent="Select a message";
    $("protocolOccurrenceSummary").textContent="";
    $("protocolPrev").disabled=$("protocolNext").disabled=true;
  }
  load(rows,meta){
    this.reset();this.rows=rows;this.meta=meta;
    $("protocolToggle").disabled=!rows.length;
    $("protocolGroup").value="";$("protocolFilter").value="";
    const indexed=rows.reduce((n,r)=>n+r.indexed,0),total=rows.reduce((n,r)=>n+r.count,0);
    $("protocolSummary").textContent=fmt(rows.length)+" message types · "+fmt(total)+" framed records · "+fmt(indexed)+" indexed times";
  }
  render(){
    const filter=$("protocolFilter").value.toLowerCase(),group=$("protocolGroup").value;
    const rows=this.rows.filter(r=>(!group||r.group===group)&&(!filter||[r.group,r.name,r.id,r.coverage].some(v=>v.toLowerCase().includes(filter))));
    const frag=document.createDocumentFragment();
    for(const r of rows){
      const tr=document.createElement("tr"), name=document.createElement("td"), count=document.createElement("td"),coverage=document.createElement("td"),button=document.createElement("button"),small=document.createElement("small");
      button.type="button";button.textContent=r.name;
      small.textContent=r.group+" · "+r.id.split(":")[0];
      button.append(small);button.setAttribute("aria-pressed",String(this.selected===r));
      button.onclick=()=>{this.selected=r;this.render();this.page(0);};
      name.append(button);count.textContent=fmt(r.count);coverage.textContent=r.coverage;coverage.dataset.coverage=r.coverage;
      tr.append(name,count,coverage);frag.append(tr);
    }
    $("protocolRows").replaceChildren(frag);
    if(this.selected&&!rows.includes(this.selected)){
      this.selected=null;this.request++;$("protocolSelected").textContent="Select a message";$("protocolOccurrenceSummary").textContent="";
      $("protocolOccurrences").replaceChildren();$("protocolPrev").disabled=$("protocolNext").disabled=true;
    }
  }
  page(offset){
    if(!this.selected)return;
    const r=this.selected;this.offset=offset;
    $("protocolSelected").textContent=r.name;
    $("protocolOccurrenceSummary").textContent="Reading recorded occurrences…";
    $("protocolOccurrences").replaceChildren();
    $("protocolPrev").disabled=$("protocolNext").disabled=true;
    this.send({kind:"protocolOccurrences",request:++this.request,group:r.group,id:r.id,offset});
  }
  receive(m){
    if(m.request!==this.request||!this.selected)return;
    this.offset=m.offset||0;
    const n=m.times?.length||0;
    $("protocolOccurrenceSummary").textContent=n?fmt(this.offset+1)+"–"+fmt(this.offset+n)+" of "+fmt(m.indexed)+" indexed"+(m.indexed<m.count?" ("+fmt(m.count)+" counted; index limit reached)":""):"No indexed timestamps.";
    const frag=document.createDocumentFragment();
    for(const [i,t] of (m.times||[]).entries()){
      const button=document.createElement("button");button.type="button";
      const inRange=Number.isFinite(t)&&t>=this.meta.start&&t<=this.meta.end;
      button.textContent="#"+fmt(this.offset+i+1)+" · "+(inRange?clock(t-this.meta.start):"Sign-on / outside playback");
      button.disabled=!inRange;
      button.onclick=()=>{this.dialog.close();this.seek(t);};frag.append(button);
    }
    $("protocolOccurrences").replaceChildren(frag);
    $("protocolPrev").disabled=this.offset===0;
    $("protocolNext").disabled=this.offset+n>=m.indexed;
  }
}
