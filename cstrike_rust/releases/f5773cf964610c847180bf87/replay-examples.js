// Curated publicly hosted demo fixtures. Links fetch directly from the original
// repositories whenever CORS permits. One original Kreedz ZIP is hosted
// with attribution, because its public download does not allow cross-origin fetch.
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
const udsRoot="https://raw.githubusercontent.com/UnrealKaraulov/UnrealDemoRepository/1555ca717f5d909a3d0bb1a4912bf8fb914fb047/";
const udsSource="https://github.com/UnrealKaraulov/UnrealDemoRepository/tree/1555ca717f5d909a3d0bb1a4912bf8fb914fb047/";
const zipDemo=(path,bytes,sha256,entry)=>({...asset(udsRoot+path,bytes,sha256),entry});
const dust2SmallMap=asset("https://media.githubusercontent.com/media/TheBestPlan/cs16-maps/9d79e0b75d0c38d9c10cdb3528753ea3ee7fa5cf/counter-strike/de_dust2_2x2/cstrike/maps/de_dust2_2x2.bsp",1055520,"e57186338263df664480819f97730f1b2430f5c0ed73461c8dd2e265f7578c43");
const stockRoot="https://raw.githubusercontent.com/hlds-run/goldsrc-builds/web-assets-v1/stock-assets/v1/";
const dust2SmallWads=[
  asset(stockRoot+"maps/de_dust2.wad",728628,"bc9fccbcbfdbf3151d97fec55e490bd263a9ce2fb7194517e16ab2a569a98233"),
  asset(stockRoot+"wads/cs_dust.wad",1055884,"f6f5b83318d5445a0c44b1c783dfcb04dba568e5670c9271cf1f93071787fa19"),
];
// Internet Archive serves this exact original archived member with CORS.
// The uncompressed DEM is pinned to the independently archived recording hash.
const f0restNukeDemo=asset(
  "https://ia601002.us.archive.org/view_archive.php?archive=/7/items/officialf0rest-it-is-time-to-play-cs1.6-HLTV-demos/match8981956/8981956_8923620-2209162010-de_nuke.7z&file=8981956_8923620-2209162010-de_nuke.dem",
  155474023,"44fe2d9fc7a699729447c3814dacfc397a8bedd5268cca6ba203f69f6ef5059a");
