import init, { Replay, DemoInput, map_geometry_with_samples } from "./pkg/cstrike_web.js";
import {uploadDemo} from "./replay-upload.js";
import {ProtocolFieldIndex} from "./replay-protocol-fields.js";
let decoder,fieldsIndex,loadedFields,localPredictionIndex,
  ready = init();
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
self.onmessage = async ({ data: m }) => {
  try {
    await ready;
    if (m.kind === "load") {
      decoder?.free();
      // File is structured-cloned, not materialized on the UI thread.
      decoder = m.file ? await uploadDemo(m.file,DemoInput,(read,total)=>self.postMessage({kind:"progress",phase:"reading",read,total}))
        : new Replay(new Uint8Array(m.bytes));
      self.postMessage({kind:"progress",phase:"decoding",meta:{frames:0}});
      fieldsIndex=new ProtocolFieldIndex();loadedFields=new Set();localPredictionIndex=null;
      let n = 0;
      while (!decoder.step(64)) {
        if (++n % 8 === 0) {
          self.postMessage({
            kind: "progress",phase:"decoding",
            meta: JSON.parse(decoder.metadata()),
          });
          await new Promise((r) => setTimeout(r, 0));
        }
      }
      const meta = JSON.parse(decoder.metadata());
      if (!meta.frames || !Number.isFinite(meta.end) || meta.end <= meta.start)
        throw Error("No playable entity frames were decoded.");
      self.postMessage({kind:"progress",phase:"preparing",meta});
      self.postMessage({
        kind: "loaded",
        meta,
        events: JSON.parse(decoder.events()),
        localHudEvents: JSON.parse(decoder.local_hud_events()),
        sounds: JSON.parse(decoder.sound_events()),
        clientEvents: JSON.parse(decoder.client_events()),
        inventory: JSON.parse(decoder.protocol_inventory()),
        wireSummary: JSON.parse(decoder.wire_summary()),
        effectAssets: JSON.parse(decoder.effect_assets()),
        sprayInventory: JSON.parse(decoder.spray_inventory()),
        directorEvents: JSON.parse(decoder.director_events()),
      });
    }
    if (m.kind === "frame" && decoder)
      self.postMessage({
        kind: "frame",
        frame: JSON.parse(decoder.frame(m.time)),
        request: m.request,
      });
    if(m.kind==="protocolOccurrences"&&decoder){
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
    if(m.kind==="step"&&decoder)self.postMessage({kind:"step",time:decoder.adjacent_frame_time(m.time,m.direction)});
    if (m.kind === "map") {
      const bytes = new Uint8Array(m.bytes);
      const map = JSON.parse(map_geometry_with_samples(bytes,decoder?.overview_seeds()||"[]",decoder?JSON.parse(decoder.metadata()).mapCrc||0:0));
      let surfaceMarks={available:false,count:0};
      if(decoder)try{surfaceMarks=JSON.parse(decoder.prepare_surface_marks(bytes));}catch(e){console.warn("Estimated marks omitted:",String(e?.message||e));}
      self.postMessage({kind:"map",map,surfaceMarks,source:m.source});
    }
  } catch (e) {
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
