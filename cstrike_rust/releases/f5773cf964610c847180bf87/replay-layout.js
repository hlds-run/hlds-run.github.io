import {setControl} from "./replay-ui.js";

const get=id=>document.getElementById(id);
const element=(tag,attrs={},text="")=>{
 const node=document.createElement(tag);
 for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
 if(text)node.textContent=text;
 return node;
};
const button=(id,label)=>element("button",{id,type:"button"},label);
const labelOf=id=>get(id)?.closest("label");
const group=(root,title,open=false)=>{
 const details=element("details",{class:"layout-group"}),summary=element("summary",{},title),body=element("div",{class:"layout-group-body"});
 details.open=open;details.append(summary,body);root.append(details);return body;
};
const row=(root,id,title)=>{
 const control=get(id);if(!control)return;
 const item=element("div",{class:"layout-action"});item.append(element("span",{},title),control);root.append(item);
};
const move=(root,...nodes)=>root.append(...nodes.filter(Boolean));
const checkbox=(root,id,title,checked,onChange)=>{
 const input=element("input",{id,type:"checkbox"});input.checked=checked;
 const label=element("label",{},title);label.append(input);root.append(label);input.addEventListener("change",()=>onChange(input.checked));return input;
};
const note=(root,text)=>root.append(element("small",{class:"layout-note"},text));

