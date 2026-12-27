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
// The actual occluded player silhouette is drawn by the 3D renderer; this
// HUD pass names every submitted on-screen living model, visible or hidden.
export function drawXray(canvas,camera,players,enabled){
  if(!enabled)return;
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
  const cssWidth=canvas.clientWidth||w,cssHeight=canvas.clientHeight||h,pixel=w/Math.max(1,cssWidth);
  const compact=cssWidth<=700||cssWidth<=1000&&cssHeight<=480;
  const scale=compact?pixel:Math.max(1,w/1280);
  const rendered=new Set(camera?.xrayModels||[]);
  c.save();let drawn=0;
  for(const a of camera?.actors||[]){
    if(!rendered.has(a.slot))continue;
    const p=players.find(p=>p.slot===a.slot);if(!p)continue;
    const x=(a.min[0]+a.max[0])*w*.5,y=a.min[1]*h;
    if(![x,y].every(Number.isFinite)||typeof p.name!=="string"||!p.name)continue;
    const label=/^[0-9]$/.test(p.hotkey??"")?`${p.hotkey} · ${p.name}`:p.name;
    const font=compact?(cssWidth<=700?9:10)*scale:Math.max(10,12*scale);
    c.font=`600 ${font}px system-ui`;c.textAlign="center";c.textBaseline="bottom";
    const maxWidth=compact?Math.min(w-8*scale,Math.max((a.max[0]-a.min[0])*w*2,96*scale),144*scale):Math.min(w-8*scale,Math.max((a.max[0]-a.min[0])*w*2,160*scale));
    const half=Math.min(c.measureText(label).width,maxWidth)*.5+3*scale;
    const labelX=Math.max(half,Math.min(w-half,x)),labelY=Math.max(font+3*scale,y-3*scale);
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
