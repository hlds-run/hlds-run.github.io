// Curated publicly hosted demo fixtures. Links fetch directly from the original
// repositories; no recordings or custom map assets are mirrored by Replay Lab.
const kzRoot="https://raw.githubusercontent.com/skyrim/hlviewer.js/7b002358b6863c2f7e94b531fa9b599a28cefeba/res/";
const asset=(url,bytes,sha256)=>({url,bytes,sha256});
const skyHashes=[
  "38d627528443b38d043e959d1502f233c3e64ba039354dce59c14fcf3b1a4c91",
  "77a44c1568005e81895f3ec05ed9e29fb5b8018732ad0fb0013619419418fded",
  "d644f4b737807dabc042e0e7265abae41afa911e1b7a33f911da46cc4d625317",
  "e1e68a0328c7cdf06fef17afcc2625a4a239183c01c5c75a576992543ef5a498",
  "5f5cff50640e6615a3a6f26fc0d4124e01034eef6090cec66a9b2701168881df",
  "660eed6bd2c69e60ce85b0afb74d310605110762fb97e0bb38eb18d47847e665"
];
export const examples=[
 {id:"navi-fx-dust2",label:"Na’Vi vs Frag eXecutors",detail:"Dust II · HLTV · IEM 5 (2011)",map:"de_dust2",startAt:114.2,slot:6,
  demo:asset("https://raw.githubusercontent.com/VitalyArt/hltv-demo-parser/1a52b126e735281bd8cb6e47f575eaa2b68deb70/test/phpunit/unit/demos/navi-vs-fx-iem5eu-third-1101231211-de_dust2.dem",18416422,"8c926054b1fe232d2b62a19575276d3225c2286e7ff579792add4ed4f2ee1fbc"),
  filename:"navi-vs-fx-iem5eu-third-1101231211-de_dust2.dem",source:"https://github.com/VitalyArt/hltv-demo-parser/tree/1a52b126e735281bd8cb6e47f575eaa2b68deb70/test/phpunit/unit/demos"},
 {id:"kz-highblock",label:"KZ Highblock",detail:"kz_ea_highblock · Recorded POV",map:"kz_ea_highblock",slot:1,
  demo:asset(kzRoot+"replays/kz_ea_highblock.dem",10375101,"8362075aed4207422f07f2b48e16add4100464ba2bca5bcc314a73a1722b29df"),
  filename:"kz_ea_highblock.dem",source:"https://github.com/skyrim/hlviewer.js/tree/7b002358b6863c2f7e94b531fa9b599a28cefeba/res",
  bsp:asset(kzRoot+"maps/kz_ea_highblock.bsp",6414608,"45cc2200e404bcdaaba2b5ead6767d287f3ef9084b8d20ef9054c6f19f4c040d"),
  skyName:"tsccity_",sky:["rt","bk","lf","ft","up","dn"].map((s,i)=>asset(kzRoot+"skies/tsccity_"+s+".tga",196652,skyHashes[i]))}
];
export function findExample(id){return examples.find(e=>e.id===id)||null;}
// Legacy links use elapsed seconds from the first decoded (possibly sign-on)
// frame. The explicit playback clock uses elapsed seconds from real playback.
export function readExampleLink(search){
  const params=new URLSearchParams(search),example=findExample(params.get("example"));if(!example)return null;
  const raw=params.get("t"),elapsed=raw!==null&&/^\d+(?:\.\d{1,6})?$/.test(raw)&&Number.isFinite(Number(raw))?Number(raw):null;
  const slotRaw=params.get("slot"),slot=slotRaw!==null&&/^(?:[1-9]|[12]\d|3[0-2])$/.test(slotRaw)?Number(slotRaw):null;
  return {example,elapsed,slot,playbackClock:params.get("clock")==="playback",autoplay:!["1","true"].includes(params.get("paused"))};
}
export function examplePositionUrl(base,id,{elapsed=null,slot=null,autoplay=true,playbackClock=false}={}){
  if(!findExample(id))return null;
  const url=new URL(base);url.search="";url.hash="";url.searchParams.set("example",id);
  if(Number.isFinite(elapsed)&&elapsed>=0)url.searchParams.set("t",String(Math.round(elapsed*1000)/1000));
  if(playbackClock&&Number.isFinite(elapsed)&&elapsed>=0)url.searchParams.set("clock","playback");
  if(Number.isInteger(slot)&&slot>=1&&slot<=32)url.searchParams.set("slot",String(slot));
  if(!autoplay)url.searchParams.set("paused","1");return url;
}
export async function fetchPinned(file,{signal,onProgress=()=>{},fetcher=fetch}={}){
  if(!file||!Number.isInteger(file.bytes)||file.bytes<1||file.bytes>128*1024*1024||!/^https:\/\/raw\.githubusercontent\.com\//.test(file.url)||!(/^[a-f0-9]{64}$/).test(file.sha256))throw Error("Invalid example resource");
  const res=await fetcher(file.url,{signal,credentials:"omit",referrerPolicy:"no-referrer",redirect:"error"});
  if(!res.ok)throw Error("Source returned HTTP "+res.status);
  if(!res.body?.getReader)throw Error("Streaming download is unavailable");
  const reader=res.body.getReader(),out=new Uint8Array(file.bytes);let offset=0;
  try{
    while(true){
      const {done,value}=await reader.read();if(done)break;
      if(offset+value.byteLength>out.length){await reader.cancel();throw Error("Example exceeds expected size");}
      out.set(value,offset);offset+=value.byteLength;onProgress(offset,out.length);
    }
  }finally{reader.releaseLock();}
  if(offset!==out.length)throw Error("Example download was incomplete");
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",out)),v=>v.toString(16).padStart(2,"0")).join("");
  if(hash!==file.sha256)throw Error("Example integrity check failed");
  return out;
}
