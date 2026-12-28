// Recorded demo text only. Never interpret HTML, links, commands or markup.
// Native localized tokens are mapped where known; unknown tokens are preserved.
const localize={
 '#Terrorists_Win':'Terrorists Win!','#CTs_Win':'Counter-Terrorists Win!','#Round_Draw':'Round Draw!',
 '#Target_Bombed':'Target Successfully Bombed!','#Bomb_Defused':'The bomb has been defused!','#Bomb_Planted':'The bomb has been planted!',
 '#Target_Saved':'Target has been saved!','#Game_Commencing':'Game commencing!','#Game_will_restart_in':'Game will restart in %s seconds',
 '#All_Hostages_Rescued':'All Hostages Rescued!','#Hostages_Not_Rescued':'Hostages have not been rescued!',
 '#VIP_Assassinated':'VIP has been assassinated!','#VIP_Escaped':'VIP has escaped!','#Fire_in_the_hole':'Fire in the hole!',
 '#Game_connected':'%s connected','#Game_disconnected':'%s disconnected','#Game_join_terrorist':'%s is joining the Terrorist force',
 '#Game_join_ct':'%s is joining the Counter-Terrorist force','#Game_radio':'%s (RADIO): %s','#Game_radio_location':'%s @ %s (RADIO): %s',
 '#Cstrike_Chat_All':'%s: %s','#Cstrike_Chat_AllDead':'*DEAD* %s: %s','#Cstrike_Chat_AllSpec':'*SPEC* %s: %s',
 '#Cstrike_Chat_CT':'(Counter-Terrorist) %s: %s','#Cstrike_Chat_T':'(Terrorist) %s: %s',
 '#Cstrike_Chat_CT_Dead':'*DEAD* (Counter-Terrorist) %s: %s','#Cstrike_Chat_T_Dead':'*DEAD* (Terrorist) %s: %s',
 '#Cstrike_Chat_CT_Loc':'(Counter-Terrorist) %s @ %s: %s','#Cstrike_Chat_T_Loc':'(Terrorist) %s @ %s: %s',
 '#Cstrike_Chat_Spec':'(Spectator) %s: %s',
};
const clean=s=>String(s??'').replace(/[\x00-\x09\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,512);
const lookup=s=>Object.hasOwn(localize,s)?localize[s]:s;
export function displayText(e){
 const raw=clean(e.format),args=(e.args??[]).slice(0,4).map(x=>lookup(clean(x)));
 if(!raw)return '';
 if(e.source==='SayText'&&raw.startsWith('#Cstrike_Chat_')&&!args[0]&&e.sender>0)args[0]='Player '+e.sender;
 const fmt=lookup(raw);let index=0,used=false;
 const text=fmt.replace(/%%|%s([1-4])?|%[di]/g,(m,n)=>{if(m==='%%')return '%';used=true;return args[n?+n-1:index++]??'';});
 // Unknown localized tokens may contain meaningful arguments; keep them
 // instead of pretending we have the original language table.
 return clean(!used&&raw.startsWith('#')&&!Object.hasOwn(localize,raw)&&args.some(Boolean)?[raw,...args.filter(Boolean)].join(' '):text);
}
const upperBound=(arr,t)=>{let l=0,r=arr.length;while(l<r){const m=(l+r)>>>1;if(arr[m].time<=t)l=m+1;else r=m;}return l;};
const duration=e=>e.kind==='chat'?6:Math.min(120,Math.max(.15,Number.isFinite(e.duration)?e.duration:3));
export function messageIndex(rows){
 const list=(Array.isArray(rows)?rows:[]).filter(e=>Number.isFinite(e.time)&&['chat','hud'].includes(e.kind)).map(e=>({...e,text:displayText(e)})).filter(e=>e.text).sort((a,b)=>a.time-b.time);
 return {chat:list.filter(e=>e.kind==='chat'),hud:list.filter(e=>e.kind==='hud')};
}
export function displayedAt(index,time){
 const chat=[],hud=[],seen=new Set();
 for(let i=upperBound(index.chat,time)-1;i>=0&&chat.length<5;i--){const e=index.chat[i];if(time-e.time>=6)break;chat.push(e);}
 for(let i=upperBound(index.hud,time)-1,n=0;i>=0&&n<2000&&hud.length<8;i--,n++){
  const e=index.hud[i],age=time-e.time;if(age>120)break;
  // Same native TE channel / centerprint is replaced, even if the latest
  // instance has already expired. Other native HUD texts are independent.
  const key=e.source==='TE_TEXTMESSAGE'?'te:'+e.channel:e.source==='TextMsg'?'center':e.source==='Director MESSAGE'?'director:'+e.x+':'+e.y:e.source.startsWith('HudText')?'hint':null;
  if(key){if(seen.has(key))continue;seen.add(key);}
  if(age<duration(e))hud.push(e);
 }
 return {chat:chat.reverse(),hud:hud.reverse()};
}
function opacity(e,age){const dur=duration(e),fade=Math.max(0,Math.min(dur,Number.isFinite(e.fadeOut)?e.fadeOut:.4));return fade?Math.max(0,Math.min(1,(dur-age)/fade)):1;}
export function createReplayMessages(chatRoot,hudRoot){
 let index=messageIndex([]),signature='',nodes=[];
 // A server can issue simultaneous HUD channels at identical positions.
 // Preserve the recorded anchors where possible and move older overlapping
 // lines just enough to remain legible. Never let a long plugin message
 // force unbounded layout work or escape the replay viewport.
 function layoutHud(){
  if(hudRoot.hidden||!nodes.length)return;
  const root=hudRoot.getBoundingClientRect();if(!root.width||!root.height)return;
  const placed=[];
  for(const [el,e] of [...nodes].reverse()){
   const y=Number.isFinite(e.y)?e.y:.35,anchor=100*(y<0?.5:Math.min(.95,Math.max(.05,y)))+'%';el.style.top=anchor;
   let b=el.getBoundingClientRect();if(!b.height)continue;
   const hit=a=>placed.some(p=>a.left<p.right+2&&a.right>p.left-2&&a.top<p.bottom+3&&a.bottom>p.top-3);
   let dy=0;
   if(hit(b)){
    const candidates=[...placed.flatMap(p=>[p.bottom+4-b.top,p.top-4-b.bottom])].sort((a,c)=>Math.abs(a)-Math.abs(c));
    const valid=candidates.find(d=>b.top+d>=root.top+2&&b.bottom+d<=root.bottom-2&&!hit({left:b.left,right:b.right,top:b.top+d,bottom:b.bottom+d}));
    if(valid===undefined){el.style.visibility='hidden';continue;}
    dy=valid;el.style.top='calc('+anchor+' + '+dy+'px)';
   }
   el.style.visibility='';placed.push({left:b.left,right:b.right,top:b.top+dy,bottom:b.bottom+dy});
  }
 }
 if(typeof ResizeObserver==='function')new ResizeObserver(layoutHud).observe(hudRoot);
 function setMessages(rows){index=messageIndex(rows);signature='';nodes=[];chatRoot.replaceChildren();hudRoot.replaceChildren();chatRoot.hidden=hudRoot.hidden=true;chatRoot.dataset.receipts=String(index.chat.length);hudRoot.dataset.receipts=String(index.hud.length);}
 function draw(time,{chat=true,hud=true}={}){
  const active=displayedAt(index,time),ch=chat?active.chat:[],hu=hud?active.hud:[],sig=JSON.stringify([ch.map(e=>[e.time,e.text]),hu.map(e=>[e.time,e.text,e.source,e.channel])]);
  const changed=signature!==sig;
  if(changed){signature=sig;nodes=[];
   chatRoot.replaceChildren(...ch.map(e=>{const el=document.createElement('div');el.textContent=e.text;el.className='recorded-chat-line';return el;}));
   hudRoot.replaceChildren(...hu.map(e=>{const el=document.createElement('div');el.textContent=e.text;el.className='recorded-hud-line';el.dataset.source=e.source;
    const clamp=n=>Math.min(.95,Math.max(.05,n));const x=Number.isFinite(e.x)?e.x:-1,y=Number.isFinite(e.y)?e.y:.35;
    el.style.left=100*(x<0?.5:clamp(x))+'%';el.style.top=100*(y<0?.5:clamp(y))+'%';
    el.style.transform=x<0?'translate(-50%, -50%)':x>.65?'translate(-100%, -50%)':'translateY(-50%)';
    if(Array.isArray(e.color)&&e.color.length>=3&&e.color.slice(0,3).every(n=>Number.isInteger(n)&&n>=0&&n<=255))el.style.color='rgb('+e.color.slice(0,3).join(',')+')';
    nodes.push([el,e]);return el;}));
  }
  chatRoot.hidden=!ch.length;hudRoot.hidden=!hu.length;
  if(changed)layoutHud();
  for(const [el,e] of nodes)el.style.opacity=String(opacity(e,time-e.time).toFixed(2));
 }
 return {setMessages,draw};
}
