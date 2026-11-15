// One immutable static raster per map/viewport size. Playback updates only an
// image blit and the recorded actors, not thousands of BSP face paths each frame.
export class ReplayRadar {
  constructor() {
    this.polygons = [];
    this.sites = [];
    this.bounds = null;
    this.cache = new WeakMap();
    this.rasters = 0;
  }
  setMap(polygons = [], sites = []) {
    this.polygons = polygons;
    this.sites = sites;
    this.cache = new WeakMap();
    this.bounds = null;
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const poly of polygons)
      for (const p of poly) {
        if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) continue;
        minX = Math.min(minX, p[0]);
        minY = Math.min(minY, p[1]);
        maxX = Math.max(maxX, p[0]);
        maxY = Math.max(maxY, p[1]);
      }
    if (Number.isFinite(minX) && maxX > minX && maxY > minY)
      this.bounds = { minX, minY, maxX, maxY };
  }
  projection(width, height, players = [], compact = false) {
    let b = this.bounds;
    if (!b) {
      const points = players
        .map((p) => p.origin)
        .filter(
          (p) =>
            Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]),
        );
      if (!points.length) return null;
      b = {
        minX: Math.min(...points.map((p) => p[0])),
        maxX: Math.max(...points.map((p) => p[0])),
        minY: Math.min(...points.map((p) => p[1])),
        maxY: Math.max(...points.map((p) => p[1])),
      };
    }
    const scale = Math.min(
      (width * (compact ? 0.87 : 0.82)) / Math.max(500, b.maxX - b.minX),
      (height * (compact ? 0.87 : 0.88)) / Math.max(500, b.maxY - b.minY),
    );
    const cx = (b.minX + b.maxX) / 2,
      cy = (b.minY + b.maxY) / 2;
    return (p) => [
      width / 2 + (p[0] - cx) * scale,
      height / 2 - (p[1] - cy) * scale,
    ];
  }
  raster(canvas, w, h, ratio, project, compact) {
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    let cached = this.cache.get(canvas);
    if (cached?.width === width && cached?.height === height)
      return cached.image;
    const image =
      typeof OffscreenCanvas === "function"
        ? new OffscreenCanvas(width, height)
        : Object.assign(document.createElement("canvas"), { width, height });
    const c = image.getContext("2d");
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.fillStyle = compact ? "#111721" : "#0c111a";
    c.fillRect(0, 0, w, h);
    // All upward world faces are projected as actual BSP geometry, not an
    // externally copied tactical drawing. Interior seam contrast is subdued.
    c.fillStyle = "#323c4a";
    c.strokeStyle = "#455262";
    c.lineWidth = compact ? 0.35 : 0.55;
    for (const poly of this.polygons) {
      if (poly.length < 3) continue;
      c.beginPath();
      poly.forEach((p, i) => {
        const [x, y] = project(p);
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      });
      c.closePath();
      c.fill();
      if (!compact) c.stroke();
    }
    for (const site of this.sites) {
      let x, y;
      c.strokeStyle = "#ff9072";
      c.fillStyle = "#b7443b50";
      c.lineWidth = compact ? 1 : 1.6;
      if (site.mins && site.maxs) {
        const [x0, y0] = project(site.mins),
          [x1, y1] = project(site.maxs);
        const left = Math.min(x0, x1),
          top = Math.min(y0, y1),
          width = Math.max(6, Math.abs(x1 - x0)),
          height = Math.max(6, Math.abs(y1 - y0));
        c.fillRect(left, top, width, height);
        c.strokeRect(left, top, width, height);
        x = left + width / 2;
        y = top + height / 2;
      } else if (site.origin) {
        [x, y] = project(site.origin);
        c.beginPath();
        c.arc(x, y, compact ? 5 : 9, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      c.font = "bold " + (compact ? 10 : 17) + "px system-ui";
      c.fillStyle = "#ff9e86";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(site.label || "Site", x, y);
    }
    this.cache.set(canvas, { image, width, height });
    this.rasters++;
    return image;
  }
  draw(canvas, players, selected, compact = false, camera = null) {
    const ratio = Math.min(2, devicePixelRatio || 1),
      w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const width = Math.round(w * ratio),
      height = Math.round(h * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const c = canvas.getContext("2d");
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    const project = this.projection(w, h, players, compact);
    c.fillStyle = compact ? "#111721" : "#0c111a";
    c.fillRect(0, 0, w, h);
    if (!project) return;
    if (this.bounds) {
      const image = this.raster(canvas, w, h, ratio, project, compact);
      c.drawImage(image, 0, 0, w, h);
    }
    const selectedPlayer =
      players.find((p) => p.slot === selected) ||
      (!selected ? players[0] : null);
    if (camera && selectedPlayer) {
      const [x, y] = project(camera.origin),
        yaw = ((camera.angles[1] || 0) * Math.PI) / 180;
      const r = compact ? 22 : 34;
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, r, -yaw - 0.46, -yaw + 0.46);
      c.closePath();
      c.fillStyle = "#d6e5ff29";
      c.fill();
    }
    for (const p of players) {
      if (!p.origin?.slice(0, 2).every(Number.isFinite)) continue;
      const [x, y] = project(p.origin),
        color =
          p.team === "CT"
            ? "#78b5e7"
            : p.team === "TERRORIST"
              ? "#edb45b"
              : "#b9c9d6";
      const chosen = p === selectedPlayer,
        dead =
          (p.flags !== null && p.flags & 1) ||
          (p.health !== null && p.health <= 0) ||
          p.solid === 0;
      const angle = ((p.angles?.[1] || 0) * Math.PI) / 180;
      c.globalAlpha = dead ? 0.36 : chosen ? 1 : compact ? 0.88 : 1;
      const radius = compact ? (chosen ? 5 : 3.5) : chosen ? 7 : 4.5;
      if (!dead) {
        c.strokeStyle = color;
        c.lineWidth = compact ? 1.5 : 2;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(
          x + Math.cos(angle) * (compact ? 9 : 14),
          y - Math.sin(angle) * (compact ? 9 : 14),
        );
        c.stroke();
      }
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, radius, 0, Math.PI * 2);
      c.fill();
      if (chosen) {
        c.strokeStyle = "#fff";
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(x, y, radius + 2, 0, Math.PI * 2);
        c.stroke();
      }
      if (!compact || chosen) {
        c.fillStyle = "#0c111a";
        c.font = "bold " + (compact ? 7 : 8) + "px system-ui";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillText(String(p.slot), x, y);
      }
      if (chosen && !compact) {
        c.fillStyle = "#fff";
        c.font = "12px system-ui";
        c.fillText(p.name, x, y - 14);
      }
    }
    c.globalAlpha = 1;
    canvas.dataset.staticRasters = String(this.rasters);
    canvas.dataset.players = String(players.length);
    canvas.dataset.sites = String(this.sites.length);
  }
}
