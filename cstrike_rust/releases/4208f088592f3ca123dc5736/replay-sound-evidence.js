// Offline evidence browser. Indexed only while the user is inspecting sounds.
// This shares validation with Sound ESP and the distance-only radar model;
// neither a receipt nor the modeled cutoff proves actual audibility.
import {soundEspReceipt} from './replay-sound-esp.js';
import {soundRangeReceipt} from './replay-sound-radar.js';
import {preciseClock} from './replay-time.js';
const GROUPS={
 steps:['step','ladder','jump','water'],weapons:['shot','weapon','reload','knife'],
 grenades:['grenade','flash','smoke','bomb','explosion'],
 other:['pickup','impact','spray','door','button','ambient','other'],
};
const CATEGORY={step:'Footstep',ladder:'Ladder',jump:'Jump',water:'Water',shot:'Shot',weapon:'Weapon',reload:'Weapon action',knife:'Knife',grenade:'Grenade',flash:'Flash',smoke:'Smoke',bomb:'C4',explosion:'Explosion',pickup:'Pickup',impact:'Impact',spray:'Spray',door:'Door',button:'Switch',ambient:'Ambient',other:'Sound'};
const LIMIT=16,WINDOWS=[2,5,10,30];
const groupFor=c=>Object.keys(GROUPS).find(key=>GROUPS[key].includes(c))||'other';
function bound(rows,t,upper){let lo=0,hi=rows.length;while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].time<t||upper&&rows[mid].time===t)lo=mid+1;else hi=mid;}return lo;}
export function evidenceReceipt(e){
 const cue=soundEspReceipt(e);if(!cue)return null;
 const reach=soundRangeReceipt(e);
 return {...cue,origin:cue.origin.slice(),group:groupFor(cue.category),serviceId:e.serviceId??null,
  attenuation:e.attenuation,pitch:e.pitch,static:!!e.static,reach:reach?.radius??null};
}
export class SoundEvidenceIndex {
 constructor(receipts=[]){
  this.events=[];this.groups={steps:[],weapons:[],grenades:[],other:[]};
  // Retain original ordering of same-time distinct receipts. Coalesce only
  // identical values; expose multiplicity rather than discarding evidence.
  const exact=new Map();
  const rows=receipts.map(evidenceReceipt).filter(Boolean).sort((a,b)=>a.time-b.time);
  let stamp=null;
  for(const row of rows){
   if(row.time!==stamp){exact.clear();stamp=row.time;}
   const key=JSON.stringify([row.source,row.serviceId,row.static,row.path,row.origin,row.entity,row.channel,row.volume,row.pitch,row.attenuation]);
   if(exact.has(key)){exact.get(key).count++;continue;}
   const item={...row,count:1,id:this.events.length};exact.set(key,item);this.events.push(item);this.groups[row.group].push(item);
  }
 }
 recent(time,window=5,category='all',limit=LIMIT,start=-Infinity){
  if(!Number.isFinite(time))return {rows:[],total:0};
  const list=this.groups[category]||this.events,w=WINDOWS.includes(window)?window:5;
  const hi=bound(list,time,true),lo=Math.min(hi,bound(list,Math.max(start,time-w),false));
  const take=Number.isFinite(limit)?Math.max(0,Math.min(LIMIT,Math.floor(limit))):LIMIT;
  return {rows:list.slice(Math.max(lo,hi-take),hi).reverse(),total:hi-lo};
 }
}
const el=(tag,attrs={},text='')=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text)e.textContent=text;return e;};
const number=n=>Number.isFinite(n)?Number(n.toFixed(1)).toLocaleString('en-US'):'—';
const sourceLabel=row=>row.source==='recordedScript'?'Recorded script · reconstructed sound':row.serviceId===29||row.static?'Recorded static packet':'Recorded sound packet';
export function createSoundEvidence(root,{onSeek,getTime=()=>NaN}={}){
 const panel=el('div',{class:'sound-evidence',id:'soundEvidencePanel'});
 const controls=el('div',{class:'sound-evidence-controls'});
 const filter=el('select',{id:'soundEvidenceFilter','aria-label':'Sound evidence category'});
 for(const [key,label] of [['all','All sounds'],['steps','Steps & movement'],['weapons','Weapons'],['grenades','Grenades & C4'],['other','Other effects']])filter.append(new Option(label,key));
 const windowSelect=el('select',{id:'soundEvidenceWindow','aria-label':'Sound evidence time window'});
 for(const w of WINDOWS)windowSelect.append(new Option(`Last ${w} s`,String(w)));windowSelect.value='5';
 controls.append(filter,windowSelect);
 const status=el('small',{id:'soundEvidenceStatus',class:'sound-evidence-status'},'No demo loaded.');
 const rows=el('div',{id:'soundEvidenceRows',class:'sound-evidence-rows',role:'group','aria-label':'Recent positional sound evidence'});
 const note=el('small',{class:'layout-note'},'Starts with recorded spatial origins only. Distance cutoff is a model estimate, not proof of hearing; walls, height, masking and listener state are not modeled here. Click a receipt to seek.');
 panel.append(controls,status,rows,note);root.append(panel);
 let raw=[],index=null,start=null,lastTime=NaN,lastSignature='',observer=null;
 function visible(){return root.isConnected&&!root.closest('[hidden],details:not([open])');}
 function render(force=false){
  if(!visible())return;
  if(start===null){if(lastSignature!=='empty'){lastSignature='empty';rows.replaceChildren();status.textContent='No demo loaded.';}return;}
  if(!Number.isFinite(lastTime))lastTime=getTime();if(!Number.isFinite(lastTime))return;
  if(!index)index=new SoundEvidenceIndex(raw);
  const window=Number(windowSelect.value),category=filter.value;
  const result=index.recent(lastTime,window,category,LIMIT,start);
  const signature=JSON.stringify([window,category,result.total,...result.rows.map(r=>r.id)]);
  if(!force&&signature===lastSignature)return;
  const focus=rows.contains(document.activeElement)?document.activeElement?.dataset?.evidenceId:null;
  lastSignature=signature;
  status.textContent=result.total?`${result.rows.length}${result.total>result.rows.length?' of '+result.total:''} recent cues · last ${window}s`:`No matching recorded spatial starts in the last ${window}s.`;
  rows.replaceChildren(...result.rows.map(row=>{
   const timestamp=preciseClock(Math.max(0,row.time-start)),reach=row.reach===null?'Cutoff not modeled':`~${Math.round(row.reach).toLocaleString('en-US')} u cutoff`;
   const source=sourceLabel(row);
   const button=el('button',{type:'button',class:'sound-evidence-row','data-evidence-id':String(row.id),'data-time':String(row.time),'data-category':row.group,'data-source':row.source,title:`Seek to ${timestamp} · ${row.path}`});
   const header=el('span',{class:'sound-evidence-head'});header.append(el('strong',{},`${CATEGORY[row.category]||'Sound'}${row.count>1?' ×'+row.count:''}`),el('time',{},timestamp));
   const path=el('span',{class:'sound-evidence-path'},row.path.replace(/^sound\//,''));path.title=row.path;
   const detail=el('span',{class:'sound-evidence-detail'});detail.append(el('span',{class:'sound-evidence-source'},source),el('span',{class:'sound-evidence-reach'},reach));
   const origin=el('span',{class:'sound-evidence-origin'},`${Number.isInteger(row.entity)&&row.entity>0?'Entity #'+row.entity+' · ':''}XYZ ${row.origin.map(number).join(', ')}`);
   button.append(header,path,detail,origin);button.addEventListener('click',()=>onSeek?.(row.time));return button;
  }));
  if(focus!==null)rows.querySelector(`[data-evidence-id="${focus}"]`)?.focus({preventScroll:true});
 }
 filter.addEventListener('change',()=>render(true));windowSelect.addEventListener('change',()=>render(true));
 // The layout is assembled off-DOM. Observe the actual disclosure ancestors
 // once installed, including the Review tab and the shared settings popover.
 queueMicrotask(()=>{
  if(!root.isConnected)return;
  observer=new MutationObserver(()=>{const t=getTime();if(Number.isFinite(t))lastTime=t;render();});
  for(let parent=root;parent;parent=parent.parentElement)observer.observe(parent,{attributes:true,attributeFilter:['hidden','open']});
  render();
 });
 return {
  setRecording(receipts,recordingStart){raw=Array.isArray(receipts)?receipts:[];start=Number.isFinite(recordingStart)?recordingStart:null;lastTime=getTime();index=null;lastSignature='';render();},
  update(time){lastTime=time;render();},
  reset(){raw=[];index=null;start=null;lastTime=NaN;lastSignature='';rows.replaceChildren();status.textContent='No demo loaded.';},
  dispose(){observer?.disconnect();},
 };
}
