// Display millisecond precision without inventing original recorded samples.
export const speedLabel=rate=>({0.125:"1/8",0.25:"1/4",0.5:"1/2",1:"1×",1.5:"1.5×",2:"2×",4:"4×",8:"8×"})[rate]??"1×";
export function preciseClock(seconds){
  const ms=Math.max(0,Math.round((Number.isFinite(seconds)?seconds:0)*1000));
  return String(Math.floor(ms/60000)).padStart(2,"0")+":"+String(Math.floor(ms/1000)%60).padStart(2,"0")+"."+String(ms%1000).padStart(3,"0");
}
// 1× taps retain exact original frame navigation. Slower taps subdivide
// actual neighboring timestamps; there is no assumed global demo frame rate.
// Long discontinuities are not turned into invented movement.
export function stepTime(time,direction,rate,adjacent,start,end,heldDelta=null){
  const dir=direction<0?-1:1,clamp=t=>Math.max(start,Math.min(end,t));
  if(!Number.isFinite(rate)||rate<=0)rate=1;
  if(Number.isFinite(heldDelta)&&heldDelta>0)return clamp(time+dir*Math.min(.05,heldDelta)*rate);
  const fraction=(t,s)=>{
    const edge=adjacent(t,dir);
    if(!Number.isFinite(edge)||dir*(edge-t)<=1e-5)return edge;
    // The Rust index ignores ±10µs to skip identical timestamps. Probe
    // slightly beyond the current time to identify an exact stored boundary.
    const exact=adjacent(t-dir*.000021,dir);
    const opposite=Math.abs(exact-t)<=.00001?t:adjacent(t,-dir);
    const span=Math.abs(edge-opposite);
    if(!Number.isFinite(span)||span<=.00001||span>.25)return edge;
    const target=t+dir*span*s;
    return dir*(edge-target)<=.00001?edge:target;
  };
  let target=time;
  for(let i=0;i<Math.floor(Math.min(8,rate));i++){
    const next=adjacent(target,dir);if(!Number.isFinite(next)||dir*(next-target)<=0)break;target=next;
  }
  const remainder=Math.min(8,rate)%1;
  if(remainder>0){const next=fraction(target,remainder);if(Number.isFinite(next)&&dir*(next-target)>0)target=next;}
  return clamp(target);
}
