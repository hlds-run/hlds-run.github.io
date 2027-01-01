import {adrText,adrTitle} from "./replay-fastcup-adr.js";
import {shortcutKey} from "./replay-shortcuts.js";
import {preciseClock} from "./replay-time.js";
// HUD controls: original small geometric symbols, accessible persistent names.
// Weapon/equipment glyphs: pinned Valve art in replay-weapon-icons.svg.
const SVG = "http://www.w3.org/2000/svg";
const shapes = {
  open: '<path d="M3 19V5h7l2 3h9v11z"/><path d="M7 14h10m-5-5v10" />',
  map: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15"/>',
  texture: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 12h18M12 3v18m-9-9 9 9m0-18 9 9"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  play: '<path fill="currentColor" stroke="none" d="M7 4.5a1 1 0 0 1 1.5-.86l13 7.5a1 1 0 0 1 0 1.72l-13 7.5A1 1 0 0 1 7 19.5z"/>',
  pause: '<rect x="6" y="4" width="4.5" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4.5" height="16" rx="1" fill="currentColor" stroke="none"/>',
  previousKill: '<path d="M5 5v14m14-14-10 7 10 7z"/>',
  nextKill: '<path d="M19 5v14M5 5l10 7-10 7z"/>',
  previousRound: '<path d="M3 5v14m11-12-7 5 7 5m7-10-7 5 7 5"/>',
  nextRound: '<path d="M21 5v14M3 7l7 5-7 5m7-10 7 5-7 5"/>',
  overview: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 7h3v5h7v5h-7v-2H7z" fill="currentColor" stroke="none"/><circle cx="17" cy="7" r="1"/>',
  cube: '<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>',
  photo: '<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
  camera: '<rect x="3" y="6" width="14" height="12" rx="2"/><path d="m17 10 4-2v8l-4-2"/>',
  xray: '<path d="M2 12c3.5-5 7-7 10-7s6.5 2 10 7c-3.5 5-7 7-10 7s-6.5-2-10-7zM12 9a3 3 0 1 1 0 6 3 3 0 1 1 0-6zm-8 9 16-12"/>',
  target: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
  users: '<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2"/>',
  fullscreen: '<path d="M9 3H3v6m12-6h6v6m0 6v6h-6M3 15v6h6"/>',
  exitFullscreen: '<path d="M3 9h6V3m12 6h-6V3m0 18v-6h6M9 21v-6H3"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  settings: '<circle cx="12" cy="12" r="3.25"/><path d="M10.29 4.59 L10.45 2.22 L13.55 2.22 L13.71 4.59 A7.6 7.6 0 0 1 16.03 5.55 L17.82 3.99 L20.01 6.18 L18.45 7.97 A7.6 7.6 0 0 1 19.41 10.29 L21.78 10.45 L21.78 13.55 L19.41 13.71 A7.6 7.6 0 0 1 18.45 16.03 L20.01 17.82 L17.82 20.01 L16.03 18.45 A7.6 7.6 0 0 1 13.71 19.41 L13.55 21.78 L10.45 21.78 L10.29 19.41 A7.6 7.6 0 0 1 7.97 18.45 L6.18 20.01 L3.99 17.82 L5.55 16.03 A7.6 7.6 0 0 1 4.59 13.71 L2.22 13.55 L2.22 10.45 L4.59 10.29 A7.6 7.6 0 0 1 5.55 7.97 L3.99 6.18 L6.18 3.99 L7.97 5.55 A7.6 7.6 0 0 1 10.29 4.59Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  sound: '<path d="M3 9v6h4l5 4V5L7 9zM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  mute: '<path d="M3 9v6h4l5 4V5L7 9zM16 9l6 6m0-6-6 6"/>',
  reset: '<path d="M3 11a9 9 0 1 1 2.9 6.6M3 4v7h7"/>',
  chat: '<path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M7 9h10M7 13h7"/>',
  scoreboard: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 9v11m6-11v11M3 14h18"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 1 1 5 2.3c-1.4 1-2.1 1.4-2.1 3.2m0 3h.01"/>',
  skull: '<path d="M5 11a7 7 0 1 1 14 0c0 3-1.6 4.9-4 5.7V20H9v-3.3C6.6 15.9 5 14 5 11zM10 20v-2m4 2v-2"/><circle cx="9" cy="11" r="1.3" fill="currentColor"/><circle cx="15" cy="11" r="1.3" fill="currentColor"/>',
  armorShield: '<path d="M12 2 21 6v6c0 5-4 8-9 10-5-2-9-5-9-10V6z"/><path d="M8 11h8m-4-4v8"/>',
  heart: '<path d="M12 20 4.8 12.8A5.2 5.2 0 0 1 12 5.5a5.2 5.2 0 0 1 7.2 7.3z"/>',
  // Original compact round-result pictograms. They use the team's chip color;
  // titles/aria labels preserve the reason even when a narrow rail hides art.
  roundExplosion: '<path d="m12 2 2.2 6.1L21 5l-3.1 6.8L23 14l-7 1.7L17 22l-5-4-5 4 1-6.3L1 14l5.1-2.2L3 5l6.8 3.1z"/>',
  roundDefuse: '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="m8 15 11-12M16 15 5 3M10.5 10 13.5 10"/>',
  roundTime: '<circle cx="12" cy="13" r="8"/><path d="M12 8v5l3 2M9 2h6m-3 0v3"/>',
  roundRescue: '<circle cx="7" cy="6" r="3"/><path d="M2 20v-3a5 5 0 0 1 10 0v3m2-7 3 3 5-6"/>',
  roundRescueFailed: '<circle cx="7" cy="6" r="3"/><path d="M2 20v-3a5 5 0 0 1 10 0v3m3-8 6 6m0-6-6 6"/>',
  roundVipEscape: '<circle cx="8" cy="5" r="3"/><path d="M3 20v-5a5 5 0 0 1 10 0v5m1-8h8m-3-3 3 3-3 3"/>',
  roundVipKilled: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v5m0 12v5M1 12h5m12 0h5"/>',
  roundEscape: '<path d="M2 3h12v18H2zM8 12h14m-4-4 4 4-4 4"/>',
  roundEscapeFailed: '<path d="M2 3h12v18H2zM17 9l5 6m0-6-5 6"/>',
  roundDraw: '<path d="M5 9h14M5 15h14"/>',
  roundUnknown: '<path d="M5 22V3h14l-3 4 3 4H5"/>',
  speed: '<path d="M4.1 19a10 10 0 1 1 15.8 0H4.1zm7.9-4 4-6"/><circle cx="12" cy="15" r="1.5" fill="currentColor"/>',
};
function symbol(name, cls = "ui-icon") {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("class", cls);
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.7");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.innerHTML = shapes[name];
  return svg;
}
const roundResultIcons={
  elimination:["skull","Elimination (all recorded opponents dead)"],
  "bomb-exploded":["roundExplosion","Bomb exploded"],
  "bomb-defused":["roundDefuse","Bomb defused"],
  "time-expired":["roundTime","Time expired (target saved)"],
  "hostages-rescued":["roundRescue","Hostages rescued"],
  "hostages-not-rescued":["roundRescueFailed","Hostages not rescued"],
  "vip-escaped":["roundVipEscape","VIP escaped"],
  "vip-killed":["roundVipKilled","VIP assassinated"],
  "terrorists-escaped":["roundEscape","Terrorists escaped"],
  "escape-prevented":["roundEscapeFailed","Escape prevented"],
  "escape-failed":["roundTime","Terrorists did not escape"],
  draw:["roundDraw","Round draw"],
  unknown:["roundUnknown","Win reason not recorded"]
};
export function roundOutcomeGlyph(reason){
  return symbol((roundResultIcons[reason]||roundResultIcons.unknown)[0],"round-outcome-icon");
}
export function roundOutcomeTitle(round){
  const who=round.result==="CT"?"Counter-Terrorists":round.result==="TERRORIST"?"Terrorists":round.result==="DRAW"?"Draw":round.result;
  const number=round.number==null?"Unscored round":"Round "+round.number;
  return round.result?number+" · "+who+" · "+(roundResultIcons[round.reason]||roundResultIcons.unknown)[1]:number+" · In progress or incomplete";
}
function textNode(label, cls) {
  const el = document.createElement("span");
  el.className = cls;
  el.textContent = label;
  return el;
}
export function setControl(element, name, label, keys = "") {
  if (!element) return;
  const signature = name + ":" + label + ":" + keys;
  if (element.dataset.controlSignature === signature) return;
  element.dataset.controlSignature = signature;
  element.classList.add("icon-control");
  element.setAttribute("aria-label", label);
  element.title = keys ? label + " · " + keys : label;
  if (keys) element.setAttribute("aria-keyshortcuts", keys);
  else element.removeAttribute("aria-keyshortcuts");
  element.replaceChildren(symbol(name), textNode(label, "sr-only"));
}
// Local recordings without match evidence (practice/KZ, for example) have a
// recorded POV clock, not a fictional competitive round or team score.
export function replayHeaderMode(meta,events=[]){
  if(!meta||meta.hltv!==false)return "match";
  if(events.some(e=>(e.kind==="score"&&["CT","TERRORIST"].includes(e.team)&&e.score>0)||(e.kind==="roundOutcome"&&["CT","TERRORIST"].includes(e.result))))return "match";
  const teams=new Set(events.filter(e=>e.kind==="team").map(e=>e.team));
  return teams.has("CT")&&teams.has("TERRORIST")?"match":"pov";
}
export function installReplayControls() {
  const $ = (id) => document.getElementById(id);
  const controls = {
    play: ["play", "Play", "Space"],
    prev: ["previousKill", "Previous kill", "Shift+N"],
    next: ["nextKill", "Next kill", "N"],
    prevRound: ["previousRound", "Previous round", "["],
    nextRound: ["nextRound", "Next round", "]"],
    chase: ["camera", "Cycle camera", "C"],
    photoToggle: ["photo", "Photo mode", "Shift+P"],
    freeCameraToggle: ["cube", "Free spectator camera", "O"],
    xrayToggle: ["xray", "X-Ray", "X"],
    localResourcesToggle: ["map", "Local map resources"],
    reset: ["users", "All players", "Escape"],
    fullscreen: ["fullscreen", "Fullscreen", "F"],
    scoreboardToggle: ["scoreboard", "Scoreboard", "Tab"],
    chatHistoryToggle: ["chat", "Recorded chat history", "Y"],
    trailsToggle: ["target", "Grenade trails", "G"],
    helpToggle: ["help", "Keyboard shortcuts", "?"],
    soundToggle: ["sound", "Sound on", "M"],
    lightingReset: ["reset", "Reset lighting"],
    cancel: ["close", "Cancel decoding"],
  };
  for (const [id, args] of Object.entries(controls)) setControl($(id), ...args);
  for (const [id, iconName, label] of [
    ["observerSettings", "settings", "Settings"],
    ["lighting", "sun", "Lighting settings"],
    ["audioSettings", "sound", "Sound effects"],
  ])
    setControl($(id)?.querySelector("summary"), iconName, label);
  for (const [id, name, label] of [
    ["demo", "open", "Open DEM demo"],
    ["bsp", "map", "Add BSP map"],
    ["wad", "texture", "Add WAD textures"],
  ]) {
    const input = $(id);
    const container = input?.closest("label");
    if (!container) continue;
    const caption = container.querySelector("span");
    caption?.replaceWith(symbol(name), textNode(label, "sr-only"));
    input.setAttribute("aria-label", label);
    container.title = label;
    container.classList.add("icon-control");
  }
  $("localResourcesToggle").addEventListener("click", () => {
    const panel = $("localMapResources");
    panel.hidden = !panel.hidden;
    $("localResourcesToggle").setAttribute("aria-expanded", String(!panel.hidden));
  });
  const viewer = $("viewer");
  const controlsEl = viewer.querySelector(".controls");
  const score = viewer.querySelector(".scoreline");
  function syncLayout() {
    // The full-size render surface extends behind these overlays.
    viewer.style.setProperty("--hud-controls", controlsEl.offsetHeight + "px");
    viewer.style.setProperty("--hud-score", score.offsetHeight + "px");
  }
  const observer = new ResizeObserver(syncLayout);
  observer.observe(controlsEl);
  observer.observe(score);
  document.addEventListener("fullscreenchange", () => {
    setControl($("fullscreen"), document.fullscreenElement ? "exitFullscreen" : "fullscreen",
      document.fullscreenElement ? "Exit fullscreen" : "Fullscreen", "F");
    syncLayout();
  });
  syncLayout();
}
const weaponNames = {
  ak47: "AK-47", m4a1: "M4A1", m4a1_silencer: "M4A1-S", awp: "AWP", galil: "Galil", galilar: "Galil AR",
  famas: "FAMAS", aug: "AUG", sg552: "SG 552", sg556: "SG 553", g3sg1: "G3SG1", sg550: "SG 550",
  scout: "Scout", ssg08: "SSG 08", m249: "M249", ump45: "UMP-45", p90: "P90", mac10: "MAC-10",
  mp5navy: "MP5", mp5: "MP5", usp: "USP", usp_silencer: "USP-S", deagle: "Desert Eagle",
  elite: "Dual Elites", glock18: "Glock-18", glock: "Glock", fiveseven: "Five-SeveN", p228: "P228",
  xm1014: "XM1014", m3: "M3", knife: "Knife", hegrenade: "HE Grenade", flashbang: "Flashbang",
  smokegrenade: "Smoke Grenade", c4: "C4", defuser: "Defuse kit", kevlar: "Kevlar", assaultsuit: "Kevlar + helmet",
  shield: "Shield", tmp: "TMP", world: "World", worldspawn: "World",
};
// Where the exact older model does not exist in CS2 the available weapon
// family glyph is representative, never substituted as recorded data.
const family = {
  galil: "galilar", sg552: "sg556", sg550: "scar20", scout: "ssg08",
  mp5navy: "mp5sd", mp5: "mp5sd", usp: "usp_silencer", glock18: "glock",
  p228: "p250", m3: "nova",
};
const available = new Set([
  "ak47","m4a1","m4a1_silencer","awp","galilar","famas","aug","sg556","g3sg1","scar20","ssg08","m249",
  "ump45","p90","mac10","mp5sd","usp_silencer","deagle","elite","glock","fiveseven","p250","nova","xm1014",
  "knife","knife_t","hegrenade","flashbang","defuser","assaultsuit","kevlar","c4","smokegrenade",
]);
function weaponKey(path) {
  const p = String(path ?? "").toLowerCase();
  return p.replace(/^models\/[pwv]_/, "").replace(/\.mdl$/, "").replace(/^weapon_/, "");
}
export function weaponGlyph(path, compact = false) {
  const key = weaponKey(path);
  const label = weaponNames[key] || key || "Weapon not recorded";
  const icon = family[key] || key;
  const el = textNode("", "weapon-glyph" + (compact ? " small" : ""));
  el.title = label + (family[key] ? " (weapon-family icon)" : "");
  el.setAttribute("aria-label", label);
  if (!available.has(icon)) {
    el.classList.add("weapon-text");
    el.textContent = key ? label : "—";
    return el;
  }
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  const use = document.createElementNS(SVG, "use");
  use.setAttribute("href", new URL("./replay-weapon-icons.svg#weapon-" + icon, import.meta.url).href);
  svg.append(use);
  el.append(svg, textNode(label, "sr-only"));
  return el;
}
function scalar(v) { return Number.isFinite(v) ? String(v) : "—"; }
function metric(label, value, cls) {
  const el = textNode(value, "metric " + cls);
  el.title = label + ": " + value;
  el.setAttribute("aria-label", label + " " + value);
  return el;
}
function gear(p, { armor = true } = {}) {
  const list = [];
  if (Number.isInteger(p.flags)) {
    if ((p.flags & 8) !== 0) list.push("defuser");
    if ((p.flags & 2) !== 0 && weaponKey(p.weapon) !== "c4") list.push("c4");
  }
  if (armor && Number.isFinite(p.armor) && p.armor > 0) list.push(p.helmet === true ? "assaultsuit" : "kevlar");
  // Only render explicit recorded inventory. Do not infer grenades or purchases.
  if (Array.isArray(p.inventory))
    for (const item of p.inventory) {
      const key = weaponKey(typeof item === "string" ? item : item?.name);
      if (["hegrenade", "flashbang", "smokegrenade", "c4"].includes(key)&&key!==weaponKey(p.weapon)&&!list.includes(key))list.push(key);
    }
  return list;
}
function weaponsAndGear(p) {
  const held=weaponKey(p.weapon),items=Array.isArray(p.inventory)?p.inventory.map(weaponKey):[];
  const result=[];if(held)result.push(held);
  const utility=new Set(["hegrenade","flashbang","smokegrenade","c4","knife"]);
  for(const item of items)if(!utility.has(item)&&!result.includes(item))result.push(item);
  for(const item of gear(p))if(!result.includes(item))result.push(item);
  return result;
}
export function renderPlayerDetails(container, p) {
  // A replay's flash alpha and combat/network metadata can change every
  // sample while the actual roster icons and metrics remain identical.
  // Cache only visible state, preserving exact displayed values.
  const signature=JSON.stringify([p.weapon,p.flags,p.health===0,p.activeSource,p.armor>0,p.helmet,p.inventory,Number(p.flashAlpha)>10,p.account,p.kills,p.deaths]);
  if(container.dataset.playerDetailSignature===signature)return;
  container.dataset.playerDetailSignature=signature;
  const equip = textNode("", "equipment");
  const dead = (Number.isInteger(p.flags) && (p.flags & 1) !== 0) || p.health === 0;
  if (dead) {
    equip.append(symbol("skull", "ui-icon dead-icon"), textNode("Dead", "sr-only"));
    equip.title = "Dead";
  } else {
    const items=weaponsAndGear(p);if(!items.length)equip.append(weaponGlyph(null,true));
    for (const item of items)equip.append(weaponGlyph(item,true));
    equip.title=(p.inventory?"Recorded inventory":"Held weapon and recorded gear only")+(p.activeSource?" · Active weapon: recorded "+p.activeSource:"");
  }
  if(Number(p.flashAlpha)>10){const blind=textNode("✦","flash-indicator");blind.title="Recorded flash blindness";blind.setAttribute("aria-label","Blinded");equip.append(blind);}
  const cash = metric("Money", Number.isFinite(p.account) ? "$" + p.account.toLocaleString("en-US") : "$—", "money");
  const kda = metric("Kills / deaths", scalar(p.kills) + " / " + scalar(p.deaths), "kd");
  container.replaceChildren(equip, cash, kda);
}
// Stock CS 1.6 ItemInfo max_clip values (upstream cs-client/weapons/info.rs).
// A held 3D model alone does not establish a magazine or its current contents.
const stockMagazineCapacity={1:13,3:10,5:7,7:30,8:30,10:30,11:20,12:25,13:30,14:35,15:25,16:12,17:20,18:10,19:30,20:100,21:8,22:30,23:30,24:20,26:7,27:30,28:30,30:50};
export function recordedMagazineBar(p){
  const max=stockMagazineCapacity[p?.weaponId];
  return p?.clipSource&&Number.isInteger(max)&&Number.isInteger(p.clip)&&p.clip>=0&&p.clip<=max?{value:p.clip,max}:null;
}
function followBar(name,known,max,css){
  const bar=textNode("","follow-bar "+css);
  const valid=Number.isFinite(known)&&Number.isFinite(max)&&max>0;
  bar.dataset.known=String(valid);
  if(valid){
    const fill=textNode("","follow-bar-fill");
    const percent=Math.max(0,Math.min(1,known/max))*100;
    fill.style.width=percent+"%";bar.append(fill);
    bar.setAttribute("role","meter");bar.setAttribute("aria-valuemin","0");bar.setAttribute("aria-valuemax",String(max));bar.setAttribute("aria-valuenow",String(Math.max(0,Math.min(max,known))));
    bar.setAttribute("aria-label",name);bar.title=name+": "+known+" / "+max;
  }else{
    bar.setAttribute("role","img");bar.setAttribute("aria-label",name+" unavailable");bar.title=name+" not recorded";
  }
  return bar;
}
function followGear(p){
  const held=weaponKey(p.weapon),items=[];
  // Defuser and C4 are explicit ScoreAttrib bits. The remaining items are
  // only known if the original client recorded an inventory bitmask.
  for(const item of gear(p,{armor:false}))if(item!==held&&!items.includes(item))items.push(item);
  if(Array.isArray(p.inventory))for(const item of p.inventory){
    const key=weaponKey(typeof item==="string"?item:item?.name);
    if(key&&key!==held&&!items.includes(key))items.push(key);
  }
  return items;
}
export function renderFollowDetails(container, p, stats) {
  // Keep the existing name node stable for app.js, screen readers and the
  // player-actions module. This module owns only its inner stats container.
  const name=container.querySelector("#observedName")||document.getElementById("observedName");
  if (!p) {
    if(container.dataset.followSignature)container.replaceChildren(...(name?[name]:[]));
    delete container.dataset.followSignature;delete container.dataset.team;return;
  }
  // The spectator card is for combat context, not client-only buy-zone or
  // flashlight battery indicators. The original packets remain in Inspector.
  const visual=p.localVisual,visibleStatusIcons=Object.entries(p.statusIcons||{}).filter(([key])=>!["buyzone","flashlight"].includes(key.toLowerCase().replace(/[^a-z]/g,"")));
  const signature=JSON.stringify([p.slot,p.team,p.pov,p.health,p.account,p.weapon,p.weaponId,p.activeSource,p.flags,p.armor,p.helmet,p.clip,p.clipSource,p.ammo,p.ammoSource,p.inventory,p.reloading,stats?.kills,stats?.deaths,p.adr,p.location,visibleStatusIcons,visual?.nightVision,visual?.trainPosition]);
  if(container.dataset.followSignature===signature)return;
  container.dataset.followSignature=signature;
  const team=p.team==="CT"?"CT":p.team==="TERRORIST"?"T":"UNKNOWN";
  container.dataset.team=team;
  const left=textNode("","follow-side follow-left"),right=textNode("","follow-side follow-right");
  if(name)left.append(name);

  const healthRow=textNode("","follow-health-row"),hp=metric("Health",scalar(p.health),"follow-hp hp");
  hp.prepend(symbol("heart"));
  const hpBar=followBar("Health (stock 100 HP scale)",p.health,100,"follow-health-bar");
  healthRow.append(hp,hpBar);left.append(healthRow);

  const statsRow=textNode("","follow-combat-row");
  const kd=metric("Kills / deaths","K "+scalar(stats?.kills)+"  D "+scalar(stats?.deaths),"kd");
  const armor=metric("Armor","Armor "+scalar(p.armor),"armor");
  // A generic vest/shield is only a field marker. Do not invent a helmet.
  armor.prepend(symbol("armorShield","ui-icon follow-armor-icon"));
  armor.title=Number.isFinite(p.armor)?"Recorded armor: "+p.armor+(p.helmet===true?" · helmet recorded":p.helmet===false?" · no helmet":" · helmet state not recorded"):"Armor not recorded";
  if(p.helmet===true)armor.append(weaponGlyph("assaultsuit",true));
  statsRow.append(kd,armor);if(p.adr){const a=metric("ADR","ADR "+adrText(p.adr),"follow-adr");a.title=adrTitle(p.adr);a.dataset.adrReports=String(p.adr.count);statsRow.append(a);}left.append(statsRow);

  const badge=textNode(team==="UNKNOWN"?(p.pov?"POV":"—"):team,"follow-team-badge");
  badge.title=team==="CT"?"Counter-Terrorists":team==="T"?"Terrorists":p.pov?"Recorded POV; team unavailable":"Team not recorded";
  badge.setAttribute("aria-label",badge.title);

  const ammoRow=textNode("","follow-ammo-row"),ammo=metric("Ammo","","ammo");
  ammo.append(textNode(scalar(p.clip),"follow-ammo-clip"),document.createTextNode(" / "),textNode(scalar(p.ammo),"follow-ammo-reserve"));
  ammo.title=`Clip: ${p.clipSource?"recorded "+p.clipSource:"not recorded"} · Reserve: ${p.ammoSource?"recorded "+p.ammoSource:"not recorded"}`;
  ammo.setAttribute("aria-label","Ammo "+scalar(p.clip)+" / "+scalar(p.ammo));
  ammo.dataset.clipSource=p.clipSource||"unavailable";ammo.dataset.reserveSource=p.ammoSource||"unavailable";
  const equip=textNode("","follow-equipment");
  equip.append(weaponGlyph(p.weapon));
  equip.title=(p.weapon?"Held weapon":"Held weapon not recorded")+(p.activeSource?" · Active weapon: recorded "+p.activeSource:"");
  ammoRow.append(ammo,equip);right.append(ammoRow);
  const clip=recordedMagazineBar(p);
  right.append(followBar("Magazine (stock CS 1.6 capacity)",clip?.value,clip?.max,"follow-ammo-bar"));

  const gearRow=textNode("","follow-gear-row"),items=textNode("","follow-gear-items");
  const knownInventory=Array.isArray(p.inventory),otherGear=followGear(p);
  items.dataset.inventory=knownInventory?"recorded":"partial";
  items.title=knownInventory?"Recorded inventory and gear":"Other inventory not recorded; only explicit gear shown";
  for(const item of otherGear)items.append(weaponGlyph(item,true));
  if(!knownInventory)items.append(textNode(otherGear.length?"…":"Gear —","follow-gear-unknown"));
  else if(!otherGear.length)items.append(textNode("No extra gear","follow-gear-unknown"));
  const cash=metric("Money",Number.isFinite(p.account)?"$"+p.account.toLocaleString("en-US"):"$—","money");
  gearRow.append(items,cash);right.append(gearRow);

  const measured=[];
  if(p.reloading===true){const reload=metric("Local weapon_data_t","Reloading","follow-status");reload.title="Recorded local reload state";measured.push(reload);}
  if(p.location)measured.push(metric("Last recorded location",p.location,"follow-location"));
  // Original client HUD fields, not guessed from the observed world model.
  if(visual?.nightVision===true){const nvg=metric("Recorded local night vision","NVG","follow-status");nvg.title="Recorded toggle; default tint and reconstructed light";nvg.dataset.localVisual="nightVision";measured.push(nvg);}
  if(Number.isInteger(visual?.trainPosition)&&visual.trainPosition>0){const train=metric("Recorded train HUD position",`Train ${visual.trainPosition}`,"follow-status");train.dataset.localVisual="train";measured.push(train);}
  for(const [key,icon] of visibleStatusIcons){
    const chip=metric("Recorded status "+key,key.replace(/_/g," "),"follow-status");
    if(Array.isArray(icon.color)&&icon.color.length===3&&icon.color.every(Number.isInteger))chip.style.color="rgb("+icon.color.join(",")+")";
    chip.title="Recorded status icon"+(icon.status===2?" (flashing)":"");measured.push(chip);
  }
  if(measured.length){const extra=textNode("","follow-extra");extra.append(...measured);container.replaceChildren(left,badge,right,extra);}
  else container.replaceChildren(left,badge,right);
}
export function appendKillWeapon(container, weapon, headshot) {
  container.append(weaponGlyph(weapon, true));
  if (headshot) {
    // Genuine Valve death-notice artwork, not the generic crosshair symbol.
    const s=document.createElementNS(SVG,"svg");
    s.setAttribute("class","ui-icon headshot");
    s.setAttribute("viewBox","0 0 32 32");
    s.setAttribute("aria-hidden","true");s.setAttribute("focusable","false");
    const use=document.createElementNS(SVG,"use");
    use.setAttribute("href",new URL("./replay-weapon-icons.svg#kill-headshot",import.meta.url).href);
    s.append(use);
    container.append(s, textNode("Headshot", "sr-only"));
    container.title = "Headshot";
  }
}

