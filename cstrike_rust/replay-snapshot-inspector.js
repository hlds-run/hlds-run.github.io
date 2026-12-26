const $=id=>document.getElementById(id);
const fmt=n=>Number(n||0).toLocaleString();
const time=t=>{if(!Number.isFinite(t))return '—';const ms=Math.round(Math.abs(t)*1000);return `${t<0?'−':''}${Math.floor(ms/60000)}:${String(Math.floor(ms/1000)%60).padStart(2,'0')}.${String(ms%1000).padStart(3,'0')}`;};
const el=(tag,content,cls)=>{const e=document.createElement(tag);if(content!==undefined)e.textContent=content;if(cls)e.className=cls;return e;};
export function exportJson(data,name){
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=el('a');
  link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export class SnapshotInspector{
  constructor(send,seek,currentTime,setMode){
    this.send=send;this.seek=seek;this.currentTime=currentTime;this.setMode=setMode;this.request=0;this.active=false;this.data=null;this.meta=null;this.mode="state";
    $('protocolCurrentSnapshot').onclick=()=>this.open(null);
    $('snapshotBack').onclick=()=>this.leave();
    $('snapshotStateMode').onclick=()=>this.switchMode('state');
    $('snapshotWireMode').onclick=()=>this.switchMode('wire');
    $('snapshotPreviousFrame').onclick=()=>this.show(this.data?.previousFrame,0);
    $('snapshotNextFrame').onclick=()=>this.show(this.data?.nextFrame,0);
    $('snapshotPreviousPage').onclick=()=>this.show(this.seq,Math.max(0,(this.data?.offset||0)-(this.data?.pageSize||16)));
    $('snapshotNextPage').onclick=()=>this.show(this.seq,(this.data?.offset||0)+(this.data?.pageSize||16));
    $('snapshotSeek').onclick=()=>{if(this.canSeek()){const t=this.data.storedTime;this.leave();$('protocolDialog').close();this.seek(t);}};
    $('snapshotExport').onclick=()=>{if(this.data?.available)exportJson(this.data,this.mode==='baseline'?`replay-baseline-packet-${this.data.baselineReceiptIndex+1}-${this.data.offset+1}.json`:`replay-${this.mode==='wire'?'packet-delta':'entity'}-frame-${this.data.frameSequence}-${this.data.offset+1}.json`);};
    $('snapshotFilter').oninput=()=>{
      clearTimeout(this.timer);const seq=this.seq;
      if(!Number.isInteger(seq))return;
      this.timer=setTimeout(()=>{if(this.active)this.show(seq,0);},120);
    };
    this.disable();
  }
  reset(meta=null){this.leave();this.meta=meta;this.seq=null;this.data=null;$('snapshotFilter').value='';$('protocolCurrentSnapshot').disabled=!meta;}
  leave(){clearTimeout(this.timer);this.request++;this.active=false;this.setMode(false);}
  open(seq){
    if(!this.meta)return;
    this.active=true;this.mode='state';this.setMode(true,this.mode);$('snapshotFilter').value='';this.data=null;this.updateMode();
    if(Number.isInteger(seq))this.show(seq,0);else this.show(null,0,this.currentTime());
  }
  openBaseline(index){
    if(!this.meta||!Number.isInteger(index)||index<0)return;
    this.active=true;this.mode='baseline';this.setMode(true,this.mode);$('snapshotFilter').value='';this.data=null;this.updateMode();this.show(index,0);
  }
  updateMode(){
    const baseline=this.mode==='baseline',wire=this.mode==='wire';$('snapshotStateMode').setAttribute('aria-pressed',String(!wire));$('snapshotWireMode').setAttribute('aria-pressed',String(wire));
    $('snapshotStateMode').parentElement.hidden=baseline;
    for(const id of ['snapshotPreviousFrame','snapshotNextFrame','snapshotSeek'])$(id).hidden=baseline;
    $('protocolSnapshotView').setAttribute('aria-label',baseline?'Original spawn baseline packet':'Stored entity snapshot');
    $('snapshotNote').textContent=baseline?'Original spawn-baseline deltas against zero state. Numeric values and masks are captured before storing the baseline. Instanced records have no entity number or type header.':wire?'Original packet entries and exact field masks. Numeric values are captured at incoming decode, before stored-state recompression. Inherited fields are not listed.': 'Stored decoded entity state from the registered schemas. It can contain inherited or recompressed values; it is not the original packet delta mask or the interpolated render.';
    $('snapshotFilter').placeholder=baseline?'Entity ID, instance N, type or model':wire?'ID, action, type or transmitted model':'ID, model or type';
  }
  switchMode(mode){
    const seq=this.data?.frameSequence??this.seq;if(!this.active||this.mode==='baseline'||mode===this.mode||!Number.isInteger(seq))return;
    this.mode=mode;if(!/^\d+$/.test($('snapshotFilter').value.trim()))$('snapshotFilter').value='';this.updateMode();this.show(seq,0);
  }
  disable(){for(const id of ['snapshotPreviousFrame','snapshotNextFrame','snapshotSeek','snapshotPreviousPage','snapshotNextPage','snapshotExport'])$(id).disabled=true;}
  show(seq,offset,at=null){
    if(!this.active||(!Number.isInteger(seq)&&!Number.isFinite(at)))return;
    clearTimeout(this.timer);this.seq=seq;this.data=null;this.disable();$('snapshotFilter').disabled=!Number.isInteger(seq);$('snapshotStateMode').disabled=$('snapshotWireMode').disabled=!Number.isInteger(seq);
    $('snapshotHeading').textContent=this.mode==='baseline'?'Reading original baseline…':'Reading decoded frame…';$('snapshotSource').textContent='';$('snapshotPageSummary').textContent='';$('snapshotRows').replaceChildren();$('snapshotSchemas').hidden=true;
    if(this.mode==='baseline')this.send({kind:'baselineReceipt',request:++this.request,index:seq,offset,filter:$('snapshotFilter').value});
    else this.send({kind:'snapshot',request:++this.request,seq,at,offset,mode:this.mode,filter:$('snapshotFilter').value});
  }
  canSeek(){const t=this.data?.storedTime;return this.data?.available&&Number.isFinite(t)&&t>=this.meta.start&&t<=this.meta.end;}
  receive(message){
    if(!this.active||message.request!==this.request)return;
    const {kind,request,...data}=message;this.data=data;
    const baseline=this.mode==='baseline';this.seq=baseline?data.baselineReceiptIndex:data.frameSequence;
    const sequence=Number.isInteger(this.seq);$('snapshotFilter').disabled=!sequence;$('snapshotStateMode').disabled=$('snapshotWireMode').disabled=!sequence||baseline;
    $('snapshotHeading').textContent=baseline?(sequence?`Baseline packet ${fmt(data.baselineReceiptIndex+1)} · ${fmt(data.entityBaselineCount)} entities · ${fmt(data.instancedBaselineCount)} instanced`:'No retained baseline packet'):(sequence?`Frame ${fmt(data.frameNumber)} / ${fmt(data.frameCount)} · playback ${time(data.storedTime-this.meta.start)}`:'No stored entity frame');
    const service=data.entityService===40?'full entity packet':data.entityService===41?'delta entity packet':'unknown entity packet';
    $('snapshotSource').textContent=baseline?(sequence?`Source packet ${data.sourcePacketSequence} · received clock ${Number(data.baselineTime).toFixed(3)} · payload +${data.packetPayloadOffset} (${data.packetPayloadBytes} bytes)`:''):(sequence?`Stored sequence ${data.frameSequence} · source packet ${data.sourcePacketSequence} · ${service}${data.deltaBaseFrame!==null&&data.deltaBaseFrame!==undefined?` (base stored frame ${data.deltaBaseFrame}, byte ${data.deltaSequenceByte})`:''} · ${data.hasRecordedPacketTime?`recorded svc_time ${Number(data.recordedPacketTime).toFixed(3)}`:'no svc_time in this packet'}${this.mode==='wire'&&Number.isInteger(data.entityPayloadOffset)?` · packet payload +${data.entityPayloadOffset} (${data.entityPayloadBytes} bytes)`:''}`:'');
    $('snapshotPreviousFrame').disabled=baseline||!Number.isInteger(data.previousFrame);$('snapshotNextFrame').disabled=baseline||!Number.isInteger(data.nextFrame);$('snapshotSeek').disabled=baseline||!this.canSeek();
    if(!data.available){$('snapshotPageSummary').textContent=data.reason||'Stored entity fields unavailable.';return;}
    const entities=data.entities||[],schemata=data.schemas||{},wire=baseline||this.mode==='wire';
    const unit=wire?'entries':'entities',single=wire?'entry':'entity';
    $('snapshotPageSummary').textContent=entities.length?`${fmt(data.offset+1)}–${fmt(data.offset+entities.length)} of ${fmt(data.filteredEntities)} matching ${data.filteredEntities===1?single:unit} · ${fmt(data.totalEntities)} ${wire?'transmitted':'in frame'}`:`No matching ${unit} · ${fmt(data.totalEntities)} ${wire?'transmitted':'in frame'}`;
    if(wire&&data.packetTraceCapped)$('snapshotPageSummary').textContent+=` · storage limit: ${fmt(data.retainedPacketEntries)} retained`;
    const frag=document.createDocumentFragment();
    for(const entity of entities){
      const details=el('details',undefined,'snapshot-entity'),summary=el('summary');summary.append(el('strong',baseline?(entity.instancedIndex===null?`#${entity.entityId} baseline`:`Instance ${entity.instancedIndex}`):`#${entity.entityId} ${wire?entity.wireAction:entity.kind}`),el('span',wire?`${entity.kind} · ${entity.presentFields} transmitted field(s)${entity.model?' · '+entity.model:''}`:entity.model??(entity.modelIndex===null?'model not in schema':`Model index ${entity.modelIndex}`)));
      details.append(summary);details.open=entities.length===1;
      const schema=schemata[entity.schema];
      if(wire){
        details.append(el('p',`Packet entry ${entity.entryNumber} · ${entity.baselineSource}${baseline&&entity.entityType!==null?' · type header '+entity.entityType:''}${entity.baselineReference!==null?' · '+(entity.baselineReferenceKind==='instancedIndex'?'instance '+entity.baselineReference:'entity #'+entity.baselineReference):''}${entity.fieldMask!==null?' · mask '+entity.fieldMask+' ('+entity.fieldMaskBytes+' byte(s))':' · no field mask'}`,'protocol-field-note'));
        if(entity.wireAction==='removed'){details.append(el('p','Original remove marker; no entity fields were transmitted.','protocol-field-note'));frag.append(details);continue;}
        if(entity.headerInstancedIndex!==null||entity.headerBaselineOffset!==null)details.append(el('p',`${entity.headerInstancedIndex!==null?'Header instanced index '+entity.headerInstancedIndex:''}${entity.headerBaselineOffset!==null?' · header baseline offset '+entity.headerBaselineOffset:''}`,'protocol-field-note'));
      }
      const caption=el('p',`${entity.schema??'Unknown schema'} · ${entity.fields.length} ${wire?'transmitted':'schema'} fields${schema&&schema.indexedFields<schema.fieldCount?' (schema limited)':''}`,'protocol-field-note');details.append(caption);
      if(!entity.schemaAvailable&&!wire){details.append(el('p','Schema unavailable; no numeric fields inferred.','protocol-field-note'));frag.append(details);continue;}
      if(!entity.fields.length){details.append(el('p','No fields selected by the original packet mask.','protocol-field-note'));frag.append(details);continue;}
      const table=el('table',undefined,'snapshot-field-table'),thead=el('thead'),tr=el('tr');for(const h of ['Field',wire?'Decoded wire value':'Decoded value','Type'])tr.append(el('th',h));thead.append(tr);table.append(thead);const body=el('tbody');
      for(const field of entity.fields){const desc=schema?.fields?.[field.index],r=el('tr');const label=field.name??`Field ${field.index}`;r.append(el('td',label),el('td',field.excluded?'Excluded string':field.available?String(field.value):'Unavailable'),el('td',desc?`${desc.type}${desc.signed?' · signed':''}`:'—'));body.append(r);}
      table.append(body);details.append(table);frag.append(details);
    }
    $('snapshotRows').replaceChildren(frag);
    const keys=Object.keys(schemata);$('snapshotSchemas').hidden=!keys.length;$('snapshotSchemas').open=false;$('snapshotSchemaFields').textContent=JSON.stringify(schemata,null,2);
    $('snapshotPreviousPage').disabled=data.offset===0;$('snapshotNextPage').disabled=data.offset+entities.length>=data.filteredEntities;$('snapshotExport').disabled=false;
  }
}
