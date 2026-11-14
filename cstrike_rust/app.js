import { ReplayAudio } from "./replay-audio.js";
import {
  HudTimeline,
  eventIndex,
  latestEvent,
  drawClassicAim,
} from "./replay-hud.js";
const $ = (id) => document.getElementById(id),
  canvas = $("canvas"),
  ctx = canvas.getContext("2d");
const audio = new ReplayAudio((s) => {
  const toggle = $("soundToggle"),
    label = $("soundStatus");
  toggle.textContent = s.enabled ? "Sound on" : "Sound off";
  toggle.setAttribute("aria-pressed", String(s.enabled));
  label.textContent = s.events
    ? s.available.toLocaleString() +
      " catalogued effects · " +
      s.loaded +
      " loaded" +
      (s.failed ? " · " + s.failed + " missing" : "")
    : "No recorded effects";
  label.dataset.events = String(s.events);
  label.dataset.available = String(s.available);
  label.dataset.started = String(s.started);
  label.dataset.active = String(s.active);
});
const assetRoot =
  "https://raw.githubusercontent.com/hlds-run/goldsrc-builds/web-assets-v1/stock-assets/v1/";
let worker,
  generation = 0,
  meta,
  events = [],
  timeline = new HudTimeline(),
  clientIndex = new Map(),
  rosterSignature = "",
  feedSignature = "",
  playerSignature = "",
  hudMode = "broadcast",
  frame,
  polys = [],
  manualMap = false,
  selected = 0,
  time = 0,
  playing = false,
  speed = 1,
  pending = false,
  req = 0,
  drawnReq = 0,
  requestedTime = NaN,
  last = 0,
  timer;
let mapBytes,
  mapWad,
  mapSky,
  mapManifest,
  mapAsset,
  matchMapCrc = false,
  mode3d = false,
  chase = false,
  view3d,
  viewRequest = 0,
  preparing3d = false,
  modelLoading = false,
  drawing3d = false,
  drawScheduled = false;
