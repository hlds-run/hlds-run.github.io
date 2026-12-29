// Timeline state is a function of recorded messages, independent of seek direction.
const blank = () => ({
  teams: {},
  scores: {},
  stats: {},
  combat: {},
  duels: {},
  weaponKills: {},
  network: {},
  health: {},
  accounts: {},
  fov: {},
  attrs: {},
  identities: {},
  armor: {},
  activeWeapons: {},
  localActiveWeapons:{},localWeaponData:{},localInventory:{},
  ammo: {},
  weaponList: {},
  progress: {},
  locations:{},spectating:{},statusIcons:{},radarPositions:{},damageReceived:{},lastDamage:{},observedHealthLoss:{},healthLossBaseline:{},xrayHealthBaseline:{},xrayHealthLoss:{},localVisuals:{},
  timerShown:true,
  bomb: null,
  lastPlant:null,bombRoundEnd:-Infinity,
  roundEnd: null,
});
const clone = (s) => ({
  teams: { ...s.teams },
  scores: { ...s.scores },
  stats: { ...s.stats },
  combat: { ...s.combat },
  duels: { ...s.duels },
  weaponKills: { ...s.weaponKills },
  network: { ...s.network },
  health: { ...s.health },
  accounts: { ...s.accounts },
  fov: { ...s.fov },
  attrs: { ...s.attrs },
  identities: { ...s.identities },
  armor: { ...s.armor },
  activeWeapons: { ...s.activeWeapons },
  localActiveWeapons:{...s.localActiveWeapons},localWeaponData:{...s.localWeaponData},localInventory:{...s.localInventory},
  ammo: { ...s.ammo },
  weaponList: { ...s.weaponList },
  progress: { ...s.progress },
  locations:{...s.locations},spectating:{...s.spectating},statusIcons:{...s.statusIcons},radarPositions:{...s.radarPositions},damageReceived:{...s.damageReceived},lastDamage:{...s.lastDamage},observedHealthLoss:{...s.observedHealthLoss},healthLossBaseline:{...s.healthLossBaseline},xrayHealthBaseline:{...s.xrayHealthBaseline},xrayHealthLoss:{...s.xrayHealthLoss},localVisuals:{...s.localVisuals},
  timerShown:s.timerShown,
  bomb:s.bomb,lastPlant:s.lastPlant,bombRoundEnd:s.bombRoundEnd,
  roundEnd: s.roundEnd,
});
const byTime = (a, b) => a.time - b.time;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function clearXrayHealth(s,slot){delete s.xrayHealthBaseline[slot];delete s.xrayHealthLoss[slot];}
function clearEquipment(s,slot){for(const k of ["activeWeapons","localActiveWeapons","localWeaponData","localInventory","ammo","armor"])delete s[k][slot];}
const validId=id=>Number.isInteger(id)&&id>=0&&id<=31;
const validHudId=id=>Number.isInteger(id)&&id>=0&&id<=255;

