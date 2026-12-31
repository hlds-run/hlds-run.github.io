// Standalone 2D observer camera. All coordinates are CSS pixels or map world
// units; actor symbols and overlays are never scaled with the map geometry.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const finitePoint=p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(Number.isFinite);
export const MAP_ZOOM_MAX=12;
export class MapViewport {
 constructor(){this.reset();}
 reset(){this.zoom=1;this.center=null;this.follow=false;this.base=null;this.width=0;this.height=0;}
 sync(base,width,height,player){
  this.base=base;this.width=width;this.height=height;
  if(!base||!width||!height)return null;
  if(this.follow&&finitePoint(player))this.center=player.slice(0,2);
  if(!this.center&&this.zoom===1)return base;
  return p=>this.project(p);
 }
 get scale(){return this.base?this.base.scale*this.zoom:0;}
 currentCenter(){return this.center||this.base?.center;}
 project(p){const [x,y]=this.currentCenter();return [this.width/2+(p[0]-x)*this.scale,this.height/2-(p[1]-y)*this.scale];}
 world(x,y){const [cx,cy]=this.currentCenter();return [cx+(x-this.width/2)/this.scale,cy-(y-this.height/2)/this.scale];}
 followPlayer(value){
  this.follow=!!value;
  if(this.follow&&this.zoom===1)this.zoom=2;
 }
 fit(){this.center=null;this.zoom=1;this.follow=false;}
 zoomAt(factor,x,y){
  if(!this.base||!Number.isFinite(factor)||factor<=0)return false;
  const next=clamp(this.zoom*factor,1,MAP_ZOOM_MAX);if(next===this.zoom)return false;
  const anchor=this.world(x,y);this.follow=false;this.zoom=next;
  this.center=[anchor[0]-(x-this.width/2)/this.scale,anchor[1]+(y-this.height/2)/this.scale];
  return true;
 }
 pan(dx,dy){
  if(!this.base||!Number.isFinite(dx)||!Number.isFinite(dy)||!this.scale||(!dx&&!dy))return false;
  const [cx,cy]=this.currentCenter();this.follow=false;
  this.center=[cx-dx/this.scale,cy+dy/this.scale];return true;
 }
}
export function attachMapViewport(canvas,controls,{enabled,onChange,onSelect,hitPlayer}){
 const camera=new MapViewport(),follow=controls.querySelector('[data-map-follow]'),reset=controls.querySelector('[data-map-fit]'),plus=controls.querySelector('[data-map-plus]'),minus=controls.querySelector('[data-map-minus]');
 let pointers=new Map(),gesture=null,dragged=false,raf=null,safariScale=null;
 const position=e=>{const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.clientWidth/r.width,(e.clientY-r.top)*canvas.clientHeight/r.height];};
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
 const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
 function sync(){
  follow.checked=camera.follow;reset.textContent=camera.zoom.toFixed(camera.zoom===1?0:1).replace(/\.0$/,'')+'×';
  reset.disabled=camera.zoom===1&&!camera.center&&!camera.follow;
  plus.disabled=camera.zoom>=MAP_ZOOM_MAX;minus.disabled=camera.zoom<=1;
  controls.dataset.active=String(camera.zoom!==1||!!camera.center||camera.follow);
 }
 function change(){sync();if(raf===null)raf=requestAnimationFrame(()=>{raf=null;onChange();});}
 function resetInputs(){pointers.clear();gesture=null;dragged=false;safariScale=null;delete canvas.dataset.dragging;}
 function zoom(factor,p){if(camera.zoomAt(factor,...p))change();}
 canvas.addEventListener('wheel',e=>{
  if(!enabled()||!camera.base||!Number.isFinite(e.deltaY)||e.deltaY===0)return;
  e.preventDefault();const dy=clamp(e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?Math.min(canvas.clientHeight,600):1),-480,480);
  zoom(Math.exp(-dy*(e.ctrlKey?.006:.0025)),position(e));
 },{passive:false});
 canvas.addEventListener('pointerdown',e=>{
  if(!enabled()||!camera.base||e.button!==0||pointers.size>=2)return;
  const p=position(e);pointers.set(e.pointerId,p);
  if(pointers.size===1){gesture={first:p,last:p};dragged=false;}else{gesture=null;dragged=true;canvas.dataset.dragging='true';}
  canvas.setPointerCapture(e.pointerId);e.preventDefault();
 });
 canvas.addEventListener('pointermove',e=>{
  if(!enabled()||!pointers.has(e.pointerId))return;
  const previous=[...pointers.values()];const p=position(e);pointers.set(e.pointerId,p);
  if(pointers.size===2){
   const next=[...pointers.values()],a=midpoint(...previous),b=midpoint(...next),old=distance(...previous),now=distance(...next);
   if(old>2&&now>2)camera.zoomAt(now/old,...a);
   camera.pan(b[0]-a[0],b[1]-a[1]);change();
  }else if(gesture){
   if(!dragged&&distance(p,gesture.first)<4)return;
   dragged=true;canvas.dataset.dragging='true';camera.pan(p[0]-gesture.last[0],p[1]-gesture.last[1]);gesture.last=p;change();
  }
 });
 function end(e,cancel=false){
  if(!pointers.has(e.pointerId))return;
  const click=!cancel&&!dragged&&pointers.size===1&&gesture&&distance(position(e),gesture.first)<4;
  pointers.delete(e.pointerId);
  if(pointers.size===1){const p=[...pointers.values()][0];gesture={first:p,last:p};dragged=true;}
  else resetInputs();
  if(click&&enabled()){const slot=hitPlayer(e.clientX,e.clientY);if(slot!=null)onSelect(slot);}
 }
 canvas.addEventListener('pointerup',e=>end(e));canvas.addEventListener('pointercancel',e=>end(e,true));canvas.addEventListener('lostpointercapture',e=>end(e,true));
 // Safari exposes genuine trackpad pinch as GestureEvent instead of ctrl-wheel.
 canvas.addEventListener('gesturestart',e=>{if(enabled()&&camera.base){e.preventDefault();safariScale=1;}},{passive:false});
 canvas.addEventListener('gesturechange',e=>{if(safariScale!==null&&enabled()&&Number.isFinite(e.scale)&&e.scale>0){e.preventDefault();zoom(e.scale/safariScale,position(e));safariScale=e.scale;}},{passive:false});
 canvas.addEventListener('gestureend',e=>{if(safariScale!==null)e.preventDefault();safariScale=null;},{passive:false});
 canvas.addEventListener('dblclick',e=>{if(enabled()){e.preventDefault();camera.fit();change();}});
 follow.onchange=()=>{camera.followPlayer(follow.checked);change();};
 reset.onclick=()=>{camera.fit();change();};
 plus.onclick=()=>zoom(1.35,[camera.width/2,camera.height/2]);
 minus.onclick=()=>zoom(1/1.35,[camera.width/2,camera.height/2]);
 sync();
 return {camera,sync,reset(){resetInputs();camera.reset();sync();if(raf!==null){cancelAnimationFrame(raf);raf=null;}},cancel:resetInputs};
}
