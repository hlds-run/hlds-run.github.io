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
  camera: '<rect x="3" y="6" width="14" height="12" rx="2"/><path d="m17 10 4-2v8l-4-2"/>',
  xray: '<path d="M2 12c3.5-5 7-7 10-7s6.5 2 10 7c-3.5 5-7 7-10 7s-6.5-2-10-7zM12 9a3 3 0 1 1 0 6 3 3 0 1 1 0-6zm-8 9 16-12"/>',
  target: '<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
  users: '<circle cx="9" cy="7" r="3"/><path d="M3 20v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v2"/>',
  fullscreen: '<path d="M9 3H3v6m12-6h6v6m0 6v6h-6M3 15v6h6"/>',
  exitFullscreen: '<path d="M3 9h6V3m12 6h-6V3m0 18v-6h6M9 21v-6H3"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M10 3h4l.7 2.7 2 .9 2.5-1.4 2.8 2.8-1.4 2.5.9 2L22 15l-2.7.7-.9 2 1.4 2.5-2.8 2.8-2.5-1.4-2 .9L10 22l-.7-2.7-2-.9-2.5 1.4L2 17l1.4-2.5-.9-2L2 9l2.7-.7.9-2L4.2 3.8 7 1l2.5 1.4z" transform="translate(2 2) scale(.83)"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>',
  sound: '<path d="M3 9v6h4l5 4V5L7 9zM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  mute: '<path d="M3 9v6h4l5 4V5L7 9zM16 9l6 6m0-6-6 6"/>',
  reset: '<path d="M3 11a9 9 0 1 1 2.9 6.6M3 4v7h7"/>',
  scoreboard: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 9v11m6-11v11M3 14h18"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 1 1 5 2.3c-1.4 1-2.1 1.4-2.1 3.2m0 3h.01"/>',
  skull: '<path d="M5 11a7 7 0 1 1 14 0c0 3-1.6 4.9-4 5.7V20H9v-3.3C6.6 15.9 5 14 5 11zM10 20v-2m4 2v-2"/><circle cx="9" cy="11" r="1.3" fill="currentColor"/><circle cx="15" cy="11" r="1.3" fill="currentColor"/>',
  heart: '<path d="M12 20 4.8 12.8A5.2 5.2 0 0 1 12 5.5a5.2 5.2 0 0 1 7.2 7.3z"/>',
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
    chase: ["camera", "Chase camera", "C"],
    xrayToggle: ["xray", "X-Ray", "X"],
    localResourcesToggle: ["map", "Local map resources"],
    reset: ["users", "All players", "Escape"],
    fullscreen: ["fullscreen", "Fullscreen", "F"],
    scoreboardToggle: ["scoreboard", "Scoreboard", "Tab"],
    trailsToggle: ["target", "Grenade trails", "G"],
    helpToggle: ["help", "Keyboard shortcuts", "?"],
    soundToggle: ["sound", "Sound on", "M"],
    lightingReset: ["reset", "Reset lighting"],
    cancel: ["close", "Cancel decoding"],
  };
  for (const [id, args] of Object.entries(controls)) setControl($(id), ...args);
  for (const [id, iconName, label] of [
    ["observerSettings", "settings", "Observer settings"],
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
  const settings = ["observerSettings","lighting","audioSettings"].map($).filter(Boolean);
  for (const panel of settings) panel.addEventListener("toggle", () => {
    if (panel.open) for (const other of settings) if (other !== panel) other.open = false;
  });
  document.addEventListener("pointerdown", (e) => {
    for (const panel of settings)
      if (panel.open && !panel.contains(e.target)) panel.open = false;
  });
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
export function renderFollowDetails(container, p, stats) {
  if (!p) { if (container.dataset.followSignature) container.replaceChildren(); delete container.dataset.followSignature; return; }
  const signature = JSON.stringify([p.slot,p.health,p.account,p.weapon,p.activeSource,p.flags,p.armor,p.helmet,p.clip,p.clipSource,p.ammo,p.ammoSource,p.inventory,p.reloading,stats?.kills,stats?.deaths,p.location,p.statusIcons,p.localVisual]);
  if (container.dataset.followSignature === signature) return;
  container.dataset.followSignature = signature;
  const hp = metric("Health", scalar(p.health), "follow-hp");
  hp.classList.add("hp");
  hp.prepend(symbol("heart"));
  const cash = metric("Money", Number.isFinite(p.account) ? "$" + p.account.toLocaleString("en-US") : "$—", "money");
  const kd = metric("Kills / deaths", scalar(stats?.kills) + " / " + scalar(stats?.deaths), "kd");
  const equip = textNode("", "follow-equipment");
  const items=weaponsAndGear(p);if(!items.length)equip.append(weaponGlyph(null));
  for (const [i,item] of items.entries())equip.append(weaponGlyph(item,i!==0));
  equip.title=(p.inventory?"Recorded local inventory":"Held weapon and recorded gear only")+(p.activeSource?" · Active weapon: recorded "+p.activeSource:"");
  const measured = [hp, cash, kd, equip];
  measured.push(metric("Armor", "Armor "+scalar(p.armor), "armor"));
  const ammo=metric("Ammo", scalar(p.clip) + " / " + scalar(p.ammo), "ammo");
  ammo.title=`Clip: ${p.clipSource?"recorded "+p.clipSource:"not recorded"} · Reserve: ${p.ammoSource?"recorded "+p.ammoSource:"not recorded"}`;
  ammo.dataset.clipSource=p.clipSource||"unavailable";ammo.dataset.reserveSource=p.ammoSource||"unavailable";measured.push(ammo);
  if(p.reloading===true){const reload=metric("Local weapon_data_t","Reloading","follow-status");reload.title="Recorded local reload state";measured.push(reload);}
  measured.push(metric("ADR", "ADR —", "armor"));
  if(p.location)measured.push(metric("Last recorded location",p.location,"follow-location"));
  // These values come from the original client HUD (or its recorded reset),
  // not from the observed player's entity model or inferred battery drain.
  const visual=p.localVisual;
  if(Number.isInteger(visual?.battery)&&visual.battery>=0&&visual.battery<=100){
    const battery=metric("Local flashlight battery",`Light ${visual.battery}%`,"follow-status");
    battery.title=visual.flashlight===true?"Recorded local flashlight on":visual.flashlight===false?"Recorded local flashlight off":"Recorded battery; on/off not recorded";
    battery.dataset.localVisual="flashlight";measured.push(battery);
  }
  if(visual?.nightVision===true){const nvg=metric("Recorded local night vision","NVG","follow-status");nvg.title="Recorded toggle; default tint and reconstructed light";nvg.dataset.localVisual="nightVision";measured.push(nvg);}
  if(Number.isInteger(visual?.trainPosition)&&visual.trainPosition>0){const train=metric("Recorded train HUD position",`Train ${visual.trainPosition}`,"follow-status");train.dataset.localVisual="train";measured.push(train);}

  for(const [name,icon] of Object.entries(p.statusIcons||{})){
    const chip=metric("Recorded status "+name,name.replace(/_/g," "),"follow-status");
    if(Array.isArray(icon.color)&&icon.color.length===3&&icon.color.every(Number.isInteger))chip.style.color="rgb("+icon.color.join(",")+")";
    chip.title="Recorded status icon"+(icon.status===2?" (flashing)":"");measured.push(chip);
  }
  container.replaceChildren(...measured);
}
export function appendKillWeapon(container, weapon, headshot) {
  container.append(weaponGlyph(weapon, true));
  if (headshot) {
    const s = symbol("target");
    s.classList.add("headshot");
    container.append(s, textNode("Headshot", "sr-only"));
    container.title = "Headshot";
  }
}
