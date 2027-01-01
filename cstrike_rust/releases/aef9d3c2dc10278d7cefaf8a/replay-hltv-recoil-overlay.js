import {projectAimDirection} from './replay-aim-history.js';
// An amber alternate marker only: never replace the camera or actual reticle.
export function drawHltvRecoilEstimate(canvas,camera,estimate){
 if(!estimate||estimate.slot!==camera?.firstPersonPlayer||camera.recorded||!camera.stableAim)return;
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height,ratio=w/Math.max(1,canvas.clientWidth||w);
 const angles=camera.angles.map((v,i)=>v-estimate.offset[i]);
 const point=projectAimDirection(angles,{...camera,fov:camera.projectionFov??camera.fov},w,h);
 if(!point||point[0]<0||point[0]>w||point[1]<0||point[1]>h)return;
 canvas.dataset.hltvRecoilEstimateSource=estimate.source;
 canvas.dataset.hltvRecoilEstimatePoint=JSON.stringify(point.map(n=>n/ratio));
 canvas.dataset.hltvRecoilEstimateOffset=JSON.stringify(estimate.offset);
 const [x,y]=point,cx=w/2,cy=h/2;if(Math.hypot(x-cx,y-cy)<3*ratio)return;
 c.save();c.strokeStyle='#ffbe68';c.fillStyle='#ffcf91';c.lineWidth=1.15*ratio;c.setLineDash([2*ratio,3*ratio]);c.beginPath();c.moveTo(cx,cy);c.lineTo(x,y);c.stroke();c.setLineDash([]);
 const r=4*ratio;c.beginPath();c.moveTo(x,y-r);c.lineTo(x+r,y);c.lineTo(x,y+r);c.lineTo(x-r,y);c.closePath();c.stroke();
 c.font=`600 ${9*ratio}px system-ui`;c.textBaseline='middle';c.shadowColor='#000';c.shadowBlur=2*ratio;c.fillText('Est.',x+6*ratio,y);c.restore();
}
