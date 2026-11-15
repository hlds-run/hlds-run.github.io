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
}
// The actual occluded player silhouette is drawn by the 3D renderer; this
// HUD pass only provides an optional name for a submitted model, never a box.
export function drawXray(canvas,camera,players,enabled){
  if(!enabled)return;
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height,scale=Math.max(1,w/1280);
  const rendered=new Set(camera?.xrayModels||[]);
  c.save();let drawn=0;
  for(const a of camera?.actors||[]){
    if(!a.occluded||!rendered.has(a.slot))continue;
    const p=players.find(p=>p.slot===a.slot);if(!p)continue;
    const x=(a.min[0]+a.max[0])*w*.5,y=a.min[1]*h;
    if(![x,y].every(Number.isFinite))continue;
    c.font=`600 ${Math.max(10,12*scale)}px system-ui`;c.textAlign="center";c.textBaseline="bottom";
    c.fillStyle=p.team==="CT"?"#4bb9ff":"#efb43f"; c.shadowColor="#111";c.shadowBlur=3;
    c.fillText((p.hotkey??"")+" "+p.name,x,y-3,Math.max((a.max[0]-a.min[0])*w*2,110*scale));drawn++;
  }
  c.restore();canvas.dataset.xrayActors=String(drawn);
}
