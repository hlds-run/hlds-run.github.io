// gifenc 1.0.3 (MIT), vendored with license in vendor/.
import {GIFEncoder,quantize,applyPalette} from "./vendor/gifenc.js";
let gif=null,canvas=null,ctx=null,repeat=0,frames=0;
const MAX_BYTES=256*1024*1024;
self.onmessage=({data:m})=>{
 try{
  if(m.kind==="init"){
   if(!Number.isInteger(m.width)||!Number.isInteger(m.height)||m.width<1||m.height<1||Math.max(m.width,m.height)>1920)throw Error("Invalid GIF size");
   gif=GIFEncoder();canvas=new OffscreenCanvas(m.width,m.height);ctx=canvas.getContext("2d",{alpha:false,willReadFrequently:true});repeat=m.loop?0:-1;frames=0;
   if(!ctx)throw Error("GIF canvas unavailable");
   postMessage({id:m.id});
  }else if(m.kind==="frame"){
   const bitmap=m.bitmap;
   try{if(!ctx||frames>=900||bitmap.width!==canvas.width||bitmap.height!==canvas.height)throw Error("Invalid GIF frame");
    ctx.drawImage(bitmap,0,0);const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const palette=quantize(rgba,256),index=applyPalette(rgba,palette);
    gif.writeFrame(index,canvas.width,canvas.height,{palette,delay:m.delay,repeat,dispose:1});frames++;
    if(gif.bytesView().byteLength>MAX_BYTES)throw Error("GIF exceeds 256 MiB. Choose a smaller size or range.");
    postMessage({id:m.id,bytes:gif.bytesView().byteLength});
   }finally{bitmap.close();}
  }else if(m.kind==="finish"){
   if(!gif||frames<2)throw Error("No GIF animation");
   gif.finish();const bytes=gif.bytes();
   postMessage({id:m.id,bytes,frames},[bytes.buffer]);gif=canvas=ctx=null;
  }else throw Error("Invalid GIF operation");
 }catch(error){postMessage({id:m.id,error:String(error.message||error)});}
};
