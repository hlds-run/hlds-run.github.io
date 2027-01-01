// Photo-only geometric aperture integration. Parallel lens positions
// preserve the chosen focus plane, not an arbitrary screen-space mask.
// A wider source frustum supplies valid pixels at shifted image edges.
const DEG=Math.PI/180;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const BOKEH_SHAPES=['Round','Triangle','Square','Hexagon','Star','Heart'];
export const PHOTO_DEFAULTS={dof:false,focus:256,aperture:35,shape:'Round',exposure:0,saturation:100,contrast:100,fisheye:0,chromatic:0,bloom:0,vignette:0,grain:0,warmth:0,tint:0};
// Color recipes shared in name and coefficients with GoldSrc Asset Studio.
export const PHOTO_GRADE_KEYS=['exposure','contrast','saturation','warmth','tint','vignette','grain'];
const neutralGrade=Object.fromEntries(PHOTO_GRADE_KEYS.map(k=>[k,PHOTO_DEFAULTS[k]]));
export const PHOTO_LOOKS=Object.freeze({
  Neutral:neutralGrade,
  'Cinematic':{exposure:0,contrast:118,saturation:82,warmth:-12,tint:4,vignette:32,grain:8},
  'Golden':{exposure:0.12,contrast:108,saturation:112,warmth:25,tint:0,vignette:18,grain:0},
  'Noir':{exposure:0,contrast:124,saturation:0,warmth:0,tint:0,vignette:45,grain:12},
  'Vintage':{exposure:0.04,contrast:84,saturation:72,warmth:18,tint:8,vignette:30,grain:15},
  'Cool Steel':{exposure:-0.12,contrast:116,saturation:64,warmth:-35,tint:-4,vignette:23,grain:3},
  'Sepia':{exposure:0.08,contrast:94,saturation:0,warmth:50,tint:10,vignette:30,grain:10},
  'Soft Matte':{exposure:0.18,contrast:74,saturation:83,warmth:8,tint:5,vignette:10,grain:5},
  'Vivid':{exposure:0.06,contrast:116,saturation:138,warmth:4,tint:0,vignette:8,grain:0},
  'Dark Drama':{exposure:-0.48,contrast:126,saturation:86,warmth:-14,tint:0,vignette:56,grain:6},
  'Bleach':{exposure:0.24,contrast:136,saturation:28,warmth:4,tint:-2,vignette:10,grain:12},
});
const PHOTO_LIMITS={focus:[16,4096],aperture:[0,100],exposure:[-2,2],saturation:[0,200],contrast:[50,150],fisheye:[-100,100],chromatic:[0,100],bloom:[0,100],vignette:[0,100],grain:[0,100],warmth:[-100,100],tint:[-100,100]};
export function blendPhotoLook(name,intensity=100){
 const look=Object.hasOwn(PHOTO_LOOKS,name)?PHOTO_LOOKS[name]:neutralGrade;
 const t=clamp(Number.isFinite(intensity)?intensity:100,0,100)/100;
 return Object.fromEntries(PHOTO_GRADE_KEYS.map(k=>[k,Math.round((neutralGrade[k]+(look[k]-neutralGrade[k])*t)*10000)/10000]));
}
export function normalizePhotoSettings(raw){
 const value=raw&&typeof raw==='object'?raw:{},optics={...PHOTO_DEFAULTS};
 for(const [k,[min,max]] of Object.entries(PHOTO_LIMITS))if(typeof value.optics?.[k]==='number'&&Number.isFinite(value.optics[k]))optics[k]=clamp(value.optics[k],min,max);
 if(typeof value.optics?.dof==='boolean')optics.dof=value.optics.dof;
 if(BOKEH_SHAPES.includes(value.optics?.shape))optics.shape=value.optics.shape;
 const intensity=Number.isFinite(value.intensity)?clamp(value.intensity,0,100):100;
 const look=Object.hasOwn(PHOTO_LOOKS,value.look)&&PHOTO_GRADE_KEYS.every(k=>Math.abs(optics[k]-blendPhotoLook(value.look,intensity)[k])<1e-6)?value.look:'Custom';
 return {optics,look:raw?look:'Neutral',intensity,grid:!!value.grid,bypass:!!value.bypass,resolution:value.resolution===2?2:1,tab:['camera','path','lens','grade','gif'].includes(value.tab)?value.tab:'camera',fov:Number.isFinite(value.fov)?clamp(value.fov,20,160):null};
}
const frac=x=>x-Math.floor(x);
function vertices(n,r=1){return Array.from({length:n},(_,i)=>{const a=Math.PI/2+i*Math.PI*2/n;return [Math.cos(a)*r,-Math.sin(a)*r];});}
const star=Array.from({length:10},(_,i)=>{const a=Math.PI/2+i*Math.PI/5,r=i%2?.43:1;return [Math.cos(a)*r,-Math.sin(a)*r];});
const heart=Array.from({length:64},(_,i)=>{const t=i/64*Math.PI*2;return [Math.sin(t)**3,-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/17];});
const polygons={Triangle:vertices(3),Hexagon:vertices(6),Star:star,Heart:heart};
function inside(x,y,poly){let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
export function insideAperture(shape,x,y){if(shape==='Square')return Math.abs(x)<=1&&Math.abs(y)<=1;if(polygons[shape])return inside(x,y,polygons[shape]);return x*x+y*y<=1;}
export function apertureSamples(shape,count){
 // Low-discrepancy R2 sampling with rejection preserves the mask's area.
 const samples=[];for(let i=0;samples.length<count&&i<4096;i++){
  const x=2*frac(.5+(i+1)*.7548776662466927)-1,y=2*frac(.5+(i+1)*.5698402909980532)-1;
  if(insideAperture(shape,x,y))samples.push([x,y]);
 }
 return samples;
}
export function cameraBasis(angles){const [p,y,r]=angles.map(a=>a*DEG),sp=Math.sin(p),cp=Math.cos(p),sy=Math.sin(y),cy=Math.cos(y),sr=Math.sin(r),cr=Math.cos(r);return {forward:[cp*cy,cp*sy,-sp],right:[-sr*sp*cy+cr*sy,-sr*sp*sy-cr*cy,-sr*cp],up:[cr*sp*cy+sr*sy,cr*sp*sy-sr*cy,cr*cp]};}
export function focusPlaneDistance(pose,origin){if(!pose||!origin)return null;const f=cameraBasis(pose.angles).forward,d=origin.reduce((s,v,i)=>s+(v-pose.origin[i])*f[i],0);return d>0?clamp(d,16,4096):null;}
export function photoLensPlan(pose,optics,w,h,count){
 const aperture=optics.dof?clamp(Number(optics.aperture)||0,0,100):0;
 if(!aperture)return {overscan:1,samples:[{pose,shift:[0,0]}]};
 const focus=clamp(Number(optics.focus)||256,16,4096),aspect=w/h;
 const baseTan=Math.tan(pose.fov*DEG/2),wideTan=baseTan*(aspect>1.5?aspect*.75:1),focal=w/(2*wideTan);
 // Bound both the camera's world-space aperture and projected radius.
 const radius=Math.min(24*aperture/100,focus*Math.min(w,h)*.07/focal),shiftRadius=focal*radius/focus;
 const overscan=Math.min(1.3,1+2*(shiftRadius+2)/Math.min(w,h));
 const widenedFov=Math.min(179,2*Math.atan(baseTan*overscan)/DEG);
 const realOverscan=Math.tan(widenedFov*DEG/2)/baseTan;
 const {right,up}=cameraBasis(pose.angles);
 return {overscan:realOverscan,samples:apertureSamples(optics.shape,count).map(([x,y])=>({pose:{...pose,fov:widenedFov,origin:pose.origin.map((o,i)=>o+radius*(x*right[i]-y*up[i]))},shift:[x*shiftRadius,y*shiftRadius]}))};
}
// Signed radial barrel/pincushion distortion in normalized image space.
 // Both rational polynomials are rotationally symmetric and monotonic; the
 // normalization keeps every sample in bounds without diagonal seams,
 // black corners, edge streaking or foldover at maximum strength.
export function warpPhotoUv(x,y,strength){
 const px=x*2-1,py=y*2-1,r2=px*px+py*py,a=Math.abs(strength)/100;
 const k=strength>=0?.55*a:.45*a;
 const scale=strength>=0?(1+k*r2)/(1+2*k):(1+k)/(1+k*r2);
 return [.5+.5*px*scale,.5+.5*py*scale];
}
const VERTEX=`#version 300 es
precision highp float;out vec2 uv;
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
const FRAGMENT=`#version 300 es
precision highp float;in vec2 uv;out vec4 result;uniform sampler2D image;uniform vec2 size;uniform vec4 optics;uniform vec4 grade;uniform float grain;uniform vec2 balance;
vec2 warp(vec2 u){vec2 p=u*2.-1.;float r2=dot(p,p);float k=abs(optics.x)*(optics.x>=0.?.55:.45);
 float scale=optics.x>=0.?(1.+k*r2)/(1.+2.*k):(1.+k)/(1.+k*r2);return .5+.5*p*scale;}
vec3 sampleAt(vec2 p){return texture(image,clamp(p,vec2(.0001),vec2(.9999))).rgb;}
vec3 linearRGB(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(vec3(.04045),c));}
vec3 displayRGB(vec3 c){c=max(c,vec3(0.));return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(vec3(.0031308),c));}
void main(){vec2 p=warp(uv),v=p-.5;vec2 shift=v*optics.y*.035;
 vec3 c=vec3(sampleAt(p+shift).r,sampleAt(p).g,sampleAt(p-shift).b);
 if(optics.z>0.){vec3 glow=vec3(0.);for(int i=0;i<8;i++){float a=float(i)*.78539816;vec2 d=vec2(cos(a),sin(a))*size.y*.012/size;vec3 s=sampleAt(p+d);glow+=max(s-vec3(.62),vec3(0.));}c+=glow*optics.z*.45;}
 if(grade.x!=0.)c=displayRGB(linearRGB(c)*exp2(grade.x));c=(c-.5)*grade.z+.5;float lum=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(lum),c,grade.y);c+=vec3(balance.x*.18+balance.y*.07,-balance.y*.12,-balance.x*.18+balance.y*.07);
 c*=1.-optics.w*smoothstep(.35,1.35,length((uv-.5)*2.));float noise=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;c+=noise*grain*.16;
 result=vec4(clamp(c,0.,1.),1.);}`;
let grading=null;
function gradeSurface(width,height){
 if(grading){if(grading.canvas.width!==width)grading.canvas.width=width;if(grading.canvas.height!==height)grading.canvas.height=height;return grading;}
 const canvas=new OffscreenCanvas(width,height),gl=canvas.getContext('webgl2',{alpha:false,preserveDrawingBuffer:true,antialias:false});
 if(!gl)throw Error('Photo grading needs WebGL 2');
 const compile=(type,code)=>{const s=gl.createShader(type);gl.shaderSource(s,code);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
 const v=compile(gl.VERTEX_SHADER,VERTEX),f=compile(gl.FRAGMENT_SHADER,FRAGMENT),program=gl.createProgram();gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
 const texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.deleteShader(v);gl.deleteShader(f);
 return grading={canvas,gl,program,texture,vao};
}
function applyEffects(source,optics){
 if(!optics.fisheye&&!optics.chromatic&&!optics.bloom&&!optics.vignette&&!optics.grain&&!optics.exposure&&!optics.warmth&&!optics.tint&&optics.saturation===100&&optics.contrast===100)return source;
 const {canvas,gl,program,texture,vao}=gradeSurface(source.width,source.height);
 gl.useProgram(program);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
 gl.uniform1i(gl.getUniformLocation(program,'image'),0);gl.uniform2f(gl.getUniformLocation(program,'size'),source.width,source.height);
 gl.uniform4f(gl.getUniformLocation(program,'optics'),optics.fisheye/100,optics.chromatic/100,optics.bloom/100,optics.vignette/100);
 gl.uniform4f(gl.getUniformLocation(program,'grade'),optics.exposure,optics.saturation/100,optics.contrast/100,0);gl.uniform1f(gl.getUniformLocation(program,'grain'),optics.grain/100);gl.uniform2f(gl.getUniformLocation(program,'balance'),(optics.warmth||0)/100,(optics.tint||0)/100);
 gl.bindVertexArray(vao);gl.viewport(0,0,source.width,source.height);gl.drawArrays(gl.TRIANGLES,0,3);
 return canvas;
}
// Render one recorded instant at a bounded number of lens positions. A
// high-quality PNG uses 48 samples, the interactive preview uses 12.
export async function renderPhotoFrame(canvas,draw,frame,slot,photo,width,height,canceled=()=>false){
 const settings=photo.bypass?PHOTO_DEFAULTS:photo.optics;
 const viewWidth=width,viewHeight=height,scale=photo.export?Math.min(photo.exportScale||1,3840/width,2160/height):1;
 width=Math.max(1,Math.round(width*scale));height=Math.max(1,Math.round(height*scale));
 // The recorded in-eye pipeline owns the weapon model, recoil and scope.
 // Positional aperture samples would force a free camera and reveal the body;
 // retain the recorded view and apply only image-space optics in that mode.
 const first=!!photo.firstPerson;
 const plan=photoLensPlan(photo.pose,first?{...settings,dof:false}:settings,width,height,photo.export?48:photo.realtime?4:12);
 const output=new OffscreenCanvas(width,height),ctx=output.getContext('2d',{alpha:false});
 if(!ctx)throw Error('Photo capture unavailable');
 const size={width,height},clean={...frame,replayViewportZoom:1,replayFirstPersonFov:null,replayXray:false,replayGazeBeams:false,replayFlash:false,replayMdlHitboxes:false,replayHistoricalPoses:false};
 let result,bitmap;
 const check=()=>{if(canceled())throw Error('Photo render superseded');};
 try{
  for(let i=0;i<plan.samples.length;i++){
   check();const {pose,shift}=plan.samples[i];result=draw({...clean,directorCamera:first?null:pose},slot,!first,i===0?size:undefined);if(first&&!result.camera)throw Error("Recorded first-person camera is unavailable at this time.");
   const sample=await createImageBitmap(canvas);
   try{check();ctx.globalAlpha=1/(i+1);ctx.drawImage(sample,(1-plan.overscan)*width/2+shift[0],(1-plan.overscan)*height/2+shift[1],width*plan.overscan,height*plan.overscan);}finally{sample.close();}
  }
  check();const graded=applyEffects(output,settings);bitmap=await createImageBitmap(graded);check();
 }catch(error){bitmap?.close();throw error;}
 finally{
  if(plan.samples.length>1||scale!==1)result=draw({...clean,directorCamera:first?null:photo.pose},slot,!first,{width:viewWidth,height:viewHeight});
 }
 return {...result,bitmap,photoSamples:plan.samples.length};
}
