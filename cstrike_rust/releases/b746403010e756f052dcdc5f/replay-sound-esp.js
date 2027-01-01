// Replay-only sound landmarks. A recorded packet or script event supplies the
// location; these markers are not a claim about what the observed player heard.
import {isEffectPath,isMovementEffect,isPickupEffect} from './replay-audio.js';
import {angleBasis} from './replay-aim-history.js';
const LIFE=1.15,MAX_SCAN=512,MAX_CANDIDATES=64,MAX_DRAW=14;
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<1e6);
const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0);
const labels={step:'Footstep',ladder:'Ladder',jump:'Jump',water:'Water',shot:'Shot',weapon:'Weapon',reload:'Reload',knife:'Knife',grenade:'Grenade',flash:'Flash',smoke:'Smoke',bomb:'C4',explosion:'Explosion',pickup:'Pickup',impact:'Impact',spray:'Spray',door:'Door',button:'Switch',ambient:'Ambient',other:'Sound'};
const colors={step:'#70e2ff',ladder:'#70e2ff',jump:'#70e2ff',water:'#70e2ff',shot:'#ffbf6c',weapon:'#eacb8d',reload:'#eacb8d',knife:'#ffbf6c',grenade:'#f6867a',flash:'#f1f4ff',smoke:'#c4d2d7',bomb:'#ff746d',explosion:'#ff746d',pickup:'#90e6ab',impact:'#e4b7f5',spray:'#d1a2ed',door:'#a8c0ed',button:'#a8c0ed',ambient:'#b8a6e8',other:'#c1d0df'};
function classify(path){
 const [dir,name]=path.slice(6,-4).split('/');
 if(isMovementEffect(path))return /^pl_ladder/.test(name)?'ladder':/^pl_jump/.test(name)?'jump':/^pl_(?:slosh|wade|swim)/.test(name)?'water':'step';
 if(dir==='ambience')return 'ambient';
 if(dir==='doors'||dir==='plats')return 'door';
 if(dir==='buttons')return 'button';
 if(isPickupEffect(path)||dir==='items')return 'pickup';
 if(dir==='player')return name.includes('sprayer')?'spray':'impact';
 if(/^(?:c4_|bomb)/.test(name))return 'bomb';
 if(/^(?:flashbang|flash)/.test(name))return 'flash';
 if(/(?:smokegrenade|sg_explode|sggrenade)/.test(name))return 'smoke';
 if(/(?:explode|explosion|grenade|gren_|hegren|debris)/.test(name))return /explode|explosion/.test(name)?'explosion':'grenade';
 if(dir==='debris')return 'impact';
 if(dir==='weapons'){
  if(/^knife/.test(name))return 'knife';
  if(/reload|clip|bolt|slide|shell|pump|draw|deploy|silencer|zoom|cock|mag|insert/.test(name))return 'reload';
  if(/(?:^|[-_])(?:hit|ricochet|impact|bullet|debris)/.test(name))return 'impact';
  if(/(?:^|[-_])(?:pinpull|throw|bounce)/.test(name))return 'grenade';
  return /^(?:ak47|aug|awp|deagle|elite|famas|fiveseven|g3sg1|galil|glock(?:18)?|m249|m3|m4a1|mac10|mp5(?:navy)?|p228|p90|scout|sg550|sg552|tmp|ump45|usp|xm1014)(?:[-_](?:unsil|sil))?[-_]?\d+$/.test(name)?'shot':'weapon';
 }
 return 'other';
}
export function soundEspReceipt(e){
 if(!e||e.kind!=='sound'||e.estimated||!Number.isFinite(e.time)||!vec(e.origin)||!e.origin.some(n=>n!==0)||!isEffectPath(e.path)||e.path.startsWith('sound/radio/')||!Number.isFinite(e.attenuation)||e.attenuation<=0||e.attenuation>4||!Number.isFinite(e.volume)||e.volume<=0||e.volume>1||!Number.isFinite(e.pitch)||e.pitch<=0||(e.flags&224)!==0)return null;
 const source=(e.serviceId===6||e.serviceId===29)&&!e.source?'packet':e.source==='clientEvent'&&e.eventProvenance!=='recordedLocalPrediction'&&e.path.startsWith('sound/weapons/')?'recordedScript':null;
 if(!source)return null;
 const category=classify(e.path);
 return {time:e.time,origin:e.origin,source,category,entity:e.entity,channel:e.channel,path:e.path,volume:e.volume};
}
function upper(rows,t){let l=0,h=rows.length;while(l<h){const m=(l+h)>>1;if(rows[m].time<=t)l=m+1;else h=m;}return l;}
export class SoundEspIndex{
 constructor(receipts=[]){this.events=receipts.map(soundEspReceipt).filter(Boolean).sort((a,b)=>a.time-b.time);}
 at(time,roundCutoff=-Infinity){
  if(!Number.isFinite(time))return [];
  const cutoff=Math.max(time-LIFE,Number.isFinite(roundCutoff)?roundCutoff:-Infinity),seen=new Set(),out=[];
  for(let i=upper(this.events,time)-1,scan=0;i>=0&&this.events[i].time>=cutoff&&scan++<MAX_SCAN&&out.length<MAX_CANDIDATES;i--){
   const e=this.events[i],age=time-e.time;if(age>=LIFE)continue;
   const key=[e.time,e.entity,e.channel,e.path,...e.origin].join('/');if(seen.has(key))continue;seen.add(key);
   out.push({...e,age,alpha:Math.pow(1-age/LIFE,.85)*(.55+.45*e.volume)});
  }
  return out;
 }
}
// Same projection as the Rust renderer: horizontal FOV widens above 4:3's
// 1.5 threshold. Use the actual submitted camera, including optional stable aim.
export function soundEspPoint(origin,camera,w,h){
 if(!vec(origin)||!vec(camera?.origin)||!vec(camera?.angles)||!Number.isFinite(camera.fov)||camera.fov<1||camera.fov>179||!(w>0&&h>0))return null;
 const b=angleBasis(camera.angles),d=origin.map((v,i)=>v-camera.origin[i]),z=dot(d,b.forward);if(z<4)return null;
 const projectionFov=camera.projectionFov??camera.fov;if(!Number.isFinite(projectionFov)||projectionFov<=0||projectionFov>=179)return null;
 const aspect=w/h,tan=Math.tan(projectionFov*Math.PI/360)*(aspect>1.5?aspect*.75:1),nx=dot(d,b.right)/z/tan,ny=dot(d,b.up)/z/(tan/aspect);
 if(!Number.isFinite(nx)||!Number.isFinite(ny)||Math.abs(nx)>1||Math.abs(ny)>1)return null;
 const x=w*(.5+.5*nx),y=h*(.5-.5*ny);
 if(camera.fov<=44&&Math.hypot(x-w/2,y-h/2)>h*7/16)return null;
 return [x,y];
}
export function visibleSoundEsp(events,camera,w,h,pixel=1){
 const out=[];for(const e of events){const p=soundEspPoint(e.origin,camera,w,h);if(!p)continue;
  // Repeated shots/steps at almost the same visible spot should not flood the
  // scene. Keep the newest marker of each type in an 18 CSS-pixel neighborhood.
  if(out.some(a=>a.category===e.category&&Math.hypot(a.x-p[0],a.y-p[1])<18*pixel))continue;
  out.push({...e,x:p[0],y:p[1]});if(out.length>=MAX_DRAW)break;
 }
 return out.reverse();
}
export function drawSoundEsp(canvas,camera,events,safeArea=null){
 const w=canvas.width,h=canvas.height,pixel=w/Math.max(1,canvas.clientWidth||w),c=canvas.getContext('2d'),rows=visibleSoundEsp(events,camera,w,h,pixel);
 if(!rows.length){canvas.dataset.soundEspCount='0';canvas.dataset.soundEspMarkers='[]';return;}
 c.save();
 if(camera.fov<=44){c.beginPath();c.arc(w/2,h/2,h*7/16,0,Math.PI*2);c.clip();}
 c.textAlign='center';c.textBaseline='bottom';c.font=`600 ${10*pixel}px system-ui`;c.lineJoin='round';
 const labelPlans=new Map(),placed=[];
 for(const row of [...rows].reverse()){const {x,y,category,age}=row,r=(5+8*age/LIFE)*pixel,label=labels[category]||labels.other,half=c.measureText(label).width*.5+3*pixel;const tx=Math.max(half,Math.min(w-half,x));let ty=y-r-3*pixel;
  if(ty<13*pixel||safeArea&&tx+half>safeArea.left&&tx-half<safeArea.right&&ty>=safeArea.top&&ty-12*pixel<=safeArea.bottom)ty=Math.min(h-2*pixel,y+r+13*pixel);
  const box={left:tx-half,right:tx+half,top:ty-12*pixel,bottom:ty+2*pixel};if(placed.some(b=>box.left<b.right&&box.right>b.left&&box.top<b.bottom&&box.bottom>b.top))continue;placed.push(box);labelPlans.set(row,{label,tx,ty});
 }
 for(const row of rows){
  const {x,y,category,source,alpha,age}=row,color=colors[category]||colors.other,r=(5+8*age/LIFE)*pixel;
  const close=safeArea&&x>=safeArea.left-r&&x<=safeArea.right+r&&y>=safeArea.top-r&&y<=safeArea.bottom+r;
  c.globalAlpha=alpha*(close?.55:1);c.lineWidth=1.05*pixel;c.strokeStyle=color;c.fillStyle=color;
  c.setLineDash(source==='recordedScript'?[2*pixel,2*pixel]:[]);
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();c.setLineDash([]);
  c.beginPath();c.arc(x,y,1.3*pixel,0,Math.PI*2);c.fill();
  const labelPlan=labelPlans.get(row);if(labelPlan){const {label,tx,ty}=labelPlan;c.globalAlpha=alpha*(close?.55:1);c.lineWidth=2.2*pixel;c.strokeStyle='#101820';c.strokeText(label,tx,ty);c.fillText(label,tx,ty);}
 }
 c.restore();canvas.dataset.soundEspCount=String(rows.length);
 // Kept bounded and useful for comparing the rendered landmarks to actual DEM receipts.
 canvas.dataset.soundEspMarkers=JSON.stringify(rows.map(r=>({time:r.time,origin:r.origin,category:r.category,source:r.source,path:r.path,entity:r.entity,x:Math.round(r.x/pixel*100)/100,y:Math.round(r.y/pixel*100)/100})));
}