function upper(events, t) {
  let lo = 0,
    hi = events.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (events[mid].time <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
function apply(s, e) {
  if(e.kind==="identity"){
    const old=s.identities[e.slot];
    if(old!==undefined&&old!==e.userId||!e.connected) {
      for(const field of ["teams","stats","combat","network","health","accounts","fov","attrs","armor","activeWeapons","localActiveWeapons","localWeaponData","localInventory","ammo","progress","locations","spectating","statusIcons","radarPositions","damageReceived","lastDamage","observedHealthLoss","healthLossBaseline","localVisuals"])delete s[field][e.slot];
    }
    if(old!==e.userId||!e.connected)clearXrayHealth(s,e.slot);
    s.identities[e.slot]=e.connected?e.userId:0;
  }
  else if (e.kind === "team") {if(s.teams[e.slot]!==e.team){delete s.radarPositions[e.slot];clearXrayHealth(s,e.slot);}s.teams[e.slot] = e.team;}
  else if(e.kind==="radarPosition"&&Number.isInteger(e.slot)&&e.slot>0&&e.slot<=32&&Number.isInteger(e.recipient)&&e.origin?.length===3&&e.origin.every(Number.isFinite))s.radarPositions[e.slot]={time:e.time,origin:e.origin,recipient:e.recipient};
  else if (e.kind === "score") s.scores[e.team] = e.score;
  else if (e.kind === "playerScore") s.stats[e.slot] = e;
  else if(e.kind==="ping")s.network[e.slot]={ping:e.ping,loss:e.loss};
  else if (e.kind === "health" || e.kind === "fov") {
    const m = e.kind === "health" ? s.health : s.fov,
      value = e[e.kind];
    if (e.slot === 0) {
      // Broadcast health resets may establish a new HUD value, but are not
      // individual observations of anyone taking damage.
      for (let i = 1; i <= 32; i++) m[i] = value;
      if(e.kind==="health"){s.healthLossBaseline={};s.xrayHealthBaseline={};s.xrayHealthLoss={};}
    } else if(Number.isInteger(e.slot)&&e.slot>0){
      if(e.kind==="health"&&Number.isFinite(value)&&value>=0){
        const previous=s.healthLossBaseline[e.slot];
        if(previous!==undefined){
          s.observedHealthLoss[e.slot]=(s.observedHealthLoss[e.slot]??0)+Math.max(0,previous-value);
        }
        s.healthLossBaseline[e.slot]=value;
        const baseline=s.xrayHealthBaseline[e.slot];
        if(value<=0||!baseline||value>baseline.health)delete s.xrayHealthLoss[e.slot];
        else if(baseline.health>value&&Number.isFinite(e.time)){
          s.xrayHealthLoss[e.slot]={time:e.time,previousTime:baseline.time,health:value,loss:baseline.health-value};
        }
        // Repeated snapshots do not retrigger a pulse, but remain valid
        // evidence for a later same-round HP transition.
        s.xrayHealthBaseline[e.slot]={health:value,time:e.time};
      }
      m[e.slot] = value;
    }
  } else if (e.kind === "account") s.accounts[e.slot] = e.money;
  else if (e.kind === "attributes") {if(e.flags&1)clearXrayHealth(s,e.slot);s.attrs[e.slot] = e.flags;}
  else if(e.kind==="armor"&&e.slot!=null)s.armor[e.slot]=e.armor;
  else if(e.kind==="activeWeapon"&&e.slot!=null&&validHudId(e.weaponId))s.activeWeapons[e.slot]=e;
  else if(e.kind==="localEquipmentSnapshot"&&Number.isInteger(e.slot)&&e.slot>0){
    const old=s.localActiveWeapons[e.slot],active=e.active;
    if(active&&validId(active.value)&&Number.isFinite(active.observedTime)){
      const same=old?.id===active.value,unchanged=same&&old.observedFrame===active.observedFrame;
      s.localActiveWeapons[e.slot]={id:active.value,time:unchanged?old.time:e.time,changedAt:same?old.changedAt:e.time,observedFrame:active.observedFrame};
    }else delete s.localActiveWeapons[e.slot];
    const inventory=e.inventory;
    if(inventory&&Number.isInteger(inventory.value)&&inventory.value>=0&&inventory.value<=0xffffffff)s.localInventory[e.slot]=inventory.value;else delete s.localInventory[e.slot];
    const previous=s.localWeaponData[e.slot]||{},list={};
    // The decoder resolved each known field through the original referenced
    // delta base. Replace the whole known snapshot: no guessed index-to-ID map
    // or stale clip from a different branch of the packet history survives.
    for(const w of e.weapons||[]){
      if(!Number.isInteger(w.weaponIndex)||w.weaponIndex<0||w.weaponIndex>=64||!w.id||!validId(w.id.value)||w.id.value===0)continue;
      const before=previous[w.weaponIndex],item={id:w.id.value};
      if(w.clip&&(w.clip.value===null||Number.isInteger(w.clip.value)&&w.clip.value>=0&&w.clip.value<255)){
        const same=before?.id===item.id&&before.clip===w.clip.value&&before.clipObservedFrame===w.clip.observedFrame;
        item.clip=w.clip.value;item.clipAt=same?before.clipAt:e.time;item.clipObservedFrame=w.clip.observedFrame;
      }
      if(w.reloading&&typeof w.reloading.value==="boolean")item.reloading=w.reloading.value;
      list[w.weaponIndex]=item;
    }
    s.localWeaponData[e.slot]=list;
  }
  else if(e.kind==="ammo"&&e.slot!=null)s.ammo[e.slot]={...s.ammo[e.slot],[e.type]:e.count};
  else if(e.kind==="weaponList")s.weaponList[e.weaponId]=e;
  else if(e.kind==="progress"&&e.slot!=null){
    if(e.seconds>0&&Number.isFinite(e.seconds)){
      const elapsed=e.seconds*Math.max(0,Math.min(100,e.percent||0))/100;
      s.progress[e.slot]={time:e.time,start:e.time-elapsed,end:e.time+e.seconds-elapsed,total:e.seconds};
    }else delete s.progress[e.slot];
  }
  else if(e.kind==="location"&&Number.isInteger(e.slot))s.locations[e.slot]=e.location;
  else if(e.kind==="spectator"&&Number.isInteger(e.slot))s.spectating[e.slot]=e.spectating;
  else if(e.kind==="showTimer")s.timerShown=true;
  else if(e.kind==="hudReset"){
    s.timerShown=true;
    if(e.slot!=null){
      clearXrayHealth(s,e.slot);
      delete s.statusIcons[e.slot];s.radarPositions={};delete s.lastDamage[e.slot];
      const prior=s.localVisuals[e.slot]||{};
      // CHud::ResetHUD resets night vision and flashlight, not train position.
      // CHudAmmo::Reset preserves only the crosshair-hide bit.
      s.localVisuals[e.slot]={...prior,nightVision:false,flashlight:false,battery:100,flags:(prior.flags||0)&0x40};
    }
  }
  else if(Number.isInteger(e.slot)&&e.slot>0&&["nightVisionToggle","flashlightBattery","flashlightToggle","trainPosition","hudFlags"].includes(e.kind)){
    const prior=s.localVisuals[e.slot]||{};
    const next=e.kind==="nightVisionToggle"?{nightVision:e.enabled}:e.kind==="flashlightBattery"?{battery:e.battery}:e.kind==="flashlightToggle"?{flashlight:e.enabled,battery:e.battery}:e.kind==="trainPosition"?{trainPosition:e.position}:{flags:e.flags};
    s.localVisuals[e.slot]={...prior,...next};
  }
  else if(e.kind==="statusIcon"&&e.slot!=null){
    const icons={...s.statusIcons[e.slot]};
    if(e.status===0)delete icons[e.name];else {
      if(!icons[e.name]&&Object.keys(icons).length>=4)delete icons[Object.keys(icons)[0]];
      icons[e.name]={status:e.status,color:e.color};
    }s.statusIcons[e.slot]=icons;
  }
  else if(e.kind==="damageReceived"&&e.slot!=null){
    const d=s.damageReceived[e.slot]||{health:0,armor:0};s.damageReceived[e.slot]={health:d.health+e.healthTaken,armor:d.armor+e.armorTaken};
    if(e.healthTaken>0||e.armorTaken>0)s.lastDamage[e.slot]=e;
  }
  else if(e.kind==="bombDrop"){
    if(e.planted){
      const same=s.lastPlant&&e.origin?.every((v,i)=>v===s.lastPlant.origin?.[i]);
      // Preserve the actual start through repeated HLTV state messages; do
      // not revive the resolved bomb during the post-round HUD broadcasts.
      if(same&&s.bombRoundEnd>=s.lastPlant.time&&e.time-s.bombRoundEnd<=6)return;
      if(!(same&&s.bomb?.planted)){s.lastPlant=e;s.bomb=e;}
      s.timerShown=false;
    }else s.bomb=e;
  }
  else if(e.kind==="bombPickup") s.bomb=null;
  else if(e.kind==="roundOutcome"){s.xrayHealthBaseline={};s.xrayHealthLoss={};s.radarPositions={};s.lastDamage={};s.progress={};s.bomb=null;s.bombRoundEnd=e.time;s.roundEnd=null;s.timerShown=true;if(e.result==="RESTART"){s.combat={};s.duels={};s.weaponKills={};s.damageReceived={};s.observedHealthLoss={};s.healthLossBaseline={};s.statusIcons={};s.armor={};s.activeWeapons={};s.localActiveWeapons={};s.localWeaponData={};s.localInventory={};s.ammo={};}}
  else if(e.kind==="death"){
    clearXrayHealth(s,e.victim);
    delete s.progress[e.victim];delete s.statusIcons[e.victim];delete s.radarPositions[e.victim];clearEquipment(s,e.victim);
    const empty={kills:0,deaths:0,headshots:0,teamkills:0,suicides:0};
    if(e.victim>0){const v=s.combat[e.victim]||empty;s.combat[e.victim]={...v,deaths:v.deaths+1,suicides:v.suicides+(e.killer===e.victim?1:0)};}
    if(e.killer>0&&e.killer!==e.victim){const k=s.combat[e.killer]||empty;const friendly=s.teams[e.killer]&&s.teams[e.killer]===s.teams[e.victim];s.combat[e.killer]={...k,kills:k.kills+1,headshots:k.headshots+(e.headshot?1:0),teamkills:k.teamkills+(friendly?1:0)};
      const identity=slot=>s.identities[slot]?`u${s.identities[slot]}`:`s${slot}`,a=identity(e.killer),b=identity(e.victim);s.duels[a+":"+b]=(s.duels[a+":"+b]||0)+1;
      const weapon=e.weapon||"Unknown",counts=s.weaponKills[a]||{};s.weaponKills[a]={...counts,[weapon]:(counts[weapon]||0)+1};
    }
  }

  else if (e.kind === "roundTime" && e.seconds >= 0)
    s.roundEnd = e.time + e.seconds;
}
// Only a recorded individual HP decrease between comparable observations
// starts an X-ray damage pulse.  The envelope is on replay time (not wall
// time), so pause/seek/rewind always produce the same presentation.
// Preserve the missing-HP extent throughout; fade only the red opacity.
export function xrayDamagePulses(state,players,now,roundCutoff=-Infinity){
  const pulses={};
  if(!Number.isFinite(now))return pulses;
  for(const p of players||[]){
    const hit=state?.xrayHealthLoss?.[p.slot];
    if(!hit||!Number.isFinite(hit.time)||!Number.isFinite(hit.previousTime)||hit.previousTime<roundCutoff||
       !Number.isFinite(p.health)||p.health<=0||p.health!==hit.health||p.solid===0||(p.flags&1))continue;
    const age=now-hit.time;
    if(age<0||age>=.75)continue;
    const t=Math.max(0,Math.min(1,(age-.10)/.65)),fade=1-t*t*(3-2*t);
    const missing=Math.max(0,Math.min(.99,1-hit.health/100));
    if(missing>0)pulses[p.slot]={extent:missing,opacity:fade};
  }
  return pulses;
}
// GoldSrc BombDrop's planted byte is the explicit transition from carried/dropped
// C4 to planted C4. Repeated HUD messages do not start a new countdown.
export function bombPlantMarkers(events,rounds=[]){
  let planted=false,lastPlant=null,lastEnd=-Infinity,roundIndex=0;const markers=[];
  for(const e of events){
    while(roundIndex<rounds.length&&rounds[roundIndex].time<=e.time){
      lastEnd=rounds[roundIndex++].time;planted=false;
    }
    if(e.kind==="roundOutcome"){lastEnd=e.time;planted=false;continue;}
    if(e.kind==="bombPickup"){planted=false;continue;}
    if(e.kind!=="bombDrop")continue;
    if(e.planted&&!planted&&Number.isFinite(e.time)){
      // HLTV can rebroadcast the old planted origin during the end-of-round
      // intermission, alternating it with BombPickup. These are not new plants.
      const duplicate=lastPlant&&lastEnd>=lastPlant.time&&e.time-lastEnd<=6&&e.origin?.every((v,i)=>v===lastPlant.origin?.[i]);
      if(duplicate)continue;
      lastPlant={time:e.time,origin:e.origin,postRound:e.time-lastEnd<=6};markers.push(lastPlant);
    }
    planted=!!e.planted;
  }
  return markers;
}
// Only a recorded outcome token can identify the objective/reason. Generic
// team wins need independent elimination evidence; score-only wins stay unknown.
const roundReasonByToken={
  "#Target_Bombed":"bomb-exploded","#Bomb_Defused":"bomb-defused","#Target_Saved":"time-expired",
  "#All_Hostages_Rescued":"hostages-rescued","#Hostages_Not_Rescued":"hostages-not-rescued",
  "#VIP_Escaped":"vip-escaped","#VIP_Assassinated":"vip-killed",
  "#Terrorists_Escaped":"terrorists-escaped","#CTs_PreventEscape":"escape-prevented",
  "#Terrorists_Not_Escaped":"escape-failed","#Round_Draw":"draw"
};
function roundOutcomeReason(timeline,outcome,start){
  const messages=outcome.messages||[];
  const specific=new Set(messages.flatMap(m=>roundReasonByToken[m.token]?[roundReasonByToken[m.token]]:[]));
  if(specific.size===1)return specific.values().next().value;
  if(specific.size>1||typeof timeline.peek!=="function")return "unknown";
  const generic=messages.find(m=>m.token===(outcome.result==="CT"?"#CTs_Win":outcome.result==="TERRORIST"?"#Terrorists_Win":null));
  if(!generic)return "unknown";
  const time=generic.time,opponent=outcome.result==="CT"?"TERRORIST":"CT";
  // A custom game may send the stock generic win token for any cause. Require
  // a final opposing DeathMsg near it, and every recorded opposing player dead.
  // Each member also needs a death this round or a recent explicit dead flag;
  // stale warmup/round flags on their own must not create an elimination icon.
  const at=time+.25,state=timeline.peek(at),losers=Object.entries(state.teams).filter(([,team])=>team===opponent).map(([slot])=>Number(slot));
  if(!losers.length)return "unknown";
  const deaths=timeline.deaths||[];
  const first=upper(deaths,start-1e-6),last=upper(deaths,at);
  const killed=new Set();let finalDeath=false;
  for(let i=first;i<last;i++){
    const d=deaths[i];if(!losers.includes(d.victim))continue;
    killed.add(d.victim);if(d.time>=time-1)finalDeath=true;
  }
  if(!finalDeath)return "unknown";
  const events=timeline.events,a=upper(events,time-2),b=upper(events,at),recentFlags=new Map();
  for(let i=a;i<b;i++){const e=events[i];if(e.kind==="attributes"&&losers.includes(e.slot))recentFlags.set(e.slot,e.flags);}
  const confirmed=losers.every(slot=>{
    const f=state.attrs[slot],dead=Number.isInteger(f)?(f&1)!==0:state.health[slot]===0;
    return dead&&(killed.has(slot)||(recentFlags.get(slot)&1)!==0);
  });
  return confirmed?"elimination":"unknown";
}
// Round spans use recorded outcome boundaries and score changes. In Fastcup a
// pre-match knife/warmup can emit a win without incrementing the team score;
// keep it unnumbered rather than shifting every competitive round number.
export function replayTimelineSegments(timeline,start,end){
  const restarts=timeline.events.filter(e=>e.kind==="roundOutcome"&&e.result==="RESTART").map(e=>e.time);
  let previous=start,number=0,epoch=-Infinity,scoreIndex=0,lastTotal=null;
  const scores={},segments=[],scoreEvents=timeline.events.filter(e=>e.kind==="score");
  const liveStarts=[],clockStarts=[];let priorClock=null,freeze=null;
  for(const e of timeline.events){
    if(e.kind!=="roundTime"||!Number.isFinite(e.seconds))continue;
    if(priorClock&&e.seconds>priorClock.seconds+2){
      clockStarts.push(e.time);
      if(e.seconds<=30)freeze=e.time;
      if(e.seconds>=45){liveStarts.push({time:e.time,freeze:freeze!==null&&e.time-freeze<=30?freeze:e.time});freeze=null;}
    }
    priorClock=e;
  }
  for(const outcome of timeline.rounds){
    if(outcome.time<start||outcome.time>end)continue;
    const restart=restarts.findLast(t=>t<=outcome.time);
    if(restart!==undefined&&restart>epoch){previous=Math.max(previous,restart);epoch=restart;number=0;lastTotal=null;}
    while(scoreIndex<scoreEvents.length&&scoreEvents[scoreIndex].time<=outcome.time+.1){
      const e=scoreEvents[scoreIndex++];scores[e.team]=e.score;
    }
    const total=Number.isFinite(scores.CT)&&Number.isFinite(scores.TERRORIST)?scores.CT+scores.TERRORIST:null;
    const scored=total===null||total>0&&(lastTotal===null||total>lastTotal);
    const firstStart=timeline.roundStarts.find(r=>r.time>=previous&&r.time<=outcome.time);
    let from=number===0&&firstStart?firstStart.time:previous;
    if(scored&&segments.at(-1)?.number===null){
      const live=liveStarts.findLast(r=>r.time>=previous&&r.time<=outcome.time);
      if(live)from=Math.max(from,live.freeze);
    }
    if(outcome.time<=from)continue;
    const roundNumber=scored?(total===null?number+1:total):null;
    if(roundNumber!==null)number=roundNumber;
    segments.push({start:from,end:outcome.time,number:roundNumber,result:outcome.result,reason:roundOutcomeReason(timeline,outcome,from)});
    previous=outcome.time;if(total!==null)lastTotal=total;
  }
  const restart=restarts.findLast(t=>t<=end);
  if(restart!==undefined&&restart>epoch){previous=Math.max(previous,restart);number=0;}
  const next=clockStarts.find(t=>t>previous&&t<end);
  if(segments.length&&next!==undefined)segments.push({start:number?previous:next,end,number:number+1,result:null,reason:null});
  return segments;
}
export class HudTimeline {
  constructor(events = []) {
    this.events = events.slice().sort(byTime);
    this.deaths = events.filter((e) => e.kind === "death").sort(byTime);
    this.checkpoints = [blank()];
    this.block = 256;
    // Small bounded checkpoints avoid re-scanning the full recording on rewind.
    let s = blank();
    for (let i = 0; i < this.events.length; i++) {
      apply(s, this.events[i]);
      if ((i + 1) % this.block === 0) this.checkpoints.push(clone(s));
    }
    this.state = blank();
    this.index = 0;
    this.rounds = [];
    const last = {},lastOutcome = {},messageOutcomes=[];
    for (const e of this.events) {
      if (e.kind === "roundOutcome" && e.result !== "RESTART") {
        if(typeof e.token==="string")messageOutcomes.push({time:e.time,result:e.result,token:e.token});
        if(lastOutcome[e.result]===undefined||e.time-lastOutcome[e.result]>=2)
          this.rounds.push({time:e.time,result:e.result,source:"message"});
        lastOutcome[e.result]=e.time;
      } else if (e.kind === "score") {
        if (
          last[e.team] !== undefined &&
          e.score === last[e.team] + 1 &&
          ["TERRORIST", "CT"].includes(e.team)
        )
          this.rounds.push({
            time: e.time,
            result: e.team,
            source: "team score",
          });
        last[e.team] = e.score;
      }
    }
    // Merge duplicate message/score reports within two seconds; retain actual
    // recorded outcome time rather than inventing a round start.
    this.rounds.sort(byTime);
    this.rounds = this.rounds.filter(
      (r, i, a) =>
        !a
          .slice(Math.max(0, i - 3), i)
          .some((p) => p.result === r.result && r.time - p.time < 2),
    );
    // Keep the existing round boundaries and numbering. Attach exact message
    // evidence even when a score update was the earlier retained boundary.
    for(const r of this.rounds){
      const first=upper(messageOutcomes,r.time-2),last=upper(messageOutcomes,r.time+2-1e-6);
      r.messages=messageOutcomes.slice(first,last).filter(m=>m.result===r.result);
    }
    this.roundStarts=[];
    const boundaries=[this.events[0]?.time??0,...this.rounds.map(r=>r.time),...this.events.filter(e=>e.kind==="roundOutcome"&&e.result==="RESTART").map(e=>e.time)].sort((a,b)=>a-b);
    for(let i=0;i<boundaries.length;i++){
      const a=boundaries[i],b=boundaries[i+1]??Infinity;
      const start=this.events.find(e=>e.kind==="roundTime"&&e.seconds>0&&e.time>=a&&e.time<b);
      if(start&&!this.roundStarts.some(t=>Math.abs(t.time-start.time)<2))this.roundStarts.push({time:start.time});
    }
  }
  // Read a historical state without moving the playback cursor or mutating
  // any map referenced by the currently displayed HUD/scoreboard.
  peek(now) {
    const target=upper(this.events,now),block=Math.floor(target/this.block);
    const state=clone(this.checkpoints[block]);
    for(let i=block*this.block;i<target;i++)apply(state,this.events[i]);
    return state;
  }
  at(now) {
    const target = upper(this.events, now);
    if (target < this.index || target - this.index > this.block) {
      const block = Math.floor(target / this.block);
      this.index = block * this.block;
      this.state = clone(this.checkpoints[block]);
    }
    while (this.index < target) apply(this.state, this.events[this.index++]);
    const d = upper(this.deaths, now);
    return {
      ...this.state,
      deaths: this.deaths
        .slice(Math.max(0, d - 4), d)
        .filter((e) => now - e.time < 6),
    };
  }
}
// Distinct observer key numbers, not protocol slots. First five CT players
// use 1–5, first five T players 6–0. Larger public-server rosters remain
// clickable; never remove a real player just to fit a competitive layout.
export function assignObserverKeys(rows) {
  const keys=new Map();
  for(const [team,offset] of [["CT",1],["TERRORIST",6]]){
    const members=rows.filter(p=>p.team===team).sort((a,b)=>a.slot-b.slot);
    members.forEach((p,i)=>{p.hotkey=i<5?String((offset+i)%10):null;if(p.hotkey!==null)keys.set(p.hotkey,p.slot)});
  }
  return keys;
}
export function progressAt(state,slot,now){
  const bar=state.progress?.[slot];
  if(!bar||now<bar.time||now>=bar.end||bar.total<=0)return null;
  if(state.deaths?.some(d=>d.victim===slot&&d.time>=bar.time&&d.time<=now))return null;
  return {fraction:Math.max(0,Math.min(1,(now-bar.start)/bar.total)),remaining:Math.max(0,bar.end-now),total:bar.total};
}
const equipmentNames={1:"p228",3:"scout",4:"hegrenade",5:"xm1014",6:"c4",7:"mac10",8:"aug",9:"smokegrenade",10:"elite",11:"fiveseven",12:"ump45",13:"sg550",14:"galil",15:"famas",16:"usp",17:"glock18",18:"awp",19:"mp5",20:"m249",21:"m3",22:"m4a1",23:"tmp",24:"g3sg1",25:"flashbang",26:"deagle",27:"sg552",28:"ak47",29:"knife",30:"p90"};
export function recordedInventory(mask){
  if(!Number.isInteger(mask))return null;
  return Object.entries(equipmentNames).filter(([id])=>(mask&(1<<Number(id)))!==0).map(([,name])=>name);
}
export function equipmentAt(state,slot){
  const hud=state.activeWeapons?.[slot],local=state.localActiveWeapons?.[slot];
  // The actual CurWeapon message wins at the same or a later playback time.
  // An explicitly recorded newer local active ID can supply missing state.
  const fromLocal=!!local&&(!hud||local.time>hud.time&&(local.id!==hud.weaponId||local.changedAt>hud.time));
  const weaponId=fromLocal?local.id:hud?.weaponId??null;
  const activeSource=weaponId===null?null:fromLocal?"clientdata_t":"CurWeapon";
  const candidates=weaponId>0?Object.values(state.localWeaponData?.[slot]||{}).filter(x=>x.id===weaponId):[];
  const packet=candidates.length===1?candidates[0]:null;
  const hudClip=weaponId>0&&hud?.weaponId===weaponId&&own(hud,"clip")&&(!local||local.id!==weaponId||hud.time>=local.changedAt);
  const packetClip=packet&&own(packet,"clip");
  // Never extrapolate magazine changes from firing. A newer actual incoming
  // selected clip is a fallback; a same-time/newer original HUD value wins.
  const usePacket=packetClip&&(!hudClip||packet.clipAt>hud.time);
  const clip=usePacket?packet.clip:hudClip?hud.clip:null;
  const clipSource=usePacket?"weapon_data_t":hudClip?"CurWeapon":null;
  const entry=weaponId>0?state.weaponList?.[weaponId]:null;
  const csAmmo={1:9,3:2,5:5,7:6,8:4,10:10,11:7,12:6,13:2,14:4,15:4,16:6,17:10,18:1,19:10,20:3,21:5,22:4,23:10,24:2,26:8,27:4,28:2,30:7};
  const type=entry?.ammoType??csAmmo[weaponId];
  const ammo=type!=null?state.ammo?.[slot]?.[type]??null:null;
  return {armor:state.armor?.[slot]??null,weaponId,weaponName:equipmentNames[weaponId]??null,activeSource,clip,clipSource,ammo,ammoSource:ammo===null?null:"AmmoX",inventory:recordedInventory(state.localInventory?.[slot]),reloading:typeof packet?.reloading==="boolean"?packet.reloading:null};
}
export function eventIndex(events = []) {
  const m = new Map();
  for (const e of events) {
    if (!m.has(e.slot)) m.set(e.slot, []);
    m.get(e.slot).push(e);
  }
  for (const list of m.values()) list.sort(byTime);
  return m;
}
export function latestEvent(index, slot, t) {
  const list = index.get(slot) || [],
    i = upper(list, t);
  return i > 0 ? list[i - 1] : null;
}
// HLTV commonly omits knife.sc (the firing client's viewmodel event), but
// records the original knife effect sample on the attacking entity. In CS
// both primary and secondary misses use knife_slash1/2, and both wall impacts
// use knife_hitwall1. Do not equate these shared samples with a mouse button.
export function knifeCueIndex(sounds=[]){
  const groups=new Map();
  for(const s of sounds){
    if(s.kind!=="sound"||s.static||(Number(s.flags)||0)&192||
       !Number.isInteger(s.entity)||s.entity<1||s.entity>32||!Number.isFinite(s.time))continue;
    const match=/^sound\/weapons\/knife_(hit[1-4]|stab|slash[12]|hitwall1|deploy1)\.wav$/.exec(s.path??"");
    if(!match)continue;
    const type=match[1];
    // Ordinary attack sounds use CHAN_WEAPON=1; wall and deploy use
    // CHAN_ITEM=3 (the server may transmit the wall material on 1).
    if(type==="deploy1"?s.channel!==3: type==="hitwall1"? ![1,3].includes(s.channel):s.channel!==1)continue;
    const key=s.entity+":"+s.time;
    const attack=type==="stab"?"stab":/^hit[1-4]$/.test(type)?"swing":type==="deploy1"?"deploy":"unknown";
    if(!groups.has(key))groups.set(key,{slot:s.entity,time:s.time,types:new Set(),paths:new Set()});
    const group=groups.get(key);group.types.add(attack);group.paths.add(s.path);
  }
  return eventIndex([...groups.values()].map(({slot,time,types,paths})=>{
    const swing=types.has("swing"),stab=types.has("stab");
    const attack=swing&&stab?"unknown":swing?"swing":stab?"stab":types.has("unknown")?"unknown":"deploy";
    return {slot,time,weapon:"knife",knifeAttack:attack,knifeEvidence:[...paths].sort(),source:"recordedKnifeSound",estimatedVariant:true,fire:false,muzzleFlash:false,
      variant:(Math.floor(time*1000)^slot)&1};
  }));
}
export function knifeViewEvent(cueIndex,slot,now,recorded){
  const cue=latestEvent(cueIndex,slot,now);
  // A direct knife event contains the actual sequence. Keep it even if the
  // accompanying server sample arrived one HLTV packet later. Other weapon
  // events or redeploys suppress older attacks, rather than replaying them.
  if(!cue||recorded?.time>=cue.time||
     (recorded?.weapon==="knife"&&Number.isInteger(recorded.sequence)&&cue.knifeAttack!=="deploy"&&cue.time-recorded.time<=0.12))return recorded;
  return cue;
}
const IDs = {
  p228: 1,
  scout: 3,
  hegrenade: 4,
  xm1014: 5,
  c4: 6,
  mac10: 7,
  aug: 8,
  smokegrenade: 9,
  elite: 10,
  fiveseven: 11,
  ump45: 12,
  sg550: 13,
  galil: 14,
  famas: 15,
  usp: 16,
  glock18: 17,
  awp: 18,
  mp5: 19,
  m249: 20,
  m3: 21,
  m4a1: 22,
  tmp: 23,
  g3sg1: 24,
  flashbang: 25,
  deagle: 26,
  sg552: 27,
  ak47: 28,
  knife: 29,
  p90: 30,
};
const GAP = [
  4, 8, 4, 5, 8, 9, 6, 9, 3, 8, 4, 8, 6, 5, 4, 4, 8, 8, 8, 6, 6, 8, 4, 7, 6, 8,
  8, 5, 4, 7, 7,
];
const DELTA = [
  3, 3, 3, 3, 3, 4, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 2, 3, 6, 3, 3, 4, 3,
  3, 3, 4, 3, 3,
];
const scopeAssetRoot="https://raw.githubusercontent.com/hlds-run/goldsrc-builds/web-assets-v1/stock-assets/v1/";
let scopeImage=null,scopeLoading=null;
export function decodeScopeSprite(bytes) {
  const view=new DataView(bytes);
  if(bytes.byteLength<62||view.getUint32(0,true)!==0x50534449||view.getInt32(4,true)!==2||
     view.getInt32(12,true)!==3||view.getInt32(28,true)!==1)throw Error("Unsupported scope sprite");
  const count=view.getUint16(40,true),offset=42+count*3;
  if(count!==256||offset+20>bytes.byteLength||view.getInt32(offset,true)!==0)throw Error("Invalid scope frame");
  const w=view.getInt32(offset+12,true),h=view.getInt32(offset+16,true);
  if(w<=0||h<=0||w>512||h>512||offset+20+w*h>bytes.byteLength)throw Error("Invalid scope dimensions");
  const src=new Uint8Array(bytes),rgba=new Uint8ClampedArray(w*h*4);
  for(let i=0;i<w*h;i++){
    const idx=src[offset+20+i],p=42+idx*3,d=i*4;
    rgba[d]=src[p];rgba[d+1]=src[p+1];rgba[d+2]=src[p+2];rgba[d+3]=idx===255?0:255;
  }
  return {width:w,height:h,rgba};
}
export function loadScopeSprite(manifest){
  const path="sprites/sniper_scope.spr",size=manifest?.files?.[path]?.bytes;
  if(scopeImage)return Promise.resolve(true);
  if(scopeLoading)return scopeLoading;
  if(!Number.isInteger(size)||size<=0||size>1024*1024)return Promise.resolve(false);
  scopeLoading=(async()=>{try{
    const r=await fetch(scopeAssetRoot+path);
    if(!r.ok)throw Error("Scope unavailable");
    const bytes=await r.arrayBuffer();
    if(bytes.byteLength!==size)throw Error("Scope size mismatch");
    const decoded=decodeScopeSprite(bytes);
    const image=typeof OffscreenCanvas==="function"?new OffscreenCanvas(decoded.width,decoded.height):
      Object.assign(document.createElement("canvas"),{width:decoded.width,height:decoded.height});
    image.getContext("2d").putImageData(new ImageData(decoded.rgba,decoded.width,decoded.height),0,0);
    scopeImage=image;return true;
  }catch{return false;}finally{scopeLoading=null;}})();
  return scopeLoading;
}
// Local DEM command 6 executes the client weapon event, which itself calls
// weapon_animation. Some recordings never send a separate command 7 for a
// shot, so replaying the previous recorded idle forever misses that motion.
// This is a render-only selection: the original refdef and decoded frame are
// untouched. A later/equal direct recorded animation is authoritative.
// Raw viewEntity is the original refdef value. Decoded cameraPlayer identifies
// the actual in-eye actor; explicit null means an observer/non-player camera.
// HLTV has no continuous client spectator camera. Keep the requested slot
// as the seek/share anchor, but do not place a first-person view on a dead
// or absent player's world model. Follow a recorded live teammate first.
export function resolveHltvFollow(snapshot,slot,teams={},third=false){
  const players=snapshot?.players||[];
  const wanted=slot?players.find(p=>p.slot===slot):players[0];
  if(third)return wanted;
  const alive=p=>p&&Array.isArray(p.origin)&&Array.isArray(p.angles)&&
    (Number.isFinite(p.solid)?p.solid!==0:!(p.flags&1)&&p.health!==0);
  if(alive(wanted))return wanted;
  const team=teams[slot]??wanted?.team;
  const same=team==="CT"||team==="TERRORIST"?players.find(p=>alive(p)&&(teams[p.slot]??p.team)===team):null;
  return same??players.find(alive);
}
export function recordedCameraPlayer(pov){
  if(!pov)return null;
  if(Object.hasOwn(pov,"cameraPlayer"))return Number.isInteger(pov.cameraPlayer)&&pov.cameraPlayer>0?pov.cameraPlayer:null;
  return Number.isInteger(pov.viewEntity)&&pov.viewEntity>0?pov.viewEntity:pov.slot??null;
}
export function localPredictionPose(pov,event,now){
  const original={pov,source:Number.isFinite(pov?.weaponAnimationTime)?"recordedWeaponAnimation":"recordedClientData",eventTime:null};
  if(!pov||pov.intermission||Number.isFinite(pov.health)&&pov.health<=0||
    recordedCameraPlayer(pov)!==pov.slot||
    !event||event.source!=="recordedLocalPrediction"||event.slot!==pov.slot||!Number.isFinite(now)||!Number.isFinite(event.time)||event.time>now||
    Number.isFinite(pov.weaponDeployTime)&&event.time<pov.weaponDeployTime-0.12||
    !Number.isInteger(event.sequence)||event.sequence<0||event.sequence>127||!Number.isInteger(event.body)||event.body<0||event.body>255||
    typeof event.weapon!=="string"||String(pov.viewModel??"").toLowerCase()!==`models/v_${event.weapon}.mdl`)return original;
  if(Number.isFinite(pov.weaponAnimationTime)?event.time<=pov.weaponAnimationTime:now-event.time>0.8)return original;
  return {pov:{...pov,weaponAnimation:event.sequence,weaponAnimationTime:event.time,weaponBody:event.body},source:"recordedLocalPrediction",eventTime:event.time};
}

// A client-only HUD message has no general player recipient on HLTV. Even
// on a POV DEM it can only describe the original camera, never an observer's
// newly selected target or a chase camera.
export function localVisualAt(state,meta,player,third=false){
  if(third||meta?.hltv||!player?.pov||player.slot!==meta?.localSlot)return null;
  return state.localVisuals[player.slot]||null;
}
export function nightVisionEnabled(state){
  // CHud::DrawElements returns before drawing NVG when HIDEHUD_ALL is set.
  return state?.nightVision===true&&!(state.flags&4);
}
export function localNightVisionLight(state,frame){
  if(!nightVisionEnabled(state)||!Number.isFinite(frame?.time)||!Array.isArray(frame?.pov?.origin)||frame.pov.origin.length!==3||!frame.pov.origin.every(Number.isFinite))return null;
  // The original client generates a random 750–800 radius every frame and
  // the user may adjust tint alpha. Neither setting/seed is in these messages.
  // Reconstruct only the default presentation, using a stable midpoint radius.
  return {kind:"dlight",time:frame.time,window:.1,origin:frame.pov.origin,radius:775,decay:0,color:[1,20,1],estimated:true,source:"localNightVisionPresentation"};
}
// The classic spectator view: native crosshair shape and zoom cutoff, excluding
// unknown client-only flags and RNG. No made-up clip or armour on HLTV.
export function drawClassicAim(
  canvas,
  player,
  viewSize,
  now,
  eventList = [],
  clean = false,
  scopeStyle = "vector",
  visual = null,
  respectLocalFlags = false,
  drawBelowAim = null,
  underlay = canvas,
  fixedSpread = false,
) {
  if (canvas.width !== viewSize.width) canvas.width = viewSize.width;
  if (canvas.height !== viewSize.height) canvas.height = viewSize.height;
  const aim = canvas.getContext("2d"), w = canvas.width, h = canvas.height;
  aim.clearRect(0, 0, w, h);
  if (underlay.width !== w) underlay.width = w;
  if (underlay.height !== h) underlay.height = h;
  let c = underlay.getContext("2d");
  if (underlay !== canvas) c.clearRect(0, 0, w, h);
  canvas.dataset.aim = "none";
  delete canvas.dataset.crosshairSpread;
  // Compose spectator HUD between the world-colored backdrop (including
  // night vision/scope vignette) and the actual aiming marks. No later HUD
  // layer can overwrite the reticle. The callback receives its protected
  // central rectangle in physical canvas pixels, or null when no aim exists.
  const overlays=(safeArea=null)=>{
    drawBelowAim?.(safeArea);
    // Keep the aiming marks on a separate transparent canvas. DOM chat/HUD
    // text sits between this canvas and the world overlays, including labels.
    c=aim;
  };
  const aimBox=(cx,cy,r)=>({left:cx-r,right:cx+r,top:cy-r,bottom:cy+r});
  delete canvas.dataset.scopeSprite;
  delete canvas.dataset.nightVision;
  const nightVision=nightVisionEnabled(visual);
  if(nightVision){
    c.fillStyle="rgba(50,225,50,"+110/255+")";
    c.fillRect(0,0,w,h);canvas.dataset.nightVision="recorded-toggle-default-presentation";
  }
  if (
    clean ||
    (respectLocalFlags && (visual?.flags&4)) ||
    !player ||
    player.solid === 0 ||
    (typeof player.health === "number" && player.health === 0)
  ) {
    overlays();
    return;
  }
  const fov = player.fov ?? 90,
    cx = Math.floor(w / 2),
    cy = Math.floor(h / 2);
  if (fov <= 44) {
    // Native scope_arc asset is absent from the stock catalog. Approximate the
    // original arc by a circular cutout, keeping native cross/opening geometry.
    c.fillStyle = "black";
    c.beginPath();
    c.rect(0, 0, w, h);
    c.arc(cx, cy, (h * 7) / 16, 0, Math.PI * 2);
    c.fill("evenodd");
    const scopePixel=Math.max(1,w/Math.max(1,canvas.clientWidth||w));
    overlays(aimBox(cx,cy,20*scopePixel));
    if(scopeStyle==="stock"&&scopeImage){
      const size=h*7/8;
      c.save();c.beginPath();c.arc(cx,cy,h*7/16,0,Math.PI*2);c.clip();
      c.imageSmoothingEnabled=true;c.drawImage(scopeImage,cx-size/2,cy-size/2,size,size);c.restore();
      canvas.dataset.scopeSprite="stock";
    } else {
      // Resolution-independent optic reticle: retain the original four arms,
      // graduation dots and small central red dot without stretching a 256px texture.
      const radius=h*7/16, pixel=scopePixel;
      const gap=5*pixel,line=Math.max(1,Math.round(pixel)), centerX=cx+(line%2)*.5,centerY=cy+(line%2)*.5;
      c.save();c.beginPath();c.arc(cx,cy,radius,0,Math.PI*2);c.clip();
      c.lineWidth=line;c.strokeStyle="#090909";c.lineCap="butt";
      c.beginPath();
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
        c.moveTo(centerX+dx*gap,centerY+dy*gap);c.lineTo(centerX+dx*radius,centerY+dy*radius);
      }
      c.stroke();c.fillStyle="#090909";
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])for(const t of [.18,.28,.39,.51,.65,.80,.92]){
        c.beginPath();c.arc(centerX+dx*radius*t,centerY+dy*radius*t,Math.max(1,1.7*pixel),0,Math.PI*2);c.fill();
      }
      c.fillStyle="#db2424";c.beginPath();c.arc(cx,cy,Math.max(1,1.4*pixel),0,Math.PI*2);c.fill();c.restore();
      canvas.dataset.scopeSprite="vector";
    }
    canvas.dataset.aim = "scope";
    return;
  }
  if(respectLocalFlags&&(visual?.flags&0x41)){overlays();return;}
  const short = player.weapon?.replace(/^models\/p_/, "").replace(/\.mdl$/, ""),
    id = IDs[short];
  if (!id || fov <= 54 || [3, 13, 18, 24].includes(id)) {
    overlays();
    return;
  }
  let gap = GAP[id], dist = gap, shots = 0;
  // No Spread is a replay-only display option: a stationary, full-opacity
  // reticle, not an alteration to recorded trajectories or camera angles.
  if (!fixedSpread) {
    const vel = player.velocity;
    // Only movement conditions observable in the demo; don't infer airborne flags.
    if ([1, 11, 26, 16, 17].includes(id) && player.hull === 1)
      gap = Math.trunc(gap * 0.5);
    else if (vel && [8, 14, 15, 20, 22, 27, 28, 30].includes(id) &&
      Math.hypot(vel[0], vel[1]) > (id === 30 ? 170 : 140))
      gap = Math.trunc(gap * 1.5);
    dist = gap;
    const latest = upper(eventList, now);
    // Deterministic approximation of the native recoil decay at 60 Hz.
    for (let i = latest - 1; i >= 0 && now - eventList[i].time < 0.8; i--) {
      const e = eventList[i];
      if (e.weapon === short && e.sound) {
        dist += DELTA[id] * Math.exp(-5 * (now - e.time));
        shots++;
      }
    }
  }
  dist = Math.min(15, Math.max(gap, dist));
  let len = Math.floor((dist - gap) * 0.5) + 5;
  canvas.dataset.crosshairSpread = fixedSpread ? "fixed" : "dynamic";
  // Choose the visual crosshair size from CSS viewport dimensions on
  // phones, not the higher-DPI HUD buffer. A 2x/3x phone shouldn't change
  // the native-sized crosshair simply by changing pixel density.
  const cssW=canvas.clientWidth||w,cssH=canvas.clientHeight||h;
  const compact=cssW<=700||cssW<=1000&&cssH<=480;
  const logicalW=compact?cssW:w,pixel=compact?w/Math.max(1,cssW):1;
  const base = logicalW <= 640 ? 1024 : logicalW <= 1023 ? 800 : 640;
  dist = Math.max(1, Math.round(Math.max(1,Math.floor((dist * logicalW) / base))*pixel));
  len = Math.max(2, Math.round(Math.max(2,Math.floor((len * logicalW) / base))*pixel));
  const stroke=Math.max(1,Math.round(pixel));
  const safeRadius=Math.max(12*pixel,dist+len+stroke+3*pixel);
  overlays(aimBox(cx,cy,safeRadius));
  c.fillStyle =
    (nightVision ? "rgba(250,50,50," : "rgba(50,250,50,") + Math.min(1, Math.max(0.47, 1 - shots * 0.07)) + ")";
  const offset=Math.floor(stroke/2);
  c.fillRect(cx - dist - len + stroke, cy-offset, len, stroke);
  c.fillRect(cx + dist, cy-offset, len, stroke);
  c.fillRect(cx-offset, cy - dist - len + stroke, stroke, len);
  c.fillRect(cx-offset, cy + dist, stroke, len);
  canvas.dataset.aim = "crosshair";
}

