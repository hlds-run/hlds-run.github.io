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
    this.send=send;this.seek=seek;this.currentTime=currentTime;this.setMode=setMode;this.request=0;this.active=false;this.data=null;this.meta=null;
    $('protocolCurrentSnapshot').onclick=()=>this.open(null);
    $('snapshotBack').onclick=()=>this.leave();
    $('snapshotPreviousFrame').onclick=()=>this.show(this.data?.previousFrame,0);
    $('snapshotNextFrame').onclick=()=>this.show(this.data?.nextFrame,0);
    $('snapshotPreviousPage').onclick=()=>this.show(this.data?.frameSequence,Math.max(0,(this.data?.offset||0)-(this.data?.pageSize||16)));
    $('snapshotNextPage').onclick=()=>this.show(this.data?.frameSequence,(this.data?.offset||0)+(this.data?.pageSize||16));
    $('snapshotSeek').onclick=()=>{if(this.canSeek()){const t=this.data.storedTime;this.leave();$('protocolDialog').close();this.seek(t);}};
    $('snapshotExport').onclick=()=>{if(this.data?.available)exportJson(this.data,`replay-entity-frame-${this.data.frameSequence}-${this.data.offset+1}.json`);};
    $('snapshotFilter').oninput=()=>{
      clearTimeout(this.timer);const seq=this.data?.frameSequence??this.seq;
      if(!Number.isInteger(seq))return;
      this.timer=setTimeout(()=>{if(this.active)this.show(seq,0);},120);
    };
    this.disable();
  }
  reset(meta=null){this.leave();this.meta=meta;this.seq=null;this.data=null;$('snapshotFilter').value='';$('protocolCurrentSnapshot').disabled=!meta;}
  leave(){clearTimeout(this.timer);this.request++;this.active=false;this.setMode(false);}
  open(seq){
    if(!this.meta)return;
    this.active=true;this.setMode(true);$('snapshotFilter').value='';this.data=null;
    if(Number.isInteger(seq))this.show(seq,0);else this.show(null,0,this.currentTime());
  }
  disable(){for(const id of ['snapshotPreviousFrame','snapshotNextFrame','snapshotSeek','snapshotPreviousPage','snapshotNextPage','snapshotExport'])$(id).disabled=true;}
  show(seq,offset,at=null){
    if(!this.active||(!Number.isInteger(seq)&&!Number.isFinite(at)))return;
    clearTimeout(this.timer);this.seq=seq;this.data=null;this.disable();$('snapshotFilter').disabled=!Number.isInteger(seq);
    $('snapshotHeading').textContent='Reading decoded frame…';$('snapshotSource').textContent='';$('snapshotPageSummary').textContent='';$('snapshotRows').replaceChildren();$('snapshotSchemas').hidden=true;
    this.send({kind:'snapshot',request:++this.request,seq,at,offset,filter:$('snapshotFilter').value});
  }
  canSeek(){const t=this.data?.storedTime;return this.data?.available&&Number.isFinite(t)&&t>=this.meta.start&&t<=this.meta.end;}
  receive(message){
    if(!this.active||message.request!==this.request)return;
    const {kind,request,...data}=message;this.data=data;this.seq=data.frameSequence;
    const sequence=Number.isInteger(data.frameSequence);$('snapshotFilter').disabled=!sequence;
    $('snapshotHeading').textContent=sequence?`Frame ${fmt(data.frameNumber)} / ${fmt(data.frameCount)} · playback ${time(data.storedTime-this.meta.start)}`:'No stored entity frame';
    const service=data.entityService===40?'full entity packet':data.entityService===41?'delta entity packet':'unknown entity packet';
    $('snapshotSource').textContent=sequence?`Stored sequence ${data.frameSequence} · source packet ${data.sourcePacketSequence} · ${service}${data.deltaBaseFrame!==null&&data.deltaBaseFrame!==undefined?` (base stored frame ${data.deltaBaseFrame}, byte ${data.deltaSequenceByte})`:''} · ${data.hasRecordedPacketTime?`recorded svc_time ${Number(data.recordedPacketTime).toFixed(3)}`:'no svc_time in this packet'}`:'';
    $('snapshotPreviousFrame').disabled=!Number.isInteger(data.previousFrame);$('snapshotNextFrame').disabled=!Number.isInteger(data.nextFrame);$('snapshotSeek').disabled=!this.canSeek();
    if(!data.available){$('snapshotPageSummary').textContent=data.reason||'Stored entity fields unavailable.';return;}
    const entities=data.entities||[],schemata=data.schemas||{};
    $('snapshotPageSummary').textContent=entities.length?`${fmt(data.offset+1)}–${fmt(data.offset+entities.length)} of ${fmt(data.filteredEntities)} matching ${data.filteredEntities===1?"entity":"entities"} · ${fmt(data.totalEntities)} in frame`:`No matching entities · ${fmt(data.totalEntities)} in frame`;
    const frag=document.createDocumentFragment();
    for(const entity of entities){
      const details=el('details',undefined,'snapshot-entity'),summary=el('summary');summary.append(el('strong',`#${entity.entityId} ${entity.kind}`),el('span',entity.model??(entity.modelIndex===null?'model not in schema':`Model index ${entity.modelIndex}`)));
      details.append(summary);details.open=entities.length===1;
      const schema=schemata[entity.schema],caption=el('p',`${entity.schema} · ${entity.fields.length} schema fields${schema&&schema.indexedFields<schema.fieldCount?' (limited)':''}`,'protocol-field-note');details.append(caption);
      if(!entity.schemaAvailable){details.append(el('p','Schema unavailable; no numeric fields inferred.','protocol-field-note'));frag.append(details);continue;}
      const table=el('table',undefined,'snapshot-field-table'),thead=el('thead'),tr=el('tr');for(const h of ['Field','Decoded value','Type'])tr.append(el('th',h));thead.append(tr);table.append(thead);const body=el('tbody');
      for(const field of entity.fields){const desc=schema?.fields?.[field.index],r=el('tr');const label=field.name??`Field ${field.index}`;r.append(el('td',label),el('td',field.excluded?'Excluded string':field.available?String(field.value):'Unavailable'),el('td',desc?`${desc.type}${desc.signed?' · signed':''}`:'—'));body.append(r);}
      table.append(body);details.append(table);frag.append(details);
    }
    $('snapshotRows').replaceChildren(frag);
    const keys=Object.keys(schemata);$('snapshotSchemas').hidden=!keys.length;$('snapshotSchemas').open=false;$('snapshotSchemaFields').textContent=JSON.stringify(schemata,null,2);
    $('snapshotPreviousPage').disabled=data.offset===0;$('snapshotNextPage').disabled=data.offset+entities.length>=data.filteredEntities;$('snapshotExport').disabled=false;
  }
}