function dispose3d() {
  try {
    view3d?.free();
  } catch {}
  view3d = null;
  delete $("view3d").dataset.renderedModels;
  delete $("view3d").dataset.replayFrameTime;
  delete $("view3d").dataset.viewAnimation;
  $("cameraInfo").textContent = "";
  modelLoading = false;
  const old = $("canvas3d");
  old.replaceWith(old.cloneNode(false));
}
function reset3d() {
  viewRequest++;
  mode3d = false;
  preparing3d = false;
  modelLoading = false;
  dispose3d();
  $("view3d").hidden = true;
  $("canvas").hidden = false;
  $("view2").setAttribute("aria-pressed", "true");
  $("view3").setAttribute("aria-pressed", "false");
  $("view3").disabled = true;
  $("chase").hidden = true;
  $("lighting").hidden = true;
  $("hudModeLabel").hidden = true;
  $("handLabel").hidden = true;
  $("classicPlayerLabel").hidden = true;
  $("viewer").dataset.hudMode = "broadcast";
  $("reset").textContent = "All players";
  $("noFrame").hidden = true;
  mapBytes = null;
  mapWad = null;
  mapSky = null;
  mapManifest = null;
  mapAsset = null;
  matchMapCrc = false;
}
function setMode3d(value) {
  mode3d = value;
  $("view3d").hidden = !value;
  $("canvas").hidden = value;
  $("view2").setAttribute("aria-pressed", String(!value));
  $("view3").setAttribute("aria-pressed", String(value));
  $("chase").hidden = !value;
  $("lighting").hidden = !value;
  $("hudModeLabel").hidden = !value;
  $("handLabel").hidden = !value;
  applyHudMode();
  $("reset").textContent = value ? "Auto follow" : "All players";
  draw();
}
function resize3d() {
  const c = $("canvas3d"),
    dpr = Math.min(1.5, devicePixelRatio || 1);
  const w = Math.min(1920, Math.max(1, Math.round(c.clientWidth * dpr)));
  const h = Math.min(1080, Math.max(1, Math.round(c.clientHeight * dpr)));
  if (c.width !== w) c.width = w;
  if (c.height !== h) c.height = h;
}
async function open3d() {
  if (!mapBytes || !meta || preparing3d) return;
  if (view3d) {
    setMode3d(true);
    return;
  }
  const token = ++viewRequest,
    gen = generation;
  preparing3d = true;
  $("view3").disabled = true;
  try {
    if (!navigator.gpu) throw Error("WebGPU is unavailable. Use 2D view.");
    status("Loading Rust 3D renderer and map textures…");
    const api = await import("./view3d.js");
    const wad =
      mapWad ||
      (/^maps\/[a-z0-9_-]+\.wad$/i.test(mapAsset?.wad || "")
        ? await api.fetchAsset(mapManifest, mapAsset.wad).catch(() => null)
        : null);
    if (token !== viewRequest || gen !== generation) return;
    mapWad = wad;
    const c = $("canvas3d");
    $("view3d").hidden = false;
    $("canvas").hidden = true;
    resize3d();
    let timeout;
    const creating = api.createView(
      c,
      meta.map,
      mapBytes,
      mapWad,
      frame?.lighting?.skyName || mapSky,
      mapManifest,
    );
    creating.then(
      (r) => {
        if (token !== viewRequest || gen !== generation)
          try {
            r.free();
          } catch {}
      },
      () => {},
    );
    let result;
    try {
      result = await Promise.race([
        creating,
        new Promise((_, reject) => {
          timeout = setTimeout(
            () =>
              reject(
                Error("3D renderer preparation timed out. Use 2D or retry."),
              ),
            45000,
          );
        }),
      ]);
    } finally {
      clearTimeout(timeout);
    }
    if (token !== viewRequest || gen !== generation) {
      return;
    }
    view3d = result;
    view3d.gamma(Number($("gamma3d").value), Number($("brightness3d").value));
    view3d.visibility(Number($("visibility3d").value));
    view3d.hand($("rightHand").value === "right");
    setMode3d(true);
    status(
      "3D ready · " +
        (matchMapCrc
          ? "BSP geometry CRC matches recording."
          : "Map revision not confirmed; dynamic brush transforms disabled."),
    );
  } catch (e) {
    if (token === viewRequest) {
      viewRequest++;
      preparing3d = false;
      dispose3d();
      setMode3d(false);
      $("view3").disabled = !mapBytes;
      status("3D unavailable: " + String(e.message || e));
    }
  } finally {
    if (token === viewRequest) {
      preparing3d = false;
      $("view3").disabled = !mapBytes;
    }
  }
}
function render3d() {
  if (!view3d || !mode3d || !frame || drawing3d) return;
  const chosen = selected
    ? frame.players?.find((p) => p.slot === selected)
    : frame.players?.[0];
  $("noFrame").hidden = !!chosen;
  if (!chosen) {
    drawClassicAim($("hudAim"), null, $("canvas3d"), frame.time, [], true);
    return;
  }
  drawing3d = true;
  try {
    resize3d();
    const count = view3d.render({ ...frame, matchMapCrc }, selected, chase);
    $("view3d").dataset.renderedModels = String(count);
    $("view3d").dataset.replayFrameTime = String(frame.time);
    $("view3d").dataset.viewAnimation = JSON.stringify(view3d.viewAnimation());
    drawClassicAim(
      $("hudAim"),
      chosen,
      $("canvas3d"),
      frame.time,
      clientIndex.get(chosen.slot) || [],
      chase || hudMode === "clean",
    );
    $("cameraInfo").textContent =
      (chase ? "Chase · " : "Follow · ") +
      chosen.name +
      " · " +
      count +
      " models";
  } catch (e) {
    setMode3d(false);
    status("3D rendering stopped: " + String(e.message || e));
    dispose3d();
  } finally {
    drawing3d = false;
  }
  if (view3d && !modelLoading && mode3d) {
    const instance = view3d;
    modelLoading = true;
    instance
      .loadModels(
        frame.players || [],
        frame.entities || [],
        () => view3d === instance,
      )
      .then((changed) => {
        if (view3d === instance && changed) schedule3d();
      })
      .finally(() => {
        if (view3d === instance) modelLoading = false;
      });
  }
}
function schedule3d() {
  if (drawScheduled) return;
  drawScheduled = true;
  requestAnimationFrame(() => {
    drawScheduled = false;
    render3d();
  });
}

