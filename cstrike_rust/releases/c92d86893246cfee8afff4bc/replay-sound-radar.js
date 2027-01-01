// Distance-only reach of known positional sound events, not audibility.
// A radar is a horizontal projection: the sphere's ground-plane maximum
// does not prove that a player at a different height can hear anything.
// See the exact 1000-unit linear attenuation in replay-audio.js stereoGain.
import {isEffectPath,isMovementEffect} from "./replay-audio.js";
const LOOKBACK=1;
const MAX_VISIBLE=16;
const MAX_SCANNED=256;
const COLORS={movement:"#77d6e5",weapon:"#f2c07a",other:"#b9a2ff"};
const validCoordinate=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<1e6);
const validOrigin=v=>validCoordinate(v)&&v.some(n=>n!==0);
const positionalPath=path=>typeof path==="string"&&/^sound\/(?:weapons|player|items|debris|doors|plats)\//.test(path)&&isEffectPath(path);
export function distanceOnlyGain(range,listenerOrigin){
  if(!range||!validCoordinate(listenerOrigin))return 0;
  const distance=Math.hypot(...range.origin.map((v,i)=>v-listenerOrigin[i]));
  return range.volume*Math.max(0,1-distance*range.attenuation/1000);
}
export function soundRangeReceipt(e){
  if(!e||e.kind!=="sound"||e.static||e.estimated||!Number.isFinite(e.time)||!positionalPath(e.path)||
    !validOrigin(e.origin)||!Number.isFinite(e.attenuation)||e.attenuation<=0||e.attenuation>4||
    !Number.isFinite(e.volume)||e.volume<=0||e.volume>1||!Number.isFinite(e.pitch)||e.pitch<=0||
    (e.flags&224)!==0)return null; // stop / change volume / change pitch are not new sounds
  // The decoder reconstructs known native sounds for actual received weapon
  // script events. Their position/time come from the event, not an assumed
  // nearby shot; attenuation is from the native script. Explicit local
  // prediction, local-only cues, inferred starts, radio and ambience excluded.
  const source=e.serviceId===6&&!e.source?"packet":
    e.source==="clientEvent"&&e.eventProvenance!=="recordedLocalPrediction"&&e.path.startsWith("sound/weapons/")?"recordedScript":null;
  if(!source)return null;
  const radius=1000/e.attenuation;
  if(!Number.isFinite(radius))return null;
  const category=isMovementEffect(e.path)?"movement":e.path.startsWith("sound/weapons/")?"weapon":"other";
  return {time:e.time,origin:e.origin.slice(),radius,volume:e.volume,attenuation:e.attenuation,
    source,category,entity:e.entity,channel:e.channel,path:e.path};
}
function upperBound(events,time){
  let lo=0,hi=events.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(events[mid].time<=time)lo=mid+1;else hi=mid;}
  return lo;
}
export class SoundRadarIndex {
  constructor(receipts=[]){
    this.events=receipts.map(soundRangeReceipt).filter(Boolean).sort((a,b)=>a.time-b.time);
  }
  at(time,roundCutoff=-Infinity){
    if(!Number.isFinite(time))return [];
    const lower=Math.max(time-LOOKBACK,Number.isFinite(roundCutoff)?roundCutoff:-Infinity);
    const seen=new Set(),rings=[];
    let i=upperBound(this.events,time)-1,scanned=0;
    for(;i>=0&&this.events[i].time>=lower&&rings.length<MAX_VISIBLE&&scanned++<MAX_SCANNED;i--){
      const r=this.events[i],age=time-r.time;if(age>=LOOKBACK)continue;
      // Exact duplicate receipts need not paint two identical outlines.
      const key=[r.time,r.entity,r.channel,r.origin.join(","),r.attenuation,r.category].join("/");
      if(seen.has(key))continue;seen.add(key);
      rings.push({...r,age,alpha:(1-age/LOOKBACK)*(0.35+0.65*r.volume)});
    }
    return rings.reverse();
  }
}
export function drawSoundRadarRanges(c,project,ranges,w,h,compact=false){
  if(!ranges?.length||typeof project!=="function")return;
  c.save();
  c.lineWidth=compact?0.8:1.2;
  for(const ring of ranges.slice(-MAX_VISIBLE)){
    const [x,y]=project(ring.origin),rx=Math.abs(project([ring.origin[0]+ring.radius,ring.origin[1],ring.origin[2]])[0]-x),
      ry=Math.abs(project([ring.origin[0],ring.origin[1]+ring.radius,ring.origin[2]])[1]-y);
    if(![x,y,rx,ry].every(Number.isFinite)||rx<=0||ry<=0||x+rx<0||x-rx>w||y+ry<0||y-ry>h)continue;
    const color=COLORS[ring.category]||COLORS.other;
    // Keep an oversized circle mathematically exact (rather than clamping
    // its boundary to the viewport). Very large areas may have no visible
    // perimeter at this zoom; the faint tint/centre still indicates a cue.
    // Avoid feeding an extreme vertex range to the canvas implementation.
    if(rx<1e6&&ry<1e6){
      c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
      c.fillStyle=color;c.globalAlpha=0.027*ring.alpha;c.fill();
      c.strokeStyle=color;c.globalAlpha=0.52*ring.alpha;
      c.setLineDash(ring.source==="recordedScript"?[1,3]:[4,3]);c.stroke();
    }
    if(x>=0&&x<=w&&y>=0&&y<=h){
      c.globalAlpha=0.85*ring.alpha;c.fillStyle=color;
      c.beginPath();c.arc(x,y,compact?1.8:2.6,0,Math.PI*2);c.fill();
    }
  }
  c.restore();
}
