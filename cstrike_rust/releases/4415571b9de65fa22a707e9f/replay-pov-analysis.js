import {recordedCameraPlayer} from './replay-hud.js';
// These are game action bits, not physical keys or a recorder's binds.
const ACTIONS=['Attack','Jump','Duck','Forward','Back','Use','Cancel','Turn left','Turn right','Move left','Move right','Attack 2','Run','Reload','Alt 1','Score'];
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)?v:null;
const number=v=>Number.isFinite(v)?v:null;
export function povAnalysisState(meta,frame,chosen,third=false,state=null){
 const p=frame?.pov,recorder=meta?.localSlot;
 const own=meta?.hltv===false&&Number.isInteger(recorder)&&chosen?.slot===recorder&&chosen.pov&&p?.slot===recorder&&recordedCameraPlayer(p)===recorder&&!third&&!p.spectator&&!p.intermission&&p.health>0&&(p.observerMode==null||p.observerMode===0);
 if(!own)return {source:'unavailable',reason:'Input belongs to the POV author; it is unavailable for this camera.'};
 const cmd=p.usercmd,mask=Number.isInteger(cmd?.buttons)&&cmd.buttons>=0&&cmd.buttons<=65535?cmd.buttons:null;
 const velocity=vector(p.simulationVelocity),origin=vector(p.simulationOrigin),angles=vector(p.angles),cmdAngles=vector(cmd?.angles),punch=vector(p.refdefPunch);
 const hit=state?.lastDamage?.[recorder],age=frame.time-hit?.time;
 let lastHit=null;
 if(Number.isFinite(age)&&age>=0&&age<4&&hit&&(hit.healthTaken>0||hit.armorTaken>0)){
  const source=vector(hit.origin);let bearing=null;
  if(source&&origin&&angles&&source.some(v=>v!==0)){
   const dx=source[0]-origin[0],dy=source[1]-origin[1];if(Math.hypot(dx,dy)>1)bearing=((Math.atan2(dy,dx)*180/Math.PI-angles[1]+540)%360+360)%360-180;
  }
  lastHit={health:hit.healthTaken,armor:hit.armorTaken,bearing,origin:source,age};
 }
 return {source:'recorded',sampleTime:number(frame.sampleTime),mask,actions:mask===null?null:ACTIONS.filter((_,i)=>mask&(1<<i)),movement:vector(cmd?.movement),commandMs:number(cmd?.msec),impulse:number(cmd?.impulse),weaponSelect:number(cmd?.weaponSelect),
  speed:velocity?Math.hypot(velocity[0],velocity[1]):null,vertical:velocity?velocity[2]:null,ground:p.onGround===1?'Ground':p.onGround===0?'Air':null,water:number(p.waterlevel),angles,cmdAngles,fov:number(p.fov),punch,weapon:p.viewModel?.match(/^models\/v_([a-z0-9_]+)\.mdl$/i)?.[1]?.toUpperCase()??null,sequence:Number.isInteger(p.weaponAnimation)&&p.weaponAnimation>=0?p.weaponAnimation:null,lastHit};
}
const fmt=(n,d=0)=>Number.isFinite(n)?n.toFixed(d):'—';
const signed=(n,d=0)=>Number.isFinite(n)?(n>0?'+':'')+n.toFixed(d):'—';
const pair=a=>a?`${fmt(a[0],1)}° / ${fmt(a[1],1)}°`:'—';
export function createPovAnalysis(){
 const badges=[...document.querySelectorAll('[data-demo-type-badge]')],viewer=document.querySelector('#viewer'),panel=document.querySelector('#povAnalysis'),rows=Object.fromEntries([...panel.querySelectorAll('[data-pov-value]')].map(e=>[e.dataset.povValue,e]));
 const setting=document.querySelector('#povAnalysisSetting'),checkbox=document.querySelector('#povAnalysisToggle');
 const compactLandscape=matchMedia("(orientation:landscape) and (max-width:1000px) and (max-height:480px)");
 let enabled=false,latest=null;
 const put=(key,value)=>{const e=rows[key];if(e&&e.textContent!==value)e.textContent=value;};
 function setType(meta){
  setting.hidden=meta?.hltv!==false;checkbox.checked=enabled&&meta?.hltv===false;
  for(const badge of badges){const mode=meta?(meta.hltv?'HLTV':'POV'):'';badge.hidden=!mode;badge.disabled=false;badge.dataset.mode=mode;badge.textContent=mode;badge.removeAttribute('title');badge.setAttribute('aria-label',mode==='POV'?'POV recording · toggle POV analysis (I); focus for recording details':mode==='HLTV'?'HLTV recording · recording details':'');if(mode==='POV')badge.setAttribute('aria-pressed',String(enabled));else badge.removeAttribute('aria-pressed');}
 }
 function draw(){
  if(!latest?.[0]||latest[0].hltv||!enabled||viewer.dataset.hudMode==='clean'){panel.hidden=true;return;}
  panel.hidden=false;const card=document.querySelector('#observedPlayer'),field=viewer.querySelector('.field'),compactFloat=compactLandscape.matches&&viewer.matches(':fullscreen,.immersive'),dock=compactLandscape.matches&&!compactFloat,inside=!dock&&!compactFloat&&card&&!card.hidden&&viewer.dataset.hudMode!=='classic';const parent=dock?viewer.querySelector('.controls'):inside?card:field;if(parent&&panel.parentElement!==parent)parent.append(panel);panel.classList.toggle('in-observed-card',!!inside);panel.classList.toggle('in-controls',dock);panel.classList.toggle('compact-float',compactFloat);
  const v=povAnalysisState(...latest);panel.dataset.source=v.source;
  if(v.source!=='recorded'){put('status',v.reason);delete panel.dataset.mask;delete panel.dataset.speed;delete panel.dataset.commandMs;return;}
  put('status','Recorded client input');
  put('actions',v.actions===null?'Not recorded':(v.actions.join(' · ')||'None'));
  put('mask',v.mask===null?'—':'0x'+v.mask.toString(16).padStart(4,'0').toUpperCase());
  put('speed',`${fmt(v.speed)} u/s`);put('vertical',`${signed(v.vertical)} u/s`);put('ground',`${v.ground??'—'}${v.water>0?' · Water '+v.water:''}`);
  put('movement',v.movement?v.movement.map(x=>signed(x)).join(' / '):'—');put('command',`${fmt(v.commandMs)} ms`);
  put('inputAngles',pair(v.cmdAngles));put('camera',pair(v.angles));put('fov',Number.isFinite(v.fov)?`${fmt(v.fov,1)}°`:'—');
  put('punch',v.punch?`${signed(v.punch[0],1)}° / ${signed(v.punch[1],1)}°`:'—');
  put('weapon',v.weapon?`${v.weapon} · Seq ${v.sequence??'—'}`:'—');put('selection',`${v.impulse??'—'} / ${v.weaponSelect??'—'}`);
  put('hit',v.lastHit?`−${v.lastHit.health} HP · −${v.lastHit.armor} AP${v.lastHit.bearing===null?'':` · ${signed(v.lastHit.bearing)}°`} · ${fmt(v.lastHit.age,1)}s ago`:'—');
  panel.dataset.mask=v.mask??'';panel.dataset.speed=v.speed??'';panel.dataset.commandMs=v.commandMs??'';
 }
 function toggle(){if(!latest?.[0]||latest[0].hltv)return false;enabled=!enabled;setType(latest[0]);draw();return enabled;}
 for(const badge of badges)badge.addEventListener('click',toggle);
 checkbox.addEventListener('change',()=>{if(checkbox.checked!==enabled)toggle();});
 compactLandscape.addEventListener('change',draw);
 return {toggle,update(meta,frame,chosen,third=false,state=null){if(!meta||meta.hltv)enabled=false;const changed=latest?.[0]?.hltv!==meta?.hltv||Boolean(latest?.[0])!==Boolean(meta);latest=[meta,frame,chosen,third,state];if(changed)setType(meta);draw();},refreshLayout:draw,setType};
}