// A single source of truth for every existing control: move, never clone.
// Defaults and playback state stay in app.js, this module owns disclosure,
// responsive placement and which profile's quick tools are on screen.
export function installReplayLayout({onProfile,onNameLabels,onKeyLabels,onKillfeed,onChoosePlayer,onReviewLoop,onDisplay=()=>{},onPlayerTrail=()=>{},reviewTools={}}){
 const viewer=get("viewer"),toolbar=get("replayToolbar"),controls=viewer.querySelector(".controls");
 const settings=get("observerSettings"),panel=settings.querySelector(".settings-popover"),summary=settings.querySelector("summary");
 const oldAdvanced=panel.querySelector(".observer-advanced");
 const profiles=element("div",{id:"profileSwitch",class:"profile-switch",role:"group","aria-label":"Viewing profile"});
 const profileButtons=new Map();
 for(const [key,title,description] of [["match","Match","Watch the recorded match"],["review","Review","Review aim, camera and recorded effects"],["clean","Clean","Immersive view without observer overlays"]]){
  const b=button("profile-"+key,title);b.dataset.profile=key;b.title=description;b.setAttribute("aria-pressed",String(key==="match"));profiles.append(b);profileButtons.set(key,b);
 }
 const layers=button("layersToggle","Layers");setControl(layers,"layers","Overlay layers");layers.setAttribute("aria-controls","controlPanel");
 const more=get("mobileMore");more.textContent="Controls";more.setAttribute("aria-controls","controlPanel");more.setAttribute("aria-label","Replay controls");
 const reviewStrip=element("div",{id:"reviewStrip",class:"review-strip",role:"group","aria-label":"Review quick tools",hidden:""});
 const reviewLabel=element("span",{class:"review-strip-title"},"Review");
 reviewStrip.append(reviewLabel);controls.append(reviewStrip);
 panel.id="controlPanel";panel.classList.add("layout-panel");panel.setAttribute("role","region");panel.setAttribute("aria-label","Replay controls");
 const top=element("div",{class:"layout-panel-top"}),heading=element("strong",{},"Controls"),closeButton=button("controlPanelClose","×");
 closeButton.setAttribute("aria-label","Close controls");top.append(heading,closeButton);
 const tabs=element("div",{class:"layout-tabs",role:"group","aria-label":"Control groups"});top.append(tabs);
 const pages=element("div",{class:"layout-pages"}),pageMap={},tabMap={};
 for(const [id,title] of [["watch","Watch"],["layers","Layers"],["review","Review"],["settings","Settings"]]){
  const b=button("control-tab-"+id,title);b.dataset.controlTab=id;b.setAttribute("aria-controls","control-page-"+id);tabs.append(b);tabMap[id]=b;
  const page=element("section",{id:"control-page-"+id,class:"layout-page","aria-label":title});pages.append(page);pageMap[id]=page;
 }
 // Build detached groups while legacy controls are still in their original
 // DOM. This also preserves file inputs, selection, and registered listeners.
 const watch=pageMap.watch, navigation=group(watch,"Playback & camera",true);
 const playerPicker=element("select",{id:"watchPlayerSelect","aria-label":"Follow recorded player"});playerPicker.append(new Option("Auto follow","0"));
 const pickerLabel=element("label",{},"Follow player");pickerLabel.append(playerPicker);navigation.append(pickerLabel);
 playerPicker.addEventListener("change",()=>{onChoosePlayer(Number(playerPicker.value));close();});
 const cycle=button("watchCameraCycle","Cycle camera");cycle.onclick=()=>{get("chase").click();close();};
 navigation.append(cycle);
 const watchProfile=element("select",{id:"watchProfileSelect","aria-label":"Viewing profile in controls"});
 for(const [key,title] of [["match","Match"],["review","Review"],["clean","Clean"]])watchProfile.append(new Option(title,key));
 const watchProfileLabel=element("label",{},"Viewing profile");watchProfileLabel.append(watchProfile);navigation.prepend(watchProfileLabel);
 watchProfile.onchange=()=>{selectProfile(watchProfile.value);close();};

 const syncCycle=()=>{const c=get("chase");cycle.hidden=c.hidden;cycle.disabled=c.disabled;cycle.textContent="Camera: "+({"in-eye":"First-person",chase:"Chase",free:"Free"}[viewer.dataset.cameraMode]||"First-person");};
 new MutationObserver(syncCycle).observe(viewer,{attributes:true,attributeFilter:["data-camera-mode"]});
 new MutationObserver(syncCycle).observe(get("chase"),{attributes:true,attributeFilter:["disabled","hidden"]});
 syncCycle();
 const actions=element("div",{class:"layout-action-pair"});row(actions,"prevRound","Previous round");row(actions,"nextRound","Next round");navigation.append(actions);
 row(navigation,"freeCameraToggle","Free camera");row(navigation,"reset","Auto follow / all players");
 move(navigation,panel.querySelector(".director-controls"),labelOf("classicPlayer"));
 const match=group(watch,"Match & sharing",true);
 const scoreShortcut=button("watchScoreboard","Open scoreboard");scoreShortcut.onclick=()=>{get("scoreboardToggle").click();close();};match.append(scoreShortcut);
 row(match,"chatHistoryToggle","Recorded chat");row(match,"shareMoment","Share moment");row(match,"helpToggle","Keyboard shortcuts");

 const players=group(pageMap.layers,"Players",true);
 const xray=checkbox(players,"xrayLayerToggle","X-ray silhouettes",false,()=>get("xrayToggle").click());
 const names=checkbox(players,"xrayNameToggle","X-ray player names",true,onNameLabels);
 const keys=checkbox(players,"playerKeysToggle","Roster key labels",true,onKeyLabels);
 move(players,labelOf("rosterMode"));
 const playerTrail=checkbox(players,"playerTrailToggle","Player trail (Chase)",false,onPlayerTrail);
 playerTrail.title="Up to 3 seconds of sampled recorded positions; shown through walls in Chase camera.";

 const map=group(pageMap.layers,"Map & grenades",true);
 move(map,labelOf("radarSize"));row(map,"trailsToggle","Grenade trails");
 move(map,labelOf("radarSoundRange"));
 const hud=group(pageMap.layers,"HUD & messages");
 checkbox(hud,"killfeedToggle","Kill feed",true,onKillfeed);
 move(hud,labelOf("chatMessagesToggle"),labelOf("hudMessagesToggle"),labelOf("hudMode"));
 // Clean is a profile, not a second style in the HUD selector. The value
 // remains available for the application’s existing state contract.
 hud.querySelector('option[value="clean"]')?.setAttribute("hidden","");
 const analysis=group(pageMap.review,"Aim & camera");
 const quickHome=element("div",{id:"reviewQuickHome",class:"review-quick-home"});
 const quick=[get("aimReviewControls"),labelOf("aimHistoryToggle"),labelOf("soundEspToggle")];move(quickHome,...quick);analysis.append(quickHome);
 move(analysis,labelOf("aimHistoryMs"),get("aimHistoryStatus"),labelOf("gazeBeams"),labelOf("povAnalysisToggle"));
 const loopGroup=group(pageMap.review,"Repeat a segment"); onReviewLoop(loopGroup);
 const loopShortcut=button("reviewLoopOpen","A–B");loopShortcut.title="Repeat a segment (Shift+I / Shift+O / Shift+L)";loopShortcut.setAttribute("aria-label","Repeat a segment");reviewStrip.append(loopShortcut);
 const analysisDock=element("aside",{id:"reviewAnalysisDock",class:"review-analysis-dock","aria-label":"Review telemetry panels"});const analysisField=viewer.querySelector(".field");analysisField.append(analysisDock);
 const aimRoster=get("rosterCT");
 const placeAimDock=()=>{const max=Math.max(0,analysisField.clientHeight-245);const h=aimRoster?.getClientRects().length?Math.min(max,aimRoster.offsetHeight):0;analysisDock.style.setProperty("--review-left-roster",h+"px");
  const fieldRect=analysisField.getBoundingClientRect(),controlsRect=controls.getBoundingClientRect();
  const overlap=controlsRect.height>0?Math.max(0,fieldRect.bottom-controlsRect.top):0;
  analysisField.style.setProperty("--review-obscured-bottom",Math.min(fieldRect.height,overlap)+"px");
 };

 new ResizeObserver(placeAimDock).observe(analysisField);new ResizeObserver(placeAimDock).observe(controls);if(aimRoster)new ResizeObserver(placeAimDock).observe(aimRoster);
 const telemetryTray=element("aside",{id:"reviewTelemetryTray",class:"review-telemetry-tray","aria-label":"Review telemetry"});viewer.append(telemetryTray);
 const portraitTelemetry=matchMedia("(max-width:700px) and (orientation:portrait)");
 const relocateTelemetry=()=>{
  const moveToTray=portraitTelemetry.matches&&document.fullscreenElement!==viewer&&!viewer.classList.contains("immersive");
  const target=moveToTray?telemetryTray:analysisField;
  if(analysisDock.parentElement!==target)target.append(analysisDock);
  const movement=get("movementTelemetry");if(movement&&movement.parentElement!==target)target.append(movement);
 };
 portraitTelemetry.addEventListener("change",relocateTelemetry);document.addEventListener("fullscreenchange",relocateTelemetry);
 new MutationObserver(relocateTelemetry).observe(viewer,{attributes:true,attributeFilter:["class"]});queueMicrotask(relocateTelemetry);
 const reviewGroups=new Map([["repeat",loopGroup]]);
 for(const [id,title] of [["moments","Moments & bookmarks"],["find","Find match events"],["aim","Aim telemetry"],["movement","Movement telemetry"],["jumps","Jump Inspector"],["visibility","Visibility history"],["geometry","Historical poses & hitboxes"],["measure","Map measurements"],["sound","Sound evidence"]]){
  if(reviewTools[id]){const section=group(pageMap.review,title);section.parentElement.dataset.reviewGroup=id;reviewTools[id](section,analysisDock);if(id==="aim")note(section,"Recorded view angles, not raw mouse input. Full sample graph and inspection are available on wider screens.");reviewGroups.set(id,section);}
 }
 // One disclosure at a time: on a phone the Review sheet must not
 // become a long list of expanded instrument panels. Keep the two
 // common entry points first; every other tool remains one tap away.
 for(const id of ["moments","find"]){const body=reviewGroups.get(id);if(body)pageMap.review.prepend(body.parentElement);}
 const motion=group(pageMap.review,"Viewmodel");move(motion,labelOf("weaponBob"),labelOf("rightHand"),labelOf("scopeStyle"));
 note(analysis,"Review tools change presentation only. HLTV does not contain raw mouse input.");
 const reviewDetails=[...pageMap.review.querySelectorAll(":scope > details")];
 for(const d of reviewDetails)d.addEventListener("toggle",()=>{
  if(!d.open)return;
  for(const other of reviewDetails)if(other!==d&&other.open)other.open=false;
  requestAnimationFrame(()=>{
    if(!d.open||pageMap.review.hidden||!settings.open)return;
    const scroller=panel.querySelector(".layout-pages"),s=scroller.getBoundingClientRect(),r=d.querySelector("summary").getBoundingClientRect();
    if(r.top<s.top||r.bottom>s.bottom)scroller.scrollTop+=r.top-s.top-5;
  });
 });
 const options=pageMap.settings;
 const display=group(options,"Display",true);move(display,get("firstPersonFovSetting"),labelOf("fpsLimit"),labelOf("barsSize"));onDisplay(display);
 const lighting=get("lighting");lighting.classList.add("layout-nested");lighting.querySelector("summary").textContent="Lighting & anti-aliasing";lighting.querySelector("summary").classList.remove("icon-control");move(display,lighting);
 const audioQuick=get("soundToggle");
 const audio=get("audioSettings");audio.classList.add("layout-nested");audio.querySelector("summary").textContent="Audio & sound packs";audio.querySelector("summary").classList.remove("icon-control");options.append(audio);
 // Mute stays in hot access, volume and source configuration remain here.
 const hd=group(options,"HD textures & local resources");
 move(hd,labelOf("hdTextures"),get("hdTexturesStatus"),labelOf("hdTextureFile"),get("hdTextureClear"),panel.querySelector(".local-resources"));
 const advanced=group(options,"Advanced");
 const rendering=group(advanced,"Rendering & map fidelity");
 move(rendering,labelOf("gpuBackend"),labelOf("renderThread"),labelOf("radarGeometry"),labelOf("bulletMarks"),get("bulletMarksHint"),labelOf("flashMode"));
 const technical=group(advanced,"Recorded data");
 row(technical,"protocolToggle","Event inspector");
 // The dynamic recorded settings and input overlay controls still find their
 // original container. Keep it in the chosen hierarchy.
 const priorControls=[labelOf("cameraPunch"),labelOf("noSpreadSetting")];
 for(const item of priorControls)if(item)item.hidden=true; // legacy synced aliases, never duplicate live controls
 const experimental=group(advanced,"Experimental");
 move(experimental,labelOf("hltvRecoilEstimateToggle"),get("hltvRecoilEstimateStatus"));
 note(experimental,"Estimates are not recorded input. The original replay is unchanged.");
 move(technical,oldAdvanced);
 // Keep original dynamic controls available. Player actions belong in Layers
 // but may only be created after the first frame; reparent that one row.
 const dynamic=()=>{const line=labelOf("playerActionsToggle");if(line&&line.parentElement!==hud)hud.prepend(line);};
 dynamic();new MutationObserver(dynamic).observe(oldAdvanced,{childList:true});
 panel.replaceChildren(top,pages);
 // Existing transport/seek timeline remains the only timeline.
 const transport=element("div",{class:"cinema-transport"}),main=element("div",{class:"cinema-main-actions"}),view=element("div",{class:"cinema-view-actions"});
 move(transport,get("prev"),get("play"),get("next"),get("time"),get("speed").closest("label"),audioQuick,get("reviewLoopPrompt"));
 move(main,profiles,get("scoreboardToggle"));
 move(view,toolbar.querySelector(".view-switch"),get("chase"),get("photoToggle"),get("directorAuto"),get("xrayToggle"),layers,settings,more,get("fullscreen"));
 toolbar.replaceChildren(transport,main,view);
 // Mobile roster is a disclosure rather than permanently obscuring the
 // replay. Desktop keeps existing full or compact roster preferences.
 const deck=viewer.querySelector(".spectator-deck"),roster=button("rosterDisclosure","Players");
 roster.setAttribute("aria-controls","rosterCT rosterT");roster.setAttribute("aria-expanded","false");deck.append(roster);
 viewer.dataset.mobileRosterOpen="false";roster.onclick=()=>{const open=viewer.dataset.mobileRosterOpen!=="true";viewer.dataset.mobileRosterOpen=String(open);roster.setAttribute("aria-expanded",String(open));roster.textContent=open?"Hide players":"Players";};
 let profile="match",tab="settings",opener=summary;
 function showTab(next){
  tab=next;
  for(const [key,p] of Object.entries(pageMap)){p.hidden=key!==tab;tabMap[key].setAttribute("aria-pressed",String(key===tab));}
  heading.textContent=tab==="layers"?"Overlay layers":tab==="settings"?"Settings":tab==="review"?"Review tools":"Replay controls";
  panel.querySelector(".layout-pages").scrollTop=0;
 }
 function syncOpen(){const value=String(settings.open);summary.setAttribute("aria-expanded",value);more.setAttribute("aria-expanded",value);layers.setAttribute("aria-expanded",String(settings.open&&tab==="layers"));if(!settings.open)for(const d of panel.querySelectorAll("details[open]"))if(d.classList.contains("layout-nested"))d.open=false;}
 function close(focus=false){settings.open=false;syncOpen();if(focus&&opener?.isConnected)opener.focus({preventScroll:true});}
 function open(next,source){if(settings.open&&tab===next&&opener===source){close();return;}opener=source;showTab(next);settings.open=true;syncOpen();}
 layers.onclick=()=>open("layers",layers);
 loopShortcut.onclick=()=>{open("review",loopShortcut);loopGroup.parentElement.open=true;loopGroup.parentElement.scrollIntoView({block:"nearest"});};
 more.onclick=()=>open("watch",more);
 summary.onclick=e=>{e.preventDefault();open("settings",summary);};
 closeButton.onclick=()=>close(true);
 for(const [id,b] of Object.entries(tabMap))b.onclick=()=>{showTab(id);syncOpen();};
 document.addEventListener("pointerdown",e=>{if(settings.open&&!settings.contains(e.target)&&!layers.contains(e.target)&&!more.contains(e.target)&&!loopShortcut.contains(e.target))close();});
 settings.addEventListener("toggle",syncOpen);
 const synchronizeXray=()=>{xray.checked=get("xrayToggle").getAttribute("aria-pressed")==="true";};
 new MutationObserver(synchronizeXray).observe(get("xrayToggle"),{attributes:true,attributeFilter:["aria-pressed"]});
 synchronizeXray();
 const syncKeys=()=>{keys.checked=!viewer.classList.contains("hide-player-keys");};
 new MutationObserver(syncKeys).observe(viewer,{attributes:true,attributeFilter:["class"]});syncKeys();
 function selectProfile(next){
  if(!profileButtons.has(next)||profile===next)return false;
  const previous=profile;profile=next;viewer.dataset.profile=next;watchProfile.value=next;
  for(const [id,b] of profileButtons)b.setAttribute("aria-pressed",String(id===next));
  reviewStrip.hidden=next!=="review";move(next==="review"?reviewStrip:quickHome,...quick);
  onProfile(next,previous);return true;
 }
 for(const [id,b] of profileButtons)b.onclick=()=>{close();selectProfile(id);};
 const watchPanelActions=[get("chatHistoryToggle"),get("protocolToggle"),get("helpToggle"),get("shareMoment")];
 for(const b of watchPanelActions)b.addEventListener("click",()=>close());
 viewer.dataset.profile="match";showTab("settings");syncOpen();
 // Settings and controls keep native keyboard behavior. Global playback
 // shortcuts must not steal Tab/Space while the sheet has keyboard focus.
 let playerSignature="";
 return {selectProfile,close,openTab(next,groupId=null){if(!pageMap[next])return;opener=summary;showTab(next);settings.open=true;syncOpen();if(groupId&&reviewGroups.has(groupId)){const details=reviewGroups.get(groupId).parentElement;details.open=true;requestAnimationFrame(()=>details.scrollIntoView({block:"nearest"}));}},updatePlayers(rows,selected){
  const list=rows.filter(p=>p.visible),signature=JSON.stringify(list.map(p=>[p.slot,p.name,p.hotkey]));
  if(signature!==playerSignature){playerSignature=signature;playerPicker.replaceChildren(new Option("Auto follow","0"),...list.map(p=>new Option((p.hotkey!=null?p.hotkey+" · ":"")+p.name,String(p.slot))));}
  const value=String(selected||0);if(playerPicker.value!==value)playerPicker.value=list.some(p=>String(p.slot)===value)?value:"0";
 },get profile(){return profile;},handleKey(e){
  if(e.key==="Escape"&&settings.open){e.preventDefault();close(true);return true;}
  return settings.open&&(settings.contains(e.target)||e.target===layers||e.target===more)
    ||e.key==="Tab"&&profiles.contains(e.target)&&e.target.matches(":focus-visible");
 }};
}
