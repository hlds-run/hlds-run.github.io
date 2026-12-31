import {displayText} from "./replay-messages.js";

// FASTCUP's private end-of-round damage report is a server TextMsg to the
// recording client, not a global event. Never infer another player's ADR
// from his damage to (or damage taken from) the recorder.
const DAMAGE=/^\((\d{1,5}) with (\d{1,5})\) damage, \((\d{1,5}) with (\d{1,5})\) taken, (.{1,128}) \((\d{1,4})HP\)$/;
const SCORE=/^\[FASTCUP\] .{1,128} \[(\d{1,3})\s*-\s*(\d{1,3})\] .{1,128}$/;
const reportText=e=>e?.kind==="chat"&&e.source==="TextMsg"&&e.destination===3&&e.sender==null;
const serverScore=e=>e?.kind==="chat"&&(e.source==="SayText"&&e.sender===33||reportText(e));
const upper=(a,t,get)=>{let l=0,r=a.length;while(l<r){const m=(l+r)>>>1;if(get(a[m])<=t)l=m+1;else r=m;}return l;};
export function parseFastcupDamage(e){
 if(!reportText(e)||!Number.isFinite(e.time))return null;
 const m=DAMAGE.exec(displayText(e));if(!m)return null;
 const [given,hits,taken,takenHits,hp]=[m[1],m[2],m[3],m[4],m[6]].map(Number);
 const opponent=m[5].trim();if(!opponent||given>0&&hits===0||taken>0&&takenHits===0)return null;
 return {time:e.time,given,hits,taken,takenHits,opponent,hp};
}
export function parseFastcupScore(e){
 if(!serverScore(e)||!Number.isFinite(e.time))return null;
 const m=SCORE.exec(displayText(e));return m?{time:e.time,round:Number(m[1])+Number(m[2])}:null;
}
const rowSignature=r=>JSON.stringify([r.given,r.hits,r.taken,r.takenHits,r.opponent,r.hp]);
// The confirmed FASTCUP 5v5 format reports five distinct opponents, including
// zero-damage opponents, as one same-packet burst. An incomplete/ambiguous
// report does not count as a zero-damage round. Score receipts also cover
// halftime/OT, where the private report is sent in the very same packet.
export class FastcupAdrIndex {
 constructor(meta,reported=[]){
  this.slot=meta?.hltv===false&&Number.isInteger(meta.localSlot)&&meta.localSlot>0?meta.localSlot:null;
  this.rounds=[];this.hasReports=false;
  if(!this.slot)return;
  const scores=[],damage=[];let epoch=0,last=null;
  for(const e of reported){
   const s=parseFastcupScore(e);if(s)scores.push(s);
   else{const r=parseFastcupDamage(e);if(r)damage.push(r);}
  }
  scores.sort((a,b)=>a.time-b.time);damage.sort((a,b)=>a.time-b.time);
  for(const s of scores){
   if(last&&s.round<last.round)epoch++;
   if(last&&s.round===last.round)continue; // score retransmission / team swap
   const round={...s,epoch,receipts:[]};this.rounds.push(round);last=s;
  }
  for(const r of damage){
   const score=this.rounds[upper(this.rounds,r.time+.2,s=>s.time)-1];
   if(!score||score.round===0||r.time-score.time>15)continue;
   score.receipts.push(r);
  }
  let previousEpoch=-1,given=0,count=0;
  for(const s of this.rounds){
   if(s.epoch!==previousEpoch){given=0;count=0;previousEpoch=s.epoch;}
   const priorGiven=given,priorCount=count,rows=s.receipts,byOpponent=new Map();let conflicting=false;
   for(const r of rows){const prev=byOpponent.get(r.opponent);if(prev&&rowSignature(prev)!==rowSignature(r))conflicting=true;else if(!prev)byOpponent.set(r.opponent,r);}
   const span=rows.length?rows.at(-1).time-rows[0].time:Infinity;
   // Exactly the observed five-opponent format; never invent missing
   // opponent rows, count duplicate packets twice, or conflate two bursts.
   const complete=s.round>0&&!conflicting&&byOpponent.size===5&&span<=.35;
   const reportTime=complete?Math.max(s.time,rows.at(-1).time):null;
   const roundDamage=complete?[...byOpponent.values()].reduce((sum,r)=>sum+r.given,0):null;
   if(complete){given+=roundDamage;count++;this.hasReports=true;}
   Object.assign(s,{reportTime,roundDamage,priorGiven,priorCount,given,count});delete s.receipts;
  }
 }
 at(time){
  if(!this.hasReports||!Number.isFinite(time))return null;
  const round=this.rounds[upper(this.rounds,time,s=>s.time)-1];if(!round||round.round<=0)return null;
  // Do not leak a private report before the DEM reaches its actual receipt
  // (normally five seconds into the next round).
  const available=round.reportTime!==null&&round.reportTime<=time;
  const damage=available?round.given:round.priorGiven,count=available?round.count:round.priorCount;
  if(!count)return null;
  return {value:damage/count,damage,count,completed:round.round,partial:count!==round.round,source:"FASTCUP recorded POV damage reports",slot:this.slot};
 }
}
export function adrText(adr){return adr&&Number.isFinite(adr.value)?adr.value.toFixed(1)+(adr.partial?"*":""):"—";}
export function adrTitle(adr){
 if(!adr)return "ADR is not recorded for this player.";
 return `FASTCUP recorded POV: ${adr.damage} damage / ${adr.count} reported completed rounds (${adr.count}/${adr.completed}).`+(adr.partial?" * Unreported rounds excluded; partial ADR, not a full-match average.":"");
}
