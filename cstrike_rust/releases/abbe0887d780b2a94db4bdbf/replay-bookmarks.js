import {reviewReport,reviewMarkdown,reviewFile,downloadReview} from "./replay-review-export.js";
import {preciseClock} from "./replay-time.js";
const KEY="replay-lab:bookmarks:v1",LIMIT=100,FILES=40;
const cleanNote=s=>String(s??"").trim().slice(0,240);
const validRow=r=>r&&typeof r.id==="string"&&Number.isFinite(r.elapsed)&&r.elapsed>=0&&Number.isInteger(r.slot)&&r.slot>=0&&r.slot<=32&&typeof r.note==="string";
export async function recordingKey(file,example){
 if(example?.id)return "example:"+example.id;
 // Bounded fingerprint of an authorized local file, not its name or path.
 // The three samples and file length are sufficient for normal reopen use;
 // they are not a full integrity checksum.
 const n=65536,parts=[0,Math.max(0,Math.floor(file.size/2)-n/2),Math.max(0,file.size-n)];
 const blobs=await Promise.all(parts.map(offset=>file.slice(offset,offset+n).arrayBuffer()));
 const payload=await new Blob([String(file.size)+"\n",...blobs]).arrayBuffer();
 const digest=await crypto.subtle.digest("SHA-256",payload);
 return "local:"+Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,"0")).join("");
}
export class ReplayBookmarks {
 constructor(storage){this.storage=storage;this.key=null;this.rows=[];this.saved=false;}
 load(key){this.key=key;this.rows=[];this.saved=false;try{const data=JSON.parse(this.storage?.getItem(KEY)||"{}");this.rows=(Array.isArray(data[key])?data[key]:[]).filter(validRow).slice(0,LIMIT);this.saved=!!this.storage;}catch{}}
 persist(){if(!this.key)return;try{
  const read=JSON.parse(this.storage?.getItem(KEY)||"{}");
  const data=Object.fromEntries(Object.entries(read&&typeof read==="object"?read:{}).filter(([k,v])=>k!==this.key&&Array.isArray(v)).slice(-(FILES-1)));
  data[this.key]=this.rows;this.storage?.setItem(KEY,JSON.stringify(data));this.saved=!!this.storage;
 }catch{this.saved=false;}}
 add(elapsed,slot,name,note){
  if(!this.key||!Number.isFinite(elapsed)||elapsed<0)return null;
  const row={id:crypto.randomUUID?.()??String(Date.now())+"-"+Math.random(),elapsed,slot:Number.isInteger(slot)&&slot>=0&&slot<=32?slot:0,name:String(name||"").slice(0,80),note:cleanNote(note)};
  this.rows=[...this.rows.slice(-(LIMIT-1)),row].sort((a,b)=>a.elapsed-b.elapsed);this.persist();return row;
 }
 update(id,note){const r=this.rows.find(v=>v.id===id);if(!r)return false;r.note=cleanNote(note);this.persist();return true;}
 remove(id){this.rows=this.rows.filter(v=>v.id!==id);this.persist();}
 reset(){this.key=null;this.rows=[];this.saved=false;}
}
export function createReplayBookmarks(root,{getMoment,onSeek,getLink,onCopy,onAdd,getExportContext=()=>null}){
 const viewer=document.getElementById("viewer"),rail=document.getElementById("timelineRail");
 let storage=null;try{storage=localStorage;}catch{}
 const model=new ReplayBookmarks(storage),node=(tag,text,id)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(id)e.id=id;return e;};
 const status=node("small","","bookmarkStatus"),note=node("textarea","","bookmarkNote");note.placeholder="Note about this moment (optional)";note.maxLength=240;note.rows=2;note.setAttribute("aria-label","Bookmark note");
 const add=node("button","Bookmark current moment","bookmarkAdd");add.type="button";const list=node("div","","bookmarkList");list.className="review-bookmark-list";
 const exports=node("div");exports.className="review-moment-actions";
 const exportJson=node("button","Export notes · JSON","bookmarkExportJson"),exportMd=node("button","Export notes · Markdown","bookmarkExportMarkdown");
 exportJson.type=exportMd.type="button";exports.append(exportJson,exportMd);
 function exportNotes(markdown){const ctx=getExportContext();if(!ctx?.meta)return;const data=reviewReport(ctx.meta,model.rows,{...ctx,linkFor:getLink});if(!data)return;downloadReview(markdown?reviewMarkdown(data):data,reviewFile(ctx.meta,markdown?"notes.md":"notes.json"),markdown?"text/markdown":"application/json");}
 exportJson.onclick=()=>exportNotes(false);exportMd.onclick=()=>exportNotes(true);
 root.append(status,note,add,list,exports);
 let bounds=null,markerNodes=[],keyEpoch=0;
 function refresh(){
  add.disabled=note.disabled=exportJson.disabled=exportMd.disabled=!model.key||!bounds;
  status.textContent=!model.key||!bounds?"Open a recording first.":model.rows.length+" saved moment"+(model.rows.length===1?"":"s")+(model.saved?" · Stored on this device":" · Session only");
  list.replaceChildren();for(const mark of markerNodes)mark.remove();markerNodes=[];
  if(!bounds||!model.key)return;
  for(const row of model.rows){
   const item=node("article");item.className="review-bookmark";
   const time=node("button",preciseClock(row.elapsed));time.type="button";time.className="bookmark-time";time.title="Seek to saved moment";time.disabled=row.elapsed>bounds.end-bounds.start;time.onclick=()=>onSeek(row.elapsed,row.slot);
   const name=node("small",row.name||"Auto follow");const edit=node("textarea");edit.rows=2;edit.value=row.note;edit.maxLength=240;edit.setAttribute("aria-label","Edit bookmark note");edit.onchange=()=>{model.update(row.id,edit.value);status.textContent=model.saved?"Saved on this device":"Saved in this session";};
   const actions=node("div");actions.className="bookmark-actions";
   const link=getLink(row);if(link){const copy=node("button","Copy link");copy.type="button";copy.onclick=()=>onCopy(link);actions.append(copy);}
   const remove=node("button","Remove");remove.type="button";remove.onclick=()=>{model.remove(row.id);refresh();};actions.append(remove);
   item.append(time,name,edit,actions);list.append(item);
   if(row.elapsed<=bounds.end-bounds.start){
    const mark=node("button","","");mark.type="button";mark.className="review-bookmark-marker";mark.title=preciseClock(row.elapsed)+(row.note?" · "+row.note:"");mark.setAttribute("aria-label","Bookmark "+mark.title);mark.style.left=100*row.elapsed/Math.max(.001,bounds.end-bounds.start)+"%";
    // Existing timeline owns pointer seeking; use exact bookmark click without
    // the timeline drag handler intercepting this tiny explicit affordance.
    mark.addEventListener("pointerdown",e=>e.stopPropagation());mark.onclick=e=>{e.stopPropagation();onSeek(row.elapsed,row.slot);};
    rail.append(mark);markerNodes.push(mark);
   }
  }
 }
 function addCurrent(){const m=getMoment();if(!m||!model.key||!bounds)return;const row=model.add(m.elapsed,m.slot,m.name,note.value);if(row){note.value="";refresh();onAdd?.();}}
 add.onclick=addCurrent;
 refresh();
 return {addCurrent,async setFile(file,example){const epoch=++keyEpoch;model.reset();refresh();try{const k=await recordingKey(file,example);if(epoch!==keyEpoch)return;model.load(k);refresh();}catch{if(epoch!==keyEpoch)return;model.load("session:"+Date.now());model.saved=false;refresh();}},setBounds(start,end){bounds={start,end};refresh();},reset(){++keyEpoch;bounds=null;model.reset();note.value="";refresh();}};
}
