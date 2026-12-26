# GoldSrc Replay Lab (experimental)

An independent browser adapter for [moondev10/cstrike_rust](https://github.com/moondev10/cstrike_rust),
pinned at `1a5d346ad94e904e6411af10c9c466e40eaab69a`. The upstream code is MIT-licensed;
its copyright and license are preserved.

## Status

- Real protocol 5 / network 48 HLTV demo decoding in Rust/WebAssembly, local to the browser.
- 2D BSP geometry, recorded entity origins and angles, recorded team/score/death messages,
  seek, speed, kill navigation and mobile controls.
- No claim of full POV coverage; no textured 3D rendering, voice, game audio, Steam session,
  or server connection yet. Only entities actually present in a recorded frame are shown.
  Player identities are sampled from historical userinfo at frame insertion.
- The server-side GoldSrc UDP transport cannot run directly in a normal web browser.
  A separately deployed, authenticated, allowlisted datagram gateway and browser-specific
  transport adapter are required. Steam-required servers additionally need a legitimate
  Steam authentication integration. No placeholder authentication or open UDP relay is shipped.

The local DEM and BSP never leave the browser. The decoder runs in a disposable worker
with an input-size limit, decoding budget, cancellation and timeout. Stock maps are fetched
from the existing HLDS.run catalog and SHA-256 checked. The stock map version may differ
from a historical demo; provide the matching map locally. No game assets are bundled.
The replay does not execute demo console commands or play demo audio.

## Reproduce the build

Clone the upstream at the pinned commit, apply `source.patch` with `git apply --unidiff-zero source.patch`, install Rust 1.96 and
the `wasm32-unknown-unknown` target, plus wasm-bindgen-cli 0.2.130:

```sh
cargo build --locked -p cstrike-web --release --target wasm32-unknown-unknown
wasm-bindgen --target web --out-dir web/pkg target/wasm32-unknown-unknown/release/cstrike_web.wasm
python3 -m http.server 8080 --directory web
```

Open the development page in a normal browser. No backend is needed for replays.

## Verification

The public test fixture `navi-vs-fx-iem5eu-third-1101231211-de_dust2.dem` from
[VitalyArt/hltv-demo-parser](https://github.com/VitalyArt/hltv-demo-parser/tree/master/test/phpunit/unit/demos)
was decoded locally (not redistributed): 28,175 entity frames, 251 DeathMsg records,
and additional TeamInfo/TeamScore/ScoreInfo records. Browser tests at 1440 and 390 CSS
pixels opened the real fixture, displayed the stock map and team scores, navigated to
kill events, sought, and played. The original 2011 BSP was not available; the current
approved stock Dust2 was used. Native client, WebGPU rendering and real servers have not
been verified.