// Baltic KZ published its 2007–2024 record archive. Fetch only the exact
// archived ZIP members, not the multi-gigabyte parent archives. The matching
// BSPs come from the public Team9000 map archive, not our own mirrors.
const balticSource="https://archive.org/details/kzbaltic";
const balticZip=(name,bytes,sha256,entry)=>({...asset("https://ia600400.us.archive.org/view_archive.php?archive=%2F8%2Fitems%2Fkzbaltic%2Frecords_map_current.zip&file=map%2F"+name,bytes,sha256),entry});
const team9000Bsp=(name,bytes,sha256)=>asset("https://ia601000.us.archive.org/view_archive.php?archive=%2F28%2Fitems%2Fteam9000-launch-cs-1.6-maps%2Fcstrike-1.6-maps.zip&file=cstrike-1.6-maps%2Fmaps%2F"+name+".bsp",bytes,sha256);
const highblockBsp=asset(kzRoot+"maps/kz_ea_highblock.bsp",6414608,"45cc2200e404bcdaaba2b5ead6767d287f3ef9084b8d20ef9054c6f19f4c040d");
const highblockSky=["rt","bk","lf","ft","up","dn"].map((s,i)=>asset(kzRoot+"skies/tsccity_"+s+".tga",196652,skyHashes[i]));
const goldbhopBsp=team9000Bsp("bkz_goldbhop",1881268,"697655a3ff9267f35d79926f236aba4bbcee5674f4e2c707d0d7a594ca69c1c0");
const drewbieBsp=team9000Bsp("drewbie_longjumps",1919140,"c86395f5f7b88b939c5f76409e56051e31a6c132689e9accaf9bb271dd4acb50");
const balticHighblock=balticZip("kz_ea_highblock_MEEL_0308.65.zip",2934599,"2b9efddcf529ac2940873c414e7fdc42707b7c7a375d61c1417acca3a0fa24ca",{offset:90,packedBytes:2934385,method:8,bytes:11529136,sha256:"1b32179a0d5a2a180ef2f73b574ce0a3ebe0fd584c5d1374885ac6addfeae10d"});
const balticGoldbhopMeel=balticZip("bkz_goldbhop_MEEL_0135.73.zip",1652791,"9f6739685952d34297847a449c2498d99b766e0cc1afc69fc2bd6b5001297645",{offset:59,packedBytes:1652599,method:8,bytes:6320262,sha256:"003b6b2230dbac7341568e72d24ab7c4d1b0458e3306c71aefc1851ac5d9cb5b"});
const balticGoldbhopLsd=balticZip("bkz_goldbhop_LSD_0135.98.zip",1768740,"092ab77478f11ffd5298cba6a00b2238aebddb0885f9f6ccd3581a274ed255c3",{offset:58,packedBytes:1768586,method:8,bytes:6870426,sha256:"c20884c86d92ceda9bd11e2391091161f5b2f540a19d9f171bb9b1583d42e220"});
const balticDrewbie=balticZip("drewbie_longjumps_MEEL_0027.43.zip",518292,"fa6b105d17b3e6e728599885dcb474acc6313795210162cfd104b78c545d7c11",{offset:64,packedBytes:518090,method:8,bytes:2278449,sha256:"e3b143852309f542393154861d750bc312effe9549f076fb356e8df9b4a91d91"});
// Original official download, record #1175. The archive and its exact DEM
// member are independently pinned; the unchanged ZIP is served same-origin
// because Kreedz does not permit direct cross-origin browser downloading.
const topoviygusGoldbhop={...asset("./examples/bkz_goldbhop_topoviygus_0125.32.zip",1554474,"a28d63b2aed686ca3a0af3c590a85361339911fc59f8e225b0dc06704b1e1f56"),entry:{offset:65,packedBytes:1554270,method:8,bytes:6064894,sha256:"1241d7ae795477d5d40fdd16e25cda214fa8bd4cc19fc55b24b3458d1b0b43fd"}};
const archiveMembers=[f0restNukeDemo,balticHighblock,balticGoldbhopMeel,balticGoldbhopLsd,balticDrewbie,goldbhopBsp,drewbieBsp,topoviygusGoldbhop];
const halfLifeWad=asset(stockRoot+"wads/halflife.wad",37914096,"38ababf773463fdf6133005d13e543098fc42392b458057f239469b764691300");

