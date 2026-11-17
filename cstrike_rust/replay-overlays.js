// HUD overlays are driven by decoded replay state, never by a live server.
export function drawActionProgress(canvas,bar){
  if(!bar)return;
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
  const width=Math.round(w*.5),x=Math.round((w-width)/2),y=Math.min(h-15,Math.round(h*.5+64*h/480));
  c.save();
  c.strokeStyle="rgba(255,172,54,.55)";c.lineWidth=1;c.strokeRect(x+.5,y+.5,width-1,9);
  c.fillStyle="rgba(255,172,54,.85)";c.fillRect(x+2,y+2,Math.floor((width-4)*bar.fraction),6);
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
// HUD pass only provides an optional name for a submitted model, never a box.
export function drawXray(canvas,camera,players,enabled){
  if(!enabled)return;
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height,scale=Math.max(1,w/1280);
  const rendered=new Set(camera?.xrayModels||[]);
  c.save();let drawn=0;
  for(const a of camera?.actors||[]){
    if(!rendered.has(a.slot)||!a.occluded)continue;
    const p=players.find(p=>p.slot===a.slot);if(!p)continue;
    const x=(a.min[0]+a.max[0])*w*.5,y=a.min[1]*h;
    if(![x,y].every(Number.isFinite))continue;
    c.font=`600 ${Math.max(10,12*scale)}px system-ui`;c.textAlign="center";c.textBaseline="bottom";
    c.fillStyle=p.team==="CT"?"#bbd9f2":p.team==="TERRORIST"?"#f0d291":"#d5e0e9"; c.shadowColor="#111";c.shadowBlur=3;
    c.fillText((p.hotkey??"")+" "+p.name,x,y-3,Math.max((a.max[0]-a.min[0])*w*2,110*scale));drawn++;
  }
  c.restore();canvas.dataset.xrayActors=String(drawn);
}

// Actual DEM track segments, clipped in homogeneous camera space by Rust.
export function drawGrenadeTrails(canvas,camera,teams,enabled){
  if(!enabled)return;
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height,scale=Math.max(1,w/Math.max(1,canvas.clientWidth||w));
  let count=0;c.save();c.lineWidth=1.6*scale;c.lineJoin="round";c.lineCap="round";
  for(const trail of camera?.grenadeTrails||[]){
    const team=teams?.[trail.owner];c.strokeStyle=team==="CT"?"#78b7e5":team==="TERRORIST"?"#e3b24d":"#c4cbd6";
    for(const [a,b,alpha] of trail.segments){if(![...a,...b,alpha].every(Number.isFinite))continue;c.globalAlpha=Math.max(0,Math.min(1,alpha))*.9;c.beginPath();c.moveTo(a[0]*w,a[1]*h);c.lineTo(b[0]*w,b[1]*h);c.stroke();count++;}
  }c.restore();canvas.dataset.grenadeTrailSegments=String(count);
}
