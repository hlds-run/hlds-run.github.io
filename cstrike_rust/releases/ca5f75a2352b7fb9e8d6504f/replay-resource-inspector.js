import {exportJson} from './replay-snapshot-inspector.js';
const $=id=>document.getElementById(id);
const fmt=n=>Number(n||0).toLocaleString();
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
// Matching a stock-catalog path is not a map/asset checksum or a claim that
// the recording used that revision. Never download the path during inspection.
export function resourceCatalogComparison(resource,catalog){
  if(resource.embeddedModel)return {status:'embeddedBspModel',label:'Embedded BSP model'};
  if(!resource.catalogPath)return {status:'referenceOnly',label:resource.nameExcluded?'Name omitted':'Reference only'};
  if(!catalog?.files)return {status:'unknown',label:'Catalog not loaded'};
  const path=resource.catalogPath;
  if(Object.hasOwn(catalog.files,path))return {status:'catalogued',label:'In stock catalog',catalogBytes:catalog.files[path]?.bytes??null};
  return {status:'notCatalogued',label:'Not in stock catalog'};
}
export class ResourceInspector{
 constructor(send,setMode){
  this.send=send;this.setMode=setMode;this.request=0;this.active=false;this.index=null;this.data=null;this.catalog=null;
  const back=$('resourceBack');if(!back)return; // tolerate a cached pre-resource HTML shell
  back.onclick=()=>this.leave();$('resourcePrevious').onclick=()=>this.show(Math.max(0,(this.data?.offset||0)-(this.data?.pageSize||32)));
  $('resourceNext').onclick=()=>this.show((this.data?.offset||0)+(this.data?.pageSize||32));
  $('resourceFilter').oninput=()=>{clearTimeout(this.timer);this.timer=setTimeout(()=>{if(this.active)this.show(0);},120);};
  $('resourceExport').onclick=()=>{if(this.data?.available){const catalogComparison=this.data.resources.map(r=>({listIndex:r.listIndex,...resourceCatalogComparison(r,this.catalog)}));exportJson({...this.data,catalogComparison},`replay-resource-list-${this.index+1}-${this.data.offset+1}.json`);}};
  this.disable();
 }
 reset(){this.leave();this.data=null;this.index=null;if($('resourceFilter'))$('resourceFilter').value='';}
 leave(){clearTimeout(this.timer);this.request++;if(this.active){this.active=false;this.setMode(false);}}
 setCatalog(catalog){this.catalog=catalog;if(this.active&&this.data?.available)this.render();}
 open(index){if(!$('resourceBack')||!Number.isInteger(index)||index<0)return;this.active=true;this.index=index;this.setMode(true);$('resourceFilter').value='';this.show(0);}
 disable(){for(const id of ['resourcePrevious','resourceNext','resourceExport'])if($(id))$(id).disabled=true;}
 show(offset){if(!this.active)return;clearTimeout(this.timer);this.data=null;this.disable();$('resourceHeading').textContent='Reading original resource list…';$('resourceSource').textContent='';$('resourceSummary').textContent='';$('resourceRows').replaceChildren();$('resourceConsistency').hidden=true;this.send({kind:'resourceReceipt',request:++this.request,index:this.index,offset,filter:$('resourceFilter').value});}
 receive(m){if(!this.active||m.request!==this.request)return;const {kind,request,...data}=m;this.data=data;if(!data.available){$('resourceHeading').textContent='Resource receipt unavailable';$('resourceSummary').textContent=data.reason||'Original resource-list fields not retained.';return;}this.render();}
 render(){const data=this.data;if(!data?.available)return;
  $('resourceHeading').textContent=`Resource list ${fmt(data.resourceReceiptIndex+1)} · ${fmt(data.declaredResources)} entries`;
  $('resourceSource').textContent=`Source packet ${data.sourcePacketSequence} · received clock ${Number(data.time).toFixed(3)} · payload +${data.packetPayloadOffset} (${fmt(data.packetPayloadBytes)} bytes) · ${fmt(data.visibleNames)} visible names / ${fmt(data.omittedNames)} omitted`;
  $('resourceSummary').textContent=data.resources.length?`${fmt(data.offset+1)}–${fmt(data.offset+data.resources.length)} of ${fmt(data.filteredResources)} matching entries`:'No matching resources';
  const frag=document.createDocumentFragment();for(const r of data.resources){
    const item=el('details',undefined,'snapshot-entity resource-entry'),sum=el('summary');const comparison=resourceCatalogComparison(r,this.catalog);
    sum.append(el('strong',r.name??'Name omitted'),el('span',`${r.resourceType} · index ${fmt(r.resourceIndex)} · ${comparison.label}`));item.append(sum);item.open=data.resources.length===1;
    item.append(el('p',`List index ${fmt(r.listIndex)} · wire type ${r.resourceKind} · ${fmt(r.downloadBytes)} download bytes · flags ${r.wireFlags}`,'protocol-field-note'));
    const table=el('table',undefined,'snapshot-field-table'),body=el('tbody');const fields=[['Fatal if missing',r.fatalIfMissing],['Was-missing flag',r.wasMissingBit],['Custom resource',r.custom],['Custom checksum present',r.customDigestPresent],['Reserved bytes present',r.reservedPresent],['Retained by decoder',r.retainedByCore],['Recorded name bytes',r.nameBytes],['Catalog path',r.catalogPath??'—'],['Catalog bytes',comparison.catalogBytes==null?'—':fmt(comparison.catalogBytes)]];
    for(const [label,value]of fields){const tr=el('tr');tr.append(el('td',label),el('td',String(value)));body.append(tr);}table.append(body);item.append(table);frag.append(item);
  }$('resourceRows').replaceChildren(frag);
  $('resourceConsistency').hidden=!data.consistencyPresent;$('resourceConsistency').open=false;$('resourceConsistencyTitle').textContent=`Original consistency entries (${fmt(data.retainedConsistencyEntries)} / ${fmt(data.consistencyCount)})`; $('resourceConsistencyFields').textContent=JSON.stringify(data.consistency,null,2);
  $('resourcePrevious').disabled=data.offset===0;$('resourceNext').disabled=data.offset+data.resources.length>=data.filteredResources;$('resourceExport').disabled=false;
 }
}
