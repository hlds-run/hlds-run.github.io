// Presentation-only perspective magnification. Neither the recorded FOV,
// replay clock, nor player input is changed. The renderer projects the same
// world camera through a smaller FOV; HUD/optic state remains recorded.
export const VIEWPORT_ZOOM_MAX=6;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function viewportZoomFactor(value){return Number.isFinite(value)?clamp(value,1,VIEWPORT_ZOOM_MAX):1;}
export function viewportWheelTarget(target,deltaY,deltaMode=0,height=480,pinch=false){
 if(!Number.isFinite(deltaY)||deltaY===0)return viewportZoomFactor(target);
 const px=clamp(deltaY*(deltaMode===1?16:deltaMode===2?Math.max(1,Math.min(600,height)):1),-480,480);
 return viewportZoomFactor(target*Math.exp(-px*(pinch ? .006 : .0025)));
}
export function createViewportZoom(surface,controls,onChange=()=>{},enabled=()=>true){
 const decrease=controls.querySelector('[data-zoom-decrease]'),resetButton=controls.querySelector('[data-zoom-reset]'),increase=controls.querySelector('[data-zoom-increase]');
 let current=1,target=1,raf=null,last=null;
 function sync(){
  const active=current>1.001||target>1.001;
  surface.dataset.viewportZoom=current.toFixed(5);
  surface.dataset.viewportZoomTarget=target.toFixed(5);
  controls.dataset.active=String(active);
  const text=(Math.round(current*10)/10).toFixed(current<1.05?0:1).replace(/\.0$/,'')+'×';
  if(resetButton.textContent!==text)resetButton.textContent=text;
  const label='Observer zoom '+text+' · reset to 1×';
  if(resetButton.getAttribute('aria-label')!==label)resetButton.setAttribute('aria-label',label);
  const min=target<=1.00001,max=target>=VIEWPORT_ZOOM_MAX-.00001;
  if(decrease.disabled!==min)decrease.disabled=min;
  if(increase.disabled!==max)increase.disabled=max;
  if(resetButton.disabled!==!active)resetButton.disabled=!active;
 }
 function stopAnimation(){
  if(raf!==null)cancelAnimationFrame(raf);
  raf=null;last=null;
 }
 function setNow(value){
  const next=viewportZoomFactor(value),changed=next!==current;
  current=next;sync();
  if(changed)onChange();
 }
 function step(now){
  raf=null;
  const dt=last===null?1/60:clamp((now-last)/1000,1/120,.06);
  last=now;
  const remaining=Math.log(target/current);
  if(Math.abs(remaining)<.003){setNow(target);last=null;return;}
  setNow(current*Math.exp(remaining*(1-Math.exp(-dt/.055))));
  raf=requestAnimationFrame(step);
 }
 function setTarget(value,animate=true){
  if(!Number.isFinite(value))return;
  target=viewportZoomFactor(value);sync();
  if(!animate){stopAnimation();setNow(target);return;}
  if(raf===null&&Math.abs(target-current)>.00001)raf=requestAnimationFrame(step);
 }
 function reset(animate=true){setTarget(1,animate);}
 function overWorld(event){return enabled()&&event.target?.id==='canvas3d';}
 surface.addEventListener('wheel',e=>{
  // The actual 3D canvas is the only gesture target. Do not steal radar,
  // settings, text controls, timeline scrolling or touch movement controls.
  if(!overWorld(e)||!Number.isFinite(e.deltaY)||e.deltaY===0)return;
  e.preventDefault();
  setTarget(viewportWheelTarget(target,e.deltaY,e.deltaMode,surface.clientHeight,e.ctrlKey));
 },{passive:false});
 surface.addEventListener('dblclick',e=>{
  if(!overWorld(e)||target===1&&current===1)return;
  e.preventDefault();reset();
 });
 decrease.addEventListener('click',()=>{if(enabled())setTarget(target/1.35);});
 increase.addEventListener('click',()=>{if(enabled())setTarget(target*1.35);});
 resetButton.addEventListener('click',()=>{if(enabled())reset();});
 sync();
 return {factor:()=>current,reset,finish:()=>setTarget(target,false)};
}