function clock(t) {
  t = Math.max(0, Math.floor(t || 0));
  return (
    String(Math.floor(t / 60)).padStart(2, "0") +
    ":" +
    String(t % 60).padStart(2, "0")
  );
}
function status(s) {
  $("status").textContent = s;
}
function stop() {
  audio.stop(time);
  playing = false;
  $("play").textContent = "▶ Play";
}
function clear() {
  reset3d();
  stop();
  meta = null;
  frame = null;
  events = [];
  timeline = new HudTimeline();
  clientIndex = new Map();
  rosterSignature = feedSignature = playerSignature = "";
  audio.setEvents([]);
  audio.setCatalog(null);
  $("soundToggle").disabled = true;
  polys = [];
  selected = 0;
  pending = false;
  manualMap = false;
  $("markers").replaceChildren();
  $("rosterT").replaceChildren();
  $("rosterCT").replaceChildren();
  $("feed").replaceChildren();
  $("scoreT").textContent = $("scoreCT").textContent = "—";
  $("mapname").textContent = "NO MAP";
  $("clock").textContent = "00:00";
  $("roundClock").textContent = "ROUND —";
  $("empty").hidden = false;
  for (const id of ["seek", "play", "prev", "next", "prevRound", "nextRound"])
    $(id).disabled = true;
  draw();
}
function restart() {
  worker?.terminate();
  worker = new Worker("./worker.js", { type: "module" });
  worker.onmessage = ({ data: m }) => receive(m);
  worker.onerror = (e) => {
    status("Decoder error: " + e.message);
    clearTimeout(timer);
    $("progress").hidden = $("cancel").hidden = true;
  };
}
function decode(file) {
  if (!file) return;
  if (file.size > 128 * 1024 * 1024) {
    status("DEM exceeds the 128 MiB limit.");
    return;
  }
  const gen = ++generation;
  clear();
  restart();
  $("empty").textContent = "Decoding local demo…";
  $("progress").hidden = $("cancel").hidden = false;
  status("Reading " + file.name);
  clearTimeout(timer);
  timer = setTimeout(() => {
    if (gen === generation) {
      worker.terminate();
      clear();
      status("Decoding timed out. Try a smaller or different demo.");
      $("progress").hidden = $("cancel").hidden = true;
    }
  }, 90000);
  file
    .arrayBuffer()
    .then((bytes) => {
      if (gen !== generation) return;
      worker.postMessage({ kind: "load", bytes }, [bytes]);
    })
    .catch((e) => status(String(e)));
}
function receive(m) {
  if (m.kind === "progress") {
    status("Decoding " + m.meta.frames.toLocaleString() + " entity frames…");
    return;
  }
  if (m.kind === "error") {
    if (m.operation === "frame") pending = false;
    if (m.operation === "load") {
      clearTimeout(timer);
      $("progress").hidden = $("cancel").hidden = true;
      $("empty").textContent = "Unable to decode demo.";
    }
    status(m.message);
    return;
  }
  if (m.kind === "loaded") {
    clearTimeout(timer);
    $("progress").hidden = $("cancel").hidden = true;
    meta = m.meta;
    events = m.events.sort((a, b) => a.time - b.time);
    timeline = new HudTimeline(events);
    clientIndex = eventIndex(m.clientEvents || []);
    rosterSignature = feedSignature = playerSignature = "";
    $("prevRound").disabled = $("nextRound").disabled = !timeline.rounds.length;
    time = meta.start;
    audio.setEvents(m.sounds || [], time);
    $("soundToggle").disabled = false;
    for (const id of ["seek", "play", "prev", "next"]) $(id).disabled = false;
    $("seek").min = meta.start;
    $("seek").max = meta.end;
    $("seek").value = meta.start;
    $("mapname").textContent = meta.map;
    $("empty").hidden = true;
    status(
      meta.frames.toLocaleString() +
        " recorded entity frames · " +
        (meta.hltv ? "HLTV" : "POV"),
    );
    const f = document.createDocumentFragment();
    for (const e of events.filter((e) => e.kind === "death")) {
      const mark = document.createElement("span");
      mark.className = "marker";
      mark.style.left =
        (100 * (e.time - meta.start)) / (meta.end - meta.start) + "%";
      f.append(mark);
    }
    for (const e of timeline.rounds) {
      const mark = document.createElement("span");
      mark.className = "marker round-marker";
      mark.style.left =
        (100 * (e.time - meta.start)) / (meta.end - meta.start) + "%";
      mark.title = e.result + " · " + clock(e.time - meta.start);
      f.append(mark);
    }
    $("markers").replaceChildren(f);
    seek(meta.start);
    loadStock(meta.map, generation);
    return;
  }
  if (m.kind === "map") {
    polys = m.map.polygons;
    mapSky = m.map.sky;
    matchMapCrc = !!meta?.mapCrc && m.map.mapCrc === meta.mapCrc;
    $("view3").disabled = !mapBytes;
    draw();
    status(
      m.source === "stock"
        ? "Stock map loaded; exact historical revision not guaranteed."
        : "Local BSP loaded.",
    );
    return;
  }
  if (m.kind === "frame") {
    pending = false;
    if (m.request >= drawnReq) {
      drawnReq = m.request;
      const changed = !frame || frame.time !== m.frame.time;
      frame = changed ? m.frame : frame;
      if (changed) {
        updateHUD();
        updateAudioListener();
        draw();
      }
    }
    if (requestedTime !== time) request();
  }
}
async function loadStock(name, gen) {
  if (!/^[a-z0-9_-]+$/i.test(name)) return;
  try {
    const manifest = await fetch(assetRoot + "manifest.json").then((r) =>
      r.ok ? r.json() : Promise.reject(Error("catalog unavailable")),
    );
    if (gen !== generation) return;
    audio.setCatalog(manifest);
    const map = manifest.maps[name.toLowerCase()];
    if (!map || !/^maps\/[a-z0-9_-]+\.bsp$/i.test(map.bsp)) {
      if (gen === generation && !manualMap)
        status("Custom map: add the exact BSP for a map background.");
      return;
    }
    const bytes = await fetch(assetRoot + map.bsp).then((r) =>
      r.ok ? r.arrayBuffer() : Promise.reject(Error("map unavailable")),
    );
    const hash = Array.from(
      new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    )
      .map((v) => v.toString(16).padStart(2, "0"))
      .join("");
    if (hash !== map.sha256) throw Error("Map hash mismatch");
    if (gen !== generation || manualMap) return;
    mapBytes = bytes.slice(0);
    mapManifest = manifest;
    mapAsset = map;
    worker.postMessage({ kind: "map", bytes, source: "stock" }, [bytes]);
  } catch (e) {
    if (gen === generation && !manualMap)
      status("Map unavailable. Add a local BSP. " + e.message);
  }
}
function request() {
  if (!meta || pending) return;
  pending = true;
  requestedTime = time;
  worker.postMessage({ kind: "frame", time, request: ++req });
}
function seek(t, continuous = false) {
  if (!meta) return;
  time = Math.max(meta.start, Math.min(meta.end, t));
  if (!continuous) audio.stop(time);
  $("seek").value = time;
  $("time").textContent =
    clock(time - meta.start) + " / " + clock(meta.end - meta.start);
  $("clock").textContent = clock(time - meta.start);
  request();
}
function applyHudMode() {
  $("viewer").dataset.hudMode = mode3d ? hudMode : "broadcast";
  $("classicPlayerLabel").hidden = !mode3d || hudMode !== "classic";
  $("classicTarget").hidden = !mode3d || hudMode !== "classic";
}
function choosePlayer(slot) {
  selected = slot;
  updateAudioListener();
  updateHUD();
  draw();
}
function updateHUD() {
  if (!meta || !frame) return;
  const now = frame.time ?? time,
    players = frame.players || [];
  const {
    teams,
    scores,
    stats,
    health,
    accounts,
    fov,
    attrs,
    deaths,
    roundEnd,
  } = timeline.at(now);
  const setText = (id, text) => {
    text = String(text);
    if ($(id).textContent !== text) $(id).textContent = text;
  };
  setText("scoreT", scores.TERRORIST ?? "—");
  setText("scoreCT", scores.CT ?? "—");
  setText(
    "roundClock",
    roundEnd !== null ? "ROUND " + clock(roundEnd - now) : "ROUND —",
  );
  const visible = new Map();
  for (const p of players) {
    p.team = teams[p.slot] || "UNKNOWN";
    p.health = health[p.slot] ?? null;
    p.fov = fov[p.slot] ?? 90;
    p.account = accounts[p.slot] ?? null;
    p.flags = attrs[p.slot] ?? null;
    p.viewEvent = latestEvent(clientIndex, p.slot, now);
    visible.set(p.slot, p);
  }
  // An HLTV frame can omit dead/occluded entities, but the historical userinfo
  // still identifies roster members. Keep their row without fabricating a pose.
  const roster = new Map((frame.roster || []).map((p) => [p.slot, p]));
  for (const p of players) roster.set(p.slot, p);
  const rows = [...roster.values()]
    .map((p) => {
      const v = visible.get(p.slot);
      return {
        slot: p.slot,
        name: p.name,
        team: teams[p.slot] || "UNKNOWN",
        visible: !!v,
        health: health[p.slot] ?? null,
        account: accounts[p.slot] ?? null,
        flags: attrs[p.slot] ?? null,
        weapon: v?.weapon ?? null,
        kills: stats[p.slot]?.kills ?? null,
        deaths: stats[p.slot]?.deaths ?? null,
      };
    })
    .filter((p) => ["TERRORIST", "CT"].includes(p.team))
    .sort((a, b) => a.slot - b.slot);
  const signature = JSON.stringify([selected, rows]);
  if (signature !== rosterSignature) {
    rosterSignature = signature;
    for (const [team, id] of [
      ["TERRORIST", "rosterT"],
      ["CT", "rosterCT"],
    ]) {
      const root = $(id),
        existing = new Map(
          [...root.children].map((el) => [Number(el.dataset.slot), el]),
        );
      const keep = [];
      for (const p of rows.filter((p) => p.team === team)) {
        let b = existing.get(p.slot);
        if (!b) {
          b = document.createElement("button");
          b.dataset.slot = p.slot;
          for (const name of ["slot", "name", "stat", "detail"]) {
            const span = document.createElement("span");
            span.className = name;
            b.append(span);
          }
          b.onclick = () => choosePlayer(Number(b.dataset.slot));
        }
        b.className =
          "player" +
          (p.slot === selected ? " selected" : "") +
          (p.flags !== null && p.flags & 1 ? " absent" : "") +
          (!p.visible ? " not-recorded" : "");
        b.style.setProperty("--team", team === "CT" ? "var(--ct)" : "var(--t)");
        b.disabled = !p.visible;
        b.title = p.visible ? p.name : "Not recorded in this frame";
        const stat = p.kills !== null ? p.kills + "/" + p.deaths : "—";
        b.children[0].textContent = p.slot;
        b.children[1].textContent = p.name;
        b.children[2].textContent = stat;
        b.children[3].textContent =
          (p.health === null ? "HP —" : "HP " + p.health) +
          (p.account === null
            ? ""
            : " · $" + p.account.toLocaleString("en-US")) +
          (p.weapon
            ? " · " + p.weapon.replace(/^models\/p_/, "").replace(/\.mdl$/, "")
            : !p.visible
              ? " · not recorded"
              : "");
        if (p.flags !== null) {
          const badges = [
            p.flags & 2 ? "C4" : "",
            p.flags & 4 ? "VIP" : "",
            p.flags & 8 ? "KIT" : "",
            p.flags & 1 ? "DEAD" : "",
          ].filter(Boolean);
          if (badges.length)
            b.children[3].textContent += " · " + badges.join(" ");
        }
        b.style.setProperty(
          "--hp",
          p.health === null ? "0%" : Math.max(0, Math.min(100, p.health)) + "%",
        );
        keep.push(b);
      }
      // Move only changed nodes, preserving keyboard focus and the user's scroll.
      let cursor = root.firstChild;
      for (const b of keep) {
        if (b !== cursor) root.insertBefore(b, cursor);
        cursor = b.nextSibling;
      }
      const set = new Set(keep);
      for (const n of [...root.children]) if (!set.has(n)) n.remove();
    }
  }
  const options = rows.filter((p) => p.visible),
    optionSignature = JSON.stringify(options.map((p) => [p.slot, p.name]));
  if (optionSignature !== playerSignature) {
    playerSignature = optionSignature;
    const auto = document.createElement("option");
    auto.value = "0";
    auto.textContent = "Auto follow";
    $("classicPlayer").replaceChildren(
      auto,
      ...options.map((p) => {
        const o = document.createElement("option");
        o.value = p.slot;
        o.textContent = p.name;
        return o;
      }),
    );
  }
  $("classicPlayer").value = String(selected);
  const followed = selected ? visible.get(selected) : players[0];
  setText(
    "classicTarget",
    followed
      ? followed.name +
          (followed.health !== null ? " (" + followed.health + ")" : "")
      : "No recorded target",
  );
  const deathSignature = JSON.stringify(deaths);
  if (deathSignature !== feedSignature) {
    feedSignature = deathSignature;
    $("feed").replaceChildren(
      ...deaths.map((e) => {
        const el = document.createElement("div");
        el.className = "kill";
        const part = (text, team) => {
          const s = document.createElement("span");
          s.textContent = text;
          s.className = team === "CT" ? "ct" : team === "TERRORIST" ? "t" : "";
          return s;
        };
        const name = (slot) => roster.get(slot)?.name || "Player " + slot;
        el.append(
          part(
            e.killer ? e.killerName || name(e.killer) : "World",
            teams[e.killer],
          ),
        );
        const weapon = document.createElement("span");
        weapon.className = "death-weapon";
        weapon.textContent = " " + e.weapon + (e.headshot ? " · HS" : "") + " ";
        el.append(weapon);
        el.append(part(e.victimName || name(e.victim), teams[e.victim]));
        return el;
      }),
    );
  }
}
function draw() {
  if (mode3d) {
    schedule3d();
    return;
  }
  const ratio = Math.min(2, devicePixelRatio || 1),
    w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  if (
    canvas.width !== Math.round(w * ratio) ||
    canvas.height !== Math.round(h * ratio)
  ) {
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#0c111a";
  ctx.fillRect(0, 0, w, h);
  const players = frame?.players || [];
  let points = polys.length ? polys.flat() : players.map((p) => p.origin);
  if (!points.length) return;
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p[0]);
    maxX = Math.max(maxX, p[0]);
    minY = Math.min(minY, p[1]);
    maxY = Math.max(maxY, p[1]);
  }
  const scale = Math.min(
      (w * 0.82) / Math.max(500, maxX - minX),
      (h * 0.88) / Math.max(500, maxY - minY),
    ),
    cx = (maxX + minX) / 2,
    cy = (maxY + minY) / 2;
  const project = (p) => [
    w / 2 + (p[0] - cx) * scale,
    h / 2 - (p[1] - cy) * scale,
  ];
  if (polys.length) {
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = "#526476";
    ctx.fillStyle = "#263544";
    for (const poly of polys) {
      ctx.beginPath();
      poly.forEach((p, i) => {
        const [x, y] = project(p);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  for (const p of players) {
    const [x, y] = project(p.origin);
    const color =
      p.team === "CT"
        ? "#78b5e7"
        : p.team === "TERRORIST"
          ? "#edb45b"
          : "#b9c9d6";
    ctx.globalAlpha = selected && selected !== p.slot ? 0.48 : 1;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    const angle = ((p.angles?.[1] || 0) * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * 14, y - Math.sin(angle) * 14);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, selected === p.slot ? 7 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0c111a";
    ctx.font = "bold 8px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(p.slot), x, y);
    if (selected === p.slot) {
      ctx.fillStyle = "#fff";
      ctx.font = "12px system-ui";
      ctx.fillText(p.name, x, y - 14);
    }
  }
  ctx.globalAlpha = 1;
}
function updateAudioListener() {
  const p =
    (frame?.players || []).find((p) => p.slot === selected) ||
    (frame?.players || [])[0];
  const positions = new Map(
    [...(frame?.entities || []), ...(frame?.players || [])].map((e) => [
      e.slot,
      e.origin,
    ]),
  );
  audio.updateListener(p, positions);
}
function toggle() {
  if (!meta) return;
  if (playing) {
    stop();
    return;
  }
  playing = true;
  void audio.unlock();
  updateAudioListener();
  if (playing && time >= meta.end) seek(meta.start);
  $("play").textContent = playing ? "Ⅱ Pause" : "▶ Play";
  last = performance.now();
}
function tick(t) {
  if (playing && meta) {
    const dt = Math.min(0.25, (t - last) / 1000);
    const target = Math.min(meta.end, time + dt * speed);
    audio.schedule(Math.min(meta.end, target + 0.1 * speed), speed, time);
    seek(target, true);
    if (time >= meta.end) stop();
  }
  last = t;
  requestAnimationFrame(tick);
}
function jump(direction, round = false) {
  if (!meta) return;
  const kills = round ? timeline.rounds : timeline.deaths;
  const e =
    direction > 0
      ? kills.find((e) => e.time > time + 0.25)
      : kills.findLast((e) => e.time < time - 0.25);
  if (e) seek(e.time);
}
$("demo").onchange = (e) => decode(e.target.files[0]);
$("bsp").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (!meta) {
    status("Open a demo first.");
    return;
  }
  if (file.size > 64 * 1024 * 1024) {
    status("BSP exceeds 64 MiB.");
    return;
  }
  const oldManifest = mapManifest;
  reset3d();
  mapManifest = oldManifest;
  manualMap = true;
  const token = viewRequest,
    gen = generation;
  const bytes = await file.arrayBuffer();
  if (token !== viewRequest || gen !== generation) return;
  mapBytes = bytes.slice(0);
  worker.postMessage({ kind: "map", bytes, source: "local" }, [bytes]);
};
$("wad").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file || !mapBytes) return;
  if (file.size > 64 * 1024 * 1024) {
    status("WAD exceeds 64 MiB.");
    return;
  }
  const was3d = mode3d;
  const token = ++viewRequest,
    gen = generation;
  dispose3d();
  preparing3d = false;
  modelLoading = false;
  setMode3d(false);
  const bytes = await file.arrayBuffer();
  if (token !== viewRequest || gen !== generation) return;
  mapWad = bytes;
  $("view3").disabled = false;
  if (was3d) open3d();
  else status("Local WAD loaded.");
};
$("view2").onclick = () => {
  if (preparing3d) {
    viewRequest++;
    preparing3d = false;
    dispose3d();
    $("view3").disabled = !mapBytes;
  }
  setMode3d(false);
};
$("view3").onclick = open3d;
for (const id of ["gamma3d", "brightness3d", "visibility3d"])
  $(id).oninput = () => {
    view3d?.gamma(Number($("gamma3d").value), Number($("brightness3d").value));
    view3d?.visibility(Number($("visibility3d").value));
    schedule3d();
  };
