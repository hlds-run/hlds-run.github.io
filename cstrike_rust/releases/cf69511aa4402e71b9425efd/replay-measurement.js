// Offline static BSP world-surface measurements, in GoldSrc world units.
// No screen-space approximation, moving brush or player collisions.
import {angleBasis} from "./replay-aim-history.js";
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const add=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=v=>{const n=Math.hypot(...v);return n>1e-8?v.map(x=>x/n):null;};
const maxRange=65536;
const inside=(face,p)=> {
 let pos=false,neg=false;
 for(let i=0;i<face.vertices.length;i++){const a=face.vertices[i],b=face.vertices[(i+1)%face.vertices.length],s=dot(cross(sub(b,a),sub(p,a)),face.normal);if(s>.02)pos=true;if(s<-.02)neg=true;if(pos&&neg)return false;}
 return true;
};
export function createMeasurementWorld(bytes){
 const d=bytes instanceof ArrayBuffer?new DataView(bytes):ArrayBuffer.isView(bytes)?new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength):null;
 if(!d||d.byteLength<124||d.getInt32(0,true)!==30)throw Error("Expected BSP v30");
 const lump=(i,size)=>{const o=d.getInt32(4+i*8,true),l=d.getInt32(8+i*8,true);if(o<124||l<0||o+l>d.byteLength||l%size)throw Error("Invalid BSP geometry");return {o,l,n:l/size};};
 const planes=lump(1,20),textures=lump(2,1),verts=lump(3,12),texinfo=lump(6,40),faces=lump(7,20),edges=lump(12,4),surf=lump(13,4),models=lump(14,64);
 const xyz=o=>[d.getFloat32(o,true),d.getFloat32(o+4,true),d.getFloat32(o+8,true)];
 if(!models.n||textures.l<4)throw Error("Missing BSP world");
 const start=d.getInt32(models.o+56,true),count=d.getInt32(models.o+60,true);
 if(start<0||count<0||count>100000||start+count>faces.n)throw Error("Invalid BSP world faces");
 const textureCount=d.getInt32(textures.o,true);
 if(textureCount<0||textureCount>65536||4+textureCount*4>textures.l)throw Error("Invalid BSP textures");
 const skip=i=>{if(i<0||i>=texinfo.n)return true;const id=d.getInt32(texinfo.o+i*40+32,true);if(id<0||id>=textureCount)return true;const off=d.getInt32(textures.o+4+id*4,true);if(off<0)return false;if(off+16>textures.l)return true;let name="";for(let j=0;j<16;j++){const v=d.getUint8(textures.o+off+j);if(!v)break;name+=String.fromCharCode(v);}return /^(sky|clip|origin|hint|skip|aaatrigger|null|nodraw)$/i.test(name);};
 const world=[];
 for(let i=start;i<start+count;i++){
  const o=faces.o+i*20,pi=d.getUint16(o,true),side=d.getUint16(o+2,true),first=d.getInt32(o+4,true),n=d.getUint16(o+8,true),ti=d.getUint16(o+10,true);
  if(pi>=planes.n||first<0||n<3||n>512||first+n>surf.n||skip(ti))continue;
  const normal=unit(xyz(planes.o+pi*20));if(!normal)continue;if(side)for(let k=0;k<3;k++)normal[k]*=-1;
  const vertices=[];for(let j=0;j<n;j++){const e=d.getInt32(surf.o+(first+j)*4,true),ei=Math.abs(e);if(ei>=edges.n)break;const vi=d.getUint16(edges.o+ei*4+(e<0?2:0),true);if(vi>=verts.n)break;const v=xyz(verts.o+vi*12);if(!vec(v))break;vertices.push(v);}
  if(vertices.length!==n)continue;
  const dist=dot(normal,vertices[0]);world.push({id:i,normal,dist,vertices});
 }
 function ray(origin,direction,limit=maxRange){
  const dir=vec(direction)?unit(direction):null;if(!vec(origin)||!dir||!Number.isFinite(limit)||limit<=0)return null;
  let best=null,near=Math.min(limit,maxRange);
  for(const f of world){const den=dot(dir,f.normal);if(Math.abs(den)<1e-7)continue;const t=(f.dist-dot(origin,f.normal))/den;if(t<.001||t>near)continue;const p=add(origin,dir,t);if(!inside(f,p))continue;near=t;best={point:p,normal:f.normal,face:f.id,distance:t};}
  return best;
 }
 function perpendicular(a,hit){
  if(!vec(a)||!vec(hit?.point)||!vec(hit?.normal))return null;
  const normal=unit(hit.normal);if(!normal)return null;const offset=dot(sub(hit.point,a),normal),distance=Math.abs(offset);
  if(distance<.005)return null;
  const direction=normal.map(v=>v*Math.sign(offset)),foot=add(a,direction,distance);
  const target=ray(add(a,direction,.005),direction,distance+.025);
  // A finite wall is required: do not report the distance to an infinite
  // extension of a selected plane, or through an intervening surface.
  if(!target||Math.hypot(...sub(target.point,foot))>.05||Math.abs(dot(target.normal,normal))<.9999)return null;
  return {...target,point:foot,distance};
 }
 return {ray,perpendicular,faceCount:world.length};
}
export function cameraRay(camera,x,y,w,h){
 if(!vec(camera?.origin)||!vec(camera?.angles)||!(w>0&&h>0)||!Number.isFinite(x)||!Number.isFinite(y))return null;
 const fov=camera.projectionFov??camera.fov;if(!(fov>0&&fov<=179))return null;
 const b=angleBasis(camera.angles),aspect=w/h,tan=Math.tan(fov*Math.PI/360)*(aspect>1.5?aspect*.75:1);
 return unit(add(add(b.forward,b.right,(2*x/w-1)*tan),b.up,(1-2*y/h)*tan/aspect));
}
export function measurementProject(p,camera,w,h){
 if(!vec(p)||!vec(camera?.origin)||!vec(camera?.angles)||!(w>0&&h>0))return null;
 const fov=camera.projectionFov??camera.fov;if(!(fov>0&&fov<=179))return null;
 const b=angleBasis(camera.angles),v=sub(p,camera.origin),z=dot(v,b.forward),aspect=w/h,tan=Math.tan(fov*Math.PI/360)*(aspect>1.5?aspect*.75:1);if(z<1)return null;
 return [w*(.5+.5*dot(v,b.right)/z/tan),h*(.5-.5*dot(v,b.up)/z/(tan/aspect))];
}
export function measurementDistance(a,b){if(!vec(a)||!vec(b))return null;const d=sub(b,a);return {distance:Math.hypot(...d),horizontal:Math.hypot(d[0],d[1]),vertical:d[2]};}
export function createMapMeasurement(root,{surface,panel,canvas,getCamera,available,onChange,onOpen}){
 let bytes=null,world=null,confirmed=false,active=false,mode="points",a=null,b=null,pointer=null;
 const button=document.createElement("button");button.type="button";button.id="measureMapOpen";button.textContent="Measure map";root.append(button);
 const hint=document.createElement("small");hint.textContent="Pick static world surfaces in Free camera. Distances are GoldSrc units; moving brushes are excluded.";root.append(hint);
 const status=panel.querySelector("[data-measure-status]"),result=panel.querySelector("[data-measure-result]");
 function sync(){
  const allowed=available()&&!!bytes;button.disabled=!allowed;button.title=allowed?"Open measurement tool":"Load a 3D map and enter Free camera";
  if(!allowed&&active){active=false;pointer=null;}
  panel.hidden=!active;surface.dataset.measuring=String(active);if(!active)delete canvas.dataset.measurement;
  for(const e of panel.querySelectorAll("[data-measure-mode]"))e.setAttribute("aria-pressed",String(e.dataset.measureMode===mode));
  panel.querySelector("[data-measure-clear]").disabled=!a;
  const m=a&&b?measurementDistance(a.point,b.point):null;
  result.textContent=m?`${m.distance.toFixed(2)} u · XY ${m.horizontal.toFixed(2)} · ΔZ ${m.vertical.toFixed(2)}`:"";
  status.textContent=!a?"Click a surface for point 1":!b?mode==="normal"?"Click the target wall or surface":"Click a surface for point 2":"Click to start a new measurement";
  panel.title=confirmed?"Static BSP · CRC matches recording":"Static BSP · map revision not confirmed";panel.querySelector("[data-measure-source]").textContent=confirmed?"Static BSP":"Static BSP · revision unconfirmed";
 }
 function clear(){a=b=null;sync();onChange();}
 function close(){active=false;pointer=null;sync();onChange();}
 button.onclick=()=>{if(!available()||!bytes)return;try{world||=createMeasurementWorld(bytes);}catch(e){hint.textContent=e.message;return;}active=true;onOpen();sync();onChange();};
 for(const e of panel.querySelectorAll("[data-measure-mode]"))e.onclick=()=>{if(mode===e.dataset.measureMode)return;mode=e.dataset.measureMode;b=null;sync();onChange();};
 panel.querySelector("[data-measure-clear]").onclick=clear;
 panel.querySelector("[data-measure-close]").onclick=close;
 surface.addEventListener("pointerdown",e=>{if(active&&available()&&e.target.id==="canvas3d"&&e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.altKey)pointer={id:e.pointerId,x:e.clientX,y:e.clientY,camera:getCamera(),moved:false};});
 surface.addEventListener("pointermove",e=>{if(pointer?.id===e.pointerId&&Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y)>4)pointer.moved=true;});
 surface.addEventListener("pointercancel",()=>{pointer=null;});
 surface.addEventListener("pointerup",e=>{
  if(pointer?.id!==e.pointerId)return;const p=pointer;pointer=null;
  if(!active||!available()||p.moved||Math.hypot(e.clientX-p.x,e.clientY-p.y)>4)return;
  const c=p.camera,rect=surface.querySelector("#canvas3d").getBoundingClientRect(),ray=cameraRay(c,p.x-rect.x,p.y-rect.y,rect.width,rect.height),hit=ray&&world?.ray(c.origin,ray);
  if(!hit){status.textContent="No static world surface here";return;}
  if(!a||b){a=hit;b=null;}else if(mode==="points")b=hit;else{b=world.perpendicular(a.point,hit);if(!b){status.textContent="No unobstructed perpendicular on this surface";return;}}
  sync();onChange();
 });
 surface.addEventListener("dblclick",e=>{if(active&&e.target.id==="canvas3d"){e.stopImmediatePropagation();e.preventDefault();}},true);
 function draw(camera){
  delete canvas.dataset.measurement; if(!active||!available()||!a)return;
  const ctx=canvas.getContext("2d"),w=canvas.width,h=canvas.height,s=Math.max(1,w/Math.max(1,canvas.clientWidth)),p=measurementProject(a.point,camera,w,h),q=b&&measurementProject(b.point,camera,w,h);
  canvas.dataset.measurement=JSON.stringify({mode,a:a.point,b:b?.point??null,metrics:b?measurementDistance(a.point,b.point):null});
  if(!p&&!q)return;ctx.save();ctx.lineCap="round";ctx.lineJoin="round";
  if(p&&q){ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.strokeStyle="#121722";ctx.lineWidth=3*s;ctx.stroke();ctx.strokeStyle="#ffd27d";ctx.lineWidth=1.3*s;ctx.stroke();
   const x=(p[0]+q[0])/2,y=(p[1]+q[1])/2-9*s;ctx.font=`600 ${11*s}px system-ui`;ctx.textAlign="center";ctx.textBaseline="bottom";ctx.lineWidth=3*s;ctx.strokeStyle="#101822";const label=measurementDistance(a.point,b.point).distance.toFixed(2)+" u";ctx.strokeText(label,x,y);ctx.fillStyle="#fff0bd";ctx.fillText(label,x,y);
  }
  for(const [v,i] of [[p,1],[q,2]])if(v&&v[0]>=0&&v[0]<=w&&v[1]>=0&&v[1]<=h){ctx.beginPath();ctx.arc(v[0],v[1],7*s,0,Math.PI*2);ctx.fillStyle="#ffd27d";ctx.fill();ctx.strokeStyle="#191b21";ctx.lineWidth=1.2*s;ctx.stroke();ctx.font=`700 ${9*s}px system-ui`;ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="#171b22";ctx.fillText(String(i),v[0],v[1]);}
  ctx.restore();
 }
 return {get active(){return active;},draw,sync,close,setMap(next,match){if(next!==bytes){active=false;pointer=null;a=b=null;world=null;bytes=next;}confirmed=match;sync();}};
}
