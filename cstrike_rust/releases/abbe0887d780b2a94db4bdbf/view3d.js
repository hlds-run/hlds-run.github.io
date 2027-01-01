import {applyHDTextures} from "./replay-hd-textures.js";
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
// The packaged renderer's missing-health input controls the legacy red
// silhouette extent, and all its other reads of a player's health only
// distinguish living from dead. The replay's actual health and the worker
// message stay untouched; adapt the visual-only extent at this final boundary.
// This works with both unchanged renderer binaries and retains true death.
export function rendererFrame(frame){
  if(frame.replayXray!==true||frame.replayXrayDamage===undefined)return frame;
  return {...frame,players:(frame.players||[]).map(p=>{
    if(p.solid===0||(p.flags&1)||Number.isFinite(p.health)&&p.health<=0)return p;
    const fraction=Number(frame.replayXrayDamage?.[p.slot]);
    const extent=Number.isFinite(fraction)?Math.max(0,Math.min(.99,fraction)):0;
    // Keep an unknown HP unknown when no pulse exists.
    if(extent===0&&p.health==null)return p;
    // Health remains strictly positive for every live model.
    return {...p,health:100*(1-extent)};
  })};
}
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
      let description="";
      try{const info=adapter.info;description=[info?.vendor,info?.architecture,info?.device,info?.description].filter(Boolean).join(" · ");}catch{}
      return {adapter:description?description+" (WebGPU probe)":"Unavailable"};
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
      const parts = await fetch(new URL("./render-gl-pkg/parts.json", import.meta.url)).then((r) =>
        r.ok ? r.json() : null,
      );
      if (parts !== null) {
        if (
          !Array.isArray(parts) ||
          !parts.length ||
          parts.length > 8 ||
          new Set(parts).size !== parts.length
        )
          throw Error("Invalid WebGL renderer manifest");
        const buffers = await Promise.all(
          parts.map((name) => {
            if (!/^renderer-[0-9]+\.part$/.test(name))
              throw Error("Invalid renderer part name");
            return fetch(new URL("./render-gl-pkg/" + name, import.meta.url)).then((r) => {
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
        new URL("./" + pkg + "/cstrike_web_render_bg.wasm.gz", import.meta.url),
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
export async function createRawRenderer(
  canvas,
  mapName,
  bsp,
  wad,
  sky,
  preference = "auto",
  samples = 4,
) {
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
        samples,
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
      if (
        backends.at(-1) !== backend &&
        typeof canvas.cloneNode === "function"
      ) {
        // A canvas cannot switch context types. Replace only this new replay
        // canvas (not the user's other canvases) before the second backend.
        const replacement = canvas.cloneNode(false);
        canvas.replaceWith(replacement);
        canvas = replacement;
      } else if (backends.at(-1) !== backend) {
        break; // transferred canvases cannot change context type
      }
    }
  }
  if (!renderer)
    throw Error(
      "3D GPU initialization failed: " +
        String(lastError?.message || lastError || "no backend"),
    );
  let adapter=chosen==="webgpu"?gpuOkay?.adapter:null;
  if(chosen==="webgl2"){
    // The existing WebGL context is already initialized. Query its reported
    // renderer only; do not make a second device or use a GPU readback.
    try{
      const gl=canvas.getContext("webgl2"),debug=gl?.getExtension("WEBGL_debug_renderer_info");
      if(debug)adapter=gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)||null;
      else if(gl)adapter=gl.getParameter(gl.RENDERER)||null;
    }catch{}
  }
  return { renderer, backend: chosen, samples: renderer.samples(),adapter };
}
async function workerTransport(canvas, mapName, bsp, wad, sky, preference, samples) {
  const thread = new Worker(new URL("./render-worker.js", import.meta.url), {
    type: "module",
  });
  let sequence = 0,
    closed = false;
  const pending = new Map();
  function fail(error) {
    if (closed) return;
    closed = true;
    thread.terminate();
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer);
      reject(error);
    }
    pending.clear();
  }
  thread.onmessage = ({ data }) => {
    const request = pending.get(data.id);
    if (!request) return;
    pending.delete(data.id);
    clearTimeout(request.timer);
    data.error
      ? request.reject(Error(data.error))
      : request.resolve(data.result);
  };
  thread.onerror = (e) => fail(Error(e.message || "Render worker failed"));
  function call(kind, data, transfer = [], timeout = 15000) {
    if (closed) return Promise.reject(Error("Render worker closed"));
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      const timer = setTimeout(
        () => fail(Error("Render worker timed out")),
        timeout,
      );
      pending.set(id, { resolve, reject, timer });
      try {
        thread.postMessage({ id, kind, ...data }, transfer);
      } catch (e) {
        fail(e);
      }
    });
  }
  try {
    const offscreen = canvas.transferControlToOffscreen();
    // Transfer copies; retain local BSP/WAD/sky for retries or switching backend.
    const mapBytes = new Uint8Array(bsp).slice(),
      wadBytes = wad ? new Uint8Array(wad).slice() : new Uint8Array();
    const skies = sky.map((s) => s.slice());
    const init = await call(
      "init",
      {
        canvas: offscreen,
        mapName,
        bsp: mapBytes,
        wad: wadBytes,
        sky: skies,
        preference,
        samples,
      },
      [
        offscreen,
        mapBytes.buffer,
        wadBytes.buffer,
        ...skies.map((s) => s.buffer),
      ],
      20000,
    );
    return {
      backend: init.backend,adapter:init.adapter,
      samples: init.samples,
      thread: "worker",
      render(frame, slot, chase, size) {
        return call("render", { frame, slot, chase, size });
      },
      settings(settings) {
        if (!closed) thread.postMessage({ kind: "settings", settings });
      },
      model(name, bytes) {
        return call("model", { name, bytes }, [bytes.buffer]);
      },
      hdTexture(entry,pixels){return call("hdTexture",{entry,pixels},[pixels.buffer],30000);},
      hdSky(entry,faces){return call("hdSky",{entry,faces},faces.map(p=>p.buffer),30000);},
      hdRestore(){return call("hdRestore",{},[],30000);},
      sprayArchive(bytes,hashes) {
        return call("sprayArchive", {bytes,hashes}, [bytes.buffer], 30000);
      },
      sprayWad(slot,bytes) {
        return call("sprayWad",{slot,bytes},[bytes.buffer]);
      },
      removeSprayWad(slot) { return call("removeSprayWad",{slot}); },
      free() {
        fail(Error("Render worker disposed"));
      },
    };
  } catch (e) {
    fail(e);
    throw e;
  }
}
export async function createView(
  canvas,
  mapName,
  bsp,
  wad,
  skyName,
  manifest,
  preference = "auto",
  threadPreference = "auto",
  samples = 4,
  skyOverride = null,
) {
  let sky = Array.isArray(skyOverride)&&skyOverride.length===6?skyOverride.map(bytes=>new Uint8Array(bytes)):[];
  if (!sky.length && manifest && /^[a-z0-9_-]+$/i.test(skyName || "")) {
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
  let transport;
  if (
    threadPreference !== "main" &&
    typeof Worker === "function" &&
    typeof canvas.transferControlToOffscreen === "function"
  ) {
    try {
      transport = await workerTransport(
        canvas,
        mapName,
        bsp,
        wad,
        sky,
        preference,
        samples,
      );
    } catch (e) {
      console.warn("Render worker unavailable; using main thread:", e.message);
      const replacement = canvas.cloneNode(false);
      canvas.replaceWith(replacement);
      canvas = replacement;
    }
  }
  if (!transport) {
    const { renderer, backend, samples: actualSamples,adapter } = await createRawRenderer(
      canvas,
      mapName,
      bsp,
      wad,
      sky,
      preference,
      samples,
    );
    transport = {
      backend,adapter,
      samples: actualSamples,
      thread: "main",
      render(frame, slot, chase, size) {
        const start = performance.now();
        if (size) renderer.resize(size.width, size.height);
        return {
          count: renderer.draw(JSON.stringify(rendererFrame(frame)), slot, chase),
          animation: JSON.parse(renderer.view_animation()),
          camera: JSON.parse(renderer.camera_pose()),
          ms: performance.now() - start,
        };
      },
      settings(s) {
        if (s.gamma !== undefined) renderer.set_gamma(s.gamma, s.brightness);
        if (s.right !== undefined) renderer.set_right_hand(s.right);
        if (s.visibility !== undefined)
          renderer.set_model_visibility(s.visibility);
        if (s.shadowLift !== undefined) renderer.set_shadow_lift(s.shadowLift);
      },
      model(name, bytes) {
        renderer.add_model(name, bytes);
      },
      hdTexture(e,pixels){renderer.hd_replace_texture(e.index,e.name,e.sourceWidth,e.sourceHeight,e.width,e.height,pixels);},
      hdSky(e,faces){renderer.hd_replace_sky(e.sourceWidth,e.sourceHeight,e.width,e.height,faces);},
      hdRestore(){renderer.hd_restore();},
      sprayArchive(bytes,hashes) {return JSON.parse(renderer.add_spray_archive(bytes,JSON.stringify(hashes)));},
      sprayWad(slot,bytes) {return JSON.parse(renderer.add_spray_wad(slot,bytes));},
      removeSprayWad(slot) {renderer.remove_spray_wad(slot);},
      free() {
        renderer.free();
      },
    };
  }
  const added = new Set(), failedModels=new Map();
  return {
    backend: transport.backend,adapter:transport.adapter,
    samples: transport.samples,
    thread: transport.thread,
    render(frame, slot, chase, size) {
      return transport.render(frame, slot, chase, size);
    },
    gamma(g, b) {
      transport.settings({ gamma: g, brightness: b });
    },
    hand(right) {
      transport.settings({ right });
    },
    visibility(value) {
      transport.settings({ visibility: value });
    },
    shadowLift(value) {
      transport.settings({ shadowLift: value });
    },
    loadHD({file,signal,active,progress}){
      return applyHDTextures({map:mapName.toLowerCase(),bsp,wad,sky,skyName,file,transport,signal,active,progress});
    },
    restoreHD(){return Promise.resolve(transport.hdRestore());},
    importSprayArchive(bytes,hashes) {return Promise.resolve(transport.sprayArchive(new Uint8Array(bytes.slice(0)),hashes));},
    importSprayWad(slot,bytes) {return Promise.resolve(transport.sprayWad(slot,new Uint8Array(bytes.slice(0))));},
    removeSprayWad(slot) {return Promise.resolve(transport.removeSprayWad(slot));},
    async loadModels(players, entities, active, effects = [], corpses = [], onBatch = () => {}) {
      if (!manifest) return false;
      const paths = new Map();
      const addCorpse=effect=>{
        if(effect.kind==="corpse"&&PLAYER_MODELS.has(effect.model)){
          const path="models/player/"+effect.model+"/"+effect.model+".mdl";
          if(manifest.files[path])paths.set(effect.model,path);
        }
      };
      // A corpse is persistent, not in the transient effect window. Seek and
      // progressive-preview upgrades must load its model from the current frame.
      // Its priority precedes speculative sprite/fragment preloads.
      for(const corpse of corpses)addCorpse(corpse);
      const addSprite = name => {
        if (/^sprites\/[a-z0-9_.-]+\.spr$/i.test(name || "") && !name.includes("..") && manifest.files[name.toLowerCase()])
          paths.set(name, name.toLowerCase());
      };
      if (players.some(p => p.weapon || p.viewModel))
        for (let i=1;i<=3;i++) addSprite("sprites/muzzleflash" + i + ".spr");
      for (const p of players) {
        if (
          /^models\/v_[a-z0-9_]+\.mdl$/i.test(p.viewModel || "") &&
          manifest.files[p.viewModel]
        )
          paths.set(p.viewModel, p.viewModel);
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
        addSprite(name);
        if (
          /^models\/(w_[a-z0-9_]+|hostage|chick)\.mdl$/i.test(name || "") &&
          manifest.files[name.toLowerCase()]
        )
          paths.set(name, name.toLowerCase());
      }
      if (manifest.files["wads/decals.wad"]) paths.set("wads/decals.wad","wads/decals.wad");
      for (const effect of effects) {
        addSprite(effect.sprite);
        addSprite(effect.dropSprite);
        addCorpse(effect);
        if (effect.kind==="breakModel" && /^models\/[a-z0-9_]+\.mdl$/i.test(effect.model || "") && manifest.files[effect.model])
          paths.set(effect.model,effect.model);
        if (effect.kind==="localShellViewModel" && /^models\/v_[a-z0-9_]+\.mdl$/i.test(effect.model || "") && manifest.files[effect.model])
          paths.set(effect.model,effect.model);
        if (/^models\/(rshell|rshell_big|pshell|shotgunshell|shell|bm_shell)\.mdl$/.test(effect.model || "") && manifest.files[effect.model])
          paths.set(effect.model,effect.model);
      }
      const names = [...paths].filter(([name]) => !added.has(name)&&(failedModels.get(name)?.retryAt??0)<=performance.now()&&(failedModels.get(name)?.tries??0)<3);
      if (!names.length) return false;
      // Bound downloads and uploads to six concurrent assets.
      let changed=false;
      for (let i = 0; i < names.length&&active(); i += 6){
        let batchChanged=false;
        await Promise.all(
          names.slice(i, i + 6).map(async ([name, path]) => {
            try {
              const bytes = await fetchAsset(manifest, path, (path.endsWith(".spr") || path.endsWith(".wad") ? 4 : 16) * 1024 * 1024);
              if (active()) {await transport.model(name, bytes);added.add(name);failedModels.delete(name);batchChanged=changed=true;}
            } catch (e) {
              if (active()) {const tries=(failedModels.get(name)?.tries??0)+1;failedModels.set(name,{tries,retryAt:performance.now()+5000*tries});console.warn("Model omitted:", name, e.message);}
            }
          }),
        );
        if(batchChanged&&active())onBatch();
      }
      return changed;
    },
    free() {
      transport.free();
    },
  };
}