// One continuous scrollable rail contains the native accessible time range,
// event marks and exact visual playhead. Zoom/pan never seek playback.
export class TimelineZoom {
  constructor(viewport,content,info,label,resetButton,rail,input){
    Object.assign(this,{viewport,content,info,label,resetButton,rail,input,start:0,end:0,scale:1,lastTime:null,gesture:null});
    this.cursorTime=rail?.querySelector("#timelineCursorTime");this.hoverX=null;this.pointers=new Map();this.drag=null;this.touchPinch=null;this.touchGesture=false;this.suppressClickUntil=0;
    this.width=viewport.clientWidth||1;
    viewport.addEventListener("wheel",e=>this.wheel(e),{passive:false});
    // Safari on macOS exposes trackpad pinch as GestureEvent; Chromium
    // represents it as a ctrl+wheel stream handled by wheel().
    viewport.addEventListener("gesturestart",e=>{if(!this.active)return;e.preventDefault();if(!this.touchGesture)this.gesture={scale:this.scale,x:this.pointer(e)};},{passive:false});
    viewport.addEventListener("gesturechange",e=>{if(this.touchGesture){e.preventDefault();return;}if(!this.gesture)return;e.preventDefault();this.zoomAt(this.gesture.scale*e.scale,this.gesture.x);},{passive:false});
    viewport.addEventListener("gestureend",e=>{if(this.touchGesture){e.preventDefault();return;}if(!this.gesture)return;e.preventDefault();this.gesture=null;},{passive:false});
    viewport.addEventListener("dblclick",e=>{if(!e.target.closest("button,input"))this.reset();});
    viewport.addEventListener("keydown",e=>{
      if(e.target!==viewport||!this.active||e.isComposing||e.keyCode===229||e.ctrlKey||e.metaKey||e.altKey)return;
      const key=shortcutKey(e);
      if(["+","=","-","_","0"].includes(key)){
        e.preventDefault();e.stopPropagation();
        if(key==="0")this.reset();else this.zoomAt(this.scale*(key==="-"||key==="_"?1/1.5:1.5),this.viewport.clientWidth/2);
      }else if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
        e.preventDefault();e.stopPropagation();viewport.scrollLeft+=(e.key==="ArrowLeft"?-1:1)*viewport.clientWidth*.3;
      }
    });
    // The range remains keyboard/screen-reader accessible, but pointer
    // geometry uses the full rail rather than a browser-specific thumb offset.
    rail?.addEventListener("pointerdown",e=>this.pointerDown(e));
    rail?.addEventListener("pointermove",e=>{if(e.pointerType!=="touch"){this.hoverX=e.clientX;this.updateCursor();}this.pointerMove(e);});
    rail?.addEventListener("pointerleave",()=>{this.hoverX=null;this.updateCursor();});
    viewport.addEventListener("scroll",()=>this.updateCursor(),{passive:true});
    rail?.addEventListener("pointerup",e=>this.pointerEnd(e,false));
    rail?.addEventListener("pointercancel",e=>this.pointerEnd(e,true));
    rail?.addEventListener("lostpointercapture",e=>this.pointerEnd(e,true));
    rail?.addEventListener("click",e=>{
      if(e.isTrusted&&(e.detail>0||e.pointerType)&&performance.now()<this.suppressClickUntil){e.preventDefault();e.stopPropagation();}
    },true);
    resetButton.addEventListener("click",()=>this.reset());
    this.resizeObserver=new ResizeObserver(()=>{
      const w=viewport.clientWidth;if(!w||w===this.width)return;
      const fraction=(viewport.scrollLeft+this.width/2)/(this.width*this.scale);
      this.width=w;viewport.scrollLeft=fraction*w*this.scale-w/2;this.updateCursor();
    });
    this.resizeObserver.observe(viewport);
    this.update();
  }
  get active(){return this.end>this.start;}
  get maximum(){const camera=this.content.dataset.cameraTracks==="true";return Math.max(1,Math.min(camera?4096:256,(this.end-this.start)/(camera ? .20 : 5)));}
  pointer(e){const r=this.viewport.getBoundingClientRect();return Math.max(0,Math.min(r.width,Number.isFinite(e.clientX)?e.clientX-r.left:r.width/2));}
  updateCursor(){
    const label=this.cursorTime;if(!label||!this.active||!this.rail){if(label)label.hidden=true;return;}
    const rail=this.rail.getBoundingClientRect(),view=this.viewport.getBoundingClientRect();
    if(!rail.width||!view.width){label.hidden=true;return;}
    const hover=this.hoverX!==null&&this.hoverX>=view.left&&this.hoverX<=view.right;
    const x=hover?Math.max(0,Math.min(rail.width,this.hoverX-rail.left)):Math.max(0,Math.min(rail.width,((this.lastTime??this.start)-this.start)/(this.end-this.start)*rail.width));
    if(!hover&&(x+rail.left<view.left-1||x+rail.left>view.right+1)){label.hidden=true;return;}
    const t=hover?this.start+(this.end-this.start)*x/rail.width:(this.lastTime??this.start);
    const text=preciseClock(t-this.start);
    if(label.textContent!==text)label.textContent=text;
    label.hidden=false;
    const half=label.offsetWidth/2+2,lo=Math.max(half,view.left-rail.left+half),hi=Math.min(rail.width-half,view.right-rail.left-half);
    label.style.left=Math.max(lo,Math.min(hi,x))+"px";
  }
  seekAt(clientX){
    if(!this.active||!this.rail||!this.input||this.input.disabled)return;
    const rect=this.rail.getBoundingClientRect();if(!rect.width)return;
    const fraction=Math.max(0,Math.min(1,(clientX-rect.left)/rect.width));
    const target=this.start+(this.end-this.start)*fraction;
    if(Number(this.input.value)===target)return;
    this.input.value=String(target);
    this.input.dispatchEvent(new Event("input",{bubbles:true}));
  }
  touchPair(){
    const pair=[...this.pointers.values()].filter(p=>p.touch).slice(0,2);
    if(pair.length!==2)return null;
    const [a,b]=pair,rect=this.viewport.getBoundingClientRect();
    return {distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)*.5-rect.left};
  }
  pointerDown(e){
    if(!this.active||!this.input||this.input.disabled||e.button!==0&&e.pointerType!=="touch")return;
    if(e.pointerType!=="touch"&&this.pointers.size)return;
    e.preventDefault();
    const touch=e.pointerType==="touch",p={x:e.clientX,y:e.clientY,touch};
    this.pointers.set(e.pointerId,p);
    try{this.rail.setPointerCapture(e.pointerId);}catch{}
    const pair=this.touchPair();
    if(pair){
      this.touchGesture=true;this.drag=null;this.gesture=null;
      const w=this.viewport.clientWidth||1;
      this.touchPinch={distance:pair.distance,scale:this.scale,anchor:(this.viewport.scrollLeft+pair.x)/(w*this.scale)};
      this.rail.dataset.dragging="false";return;
    }
    if(this.touchGesture)return;
    // Mobile hit-test adjustment may retarget a tap to a nearby bomb button
    // even when the actual touch coordinates are on a different round. Use
    // the precise rail position for the plant shortcut and time projection.
    const bomb=this.rail.ownerDocument.elementFromPoint(e.clientX,e.clientY)?.closest?.("button.timeline-bomb-phase,button.timeline-objective-action,button.timeline-technique-marker")||null;
    this.drag={id:e.pointerId,x:e.clientX,y:e.clientY,bomb,moved:false,touch};
    this.rail.dataset.dragging="true";
    this.input.focus({preventScroll:true});
    // A touch tap is committed on release so a second finger can start
    // pinch/pan without changing the playback clock. Bomb click retains the
    // exact planted timestamp; dragging over it instead scrubs normally.
    if(!touch&&!bomb)this.seekAt(e.clientX);
  }
  pointerMove(e){
    const p=this.pointers.get(e.pointerId);if(!p)return;
    p.x=e.clientX;p.y=e.clientY;
    if(this.touchGesture){
      const pair=this.touchPair(),pinch=this.touchPinch,w=this.viewport.clientWidth;
      if(pair&&pinch&&w){
        this.scale=Math.max(1,Math.min(this.maximum,pinch.scale*pair.distance/pinch.distance));
        if(this.scale<1.005)this.scale=1;
        this.update();this.viewport.scrollLeft=pinch.anchor*w*this.scale-pair.x;
      }
      return;
    }
    const drag=this.drag;if(!drag||drag.id!==e.pointerId)return;
    if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
    drag.moved=true;this.seekAt(e.clientX);
  }
  pointerEnd(e,cancelled){
    if(!this.pointers.has(e.pointerId))return;
    this.pointers.delete(e.pointerId);
    this.suppressClickUntil=performance.now()+500;
    if(this.touchGesture){
      if(this.pointers.size<2)this.touchPinch=null;
      if(!this.pointers.size)this.touchGesture=false;
      return;
    }
    const drag=this.drag;
    if(!drag||drag.id!==e.pointerId)return;
    this.drag=null;this.rail.dataset.dragging="false";
    if(cancelled||drag.previewOnly&&!drag.moved)return;
    if(!drag.moved&&drag.bomb){drag.bomb.click();return;}
    this.seekAt(e.clientX);
  }
  update(){
    this.content.style.width=(100*this.scale)+"%";
    this.viewport.dataset.zoom=this.scale.toFixed(3);
    this.info.hidden=this.scale<=1.00001;
    const visible=(this.end-this.start)/this.scale;
    this.label.textContent=this.scale.toFixed(this.scale<10?1:0)+"× · "+(visible>=60?Math.floor(visible/60)+"m "+Math.round(visible%60)+"s":visible.toFixed(1)+"s")+" visible";
  }
  setBounds(start,end,preserve=false){
    const w=this.viewport.clientWidth||this.width||1,oldDuration=this.end-this.start;
    const centre=this.start+oldDuration*(this.viewport.scrollLeft+w/2)/(w*this.scale),visible=oldDuration/this.scale;
    this.start=start;this.end=end;this.lastTime=null;this.hoverX=null;
    if(this.rail){this.rail.dataset.active=String(this.active);if(!this.active)this.rail.style.setProperty("--timeline-position","0%");}
    this.scale=preserve&&this.scale>1&&visible>0?Math.max(1,Math.min(this.maximum,(end-start)/visible)):1;
    this.update();
    this.viewport.scrollLeft=this.scale>1&&end>start?(centre-start)/(end-start)*w*this.scale-w/2:0;this.updateCursor();
  }
  zoomAt(scale,x){
    if(!this.active||!Number.isFinite(scale))return;
    const w=this.viewport.clientWidth;if(!w)return;
    const hasGutter=this.content.dataset.cameraTracks==="true"&&this.rail;
    const screenX=this.viewport.getBoundingClientRect().left+x;
    const oldRail=hasGutter?this.rail.getBoundingClientRect():null;
    const anchor=oldRail&&oldRail.width?Math.max(0,Math.min(1,(screenX-oldRail.left)/oldRail.width)):(this.viewport.scrollLeft+x)/(w*this.scale);
    this.scale=Math.max(1,Math.min(this.maximum,scale));
    if(this.scale<1.005)this.scale=1;
    this.update();
    if(oldRail){const nextRail=this.rail.getBoundingClientRect();this.viewport.scrollLeft+=nextRail.left+anchor*nextRail.width-screenX;}
    else this.viewport.scrollLeft=anchor*w*this.scale-x;
    this.updateCursor();
  }
  wheel(e){
    if(!this.active)return;
    const w=this.viewport.clientWidth||1,unit=e.deltaMode===1?16:e.deltaMode===2?w:1;
    const dx=e.deltaX*unit,dy=e.deltaY*unit;
    if(!dx&&!dy)return;
    e.preventDefault();
    // Two-finger horizontal swipes and Shift+wheel pan the enlarged timeline.
    // Ctrl+wheel is Chromium's trackpad pinch; ordinary vertical wheel zooms.
    if(!e.ctrlKey&&(e.shiftKey||Math.abs(dx)>Math.abs(dy))){
      this.viewport.scrollLeft+=e.shiftKey?(dx||dy):dx;return;
    }
    this.zoomAt(this.scale*Math.exp(Math.max(-2,Math.min(2,-dy*.0035))),this.pointer(e));
  }
  reset(){this.scale=1;this.update();this.viewport.scrollLeft=0;this.updateCursor();}
  playhead(time,continuous=false){
    if(this.rail&&this.active){
      const fraction=Math.max(0,Math.min(1,(time-this.start)/(this.end-this.start)));
      this.rail.style.setProperty("--timeline-position",fraction*100+"%");
    }
    if(!this.active||this.scale<=1){this.lastTime=time;this.updateCursor();return;}
    const v=this.viewport,w=v.clientWidth;if(!w)return;
    const x=t=>(t-this.start)/(this.end-this.start)*w*this.scale;
    const previous=this.lastTime==null?null:x(this.lastTime),pos=x(time),left=v.scrollLeft,right=left+w;
    this.lastTime=time;
    // Explicit seeks reveal the requested frame. During playback only
    // follow a playhead already in view, allowing users to inspect elsewhere.
    if((!continuous||previous!=null&&previous>=left-1&&previous<=right+1)&&(pos<left||pos>right))
      v.scrollLeft=pos-w*(continuous?.2:.5);
    this.updateCursor();
  }
}

