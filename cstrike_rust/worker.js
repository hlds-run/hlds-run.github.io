import init, { Replay, map_geometry_with_samples } from "./pkg/cstrike_web.js";
let decoder,
  ready = init();
self.onmessage = async ({ data: m }) => {
  try {
    await ready;
    if (m.kind === "load") {
      decoder?.free();
      decoder = new Replay(new Uint8Array(m.bytes));
      let n = 0;
      while (!decoder.step(64)) {
        if (++n % 8 === 0) {
          self.postMessage({
            kind: "progress",
            meta: JSON.parse(decoder.metadata()),
          });
          await new Promise((r) => setTimeout(r, 0));
        }
      }
      const meta = JSON.parse(decoder.metadata());
      if (!meta.frames || !Number.isFinite(meta.end) || meta.end <= meta.start)
        throw Error("No playable entity frames were decoded.");
      self.postMessage({
        kind: "loaded",
        meta,
        events: JSON.parse(decoder.events()),
        sounds: JSON.parse(decoder.sound_events()),
        clientEvents: JSON.parse(decoder.client_events()),
        inventory: JSON.parse(decoder.protocol_inventory()),
        effectAssets: JSON.parse(decoder.effect_assets()),
        sprayInventory: JSON.parse(decoder.spray_inventory()),
        directorEvents: JSON.parse(decoder.director_events()),
      });
    }
    if (m.kind === "frame" && decoder)
      self.postMessage({
        kind: "frame",
        frame: JSON.parse(decoder.frame(m.time)),
        request: m.request,
      });
    if(m.kind==="protocolOccurrences"&&decoder) self.postMessage({
      kind:"protocolOccurrences",request:m.request,
      ...JSON.parse(decoder.protocol_occurrences(m.group,m.id,m.offset))
    });
    if(m.kind==="step"&&decoder)self.postMessage({kind:"step",time:decoder.adjacent_frame_time(m.time,m.direction)});
    if (m.kind === "map") {
      const bytes = new Uint8Array(m.bytes);
      const map = JSON.parse(map_geometry_with_samples(bytes,decoder?.overview_seeds()||"[]",decoder?JSON.parse(decoder.metadata()).mapCrc||0:0));
      let surfaceMarks={available:false,count:0};
      if(decoder)try{surfaceMarks=JSON.parse(decoder.prepare_surface_marks(bytes));}catch(e){console.warn("Estimated marks omitted:",String(e?.message||e));}
      self.postMessage({kind:"map",map,surfaceMarks,source:m.source});
    }
  } catch (e) {
    self.postMessage({
      kind: "error",
      message: String(e?.message || e),
      operation: m.kind,
    });
  }
};
