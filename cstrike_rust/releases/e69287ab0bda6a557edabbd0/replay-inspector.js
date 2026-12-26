import {SnapshotInspector,exportJson} from "./replay-snapshot-inspector.js";
import {ResourceInspector} from "./replay-resource-inspector.js";
const $=id=>document.getElementById(id);
const fmt=n=>Number(n||0).toLocaleString();
const clock=t=>{
  const ms=Math.round(Math.abs(t)*1000);
  return (t<0?"−":"")+Math.floor(ms/60000)+":"+String(Math.floor(ms/1000)%60).padStart(2,"0")+"."+String(ms%1000).padStart(3,"0");
};
export class ProtocolInspector {
  constructor(send,seek,currentTime){
    this.send=send;this.seek=seek;this.dialog=$("protocolDialog");this.request=0;this.clientReceiptRequest=0;this.clientReceiptPending=new Map();
    this.snapshot=new SnapshotInspector(send,seek,currentTime,(active,mode)=>this.snapshotMode(active,mode));
    this.resources=new ResourceInspector(send,(active)=>this.resourceMode(active));
    $("protocolToggle").onclick=()=>{if(this.rows.length){this.resources.leave();this.snapshot.leave();this.dialog.showModal();this.render();}};
    $("protocolClose").onclick=()=>this.dialog.close();
    $("protocolGroup").onchange=$("protocolFilter").oninput=()=>this.render();
    $("protocolPrev").onclick=()=>this.page(Math.max(0,this.offset-100));
    $("protocolNext").onclick=()=>this.page(this.offset+100);
    $("protocolExport").onclick=()=>this.exportPage();
    this.reset();
  }
  get open(){return this.dialog.open;}
  reset(){
    this.request++;this.clientReceiptPending.clear();
    this.snapshot.reset();this.resources.reset();
    this.rows=[];this.meta=null;this.selected=null;this.offset=0;this.currentPage=null;
    if(this.open)this.dialog.close();
    $("protocolToggle").disabled=true;
    $("protocolRows").replaceChildren();$("protocolOccurrences").replaceChildren();
    $("protocolSelected").textContent="Select a message";
    $("protocolOccurrenceSummary").textContent="";
    $("protocolPrev").disabled=$("protocolNext").disabled=$("protocolExport").disabled=true;
  }
  load(rows,meta,wireSummary){
    this.reset();this.rows=rows;this.meta=meta;this.snapshot.reset(meta);
    $("protocolToggle").disabled=!rows.length;
    $("protocolGroup").value="";$("protocolFilter").value="";
    const events=rows.filter(r=>r.group!=="Entity snapshot"), snapshots=rows.find(r=>r.group==="Entity snapshot")?.count??0;
    const indexed=events.reduce((n,r)=>n+r.indexed,0),total=events.reduce((n,r)=>n+r.count,0);
    const container=meta.demoContainer;
    const coverage=events.reduce((c,r)=>(c[r.coverage]=(c[r.coverage]||0)+1,c),{});
    const coverageEl=$("protocolCoverage");
    if(coverageEl){
      coverageEl.textContent=fmt(coverage.Partial)+" types with decoded fields · "+fmt(coverage.Counted)+" count-only · "+fmt(coverage.Excluded)+" payload excluded";
      coverageEl.title="Type coverage, not a guarantee of every field or occurrence. Open a row to inspect the actual retained fields and any limits.";
    }
    $("protocolSummary").textContent=fmt(events.length)+" message types · "+fmt(total)+" framed records · "+fmt(indexed)+" indexed times"+(snapshots?" · "+fmt(snapshots)+" stored frames":"")+(wireSummary?" · "+fmt(wireSummary.retainedEntries)+" packet entries"+(wireSummary.cappedFrames?" (trace limited)":""):"")+(container&&!container.complete?" · DEM container partially indexed":"")+(container?.trailingBytesAfterTerminator?" · "+fmt(container.trailingBytesAfterTerminator)+" trailing bytes ignored":"");
  }
  render(){
    const filter=$("protocolFilter").value.toLowerCase(),group=$("protocolGroup").value;
    const rows=this.rows.filter(r=>(!group||r.group===group)&&(!filter||[r.group,r.name,r.id,r.coverage].some(v=>v.toLowerCase().includes(filter))));
    const frag=document.createDocumentFragment();
    for(const r of rows){
      const tr=document.createElement("tr"), name=document.createElement("td"), count=document.createElement("td"),coverage=document.createElement("td"),button=document.createElement("button"),small=document.createElement("small");
      button.type="button";button.textContent=r.name;
      small.textContent=r.group+" · "+r.id.split(":")[0];
      button.append(small);button.setAttribute("aria-pressed",String(this.selected===r));
      button.onclick=()=>{this.selected=r;this.render();this.page(0);};
      name.append(button);count.textContent=fmt(r.count);coverage.textContent=r.coverage;coverage.dataset.coverage=r.coverage;coverage.title=r.coverage==="Partial"?"Known fields decoded; individual payloads may be incomplete":r.coverage==="Excluded"?"Payload intentionally excluded; occurrence times retained":"Occurrence times/counts only";
      tr.append(name,count,coverage);frag.append(tr);
    }
    $("protocolRows").replaceChildren(frag);
    if(this.selected&&!rows.includes(this.selected)){
      this.selected=null;this.currentPage=null;this.request++;this.clientReceiptPending.clear();$("protocolSelected").textContent="Select a message";$("protocolOccurrenceSummary").textContent="";
      $("protocolOccurrences").replaceChildren();$("protocolPrev").disabled=$("protocolNext").disabled=$("protocolExport").disabled=true;
    }
  }
  page(offset){
    if(!this.selected)return;
    const r=this.selected;this.offset=offset;this.currentPage=null;this.clientReceiptPending.clear();
    $("protocolSelected").textContent=r.name;
    $("protocolOccurrenceSummary").textContent="Reading recorded occurrences…";
    $("protocolOccurrences").replaceChildren();
    $("protocolPrev").disabled=$("protocolNext").disabled=$("protocolExport").disabled=true;
    this.send({kind:"protocolOccurrences",request:++this.request,group:r.group,id:r.id,offset});
  }
  packetFields(container,fields){
    const summary=document.createElement("p");summary.className="protocol-packet-summary";
    summary.textContent="Packet #"+fmt(fields.sourcePacketSequence)+" · byte "+fmt(fields.packetPayloadOffset)+" · "+fmt(fields.payloadBytes)+" bytes";
    container.append(summary);
    if(Array.isArray(fields.players)){
      const table=document.createElement("table"),head=document.createElement("thead"),header=document.createElement("tr"),body=document.createElement("tbody");table.className="protocol-packet-pings";
      for(const label of ["Slot","Wire slot","Ping","Loss"]){const th=document.createElement("th");th.textContent=label;header.append(th);}
      head.append(header);table.append(head,body);
      for(const p of fields.players){
        const tr=document.createElement("tr");
        for(const v of [p.slot,p.wireSlot,p.ping,p.loss]){const td=document.createElement("td");td.textContent=String(v??"—");tr.append(td);}
        body.append(tr);
      }
      container.append(table);
    }
    if(Array.isArray(fields.events)){
      const list=document.createElement("div");list.className="protocol-packet-events";
      for(const [i,event] of fields.events.entries()){
        const details=document.createElement("details"),title=document.createElement("summary");details.className="protocol-packet-event";
        title.textContent="#"+fmt(i+1)+" · "+(event.script||("Event "+event.eventIndex))+(event.wireArguments?" · "+fmt(event.wireArguments.presentFields)+" fields":"");
        details.append(title);
        if(Number.isFinite(event.time)&&event.time>=this.meta.start&&event.time<=this.meta.end){
          const seek=document.createElement("button");seek.type="button";seek.className="snapshot-open packet-event-seek";seek.textContent="Seek event · "+clock(event.time-this.meta.start);seek.onclick=()=>{this.dialog.close();this.seek(event.time);};details.append(seek);
        }
        // Build per-event detail only when opened; still export every entry.
        let built=false;
        details.addEventListener("toggle",()=>{
          if(!details.open||built)return;built=true;
          const meta=document.createElement("p");meta.className="protocol-packet-summary";
          meta.textContent="Entity index "+(event.packetEntityIndex??"not sent")+" · delay "+(event.delayWirePresent?String(event.delay)+" s":"not sent");details.append(meta);
          const wire=event.wireArguments;
          const mask=document.createElement("p");mask.className="protocol-packet-summary";
          mask.textContent=wire?"Selected mask "+wire.fieldMask+" · schema "+String(wire.schemaVersion??"unknown"):
            event.argumentsWirePresent?"Original delta receipt unavailable":"No event argument delta transmitted";
          details.append(mask);
          if(Array.isArray(wire?.fields)&&wire.fields.length){
            const table=document.createElement("table"),head=document.createElement("thead"),header=document.createElement("tr"),rows=document.createElement("tbody");table.className="protocol-packet-pings protocol-event-fields";
            for(const heading of ["Field","Value"]){const th=document.createElement("th");th.textContent=heading;header.append(th);}
            head.append(header);table.append(head,rows);
            for(const f of wire.fields){const tr=document.createElement("tr"),key=document.createElement("td"),value=document.createElement("td");key.textContent=f.name??("#"+f.index);value.textContent=f.excluded?"Excluded":f.available?String(f.value):"Unavailable";tr.append(key,value);rows.append(tr);}
            details.append(table);
          }
          const raw=document.createElement("details"),heading=document.createElement("summary");heading.textContent="Full event JSON";raw.append(heading);
          raw.addEventListener("toggle",()=>{if(raw.open&&!raw.querySelector("pre")){const pre=document.createElement("pre");pre.textContent=JSON.stringify(event,null,2);raw.append(pre);}});
          details.append(raw);
        });
        list.append(details);
      }
      container.append(list);
    }
    if(fields.entriesTruncated||fields.eventsTruncated){
      const note=document.createElement("p");note.className="protocol-field-note";note.textContent="Packet entry retention limit reached; original count is preserved.";container.append(note);
    }
    const raw=document.createElement("details"),heading=document.createElement("summary");heading.textContent="Full packet JSON";raw.append(heading);
    raw.addEventListener("toggle",()=>{if(raw.open&&!raw.querySelector("pre")){const pre=document.createElement("pre");pre.textContent=JSON.stringify(fields,null,2);raw.append(pre);}});
    container.append(raw);
  }
  receive(m){
    if(m.request!==this.request||!this.selected)return;
    const r=this.selected;this.offset=m.offset||0;
    const n=m.times?.length||0,decoded=(m.details||[]).filter(d=>d.records.length>0).length;
    $("protocolOccurrenceSummary").textContent=n?fmt(this.offset+1)+"–"+fmt(this.offset+n)+" of "+fmt(m.indexed)+" indexed"+(m.indexed<m.count?" ("+fmt(m.count)+" counted; partial timestamp index)":"")+" · fields "+decoded+"/"+n:"No indexed timestamps.";
    const frag=document.createDocumentFragment(),occurrences=[];
    for(const [i,t] of (m.times||[]).entries()){
      const row=document.createElement("div"),button=document.createElement("button");button.type="button";row.className="protocol-occurrence";
      const fileClock=r.group==="Demo record";
      const inRange=!fileClock&&Number.isFinite(t)&&t>=this.meta.start&&t<=this.meta.end;
      const section=m.details?.[i]?.records?.[0]?.fields?.directoryEntry;
      const label=fileClock&&Number.isFinite(t)?"File "+clock(t)+(Number.isInteger(section)?" · Section "+section:""):inRange?clock(t-this.meta.start):"Sign-on / outside playback";
      button.textContent="#"+fmt(this.offset+i+1)+" · "+label;
      button.disabled=!inRange;
      button.onclick=()=>{this.dialog.close();this.seek(t);};
      row.append(button);
      const detail=m.details?.[i]||{match:"unavailable",records:[],count:0,indexed:m.sameTimeCounts?.[i]??1};
      const occurrence={number:this.offset+i+1,time:t,clock:fileClock?"demoFile":"playback",seekable:inRange,...detail};
      occurrences.push(occurrence);
      const association=detail.records[0]?.fields?.playbackAssociation;
      if(fileClock&&association?.source==="exactUniqueLocalCommandBody"&&Number.isFinite(association.scheduledEventTime)&&association.scheduledEventTime>=this.meta.start&&association.scheduledEventTime<=this.meta.end){
        const related=document.createElement("button");related.type="button";related.className="snapshot-open local-event-seek";related.textContent="Seek associated event · "+clock(association.scheduledEventTime-this.meta.start);related.title="Recorded playback frame and event delay, not the file clock";related.onclick=()=>{this.dialog.close();this.seek(association.scheduledEventTime);};row.append(related);
      }
      if(Number.isInteger(detail.snapshotSequence)){
        const inspect=document.createElement("button");inspect.type="button";inspect.className="snapshot-open";inspect.textContent="Inspect entities ("+fmt(detail.records?.[0]?.fields?.entityCount)+")";inspect.onclick=()=>this.snapshot.open(detail.snapshotSequence);row.append(inspect);
      }
      if(detail.records.length){
        const disclosure=document.createElement("details"),summary=document.createElement("summary");
        disclosure.className="protocol-fields";
        if(Number.isInteger(detail.snapshotSequence))disclosure.classList.add("snapshot-header-fields");
        const grouped=detail.match==="sameTimestamp";
        summary.textContent=grouped?"Grouped fields ("+detail.count+")":"Decoded fields";
        disclosure.append(summary);
        if(grouped){
          const info=document.createElement("p");info.className="protocol-field-note";
          info.textContent="At this timestamp: "+detail.count+" decoded record(s), "+detail.indexed+" indexed occurrence(s). Individual association is not guaranteed.";
          if(detail.omitted)info.textContent+=" "+detail.omitted+" additional records omitted from this row.";
          disclosure.append(info);
        }
        for(const [j,record] of detail.records.entries()){
          const body=document.createElement("div"),pre=document.createElement("pre");body.className="protocol-field-record";
          if(detail.records.length>1){const heading=document.createElement("strong");heading.textContent="Decoded record "+(j+1);body.append(heading);}
          if(record.fields?.originalPacket)this.packetFields(body,record.fields);
          else{pre.textContent=JSON.stringify(record.fields,null,2);body.append(pre);}
          if(Number.isInteger(record.fields?.resourceReceiptIndex)&&record.fields.resourceReceiptAvailable&&$("protocolResourceView")){
            const open=document.createElement("button");open.type="button";open.className="resource-receipt-open";open.textContent="Inspect original resource list";open.onclick=()=>this.resources.open(record.fields.resourceReceiptIndex);body.append(open);
          }
          if(Number.isInteger(record.fields?.baselineReceiptIndex)&&record.fields.baselineReceiptAvailable){
            const open=document.createElement("button");open.type="button";open.className="baseline-receipt-open";open.textContent="Inspect original baseline entities";open.onclick=()=>this.snapshot.openBaseline(record.fields.baselineReceiptIndex);body.append(open);
          }
          if(Number.isInteger(record.fields?.clientReceiptIndex)&&record.fields.clientReceiptAvailable){
            const open=document.createElement("button"),receipt=document.createElement("div");open.type="button";open.className="client-receipt-open";open.textContent="Inspect original client / weapon delta";receipt.className="client-receipt-result";receipt.hidden=true;
            open.onclick=()=>{
              if(record.localReceipt){receipt.hidden=!receipt.hidden;return;}
              const request=++this.clientReceiptRequest;open.disabled=true;open.textContent="Reading original packet fields…";
              this.clientReceiptPending.set(request,{record,receipt,open,pageRequest:this.request});
              this.send({kind:"clientReceipt",request,index:record.fields.clientReceiptIndex});
            };body.append(open,receipt);
          }
          for(const note of record.notes||[]){const caption=document.createElement("p");caption.className="protocol-field-note";caption.textContent=note;body.append(caption);}
          disclosure.append(body);
        }
        row.append(disclosure);
      }else{
        const unavailable=document.createElement("small");unavailable.className="protocol-field-unavailable";
        unavailable.textContent=r.coverage==="Excluded"?"Payload excluded":fileClock?"Separate file clock":"No decoded fields";
        row.append(unavailable);
      }
      frag.append(row);
    }
    $("protocolOccurrences").replaceChildren(frag);
    this.currentPage={group:r.group,id:r.id,name:r.name,coverage:r.coverage,count:m.count,indexed:m.indexed,offset:this.offset,occurrences};
    $("protocolPrev").disabled=this.offset===0;
    $("protocolNext").disabled=this.offset+n>=m.indexed;
    $("protocolExport").disabled=!n;
  }
  snapshotMode(active,mode){
    $("protocolTitle").textContent=active?(mode==="baseline"?"Original baseline":"Entity snapshot"):"Event inspector";
    for(const id of ["protocolSummary","protocolCoverage","protocolNote","protocolFilters","protocolBody"])if($(id))$(id).hidden=active;
    $("protocolSnapshotView").hidden=!active;
  }
  resourceMode(active){
    $("protocolTitle").textContent=active?"Original resource list":"Event inspector";
    for(const id of ["protocolSummary","protocolCoverage","protocolNote","protocolFilters","protocolBody"])if($(id))$(id).hidden=active;
    if($("protocolResourceView"))$("protocolResourceView").hidden=!active;
  }
  setCatalog(catalog){this.resources.setCatalog(catalog);}
  receiveResource(m){this.resources.receive(m);}
  receiveSnapshot(m){this.snapshot.receive(m);}
  receiveClientReceipt(m){
    const pending=this.clientReceiptPending.get(m.request);this.clientReceiptPending.delete(m.request);
    if(!pending||pending.pageRequest!==this.request||!pending.receipt.isConnected)return;
    const {kind,request,...data}=m;const {record,receipt,open}=pending;open.disabled=false;open.textContent="Show / hide original delta";receipt.hidden=false;receipt.replaceChildren();
    if(!data.available){receipt.textContent=data.reason||"Original packet fields unavailable.";open.textContent="Retry packet inspection";return;}
    record.localReceipt=data;const summary=document.createElement("p");summary.className="protocol-field-note";summary.textContent=`Client fields ${data.clientData?.presentFields??0} · ${data.retainedWeaponDeltas}/${data.weaponDeltaCount} weapon entries · local recipient ${data.recipientSlot??"not recorded"}`;
    const pre=document.createElement("pre");pre.textContent=JSON.stringify(data,null,2);const download=document.createElement("button");download.type="button";download.textContent="Export local packet JSON";download.onclick=()=>exportJson(data,`replay-client-packet-${data.sourcePacketSequence}-${data.receiptIndex}.json`);receipt.append(summary,pre,download);
  }
  exportPage(){
    if(!this.currentPage?.occurrences.length)return;
    const safe=s=>String(s).replace(/[^a-zA-Z0-9_-]+/g,"_").slice(0,80);
    exportJson(this.currentPage,"replay-"+safe(this.currentPage.group)+"-"+safe(this.currentPage.name)+"-"+(this.currentPage.offset+1)+".json");
  }
}