export const examples=[
 {id:"navi-fx-dust2",label:"Na’Vi vs Frag eXecutors",detail:"Dust II · HLTV · IEM 5 (2011)",map:"de_dust2",startAt:114.2,slot:6,
  demo:asset("https://raw.githubusercontent.com/VitalyArt/hltv-demo-parser/1a52b126e735281bd8cb6e47f575eaa2b68deb70/test/phpunit/unit/demos/navi-vs-fx-iem5eu-third-1101231211-de_dust2.dem",18416422,"8c926054b1fe232d2b62a19575276d3225c2286e7ff579792add4ed4f2ee1fbc"),
  filename:"navi-vs-fx-iem5eu-third-1101231211-de_dust2.dem",source:"https://github.com/VitalyArt/hltv-demo-parser/tree/1a52b126e735281bd8cb6e47f575eaa2b68deb70/test/phpunit/unit/demos"},
 {id:"kz-highblock",label:"KZ Highblock",detail:"kz_ea_highblock · Recorded POV",map:"kz_ea_highblock",slot:1,
  demo:asset(kzRoot+"replays/kz_ea_highblock.dem",10375101,"8362075aed4207422f07f2b48e16add4100464ba2bca5bcc314a73a1722b29df"),
  filename:"kz_ea_highblock.dem",source:"https://github.com/skyrim/hlviewer.js/tree/7b002358b6863c2f7e94b531fa9b599a28cefeba/res",
  bsp:highblockBsp,skyName:"tsccity_",sky:highblockSky},
 {id:"kz-highblock-meel",label:"KZ Highblock · MEEL",detail:"kz_ea_highblock · Climb · POV · 03:08.65",map:"kz_ea_highblock",slot:1,startAt:1222.396973,
  demo:balticHighblock,filename:"kz_ea_highblock_MEEL_0308.65.dem",source:balticSource,bsp:highblockBsp,skyName:"tsccity_",sky:highblockSky},
 {id:"bhop-goldbhop-topoviygus",label:"Goldbhop · topoviygus (WR)",detail:"bkz_goldbhop · Bhop · POV · 01:25.32",map:"bkz_goldbhop",slot:1,startAt:2288.154296875,
  demo:topoviygusGoldbhop,filename:"bkz_goldbhop_topoviygus_0125.32.dem",source:"https://kreedz.com/record/bkz_goldbhop/watch/1175",bsp:goldbhopBsp},
 {id:"bhop-goldbhop-lsd",label:"Goldbhop · LSD",detail:"bkz_goldbhop · Bhop · POV · 01:35.98",map:"bkz_goldbhop",slot:1,startAt:934.772583,
  demo:balticGoldbhopLsd,filename:"bkz_goldbhop_LSD_0135.98.dem",source:balticSource,bsp:goldbhopBsp},
 {id:"kz-drewbie-longjumps",label:"Drewbie Longjumps · MEEL",detail:"drewbie_longjumps · Longjumps · POV · 00:27.43",map:"drewbie_longjumps",slot:1,startAt:483.934021,
  demo:balticDrewbie,filename:"drewbie_longjumps_MEEL_0027.43.dem",source:balticSource,bsp:drewbieBsp,wads:[halfLifeWad]},
 {id:"aztec-public",label:"Aztec · Public server",detail:"Aztec · Recorded POV · short match",map:"de_aztec",slot:12,startAt:41.759356,
  demo:zipDemo("ClearDemos5/DemoPack3/cozy_dom%20-%20de_aztec.dem.zip",1537584,"9e707af8b058bd803880c0b249d7bf638d22f2cd40c9f8efe1d5c9a27c31c3e5",{"offset":53,"packedBytes":1537404,"method":8,"bytes":7247690,"sha256":"74c0f81e9bb79b42518302d71d26c9674f297cfa379264e2a906a265cd0f0d6c"}),filename:"aztec-public.dem",source:udsSource+"ClearDemos5/DemoPack3/cozy_dom%20-%20de_aztec.dem.zip"},
 {id:"inferno-public",label:"Inferno · Public server",detail:"Inferno · Recorded POV · full session",map:"de_inferno",slot:28,startAt:718.56543,
  demo:zipDemo("ClearDemos2/ClearDemos_PACK18/womenpower_100.dem.zip",7462650,"b476946039a79fc3bd273789a9048ce389e9f49dbf4ad9ecc014b69115fdb2a2",{"offset":48,"packedBytes":7462480,"method":8,"bytes":39424268,"sha256":"0a95a88a2371ccaceaca895e6d6730b1cbf0d09fb7b33ddd022a69ab071b6178"}),filename:"inferno-public.dem",source:udsSource+"ClearDemos2/ClearDemos_PACK18/womenpower_100.dem.zip"},
 {id:"inferno-cozy",label:"Inferno · Cozy server",detail:"Inferno · Recorded POV · 17 min",map:"de_inferno",slot:19,startAt:9.413124,
  demo:zipDemo("ClearDemos5/DemoPack3/cozy_dom%20-%20de_inferno.dem.zip",12419307,"c553b727b522ca7f16b28085094612d5d98568a16ddfd946f1eec6d1456e6fc9",{"offset":55,"packedBytes":12419123,"method":8,"bytes":61993940,"sha256":"a45fada515bd7b1a10aa0a7203981de6f654b7666378b94cf2e565a22e7e9fbe"}),filename:"inferno-cozy.dem",source:udsSource+"ClearDemos5/DemoPack3/cozy_dom%20-%20de_inferno.dem.zip"},
 {id:"dust2-special",label:"Dust II · Public session",detail:"Dust II · Recorded POV · 5 min",map:"de_dust2",slot:13,startAt:4973.734863,
  demo:zipDemo("ClearDemos3/DemoPack1/Demo_Special_Zone%20%281%29.dem.zip",2737311,"08fcbc7f03b6197a0dae8ac8efca866039d3532584a2eefc0c94b512a610f844",{"offset":55,"packedBytes":2737127,"method":8,"bytes":12116914,"sha256":"d868f57285b36954c81df3181e31c41d1a156c3575267b1547eb58fdc258ac1a"}),filename:"dust2-special.dem",source:udsSource+"ClearDemos3/DemoPack1/Demo_Special_Zone%20%281%29.dem.zip"},
 {id:"dust2-full",label:"Dust II · Full session",detail:"Dust II · Recorded POV · 15 min",map:"de_dust2",slot:3,startAt:21.29873,
  demo:zipDemo("ClearDemos2/ClearDemos_PACK12/ClearDemo5.dem.zip",9554671,"bf7ba54e81c0c09f53ed3456066312034e0c4d278d6d9fe05d6714569443cf6d",{"offset":44,"packedBytes":9554509,"method":8,"bytes":43802079,"sha256":"19533f63d89acb02bf3a3a58812e22905fb657be316b30366074d684b1e1f734"}),filename:"dust2-full.dem",source:udsSource+"ClearDemos2/ClearDemos_PACK12/ClearDemo5.dem.zip"},
 {id:"dust2-cscool",label:"Dust II · CS Cool",detail:"Dust II · Recorded POV · 4 min",map:"de_dust2",slot:9,startAt:1617.577026,
  demo:zipDemo("ClearDemos4/DemoPack1/cscool_de_dust2.dem.zip",3833890,"fb44d4b86206e323af59ac23e0187afdb22e86b64c6e05930bd6136e72c2adae",{"offset":49,"packedBytes":3833718,"method":8,"bytes":15622424,"sha256":"643f425ea02b5032c4567743e5e65eb5be0e6fdecf46cb72b8019d2274d6b5b7"}),filename:"dust2-cscool.dem",source:udsSource+"ClearDemos4/DemoPack1/cscool_de_dust2.dem.zip"},
 {id:"dust2-movement",label:"Dust II · Movement recording",detail:"Dust II · Recorded POV · 56 s",map:"de_dust2",slot:1,
  demo:asset("https://raw.githubusercontent.com/miyakejima/goldsrc-dem-graph/1feafbc922b5a83bf6204065cafa5434b6931a8c/realdem.dem",1687138,"b618e963b6e40e8164fc24a2bc4d9bb9203ebc48f6a8a51f69ce0645eae0fafd"),
  filename:"dust2-movement.dem",source:"https://github.com/miyakejima/goldsrc-dem-graph/blob/1feafbc922b5a83bf6204065cafa5434b6931a8c/realdem.dem"},
 {id:"dust2-2x2-pov",label:"Dust II 2×2 · Public session",detail:"Dust II 2×2 · Recorded POV · exact custom map",map:"de_dust2_2x2",slot:21,startAt:1339.154907,
  demo:zipDemo("ClearDemos3/DemoPack1/Demo_Special_Zone%20%286%29.dem.zip",10381327,"9da6ad3f5d5f23349e96f95b5cc839261276009b422b2b2eb13010cea9e0e68f",{"offset":55,"packedBytes":10381143,"method":8,"bytes":36142538,"sha256":"a63e0200042c7cfcfa7602d95f4754d5ea55c5cd4057913215c97654466bc326"}),filename:"dust2-2x2-pov.dem",source:udsSource+"ClearDemos3/DemoPack1/Demo_Special_Zone%20%286%29.dem.zip",bsp:dust2SmallMap,wads:dust2SmallWads},
 {id:"assault-ak47",label:"Assault · AK-47 practice",detail:"Assault · Recorded POV · rifle test",map:"cs_assault",slot:1,startAt:1391.848511,
  demo:zipDemo("ClearDemos/ak47.zip",628977,"9a17f2213f81cb347052df907fa81254da3ce052ff58bf3ead8d03e34b12f914",{"offset":38,"packedBytes":628863,"method":8,"bytes":3383086,"sha256":"1429c0b266457df6b470e74cf0c84d9b97e101d7fb0a1ac605a73236cc95459f"}),filename:"assault-ak47.dem",source:udsSource+"ClearDemos/ak47.zip"},
 {id:"assault-awp",label:"Assault · AWP scope",detail:"Assault · Recorded POV · sniper optics",map:"cs_assault",slot:1,startAt:1075.377563,
  demo:zipDemo("ClearDemos/zoomsens.zip",299381,"8db9a986c01e213826a4f37034ca524afe53c43638725b3122149730c9a61aa3",{"offset":42,"packedBytes":299259,"method":8,"bytes":1418655,"sha256":"b9eeca8a0d93cd0f8cefd4f70b4238dce9b968cde443e398bb6b4b9cc2f50a26"}),filename:"assault-awp.dem",source:udsSource+"ClearDemos/zoomsens.zip"},
 {id:"assault-reload",label:"Assault · Weapon reloads",detail:"Assault · Recorded POV · weapon animation",map:"cs_assault",slot:1,startAt:34.916723,
  demo:zipDemo("ClearDemos/normalreloadtime.zip",1137220,"6440ecbc5c941e1225b3c8321abe46087698e16f8fccb79dd3ed81d24e7be43a",{"offset":50,"packedBytes":1137082,"method":8,"bytes":8121002,"sha256":"f7a463b402ed284ce3e78ea46479bdf06e56486a1c907de5ab20c43e223045a7"}),filename:"assault-reload.dem",source:udsSource+"ClearDemos/normalreloadtime.zip"},
 {id:"f0rest-nuke-2022",label:"f0rest · FASTCUP ranked",detail:"Nuke · HLTV · 16 Sep 2022",map:"de_nuke",startAt:250,slot:3,
  demo:f0restNukeDemo,filename:"8981956_8923620-2209162010-de_nuke.dem",source:"https://archive.org/details/officialf0rest-it-is-time-to-play-cs1.6-HLTV-demos"}
];
// Do not redirect older MEEL share links to a different player's recording.
const legacyExamples=[
 {id:"bhop-goldbhop-meel",label:"Goldbhop · MEEL",detail:"bkz_goldbhop · Bhop · POV · 01:35.73",map:"bkz_goldbhop",slot:1,startAt:643.075195,
  demo:balticGoldbhopMeel,filename:"bkz_goldbhop_MEEL_0135.73.dem",source:balticSource,bsp:goldbhopBsp},
];
export function findExample(id){return examples.find(e=>e.id===id)||legacyExamples.find(e=>e.id===id)||null;}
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
  const exactArchiveMember=archiveMembers.some(resource=>file?.url===resource.url&&file.bytes===resource.bytes&&file.sha256===resource.sha256);
  const githubResource=Number.isInteger(file?.bytes)&&file.bytes>=1&&file.bytes<=128*1024*1024&&/^https:\/\/(?:raw\.githubusercontent\.com\/|media\.githubusercontent\.com\/media\/)/.test(file.url)&&/^[a-f0-9]{64}$/.test(file.sha256);
  if(!exactArchiveMember&&!githubResource)throw Error("Invalid example resource");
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


