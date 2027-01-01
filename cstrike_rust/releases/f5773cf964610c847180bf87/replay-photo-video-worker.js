// Mediabunny 1.66.8 (MPL-2.0), lazily loaded only for video exports.
import {Output,BufferTarget,Mp4OutputFormat,WebMOutputFormat,CanvasSource,AudioSampleSource,AudioSample,canEncodeVideo,canEncodeAudio} from "./vendor/mediabunny.min.mjs";
const MAX_BYTES=256*1024*1024;
let output,video,audio,canvas,ctx,frames=0,bytes=0,plan;
const reply=(id,fields={})=>postMessage({id,...fields});
self.onmessage=async({data:m})=>{
 try{
  if(m.kind==="init"){
   plan=m.plan;const {width,height,fps,format,bitrate,includeAudio,audioBitrate}=plan;
   if(!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||width%2||height%2||Math.max(width,height)>3840||!Number.isInteger(fps)||fps<10||fps>60)throw Error("Invalid video dimensions or FPS");
   const codec={mp4:"avc",vp9:"vp9",av1:"av1"}[format];if(!codec)throw Error("Unknown video codec");
   if(!await canEncodeVideo(codec,{width,height,bitrate,frameRate:fps}))throw Error("This browser cannot encode "+(format==="mp4"?"H.264":codec.toUpperCase())+" at this size. Try another format, resolution or browser.");
   output=new Output({format:format==="mp4"?new Mp4OutputFormat({fastStart:"in-memory"}):new WebMOutputFormat(),target:new BufferTarget()});
   canvas=new OffscreenCanvas(width,height);ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw Error("Video canvas unavailable");
   video=new CanvasSource(canvas,{codec,bitrate,keyFrameInterval:2,latencyMode:"quality",onEncodedPacket:p=>{bytes+=p.data.byteLength;if(bytes>MAX_BYTES)throw Error("Video exceeds 256 MiB");}});
   output.addVideoTrack(video,{frameRate:fps});
   if(includeAudio){
    const ac=format==="mp4"?"aac":"opus";
    if(ac==="aac"&&!await canEncodeAudio("aac",{sampleRate:48000,numberOfChannels:2,bitrate:audioBitrate})){
     const {registerAacEncoder}=await import("./vendor/mediabunny-aac-encoder.min.mjs");registerAacEncoder();
    }
    if(!await canEncodeAudio(ac,{sampleRate:48000,numberOfChannels:2,bitrate:audioBitrate}))throw Error("Audio encoder unavailable. Try WebM or turn off audio.");
    audio=new AudioSampleSource({codec:ac,bitrate:audioBitrate,onEncodedPacket:p=>{bytes+=p.data.byteLength;}});
    output.addAudioTrack(audio);
   }
   await output.start();reply(m.id);
  }else if(m.kind==="frame"){
   const bitmap=m.bitmap;
   try{
    if(!ctx||frames>=plan.count||bitmap.width!==plan.width||bitmap.height!==plan.height)throw Error("Invalid video frame");
    ctx.drawImage(bitmap,0,0);await video.add(frames/plan.fps,1/plan.fps);frames++;reply(m.id,{bytes});
   }finally{bitmap.close();}
  }else if(m.kind==="audio"){
   if(!audio||!(m.pcm instanceof Float32Array)||m.pcm.length%2)throw Error("Invalid stereo audio");
   const count=m.pcm.length/2;
   for(let i=0;i<count;i+=4096){
    const sample=new AudioSample({data:m.pcm.subarray(i*2,Math.min(count,i+4096)*2),format:"f32",sampleRate:48000,numberOfChannels:2,timestamp:i/48000});
    try{await audio.add(sample);}finally{sample.close();}
   }
   audio.close();reply(m.id,{bytes});
  }else if(m.kind==="finish"){
   if(!output||frames<2)throw Error("No video animation");
   video.close();await output.finalize();
   const buffer=output.target.buffer;if(!buffer||buffer.byteLength>MAX_BYTES)throw Error("Video exceeds 256 MiB. Reduce bitrate or duration.");
   const result=new Uint8Array(buffer);postMessage({id:m.id,bytes:result,frames},[buffer]);output=video=audio=canvas=ctx=null;
  }else throw Error("Invalid video operation");
 }catch(error){reply(m.id,{error:String(error?.message||error)});}
};
