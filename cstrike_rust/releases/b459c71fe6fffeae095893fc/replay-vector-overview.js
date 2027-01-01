// Build immutable, consistently wound world-space paths. All surfaces in a
// height band are filled together (nonzero winding), so BSP splits never
// become visible seams. Reachability selects complete BSP faces, never clips them to grid cells.
const BAND=64;
function polygon(path,poly){
  if(poly.length<3||!poly.every(p=>p.length>=3&&p.every(Number.isFinite)))return false;
  let area=0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length];area+=a[0]*b[1]-b[0]*a[1];}
  if(Math.abs(area)<.01)return false;
  for(let i=0;i<poly.length;i++){const p=poly[area>0?i:poly.length-1-i];i?path.lineTo(p[0],p[1]):path.moveTo(p[0],p[1]);}path.closePath();return true;
}
function reachableSurface(poly,grid,step,verticalTolerance=48){
  const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),zs=poly.map(p=>p[2]);
  const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),z0=Math.min(...zs),z1=Math.max(...zs);
  function inside(x,y){let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])hit=!hit;}return hit;}
  const near=(x,y,n=1)=>{const a=Math.round(x/step),b=Math.round(y/step);for(let dx=-n;dx<=n;dx++)for(let dy=-n;dy<=n;dy++){const z=grid.get(`${a+dx}:${b+dy}`);if(z!==undefined&&z>=z0-verticalTolerance&&z<=z1+verticalTolerance)return true;}return false;};
  let covered=0,total=0;const stride=Math.max(step,step*Math.ceil(Math.sqrt((x1-x0)*(y1-y0)/(step*step*5000))));
  for(let y=Math.ceil(y0/stride)*stride;y<=y1;y+=stride)for(let x=Math.ceil(x0/stride)*stride;x<=x1;x+=stride)if(inside(x,y)){total++;if(near(x,y))covered++;}
  if(total>=5)return covered/total>=.27;
  return poly.some(p=>near(p[0],p[1],1))||near((x0+x1)/2,(y0+y1)/2,1);
}
export function vectorOverview(polygons,playable,filtered,details=[]){
  const groups=new Map(),outline=new Path2D();let count=0;
  const grid=filtered?new Map(playable.cells.map(([x,y,z])=>[`${Math.round(x/playable.step)}:${Math.round(y/playable.step)}`,z])):null;
  for(const poly of polygons){if(!poly.length)continue;if(grid&&!reachableSurface(poly,grid,playable.step))continue;
    const z=poly.reduce((n,p)=>n+p[2],0)/poly.length,key=Math.floor(z/BAND);if(!Number.isFinite(key))continue;
    let band=groups.get(key);if(!band)groups.set(key,band={key,z:key*BAND+BAND/2,path:new Path2D(),faces:0});
    if(polygon(band.path,poly)){polygon(outline,poly);band.faces++;count++;}}
  const bands=[...groups.values()].filter(b=>b.faces).sort((a,b)=>a.z-b.z);
  const brushes=[];
  for(const d of details){const path=new Path2D();let n=0;for(const p of d.polys||[])if((!grid||reachableSurface(p,grid,playable.step,d.kind==='obstacle'?240:48))&&polygon(path,p))n++;if(d.segment&&(!grid||reachableSurface(d.polys[0],grid,playable.step,64))){const [a,b]=d.segment;path.moveTo(a[0],a[1]);path.lineTo(b[0],b[1]);n++;}if(n)brushes.push({...d,path});}
  return {bands,outline,count,brushes};
}
export function drawVectorOverview(c,geometry,project,range,{solo=false,compact=false,strokeScale=1}={}){
  const o=project([0,0]),x=project([1,0]),y=project([0,1]),scale=Math.abs(x[0]-o[0]);
  if(!scale||!geometry.bands.length)return;
  const [low,high]=range,span=Math.max(128,high-low),bound=(v)=>Math.max(0,Math.min(1,v));
  c.save();c.transform(x[0]-o[0],x[1]-o[1],y[0]-o[0],y[1]-o[1],o[0],o[1]);
  c.lineWidth=(compact?1.5:2.2)/(scale*strokeScale);c.strokeStyle='#9593a0';c.stroke(geometry.outline);
  c.lineJoin='round';c.lineCap='round';
  for(const b of geometry.bands){
    c.save();
    const z=bound((b.z-low)/span);

    if(solo){const a=z<.5?[38,66,100]:[47,118,123],d=z<.5?[47,118,123]:[177,146,91],t=z<.5?z*2:(z-.5)*2;c.fillStyle=`rgb(${a.map((v,i)=>Math.round(v+(d[i]-v)*t)).join(',')})`;}
    else{const base=Math.round(41+z*29);c.fillStyle=`rgb(${base},${base+2},${base+8})`;}
    c.fill(b.path,'nonzero');c.restore();
  }
  // Static BSP detail footprints, not replayed door states. Group obstacle
  // faces by semantic kind and fill as a union; split faces do not add seams.
  for(const kind of ['tread','brush','obstacle','door','doorTexture','ladder']){
    const group=new Path2D();let n=0;for(const brush of geometry.brushes)if(brush.kind===kind){group.addPath(brush.path);n++;}if(!n)continue;
    c.fillStyle=kind==='ladder'?'#c2b9a2':kind==='door'?'#9b95a9':kind==='obstacle'?'#1a1b22':kind==='tread'?'#4c4a56':'#615b69';
    c.globalAlpha=kind==='ladder'?.96:kind==='door'?.9:kind==='obstacle'?1:.58;
    if(kind==='doorTexture'){c.strokeStyle='#a5a0ae';c.globalAlpha=.85;c.lineWidth=(compact?1:1.55)/(scale*strokeScale);c.stroke(group);continue;}
    if(kind==='obstacle'||kind==='door'){c.strokeStyle='#92909c';c.lineWidth=(compact?1.0:1.5)/(scale*strokeScale);c.stroke(group);}
    c.fill(group,'nonzero');
  }
  c.restore();
}
