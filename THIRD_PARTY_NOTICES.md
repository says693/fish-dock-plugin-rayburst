# Third-party notices

## Atoll SDK

The files below are copied from `Fish-under-sea/Atoll` at `v3.0.2` (commit `b7b4f0b`, byte-identical to `v3.0.1` commit `9601140`) with LF line endings normalized and retain their upstream MIT license in `sdk/LICENSE.txt`:

- `sdk/node/plugin.mjs`
- `sdk/browser/bridge.js`

Upstream copyrights: Fish-under-sea, Pengjie Zhou, Ebony-Vinyl (2026).

## Rayburst protocol

The JSON-RPC methods, default port, authentication convention, and task semantics were checked against `AnInsomniacy/rayburst` at commit `0c880e5`. No Rayburst application source code is bundled in this plugin. Rayburst and its associated rights belong to their respective owners. This is an independent, unofficial integration.

## Bundled Aria2 Next

`vendor/aria2-next.exe` is the unmodified Windows x86_64 binary from [Aria2 Next v3.1.5](https://github.com/AnInsomniacy/aria2-next/releases/tag/v3.1.5). It runs as a separate process and communicates with the plugin using JSON-RPC. It is licensed under GPL-2.0-or-later, not under the plugin's MIT license. Copyright (C) 2006, 2019 Tatsuhiro Tsujikawa and (C) 2026 aria2-next contributors. The upstream licenses and notices are included in `vendor/aria2-next-licenses.txt`.

The corresponding source, including vendored libraries and the build scripts, is [available alongside the plugin binary](https://github.com/says693/fish-dock-plugin-rayburst/releases/download/v2.0.0/aria2-next-3.1.5-source.tar.gz) and at [upstream commit `86d0a1b`](https://github.com/AnInsomniacy/aria2-next/tree/86d0a1b18eb0637bf299ac45b37952b34ddff038). See `scripts/prepare-engine.mjs` for the pinned binary and source SHA-256 values.

## Development-only packages

`fflate` (MIT) creates ZIP archives and `jsdom` (MIT) supports page tests. They are declared in `package.json` and `package-lock.json` for reproducible development but are not included in the runtime `.atoll-plugin` archive.
