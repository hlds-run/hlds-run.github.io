// Read only validated GoldSrc BSP v30 geometry and entity class/model/origin.
// This is an optional presentation layer; malformed or oversized detail data
// is omitted, not allowed to prevent replay/map loading.
export function overviewDetails(bytes){
  try{
    const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),i=o=>v.getInt32(o,true),u=o=>v.getUint16(o,true),f=o=>v.getFloat32(o,true);
    if(v.byteLength<124||i(0)!==30)return [];
    function lump(n,size){const o=i(4+n*8),len=i(8+n*8);if(o<0||len<0||o+len>v.byteLength||len%size)throw Error('Invalid BSP lump');return {o,n:len/size};}
    const ent=lump(0,1),verts=lump(3,12),faces=lump(7,20),edges=lump(12,4),surf=lump(13,4),models=lump(14,64),tex=lump(2,1),texinfo=lump(6,40);
    if(ent.n>2e6||models.n>4096)return [];
    const source=new TextDecoder().decode(bytes.subarray(ent.o,ent.o+ent.n)),out=[];let total=0;
    const classForTexture=(face)=>{const index=u(face+10);if(index>=texinfo.n||tex.n<4)return null;const t=i(texinfo.o+index*40+32),count=i(tex.o);if(t<0||t>=count||4+4*(t+1)>tex.n)return null;const off=i(tex.o+4+t*4);if(off<0||off+16>tex.n)return null;const name=new TextDecoder().decode(bytes.subarray(tex.o+off,tex.o+off+16)).split('\0')[0];return /^(TrainTop|CaseTop|CrateTop|MltryCrteTp|SandCrt(?:Lrg|Sm)Tp)/i.test(name)?'obstacle':/^(lab1_stair|Track\d|Tracks02)/i.test(name)?'tread':/^(SandWllDoor|warehousedoor)/i.test(name)?'doorTexture':null;};
    const classes={func_ladder:'ladder',func_door:'door',func_door_rotating:'door',func_wall:'brush',func_breakable:'brush'};
    const entities=[{classname:'worldspawn',model:'*0'},...[...source.matchAll(/\{([^{}]*)\}/g)].map(entity=>Object.fromEntries([...entity[1].matchAll(/"([^"\r\n]+)"\s*"([^"\r\n]*)"/g)].map(m=>[m[1],m[2]])))];
    for(const pairs of entities){
      const kind=pairs.classname==='worldspawn'?'world':classes[pairs.classname],model=/^\*(\d+)$/.exec(pairs.model||'');if(!kind||!model)continue;
      const id=+model[1];if(id<0||id>=models.n)continue;const m=models.o+id*64,first=i(m+56),count=i(m+60);if(first<0||count<1||count>(id===0?50000:4096)||first+count>faces.n)continue;
      const origin=(pairs.origin||'0 0 0').trim().split(/\s+/).map(Number);if(origin.length!==3||!origin.every(Number.isFinite))continue;
      const polys=[];let min=Infinity,max=-Infinity;
      for(let j=first;j<first+count;j++){
        const face=faces.o+j*20,semantic=id===0?classForTexture(face):kind;if(!semantic)continue;const start=i(face+4),n=u(face+8);if(start<0||n<3||n>256||start+n>surf.n)continue;
        const points=[];
        for(let k=0;k<n;k++){const signed=i(surf.o+(start+k)*4),edge=Math.abs(signed);if(edge>=edges.n)break;const vertex=u(edges.o+edge*4+(signed<0?2:0));if(vertex>=verts.n)break;const p=origin.map((d,a)=>f(verts.o+vertex*12+a*4)+d);if(!p.every(a=>Number.isFinite(a)&&Math.abs(a)<1e6))break;points.push(p);}
        if(points.length!==n)continue;let area=0;for(let k=0;k<n;k++){const a=points[k],b=points[(k+1)%n];area+=a[0]*b[1]-b[0]*a[1];min=Math.min(min,a[2]);max=Math.max(max,a[2]);}if(Math.abs(area)>.01){if(id===0){if(out.length<1024)out.push({kind:semantic,model:id,polys:[points],min,max});}else polys.push(points);}else if(id===0&&semantic==='doorTexture'&&out.length<1024){let a=points[0],b=a,d=0;for(const p of points)for(const q of points){const l=(p[0]-q[0])**2+(p[1]-q[1])**2;if(l>d){d=l;a=p;b=q;}}if(d>=64&&d<256**2)out.push({kind:semantic,model:id,polys:[points],segment:[a,b],min,max});}
        if((total+=n)>100000)return out;
      }
      if(polys.length)out.push({kind,model:id,polys,min,max});if(out.length>=1024)break;
    }return out;
  }catch{return [];}
}
