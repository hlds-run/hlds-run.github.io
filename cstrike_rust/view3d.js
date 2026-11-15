const root =
  "https://raw.githubusercontent.com/hlds-run/goldsrc-builds/web-assets-v1/stock-assets/v1/";
const MAX_MAP = 64 * 1024 * 1024;
const PLAYER_MODELS = new Set([
  "arctic",
  "gign",
  "gsg9",
  "guerilla",
  "leet",
  "sas",
  "terror",
  "urban",
  "vip",
]);
const initializing = new Map();
export async function fetchAsset(manifest, path, max = MAX_MAP) {
  const item = manifest?.files?.[path];
  if (
    !item ||
    !Number.isInteger(item.bytes) ||
    item.bytes < 1 ||
    item.bytes > max
  )
    throw Error("Asset absent from the approved catalog.");
  const r = await fetch(root + path);
  if (!r.ok) throw Error("Asset unavailable: " + path);
  const bytes = new Uint8Array(await r.arrayBuffer());
  if (bytes.byteLength !== item.bytes)
    throw Error("Asset size mismatch: " + path);
  return bytes;
}
async function capableWebGpu() {
  if (!navigator.gpu) return false;
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return false;
    const probe = await adapter.requestDevice();
    try {
      probe.createPipelineLayout({ bindGroupLayouts: [null] });
      return true;
    } finally {
      probe.destroy();
    }
  } catch {
    return false;
  }
}
async function moduleFor(backend) {
  if (initializing.has(backend)) return initializing.get(backend);
  const pkg = backend === "webgl2" ? "render-gl-pkg" : "render-pkg";
  const promise = (async () => {
    // Only the chosen GPU implementation is loaded; WebGPU users never pay for
    // the larger WebGL 2 translation layer.
    const m = await (backend === "webgl2"
      ? import("./render-gl-pkg/cstrike_web_render.js")
      : import("./render-pkg/cstrike_web_render.js"));
    let compressed;
    if (backend === "webgl2") {
      const parts = await fetch("./render-gl-pkg/parts.json").then((r) =>
        r.ok ? r.json() : null,
      );
      if (parts !== null) {
        if (!Array.isArray(parts) || !parts.length || parts.length > 8 || new Set(parts).size !== parts.length)
          throw Error("Invalid WebGL renderer manifest");
        const buffers = await Promise.all(
          parts.map((name) => {
            if (!/^renderer-[0-9]+\.part$/.test(name))
              throw Error("Invalid renderer part name");
            return fetch("./render-gl-pkg/" + name).then((r) => {
              if (!r.ok) throw Error("WebGL renderer part unavailable");
              return r.arrayBuffer();
            });
          }),
        );
        compressed = new Blob(buffers);
      }
    }
    if (!compressed) {
      const response = await fetch(
        "./" + pkg + "/cstrike_web_render_bg.wasm.gz",
      );
      if (!response.ok || !response.body)
        throw Error("3D renderer package unavailable.");
      compressed = await response.blob();
    }
    if (typeof DecompressionStream !== "function")
      throw Error("Browser lacks gzip decoding. Update it or use 2D.");
    const decoded = await new Response(
      compressed.stream().pipeThrough(new DecompressionStream("gzip")),
    ).arrayBuffer();
    await m.default({ module_or_path: decoded });
    return m;
  })().catch((e) => {
    initializing.delete(backend);
    throw e;
  });
  initializing.set(backend, promise);
  return promise;
}
export async function createView(
  canvas,
  mapName,
  bsp,
  wad,
  skyName,
  manifest,
  preference = "auto",
) {
  let sky = [];
  if (manifest && /^[a-z0-9_-]+$/i.test(skyName || "")) {
    try {
      sky = await Promise.all(
        ["rt", "bk", "lf", "ft", "up", "dn"].map((s) =>
          fetchAsset(
            manifest,
            "gfx/env/" + skyName + s + ".tga",
            4 * 1024 * 1024,
          ),
        ),
      );
    } catch {
      sky = [];
    }
  }
  const gpuOkay = preference !== "webgl2" && (await capableWebGpu());
  const backends =
    preference === "webgpu"
      ? gpuOkay
        ? ["webgpu"]
        : []
      : preference === "webgl2"
        ? ["webgl2"]
        : gpuOkay
          ? ["webgpu", "webgl2"]
          : ["webgl2"];
  if (!backends.length)
    throw Error("WebGPU unavailable or too old. Select WebGL 2 or Auto.");
  let renderer, lastError, chosen;
  for (const backend of backends) {
    try {
      const m = await moduleFor(backend);
      renderer = await m.BrowserRenderer.create(
        canvas,
        mapName,
        new Uint8Array(bsp),
        wad ? new Uint8Array(wad) : new Uint8Array(),
        sky,
        backend,
      );
      chosen = renderer.backend();
      if (chosen !== backend) {
        renderer.free();
        renderer = null;
        throw Error("Unexpected GPU backend: " + chosen);
      }
      break;
    } catch (error) {
      lastError = error;
      if (backends.at(-1) !== backend) {
        // A canvas cannot switch context types. Replace only this new replay
        // canvas (not the user's other canvases) before the second backend.
        const replacement = canvas.cloneNode(false);
        canvas.replaceWith(replacement);
        canvas = replacement;
      }
    }
  }
  if (!renderer)
    throw Error(
      "3D GPU initialization failed: " +
        String(lastError?.message || lastError || "no backend"),
    );
  const added = new Set();
  return {
    backend: chosen,
    render(frame, slot, chase) {
      return renderer.draw(JSON.stringify(frame), slot, chase);
    },
    viewAnimation() {
      return JSON.parse(renderer.view_animation());
    },
    gamma(g, b) {
      renderer.set_gamma(g, b);
    },
    hand(right) {
      renderer.set_right_hand(right);
    },
    visibility(value) {
      renderer.set_model_visibility(value);
    },
    async loadModels(players, entities, active) {
      if (!manifest) return false;
      const paths = new Map();
      for (const p of players) {
        if (PLAYER_MODELS.has(p.model))
          paths.set(
            p.model,
            "models/player/" + p.model + "/" + p.model + ".mdl",
          );
        if (/^models\/p_[a-z0-9_]+\.mdl$/i.test(p.weapon || "")) {
          const held = p.weapon.toLowerCase(),
            view = held.replace("/p_", "/v_");
          if (manifest.files[held]) paths.set(held, held);
          if (manifest.files[view]) paths.set(view, view);
        }
      }
      for (const e of entities) {
        const name = e.model;
        if (
          /^models\/(w_[a-z0-9_]+|hostage|chick)\.mdl$/i.test(name || "") &&
          manifest.files[name.toLowerCase()]
        )
          paths.set(name, name.toLowerCase());
      }
      const names = [...paths].filter(([name]) => !added.has(name));
      if (!names.length) return false;
      for (const [name] of names) added.add(name);
      await Promise.all(
        names.map(async ([name, path]) => {
          try {
            const bytes = await fetchAsset(manifest, path, 16 * 1024 * 1024);
            if (active()) renderer.add_model(name, bytes);
          } catch (e) {
            if (active()) console.warn("Model omitted:", name, e.message);
          }
        }),
      );
      return true;
    },
    free() {
      renderer.free();
    },
  };
}