// This is a replay-only index. A planted BombDrop is authoritative; a completed
// plant's preceding stock C4 attack animation is evidence of planting, not a
// recorded progress timer. Sample only near confirmed plants, not every frame.
const stockPlayerModels=new Set(["arctic","gign","gsg9","guerilla","leet","sas","terror","urban"]);
const clamp01=x=>Math.max(0,Math.min(1,x));
export function collectPlantEvidence(events,frameAt,cache=new Map()){
  for(const p of bombPlantMarkers(events)){
    if(p.postRound||cache.has(p.time))continue;
    let slot=null,start=null,last=null;
    for(let i=1;i<=26;i++){
      const t=p.time-i*.2,f=frameAt(t);
      const candidates=(f?.players||[]).filter(a=>a.solid!==0&&a.weapon?.toLowerCase()==="models/p_c4.mdl"&&stockPlayerModels.has(String(a.model).toLowerCase())&&[61,63].includes(a.sequence)&&a.origin?.length===3&&Math.hypot(...a.origin.map((v,j)=>v-p.origin[j]))<=96);
      if(candidates.length!==1||slot!==null&&candidates[0].slot!==slot){if(start!==null||i>=4)break;continue;}
      slot=candidates[0].slot;start=t;last??=t;
    }
    cache.set(p.time,start!==null&&last-start>=1.2&&p.time-start<=4.6?{start,end:p.time,slot,source:"recorded C4 animation (estimated start)"}:null);
  }
  return [...cache.values()].filter(Boolean);
}
export function buildBombTimeline(timeline,sounds=[],animationPlants=[]){
  const events=timeline.events,plants=bombPlantMarkers(events,timeline.rounds).filter(p=>!p.postRound);
  const cues=sounds.filter(s=>s.kind==="sound"&&/\/c4_(plant|disarm|disarmed|explode1)\.wav$/i.test(s.path||"")&&Number.isFinite(s.time)).sort(byTime);
  const outcomes=events.filter(e=>e.kind==="roundOutcome");
  const phases=[],actions=[];
  const near=(s,p)=>s.origin?.length===3&&p.origin?.length===3&&Math.hypot(...s.origin.map((v,i)=>v-p.origin[i]))<180;
  const outcomeKind=e=>e.token==="#Bomb_Defused"?"defused":e.token==="#Target_Bombed"?"exploded":null;
  for(let i=0;i<plants.length;i++){
    const p=plants[i],boundary=Math.min(plants[i+1]?.time??Infinity,timeline.rounds.find(r=>r.time>=p.time)?.time??Infinity,outcomes.find(r=>r.time>=p.time)?.time??Infinity);
    const restart=outcomes.find(r=>r.time>=p.time&&r.result==="RESTART")?.time??Infinity;
    const close=cues.filter(s=>s.time>=p.time&&s.time<=Math.min(boundary+3,plants[i+1]?.time??Infinity,restart)&&near(s,p));
    const resolution=close.find(s=>/c4_(disarmed|explode1)\.wav$/i.test(s.path));
    const specific=outcomes.find(s=>s.time>=p.time&&s.time<=boundary+.4&&outcomeKind(s));
    // Some HLTV ScoreInfo/TeamScore packets precede the actual recorded explosion.
    const end=resolution?.time??specific?.time??boundary;
    const kind=resolution?(/disarmed/.test(resolution.path)?"defused":"exploded"):specific?outcomeKind(specific):null;
    const phase={...p,end,kind,slot:kind==="defused"&&resolution&&Number.isInteger(resolution.entity)&&resolution.entity>=1&&resolution.entity<=32?resolution.entity:null,
      fuse:kind==="exploded"&&Number.isFinite(end)&&end>p.time?end-p.time:null};
    phases.push(phase);
    const starts=close.filter(s=>/c4_disarm\.wav$/i.test(s.path)&&s.time<end).filter((s,j,a)=>!j||s.time-a[j-1].time>.12);
    for(let j=0;j<starts.length;j++){
      const s=starts[j],next=starts[j+1]?.time??Infinity,slot=Number.isInteger(s.entity)&&s.entity>=1&&s.entity<=32&&timeline.peek(s.time).teams[s.entity]==="CT"?s.entity:null;
      const success=kind==="defused"&&j===starts.length-1&&end-s.time>=.2&&end-s.time<=12&&(!phase.slot||!slot||phase.slot===slot);
      const actor=success?phase.slot??slot:slot;
      const death=actor?timeline.deaths.find(d=>d.victim===actor&&d.time>=s.time&&d.time<end)?.time??Infinity:Infinity;
      const confirmed=success&&death>=end;
      actions.push({kind:"defuse",start:s.time,end:confirmed?end:Math.min(end,next,death,s.time+1.25),slot:actor,confirmed,source:confirmed?"Recorded defuse start and completion":"Recorded defuse attempt; end not recorded"});
    }
  }
  const fuses=phases.map(p=>p.fuse).filter(x=>Number.isFinite(x)&&x>0);
  // A different server configuration is possible. Only reuse a fuse observed
  // in this recording when all explosions agree to demo packet precision.
  const typical=fuses.length&&Math.max(...fuses)-Math.min(...fuses)<.65?Math.round(fuses.reduce((a,b)=>a+b,0)/fuses.length):null;
  for(const p of phases)if(p.fuse===null&&typical!==null)p.estimatedFuse=typical;
  for(const a of animationPlants){if(!phases.some(p=>p.time===a.end)||timeline.peek(a.start).teams[a.slot]!=="TERRORIST")continue;actions.push({...a,kind:"plant",confirmed:true,estimated:true});}
  return {phases,actions:actions.sort((a,b)=>a.start-b.start)};
}
// The stock first-person C4 has an actual skeletal pressbutton sequence
// (#3, 101 frames at 33 FPS). HLTV transmits the third-person attack, not
// this local sequence. Use the same verified plant start as the keypad audio;
// do not restart on a camera change, render, or seek.
export function plantViewPose(index,state,snapshot,chosen,third=false){
  const original={players:snapshot.players,pov:snapshot.pov,animation:null};
  const now=snapshot.time,slot=chosen?.slot;
  if(third||!Number.isInteger(slot)||slot<1||chosen.solid===0||chosen.health===0||!Number.isFinite(now))return original;
  const recorded=chosen.pov===true,local=snapshot.pov;
  if(recorded?local?.viewModel!=="models/v_c4.mdl":chosen.weapon!=="models/p_c4.mdl")return original;
  const evidence=index.actions.findLast(a=>a.kind==="plant"&&a.slot===slot&&a.confirmed&&a.source==="recorded C4 animation (estimated start)"&&a.start<=now&&now<a.end&&a.end-a.start>=2.7&&a.end-a.start<=3.4);
  // A local progress timer can also establish a canceled attempt. Only use
  // it for the real local C4 view, never for a spectator's unrelated timer.
  const bar=recorded&&local.slot===slot&&state.teams?.[slot]==="TERRORIST"&&!state.bomb?.planted?state.progress?.[slot]:null;
  const progress=bar&&progressAt(state,slot,now);
  const timer=progress&&bar.total>=2.7&&bar.total<=3.4?{start:bar.start,end:bar.end}:null;
  const action=timer||evidence;
  if(!action||!Number.isFinite(action.start)||now<action.start||now-action.start>100/33)return original;
  const source=timer?"recordedPlantProgressAnimation":"reconstructedPlantAnimation";
  const animation={source,time:action.start,sequence:3};
  if(recorded){
    // Never override a current recorded client animation (including cancel
    // or draw). Missing timing can be recovered from actual plant evidence.
    const t=local.weaponAnimationTime,seq=local.weaponAnimation;
    if(Number.isFinite(t)&&(seq===3||t>=action.start-.12)||Number.isInteger(seq)&&seq!==0&&seq!==3)return original;
    if(Number.isFinite(local.weaponDeployTime)&&local.weaponDeployTime>action.start+.12)return original;
    return {...original,pov:{...local,weaponAnimation:3,weaponAnimationTime:action.start,weaponBody:local.weaponBody??0},animation};
  }
  const actor=snapshot.players?.find(p=>p.slot===slot);
  if(!actor||actor.weapon!=="models/p_c4.mdl"||Number.isFinite(actor.weaponDeployTime)&&actor.weaponDeployTime>action.start+.12)return original;
  const event=actor.viewEvent;
  if(event?.weapon==="c4"&&Number.isInteger(event.sequence)&&Number.isFinite(event.time)&&event.time>=action.start-.12&&event.time<=now)return original;
  const viewEvent={weapon:"c4",sequence:3,time:action.start,body:0,source,estimated:true};
  return {...original,players:snapshot.players.map(p=>p===actor?{...p,viewEvent}:p),animation};
}
export function bombDisplayAt(index,state,now,observedSlot){
  const phase=index.phases.findLast(p=>p.time<=now&&now<p.end);
  const finished=index.phases.findLast(p=>p.kind&&p.end<=now&&now-p.end<2.5);
  // BarTime and BarTime2 are exact when the demo preserves the local HUD.
  let action=null;
  for(const [key,bar] of Object.entries(state.progress||{})){
    const slot=+key,progress=progressAt(state,slot,now),team=state.teams[slot];
    if(!progress)continue;
    const kind=phase&&team==="CT"?"defuse":!phase&&team==="TERRORIST"&&((state.attrs[slot]&2)||state.statusIcons?.[slot]?.c4?.status===2||state.activeWeapons?.[slot]?.weaponId===6||state.localActiveWeapons?.[slot]?.id===6)&&!state.bomb?.planted?"plant":null;
    if(kind&&(slot===observedSlot||!action))action={kind,slot,remaining:progress.remaining,fraction:progress.fraction,source:"Recorded HUD progress",confirmed:true};
  }
  if(!action){
    const a=index.actions.findLast(a=>a.start<=now&&now<a.end);
    if(a&&(!phase&&a.kind==="plant"||phase&&a.kind==="defuse")){
      action={...a,remaining:a.confirmed?Math.max(0,a.end-now):null,fraction:a.confirmed?clamp01((now-a.start)/(a.end-a.start)):null};
    }
  }
  const fuse=phase?.fuse??phase?.estimatedFuse??null;
  const remaining=phase&&fuse!==null?Math.max(0,phase.time+fuse-now):null;
  const roundRemaining=Number.isFinite(state.roundEnd)?Math.max(0,state.roundEnd-now):null;
  return {phase,finished:phase?null:finished,action,remaining,fraction:remaining===null?null:clamp01(remaining/fuse),estimated:!!phase&&!phase.fuse&&fuse!==null,
    margin:action?.remaining!=null?(action.kind==="defuse"&&remaining!==null?remaining-action.remaining:action.kind==="plant"&&roundRemaining!==null?roundRemaining-action.remaining:null):null};
}

