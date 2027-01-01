import {JumpWindowIndex,readMovementRange} from "./replay-jump-stats.js";
import {MovementTechniqueDetector,mergeTechniqueEvents,movementTechniqueReports,movementTechniqueMap} from "./replay-movement-techniques.js";
import {MovementFogIndex} from "./replay-movement-fog.js";
import {collectVisibilitySamples} from "./replay-visibility-history.js";
import {HltvRecoilEstimate} from "./replay-hltv-recoil.js";
import {overviewDetails} from "./replay-overview-details.js";
import {stepTime} from "./replay-time.js";
import init, { Replay, DemoInput, map_geometry_with_samples } from "./pkg/cstrike_web.js";
import {collectPlantEvidence} from "./replay-hud.js";
import {uploadDemo} from "./replay-upload.js";
import {ProtocolFieldIndex} from "./replay-protocol-fields.js";
const movementFog=new MovementFogIndex(),jumpWindows=new JumpWindowIndex();
let jumpEnd=null,jumpStart=null;
let recoilIndex,recoilClientEvents=[],recoilHudEvents=[],recoilHltv=false;
let decoder,fieldsIndex,loadedFields,localPredictionIndex,decoding=false,previewEnd=null,wantsMorePreview=false,
  ready = init();
let techniqueEpoch=0,techniqueVisible=true,techniqueWake=null;
async function scanMovementTechniques(m){
 const epoch=++techniqueEpoch,meta=m.meta,instance=decoder,start=meta.start,end=meta.end;
 if(!instance||decoding||!movementTechniqueMap(meta)||!(end>start))return;
 techniqueVisible=m.visible!==false;
 const detector=new MovementTechniqueDetector(m.resets||[]),found=[],receipts=movementTechniqueReports(m.messages,start,end),damage=m.damage||[];
 let clipped=false,lastReport=0,cursor=start;
 try{
  // Build the stored clock index before the first history query. The scan
  // is cooperative, so regular playback/seek requests remain responsive.
  instance.frame(start);
  while(cursor<end&&epoch===techniqueEpoch&&instance===decoder){
   while(!techniqueVisible&&epoch===techniqueEpoch)await new Promise(resolve=>{techniqueWake=resolve;});
   if(epoch!==techniqueEpoch||instance!==decoder)return;
   const to=Math.min(end,cursor+2.5),rows=readMovementRange(instance,meta.localSlot,cursor,to);
   for(const e of detector.push(rows)){if(found.length<8000)found.push(e);else clipped=true;}
   cursor=to;
   const now=performance.now();
   if(now-lastReport>=250||cursor===end){
    self.postMessage({kind:"movementTechniques",events:mergeTechniqueEvents(found,receipts.filter(e=>e.time<=cursor),damage),progress:(cursor-start)/(end-start),done:cursor===end,clipped});
    lastReport=now;
   }
   await new Promise(resolve=>setTimeout(resolve,0));
  }
 }catch(e){if(epoch===techniqueEpoch)self.postMessage({kind:"movementTechniques",events:mergeTechniqueEvents(found,receipts.filter(e=>e.time<=cursor),damage),progress:(cursor-start)/(end-start),done:true,clipped,error:"Stored movement scan unavailable."});}
}
function fieldsFor(group,id){
  if(!fieldsIndex)return;
  const ensure=(key,load,ingest)=>{if(!loadedFields.has(key)){ingest(JSON.parse(load()));loadedFields.add(key);}};
  if(group==="User")ensure("users",()=>decoder.protocol_user_metadata(),rows=>fieldsIndex.ingestEvents(rows));
  if(group==="Temp entity"||group==="Service"&&String(id)==="23")ensure("effects",()=>decoder.protocol_temp_metadata(),rows=>fieldsIndex.ingestTemps(rows));
  if(group==="Client event")ensure("client",()=>decoder.protocol_client_metadata(),rows=>fieldsIndex.ingestClient(rows));
  if(group==="Director"||group==="Service"&&["51","55"].includes(String(id)))ensure("director",()=>decoder.director_events(),rows=>fieldsIndex.ingestDirector(rows));
  if(group==="Service"&&["6","16","29"].includes(String(id)))ensure("sounds",()=>decoder.protocol_sound_metadata(),rows=>fieldsIndex.ingestSounds(rows));
  if(group==="Service"&&!["6","16","23","29","51","55"].includes(String(id))&&/^\d+$/.test(String(id)))ensure("service:"+id,()=>decoder.protocol_service_metadata(Number(id)),rows=>fieldsIndex.ingestServices(rows));
}
function frameWithAimHistory(time,m){
 const frame=JSON.parse(decoder.frame(time));
 if(m.hltvRecoilSlot>0){
  const slot=m.hltvRecoilSlot;let estimate=null;
  if(recoilHltv&&!decoding&&typeof decoder.aim_history==='function'){
   if(!recoilIndex)recoilIndex=new HltvRecoilEstimate(recoilClientEvents,JSON.parse(decoder.protocol_client_metadata()),recoilHudEvents);
   estimate=recoilIndex.at(frame,slot,(t,ms,slot)=>JSON.parse(decoder.aim_history(t,ms,slot)));
  }
  frame.hltvRecoilEstimate={slot,estimate};
 }
 if(m.aimHistoryMs&&typeof decoder.aim_history==="function"){
  const slot=m.aimHistoryPov&&Number.isInteger(frame.pov?.cameraPlayer)?frame.pov.cameraPlayer:m.aimHistorySlot;
  if(Number.isInteger(slot)&&slot>0)frame.aimHistory={slot,...JSON.parse(decoder.aim_history(frame.time,m.aimHistoryMs,slot))};
 }
 if(m.movementSlot>0&&typeof decoder.movement_history==="function"){
  const slot=m.movementSlot,history=JSON.parse(decoder.movement_history(frame.time,2000,slot));
  history.lastFog=movementFog.at(history,slot,Number.isFinite(frame.roundResetTime)?frame.roundResetTime:-Infinity,
   t=>JSON.parse(decoder.movement_history(t,2000,slot)).rows);
  frame.movementHistory={slot,...history};
 }
 if(m.jumpSlot>0&&typeof decoder.movement_history==="function"){
  const resets=m.jumpResets||[],cutoff=Math.max(jumpStart??-Infinity,Number.isFinite(frame.roundResetTime)?frame.roundResetTime:-Infinity,resets.filter(t=>t<=frame.sampleTime).at(-1)??-Infinity);
  const own=frame.pov?.slot===m.jumpSlot&&frame.pov?.cameraPlayer===m.jumpSlot&&frame.pov?.health>0&&!frame.pov.spectator&&!frame.pov.intermission;
  const report=own?jumpWindows.at(decoder,m.jumpSlot,frame.sampleTime,cutoff,jumpEnd??frame.sampleTime,resets):{slot:m.jumpSlot,jump:null};
  // Keep the frame message compact; full graph evidence is fetched only
  // on explicit inspection. Never serialize hundreds of points every RAF.
  if(report.jump){const {points,trace,groups,...summary}=report.jump;report.jump={...summary,groups:groups.map(({key,ms})=>({key,ms}))};}
  frame.jumpStats=report;
 }
 if(m.poseHistoryMs&&m.poseHistorySlot>0&&typeof decoder.pose_history==="function")frame.poseHistory=JSON.parse(decoder.pose_history(frame.time,m.poseHistoryMs,m.poseHistorySlot));
 return frame;
}
self.onmessage = async ({ data: m }) => {
  try {
    await ready;
    if (m.kind === "load") {
      techniqueEpoch++;techniqueWake?.();techniqueWake=null;
      movementFog.clear();jumpWindows.clear();jumpEnd=jumpStart=null;
      decoder?.free();
      // File is structured-cloned, not materialized on the UI thread.
      decoder = m.file ? await uploadDemo(m.file,DemoInput,(read,total)=>self.postMessage({kind:"progress",phase:"reading",read,total}))
        : new Replay(new Uint8Array(m.bytes));
      self.postMessage({kind:"progress",phase:"decoding",meta:{frames:0}});
      fieldsIndex=new ProtocolFieldIndex();loadedFields=new Set();localPredictionIndex=null;recoilIndex=null;recoilClientEvents=[];recoilHudEvents=[];recoilHltv=false;
      decoding=true;previewEnd=null;wantsMorePreview=false;
      let complete=false,previewSent=false,nextProgress=0,nextPreview=0;
      const plantCache=new Map();
      const snapshot=(kind,meta)=>{jumpWindows.clear();jumpEnd=meta.end;jumpStart=meta.playbackStart??meta.start;const events=JSON.parse(decoder.events()),clientEvents=JSON.parse(decoder.client_events());if(kind==="loaded"&&meta.hltv){recoilIndex=null;recoilClientEvents=clientEvents;recoilHudEvents=events;recoilHltv=true;}return {
        kind,meta,events,localHudEvents:JSON.parse(decoder.local_hud_events()),
        displayMessages:JSON.parse(decoder.display_messages()),
        plantEvidence:collectPlantEvidence(events,t=>JSON.parse(decoder.frame(Math.max(meta.start,t))),plantCache),
        sounds:JSON.parse(decoder.sound_events()),clientEvents,
        inventory:kind==="loaded"?JSON.parse(decoder.protocol_inventory()):[],
        wireSummary:kind==="loaded"?JSON.parse(decoder.wire_summary()):null,
        effectAssets:JSON.parse(decoder.effect_assets()),sprayInventory:JSON.parse(decoder.spray_inventory()),
        directorEvents:JSON.parse(decoder.director_events()),
        recordedSettings:typeof decoder.recorded_settings==="function"?JSON.parse(decoder.recorded_settings()):null,
      };};
      // Short cooperative slices leave the worker responsive to frame and map
      // requests while the sequential GoldSrc delta chain is still decoding.
      while(!complete){
        const deadline=performance.now()+32;
        do{complete=decoder.step(4);}while(!complete&&performance.now()<deadline);
        if(complete)break;
        const now=performance.now();
        if(now>=nextProgress){
          self.postMessage({kind:"progress",phase:"decoding",meta:JSON.parse(decoder.metadata())});
          nextProgress=now+350;
        }
        if(m.preview!==false&&(!previewSent||wantsMorePreview)&&now>=nextPreview){
          nextPreview=now+(previewSent?350:60);
          const meta=JSON.parse(decoder.preview_metadata());
          if(meta&&(!previewSent||meta.end>=previewEnd+8)){
            // Extend only on demand near the buffered end, rather than
            // repeatedly scanning event history while the user is far behind.
            if(previewSent)decoder.finish_preview();
            previewEnd=meta.end;previewSent=true;wantsMorePreview=false;
            nextPreview=now+1500;
            self.postMessage(snapshot("preview",meta));
          }
        }
        await new Promise(r=>setTimeout(r,0));
      }
      decoding=false;previewEnd=null;
      if(previewSent)decoder.finish_preview();
      const meta=JSON.parse(decoder.metadata());
      if(!meta.frames||!Number.isFinite(meta.end)||meta.end<=meta.start)throw Error("No playable entity frames were decoded.");
      self.postMessage({kind:"progress",phase:"preparing",meta});
      self.postMessage(snapshot("loaded",meta));
    }
    if(m.kind==="movementTechniqueVisibility"){techniqueVisible=!!m.visible;if(techniqueVisible){techniqueWake?.();techniqueWake=null;}return;}
    if(m.kind==="movementTechniqueScan"){void scanMovementTechniques(m);return;}
    if(m.kind==="photoFrame"){
      if(!decoder||decoding)throw Error("Wait until demo decoding completes.");
      if(!Number.isFinite(m.time))throw Error("Invalid GIF frame time");
      self.postMessage({kind:"photoFrame",request:m.request,frame:JSON.parse(decoder.frame(m.time))});return;
    }
    if (m.kind === "frame" && decoder){
      if(decoding&&previewEnd!==null&&m.time>=previewEnd-4)wantsMorePreview=true;
      const begin=m.measure?performance.now():null,frame=frameWithAimHistory(previewEnd===null?m.time:Math.min(previewEnd,m.time),m);
      self.postMessage({
        kind: "frame",
        frame,...(begin!==null?{decodeMs:performance.now()-begin}:{}),
        request: m.request,
      });
    }
    if(m.kind==="jumpSearch"&&decoder){
      const start=Math.max(m.start,jumpStart??m.start),end=Math.min(m.end,jumpEnd??m.end);
      if(!(end>start)||m.slot<=0){self.postMessage({kind:"jumpSearch",request:m.request,jump:null});return;}
      decoder.frame(Math.min(end,Math.max(start,m.time)));
      const result=m.follow?jumpWindows.follow(decoder,{...m,start,end}):jumpWindows.search(decoder,{...m,start,end});
      self.postMessage({kind:"jumpSearch",request:m.request,...result});return;
    }
    if(m.kind==="visibilityHistory"&&decoder){self.postMessage({kind:"visibilityHistory",request:m.request,rows:collectVisibilitySamples(decoder,{...m,time:Math.min(m.time,previewEnd??Infinity)})});return;}
    if(m.kind==="protocolOccurrences"&&decoder&&!decoding){
      const page=JSON.parse(decoder.protocol_occurrences(m.group,m.id,m.offset));
      fieldsFor(m.group,m.id);
      if(m.group==="Demo record"&&String(m.id)==="6"&&Array.isArray(page.details)&&typeof decoder.local_predicted_events==="function"){
        if(!localPredictionIndex){
          localPredictionIndex=new Map();
          for(const e of JSON.parse(decoder.local_predicted_events())){
            if(e.fileMatches!==1||!Number.isInteger(e.file?.fileOffset))continue;
            const key=e.file.fileOffset;
            // A file record may only be linked if the associated stored command
            // is unique on both sides. Do not select one of several matches.
            localPredictionIndex.set(key,localPredictionIndex.has(key)?null:e);
          }
        }
        for(const detail of page.details)for(const record of detail.records||[]){
          const e=localPredictionIndex.get(record.fields?.fileOffset);if(!e)continue;
          record.fields.playbackAssociation={source:"exactUniqueLocalCommandBody",frameTime:e.frameTime,scheduledEventTime:e.scheduledEventTime,storedFrame:e.storedFrame,packetSequence:e.packetSequence,script:e.script};
          record.notes.push("Unique original local event body linked to its stored playback frame. The file time remains a separate clock.");
        }
      }
      self.postMessage({kind:"protocolOccurrences",request:m.request,...page,details:page.details??fieldsIndex.details(m.group,m.id,page)});
    }
    if(m.kind==="clientReceipt"&&decoder)self.postMessage({kind:"clientReceipt",request:m.request,...JSON.parse(decoder.protocol_client_receipt(m.index))});
    if(m.kind==="resourceReceipt"&&decoder){
      const result=typeof decoder.resource_receipt==="function"?JSON.parse(decoder.resource_receipt(m.index,m.offset,m.filter)):{available:false,reason:"Resource receipt API unavailable"};
      self.postMessage({kind:"resourceReceipt",request:m.request,...result});
    }
    if(m.kind==="baselineReceipt"&&decoder){
      const result=typeof decoder.baseline_receipt==="function"?JSON.parse(decoder.baseline_receipt(m.index,m.offset,m.filter)):{available:false,reason:"Baseline receipt API unavailable"};
      self.postMessage({kind:"baselineReceipt",request:m.request,...result});
    }
    if(m.kind==="snapshot"&&decoder){
      const result=Number.isInteger(m.seq)?(m.mode==="wire"?decoder.snapshot_wire(m.seq,m.offset,m.filter):decoder.snapshot_entities(m.seq,m.offset,m.filter)):decoder.snapshot_at(m.at,m.offset,m.filter);
      self.postMessage({kind:"snapshot",request:m.request,...JSON.parse(result)});
    }
    if(m.kind==="step"&&decoder){
      const begin=m.measure?performance.now():null;
      const end=Math.min(m.end,previewEnd??Infinity);
      const time=stepTime(m.time,m.direction,m.rate,(t,d)=>decoder.adjacent_frame_time(t,d),m.start,end,m.heldDelta);
      if(decoding&&previewEnd!==null&&time>=previewEnd-4)wantsMorePreview=true;
      const frame=frameWithAimHistory(time,m);
      self.postMessage({kind:"frame",frame,...(begin!==null?{decodeMs:performance.now()-begin}:{}),request:m.request,stepEpoch:m.epoch,stepTime:time,stepDirection:m.direction});
    }
    if (m.kind === "map") {
      const bytes = new Uint8Array(m.bytes);
      const sourceMeta=decoder?JSON.parse(decoder.metadata()):null,seedText=decoder?.overview_seeds()||"[]";
      const map = JSON.parse(map_geometry_with_samples(bytes,seedText,sourceMeta?.mapCrc||0));
      map.overviewDetails=overviewDetails(bytes);
      // Stock Train has target01/target02 rather than A/B entity names. The
      // reviewed overview identifies the exact outer/inner brush locations.
      // Only label this verified CRC and exact bounds, never custom variants.
      if(map.mapCrc===3631264936)for(const site of map.sites||[]){
        const bounds=JSON.stringify([site.mins,site.maxs]);
        const name={"[[928,-272,-232],[1664,-48,-96]]":"A","[[-104,-1392,-360],[632,-1168,-224]]":"B"}[bounds];
        if(name&&site.label==="Site"){site.label=name;site.labelSource="reviewed stock Train overview";}
      }
      const overviewSeeds=sourceMeta?.hltv===false&&sourceMeta.mapCrc&&sourceMeta.mapCrc===map.mapCrc?JSON.parse(seedText):[];
      let surfaceMarks={available:false,count:0};
      if(decoder&&!decoding)try{surfaceMarks=JSON.parse(decoder.prepare_surface_marks(bytes));}catch(e){console.warn("Estimated marks omitted:",String(e?.message||e));}
      self.postMessage({kind:"map",map,surfaceMarks,overviewSeeds,source:m.source});
    }
  } catch (e) {
    if(m.kind==="photoFrame"){self.postMessage({kind:"photoFrame",request:m.request,error:String(e?.message||e)});return;}
    if(m.kind==="jumpSearch"){self.postMessage({kind:"jumpSearch",request:m.request,jump:null,error:"Stored movement could not be decoded."});return;}
    if(m.kind==="visibilityHistory"){self.postMessage({kind:"visibilityHistory",request:m.request,rows:null});return;}
    if(m.kind==="clientReceipt"){self.postMessage({kind:"clientReceipt",request:m.request,available:false,reason:"Original client packet could not be decoded."});return;}
    if(m.kind==="resourceReceipt"){self.postMessage({kind:"resourceReceipt",request:m.request,available:false,reason:"Original resource-list receipt could not be decoded."});return;}
    if(m.kind==="baselineReceipt"){self.postMessage({kind:"baselineReceipt",request:m.request,available:false,reason:"Original baseline receipt could not be decoded."});return;}
    if(m.kind==="snapshot"){self.postMessage({kind:"snapshot",request:m.request,available:false,reason:"Stored entity snapshot could not be decoded."});return;}
    self.postMessage({
      kind: "error",
      message: String(e?.message || e),
      operation: m.kind,
    });
  }
};
