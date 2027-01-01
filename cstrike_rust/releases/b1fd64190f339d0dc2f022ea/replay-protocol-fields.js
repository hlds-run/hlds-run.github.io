// The payload inspector operates on typed, already decoded game data only.
// It never loads resource paths, parses scripts or exports unparsed raw bytes.
const directorIds={START:1,EVENT:2,MODE:3,CAMERA:4,TIMESCALE:5,MESSAGE:6,SOUND:7,STATUS:8,BANNER:9,STUFFTEXT:10,CHASE:11,INEYE:12,MAP:13,CAMPATH:14,WAYPOINTS:15};
const keyOf=(group,id)=>group+"\u0000"+String(id);
const timeOf=t=>Math.fround(Number(t));
const internal=new Set(["time","messageKey","serviceId","tempType","eventIndex","window","estimatedParticles","estimatedTrajectory","estimatedRadius","estimatedVariant","assetAvailable","customImageUnavailable"]);
function bounded(value,depth=0){
  if(value===null||typeof value==="boolean")return value;
  if(typeof value==="number")return Number.isFinite(value)?value:null;
  if(typeof value==="string")return value.slice(0,512);
  if(depth>=6)return "(nested data omitted)";
  if(Array.isArray(value))return value.slice(0,256).map(v=>bounded(v,depth+1));
  if(value&&typeof value==="object")return Object.fromEntries(Object.entries(value).slice(0,64).map(([k,v])=>[k.slice(0,80),bounded(v,depth+1)]));
  return null;
}
function decodedRecord(row,group,id){
  const notes=[];
  if(row.excluded){return {fields:{kind:row.kind,excluded:true},notes:["Embedded text, sound or command payload intentionally excluded."]};}
  const fields={};
  for(const [k,v] of Object.entries(row)){
    if(internal.has(k))continue;
    if(group==="Temp entity"&&["sparks","ricochet"].includes(row.kind)&&["sprite","life"].includes(k))continue;
    // The cosmetic Brass origin, velocity and rotation are reconstructed;
    // only the original packet attributes belong in recorded fields.
    if(row.kind==="recordedBrass"&&["origin","velocity","rotation"].includes(k))continue;
    fields[k]=bounded(v);
  }
  if(group==="Temp entity"&&row.kind==="unimplemented")notes.push("Type retained; its remaining fields are not decoded.");
  if(row.source==="Brass"||row.message==="Brass")notes.push("Recorded origin / velocity / rotation precede the renderer's cosmetic offset.");
  if(row.customHash)notes.push("Recorded custom spray digest; the original image is not part of this event.");
  if(row.slot===null)notes.push("No recipient slot is recorded; no player is inferred.");
  if(row.hltvNoPayload)notes.push("HLTV clientdata marker with zero payload: no local client or weapon fields are recorded.");
  if(row.resourceNamesOmitted)notes.push(row.resourceReceiptAvailable?"Original resource-list summary; open its receipt for validated names and numeric metadata.":"Resource-list count only; original entry receipt unavailable.");
  if(row.decodedSummaryOnly)notes.push(row.baselineReceiptAvailable?"Original baseline packet summary; open its receipt for individual entity masks and numeric fields.":"Original baseline packet summary; individual baseline field masks are unavailable.");
  if(row.fallbackDirectoryOmitted)notes.push("Fallback directory string omitted; numeric cheats byte retained.");
  if(group==="Client event")notes.push("Recorded virtual game-script parameters; absent arguments are not inferred.");
  if(row.originalPacket&&group==="Service"&&["3","21"].includes(String(id)))notes.push("Original packet grouping and selected event-argument delta masks. Untransmitted arguments are not inferred.");
  if(row.resourceExcluded)notes.push("Resource name/content omitted; not loaded or played.");
  if(row.textExcluded)notes.push("Text deliberately omitted; numeric presentation fields only.");
  if(row.privateFieldsOmitted)notes.push("Private or arbitrary string fields deliberately omitted.");
  if(group==="Service"&&String(id)==="17")notes.push(row.originalPacket?"Original ping packet; each entry retains its wire slot, ping and loss.":"A ping packet may contain multiple players.");
  return {fields,notes};
}
export class ProtocolFieldIndex{
  constructor(){this.groups=new Map();}
  add(group,id,row){
    if(id===null||id===undefined||!Number.isFinite(row?.time))return;
    const key=keyOf(group,id),t=timeOf(row.time);
    let at=this.groups.get(key);if(!at)this.groups.set(key,at=new Map());
    let rows=at.get(t);if(!rows)at.set(t,rows=[]);rows.push(row);
  }
  ingestEvents(rows){
    for(const row of rows){
      if(row.messageKey)this.add("User",row.messageKey,row);
      if(row.serviceId!==undefined)this.add("Service",row.serviceId,row);
    }
  }
  ingestPings(rows){for(const row of rows)if(row.serviceId===17)this.add("Service",17,row);}
  ingestTemps(rows){for(const row of rows)if(row.tempType!==undefined){this.add("Temp entity",row.tempType,row);this.add("Service",23,row);}}
  ingestServices(rows){for(const row of rows)if(row.serviceId!==undefined)this.add("Service",row.serviceId,row);}
  ingestSounds(rows){for(const row of rows)if(row.serviceId!==undefined)this.add("Service",row.serviceId,row);}
  ingestEffects(rows){
    for(const row of rows){
      if(row.tempType!==undefined)this.add("Temp entity",row.tempType,row);
      if(row.messageKey)this.add("User",row.messageKey,row);
    }
  }
  ingestClient(rows){for(const row of rows){
    this.add("Client event",row.eventIndex,row);
    if(row.serviceId!==undefined&&!Number.isInteger(row.sourcePacketSequence))this.add("Service",row.serviceId,{...row,time:row.packetTime,eventTime:row.time});
  }}
  ingestDirector(rows){
    for(const row of rows){
      const id=row.source==="svc_timescale"?55:directorIds[row.kind];
      if(id===undefined)continue;this.add("Director",id,row);
      this.add("Service",id===55?55:51,row);
    }
  }
  details(group,id,page){
    const map=this.groups.get(keyOf(group,id));
    return (page.times||[]).map((time,i)=>{
      const rows=map?.get(timeOf(time))||[],count=rows.length;
      const indexed=page.sameTimeCounts?.[i]??1,ordinal=page.ordinals?.[i]??0;
      if(!count)return {match:"unavailable",records:[],count:0,indexed};
      // A packet can contain multiple player pings; frame-based sources may
      // also omit some sign-on records. Only align ordinal when counts agree.
      const packetGroup=group==="Service"&&["3","17","21"].includes(String(id));
      const exact=count===indexed&&ordinal<count&&(!packetGroup||rows.every(row=>row.originalPacket===true));
      const selected=exact?[rows[ordinal]]:rows.slice(0,16);
      return {match:exact?"indexedOccurrence":"sameTimestamp",records:selected.map(row=>decodedRecord(row,group,id)),count,indexed,omitted:exact?0:Math.max(0,count-selected.length)};
    });
  }
}
