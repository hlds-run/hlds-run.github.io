const $ = (id) => document.getElementById(id),
  canvas = $("canvas"),
  ctx = canvas.getContext("2d");
const assetRoot =
  "https://raw.githubusercontent.com/hlds-run/goldsrc-builds/web-assets-v1/stock-assets/v1/";
let worker,
  generation = 0,
  meta,
  events = [],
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
      mapSky,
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
  if (!chosen) return;
  drawing3d = true;
  try {
    resize3d();
    const count = view3d.render({ ...frame, matchMapCrc }, selected, chase);
    $("view3d").dataset.renderedModels = String(count);
    $("view3d").dataset.replayFrameTime = String(frame.time);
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
  playing = false;
  $("play").textContent = "▶ Play";
}
function clear() {
  reset3d();
  stop();
  meta = null;
  frame = null;
  events = [];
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
  for (const id of ["seek", "play", "prev", "next"]) $(id).disabled = true;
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
    time = meta.start;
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
function seek(t) {
  if (!meta) return;
  time = Math.max(meta.start, Math.min(meta.end, t));
  $("seek").value = time;
  $("time").textContent =
    clock(time - meta.start) + " / " + clock(meta.end - meta.start);
  $("clock").textContent = clock(time - meta.start);
  request();
}
function updateHUD() {
  if (!meta || !frame) return;
  const now = frame.time ?? time,
    players = frame.players || [],
    teams = {},
    scores = {},
    stats = {},
    health = {},
    accounts = {},
    fov = {},
    attrs = {},
    deaths = [];
  let roundEnd = null;
  for (const e of events) {
    if (e.time > now) break;
    if (e.kind === "team") teams[e.slot] = e.team;
    else if (e.kind === "score") scores[e.team] = e.score;
    else if (e.kind === "playerScore") stats[e.slot] = e;
    else if (e.kind === "health") {
      if (e.slot === 0) {
        for (let i = 1; i <= 32; i++) health[i] = e.health;
      } else health[e.slot] = e.health;
    } else if (e.kind === "fov") {
      if (e.slot === 0) {
        for (let i = 1; i <= 32; i++) fov[i] = e.fov;
      } else fov[e.slot] = e.fov;
    } else if (e.kind === "account") accounts[e.slot] = e.money;
    else if (e.kind === "attributes") attrs[e.slot] = e.flags;
    else if (e.kind === "roundTime" && e.seconds >= 0)
      roundEnd = e.time + e.seconds;
    else if (e.kind === "death" && now - e.time < 6) deaths.push(e);
  }
  $("scoreT").textContent = scores.TERRORIST ?? "—";
  $("scoreCT").textContent = scores.CT ?? "—";
  $("roundClock").textContent =
    roundEnd !== null ? "ROUND " + clock(roundEnd - now) : "ROUND —";
  const group = { TERRORIST: [], CT: [] };
  for (const p of players) {
    const team = teams[p.slot];
    p.team = team || "UNKNOWN";
    p.health = health[p.slot] ?? null;
    p.fov = fov[p.slot] ?? 90;
    p.account = accounts[p.slot] ?? null;
    p.flags = attrs[p.slot] ?? null;
    if (team === "TERRORIST" || team === "CT") group[team].push(p);
  }
  for (const [team, id] of [
    ["TERRORIST", "rosterT"],
    ["CT", "rosterCT"],
  ]) {
    const rows = group[team].map((p) => {
      const b = document.createElement("button");
      b.className = "player" + (p.slot === selected ? " selected" : "");
      b.style.setProperty("--team", team === "CT" ? "var(--ct)" : "var(--t)");
      b.dataset.slot = p.slot;
      const a = document.createElement("span");
      a.className = "slot";
      a.textContent = p.slot;
      const n = document.createElement("span");
      n.className = "name";
      n.textContent = p.name;
      const s = document.createElement("span");
      s.className = "stat";
      s.textContent = stats[p.slot]
        ? stats[p.slot].kills + "/" + stats[p.slot].deaths
        : "—";
      b.append(a, n, s);
      const detail = document.createElement("span");
      detail.className = "detail";
      detail.textContent =
        (p.health === null ? "HP —" : "HP " + p.health) +
        (p.account === null ? "" : " · $" + p.account.toLocaleString("en-US")) +
        (p.weapon
          ? " · " + p.weapon.replace(/^models\/p_/, "").replace(/\.mdl$/, "")
          : "");
      if (p.health !== null)
        b.style.setProperty("--hp", Math.max(0, Math.min(100, p.health)) + "%");
      if (p.flags !== null && p.flags & 1) b.classList.add("absent");
      b.append(detail);
      b.onclick = () => {
        selected = p.slot;
        updateHUD();
        draw();
      };
      return b;
    });
    $(id).replaceChildren(...rows);
  }
  $("feed").replaceChildren(
    ...deaths.slice(-4).map((e) => {
      const el = document.createElement("div");
      el.className = "kill";
      const name = (slot) =>
        players.find((p) => p.slot === slot)?.name || "Player " + slot;
      el.textContent =
        (e.killer ? name(e.killer) : "World") +
        " · " +
        e.weapon +
        " · " +
        name(e.victim);
      return el;
    }),
  );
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
function toggle() {
  if (!meta) return;
  playing = !playing;
  if (playing && time >= meta.end) seek(meta.start);
  $("play").textContent = playing ? "Ⅱ Pause" : "▶ Play";
  last = performance.now();
}
function tick(t) {
  if (playing && meta) {
    const dt = Math.min(0.25, (t - last) / 1000);
    seek(time + dt * speed);
    if (time >= meta.end) stop();
  }
  last = t;
  requestAnimationFrame(tick);
}
function jump(direction) {
  if (!meta) return;
  const kills = events.filter((e) => e.kind === "death");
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
$("speed").onchange = (e) => (speed = Number(e.target.value));
$("prev").onclick = () => jump(-1);
$("next").onclick = () => jump(1);
$("reset").onclick = () => {
  selected = 0;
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
  if (/^[1-9]$/.test(e.key)) {
    selected = Number(e.key);
    updateHUD();
    draw();
  }
  if (e.key === "Escape") {
    selected = 0;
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
restart();
requestAnimationFrame(tick);
