// Offline-only review aids: stored positions and the loaded MDL's displayed
// bone pose. No inference about server-side hit registration or live input.
export const POSE_HISTORY_MS=1500;
export const PLAYER_TRAIL_MS=3000;
// Path-only requests do not need to reconstruct or transfer ghost bones to
// the renderer. Preserve the recorded origin, timestamp and source.
export function trailPoseHistory(history){
 return history?{...history,rows:(history.rows||[]).map(({pose,...row})=>row)}:history;
}
const point=p=>Array.isArray(p)&&p.length===2&&p.every(x=>Number.isFinite(x)&&x>=-.001&&x<=1.001);
export function validReviewEdge(e){return Array.isArray(e)&&e.length===2&&e.every(point);}
export function visibleReviewGeometry(camera,{history=false,trail=false,hitboxes=false,slot=null}={}){
 const raw=camera?.reviewHistory;
 const h=(history||trail)&&slot>0&&raw?.slot===slot?raw:null;
 const current=hitboxes?camera?.reviewHitboxes||[]:[];
 return {history:h,hitboxes:Array.isArray(current)?current.slice(0,32):[]};
}
export function drawReviewGeometry(canvas,camera,options={}){
 const {history,hitboxes}=visibleReviewGeometry(camera,options);
 delete canvas.dataset.reviewPathSegments;delete canvas.dataset.reviewGhostPoses;delete canvas.dataset.reviewHitboxActors;
 delete canvas.dataset.reviewGeometrySource;delete canvas.dataset.playerTrailSegments;delete canvas.dataset.playerTrailSource;
 if(!history&&!hitboxes.length)return;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const w=canvas.width,h=canvas.height,scale=Math.max(1,w/Math.max(1,canvas.clientWidth||w));
 const edge=e=>{if(!validReviewEdge(e))return false;ctx.moveTo(e[0][0]*w,e[0][1]*h);ctx.lineTo(e[1][0]*w,e[1][1]*h);return true;};
 const boxes=(actor,ghost)=>{let drawn=false;for(const box of (actor.boxes||[]).slice(0,64)){
  const edges=Array.isArray(box.edges)?box.edges.slice(0,12):[];
  ctx.strokeStyle=ghost?'#aabaff':box.group===1?'#eabb72':'#9ce4d9';
  ctx.beginPath();let n=0;for(const e of edges)if(edge(e))n++;
  if(n){ctx.stroke();drawn=true;}
 }return drawn;};
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=scale;
 let pathCount=0,ghostCount=0,actorCount=0;
 if(history){
  for(const entry of (history.path||[]).slice(0,31)){
   if(!Number.isFinite(entry.age)||entry.age<0||entry.age>3.1)continue;
   if(!options.trail&&entry.age>1.55)continue;
   ctx.strokeStyle=options.trail?(options.team==="CT"?"#78b7e5":options.team==="TERRORIST"?"#e3b24d":"#b8c2fa"):"#b8c2fa";
   ctx.globalAlpha=options.trail?Math.max(.06,.9*(1-entry.age/3.1)):Math.max(.15,.80-entry.age*.36);ctx.lineWidth=(options.trail?1.8:1.5)*scale;
   ctx.beginPath();if(edge(entry.edge)){ctx.stroke();pathCount++;}
  }
  ctx.setLineDash([2.5*scale,2.5*scale]);ctx.lineWidth=scale;
  for(const actor of (options.history?history.ghosts||[]:[]).slice(0,4)){
   if(!Number.isFinite(actor.age)||actor.age<0||actor.age>1.55)continue;
   ctx.globalAlpha=Math.max(.12,.47-actor.age*.19);if(boxes(actor,true))ghostCount++;
  }
  ctx.setLineDash([]);
  if(options.history){canvas.dataset.reviewPathSegments=String(pathCount);canvas.dataset.reviewGhostPoses=String(ghostCount);
   canvas.dataset.reviewGeometrySource=history.source||'unavailable';}
  if(options.trail){canvas.dataset.playerTrailSegments=String(pathCount);canvas.dataset.playerTrailSource=history.source||'unavailable';}
 }
 ctx.lineWidth=scale;ctx.globalAlpha=.73;
 for(const actor of hitboxes)if(boxes(actor,false))actorCount++;
 if(options.hitboxes)canvas.dataset.reviewHitboxActors=String(actorCount);
 ctx.restore();
}
// All controls live in an optional panel. Both switch off by default and
// cannot alter the decoded DEM, camera, selected player or playback speed.
export function attachReviewGeometryControls(root,onChange=()=>{}){
 const mk=(id,caption)=>{const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.id=id;label.append(document.createTextNode(caption),input);root.append(label);return input;};
 const history=mk('historicalPosesToggle','Historical poses / path');
 const hitboxes=mk('mdlHitboxesToggle','MDL hitboxes');
 const status=document.createElement('small');status.id='reviewGeometryStatus';status.setAttribute('role','status');root.append(status);
 const hint=document.createElement('small');hint.textContent='Historical points come from sampled stored frames. Ghost and current wireframes use the loaded MDL and reconstructed client bones; not server hit registration. Both overlays intentionally show through walls.';root.append(hint);
 const state=()=>({history:history.checked,hitboxes:hitboxes.checked});
 const refresh=({camera=null,slot=null,mode3d=true,clean=false}={})=>{
  const s=state();const v=visibleReviewGeometry(camera,{...s,slot});let text;
  if(!s.history&&!s.hitboxes)text='Off';
  else if(clean)text='Hidden in Clean';
  else if(!mode3d)text='Available in 3D';
  else{
   const bits=[];
   if(s.history){const h=v.history;bits.push(h?.storedSamples?`${h.storedSamples} stored position samples · ${h.ghosts?.length||0} reconstructed poses`:'No continuous position history for this player');}
   if(s.hitboxes)bits.push(`${v.hitboxes.filter(a=>a.boxes?.length).length} loaded MDL poses`);
   text=bits.join(' · ');
  }
  if(status.textContent!==text)status.textContent=text;
 };
 for(const control of [history,hitboxes])control.addEventListener('change',()=>{refresh();onChange(state());});
 refresh();return {state,refresh,reset(){history.checked=hitboxes.checked=false;refresh();}};
}
