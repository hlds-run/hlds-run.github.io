// Presentation-only observer pose; never mutates the recorded replay state.
// GoldSrc: X forward, Y left, Z up; pitch down, yaw left, roll in degrees.
const keys=new Set(['KeyW','KeyA','KeyS','KeyD','KeyQ','KeyE','ShiftLeft','ShiftRight']);
const vec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const wrap=v=>((v+180)%360+360)%360-180;
const deg=Math.PI/180;
export function seedFreeCamera(rendered,target){
  // The actual displayed pose includes the engine's corrected first-person
  // pitch, eye height, and chase view. Prefer that over packet model angles.
  if(vec(rendered?.origin)&&vec(rendered?.angles))return {origin:[...rendered.origin],angles:[clamp(wrap(rendered.angles[0]),-89,89),wrap(rendered.angles[1]),0],fov:90,source:'freeCamera'};
  if(!vec(target?.origin)||!vec(target?.angles))return null;
  const [p,y]=target.angles;
  const origin=[...target.origin];if(!target.pov)origin[2]+=target.hull===1?12:17;
  return {origin,angles:[clamp(target.pov?wrap(p):-3*wrap(p),-89,89),wrap(y),0],fov:90,source:'freeCamera'};
}
export function moveFreeCamera(pose,held,dt){
  if(!pose||!Number.isFinite(dt)||dt<=0)return pose;
  const forward=(held.has('KeyW')?1:0)-(held.has('KeyS')?1:0);
  const right=(held.has('KeyD')?1:0)-(held.has('KeyA')?1:0);
  const up=(held.has('KeyE')?1:0)-(held.has('KeyQ')?1:0);
  if(!forward&&!right&&!up)return pose;
  const p=pose.angles[0]*deg,y=pose.angles[1]*deg,cp=Math.cos(p),sp=Math.sin(p),cy=Math.cos(y),sy=Math.sin(y);
  const delta=[cp*cy*forward+sy*right,cp*sy*forward-cy*right,-sp*forward+up],len=Math.hypot(...delta);
  if(len<1e-8)return pose;
  const speed=320*(held.has('ShiftLeft')||held.has('ShiftRight')?2.5:1);
  // Limit large elapsed gaps (browser went idle) instead of teleporting.
  const scale=speed*Math.min(.05,dt)/Math.max(1,len);
  return {...pose,origin:pose.origin.map((o,i)=>clamp(o+delta[i]*scale,-32768,32768))};
}
export function lookFreeCamera(pose,dx,dy){
  if(!pose||!Number.isFinite(dx)||!Number.isFinite(dy))return pose;
  return {...pose,angles:[clamp(pose.angles[0]+dy*.22,-89,89),wrap(pose.angles[1]-dx*.22),0]};
}
export function createFreeCamera(surface,pad,onChange=()=>{},blocked=()=>false){
  let current=null,animation=null,last=null,drag=null;
  const held=new Set(),touchKeys=new Map();
  const active=()=>current!==null;
  const inputs=()=>new Set([...held,...touchKeys.values()]);
  function cancelInputs(){
    held.clear();touchKeys.clear();pad?.querySelectorAll('[data-fly-key]').forEach(e=>e.removeAttribute('data-held'));
    if(drag){try{if(drag.target.hasPointerCapture?.(drag.id))drag.target.releasePointerCapture(drag.id);}catch{} drag=null;}
    if(animation!==null)cancelAnimationFrame(animation);animation=null;last=null;
  }
  function tick(now){
    animation=null;
    if(!active()||blocked()){cancelInputs();return;}
    const input=inputs();if(![...input].some(k=>!k.startsWith('Shift'))){last=null;return;}
    const dt=last===null?1/60:(now-last)/1000;last=now;
    const next=moveFreeCamera(current,input,dt);
    if(next!==current){current=next;onChange();}
    animation=requestAnimationFrame(tick);
  }
  function wake(){if(animation===null)animation=requestAnimationFrame(tick);}
  function keyDown(e){
    if(!active()||blocked()||!keys.has(e.code)||e.ctrlKey||e.altKey||e.metaKey||e.target?.matches?.('input,textarea,select,[contenteditable=true]'))return false;
    e.preventDefault();held.add(e.code);wake();return true;
  }
  function keyUp(e){held.delete(e.code);}
  window.addEventListener('blur',cancelInputs);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelInputs();});
  surface.addEventListener('pointerdown',e=>{
    if(!active()||blocked()||e.target.id!=='canvas3d'||drag||!(e.button===0||e.button===2))return;
    e.preventDefault();drag={id:e.pointerId,x:e.clientX,y:e.clientY,target:e.target};
    try{e.target.setPointerCapture(e.pointerId);}catch{}
  });
  surface.addEventListener('pointermove',e=>{
    if(!active()||!drag||drag.id!==e.pointerId)return;
    if(blocked()){cancelInputs();return;}
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;
    if(dx||dy){current=lookFreeCamera(current,dx,dy);onChange();}
  });
  function releaseDrag(e){if(drag?.id===e.pointerId)drag=null;}
  for(const name of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(name,releaseDrag);
  surface.addEventListener('contextmenu',e=>{if(active()&&e.target.id==='canvas3d')e.preventDefault();});
  pad?.addEventListener('pointerdown',e=>{
    const button=e.target.closest?.('[data-fly-key]');
    if(!active()||blocked()||!button||!keys.has(button.dataset.flyKey))return;
    e.preventDefault();touchKeys.set(e.pointerId,button.dataset.flyKey);button.dataset.held='true';
    try{button.setPointerCapture(e.pointerId);}catch{}
    wake();
  });
  function releasePad(e){
    const key=touchKeys.get(e.pointerId);if(!key)return;
    touchKeys.delete(e.pointerId);
    if(![...touchKeys.values()].includes(key))pad.querySelector('[data-fly-key="'+key+'"]')?.removeAttribute('data-held');
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])pad?.addEventListener(name,releasePad);
  return {get active(){return active();},pose(){return current?{...current,origin:[...current.origin],angles:[...current.angles]}:null;},start(rendered,target){cancelInputs();current=seedFreeCamera(rendered,target);return active();},stop(){cancelInputs();current=null;},cancelInputs,keyDown,keyUp};
}