$("chase").onclick = () => {
  chase = !chase;
  $("chase").setAttribute("aria-pressed", String(chase));
  schedule3d();
};
$("cancel").onclick = () => {
  ++generation;
  worker?.terminate();
  clearTimeout(timer);
  clear();
  $("progress").hidden = $("cancel").hidden = true;
  status("Decoding cancelled.");
  $("empty").textContent = "Open a demo to watch recorded players.";
};
$("play").onclick = toggle;
$("seek").oninput = (e) => seek(Number(e.target.value));
$("speed").onchange = (e) => {
  audio.stop(time);
  speed = Number(e.target.value);
};
$("soundToggle").onclick = () => audio.setEnabled(!audio.enabled, time);
$("soundVolume").oninput = (e) => audio.setVolume(Number(e.target.value));
$("prev").onclick = () => jump(-1);
$("next").onclick = () => jump(1);
$("prevRound").onclick = () => jump(-1, true);
$("nextRound").onclick = () => jump(1, true);
$("rightHand").onchange = (e) => {
  view3d?.hand(e.target.value === "right");
  draw();
};
$("hudMode").onchange = (e) => {
  hudMode = e.target.value;
  applyHudMode();
  draw();
};
$("classicPlayer").onchange = (e) => choosePlayer(Number(e.target.value));
$("lightingReset").onclick = () => {
  $("gamma3d").value = "2.2";
  $("brightness3d").value = "0";
  $("visibility3d").value = "0";
  $("gamma3d").oninput();
};
$("reset").onclick = () => {
  selected = 0;
  updateAudioListener();
  updateHUD();
  draw();
};
$("fullscreen").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : $("viewer").requestFullscreen?.();
document.addEventListener("keydown", (e) => {
  if (e.target.matches("input,select,button")) return;
  if (e.code === "Space") {
    e.preventDefault();
    toggle();
  }
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    seek(time + (e.key === "ArrowLeft" ? -5 : 5));
  }
  if (e.key.toLowerCase() === "r") {
    jump(1, true);
    return;
  }
  if (/^[1-9]$/.test(e.key)) {
    selected = Number(e.key);
    updateAudioListener();
    updateHUD();
    draw();
  }
  if (e.key === "Escape") {
    selected = 0;
    updateAudioListener();
    updateHUD();
    draw();
  }
});
new ResizeObserver(draw).observe(canvas);
new ResizeObserver(() => {
  if (mode3d) schedule3d();
}).observe($("view3d"));
document.addEventListener("dragover", (e) => {
  if (e.dataTransfer?.types.includes("Files")) e.preventDefault();
});
document.addEventListener("drop", (e) => {
  e.preventDefault();
  const f = e.dataTransfer?.files[0];
  if (f?.name.toLowerCase().endsWith(".dem")) decode(f);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && playing) stop();
});
restart();
requestAnimationFrame(tick);
