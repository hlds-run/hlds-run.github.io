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
const CHAT_PAGE_SIZE=100;
// Bounded native scroll pages, with an explicit future-history mode. Only
// displayText()-sanitized recorded messages are passed here; never parse HTML.
export function createChatHistory(panel,toggle,{formatTime,onSeek,onOpen=()=>{},bounds=()=>null}={}){
 const list=panel.querySelector('#chatHistoryList'),scope=panel.querySelector('#chatHistoryScope'),
  status=panel.querySelector('#chatHistoryStatus'),older=panel.querySelector('#chatHistoryOlder'),
  newer=panel.querySelector('#chatHistoryNewer'),latest=panel.querySelector('#chatHistoryLatest'),closeButton=panel.querySelector('#chatHistoryClose');
 let rows=[],time=0,end=0,follow=true,signature='',shown=[];
 const limit=()=>scope.value==='all'?rows.length:upperBound(rows,time);
 function update({force=false,scroll='keep'}={}){
  if(panel.hidden)return;
  const past=upperBound(rows,time),n=limit(),prevEnd=end;
  if(follow||end>n)end=n;
  if(end>n)end=n;
  const start=Math.max(0,end-CHAT_PAGE_SIZE);
  const nextSignature=scope.value+':'+start+':'+end;
  if(force||signature!==nextSignature){
   const oldTop=list.scrollTop,atBottom=list.scrollHeight-list.clientHeight-oldTop<16;
   signature=nextSignature;shown=[];
   if(end===0){const e=document.createElement('p');e.className='chat-history-empty';e.textContent=rows.length?'No recorded chat before the playhead.':'No recorded chat in this demo.';list.replaceChildren(e);}
   else{
    const fragment=document.createDocumentFragment(),range=bounds();
    for(let i=start;i<end;i++){
     const e=rows[i],item=document.createElement('div'),stamp=document.createElement('button'),text=document.createElement('span');
     item.className='chat-history-row';stamp.type='button';stamp.className='chat-history-time';stamp.dataset.time=String(e.time);
     const seekable=!range||e.time>=range.start&&e.time<=range.end;
     stamp.textContent=range&&e.time<range.start?'Sign-on':range&&e.time>range.end?'Pending':formatTime(e.time);
     stamp.disabled=!seekable;stamp.title=seekable?'Seek to this message':'Outside the current playable range';
     stamp.addEventListener('click',()=>onSeek(e.time));
     text.className='chat-history-text';text.textContent=e.text;
     item.append(stamp,text);fragment.append(item);shown.push([item,i]);
    }
    list.replaceChildren(fragment);
   }
   if(scroll==='start')list.scrollTop=0;
   else if(scroll==='end'||follow&&(atBottom||prevEnd!==end))list.scrollTop=list.scrollHeight;
   else list.scrollTop=oldTop;
  }
  for(const [item,i] of shown){
   const future=i>=past;if(item.dataset.future===String(future))continue;item.dataset.future=String(future);
   const stamp=item.firstElementChild;if(!stamp.disabled){stamp.title=future?'After playhead · seek to this message':'Seek to this message';stamp.setAttribute('aria-label',(future?'After playhead, ':'')+'Seek to '+stamp.textContent);}
  }
  const label=end?`${start+1}–${end} of ${n} · ${scope.value==='all'?past+' before playhead':'up to playhead'}`:scope.value==='all'?'No recorded chat':'No chat yet';
  if(status.textContent!==label)status.textContent=label;
  panel.dataset.total=String(rows.length);panel.dataset.past=String(past);panel.dataset.start=String(start);panel.dataset.end=String(end);
  older.disabled=start===0;newer.disabled=end>=n;latest.disabled=follow&&end===n;
 }
 function show(value){
  if(!value){panel.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-pressed','false');return false;}
  if(toggle.disabled)return false;
  panel.hidden=false;toggle.setAttribute('aria-expanded','true');toggle.setAttribute('aria-pressed','true');
  scope.value='past';follow=true;end=limit();signature='';onOpen();update({force:true,scroll:'end'});closeButton.focus({preventScroll:true});return true;
 }
 function close(restore=true){const wasOpen=!panel.hidden;show(false);if(wasOpen&&restore&&!toggle.disabled)toggle.focus({preventScroll:true});}
 toggle.addEventListener('click',()=>panel.hidden?show(true):close());
 closeButton.addEventListener('click',()=>close());
 scope.addEventListener('change',()=>{follow=true;end=limit();update({force:true,scroll:'end'});});
 older.addEventListener('click',()=>{const start=Math.max(0,end-CHAT_PAGE_SIZE);if(start){follow=false;end=start;update({scroll:'end'});}});
 newer.addEventListener('click',()=>{end=Math.min(limit(),end+CHAT_PAGE_SIZE);follow=end===limit();update({scroll:follow?'end':'start'});});
 latest.addEventListener('click',()=>{follow=true;end=limit();update({force:true,scroll:'end'});});
 list.addEventListener('scroll',()=>{if(list.scrollHeight-list.clientHeight-list.scrollTop>24&&follow){follow=false;latest.disabled=false;}});
 return {get open(){return !panel.hidden;},show,close,setIndex(index){
  rows=index.chat;toggle.disabled=false;signature='';if(!panel.hidden)update({force:true,scroll:follow?'end':'keep'});
 },reset(){close(false);toggle.disabled=true;rows=[];shown=[];end=0;follow=true;signature='';list.replaceChildren();},
 draw(t){if(Number.isFinite(t))time=t;update();}};
}
export function createReplayMessages(chatRoot,hudRoot,history=null){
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
 function setMessages(rows){index=messageIndex(rows);signature='';nodes=[];chatRoot.replaceChildren();hudRoot.replaceChildren();chatRoot.hidden=hudRoot.hidden=true;chatRoot.dataset.receipts=String(index.chat.length);hudRoot.dataset.receipts=String(index.hud.length);history?.setIndex(index);}
 function draw(time,{chat=true,hud=true}={}){
  history?.draw(time);
  const active=displayedAt(index,time),ch=chat&&!history?.open?active.chat:[],hu=hud?active.hud:[],sig=JSON.stringify([ch.map(e=>[e.time,e.text]),hu.map(e=>[e.time,e.text,e.source,e.channel])]);
  const changed=signature!==sig;
  if(changed){signature=sig;nodes=[];
   chatRoot.replaceChildren(...ch.map(e=>{const el=document.createElement(history?'button':'div');el.textContent=e.text;el.className='recorded-chat-line';if(history){el.type='button';el.title='Open recorded chat history (Y)';el.setAttribute('aria-controls','chatHistory');el.addEventListener('click',()=>history.show(true));}return el;}));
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