// The catalog pins both the ZIP and its exact compressed DEM member. We do
// not unpack arbitrary archive paths or other entries (no filesystem writes).
// Archive bytes must pass SHA-256 before the member is inflated; size is
// bounded while reading and the resulting DEM is independently hashed.
export async function fetchExampleDemo(file,{signal,onProgress=()=>{},fetcher=fetch,onExtract=()=>{}}={}){
  const archive=await fetchPinned(file,{signal,onProgress,fetcher});
  const e=file.entry;if(!e)return archive;
  if(![e.offset,e.packedBytes,e.bytes].every(Number.isSafeInteger)||e.offset<0||e.packedBytes<1||e.bytes<1||e.bytes>1024*1024*1024||e.offset+e.packedBytes>archive.length||![0,8].includes(e.method)||!/^([a-f0-9]{64})$/.test(e.sha256))throw Error("Invalid pinned ZIP member");
  if(signal?.aborted)throw new DOMException("Aborted","AbortError");
  onExtract();
  const packed=archive.subarray(e.offset,e.offset+e.packedBytes),out=new Uint8Array(e.bytes);
  let reader=null,offset=0;
  try{
    if(e.method===0){if(packed.length!==out.length)throw Error("Stored ZIP member length mismatch");out.set(packed);offset=packed.length;}
    else{
      if(typeof DecompressionStream!=="function")throw Error("This browser cannot decompress ZIP examples");
      reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
      while(true){
        if(signal?.aborted){await reader.cancel();throw new DOMException("Aborted","AbortError");}
        const {done,value}=await reader.read();if(done)break;
        if(offset+value.length>out.length){await reader.cancel();throw Error("ZIP member exceeds expected size");}
        out.set(value,offset);offset+=value.length;
      }
    }
  }finally{reader?.releaseLock();}
  if(signal?.aborted)throw new DOMException("Aborted","AbortError");
  if(offset!==out.length)throw Error("ZIP member was incomplete");
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",out)),v=>v.toString(16).padStart(2,"0")).join("");
  if(digest!==e.sha256)throw Error("ZIP member integrity check failed");
  return out;
}

