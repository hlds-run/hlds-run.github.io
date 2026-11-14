import init, { Replay, map_geometry } from "./pkg/cstrike_web.js";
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
      });
    }
    if (m.kind === "frame" && decoder)
      self.postMessage({
        kind: "frame",
        frame: JSON.parse(decoder.frame(m.time)),
        request: m.request,
      });
    if (m.kind === "map")
      self.postMessage({
        kind: "map",
        map: JSON.parse(map_geometry(new Uint8Array(m.bytes))),
        source: m.source,
      });
  } catch (e) {
    self.postMessage({
      kind: "error",
      message: String(e?.message || e),
      operation: m.kind,
    });
  }
};
