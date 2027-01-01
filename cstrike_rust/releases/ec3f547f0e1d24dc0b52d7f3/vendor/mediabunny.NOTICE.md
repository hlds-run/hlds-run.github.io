Mediabunny 1.66.8 and @mediabunny/aac-encoder 1.66.8, by Vanilagy and contributors.
MPL-2.0; corresponding source and build scripts at https://github.com/Vanilagy/mediabunny/tree/4a470008c6ec73c0ae614d7446e84374f78770ac
and https://github.com/Vanilagy/mediabunny/tree/4a470008c6ec73c0ae614d7446e84374f78770ac/packages/aac-encoder.
The AAC extension contains FFmpeg AAC code under LGPL-2.1-or-later; its upstream license texts are included here.
Original npm package distributions: https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz and https://registry.npmjs.org/@mediabunny/aac-encoder/-/aac-encoder-1.66.8.tgz.
The only modification to the distributed bundles is the AAC extension's bare Mediabunny import rewritten to the local module. Both modules can be replaced independently. The AAC module is loaded only when native AAC encoding is unavailable.

The embedded AAC binary identifies its libavcodec build as Lavc63.25.101. FFmpeg source repository: https://git.ffmpeg.org/ffmpeg.git (upstream FFmpeg and the extension's bridge/source tree above). The AAC module preserves the upstream binary and its license; no changes were made to FFmpeg.
