// The FOG score belongs to the last observed takeoff, not to the render
// frame or the player's current stance. All times use the DEM clock.
const maxGap=.25,maxDistance=128;
export function movementAdjacent(a,b){
 if(!a?.sample||!b?.sample||a.sample.source!==b.sample.source)return false;
 const dt=b.time-a.time;
 if(!(dt>0&&dt<=maxGap))return false;
 const x=a.sample.origin,y=b.sample.origin;
 if(!Array.isArray(x)||!Array.isArray(y)||x.length!==3||y.length!==3||!x.every(Number.isFinite)||!y.every(Number.isFinite)||Math.hypot(...x.map((v,i)=>y[i]-v))>maxDistance)return false;
 if(a.sample.source==="storedEntityPose")return Number.isInteger(a.sample.identity)&&a.sample.identity===b.sample.identity;
 return a.sample.identity==null||b.sample.identity==null||a.sample.identity===b.sample.identity;
}
const jump=s=>Number.isInteger(s?.buttons)&&Boolean(s.buttons&2);
// A hop contained entirely between two air snapshots may leave no stored
// grounded frame. Only label a plausible zero as estimated; the recording
// cannot establish the exact engine-frame count or prove ground contact.
function transition(a,b){
 if(b.sample.ground!==false)return null;
 if(a.sample.ground===true)return "ground";
 const x=a.sample.velocity?.[2],y=b.sample.velocity?.[2];
 if(a.sample.ground===false&&a.sample.water===0&&b.sample.water===0&&
    Number.isFinite(x)&&Number.isFinite(y)&&x<0&&y>=150&&y-x>=200&&
    (jump(a.sample)||jump(b.sample)))return "estimated";
 return null;
}
export function fogPresentation(f){
 if(!f)return {label:"—",quality:"unknown"};
 const capped=f.spanMs>10000,quality=f.count>=4||capped?"poor":!f.complete?"unknown":f.count>=2?"fair":"good";
 return {label:capped?"10+":(f.estimated?"~":f.complete?"":"≥")+f.count,quality};
}
// Scan at most ten seconds for a recent takeoff; read earlier chunks only
// to establish the contact duration preceding that takeoff. Cache the
// previous query so normal playback only examines new stored samples.
export class MovementFogIndex{
 constructor(){this.previous=null;}
 clear(){this.previous=null;}
 at(history,slot,cutoff,loadEarlier=()=>[]){
  let rows=history?.rows??[],end=rows.at(-1);
  if(end?.sample?.source!=="recordedRefdef"||typeof end.sample.ground!=="boolean"){this.clear();return null;}
  const now=end.time;
  if(now<cutoff){this.clear();return null;}
  let cursor=rows.length-1,old=this.previous;
  const earlier=()=>{
   const first=rows[0];if(!first||first.time<=cutoff)return false;
   // Query strictly before first, allowing duplicate timestamp rounding
   // without counting the same stored frame twice.
   const before=loadEarlier(first.time-0.000001).filter(r=>r.time<first.time);
   if(!before.length)return false;
   rows=before.concat(rows);cursor+=before.length;return true;
  };
  const predecessor=()=>{
   if(cursor===0&&!earlier())return null;
   const a=rows[cursor-1],b=rows[cursor];
   return a?.time>=cutoff&&movementAdjacent(a,b)&&typeof a.sample.ground==="boolean"?a:null;
  };
  const finish=f=>{
   if(f&&now-f.time>10)f=null;
   this.previous={slot,cutoff,time:now,result:f};return f;
  };
  while(cursor>=0&&now-rows[cursor].time<=10){
   const b=rows[cursor];
   if(old?.slot===slot&&old.cutoff===cutoff&&old.time===b.time)return finish(old.result);
   const a=predecessor();if(!a)return finish(null);
   const kind=transition(a,b);
   if(kind==="estimated")return finish({count:0,spanMs:0,complete:true,estimated:true,time:b.time,withJumpInput:true});
   if(kind==="ground"){
    const last=a.time,takeoff=b.time,withJumpInput=jump(a.sample)||jump(b.sample);
    cursor--;let count=1,start=a.time,complete=false;
    for(;;){
     if(last-start>10)break;
     const prior=predecessor();if(!prior)break;
     if(!prior.sample.ground){complete=true;break;}
     cursor--;count++;start=prior.time;
    }
    return finish({count,spanMs:Math.round((last-start)*1000),complete,time:takeoff,withJumpInput});
   }
   cursor--;
  }
  return finish(null);
 }
}
