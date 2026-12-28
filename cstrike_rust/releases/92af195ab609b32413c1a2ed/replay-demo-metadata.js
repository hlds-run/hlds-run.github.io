// Read only fixed DEM container fields from the user-selected file. No recording bytes
// are retained or uploaded; header/entry bounds are checked before reading.
const HEADER_SIZE=544,ENTRY_SIZE=92,MAX_SECTIONS=1024;
const count=n=>Number.isSafeInteger(n)&&n>=0?n.toLocaleString('en-US'):'—';
const validSeconds=n=>Number.isFinite(n)&&n>=0;
const time=n=>{
 if(!validSeconds(n))return '—';
 const seconds=Math.floor(n),h=Math.floor(seconds/3600),m=Math.floor(seconds/60)%60,s=seconds%60;
 return h?h+':'+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0'):m+':'+String(s).padStart(2,'0');
};
const cstr=(bytes,start,end)=>{
 const b=bytes.subarray(start,end),nul=b.indexOf(0);
 return new TextDecoder().decode(nul<0?b:b.subarray(0,nul)).replace(/[\x00-\x1f\x7f]/g,'').trim();
};
export async function readDemoFileMetadata(file){
 if(!file||!Number.isSafeInteger(file.size)||file.size<0)return null;
 const result={bytes:file.size,header:null,directory:null};
 if(file.size<HEADER_SIZE)return result;
 const header=new Uint8Array(await file.slice(0,HEADER_SIZE).arrayBuffer());
 if(header.byteLength!==HEADER_SIZE||cstr(header,0,8)!=='HLDEMO')return result;
 const h=new DataView(header.buffer,header.byteOffset,header.byteLength);
 result.header={demoProtocol:h.getInt32(8,true),networkProtocol:h.getInt32(12,true),map:cstr(header,16,276),gameDir:cstr(header,276,536),mapCrc:h.getUint32(536,true)};
 const offset=h.getInt32(540,true);
 if(offset<HEADER_SIZE||offset+4>file.size)return result;
 const sectionCountBuffer=await file.slice(offset,offset+4).arrayBuffer();
 if(sectionCountBuffer.byteLength!==4)return result;
 const sections=new DataView(sectionCountBuffer).getInt32(0,true);
 if(sections<1||sections>MAX_SECTIONS||offset+4+sections*ENTRY_SIZE>file.size)return result;
 const bytes=await file.slice(offset+4,offset+4+sections*ENTRY_SIZE).arrayBuffer();
 if(bytes.byteLength!==sections*ENTRY_SIZE)return result;
 const d=new DataView(bytes);let playbackDuration=0,playbackFrames=0,playbackSections=0,durationValid=true,frameCountValid=true;
 for(let i=0;i<sections;i++){
  const at=i*ENTRY_SIZE;if(d.getInt32(at,true)!==1)continue;
  const from=d.getInt32(at+84,true),length=d.getInt32(at+88,true);
  if(from<HEADER_SIZE||length<0||from+length>offset)continue;
  playbackSections++;
  const duration=d.getFloat32(at+76,true),frames=d.getInt32(at+80,true);
  if(validSeconds(duration))playbackDuration+=duration;else durationValid=false;
  if(frames>=0)playbackFrames+=frames;else frameCountValid=false;
 }
 result.directory={sections,playbackSections,declaredPlaybackSeconds:playbackSections&&durationValid?playbackDuration:null,declaredPlaybackFrames:playbackSections&&frameCountValid?playbackFrames:null};
 return result;
}
export function demoMetadataRows(meta,fileInfo,partial=false){
 if(!meta)return [];
 const header=fileInfo?.header,dir=fileInfo?.directory,container=meta.demoContainer,span=meta.end-(Number.isFinite(meta.rawStart)?meta.rawStart:meta.start);
 // This measures decoded entity samples on the recorded timeline, not server
 // tickrate, local client's frame rate, or the renderer's current FPS.
 const average=Number.isFinite(span)&&span>0&&Number.isSafeInteger(meta.frames)&&meta.frames>1?((meta.frames-1)/span).toFixed(2)+' /s':'—';
 const size=Number.isSafeInteger(fileInfo?.bytes)&&fileInfo.bytes>=0?(fileInfo.bytes/1048576).toFixed(2)+' MiB ('+count(fileInfo.bytes)+' bytes)':'—';
 const rows=[
  ['Recording',meta.hltv?'HLTV spectator demo':'POV client demo'],
  ['Map',meta.map||header?.map||'—'],
  ['Container','GoldSrc DEM'],
  ['Game directory',header?.gameDir||'—'],
  ['Demo / network protocol',header?header.demoProtocol+' / '+header.networkProtocol:'—'],
  ['File size',size],
  ['Playback duration',time(meta.end-meta.start)+(partial?' buffered':'')],
  ['Entity frames',count(meta.frames)+(partial?' decoded so far':'')],
  ['Recorded frame rate (avg)',average+(partial?' (buffered)':'')],
  ['Client FPS','Not established from DEM metadata'],
  ['Map CRC',Number.isSafeInteger(meta.mapCrc)&&meta.mapCrc>0?'0x'+(meta.mapCrc>>>0).toString(16).padStart(8,'0'):'—'],
 ];
 if(dir?.declaredPlaybackSeconds!=null)rows.push(['File-declared playback',time(dir.declaredPlaybackSeconds)]);
 if(dir?.declaredPlaybackFrames!=null)rows.push(['File-declared frames',count(dir.declaredPlaybackFrames)]);
 if(container){
  rows.push(['Directory sections',count(container.sections)],['Container records',count(container.framedRecords)],['Framing',container.complete?'Complete':container.scanLimitReached?'Inspection limit reached':'Incomplete']);
 }else if(dir)rows.push(['Directory sections',count(dir.sections)]);
 return rows;
}
export function createDemoMetadata(){
 const anchor=document.querySelector('#demoMetaAnchor'),badge=anchor?.querySelector('[data-demo-type-badge]'),info=anchor?.querySelector('#demoMetaInfo'),panel=anchor?.querySelector('#demoMetaPopup'),list=panel?.querySelector('dl');
 if(!anchor||!badge||!info||!panel||!list) return {setFile(){},update(){}};
 let meta=null,fileInfo=null,partial=false,token=0,pinned=false,hover=false,focus=false,touchFocus=false;
 const visible=()=>{const show=!!meta&&(pinned||hover||focus);panel.hidden=!show;info.setAttribute('aria-expanded',String(show));if(meta?.hltv)badge.setAttribute('aria-expanded',String(show));else badge.removeAttribute('aria-expanded');};
 const refresh=()=>{
  anchor.hidden=!meta;info.hidden=meta?.hltv!==false;
  list.replaceChildren(...demoMetadataRows(meta,fileInfo,partial).flatMap(([label,value])=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=value;return [dt,dd];}));visible();
 };
 function close(){pinned=hover=focus=false;visible();}
 anchor.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hover=true;visible();}});
 anchor.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hover=false;if(anchor.contains(document.activeElement)&&!document.activeElement.matches(':focus-visible'))focus=false;visible();}});
 anchor.addEventListener('pointerdown',e=>{touchFocus=e.pointerType==='touch'||e.pointerType==='pen';});
 anchor.addEventListener('focusin',()=>{focus=!touchFocus;touchFocus=false;visible();});
 anchor.addEventListener('focusout',e=>{if(!anchor.contains(e.relatedTarget)){focus=false;visible();}});
 info.addEventListener('click',()=>{pinned=!pinned;if(!pinned){hover=focus=false;}visible();});
 badge.addEventListener('click',()=>{if(meta?.hltv){pinned=!pinned;if(!pinned){hover=focus=false;}visible();}});
 document.addEventListener('pointerdown',e=>{if(!anchor.contains(e.target))close();});
 anchor.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}else if(['Tab',' ','Enter'].includes(e.key))e.stopPropagation();});
 return {
  setFile(file){const id=++token;fileInfo=file?{bytes:file.size}:null;refresh();if(file)void readDemoFileMetadata(file).then(data=>{if(id===token){fileInfo=data;refresh();}}).catch(()=>{});},
  update(next,buffered=false){meta=next;partial=buffered;if(!next){++token;fileInfo=null;close();}refresh();},
 };
}
