import { createRawRenderer, rendererFrame } from "./view3d.js";
let renderer;
self.onmessage = async ({ data: m }) => {
  const reply = (result) => {
    if (m.id !== undefined) postMessage({ id: m.id, result });
  };
  try {
    if (m.kind === "init") {
      const r = await createRawRenderer(
        m.canvas,
        m.mapName,
        m.bsp,
        m.wad,
        m.sky,
        m.preference,
        m.samples,
      );
      renderer = r.renderer;
      reply({ backend: r.backend, samples: r.samples, adapter:r.adapter });
    } else if (!renderer) throw Error("Renderer unavailable");
    else if (m.kind === "render") {
      const start = performance.now();
      if (m.size) renderer.resize(m.size.width, m.size.height);
      const count = renderer.draw(JSON.stringify(rendererFrame(m.frame)), m.slot, m.chase);
      reply({
        count,
        animation: JSON.parse(renderer.view_animation()),
        camera: JSON.parse(renderer.camera_pose()),
        ms: performance.now() - start,
      });
    } else if (m.kind === "model") {
      renderer.add_model(m.name, m.bytes);
      reply(true);
    } else if(m.kind==="hdTexture"){
      const e=m.entry;renderer.hd_replace_texture(e.index,e.name,e.sourceWidth,e.sourceHeight,e.width,e.height,m.pixels);reply(true);
    } else if(m.kind==="hdSky"){
      const e=m.entry;renderer.hd_replace_sky(e.sourceWidth,e.sourceHeight,e.width,e.height,m.faces);reply(true);
    } else if(m.kind==="hdRestore"){
      renderer.hd_restore();reply(true);
    } else if (m.kind === "sprayArchive") {
      reply(JSON.parse(renderer.add_spray_archive(m.bytes,JSON.stringify(m.hashes))));
    } else if (m.kind === "sprayWad") {
      reply(JSON.parse(renderer.add_spray_wad(m.slot,m.bytes)));
    } else if (m.kind === "removeSprayWad") {
      renderer.remove_spray_wad(m.slot);reply(true);
    } else if (m.kind === "settings") {
      const s = m.settings;
      if (s.gamma !== undefined) renderer.set_gamma(s.gamma, s.brightness);
      if (s.right !== undefined) renderer.set_right_hand(s.right);
      if (s.visibility !== undefined)
        renderer.set_model_visibility(s.visibility);
      if (s.shadowLift !== undefined) renderer.set_shadow_lift(s.shadowLift);
    }
  } catch (e) {
    if (m.id !== undefined)
      postMessage({ id: m.id, error: String(e?.message || e) });
    else console.error(e);
  }
};
