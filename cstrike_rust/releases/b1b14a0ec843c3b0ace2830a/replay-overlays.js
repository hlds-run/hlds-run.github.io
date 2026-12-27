// HUD overlays are driven by decoded replay state, never by a live server.
export function drawActionProgress(canvas,bar){
  if(!bar)return;
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
  const cssWidth=canvas.clientWidth||w,cssHeight=canvas.clientHeight||h;
  const compact=cssWidth<=700||cssWidth<=1000&&cssHeight<=480,pixel=compact?w/Math.max(1,cssWidth):1;
  const width=Math.round(w*.5),x=Math.round((w-width)/2),y=Math.min(h-15*pixel,Math.round(h*.5+64*h/480));
  c.save();
  c.strokeStyle="rgba(255,172,54,.55)";c.lineWidth=pixel;c.strokeRect(x+.5*pixel,y+.5*pixel,width-pixel,9*pixel);
  c.fillStyle="rgba(255,172,54,.85)";c.fillRect(x+2*pixel,y+2*pixel,Math.floor((width-4*pixel)*bar.fraction),6*pixel);
  c.restore();
  canvas.dataset.progress=bar.fraction.toFixed(5);
}
export function drawFlash(canvas,flash,chosen,third){
  if(!flash||third||!chosen||flash.slot!==chosen.slot||flash.alpha<=0)return;
  const c=canvas.getContext("2d");
  c.save();c.fillStyle=`rgba(255,255,255,${Math.max(0,Math.min(1,flash.alpha/255))})`;
  c.fillRect(0,0,canvas.width,canvas.height);c.restore();
  canvas.dataset.flashAlpha=String(flash.alpha);
  canvas.dataset.flashSource=flash.estimated?"estimated":"recorded";
}
// Keep the full label (including its outline) out of the aiming marks without
// hiding any on-screen player. Moving vertically keeps it anchored to the
// projected actor; a horizontal move is only a fallback in a tiny viewport.
function keepLabelClearOfAim(x,y,half,height,pad,w,h,area){
  const minY=height+pad,maxY=h-pad,minX=half,maxX=w-half;
  x=Math.max(minX,Math.min(maxX,x));y=Math.max(minY,Math.min(maxY,y));
  if(!area||x+half<=area.left||x-half>=area.right||y+pad<=area.top||y-height-pad>=area.bottom)return [x,y];
  const vertical=[area.top-pad,area.bottom+height+pad].filter(v=>v>=minY&&v<=maxY);
  if(vertical.length)return [x,vertical.sort((a,b)=>Math.abs(a-y)-Math.abs(b-y))[0]];
  const horizontal=[area.left-half,area.right+half].filter(v=>v>=minX&&v<=maxX);
  if(horizontal.length)return [horizontal.sort((a,b)=>Math.abs(a-x)-Math.abs(b-x))[0],y];
  // Degenerate viewport: preserve the name and let the top-most reticle win.
  return [x,y];
}
// A living first-person camera aims through the center, even when its gun
// has no visible crosshair (unscoped sniper). Measure from that center to
// the *actor's projected bounds*, never the displaced label.
// Inside the actor the name is dimmed but remains readable. Smoothstep gives
// a continuous return to full opacity over 32 CSS pixels outside its bounds.
function aimedNameOpacity(actor,focused,w,h,pixel){
  if(!focused)return 1;
  const cx=Math.floor(w/2),cy=Math.floor(h/2),
    left=actor.min[0]*w,right=actor.max[0]*w,top=actor.min[1]*h,bottom=actor.max[1]*h;
  if(![cx,cy,left,right,top,bottom].every(Number.isFinite)||right<left||bottom<top)return 1;
  const dx=Math.max(left-cx,0,cx-right),dy=Math.max(top-cy,0,cy-bottom);
  const t=Math.min(1,Math.hypot(dx,dy)/(32*Math.max(.01,pixel)));
  return .38+.62*t*t*(3-2*t);
}
// Same living-player rule as HLTV in-eye follow. Recorded director/free/map
// cameras use slot 0, and chase/clean have no aiming-player focus.
export function xrayAimFocusEnabled(player,third=false,clean=false){
  if(third||clean||!Number.isInteger(player?.slot)||player.slot<=0)return false;
  return Number.isFinite(player.solid)?player.solid!==0:!(player.flags&1)&&(!Number.isFinite(player.health)||player.health>0);
}
// The actual occluded player silhouette is drawn by the 3D renderer; this
// HUD pass names every submitted on-screen living model, visible or hidden.
export function drawXray(canvas,camera,players,enabled,safeArea=null,aimFocus=!!safeArea){
  if(!enabled)return;
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
  const cssWidth=canvas.clientWidth||w,cssHeight=canvas.clientHeight||h,pixel=w/Math.max(1,cssWidth);
  const compact=cssWidth<=700||cssWidth<=1000&&cssHeight<=480;
  const scale=compact?pixel:Math.max(1,w/1280);
  const rendered=new Set(camera?.xrayModels||[]);
  c.save();let drawn=0;
  const baseAlpha=Number.isFinite(c.globalAlpha)?c.globalAlpha:1;
  for(const a of camera?.actors||[]){
    if(!rendered.has(a.slot))continue;
    const p=players.find(p=>p.slot===a.slot);if(!p)continue;
    const x=(a.min[0]+a.max[0])*w*.5,y=a.min[1]*h;
    if(![x,y].every(Number.isFinite)||typeof p.name!=="string"||!p.name)continue;
    const label=/^[0-9]$/.test(p.hotkey??"")?`${p.hotkey} · ${p.name}`:p.name;
    const font=compact?(cssWidth<=700?9:10)*scale:Math.max(10,12*scale);
    c.font=`600 ${font}px system-ui`;c.textAlign="center";c.textBaseline="bottom";
    const maxWidth=compact?Math.min(w-8*scale,Math.max((a.max[0]-a.min[0])*w*2,96*scale),144*scale):Math.min(w-8*scale,Math.max((a.max[0]-a.min[0])*w*2,160*scale));
    const metrics=c.measureText(label),pad=3*scale;
    const half=Math.min(metrics.width,maxWidth)*.5+pad;
    const height=Math.max(font,(metrics.actualBoundingBoxAscent||0)+(metrics.actualBoundingBoxDescent||0));
    const [labelX,labelY]=keepLabelClearOfAim(x,y-pad,half,height,pad,w,h,safeArea);
    c.globalAlpha=baseAlpha*aimedNameOpacity(a,aimFocus,w,h,pixel);
    c.fillStyle=p.team==="CT"?"#bbd9f2":p.team==="TERRORIST"?"#f0d291":"#d5e0e9";
    c.strokeStyle="#131820";c.lineWidth=(compact?1.8:2.5)*scale;c.lineJoin="round";
    c.strokeText(label,labelX,labelY,maxWidth);c.fillText(label,labelX,labelY,maxWidth);drawn++;
  }
  c.restore();canvas.dataset.xrayActors=String(drawn);
}

// Actual DEM track segments, clipped in homogeneous camera space by Rust.
export function drawGrenadeTrails(canvas,camera,teams,enabled){
  if(!enabled)return;
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height,cssWidth=canvas.clientWidth||w,cssHeight=canvas.clientHeight||h,scale=Math.max(1,w/Math.max(1,cssWidth));
  const compact=cssWidth<=700||cssWidth<=1000&&cssHeight<=480;
  let count=0;c.save();c.lineWidth=(compact?1.25:1.6)*scale;c.lineJoin="round";c.lineCap="round";
  for(const trail of camera?.grenadeTrails||[]){
    const team=teams?.[trail.owner];c.strokeStyle=team==="CT"?"#78b7e5":team==="TERRORIST"?"#e3b24d":"#c4cbd6";
    for(const [a,b,alpha] of trail.segments){if(![...a,...b,alpha].every(Number.isFinite))continue;c.globalAlpha=Math.max(0,Math.min(1,alpha))*.9;c.beginPath();c.moveTo(a[0]*w,a[1]*h);c.lineTo(b[0]*w,b[1]*h);c.stroke();count++;}
  }c.restore();canvas.dataset.grenadeTrailSegments=String(count);
}
