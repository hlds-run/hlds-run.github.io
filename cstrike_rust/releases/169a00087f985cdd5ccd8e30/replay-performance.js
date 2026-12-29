// Bounded, opt-in telemetry. No polling, GPU readbacks or continuous graph RAF.
// Frame rate is measured from completed application draws, not the display's
// refresh rate. CPU timings are elapsed synchronous work (not utilization).
const WINDOW=2000,IDLE=1000,MAX=240;
const fmt=(n,d=1)=>Number.isFinite(n)?n.toFixed(d):"—";
const millis=n=>Number.isFinite(n)?fmt(n)+" ms":"—";
const mib=n=>Number.isFinite(n)?fmt(n/1048576)+" MiB":"—";
const release=/\/releases\/([a-f0-9]{24})\//.exec(import.meta.url)?.[1]||"Development";
export function summarizeFrameTimes(intervals,budget){
 const valid=intervals.filter(x=>Number.isFinite(x)&&x>0);
 if(!valid.length)return {fps:null,mean:null,slowest1:null,late:0,count:0};
 const mean=valid.reduce((a,b)=>a+b,0)/valid.length;
 const slowest=[...valid].sort((a,b)=>b-a).slice(0,Math.ceil(valid.length*.01));
 return {fps:1000/mean,mean,slowest1:slowest.reduce((a,b)=>a+b,0)/slowest.length,
  late:valid.filter(x=>x>budget*1.5).length,count:valid.length};
}
export function attachReplayPerformance(root,viewer,context){
 const label=document.createElement("label"),toggle=document.createElement("input");
 toggle.type="checkbox";toggle.id="performanceToggle";
 label.append("Performance diagnostics",toggle);root.append(label);
 const note=document.createElement("small");note.className="layout-note";note.textContent="Measured draw cadence, CPU work and rendering details. Paused and hidden playback does not continuously draw.";root.append(note);
 const panel=document.createElement("aside");panel.id="performancePanel";panel.className="performance-panel";panel.hidden=true;panel.setAttribute("aria-label","Performance diagnostics");
 const html=`<header><strong>Performance</strong><span data-perf="state" class="perf-state">Idle</span><button type="button" class="perf-close" aria-label="Hide performance diagnostics">×</button></header>
 <div class="perf-top"><div><strong data-perf="fps">0</strong><span>DRAW FPS</span><small data-perf="budget"></small></div><dl><div><dt>Frame interval</dt><dd data-perf="mean">—</dd></div><div><dt>Slowest 1%</dt><dd data-perf="slowest">—</dd></div><div><dt>Late intervals</dt><dd data-perf="late">—</dd></div></dl></div>
 <div class="perf-chart"><svg viewBox="0 0 280 55" role="img" aria-label="Recent frame intervals in milliseconds" preserveAspectRatio="none"><path data-perf-guide fill="none" stroke="#71819c" stroke-dasharray="2 3"/><path data-perf-path fill="none" stroke="#9cdbbd" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg><div><small data-perf="chartScale"></small><small>Recent 2 s</small></div></div>
 <dl class="perf-details"><div><dt>Last main CPU / draw</dt><dd data-perf="main">—</dd></div><div><dt>Last renderer CPU / submit</dt><dd data-perf="render">—</dd></div><div><dt>Last decoder work</dt><dd data-perf="decoder">—</dd></div><div><dt>GPU duration</dt><dd data-perf="gpu">Not measured</dd></div><div><dt>JS heap (main, approx.)</dt><dd data-perf="heap">—</dd></div><div><dt>DEM input size</dt><dd data-perf="demoBytes">—</dd></div><div><dt>Renderer</dt><dd data-perf="backend">—</dd></div><div><dt>Adapter</dt><dd data-perf="adapter">—</dd></div><div><dt>Render pixels</dt><dd data-perf="viewport">—</dd></div><div><dt>Recorded time / sample</dt><dd data-perf="time">—</dd></div><div><dt>Decoded snapshots</dt><dd data-perf="snapshots">—</dd></div><div><dt>Completed draws</dt><dd data-perf="draws">0</dd></div><div><dt>Release</dt><dd data-perf="release"></dd></div></dl>
 <button type="button" class="perf-copy"><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><rect x="5" y="5" width="9" height="9" rx="1.5" fill="none" stroke="currentColor"/><path d="M3 11H2V2h9v1" fill="none" stroke="currentColor"/></svg>Copy report</button><small class="perf-foot">Local metrics only. Draws ≠ display refresh; late = over 1.5× budget. CPU timings include command submission, not GPU completion.</small><textarea hidden readonly aria-label="Copy diagnostic report"></textarea>`;
 // This template is static, never uses recording data or user-provided HTML.
 panel.innerHTML=html;viewer.querySelector(".field").append(panel);
 const fields=Object.fromEntries([...panel.querySelectorAll("[data-perf]")].map(e=>[e.dataset.perf,e]));
 const guide=panel.querySelector("[data-perf-guide]"),path=panel.querySelector("[data-perf-path]"),copy=panel.querySelector(".perf-copy"),fallback=panel.querySelector("textarea");
 let enabled=false,records=[],previous=null,lastDraw=null,lastUpdate=-Infinity,decoder=null,draws=0,timer=null,mode=null,report="";
 let lastCpu=null;
 const visible=()=>enabled&&viewer.dataset.profile!=="clean"&&!document.hidden;
 const set=(key,value)=>{const el=fields[key];if(el.textContent!==String(value))el.textContent=value;};
 const clearTimer=()=>{if(timer!==null)clearTimeout(timer);timer=null;};
 const resetCadence=()=>{records=[];previous=null;lastDraw=null;lastUpdate=-Infinity;clearTimer();};
 function expire(){
  timer=null;if(!visible())return;
  const now=performance.now();
  if(lastDraw!==null&&now-lastDraw<IDLE){timer=setTimeout(expire,Math.max(1,IDLE-(now-lastDraw)));return;}
  refresh(true);
 }
 function refresh(force=false){
  panel.hidden=!visible();if(!visible()){clearTimer();return;}
  const now=performance.now();if(!force&&now-lastUpdate<250)return;lastUpdate=now;
  const c=context(),budget=1000/(c.fpsLimit||60),recent=records.filter(r=>r.time>=now-WINDOW);
  const idle=lastDraw===null||now-lastDraw>=IDLE;
  const times=idle?[]:recent.map(r=>r.interval),s=summarizeFrameTimes(times,budget);
  set("state",c.playing?(idle?"WAITING":"PLAYING"):(idle?"IDLE · PAUSED":"PAUSED · DRAW"));
  panel.dataset.idle=String(idle);set("fps",idle?"0":s.fps===null?"—":Math.round(s.fps));set("budget",c.fpsLimit?c.fpsLimit+" FPS cap":"60 FPS reference");
  set("mean",millis(s.mean));set("slowest",millis(s.slowest1));set("late",s.count?String(s.late)+" / "+s.count:"—");
  const limit=Math.max(budget*2, ...times);
  set("chartScale",fmt(limit,0)+" ms");
  const y=v=>55-Math.min(limit,v)*53/limit;
  guide.setAttribute("d",`M0 ${y(budget)}H280`);
  path.setAttribute("d",times.length?times.map((v,i)=>`${i?'L':'M'} ${fmt(i*280/Math.max(1,times.length-1),2)} ${fmt(y(v),2)}`).join(" "):"");
  const cpu=lastCpu||{};set("main",millis(cpu.main));set("render",millis(cpu.render));set("decoder",millis(decoder));
  const heap=performance.memory?.usedJSHeapSize;set("heap",Number.isFinite(heap)?mib(heap):"Unavailable");
  set("demoBytes",mib(c.demoBytes));set("backend",c.backend||"—");set("adapter",c.adapter||"Unavailable");
  set("viewport",c.width&&c.height?c.width+" × "+c.height+(Number.isFinite(c.scale)?" · "+Math.round(c.scale*100)+"% of CSS pixels":""):"—");
  set("time",c.time??"—");set("snapshots",Number.isFinite(c.frames)?c.frames.toLocaleString("en-US"):"—");set("draws",draws.toLocaleString("en-US"));set("release",release);
  report="CS replay performance · "+fields.state.textContent+"\n"+[
   ["Draw FPS",fields.fps.textContent],["Budget",fields.budget.textContent],...Array.from(panel.querySelectorAll("dl>div"),e=>[e.querySelector("dt").textContent,e.querySelector("dd").textContent])
  ].map(([k,v])=>k+": "+v).join("\n")+"\nFrame metrics: "+panel.querySelector(".perf-foot").textContent;
 }
 function sync(){resetCadence();refresh(true);}
 function setEnabled(v){enabled=v;toggle.checked=v;draws=0;decoder=null;lastCpu=null;panel.scrollTop=0;sync();if(!v){fallback.hidden=true;copy.textContent="Copy report";}}
 toggle.addEventListener("change",()=>setEnabled(toggle.checked));panel.querySelector(".perf-close").onclick=()=>setEnabled(false);
 copy.onclick=async()=>{refresh(true);try{await navigator.clipboard.writeText(report);copy.textContent="Copied";}catch{fallback.hidden=false;fallback.value=report;fallback.select();copy.textContent="Select & copy report";}};
 return {get enabled(){return visible();},refresh,sync,
  decoder(ms){if(visible()&&Number.isFinite(ms))decoder=ms;},
  drawn({main=null,render=null,now=performance.now(),backend=null}={}){
   if(!visible())return;
   if(backend!==mode){resetCadence();lastCpu=null;mode=backend;}
   if(previous!==null&&now-previous<IDLE){records.push({time:now,interval:now-previous});if(records.length>MAX)records.shift();}
   else records=[];
   previous=lastDraw=now;lastCpu={main,render};draws++;if(timer===null)timer=setTimeout(expire,IDLE);refresh();
  },
  reset(){draws=0;decoder=null;lastCpu=null;mode=null;sync();}
 };
}
