import {recordedCameraPlayer} from "./replay-hud.js";
// Display conventional game-action names, not the recorder's physical binds.
// HLTV provides movement poses, not the client's command buttons.
const BUTTONS={W:3,A:9,S:4,D:10,Space:1,Ctrl:2,M1:0,M2:11,E:5,R:13};
export function playerActionState(meta,frame,player,third=false){
 const unavailable={source:"unavailable",label:"No recorded input",keys:{},fire:false};
 if(!meta||!frame||!player||!player.slot)return unavailable;
 const local=frame.pov;
 if(!meta.hltv&&!third&&player.pov&&player.slot===meta.localSlot&&local?.slot===meta.localSlot&&recordedCameraPlayer(local)===meta.localSlot&&!local.spectator&&!local.intermission&&!(Number.isFinite(local.health)&&local.health<=0)&&Number.isInteger(local.usercmd?.buttons)){
  const mask=local.usercmd.buttons;
  return {source:"recorded",label:"Recorded actions",keys:Object.fromEntries(Object.entries(BUTTONS).map(([k,b])=>[k,!!(mask&(1<<b))])),fire:false};
 }
 if(!meta.hltv||player.solid===0)return unavailable;
 const vector=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
 // Gait velocity is reconstructed from recorded entity positions when the
 // server omits its raw velocity. Either can describe motion, never a press.
 const raw=vector(player.velocity)?player.velocity:null;
 const gait=vector(player.gait?.viewVelocity)?player.gait.viewVelocity:null;
 const v=raw&&Math.hypot(raw[0],raw[1])>1?raw:gait??raw;
 const yaw=player.angles?.[1],keys={};
 if(v&&Number.isFinite(yaw)){
  const a=yaw*Math.PI/180,forward=v[0]*Math.cos(a)+v[1]*Math.sin(a),right=v[0]*Math.sin(a)-v[1]*Math.cos(a);
  const limit=Math.max(25,Math.hypot(v[0],v[1])*.22);
  Object.assign(keys,{W:forward>limit,S:forward<-limit,D:right>limit,A:right<-limit});
 }
 if(player.hull===0||player.hull===1)keys.Ctrl=player.hull===1;
 const event=player.viewEvent,age=frame.time-event?.time;
 const fire=event?.fire===true&&Number.isFinite(age)&&age>=0&&age<=.18;
 if(!Object.keys(keys).length&&!fire)return unavailable;
 return {source:"estimated",label:"Estimated movement",keys,fire};
}
export function createPlayerActions(){
 let enabled=false,checkbox,overlay,label,fire,keys={},last="",latest=null;
 const spoken={W:"Move forward",A:"Strafe left",S:"Move backward",D:"Strafe right",Ctrl:"Crouch",Space:"Jump",M1:"Primary attack",M2:"Secondary attack",E:"Use",R:"Reload"};
 const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
 function ensure(){
  if(overlay)return true;
  const settings=document.querySelector("#observerSettings .observer-advanced"),field=document.querySelector("#viewer .field");
  if(!settings||!field)return false;
  const line=make("label","","Player actions");
  line.title="Show recorded POV buttons or clearly estimated HLTV movement (K). Conventional labels, not physical binds.";
  checkbox=make("input");checkbox.type="checkbox";checkbox.id="playerActionsToggle";line.append(checkbox);settings.prepend(line);
  overlay=make("div","player-actions");overlay.id="playerActions";overlay.hidden=true;overlay.setAttribute("role","group");overlay.setAttribute("aria-label","Observed player game actions");
  label=make("div","player-actions-source");
  const grid=make("div","player-actions-grid");
  for(const name of ["W","A","S","D","Ctrl","Space","M1","M2","E","R"]){
   const el=make("kbd","player-action-key");el.dataset.action=name;el.setAttribute("aria-label",spoken[name]);
   keys[name]=el;grid.append(el);
  }
  fire=make("span","player-actions-fire","Fire");fire.hidden=true;
  overlay.append(label,grid,fire);field.append(overlay);
  // The card stays independent; its height is measured only on resize, not
  // during every replay frame. Hidden/portrait cards reserve no video space.
  const card=document.querySelector("#observedPlayer");
  if(card&&typeof ResizeObserver==="function")new ResizeObserver(()=>{
   const height=card.hidden?0:card.offsetHeight;
   overlay.style.setProperty("--action-card-height",`${height}px`);
  }).observe(card);
  checkbox.addEventListener("change",()=>{enabled=checkbox.checked;draw();});
  return true;
 }
 function draw(){
  if(!ensure())return;
  const viewer=document.querySelector("#viewer"),state=latest?playerActionState(...latest):null;
  const visible=enabled&&state?.source!=="unavailable"&&!!state&&viewer?.dataset.hudMode!=="clean"&&viewer?.dataset.freeCamera!=="true";
  overlay.hidden=!visible;
  if(!visible){last="";return;}
  const sig=JSON.stringify(state);if(sig===last)return;last=sig;
  overlay.dataset.source=state.source;label.textContent=state.source==="estimated"?"Estimated":"";
  label.hidden=state.source!=="estimated";
  overlay.setAttribute("aria-label",state.source==="recorded"?"Recorded player actions (conventional keyboard labels)":"Estimated movement from recorded poses, not key presses");
  overlay.title=state.source==="recorded"?"Exact recorded action flags; key labels are conventional.":state.source==="estimated"?"Direction estimated from motion; Ctrl from the recorded hull. Jump, physical keys and attack buttons are unknown.":"No original input recorded for this player.";
  for(const [name,element] of Object.entries(keys)){
   const active=state.keys[name],status=active===undefined?"unknown":active?"active":"inactive";
   element.dataset.state=status;element.textContent=active?name:"";
   element.setAttribute("aria-label",`${spoken[name]}: ${status}`);
  }
  fire.hidden=!state.fire;fire.setAttribute("aria-label","Recorded fire event (not an attack button)");
 }
 return {
  update(meta,frame,player,third=false){latest=[meta,frame,player,third];draw();},
  refreshLayout(){draw();},
  toggle(){enabled=!enabled;ensure();if(checkbox)checkbox.checked=enabled;draw();return enabled;},
  get enabled(){return enabled;},
 };
}
