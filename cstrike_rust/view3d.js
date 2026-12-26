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
let rendererModule, initializing;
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
export async function createView(canvas, mapName, bsp, wad, skyName, manifest) {
  if (!navigator.gpu)
    throw Error("WebGPU is not available in this browser. Use 2D view.");
  // wgpu 30 uses nullable pipeline-layout slots. Older browsers expose WebGPU but
  // reject them synchronously; preflight before crossing the Rust async boundary.
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw Error("No suitable WebGPU adapter. Use 2D view.");
  const probe = await adapter.requestDevice();
  try {
    probe.createPipelineLayout({ bindGroupLayouts: [null] });
  } catch {
    throw Error(
      "This WebGPU version is too old for the 3D renderer. Use 2D view or update your browser.",
    );
  } finally {
    probe.destroy();
  }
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
  if (!initializing)
    initializing = import("./render-pkg/cstrike_web_render.js")
      .then(async (m) => {
        const response = await fetch(
          "./render-pkg/cstrike_web_render_bg.wasm.gz",
        );
        if (!response.ok || !response.body)
          throw Error("3D renderer package unavailable.");
        if (typeof DecompressionStream !== "function")
          throw Error("Browser lacks gzip decoding. Update it or use 2D.");
        const decoded = await new Response(
          response.body.pipeThrough(new DecompressionStream("gzip")),
        ).arrayBuffer();
        await m.default({ module_or_path: decoded });
        rendererModule = m;
      })
      .catch((e) => {
        initializing = null;
        throw e;
      });
  await initializing;
  const renderer = await rendererModule.BrowserRenderer.create(
    canvas,
    mapName,
    new Uint8Array(bsp),
    wad ? new Uint8Array(wad) : new Uint8Array(),
    sky,
  );
  const added = new Set();
  return {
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
