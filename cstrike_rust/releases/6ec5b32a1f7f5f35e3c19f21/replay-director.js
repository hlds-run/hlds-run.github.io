// Seek-stable director metadata; no text, sound or execution of demo commands.
function indexAt(rows,time){
  let lo=0,hi=rows.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid].time<=time)lo=mid+1;else hi=mid;}
  return lo;
}
function at(rows,time){return rows[indexAt(rows,time)-1]||null;}
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k);
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),length=a=>Math.hypot(...a),norm=a=>length(a)>1e-8?mul(a,1/length(a)):[0,0,0];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const angle=x=>((x+180)%360+360)%360-180;
const validVec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
function camera(p,source){
  if(!validVec(p?.origin)||!validVec(p?.angles)||!Number.isFinite(p?.fov)||p.fov<1||p.fov>=180)return null;
  return {origin:p.origin.slice(),angles:p.angles.map(angle),fov:p.fov,source};
}
// Quadratic interpolation based on the GoldSrc spectator CInterpolation
// convention. Degenerate adjacent lines are handled deterministically.
function center(p,s,e,n){
  if(!p&&!n)return mul(add(s,e),.5);
  if(p&&!n){const a=norm(sub(p,s)),b=sub(e,s);return add(s,mul(norm(sub(norm(b),a)),length(b)*.5));}
  if(!p&&n){const a=sub(s,e),b=norm(sub(n,e));return add(e,mul(norm(sub(norm(a),b)),length(a)*.5));}
  const c=sub(norm(sub(e,s)),norm(sub(p,s))),d=sub(norm(sub(s,e)),norm(sub(n,e))),nn=cross(c,d),m=cross(nn,d),den=dot(m,c);
  if(Math.abs(den)<1e-8)return mul(add(s,e),.5);
  const w=sub(e,s),sv=dot(m,w)/den,u=-dot(c,cross(nn,w))/den;
  return mul(add(add(s,mul(c,sv)),add(e,mul(d,u))),.5);
}
function wayCamera(event,time){
  const pts=(event.points||[]).filter(p=>camera(p,"waypoint")&&Number.isFinite(p.offset)).slice().sort((a,b)=>a.offset-b.offset);
  if(!pts.length)return null;
  const local=time-event.time;
  if(local<pts[0].offset)return null;
  let i=pts.findIndex(p=>p.offset>local);
  if(i<0)return camera(pts.at(-1),"recordedWaypointEndpoint");
  if(i===0)return null;
  const a=pts[i-1],b=pts[i],span=b.offset-a.offset;if(span<=0)return camera(b,"recordedWaypointEndpoint");
  let t=(local-a.offset)/span;const sa=Boolean(a.flags&2),sb=Boolean(a.flags&4);
  if(sa&&sb)t=t*(1-(t-1)**2)+(1-t)*t*t;else if(sa)t=t*t;else if(sb)t=1-(t-1)**2;
  const c=center(pts[i-2]?.origin,a.origin,b.origin,pts[i+1]?.origin);
  return camera({origin:a.origin.map((v,j)=>(1-t)**2*v+2*t*(1-t)*c[j]+t*t*b.origin[j]),
    angles:a.angles.map((v,j)=>angle(v+angle(b.angles[j]-v)*t)),fov:a.fov+(b.fov-a.fov)*t},"recordedWaypointsInterpolated");
}
export class DirectorTimeline{
  constructor(events=[]){
    const rows=events.filter(e=>Number.isFinite(e.time)).slice().sort((a,b)=>a.time-b.time);
    this.targets=rows.filter(e=>["EVENT","INEYE","CHASE","CAMERA","CAMPATH","WAYPOINTS","MAP","START"].includes(e.kind));
    this.modes=rows.filter(e=>e.kind==="MODE"||e.kind==="START");
    this.scales=rows.filter(e=>e.kind==="TIMESCALE"&&e.source==="svc_timescale"&&Number.isFinite(e.scale)&&e.scale>=.05&&e.scale<=8);
    this.status=rows.filter(e=>e.kind==="STATUS"&&Number.isInteger(e.spectators)&&e.spectators>=0);
    this.available=this.targets.some(e=>e.kind!=="START");
  }
  // Explicit spectator targets/camera cuts, including Fastcup's flag-zero
  // EVENT(primary,0) track, are different from generic HLTV highlight events
  // (which commonly carry priority flags and a secondary victim).
  hasExplicitTrack(start=-Infinity){
    return this.targets.some(e=>e.time>=start&&(
      ["INEYE","CHASE","CAMERA","CAMPATH","WAYPOINTS"].includes(e.kind)||
      e.kind==="EVENT"&&e.flags===0&&e.secondary===0&&Number.isInteger(e.primary)&&e.primary>0
    ));
  }
  at(time){
    const event=at(this.targets,time),mode=at(this.modes,time),status=at(this.status,time),scale=at(this.scales,time);
    return {event:event?.kind==="START"?null:event,mode:mode?.kind==="START"?null:mode?.mode??null,
      spectators:status?.spectators??null,slots:status?.slots??null,proxies:status?.proxies??null,
      scale:scale?.scale??1};
  }
  playerAt(time,players){
    const {event}=this.at(time);if(!event)return null;
    const slot=event.kind==="INEYE"?event.target:event.kind==="EVENT"||event.kind==="CHASE"?event.primary:null;
    return Number.isInteger(slot)&&players.some(p=>p.slot===slot)?slot:null;
  }
  cameraAt(time,players=[]){
    const {event,mode}=this.at(time);if(!event)return null;
    // A later explicit non-roaming mode supersedes a fixed camera.
    const modeEvent=at(this.modes,time);
    if(modeEvent?.kind==="MODE"&&modeEvent.time>event.time&&mode!==3)return null;
    if(event.kind==="WAYPOINTS")return wayCamera(event,time);
    if(event.kind!=="CAMERA"&&event.kind!=="CAMPATH")return null;
    const pose=camera(event,"recordedDirectorCut");if(!pose)return null;
    // CAMERA can explicitly target an entity; use a present actor only.
    if(event.kind==="CAMERA"&&event.targetOrFlags>0){
      const p=players.find(p=>p.slot===event.targetOrFlags);
      if(p&&validVec(p.origin)){
        const eye=add(p.origin,[0,0,p.solid===0?-8:p.hull===1?12:17]),d=sub(eye,pose.origin);
        if(length(d)>1e-5)pose.angles=[-Math.atan2(d[2],Math.hypot(d[0],d[1]))*180/Math.PI,Math.atan2(d[1],d[0])*180/Math.PI,0].map(angle);
      }
    }
    return pose;
  }
  chaseAt(time){
    const {event,mode}=this.at(time);
    return event?.kind==="CHASE"||(event?.kind==="EVENT"&&(mode===1||mode===2));
  }
  nextScale(time){return this.scales[indexAt(this.scales,time)]?.time??Infinity;}
  advance(time,elapsed,base){
    let t=time,wall=Math.max(0,elapsed);
    // Actual scale transitions are integrated exactly across frame boundaries.
    for(let i=0;i<128&&wall>1e-8;i++){
      const rate=base*this.at(t).scale,next=this.nextScale(t),remain=(next-t)/rate;
      if(remain>=wall||!Number.isFinite(next))return t+wall*rate;
      t=next;wall-=remain;
    }
    return t;
  }
}
