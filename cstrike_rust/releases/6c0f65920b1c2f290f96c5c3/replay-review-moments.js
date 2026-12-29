import {preciseClock} from "./replay-time.js";
const finite=Number.isFinite,validSlot=n=>Number.isInteger(n)&&n>=1&&n<=32;
const lower=(xs,t)=>{let l=0,r=xs.length;while(l<r){const m=(l+r)>>>1;if(xs[m].time<t)l=m+1;else r=m;}return l;};
const upper=(xs,t)=>{let l=0,r=xs.length;while(l<r){const m=(l+r)>>>1;if(xs[m].time<=t)l=m+1;else r=m;}return l;};
const str=(v,fallback)=>typeof v==="string"&&v.trim()?v:fallback;
const humanTeam=t=>t==="TERRORIST"?"T":t==="CT"?"CT":t;
const source=e=>e.source==="recordedLocalPrediction"?"Recorded local prediction":"Recorded client event";
function roundAt(rounds,t){
 let l=0,r=rounds.length;
 while(l<r){const m=(l+r)>>>1;if(rounds[m].end<t)l=m+1;else r=m;}
 const x=rounds[l];return x&&x.number!=null&&t>=x.start&&t<=x.end?{index:l,number:x.number}:null;
}
export function buildReviewMoments({meta,events=[],clientEvents=[],rounds=[],bombIndex={phases:[],actions:[]}}){
 if(!meta)return {rows:[],actors:[],rounds:[]};
 const context=events.filter(e=>e.kind==="identity"||e.kind==="team").sort((a,b)=>a.time-b.time),actors=new Map(),identities=new Map(),teams=new Map(),rows=[];
 let i=0;
 const tracks=new Map(),roundList=rounds.filter(r=>finite(r.start)&&finite(r.end));
 const at=(slot,name)=>{
  if(!validSlot(slot))return null;
  const uid=identities.get(slot),known=Number.isInteger(uid)&&uid>0;
  // Slot-only data do not establish identity across reconnects.
  const key=known?"u"+uid+":s"+slot:"s"+slot+":"+str(name,"unknown");
  const actor={slot,key,known,name:str(name,actors.get(key)?.name||"Slot "+slot),team:teams.get(slot)||null};
  if(!actors.has(key)||name)actors.set(key,actor);
  return actor;
 };
 const input=[
  ...events.filter(e=>e.kind==="death").map(e=>({time:e.time,type:"death",e})),
  ...clientEvents.filter(e=>e.fire===true&&validSlot(e.slot)).map(e=>({time:e.time,type:"fire",e})),
  ...(bombIndex.phases||[]).flatMap(p=>[{time:p.time,type:"plant",e:p},...(p.kind&&finite(p.end)?[{time:p.end,type:p.kind,e:p}]:[])]),
  ...(bombIndex.actions||[]).filter(a=>a.kind==="defuse").map(e=>({time:e.start,type:"defuse-start",e})),
  ...roundList.filter(r=>r.result&&r.number!=null).map(e=>({time:e.end,type:"round",e}))
 ].filter(r=>finite(r.time)&&r.time>=meta.start&&r.time<=meta.end).sort((a,b)=>a.time-b.time);
 const add=r=>{rows.push(r);return r;};
 for(const {time,type,e} of input){
  while(i<context.length&&context[i].time<=time){const x=context[i++];if(x.kind==="identity"){identities.set(x.slot,x.connected?x.userId:null);teams.delete(x.slot);}else teams.set(x.slot,x.team);}
  const round=roundAt(roundList,time),base={time,round:round?.number??null,roundIndex:round?.index??null,actors:[],slot:0};
  if(type==="death"){
   const k=at(e.killer,e.killerName),v=at(e.victim,e.victimName);if(!v)continue;
   const names=[k,v].filter(Boolean),weapon=str(e.weapon,"Unknown weapon");
   const row=add({...base,kind:"kill",label:(k?.name||"World")+" → "+v.name,detail:weapon+(e.headshot?" · Headshot":""),headshot:!!e.headshot,source:"DeathMsg",actors:names,slot:k?.slot||v.slot,weapon});
   // Group only known identities and confirmed opposite teams, within the
   // same existing recorded round span. Do not infer kill attribution.
   if(k?.known&&k.slot!==v.slot&&round&&["CT","TERRORIST"].includes(k.team)&&["CT","TERRORIST"].includes(v.team)&&k.team!==v.team){
    const key=round.index+":"+k.key;let a=tracks.get(key);if(!a){a=[];tracks.set(key,a);}a.push(row);
   }
  }else if(type==="fire"){
   const a=at(e.slot),weapon=str(e.weapon,str(e.script,"Unknown"));
   add({...base,kind:"fire",label:"Fire · "+(a?.name||"Slot "+e.slot),detail:weapon,weapon,source:source(e),actors:a?[a]:[],slot:e.slot,script:e.script||weapon});
  }else if(type==="round"){
   add({...base,kind:"round",label:"Round "+e.number+" · "+humanTeam(e.result),detail:e.reason||"Outcome",source:"Recorded round outcome"});
  }else{
   // Plant actor is omitted unless a matching recorded/estimated action
   // actually identifies the slot. Never guess based on proximity.
   const action=type==="plant"?(bombIndex.actions||[]).find(a=>a.kind==="plant"&&a.end===e.time):null;
   const slot=type==="plant"?action?.slot:type==="defuse-start"||type==="defused"?e.slot:null,a=at(slot);
   const detail=type==="defuse-start"?(e.confirmed?"Confirmed completion":"End not recorded"):type==="plant"&&action?.estimated?"Actor from animation estimate":"";
   const labels={plant:"Bomb planted","defuse-start":"Defuse started",defused:"Bomb defused",exploded:"Bomb exploded"};
   add({...base,kind:"objective",label:labels[type]||type,detail,source:type==="defuse-start"?str(e.source,"Recorded defuse cue"):"Recorded bomb evidence",actors:a?[a]:[],slot:a?.slot||0});
  }
 }
 for(const group of tracks.values()){
  if(group.length<2)continue;
  const first=group[0],last=group.at(-1),actor=first.actors[0];
  add({...first,kind:"multi",label:actor.name+" · "+group.length+" kills",detail:group.map(r=>r.actors.at(-1).name).join(" · "),headshot:false,source:"Derived from recorded opposing-team DeathMsg",actors:[actor],end:last.time,weapon:"",count:group.length});
 }
 // A burst is an observed sequence of same-source fire receipts, not
 // a statement about bullets, physical input or client/server cadence.
 // Split at >300 ms, source/weapon/identity/round change; repeated exact
 // timestamps are one observation. Only known connected identities qualify.
 const activeBursts=new Map(),bursts=[];
 for(const r of rows){
  if(r.kind!=="fire"||!r.actors[0]?.known)continue;
  const a=r.actors[0],key=a.key+":"+r.source;
  let b=activeBursts.get(key),prior=b?.at(-1);
  if(!prior||prior.weapon!==r.weapon||prior.script!==r.script||prior.roundIndex!==r.roundIndex||r.time-prior.time>.30){
    b=[];activeBursts.set(key,b);bursts.push(b);prior=null;
  }
  if(!prior||r.time-prior.time>1e-5)b.push(r);
 }
 for(const b of bursts){
  if(b.length<3)continue;
  const first=b[0],last=b.at(-1),intervals=b.slice(1).map((r,i)=>(r.time-b[i].time)*1000).sort((a,b)=>a-b);
  const mid=Math.floor(intervals.length/2),median=(intervals[mid]+intervals[Math.floor((intervals.length-1)/2)])/2;
  add({...first,kind:"burst",label:"Burst · "+first.weapon+" · "+b.length+" receipts",detail:b[0].actors[0].name+" · "+Math.round(median)+" ms median · "+Math.round((last.time-first.time)*1000)+" ms span",source:"Derived from "+first.source.toLowerCase()+" receipts",end:last.time,count:b.length,medianIntervalMs:median});
 }
 rows.sort((a,b)=>a.time-b.time||a.kind.localeCompare(b.kind));
 // Fire and objective rows whose names were absent now have a display label
 // from a recorded DeathMsg for that same connected identity, if available.
 for(const r of rows){
  r.actors=r.actors.map(a=>a.name.startsWith("Slot ")&&actors.has(a.key)?{...a,name:actors.get(a.key).name}:a);
  if(r.kind==="fire"&&r.actors.length)r.label="Fire · "+r.actors[0].name;
  if(r.kind==="burst"&&r.actors.length)r.detail=r.actors[0].name+" · "+Math.round(r.medianIntervalMs)+" ms median · "+Math.round((r.end-r.time)*1000)+" ms span";
 }
 return {rows,actors:[...actors.values()].sort((a,b)=>a.name.localeCompare(b.name)),rounds:roundList};
}
export function filterReviewMoments(index,{kind="notable",actor="all",round="all",query=""}={}){
 const q=query.trim().toLocaleLowerCase();
 return index.rows.filter(r=>(kind==="all"||kind==="notable"&&r.kind!=="fire"&&r.kind!=="burst"||kind==="headshot"&&r.kind==="kill"&&r.headshot||r.kind===kind)&&
  (actor==="all"||r.actors.some(a=>a.key===actor))&&(round==="all"||String(r.roundIndex)===round)&&
  (!q||[r.label,r.detail,r.weapon,r.source,...r.actors.map(a=>a.name)].join(" ").toLocaleLowerCase().includes(q)));
}
const el=(tag,attrs={},text)=>{const e=document.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text!=null)e.textContent=text;return e;};
const choice=(id,label,options)=>{const s=el("select",{id,"aria-label":label});for(const [v,t] of options)s.append(new Option(t,v));return s;};
const PAGE=18;
export function createReviewMoments(root,{getTime,onSeek,onLoop,onExport}){
 const filters=el("div",{class:"review-moment-filters"});
 const kind=choice("reviewMomentKind","Event type",[["notable","Highlights"],["multi","Multi-kills"],["kill","Kills / deaths"],["headshot","Headshots"],["fire","Fire receipts"],["burst","Fire bursts"],["objective","Bomb events"],["round","Round outcomes"],["all","All indexed events"]]);
 const actor=choice("reviewMomentActor","Player",[["all","All players"]]);
 const round=choice("reviewMomentRound","Round",[["all","All rounds"]]);
 const query=el("input",{id:"reviewMomentQuery",type:"search",placeholder:"Search…","aria-label":"Search moments",maxlength:"80"});
 filters.append(kind,actor,round,query);
 const actions=el("div",{class:"review-moment-actions"}),follow=el("label",{},"Follow event player"),followCheck=el("input",{type:"checkbox",id:"reviewMomentFollow"});follow.append(followCheck);
 const button=(id,label,fn)=>{const b=el("button",{id,type:"button"},label);b.onclick=fn;return b;};
 const prev=button("reviewMomentPrev","‹ Page",()=>{page=Math.max(0,page-1);render();}),next=button("reviewMomentNext","Page ›",()=>{page=Math.min(Math.max(0,Math.ceil(filtered.length/PAGE)-1),page+1);render();});
 const near=button("reviewMomentNear","Near playhead",()=>locate());
 const exportButton=button("reviewMomentExport","Export JSON",()=>onExport(filtered));
 actions.append(prev,near,next,exportButton);
 const status=el("small",{id:"reviewMomentStatus",role:"status"},"Open a recording first."),list=el("div",{class:"review-moment-list",id:"reviewMomentList"});
 root.append(filters,follow,actions,status,list,el("small",{class:"layout-note"},"Recorded kills, C4 and fire receipts. Multi-kills group opposing-team kills by round. Bursts group same-source receipts within 300 ms; not bullets, hits or mouse input."));
 let record=null,index=null,filtered=[],page=0;
 const visible=()=>root.isConnected&&root.getClientRects().length>0;
 function initialize(){
  if(!record||index)return;
  index=buildReviewMoments(record);
  const oldActor=actor.value,oldRound=round.value;
  actor.replaceChildren(new Option("All players","all"),...index.actors.map(a=>new Option(a.name+" · #"+a.slot+(a.known?"":" (unverified)"),a.key)));
  round.replaceChildren(new Option("All rounds","all"),...index.rounds.flatMap((r,i)=>r.number==null?[]:[new Option("Round "+r.number,String(i))]));
  if([...actor.options].some(o=>o.value===oldActor))actor.value=oldActor;
  if([...round.options].some(o=>o.value===oldRound))round.value=oldRound;
  filter();
 }
 function filter(){if(!index)return;filtered=filterReviewMoments(index,{kind:kind.value,actor:actor.value,round:round.value,query:query.value});page=0;locate();}
 function locate(){if(!index)return;const now=getTime();const at=Math.min(filtered.length-1,Math.max(0,lower(filtered,now)));page=Math.max(0,Math.floor(at/PAGE));render();}
 function render(){
  const pages=Math.max(1,Math.ceil(filtered.length/PAGE));
  status.textContent=record?filtered.length.toLocaleString()+" moment"+(filtered.length===1?"":"s")+" · Page "+(page+1)+" / "+pages:"Open a recording first.";
  prev.disabled=!record||page<=0;next.disabled=!record||page>=pages-1;near.disabled=exportButton.disabled=!filtered.length;
  list.replaceChildren(...filtered.slice(page*PAGE,(page+1)*PAGE).map(r=>{
   const item=el("article",{class:"review-moment-row","data-kind":r.kind,"data-time":String(r.time)});
   const jump=el("button",{type:"button",class:"review-moment-jump"},preciseClock(r.time-record.meta.start));jump.onclick=()=>onSeek(r.time,followCheck.checked?r.slot:0);
   const title=el("strong",{},r.label),detail=el("small",{},[r.round!=null?"R"+r.round:null,r.detail,r.source].filter(Boolean).join(" · "));
   const clip=el("button",{type:"button",class:"review-moment-loop",title:"Set A–B around this event"},"A–B");clip.onclick=()=>onLoop(Math.max(record.meta.start,r.time-2),Math.min(record.meta.end,(r.end??r.time)+1.5),followCheck.checked?r.slot:0);
   item.append(jump,title,detail,clip);return item;
  }));
 }
 for(const control of [kind,actor,round])control.addEventListener("change",filter);
 query.addEventListener("input",filter);
 const sync=()=>{if(visible()){initialize();render();}};
 queueMicrotask(()=>{const observer=new MutationObserver(sync);for(let p=root;p;p=p.parentElement)observer.observe(p,{attributes:true,attributeFilter:["hidden","open"]});sync();});
 render();
 return {setRecording(value){record=value;index=null;filtered=[];page=0;if(visible())sync();else render();},reset(){record=index=null;filtered=[];page=0;query.value="";actor.replaceChildren(new Option("All players","all"));round.replaceChildren(new Option("All rounds","all"));render();}};
}