// Stock WADs are themselves pinned; merge first-occurrence texture lumps for
// custom example maps that need more than one of those approved resources.
export function mergeExampleWads(wads){
  const entries=[],seen=new Set();let dataSize=12;
  for(const w of wads){
    if(w.length<12||String.fromCharCode(...w.subarray(0,4))!=="WAD3")throw Error("Invalid WAD3");
    const v=new DataView(w.buffer,w.byteOffset,w.byteLength),n=v.getUint32(4,true),table=v.getUint32(8,true);
    if(n>65536||table+n*32>w.length)throw Error("Invalid WAD directory");
    for(let i=0;i<n;i++){
      const row=table+32*i,offset=v.getUint32(row,true),len=v.getUint32(row+4,true);
      if(offset+len>w.length)throw Error("Invalid WAD texture");
      const key=new TextDecoder().decode(w.subarray(row+16,row+32)).split("\0")[0].toLowerCase();
      if(seen.has(key))continue;seen.add(key);
      entries.push({dir:w.subarray(row,row+32),data:w.subarray(offset,offset+len),offset:dataSize});dataSize+=len;
      if(dataSize>64*1024*1024)throw Error("Merged WAD exceeds limit");
    }
  }
  const bytes=new Uint8Array(dataSize+entries.length*32),v=new DataView(bytes.buffer);bytes.set([87,65,68,51]);v.setUint32(4,entries.length,true);v.setUint32(8,dataSize,true);
  entries.forEach((e,i)=>{bytes.set(e.data,e.offset);bytes.set(e.dir,dataSize+i*32);v.setUint32(dataSize+i*32,e.offset,true);});
  return bytes.buffer;
}