export function createRoundPreview({rail,viewport,popup,zoom,formatTime,onSeek}){
  let rounds=[],summary=null,selected=-1,hideTimer,touchTimer,hoverTimer,pinned=false,anchorX=0,hoverAnchor=null;
  const HOVER_DWELL_MS=600,HOVER_SLOP=4;
  const cancelTouch=()=>{clearTimeout(touchTimer);touchTimer=null;};
  const cancelHover=()=>{clearTimeout(hoverTimer);hoverTimer=null;hoverAnchor=null;};
  const hide=()=>{clearTimeout(hideTimer);cancelTouch();cancelHover();popup.hidden=true;selected=-1;pinned=false;};
  const laterHide=()=>{clearTimeout(hideTimer);if(!pinned)hideTimer=setTimeout(hide,180);};
  const teamClass=team=>team==="CT"?"ct":team==="TERRORIST"?"t":"";
  function place(x){
    if(popup.hidden)return;
    const rr=rail.getBoundingClientRect(),width=innerWidth,height=innerHeight,viewer=rail.closest("#viewer").getBoundingClientRect();
    const minTop=Math.max(8,viewer.top+8),maxBottom=Math.min(height-8,viewer.bottom-8);
    const above=rr.top-minTop-8,below=maxBottom-rr.bottom-8,preferAbove=above>=140||above>=below;
    popup.style.maxHeight=Math.max(90,Math.min(380,preferAbove?above:below))+"px";
    const p=popup.getBoundingClientRect();
    const left=Math.max(8,Math.min(width-p.width-8,x-p.width/2));
    const top=preferAbove?Math.max(minTop,rr.top-p.height-8):Math.max(minTop,Math.min(maxBottom-p.height,rr.bottom+8));
    popup.style.left=left+"px";popup.style.top=top+"px";
  }
  function show(index,x){
    if(index<0||!summary){hide();return;}
    clearTimeout(hideTimer);anchorX=x;
    if(selected!==index){
      const data=summary(rounds[index],index===0),r=data.round;
      const header=document.createElement("div");header.className="round-preview-heading";
      const title=textNode(r.number==null?"Unscored round":"Round "+r.number,"round-preview-title");
      const start=textNode(formatTime(r.start),"round-preview-time");start.title="Round start";
      const score=document.createElement("span");score.className="round-preview-score";score.title="Recorded score at round start";
      score.append(textNode(data.scores.ct??"—","ct"),textNode(":",""),textNode(data.scores.t??"—","t"));
      header.append(start,title,score);
      const body=document.createElement("div");body.className="round-preview-events";
      const part=(name,team)=>textNode(name,"round-preview-name "+teamClass(team));
      for(const row of data.rows){
        const el=document.createElement("button");el.type="button";el.className="round-preview-event";el.dataset.kind=row.kind;el.dataset.time=String(row.time);
        el.title="Jump to "+formatTime(row.time);el.addEventListener("click",()=>{hide();onSeek(row.time);});
        const t=textNode(formatTime(row.time),"round-preview-event-time");
        if(row.kind==="kill"){
          const weapon=document.createElement("span");weapon.className="round-preview-weapon death-weapon";
          appendKillWeapon(weapon,row.weapon,row.headshot);
          el.append(part(row.killerName,row.killerTeam),weapon,part(row.victimName,row.victimTeam),t);
          el.setAttribute("aria-label",row.killerName+" "+(row.weapon||"")+" "+row.victimName+(row.headshot?" headshot":"")+" at "+formatTime(row.time));
        }else{
          const icon=row.kind==="defused"||row.kind==="defuse-attempt"?weaponGlyph("defuser",true):row.kind==="exploded"?roundOutcomeGlyph("bomb-exploded"):weaponGlyph("c4",true);
          const desc=document.createElement("span");desc.className="round-preview-objective";
          desc.append(textNode(row.label,"round-preview-label"));
          if(row.actor)desc.append(part(row.actor.name,row.actor.team));
          el.append(icon,desc,t);
          el.setAttribute("aria-label",row.label+(row.actor?" · "+row.actor.name:"")+" at "+formatTime(row.time));
        }
        body.append(el);
      }
      if(!data.rows.length)body.append(textNode("No recorded kills or bomb events in this round.","round-preview-empty"));
      const footer=document.createElement("div");footer.className="round-preview-footer";
      if(r.result){
        footer.append(roundOutcomeGlyph(r.reason),textNode(r.result==="CT"?"CT win":r.result==="TERRORIST"?"T win":"Draw",teamClass(r.result)),textNode((roundResultIcons[r.reason]||roundResultIcons.unknown)[1],"round-preview-reason"));
      }else footer.append(textNode("In progress or incomplete","round-preview-reason"));
      popup.replaceChildren(header,body,footer);selected=index;popup.dataset.round=r.number??"unscored";
    }
    popup.hidden=false;place(x);
  }
  function indexAt(x){
    const rect=rail.getBoundingClientRect();
    if(!zoom.active||!rect.width||x<rect.left||x>rect.right)return -1;
    const time=zoom.start+(zoom.end-zoom.start)*(x-rect.left)/rect.width;
    return rounds.findIndex((r,i)=>time>=r.start&&(time<r.end||i===rounds.length-1&&time<=r.end));
  }
  function hover(e){
    if(e.pointerType==="touch"){
      if(zoom.drag?.moved||zoom.touchGesture){hide();}
      return;
    }
    if(e.buttons||zoom.drag||zoom.gesture||e.target.closest?.(".review-loop-grip,.review-loop-edge,.timeline-technique-marker")){hide();return;}
    clearTimeout(hideTimer);
    const x=e.clientX,y=e.clientY,index=indexAt(x);
    if(index<0||!summary){hide();return;}
    // Ignore tiny hand tremors but reset the dwell on meaningful movement,
    // even within a single round. Do not query or build event rows until
    // the pointer settles. The millisecond cursor is independent.
    if(hoverAnchor&&hoverAnchor.index===index&&Math.hypot(x-hoverAnchor.x,y-hoverAnchor.y)<=HOVER_SLOP)return;
    hide();hoverAnchor={x,y,index};
    const anchor=hoverAnchor;
    hoverTimer=setTimeout(()=>{
      hoverTimer=null;
      if(hoverAnchor!==anchor||zoom.drag||zoom.touchGesture||zoom.gesture||indexAt(x)!==index)return;
      show(index,x);
    },HOVER_DWELL_MS);
  }
  rail.addEventListener("pointerenter",hover);
  rail.addEventListener("pointermove",hover);
  rail.addEventListener("pointerleave",()=>{cancelHover();laterHide();});
  rail.addEventListener("contextmenu",e=>{if(pinned)e.preventDefault();});
  rail.addEventListener("pointerdown",e=>{
    cancelTouch();hide();
    if(e.pointerType!=="touch"||zoom.touchGesture||!zoom.drag||e.target.closest?.(".timeline-technique-marker"))return;
    const x=e.clientX,id=e.pointerId,index=indexAt(x);
    touchTimer=setTimeout(()=>{
      if(index<0||zoom.touchGesture||zoom.drag?.id!==id||zoom.drag.moved)return;
      zoom.drag.previewOnly=true;pinned=true;show(index,x);
    },500);
  });
  for(const name of ["pointerup","pointercancel","lostpointercapture"])rail.addEventListener(name,cancelTouch);
  popup.addEventListener("pointerenter",()=>clearTimeout(hideTimer));
  popup.addEventListener("pointerleave",laterHide);
  document.addEventListener("pointerdown",e=>{if(!rail.contains(e.target)&&!popup.contains(e.target))hide();},true);
  document.addEventListener("keydown",e=>{if(e.key==="Escape"||e.key==="Tab")hide();},true);
  viewport.addEventListener("wheel",hide,{passive:true});
  for(const name of ["gesturestart","gesturechange","gestureend"])viewport.addEventListener(name,hide,{passive:true});
  viewport.addEventListener("scroll",hide,{passive:true});
  window.addEventListener("resize",()=>{cancelHover();if(!popup.hidden)place(anchorX);});
  window.addEventListener("blur",hide);
  // Keyboard users can focus a timeline marker with the normal Tab flow,
  // or focus the rail's native range at its actual current playback time.
  viewport.addEventListener("focusin",e=>{
    if(e.target!==viewport&&e.target!==zoom.input&&!e.target.closest("button"))return;
    if(zoom.drag)return;
    const rect=rail.getBoundingClientRect(),t=Number(zoom.input.value);
    const x=rect.left+rect.width*(t-zoom.start)/Math.max(.001,zoom.end-zoom.start);
    if(e.target.matches(":focus-visible"))show(indexAt(x),Math.max(8,Math.min(innerWidth-8,x)));
  });
  viewport.addEventListener("focusout",laterHide);
  return {set(next,get){hide();rounds=next;summary=get;},hide};
}