// A round preview uses recorded round boundaries, not the current HUD.
export function roundEventSummary(timeline,round,bombIndex={phases:[],actions:[]},includeStart=false){
  const inside=t=>Number.isFinite(t)&&(includeStart?t>=round.start:t>round.start)&&t<=round.end;
  const early=timeline.peek(round.start),later=timeline.peek(Math.min(round.end-.000001,round.start+2));
  const score=s=>({ct:Number.isInteger(s.scores.CT)&&s.scores.CT>=0?s.scores.CT:null,t:Number.isInteger(s.scores.TERRORIST)&&s.scores.TERRORIST>=0?s.scores.TERRORIST:null});
  const candidates=[score(early),score(later)];
  const exact=candidates.find(s=>s.ct!==null&&s.t!==null&&(round.number==null||s.ct+s.t===round.number-1));
  const scores=exact||{ct:null,t:null};
  // Every DeathMsg belongs to exactly one span, including the final frag at
  // the outcome timestamp. Historical team/identity state is read without
  // moving the currently viewed replay.
  const from=upper(timeline.deaths,includeStart?round.start-.000001:round.start);
  const to=upper(timeline.deaths,round.end);
  const deaths=timeline.deaths.slice(from,to);
  const rows=deaths.map(d=>{
    const state=timeline.peek(d.time);
    return {kind:"kill",time:d.time,killer:d.killer,killerName:d.killer?d.killerName||"Player "+d.killer:"World",killerTeam:state.teams[d.killer]||"UNKNOWN",victim:d.victim,victimName:d.victimName||"Player "+d.victim,victimTeam:state.teams[d.victim]||"UNKNOWN",weapon:d.weapon,headshot:!!d.headshot};
  });
  const actor=(slot,time)=>{
    if(!slot)return null;
    const state=timeline.peek(time),id=state.identities[slot];
    // Use a recorded name from this round only and reject slot reuse.
    const found=deaths.find(d=>{
      if(d.killer!==slot&&d.victim!==slot)return false;
      const other=timeline.peek(d.time).identities[slot];
      return id!=null&&other===id;
    });
    return {name:found?(found.killer===slot?found.killerName:found.victimName)||"Player "+slot:"Player "+slot,team:state.teams[slot]||"UNKNOWN"};
  };
  for(const p of bombIndex.phases||[]){
    if(!inside(p.time))continue;
    const plant=(bombIndex.actions||[]).find(a=>a.kind==="plant"&&a.end===p.time);
    rows.push({kind:"plant",time:p.time,actor:actor(plant?.slot,p.time),label:"Bomb planted"});
    for(const a of bombIndex.actions||[]){
      if(a.kind!=="defuse"||a.start<p.time||a.start>=p.end)continue;
      rows.push({kind:"defuse-attempt",time:a.start,actor:actor(a.slot,a.start),label:a.confirmed?"Defuse started":"Defuse attempt"});
    }
    // A recorded explosion may follow the earlier TeamScore boundary by
    // a packet or two. Associate it with the planting round, not the next.
    if(p.kind&&Number.isFinite(p.end))rows.push({kind:p.kind,time:p.end,actor:actor(p.slot,p.end),label:p.kind==="defused"?"Bomb defused":"Bomb exploded"});
  }
  rows.sort((a,b)=>a.time-b.time);
  return {round,scores,rows,kills:deaths.length};
}
