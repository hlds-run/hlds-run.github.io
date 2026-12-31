// A trajectory of recorded viewing directions, not reconstructed mouse input.
export const AIM_HISTORY_DEFAULT=500;
export const aimHistoryLength=value=>Math.max(100,Math.min(1500,Math.round(Number(value)||AIM_HISTORY_DEFAULT)));
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const rad=n=>n*Math.PI/180,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0);
const distance=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
export function angleBasis(angles){const [p,y,r]=angles.map(rad),sp=Math.sin(p),cp=Math.cos(p),sy=Math.sin(y),cy=Math.cos(y),sr=Math.sin(r),cr=Math.cos(r);return {forward:[cp*cy,cp*sy,-sp],right:[-sr*sp*cy+cr*sy,-sr*sp*sy-cr*cy,-sr*cp],up:[cr*sp*cy+sr*sy,cr*sp*sy-sr*cy,cr*cp]};}
// GoldSrc player model stores -1/3 of the model eye pitch; match renderer.
export function recordedModelAngles(a){if(!vector(a))return null;const p=((a[0]+180)%360+360)%360-180;return [clamp(-3*p,-89,89),a[1],a[2]];}
const cleanClient=(p)=>vector(p?.clientAngles)&&Math.abs(p.clientAngles[0])<=90.1&&Math.abs(p.clientAngles[2])<=45&&vector(p.angles)&&p.clientAngles.every((v,i)=>Math.abs(((v-p.angles[i]+180)%360+360)%360-180)<=90)?p.clientAngles:null;
const refdefAngles=(p,removePunch)=>vector(p?.angles)?(removePunch&&p.own&&vector(p.punch)&&p.punch.every(n=>Math.abs(n)<=45)?p.angles.map((n,i)=>n-p.punch[i]):p.angles):null;
export function projectAimDirection(angles,camera,w,h){
 const projectionFov=camera?.projectionFov??camera?.fov;
 if(!vector(angles)||!vector(camera?.angles)||!Number.isFinite(projectionFov)||projectionFov<1||projectionFov>179||!(w>0&&h>0))return null;
 const direction=angleBasis(angles).forward,basis=angleBasis(camera.angles),z=dot(direction,basis.forward);if(z<=.025)return null;
 const aspect=w/h,tan=Math.tan(rad(projectionFov)*.5)*(aspect>1.5?aspect*.75:1),x=dot(direction,basis.right)/z/tan,y=dot(direction,basis.up)/z/(tan/aspect);
 if(!Number.isFinite(x)||!Number.isFinite(y))return null;
 return [w*(.5+.5*x),h*(.5-.5*y)];
}
function signature(p){return [p.viewEntity,p.observerMode??0,p.observerTarget??null,!!p.spectator,!!p.intermission];}
function normalizedSignature(a,own){if(!Array.isArray(a))return null;return own?[a[0],0,null,!!a[3],!!a[4]]:[a[0],a[1]??0,a[2]??null,!!a[3],!!a[4]];}
function currentPose(frame,slot,camera){
 const p=frame.pov,m=frame.players?.find(x=>x.slot===slot),uid=frame.roster?.find(x=>x.slot===slot)?.userId??null;
 if(camera.recorded&&p?.cameraPlayer===slot){
  const own=slot===p.slot&&['recordedViewEntity','recordedLocalPlayer'].includes(p.cameraPlayerSource)&&!p.spectator&&!p.intermission&&p.health>0&&(p.observerMode==null||p.observerMode===0);
  if(own||['recordedObserverTarget','recordedViewEntity'].includes(p.cameraPlayerSource)){
   if(own&&camera.punchSource==='recordedClientAngles')return {source:'recordedClientAngles',origin:p.origin,angles:p.angles,clientAngles:p.clientAngles,own,signature:normalizedSignature(signature(p),own),uid};
   if(!own&&camera.punchSource==='recordedObserverModelAngles'&&vector(m?.origin)&&vector(m?.angles)&&m.solid!==0)return {source:'recordedModelPose',origin:m.origin,angles:recordedModelAngles(m.angles),uid,signature:normalizedSignature(signature(p),false),modelEye:true,cameraOrigin:p.origin};
   return {source:own?'recordedRefdef':'recordedObserverRefdef',origin:p.origin,angles:p.angles,punch:p.refdefPunch,own,signature:normalizedSignature(signature(p),own),uid};
  }
  if(p.cameraPlayerSource==='estimatedObserverEye'&&vector(m?.origin)&&vector(m?.angles)&&m.solid!==0)return {source:'recordedModelPose',origin:m.origin,angles:recordedModelAngles(m.angles),uid,signature:normalizedSignature(signature(p),false),cameraOrigin:p.origin,modelEye:true};
  return null;
 }
 return m&&m.solid!==0?{source:'recordedModelPose',origin:m.origin,angles:recordedModelAngles(m.angles),uid}:null;
}
function samplePose(row,current,slot,removePunch){
 const p=row.pov,m=row.model;
 if(current.source!=='recordedModelPose'){
  if(!p||p.slot!==slot||p.intermission||p.own!==current.own||JSON.stringify(normalizedSignature(p.signature,p.own))!==JSON.stringify(current.signature))return null;
  if(!p.own&&m?.slot===slot&&m.uid!=null&&current.uid!=null&&m.uid!==current.uid)return null;
  return {origin:p.origin,angles:current.source==='recordedClientAngles'?cleanClient(p):refdefAngles(p,removePunch)};
 }
 if(!m||m.slot!==slot||m.uid!=null&&current.uid!=null&&m.uid!==current.uid)return null;
 if(current.modelEye){if(!p||p.intermission||!vector(p.origin)||JSON.stringify(normalizedSignature(p.signature,false))!==JSON.stringify(current.signature))return null;const eye=[m.origin[0],m.origin[1],m.origin[2]+(m.hull===1?12:17)];if(distance(eye,p.origin)>24)return null;}
 return {origin:m.origin,angles:recordedModelAngles(m.angles)};
}
// Reverse walk from the exact current camera. Stop on the first invalid
// sample, identity/camera cut, teleport, long gap, or round boundary. Never
// join disconnected tracks, even when seeking directly into the middle.
export function aimHistoryPoints(frame,camera,slot,duration,removePunch=false){
 if(!frame||!camera||camera.firstPersonPlayer!==slot||frame.aimHistory?.slot!==slot)return null;
 const current=currentPose(frame,slot,camera);if(!current||!vector(current.origin)||!vector(current.angles))return null;
 const now=frame.time,seconds=aimHistoryLength(duration)/1000,cut=Math.max(now-seconds,Number.isFinite(frame.roundResetTime)?frame.roundResetTime:-Infinity);
 // The newest endpoint is the actual presented camera/reticle, including
 // any optional event-based HLTV visual recoil. Older samples are raw
 // stored refdef/model directions; never imply an unrecorded recoil trace.
 const currentAngles=vector(camera.angles)?camera.angles:(current.source==='recordedModelPose'?current.angles:refdefAngles(current,removePunch)),points=[{time:now,angles:currentAngles}],frameMarks=[];
 let prev={time:now,origin:current.origin};
 for(const row of [...(frame.aimHistory.rows||[])].reverse()){
  if(!Number.isFinite(row.time)||row.time<cut||row.time>now+.001)break;
  if(row.time>prev.time+.00001)continue;
  const sample=samplePose(row,current,slot,removePunch);
  if(!sample||!vector(sample.angles)||!vector(sample.origin)||prev.time-row.time>.14||distance(prev.origin,sample.origin)>128)break;
  frameMarks.push({time:row.time,angles:sample.angles});
  if(row.time>=prev.time-.00001)continue;
  points.push({time:row.time,angles:sample.angles});prev={time:row.time,origin:sample.origin};
 }
 return {source:current.source,points,frameMarks,seconds,sampled:!!frame.aimHistory.sampled,storedCount:frame.aimHistory.storedCount};
}
export function drawAimHistory(canvas,frame,camera,slot,duration,removePunch=false){
 clearAimHistoryData(canvas);
 const history=aimHistoryPoints(frame,camera,slot,duration,removePunch);if(!history)return;
 const {points,seconds,source}=history,c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,ratio=w/Math.max(1,canvas.clientWidth||w);
 let count=0;const projected=[];let newest=null;c.save();c.lineCap='round';c.lineJoin='round';
 if(camera.fov<=44){c.beginPath();c.arc(w/2,h/2,h*7/16,0,Math.PI*2);c.clip();}
 for(let i=points.length-1;i>0;i--){const a=projectAimDirection(points[i].angles,camera,w,h),b=projectAimDirection(points[i-1].angles,camera,w,h);if(!a||!b||Math.hypot(a[0]-b[0],a[1]-b[1])>Math.hypot(w,h)*.7)continue;
  const fade=clamp(1-(frame.time-(points[i].time+points[i-1].time)/2)/seconds,0,1);if(fade<=0||Math.hypot(a[0]-b[0],a[1]-b[1])<.15)continue;
  c.strokeStyle=`rgba(210,240,255,${.18+.63*fade})`;c.lineWidth=(.45+.85*fade)*ratio;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke();count++;const segment=[a,b].map(p=>p.map(n=>Math.round(n/ratio*100)/100));if(projected.length<8)projected.push(segment);newest=segment;
 }
 // Draw a tiny dot only for real stored samples, never the interpolated endpoint.
 let marks=0;
 for(const row of [...history.frameMarks].reverse()){
  const p=projectAimDirection(row.angles,camera,w,h),fade=clamp(1-(frame.time-row.time)/seconds,0,1);
  if(!p||fade<=0||p[0]<0||p[0]>w||p[1]<0||p[1]>h)continue;
  if(camera.fov<=44&&Math.hypot(p[0]-w/2,p[1]-h/2)>h*7/16)continue;
  c.fillStyle=`rgba(222,246,255,${.22+.68*fade})`;c.beginPath();c.arc(p[0],p[1],(.60+.35*fade)*ratio,0,Math.PI*2);c.fill();marks++;
 }
 c.restore();canvas.dataset.aimHistoryFrameMarks=String(marks);canvas.dataset.aimHistorySource=source;canvas.dataset.aimHistorySampled=String(history.sampled);canvas.dataset.aimHistoryStoredCount=String(history.storedCount??points.length);canvas.dataset.aimHistorySegments=String(count);if(newest&&projected.at(-1)!==newest)projected.push(newest);canvas.dataset.aimHistoryPoints=JSON.stringify(projected);canvas.dataset.aimHistoryHead=JSON.stringify(projectAimDirection(camera.angles,camera,w,h).map(n=>Math.round(n/ratio*100)/100));
}
export function clearAimHistoryData(canvas){for(const key of ['aimHistorySource','aimHistorySegments','aimHistoryPoints','aimHistorySampled','aimHistoryStoredCount','aimHistoryHead','aimHistoryFrameMarks'])delete canvas.dataset[key];}
