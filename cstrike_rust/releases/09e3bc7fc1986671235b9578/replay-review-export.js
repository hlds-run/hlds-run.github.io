import {preciseClock} from "./replay-time.js";
const finite=Number.isFinite;
const safeFile=s=>String(s||"demo").replace(/[^a-z0-9._-]+/gi,"-").slice(0,70)||"demo";
const inline=s=>String(s??"").replace(/\r?\n/g," ").replace(/[\\`*_{}\[\]<>|]/g,"\\$&");
export function reviewReport(meta,bookmarks,{exampleId=null,linkFor=()=>null,loop=null}={}){
 if(!meta||!finite(meta.start)||!finite(meta.end))return null;
 const moments=(bookmarks||[]).filter(r=>finite(r.elapsed)&&r.elapsed>=0&&r.elapsed<=meta.end-meta.start).map(r=>({
  elapsedSeconds:r.elapsed,decoderSeconds:meta.start+r.elapsed,clock:preciseClock(r.elapsed),playerSlot:r.slot||null,playerName:String(r.name||""),note:String(r.note||""),publicLink:linkFor(r)||null
 }));
 const interval=loop?.valid?{startSeconds:loop.a-meta.start,endSeconds:loop.b-meta.start,startClock:preciseClock(loop.a-meta.start),endClock:preciseClock(loop.b-meta.start)}:null;
 return {format:"hlds-replay-review/v1",recording:{map:meta.map||null,type:meta.hltv?"HLTV":"POV",durationSeconds:meta.end-meta.start,decoderStartSeconds:meta.start,storedFrames:meta.frames??null,exampleId},repeatInterval:interval,moments};
}
export function reviewMarkdown(report){
 const m=report.recording,text=["# Replay review","","- Map: "+inline(m.map),"- Type: "+m.type,"- Duration: "+preciseClock(m.durationSeconds),"- Stored frames: "+(m.storedFrames??"Unknown"),"- Decoder clock starts at: "+m.decoderStartSeconds+" s"];
 if(m.exampleId)text.push("- Public example: "+inline(m.exampleId));
 if(report.repeatInterval)text.push("- A–B: "+report.repeatInterval.startClock+" to "+report.repeatInterval.endClock);
 text.push("","## Bookmarked moments","");
 if(!report.moments.length)text.push("No bookmarks.");
 for(const r of report.moments){
  text.push("### "+r.clock+(r.playerName?" · "+inline(r.playerName):""),"");
  if(r.note)text.push(inline(r.note),"");
  if(r.publicLink)text.push("Public replay: "+r.publicLink,"");
 }
 text.push("---","Notes are user observations, not automated cheat verdicts. Times refer to the recorded playback clock.");
 return text.join("\n")+"\n";
}
export function eventReport(meta,rows){
 return {format:"hlds-replay-events/v1",recording:{map:meta.map,type:meta.hltv?"HLTV":"POV",decoderStartSeconds:meta.start},events:rows.map(r=>({
  elapsedSeconds:r.time-meta.start,decoderSeconds:r.time,clock:preciseClock(r.time-meta.start),kind:r.kind,round:r.round,description:r.label,detail:r.detail,source:r.source,
  actorSlots:r.actors.map(a=>a.slot),actorNames:r.actors.map(a=>a.name),weapon:r.weapon||null,headshot:r.kind==="kill"?r.headshot:null,
  endElapsedSeconds:finite(r.end)?r.end-meta.start:null,count:r.count??null,medianIntervalMs:r.medianIntervalMs??null
 }))};
}
export function downloadReview(data,filename,type="application/json"){
 const blob=new Blob([typeof data==="string"?data:JSON.stringify(data,null,2)+"\n"],{type}),url=URL.createObjectURL(blob);
 const a=document.createElement("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export const reviewFile=(meta,suffix)=>safeFile(meta?.map)+"-review-"+suffix;
