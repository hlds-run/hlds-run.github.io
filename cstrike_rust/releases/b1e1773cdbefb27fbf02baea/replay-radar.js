import {recordedCameraPlayer} from "./replay-hud.js";
// Local entity snapshots in POV demos can contain a zero-origin placeholder.
 // In the recorded player's own view, use the same predicted position for
 // both overview modes; the camera cone must not point from another location.
export function radarActors(snapshot,state=null,meta=null){
  const players=snapshot?.players||[],pov=snapshot?.pov;
  if(!pov||pov.intermission||recordedCameraPlayer(pov)!==pov.slot||
     !pov.simulationOrigin?.every(Number.isFinite)||pov.simulationOrigin.length!==3)return players;
  const actor=players.find(p=>p.slot===pov.slot),identity=snapshot.roster?.find(p=>p.slot===pov.slot);
  const local={...actor,slot:pov.slot,name:actor?.name||identity?.name||"Recorded POV",origin:pov.simulationOrigin,angles:pov.angles,
    health:pov.health??actor?.health,solid:pov.health>0?2:actor?.solid};
  const actual=actor?players.map(p=>p===actor?local:p):[local,...players];
  // Radar packets carry the recorder's own last received teammate position,
  // including actors outside packet visibility. Never fabricate an angle,
  // overwrite a visible entity, or show old positions after a camera switch.
  const team=state?.teams?.[pov.slot];
  if(meta?.hltv!==false||pov.slot!==meta.localSlot||pov.spectator||pov.health<=0||!["CT","TERRORIST"].includes(team))return actual;
  const now=snapshot.time,seen=new Set(actual.map(p=>p.slot));
  for(const [key,r] of Object.entries(state.radarPositions||{})){
    const slot=+key,age=now-r.time,flags=state.attrs?.[slot]??null,health=state.health?.[slot]??null;
    if(seen.has(slot)||r.recipient!==pov.slot||state.teams[slot]!==team||state.spectating?.[slot]||flags&1||health===0||!(age>=0&&age<=2.5))continue;
    const identity=snapshot.roster?.find(p=>p.slot===slot);if(!identity)continue;
    actual.push({slot,name:identity.name,team,origin:r.origin,health,flags,radarPositionOnly:true,radarTime:r.time});
  }
  return actual;
}
// A compact vector C4 pictogram stays legible at radar size. The planted
// pulse follows replay time (including seeks and playback speed), not a second
// animation loop, so paused frames remain still.
export function bombPulse(elapsed){
  const t=Number.isFinite(elapsed)?Math.max(0,elapsed):0;
  return .5+.5*Math.cos(t*2*Math.PI/1.1);
}
export function drawRadarBomb(c,x,y,size,state,elapsed=0){
  const planted=state==="planted",pulse=planted?bombPulse(elapsed):0;
  c.save();c.translate(x,y);
  if(planted){
    // Fixed-size soft red glow; the planted icon never emits radar rings.
    c.shadowColor="#ff403d";c.shadowBlur=3+4*pulse;
    c.globalAlpha=.64+.36*pulse;
  }
  c.scale(size/16,size/16);
  c.fillStyle=planted?"#ff7666":"#edb45b";c.strokeStyle="#111923";c.lineWidth=1.4;c.lineJoin="round";
  // Case, loops/wires and keypad. No letter shorthand or competing labels.
  c.beginPath();if(c.roundRect)c.roundRect(-6,-5,12,12,2);else c.rect(-6,-5,12,12);c.fill();c.stroke();
  c.strokeStyle=planted?"#ffc4ac":"#f8d48b";c.lineWidth=1.7;c.beginPath();c.moveTo(-4,-5);c.lineTo(-4,-8);c.lineTo(1,-8);c.lineTo(3,-5);c.stroke();
  c.shadowBlur=0;c.fillStyle="#282b31";c.fillRect(-3,-2,6,2.4);
  for(let col=0;col<2;col++)for(let row=0;row<2;row++)c.fillRect(-2.8+3.1*col,1.3+2.6*row,2.5,1.8);
  c.restore();
}
const validOrigin=p=>Array.isArray(p?.origin)&&p.origin.length>=2&&p.origin.slice(0,2).every(Number.isFinite);
const liveActor=p=>validOrigin(p)&&!(p.flags&1)&&!(Number.isFinite(p.health)&&p.health<=0)&&p.solid!==0;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
// Focus in full-map pixel coordinates: a cached static raster can be panned
// and scaled while actor glyphs remain at their original readable size.
export function radarFocus(previous,w,h,points,time){
  const maxZoom=3,margin=Math.min(24,Math.min(w,h)*.18);
  if(!points.length)return {x:w/2,y:h/2,zoom:1,time,w,h};
  const minX=Math.min(...points.map(p=>p[0])),maxX=Math.max(...points.map(p=>p[0])),
    minY=Math.min(...points.map(p=>p[1])),maxY=Math.max(...points.map(p=>p[1]));
  const fit=Math.min(maxZoom,(w-2*margin)/Math.max(1,maxX-minX),(h-2*margin)/Math.max(1,maxY-minY));
  // Do not crop a broadly spread opening: retain the complete map until
  // the combat envelope comfortably fits a closer view.
  const targetZoom=Math.min(fit*.94,1+Math.max(0,fit-1.6)*1.3);
  // A central spread already occupying the full map should keep the familiar
  // overview; large spreads always get enough room rather than clipping.
  const targetX=targetZoom<=1.05?w/2:(minX+maxX)/2;
  const targetY=targetZoom<=1.05?h/2:(minY+maxY)/2;
  const dt=time-(previous?.time??time);
  const fresh=!previous||previous.w!==w||previous.h!==h||dt<0||dt>1.5;
  const smoothing=fresh?1:1-Math.exp(-dt/0.55);
  const zoom=fresh?targetZoom:Math.min(fit,previous.zoom+(targetZoom-previous.zoom)*smoothing);
  const halfX=(w/2-margin)/zoom,halfY=(h/2-margin)/zoom;
  const x=clamp(fresh?targetX:previous.x+(targetX-previous.x)*smoothing,maxX-halfX,minX+halfX);
  const y=clamp(fresh?targetY:previous.y+(targetY-previous.y)*smoothing,maxY-halfY,minY+halfY);
  return {x,y,zoom,time,w,h};
}
// Smooth the sampled elevation field in world units, not screen pixels.
// Premultiplied sums keep missing neighbours from appearing as low floors.
// The reachable mask is never expanded: smoothing only feathers its interior;
// exact vector BSP coverage is applied separately, after this operation.
export function smoothReachableField(data,width,height,radius){
  radius=Math.max(1,Math.round(radius));
  const n=width*height,side=2*radius+1,area=side*side;
  const hAlpha=new Float32Array(n),hDepth=new Float32Array(n);
  const a=new Uint8ClampedArray(n),z=new Uint8ClampedArray(n);
  for(let y=0;y<height;y++){
    let sumA=0,sumZ=0;
    for(let x=0;x<=Math.min(radius,width-1);x++){
      const i=4*(y*width+x),v=data[i+3];sumA+=v;sumZ+=v*data[i];
    }
    for(let x=0;x<width;x++){
      const j=y*width+x;hAlpha[j]=sumA;hDepth[j]=sumZ;
      const left=x-radius,right=x+radius+1;
      if(left>=0){const i=4*(y*width+left),v=data[i+3];sumA-=v;sumZ-=v*data[i];}
      if(right<width){const i=4*(y*width+right),v=data[i+3];sumA+=v;sumZ+=v*data[i];}
    }
  }
  for(let x=0;x<width;x++){
    let sumA=0,sumZ=0;
    for(let y=0;y<=Math.min(radius,height-1);y++){const j=y*width+x;sumA+=hAlpha[j];sumZ+=hDepth[j];}
    for(let y=0;y<height;y++){
      const j=y*width+x,original=data[4*j+3];
      if(original&&sumA>0){
        const t=clamp((sumA/(255*area)-.32)/.44,0,1);
        a[j]=original*t*t*(3-2*t);
        z[j]=sumZ/sumA;
      }
      const top=y-radius,bottom=y+radius+1;
      if(top>=0){const k=top*width+x;sumA-=hAlpha[k];sumZ-=hDepth[k];}
      if(bottom<height){const k=bottom*width+x;sumA+=hAlpha[k];sumZ+=hDepth[k];}
    }
  }
  return {a,z};
}
// One immutable static raster per map/viewport size. Playback updates only an
// image blit and the recorded actors, not thousands of BSP face paths each frame.
export class ReplayRadar {
  constructor() {
    this.polygons = [];
    this.sites = [];
    this.landmarks = [];
    this.bounds = null;
    this.relief = [];
    this.heightRange = [0,1];
    this.cache = new WeakMap();
    this.rasters = 0;
    this.playable = null;
    this.geometryMode = "playable";
    this.focus = null;
  }
  resetFocus(){this.focus=null;}
  setMap(polygons = [], sites = [], landmarks = [], playable = null) {
    this.polygons = polygons;
    this.sites = sites;
    this.landmarks=landmarks;
    this.playable=playable;
    this.rebuildGeometry();
  }
  setGeometryMode(mode){this.geometryMode=mode;this.rebuildGeometry();}
  rebuildGeometry(){
    const polygons=this.polygons;
    const playable=this.geometryMode==="playable"&&this.playable?.cells?.length>=30;
    this.filtered=!!playable;
    const radius=playable?this.playable.step*.5+12:0;
    const shapes=playable?this.playable.cells.map(([x,y,z])=>[[x-radius,y-radius,z],[x+radius,y-radius,z],[x+radius,y+radius,z],[x-radius,y+radius,z]]):polygons;
    this.cache = new WeakMap();
    this.resetFocus();
    this.bounds = null;
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const poly of shapes)
      for (const p of poly) {
        if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
        minX = Math.min(minX, p[0]);
        minY = Math.min(minY, p[1]);
        maxX = Math.max(maxX, p[0]);
        maxY = Math.max(maxY, p[1]);
      }
    if (Number.isFinite(minX) && maxX > minX && maxY > minY)
      this.bounds = { minX, minY, maxX, maxY };
    // Draw the higher face last. The height field is derived from the exact
    // recorded map surfaces, not from invented routes or an external image.
    this.relief = shapes.filter(poly=>poly.length>=3&&poly.every(p=>Number.isFinite(p[2])))
      .map(poly=>({poly,z:poly.reduce((sum,p)=>sum+p[2],0)/poly.length}))
      .sort((a,b)=>a.z-b.z);
    const elevations=this.relief.map(f=>f.z);
    const percentile=q=>elevations[Math.floor((elevations.length-1)*q)];
    this.heightRange=elevations.length?[percentile(.02),percentile(.98)]:[0,1];

  }
  projection(width, height, players = [], compact = false) {
    let b = this.bounds;
    if (!b) {
      const points = players
        .map((p) => p.origin)
        .filter(
          (p) =>
            Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]),
        );
      if (!points.length) return null;
      b = {
        minX: Math.min(...points.map((p) => p[0])),
        maxX: Math.max(...points.map((p) => p[0])),
        minY: Math.min(...points.map((p) => p[1])),
        maxY: Math.max(...points.map((p) => p[1])),
      };
    }
    const scale = Math.min(
      (width * (compact ? 0.87 : 0.82)) / Math.max(500, b.maxX - b.minX),
      (height * (compact ? 0.87 : 0.88)) / Math.max(500, b.maxY - b.minY),
    );
    const cx = (b.minX + b.maxX) / 2,
      cy = (b.minY + b.maxY) / 2;
    return (p) => [
      width / 2 + (p[0] - cx) * scale,
      height / 2 - (p[1] - cy) * scale,
    ];
  }
  raster(canvas, w, h, ratio, project, compact) {
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    let cached = this.cache.get(canvas);
    if (cached?.width === width && cached?.height === height)
      return cached.image;
    const image =
      typeof OffscreenCanvas === "function"
        ? new OffscreenCanvas(width, height)
        : Object.assign(document.createElement("canvas"), { width, height });
    const c = image.getContext("2d");
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.fillStyle = compact ? "#111721" : "#0c111a";
    c.fillRect(0, 0, w, h);
    // Rasterize once at device resolution, encoding elevation in grayscale.
    // Neighbouring pixel height differences form a stable directional relief,
    // a thin silhouette border, and dark ledges instead of triangle seams.
    const heightCanvas=typeof OffscreenCanvas==="function"?new OffscreenCanvas(width,height):
      Object.assign(document.createElement("canvas"),{width,height});
    const depth=heightCanvas.getContext("2d",{willReadFrequently:true});
    depth.setTransform(ratio,0,0,ratio,0,0);
    const [low,high]=this.heightRange,span=Math.max(128,high-low);
    for(const {poly,z} of this.relief){
      const elevation=Math.round(12+220*Math.max(0,Math.min(1,(z-low)/span)));
      depth.fillStyle=`rgb(${elevation},${elevation},${elevation})`;
      if(this.filtered){const a=project(poly[0]),b=project(poly[2]);depth.fillRect(Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]));}
      else {depth.beginPath();poly.forEach((p,i)=>{const [x,y]=project(p);i?depth.lineTo(x,y):depth.moveTo(x,y)});depth.closePath();depth.fill();depth.strokeStyle=depth.fillStyle;depth.lineWidth=.55;depth.stroke();}
    }
    let filteredField=null;
    if(this.filtered){
      // Preserve actual BSP surface boundaries while removing disconnected
      // rooftops and technical islands outside the reachable collision sketch.
      const mask=typeof OffscreenCanvas==="function"?new OffscreenCanvas(width,height):Object.assign(document.createElement("canvas"),{width,height});
      const mc=mask.getContext("2d",{willReadFrequently:true});mc.setTransform(ratio,0,0,ratio,0,0);mc.fillStyle="#fff";
      // Union consistently wound vector paths in one fill. Individually
      // antialiased adjacent faces otherwise leave dark triangle seams.
      mc.beginPath();
      for(const poly of this.polygons){
        let signedArea=0;
        for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];signedArea+=a[0]*b[1]-b[0]*a[1];}
        for(let i=0;i<poly.length;i++){
          const [x,y]=project(poly[signedArea>=0?i:poly.length-1-i]);
          i?mc.lineTo(x,y):mc.moveTo(x,y);
        }
        mc.closePath();
      }
      mc.fill("nonzero");
      const origin=project([0,0]),step=project([this.playable.step,0]);
      const pixelRadius=Math.max(1,Math.round(Math.abs(step[0]-origin[0])*ratio*1.25));
      filteredField=smoothReachableField(depth.getImageData(0,0,width,height).data,width,height,pixelRadius);
      const vectorMask=mc.getImageData(0,0,width,height).data;
      for(let j=0;j<filteredField.a.length;j++)filteredField.a[j]*=vectorMask[j*4+3]/255;
    }
    const heights=filteredField?null:depth.getImageData(0,0,width,height).data;
    const al=i=>filteredField?filteredField.a[i/4]:heights[i+3];
    const elevation=i=>filteredField?filteredField.z[i/4]:heights[i];
    const output=c.getImageData(0,0,width,height);
    const pixels=output.data;
    const offset=Math.max(1,Math.round(ratio*(compact ? .36 : 1)));
    const at=(x,y)=>4*(Math.max(0,Math.min(height-1,y))*width+Math.max(0,Math.min(width-1,x)));
    for(let y=0;y<height;y++)for(let x=0;x<width;x++){
      const i=at(x,y),alpha=al(i)/255;
      const l=at(x-offset,y),r=at(x+offset,y),u=at(x,y-offset),d=at(x,y+offset);
      const near=Math.max(al(l),al(r),al(u),al(d));
      if(alpha===0){
        if(!this.filtered&&near>15){
          const a=near/255*.5;
          pixels[i]=Math.round(13+57*a);pixels[i+1]=Math.round(19+68*a);pixels[i+2]=Math.round(29+80*a);
        }
        continue;
      }
      const z=elevation(i)/255;
      // Do not mistake a floor's silhouette for a sudden elevation change.
      const dz=j=>al(j)>15?elevation(j):elevation(i);
      const gx=(dz(r)-dz(l))/255,gy=(dz(d)-dz(u))/255;
      const outline=1-Math.min(al(l),al(r),al(u),al(d))/255;
      const ledge=Math.min(1,Math.hypot(gx,gy)*3);
      const directional=Math.max(-20,Math.min(24,18*(gx+gy)));
      const base=37+z*48+directional-ledge*6;
      const edge=outline*(compact ? 30 : 48) + ledge*10;
      pixels[i]=Math.round(13*(1-alpha)+(base+edge)*alpha);
      pixels[i+1]=Math.round(19*(1-alpha)+(base+11+edge)*alpha);
      pixels[i+2]=Math.round(29*(1-alpha)+(base+25+edge)*alpha);
      pixels[i+3]=255;
    }
    c.putImageData(output,0,0);
    if(!compact){
      const labels={ct:"#8ac9ff",t:"#ffd07b",hostage:"#c3b6ff",rescue:"#72e1a3",vip:"#d5b6ff"};
      for(const point of this.landmarks){
        const [x,y]=project(point.origin);
        if(!Number.isFinite(x)||!Number.isFinite(y)) continue;
        c.fillStyle=labels[point.kind]||"#d6e0e9";
        c.strokeStyle="#131c2c";c.lineWidth=2;
        c.beginPath();c.arc(x,y,5,0,Math.PI*2);c.stroke();c.fill();
        c.font="600 12px system-ui";c.textAlign="center";c.textBaseline="bottom";
        c.lineWidth=3;c.strokeText(point.label,x,y-9);c.fillText(point.label,x,y-9);
      }
      c.font="bold 12px system-ui";c.fillStyle="#aebed2";c.textAlign="left";c.fillText("N ↑",12,20);
      c.font="11px system-ui";c.fillText("ELEVATION",12,40);
      const gradient=c.createLinearGradient(12,0,112,0);gradient.addColorStop(0,"#253044");gradient.addColorStop(1,"#5b6680");
      c.fillStyle=gradient;c.fillRect(12,45,100,5);
      c.fillStyle="#aebed2";c.fillText("LOW",12,63);c.fillText("HIGH",85,63);
    }
    this.cache.set(canvas, { image, width, height });
    this.rasters++;
    return image;
  }
  drawSites(c,project,compact,w){
    for (const site of this.sites) {
      let x, y;
      c.strokeStyle = "#ff9072";
      c.fillStyle = "#b7443b50";
      c.lineWidth = compact ? 1 : 1.6;
      if (site.mins && site.maxs) {
        const [x0, y0] = project(site.mins),
          [x1, y1] = project(site.maxs);
        const left = Math.min(x0, x1),
          top = Math.min(y0, y1),
          width = Math.max(6, Math.abs(x1 - x0)),
          height = Math.max(6, Math.abs(y1 - y0));
        c.fillRect(left, top, width, height);
        c.strokeRect(left, top, width, height);
        x = left + width / 2;
        y = top + height / 2;
      } else if (site.origin) {
        [x, y] = project(site.origin);
        c.beginPath();
        c.arc(x, y, compact ? 5 : 9, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      c.font = "bold " + (compact ? 10 : 17) + "px system-ui";
      c.fillStyle = "#ff9e86";
      c.textAlign = "center";
      c.textBaseline = "middle";
      if(!compact || (w>=140 && /^[AB]$/i.test(site.label||""))) c.fillText(site.label || "Site", x, y);
    }
  }
  draw(canvas, players, selected, compact = false, camera = null, effects = [], entities = [], time = 0) {
    const ratio = Math.min(compact?3:2, devicePixelRatio || 1),
      w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const c = canvas.getContext("2d");
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    const baseProject = this.projection(w, h, players, compact);
    let project=baseProject;
    const bomb=effects.findLast(e=>e.kind==="bomb"&&validOrigin(e));
    if(compact&&baseProject&&this.bounds){
      const points=players.filter(liveActor).map(p=>baseProject(p.origin));
      if(bomb?.planted)points.push(baseProject(bomb.origin));
      const focus=this.focus=radarFocus(this.focus,w,h,points,time);
      project=p=>{const [x,y]=baseProject(p);return [w/2+(x-focus.x)*focus.zoom,h/2+(y-focus.y)*focus.zoom];};
      canvas.dataset.focusZoom=focus.zoom.toFixed(3);
      canvas.dataset.focusCenter=JSON.stringify([focus.x,focus.y]);
    }else{
      delete canvas.dataset.focusZoom;delete canvas.dataset.focusCenter;
    }
    c.fillStyle = compact ? "#111721" : "#0c111a";
    c.fillRect(0, 0, w, h);
    if (!project) return;
    if (this.bounds) {
      // Oversample the compact map once (bounded to ~2M pixels), so a
      // zoomed combat area stays crisp without rebuilding BSP raster paths.
      const rasterRatio=compact?Math.max(ratio,Math.min(ratio*3,1400/Math.max(w,h))):ratio;
      const image = this.raster(canvas, w, h, rasterRatio, baseProject, compact);
      if(compact&&this.focus){
        const {x,y,zoom}=this.focus;
        c.drawImage(image,w/2-x*zoom,h/2-y*zoom,w*zoom,h*zoom);
      } else c.drawImage(image, 0, 0, w, h);
      this.drawSites(c,project,compact,w);
    }
    const selectedPlayer =
      players.find((p) => p.slot === selected) ||
      (!selected ? players[0] : null);
    if (camera && selectedPlayer) {
      const [x, y] = project(camera.origin),
        yaw = ((camera.angles[1] || 0) * Math.PI) / 180;
      const r = compact ? 22 : 34;
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, r, -yaw - 0.46, -yaw + 0.46);
      c.closePath();
      c.fillStyle = "#d6e5ff29";
      c.fill();
    }
    // Utility markers use only positions/resources present in the recording.
    const utilityStyle={bomb:"#ffb64a",smokeGrenade:"#aab6c9",smoke:"#aab6c9",flash:"#fff1a0",explosion:"#ff8155",hegrenade:"#ff8155",flashbang:"#fff1a0",smokegrenade:"#aab6c9"};
    const carried=players.some(p=>p.flags!=null&&(p.flags&2)&&!(p.flags&1)&&p.health!==0&&p.solid!==0);
    let worldBomb=null;
    for(const e of entities){
      const name=/^models\/w_(flashbang|hegrenade|smokegrenade|backpack|c4)\.mdl$/i.exec(e.model||"")?.[1]?.toLowerCase();
      if(!name||!e.origin?.slice(0,2).every(Number.isFinite))continue;
      if(name==="backpack"||name==="c4"){
        if(!bomb&&!carried&&!worldBomb)worldBomb=e;continue;
      }
      const [x,y]=project(e.origin);
      c.fillStyle=utilityStyle[name]||"#ffb64a";
      c.strokeStyle="#0a111b";c.lineWidth=1;
      c.beginPath();c.arc(x,y,compact?3:5,0,Math.PI*2);c.fill();c.stroke();
    }
    for(const effect of effects){
      if(effect.kind==="bomb"||!utilityStyle[effect.kind]||!effect.origin?.slice(0,2).every(Number.isFinite))continue;
      const [x,y]=project(effect.origin);
      c.beginPath();c.arc(x,y,(effect.kind==="smoke"||effect.kind==="smokeGrenade")?(compact?13:24):(compact?5:10),0,Math.PI*2);
      c.fillStyle=utilityStyle[effect.kind]+"55";c.fill();
      c.strokeStyle=utilityStyle[effect.kind];c.lineWidth=1.5;c.stroke();
    }
    for (const p of players) {
      if (!p.origin?.slice(0, 2).every(Number.isFinite)) continue;
      const [x, y] = project(p.origin),
        color =
          p.team === "CT"
            ? "#78b5e7"
            : p.team === "TERRORIST"
              ? "#edb45b"
              : "#b9c9d6";
      const chosen = p === selectedPlayer,
        dead =
          (p.flags !== null && p.flags & 1) ||
          (p.health !== null && p.health <= 0) ||
          p.solid === 0;
      const angle = ((p.angles?.[1] || 0) * Math.PI) / 180;
      c.globalAlpha = dead ? 0.36 : chosen ? 1 : compact ? 0.88 : 1;
      const radius = compact ? (chosen ? 5 : 3.5) : chosen ? 7 : 4.5;
      if (!dead&&!p.radarPositionOnly) {
        c.strokeStyle = color;
        c.lineWidth = compact ? 1.5 : 2;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(
          x + Math.cos(angle) * (compact ? 9 : 14),
          y - Math.sin(angle) * (compact ? 9 : 14),
        );
        c.stroke();
      }
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, radius, 0, Math.PI * 2);
      if(p.radarPositionOnly){c.strokeStyle=color;c.lineWidth=1.5;c.stroke();c.globalAlpha*=.48;}
      c.fill();
      if (chosen) {
        c.strokeStyle = "#fff";
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(x, y, radius + 2, 0, Math.PI * 2);
        c.stroke();
      }
      if (!compact || chosen) {
        c.fillStyle = "#0c111a";
        c.font = "bold " + (compact ? 7 : 8) + "px system-ui";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(String(p.hotkey ?? p.slot), x, y);
      }
      if(!dead&&!bomb&&p.flags!=null&&(p.flags&2)){
        drawRadarBomb(c,x+radius+4,y-radius-4,compact?13:17,"carried");
      }
      if(Number(p.flashAlpha)>10){
        c.beginPath();c.arc(x,y,radius+4,0,Math.PI*2);
        c.strokeStyle="#fff";c.lineWidth=2;c.stroke();
      }
      if (chosen && !compact) {
        c.fillStyle = "#fff";
        c.font = "12px system-ui";
        c.fillText(p.name, x, y - 14);
      }
    }
    c.globalAlpha = 1;
    const ground=bomb||worldBomb;
    if(ground){
      const [x,y]=project(ground.origin),state=bomb?.planted?"planted":"dropped";
      drawRadarBomb(c,x,y,compact?16:22,state,time-(ground.time??time));
      canvas.dataset.bomb=state;
      if(state==="planted")canvas.dataset.bombPulse=bombPulse(time-(ground.time??time)).toFixed(3);
      else delete canvas.dataset.bombPulse;
    }else{
      canvas.dataset.bomb=carried?"carried":"none";delete canvas.dataset.bombPulse;
    }
    canvas.dataset.staticRasters = String(this.rasters);
    canvas.dataset.players = String(players.length);
    canvas.dataset.radarReceipts=JSON.stringify(players.filter(p=>p.radarPositionOnly).map(p=>({slot:p.slot,time:p.radarTime,origin:p.origin})));
    canvas.dataset.sites = String(this.sites.length);
    canvas.dataset.reliefFaces=String(this.relief.length);
    canvas.dataset.geometry=this.filtered?"playable":"all";
    canvas.dataset.landmarks=String(this.landmarks.length);
    canvas.dataset.utility=String(effects.length);
  }
}
