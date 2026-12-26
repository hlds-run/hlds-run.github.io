# GoldSrc Replay Lab (experimental)

An independent browser adapter for [moondev10/cstrike_rust](https://github.com/moondev10/cstrike_rust),
pinned at `1a5d346ad94e904e6411af10c9c466e40eaab69a`. Upstream copyright and MIT license are preserved.

## Status

- Real protocol 5 / network 48 HLTV demo decoding in Rust/WebAssembly, local to the browser.
- 2D BSP geometry, recorded player origins and angles, team/score/death messages,
  seek, speed, kill navigation and mobile controls.
- Lazy Rust WebGPU 3D rendering (upstream gs-render, gs-formats, gs-studio and gs-world).
  Textured BSP, sky, additional WAD import, player models and model poses, recorded world
  entities, follow/chase cameras, lighting controls, and brush transforms when the
  recorded geometry CRC matches the loaded BSP.
- Recorded health, field of view, score attributes and round clock when the demo
  supplies those messages. Unknown values are not invented.
- Older or unavailable WebGPU implementations fall back to 2D. Follow view is an
  approximation of the server-recorded viewpoint, not exact client POV: gait,
  viewmodel animation, weapon effects, audio, HUD and unrecorded entities are incomplete.
- No server connection. GoldSrc UDP cannot run directly in a normal web browser.
  Live HLTV requires a separate datagram gateway and browser transport adapter.

The local DEM and BSP never leave the browser. The decoder runs in a disposable worker
with an input-size limit, decoding budget, cancellation and timeout. Stock maps
are fetched from the existing HLDS.run catalog and SHA-256 checked. No game assets
are bundled. The stock map version may differ from a historical demo; provide
the matching map locally. No recorded console commands are executed; demo audio is not played.

## Reproduce the build

Clone upstream at the pinned commit, apply `source.patch` with
`git apply --unidiff-zero source.patch`, install Rust 1.96 and
the `wasm32-unknown-unknown` target, plus wasm-bindgen-cli 0.2.130:

```sh
cargo build --locked -p cstrike-web -p cstrike-web-render --release --target wasm32-unknown-unknown
wasm-bindgen --target web --out-dir web/pkg target/wasm32-unknown-unknown/release/cstrike_web.wasm
wasm-bindgen --target web --out-dir web/render-pkg target/wasm32-unknown-unknown/release/cstrike_web_render.wasm
gzip -n -9 -c web/render-pkg/cstrike_web_render_bg.wasm > web/render-pkg/cstrike_web_render_bg.wasm.gz
python3 -m http.server 8080 --directory web
```

Open the development page in a normal browser. No backend is needed for replays.

## Verification

The public test fixture `navi-vs-fx-iem5eu-third-1101231211-de_dust2.dem` from
[VitalyArt/hltv-demo-parser](https://github.com/VitalyArt/hltv-demo-parser/tree/master/test/phpunit/unit/demos)
was decoded locally (not redistributed): 28,175 entity frames and 251 kills.
The approved stock Dust2 geometry CRC matched the recording (1159425449).
Chromium 158 with WebGPU (SwiftShader), at 1440 and 390 CSS pixels, displayed
textured 3D geometry, sky, models, health, round clock and scores; camera selection,
seek, play/pause, lighting controls and return to 2D were tested. Older Chromium 131
retained 2D playback when the WebGPU feature preflight rejected its implementation.
Physical Safari, Android GPUs and live servers have not been verified.
