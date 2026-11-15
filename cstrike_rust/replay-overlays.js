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
// Offline replay visibility overlay. These are projected recorded actor
// bounds, not yet depth-independent model silhouettes.
export function drawXray(canvas,camera,players,enabled){
  if(!enabled)return;
  const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
  const scale=Math.max(1,w/1280);
  c.save();c.lineWidth=1.5*scale;c.lineJoin="round";
  let drawn=0;
  for(const a of camera?.actors||[]){
    if(!a.occluded)continue;
    const p=players.find(p=>p.slot===a.slot);
    if(!p)continue;
    const [x0,y0]=a.min,[x1,y1]=a.max;
    const x=x0*w,y=y0*h,aw=(x1-x0)*w,ah=(y1-y0)*h;
    if(aw<2||ah<3||![x,y,aw,ah].every(Number.isFinite))continue;
    const tint=p.team==="CT"?"#4bb9ff":p.team==="TERRORIST"?"#efb43f":"#b9d1e6";
    c.strokeStyle=tint;c.fillStyle=tint+"14";c.fillRect(x,y,aw,ah);
    const edge=Math.min(aw,ah)*.24;
    c.beginPath();
    for(const [xx,yy,sx,sy] of [[x,y,1,1],[x+aw,y,-1,1],[x,y+ah,1,-1],[x+aw,y+ah,-1,-1]]){
      c.moveTo(xx+sx*edge,yy);c.lineTo(xx,yy);c.lineTo(xx,yy+sy*edge);
    }
    c.stroke();c.font=`600 ${Math.max(10,12*scale)}px system-ui`;
    c.textAlign="center";c.textBaseline="bottom";c.fillStyle=tint;
    c.fillText((p.hotkey??"")+" "+p.name,x+aw/2,y-3,Math.max(aw*2,110*scale));
    drawn++;
  }
  c.restore();canvas.dataset.xrayActors=String(drawn);
}
