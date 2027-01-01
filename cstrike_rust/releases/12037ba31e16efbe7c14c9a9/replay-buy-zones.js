// Static BSP buy-area geometry, never a live prediction of whether a player
// can actually purchase. Stock no-brush fallback is the horizontal projection
// of the native 200-unit 3D distance check around each corresponding spawn.
const colors={
  T:{fill:"rgba(246,171,74,0.12)",stroke:"rgba(249,183,91,0.38)"},
  CT:{fill:"rgba(91,163,251,0.12)",stroke:"rgba(114,179,255,0.38)"},
  both:{fill:"rgba(174,184,199,0.1)",stroke:"rgba(193,204,217,0.34)"},
};
function canvasFor(w,h){return typeof OffscreenCanvas==="function"?new OffscreenCanvas(w,h):Object.assign(document.createElement("canvas"),{width:w,height:h});}
const point=p=>Array.isArray(p)&&p.length>=2&&p.slice(0,2).every(v=>Number.isFinite(v)&&Math.abs(v)<1e6);
export function buyZoneLegend(data){
  if(!data?.areas?.length)return "";
  return data.method==="stockSpawnRadiusProjection"?"Buy areas · projected 200u spawn radius":"Buy zones · map BSP";
}
function polygon(path,poly,project){
  if(!Array.isArray(poly)||poly.length<3||poly.length>256||!poly.every(point))return false;
  // Consistent winding for the union with overlapping projected brush faces.
  const pts=poly.map(project);if(!pts.every(p=>p.every(Number.isFinite)))return false;
  const area=pts.reduce((a,p,i)=>{const q=pts[(i+1)%pts.length];return a+p[0]*q[1]-q[0]*p[1]},0);
  if(!Number.isFinite(area)||Math.abs(area)<1e-5)return false;
  if(area<0)pts.reverse();
  path.moveTo(...pts[0]);for(const p of pts.slice(1))path.lineTo(...p);path.closePath();return true;
}
function circle(path,zone,project){
  if(!point(zone.origin)||!Number.isFinite(zone.radius)||zone.radius!==200)return false;
  const p=project(zone.origin),e=project([zone.origin[0]+zone.radius,zone.origin[1],zone.origin[2]]),r=Math.hypot(e[0]-p[0],e[1]-p[1]);
  if(!p.every(Number.isFinite)||!Number.isFinite(r)||r<=0)return false;
  path.moveTo(p[0]+r,p[1]);path.arc(p[0],p[1],r,0,Math.PI*2);path.closePath();return true;
}
function layers(data,project){
  const fallback=data?.method==="stockSpawnRadiusProjection",explicit=data?.method==="bspBrush";
  if(!fallback&&!explicit)return [];
  const byTeam=new Map();
  for(const area of (Array.isArray(data.areas)?data.areas:[]).slice(0,512)){
    if(!Object.hasOwn(colors,area?.team))continue;
    if(!byTeam.has(area.team))byTeam.set(area.team,{path:new Path2D(),count:0});
    const row=byTeam.get(area.team);
    if(fallback&&area.source==="stockSpawnRadiusProjection"){if(circle(row.path,area,project))row.count++;}
    if(explicit&&area.source==="func_buyzone"&&Array.isArray(area.footprint)){
      let found=false;for(const poly of area.footprint.slice(0,4096))if(polygon(row.path,poly,project))found=true;
      if(found)row.count++;
    }
  }
  return [...byTeam].filter(([,row])=>row.count).map(([team,row])=>({...row,team,fallback}));
}
// Use the vector overview's own visible-world union. Older raster fallback
// supplies the same shapes used for its relief, so clip to those instead.
// This clips the shading to actual displayed map surfaces, not an asserted
// traversable purchase region; the original geometry is preserved in data.
function legacyOutline(data,relief){
  if(!Array.isArray(relief)||!relief.length)return null;
  const bounds=[];
  for(const a of data.areas){
    if(a.source==="func_buyzone"&&Array.isArray(a.footprint))for(const p of a.footprint){if(p.length>=3&&p.every(point)){const xs=p.map(q=>q[0]),ys=p.map(q=>q[1]);bounds.push([Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]);}}
    else if(a.source==="stockSpawnRadiusProjection"&&point(a.origin)&&a.radius===200){const [x,y]=a.origin;bounds.push([x-200,y-200,x+200,y+200]);}
  }
  const path=new Path2D();let count=0;
  for(const {poly} of relief){
    if(!Array.isArray(poly)||poly.length<3||!poly.every(point))continue;
    const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),a=Math.min(...xs),b=Math.min(...ys),x=Math.max(...xs),y=Math.max(...ys);
    if(bounds.some(([lx,ly,rx,ry])=>a<=rx&&x>=lx&&b<=ry&&y>=ly)&&polygon(path,poly,p=>p.slice(0,2)))count++;
  }
  return count?path:null;
}
function maskTransform(project,sx,sy){
  const o=project([0,0]),x=project([1,0]),y=project([0,1]),transform=[(x[0]-o[0])*sx,(x[1]-o[1])*sy,(y[0]-o[0])*sx,(y[1]-o[1])*sy,o[0]*sx,o[1]*sy];
  return transform.every(Number.isFinite)?transform:null;
}
// The two offscreen layers are reused per canvas, cached for static views,
// and rebuilt for a changing radar focus. Stroke only the exterior outline:
// drawing the full path then erasing its filled union prevents internal face
// seams and repeated overlapping spawn-circle lines.
export class BuyZoneLayer {
  constructor(){this.cache=new WeakMap();this.mask=null;}
  reset(){this.cache=new WeakMap();this.mask=null;}
  draw(c,project,data,w,h,compact=false,worldOutline=null,relief=null){
    if(!data?.areas?.length||!w||!h||!project)return 0;
    const canvas=c.canvas,width=canvas.width,height=canvas.height;
    if(!width||!height)return 0;
    if(this.mask?.data!==data||this.mask?.geometry!==(worldOutline||relief)){this.mask={data,geometry:worldOutline||relief,path:worldOutline||legacyOutline(data,relief)};}
    if(!this.mask.path)return 0;
    const anchors=[project([0,0]),project([100,100])].flat();if(!anchors.every(Number.isFinite))return 0;
    // CSS-space metadata depends only on the current affine map transform.
    const key=[width,height,w,h,compact,...anchors].join("/");
    let cached=this.cache.get(canvas);
    if(!cached||cached.width!==width||cached.height!==height){cached={width,height,image:canvasFor(width,height),scratch:canvasFor(width,height),key:null};this.cache.set(canvas,cached);}
    if(cached.key!==key||cached.data!==data||cached.mask!==this.mask.path){
      const image=cached.image.getContext("2d"),s=cached.scratch.getContext("2d"),paint=layers(data,project),transform=maskTransform(project,width/w,height/h);
      if(!transform)return 0;
      image.setTransform(1,0,0,1,0,0);image.clearRect(0,0,width,height);
      for(const row of paint){
        s.setTransform(1,0,0,1,0,0);s.clearRect(0,0,width,height);s.setTransform(width/w,0,0,height/h,0,0);
        s.globalCompositeOperation="source-over";s.lineWidth=compact?1.55:2.;s.lineJoin="round";
        s.setLineDash(row.fallback?[3,3]:[]);s.strokeStyle=colors[row.team].stroke;s.stroke(row.path);
        s.globalCompositeOperation="destination-out";s.fillStyle="#000";s.fill(row.path,"nonzero");
        s.globalCompositeOperation="source-over";s.fillStyle=colors[row.team].fill;s.fill(row.path,"nonzero");
        image.drawImage(cached.scratch,0,0);
      }
      // One shared mask pass clips all team overlays; no Path2D clone or
      // duplicate per-team clipping at every moving radar focus.
      image.globalCompositeOperation="destination-in";image.fillStyle="#000";image.setTransform(...transform);image.fill(this.mask.path,"nonzero");
      image.globalCompositeOperation="source-over";image.setTransform(1,0,0,1,0,0);
      cached.key=key;cached.data=data;cached.mask=this.mask.path;cached.count=paint.reduce((sum,row)=>sum+row.count,0);
    }
    if(cached.count)c.drawImage(cached.image,0,0,w,h);
    // Exact brush shapes are self-demonstrating; a radius fallback needs an
    // explicit qualification even in compact mode. The full map puts the label
    // beneath the existing elevation legend, clear of the lower rosters.
    if(cached.count&&data.method==="stockSpawnRadiusProjection"){
      const label=compact?"200u spawn projection":buyZoneLegend(data);
      c.save();c.font=`500 ${compact?8:10}px system-ui`;c.textAlign="left";c.textBaseline="bottom";
      c.fillStyle="rgba(182,195,212,0.76)";c.shadowColor="rgba(0,0,0,0.5)";c.shadowBlur=2;
      const x=compact?5:12,y=compact?h-4:79;if(c.measureText(label).width<w-2*x)c.fillText(label,x,y);c.restore();
    }
    return cached.count;
  }
}
