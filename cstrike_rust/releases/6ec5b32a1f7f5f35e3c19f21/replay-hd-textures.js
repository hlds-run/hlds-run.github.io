// Display-only replacements for the exact BSP/WAD already loaded. No inference,
// arbitrary URLs, or external application code. Local packs never leave device.
const MiB=1024*1024,MAX_PAYLOAD=128*MiB,MAX_PIXELS=192*MiB,MAX_MANIFEST=1024*1024;
const hashPattern=/^[0-9a-f]{64}$/;
function finiteInt(n,min,max){return Number.isSafeInteger(n)&&n>=min&&n<=max;}
export async function hdSha(bytes){
  if(!globalThis.crypto?.subtle)throw Error("HD packs require a secure browser context");
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))].map(x=>x.toString(16).padStart(2,"0")).join("");
}
function assertActive(signal,active){if(signal?.aborted||!active())throw new DOMException("HD loading canceled","AbortError");}
function checkHash(hash){if(typeof hash!=="string"||!hashPattern.test(hash))throw Error("Invalid HD SHA-256");}
function checkEntry(entry,kind){
  if(!entry||!finiteInt(entry.index,0,kind==="sky"?5:4095)||!finiteInt(entry.sourceWidth,1,512)||!finiteInt(entry.sourceHeight,1,512)||
     entry.width!==entry.sourceWidth*4||entry.height!==entry.sourceHeight*4||!finiteInt(entry.bytes,1,16*MiB)||
     kind==="textures"&&(typeof entry.name!=="string"||!entry.name.length||entry.name.length>16||/[\u0000-\u001f]/.test(entry.name)))throw Error("Invalid HD entry metadata");
  checkHash(entry.sha256);
  if(kind==="sky")checkHash(entry.sourceSha256);
  if(typeof entry.path!=="string"||!new RegExp("^"+kind+"/"+entry.index+"\\.(png|webp)$").test(entry.path))throw Error("Invalid HD image path");
  return entry.width*entry.height*4;
}
export function validateHDPack(m,map){
  if(!m||m.version!==1||m.map!==map||!Array.isArray(m.textures)||m.textures.length>1024||!m.textures.length)throw Error("Invalid HD pack manifest/map");
  checkHash(m.bspSha256);if(m.wadSha256!==null)checkHash(m.wadSha256);
  if(!m.model||typeof m.model.name!=="string"||!m.model.name.length||m.model.name.length>128)throw Error("Missing HD model attribution");
  checkHash(m.model.sha256);
  const textureIndices=new Set();let decoded=0,encoded=0,entries=[];
  for(const entry of m.textures){decoded+=checkEntry(entry,"textures");encoded+=entry.bytes;if(textureIndices.has(entry.index))throw Error("Duplicate HD texture index");textureIndices.add(entry.index);entries.push(entry);}
  if(m.sky!==undefined){
    if(!Array.isArray(m.sky)||m.sky.length!==6||typeof m.skyName!=="string"||!/^[a-z0-9_-]+$/i.test(m.skyName))throw Error("Invalid HD sky pack");
    const skyIndices=new Set();
    for(const entry of m.sky){decoded+=checkEntry(entry,"sky");encoded+=entry.bytes;if(skyIndices.has(entry.index)||entry.width!==entry.height||entry.width!==m.sky[0].width)throw Error("Invalid HD sky faces");skyIndices.add(entry.index);entries.push(entry);}
  }
  if(decoded>MAX_PIXELS||encoded>MAX_PAYLOAD)throw Error("HD pack exceeds memory budget");
  if(m.payload!==undefined){
    const p=m.payload;if(!p||p.bytes!==encoded||!finiteInt(p.bytes,1,MAX_PAYLOAD))throw Error("HD payload size mismatch");
    checkHash(p.sha256);
    if(p.parts!==undefined){
      if(!Array.isArray(p.parts)||!p.parts.length||p.parts.length>256)throw Error("Invalid HD payload parts");
      let total=0;for(let i=0;i<p.parts.length;i++){const part=p.parts[i];if(!part||part.path!=="part-"+i+".bin"||!finiteInt(part.bytes,1,2*MiB))throw Error("Invalid HD part");checkHash(part.sha256);total+=part.bytes;}
      if(total!==p.bytes)throw Error("HD part size mismatch");
    }else if(p.path!=="textures.bin")throw Error("Invalid HD payload path");
    let offset=0;for(const entry of [...entries].sort((a,b)=>a.packOffset-b.packOffset)){if(!finiteInt(entry.packOffset,0,MAX_PAYLOAD)||entry.packOffset!==offset)throw Error("Invalid HD payload ranges");offset+=entry.bytes;}
    if(offset!==p.bytes)throw Error("HD payload range mismatch");
  }
  return m;
}
async function boundedResponse(response,max,expected){
  if(!response.ok||!response.body)throw Error(response.status===404?"HD pack unavailable for this map":"HD asset unavailable ("+response.status+")");
  const contentLength=Number(response.headers.get("content-length"));
  if(contentLength>max||expected!==undefined&&contentLength>0&&contentLength!==expected)throw Error("HD response length mismatch");
  const reader=response.body.getReader(),chunks=[];let total=0;
  try{
    while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>max||expected!==undefined&&total>expected)throw Error("HD response exceeds budget");chunks.push(value);}
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  if(expected!==undefined&&total!==expected)throw Error("HD response incomplete");
  const bytes=new Uint8Array(total);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.byteLength;}return bytes;
}
async function readVerified(url,entry,signal){
  // Content-address the request so HTTP cache can reuse verified bytes on reload.
  const path=new URL(entry.path,url);path.searchParams.set("sha256",entry.sha256);
  const data=await boundedResponse(await fetch(path,{signal,cache:"force-cache",redirect:"error",credentials:"omit"}),entry.bytes,entry.bytes);
  if(await hdSha(data)!==entry.sha256)throw Error("HD asset hash mismatch");
  return data;
}
export async function readLocalHDPack(file,map){
  if(!file||!finiteInt(file.size,13,MAX_PAYLOAD+MAX_MANIFEST+12))throw Error("Local HD pack exceeds size limit");
  const prefix=new Uint8Array(await file.slice(0,12).arrayBuffer());
  if(new TextDecoder().decode(prefix.subarray(0,8))!=="GSHDPK1\n")throw Error("Not a GoldSrc .hdpack file");
  const len=new DataView(prefix.buffer).getUint32(8,true);if(!finiteInt(len,1,MAX_MANIFEST)||12+len>file.size)throw Error("Invalid local HD manifest");
  const manifest=validateHDPack(JSON.parse(await file.slice(12,12+len).text()),map);
  if(!manifest.payload||file.size!==12+len+manifest.payload.bytes)throw Error("Local HD payload size mismatch");
  const payload=new Uint8Array(await file.slice(12+len).arrayBuffer());
  if(await hdSha(payload)!==manifest.payload.sha256)throw Error("Local HD payload hash mismatch");
  return {manifest,payload};
}
async function loadPayload(manifest,url,signal,active,progress){
  const payload=manifest.payload;if(!payload)return null;
  let bytes;
  if(payload.parts){
    bytes=new Uint8Array(payload.bytes);let offset=0;
    for(let i=0;i<payload.parts.length;i+=3){
      assertActive(signal,active);
      const group=payload.parts.slice(i,i+3),pieces=await Promise.all(group.map(p=>readVerified(url,p,signal)));
      for(const piece of pieces){bytes.set(piece,offset);offset+=piece.length;}
      progress({phase:"download",loaded:offset,total:payload.bytes});
    }
  }else bytes=await readVerified(url,payload,signal);
  if(await hdSha(bytes)!==payload.sha256)throw Error("HD payload hash mismatch");
  return bytes;
}
function imageDimensions(bytes,path){
  const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(path.endsWith(".png")){
    if(bytes.length<33||d.getUint32(0)!==0x89504e47||d.getUint32(4)!==0x0d0a1a0a||d.getUint32(8)!==13||d.getUint32(12)!==0x49484452)throw Error("Invalid HD PNG");
    return [d.getUint32(16),d.getUint32(20),"image/png"];
  }
  if(bytes.length<30||d.getUint32(0)!==0x52494646||d.getUint32(8)!==0x57454250)throw Error("Invalid HD WebP");
  const tag=d.getUint32(12);
  if(tag===0x56503858){return [1+bytes[24]+(bytes[25]<<8)+(bytes[26]<<16),1+bytes[27]+(bytes[28]<<8)+(bytes[29]<<16),"image/webp"];}
  if(tag===0x56503820&&bytes[23]===0x9d&&bytes[24]===0x01&&bytes[25]===0x2a)return [d.getUint16(26,true)&0x3fff,d.getUint16(28,true)&0x3fff,"image/webp"];
  if(tag===0x5650384c&&bytes[20]===0x2f){const bits=d.getUint32(21,true);return [1+(bits&0x3fff),1+((bits>>>14)&0x3fff),"image/webp"];}
  throw Error("Unsupported HD WebP header");
}
async function imagePixels(bytes,entry){
  if(await hdSha(bytes)!==entry.sha256)throw Error("HD image hash mismatch");
  const [width,height,type]=imageDimensions(bytes,entry.path);
  if(width!==entry.width||height!==entry.height)throw Error("HD image header dimensions mismatch");
  const bitmap=await createImageBitmap(new Blob([bytes],{type}),{colorSpaceConversion:"none",premultiplyAlpha:"none"});
  try{
    if(bitmap.width!==width||bitmap.height!==height)throw Error("HD image decoded dimensions mismatch");
    const canvas=typeof OffscreenCanvas==="function"?new OffscreenCanvas(width,height):Object.assign(document.createElement("canvas"),{width,height});
    const context=canvas.getContext("2d",{willReadFrequently:true});if(!context)throw Error("HD image decoder unavailable");
    context.drawImage(bitmap,0,0);
    return new Uint8Array(context.getImageData(0,0,width,height).data.buffer);
  }finally{bitmap.close();}
}
export async function applyHDTextures({map,bsp,wad,sky,skyName,file,transport,signal,active,progress,base=globalThis.document?.baseURI}){
  if(!/^[a-z0-9_-]+$/.test(map))throw Error("HD textures unavailable for this map");
  assertActive(signal,active);
  const bspHash=await hdSha(bsp),wadHash=wad?.byteLength?await hdSha(wad):null;
  // Exact same-origin static packs only. A local file is read without network.
  const url=new URL("hd-v1/"+map+"/manifest.json",base);
  let manifest,payload;
  if(file)({manifest,payload}=await readLocalHDPack(file,map));
  else {
    const bytes=await boundedResponse(await fetch(url,{signal,cache:"no-cache",redirect:"error",credentials:"omit"}),MAX_MANIFEST);
    manifest=validateHDPack(JSON.parse(new TextDecoder().decode(bytes)),map);
  }
  if(manifest.bspSha256!==bspHash||manifest.wadSha256!==wadHash)throw Error("HD pack requires its exact BSP and WAD revision");
  assertActive(signal,active);
  if(!file)payload=await loadPayload(manifest,url,signal,active,progress);
  const pixels=async entry=>imagePixels(payload?payload.subarray(entry.packOffset,entry.packOffset+entry.bytes):await readVerified(url,entry,signal),entry);
  let loaded=0;const total=manifest.textures.length;
  for(let i=0;i<total;i+=2){
    assertActive(signal,active);
    const group=manifest.textures.slice(i,i+2),images=await Promise.all(group.map(pixels));
    for(let j=0;j<group.length;j++){
      assertActive(signal,active);
      await transport.hdTexture(group[j],images[j]);loaded++;
    }
    progress({phase:"upload",loaded,total});
  }
  let replacedSky=false;
  if(manifest.sky&&sky?.length===6&&String(skyName||"").toLowerCase()===manifest.skyName.toLowerCase()){
    const entries=[...manifest.sky].sort((a,b)=>a.index-b.index),digests=await Promise.all(sky.map(hdSha));
    if(entries.every(e=>e.sourceSha256===digests[e.index])){
      assertActive(signal,active);
      // One shared cubemap is swapped only after all faces validate.
      const images=[];for(const e of entries){assertActive(signal,active);images.push(await pixels(e));}
      assertActive(signal,active);await transport.hdSky(entries[0],images);replacedSky=true;
    }
  }
  assertActive(signal,active);
  return {textures:loaded,sky:replacedSky,model:manifest.model.name,local:!!file};
}
