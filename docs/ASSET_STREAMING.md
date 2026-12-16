# CA.7D.2 · Asset streaming and scene readiness

## Contract for new scenes

1. Register essential image paths relative to `public/assets/` in [sceneAssets.ts](../src/ui/sceneAssets.ts). Include CSS backgrounds, transparent foreground plates and every pose needed for an uninterrupted scripted entrance. The welcome derives poses from the script. Use the Vite base for all URLs.
2. Wrap timed content in `SceneGate`, or call `useScene(name, cardIds, onExit)` before other conditional returns. Return its standby view until ready and pass its art map to the shared card components. Supply actual offer, receipt or roster IDs. Start timers, focus and sound cues only inside the ready view. Keep hooks unconditional.
3. For Pixi, prepare source textures in Pixi Assets, share crop views, sync authoritative state and render the first frame before revealing the canvas. Check the abort signal across asynchronous renderer creation and dispose observers, event handlers and the renderer on exit.
4. Put optional work in `predict`, scheduled by `usePrediction` after 350 ms of visible dwell time. Use low priority for speculative images. Skip speculation with Save-Data or while hidden. Cancel scheduled work on exit. Shared downloads already in flight may finish. Only a mounted consumer of the same scene and card list can act on completion.
5. Check cold and warm navigation, reduced motion, cancellation, missing resources and retry before approval. Never call a gameplay transition to predict an asset.

## Loading and recovery

The shared [broadcast interruption](../src/ui/BroadcastInterruption.tsx) controls a single native modal in `index.html`. Its CSS snow, system lettering and inline 560×187 WebP reduction of the official logo (`src/ui/signal-logo.webp`, refresh with the master) work before scene downloads. The image has a text alternative. Overlapping standby requests share the surface. Landscape takes precedence even during recovery. Returning to portrait exposes the current loading, error or ready state without remounting the shell.

Use [scene visibility](../src/ui/sceneVisibility.ts) for presentation work. A landscape viewport with a coarse, non-hovering primary pointer or a hidden document pauses the game. Use `sceneTimeout` for on-air timing, including transition fallbacks. Real asset deadlines still run in wall time. The modal blocks input and the gate cancels interrupted gestures. CSS animations retain their place while landscape conceals the game.

[assetPool.ts](../src/ui/assetPool.ts) shares pending promises and retains successful decoded images under a 48 MiB estimated RGBA budget. The browser manages the HTTP cache and may evict decoded backing data under memory pressure. Both broadcast faces load once through the Font Loading API. The shell and loading view use native text and CSS without waiting for artwork or custom fonts.

The welcome anticipates the bay. Late picks warm Draft Complete (gateway, steam, light shaft and wordmark), which warms Road. Road anticipates the arena. My Teams warms match setup. Pack inventory warms only shared card surfaces before opening. The arena uses a fixed common texture set so requests do not identify the opposing hand. A Qualifying arena warms Road for the return. Optional spacecraft and rotating guests decode before swapping. Stadium lighting remains optional. The existing synthesised audio bus unlocks on interaction and never gates a scene.

Recruitment warms Standard portraits during offer viewing when speculation is enabled. Only committed selections generate new offers. Keep the bay and updated hand visible until all four incoming faces are ready or, after pick ten, until Road is ready. Reserve the CRT for entering a scene or resuming a save. Genuine failures still expose recovery controls. The shared offscreen renderer serialises card extraction and releases its context after eight idle seconds. Each unique Core Set face is retained once, at the established 360 × 513 output size. All 25 would take about 17.6 MiB of raw RGBA plus encoded sources. This is separate from the image pool, browser caches and Pixi GPU allocations. Arena resolution remains capped at 2×. No source artwork was recompressed.

Essential preparations and route imports have a 25-second deadline. Failed pool entries can be retried. Back abandons the view where available. Card views can fall back to text and the arena retains its HTML fallback. A failed module import may require a full reload. No asset callback writes progression. An already committed selection or opened pack remains governed by the existing save and receipt rules.

## Verification and trade-offs

Before this change, the menu mounted during downloads, the studio requested poses without waiting for decode, card views each started a renderer and the arena reported readiness before explicitly drawing. A cold local production-build probe used Chromium touch emulation at 390 × 844, reduced motion, 90 ms latency and 625,000 bytes/s. It opened a fresh draft and skipped the welcome as soon as its current images were ready. Times below are milliseconds since navigation, sampled once per animation frame.

| View | Previous first visible / images ready | CA.7D.2 first visible / images ready |
| --- | ---: | ---: |
| Menu | 929 / 3486 | 3636 / 3636 |
| First speaker | 3999 / 5736 | 6641 / 6641 |
| Four offers | 5856 / 11244 | 8976 / 8976 |

The probe checked DOM image dimensions, completion, font status and four printed faces. CSS layers and unseen poses are gated by the manifest, outside this probe. The longer wait before the first speaker buys all six poses. Results are illustrative single runs with random offers and software WebGL, not phone benchmarks.

Window resource timing through the offer reported 4,194,406 bytes before and 4,197,734 after, with no repeated positive-transfer URL in either run. This excludes Pixi worker transfers. The new first offer skipped the five Elite paintings and card back, together 1,119,266 bytes on disk, plus any unused Standard portraits. Six warm menu round trips added no window resource entries. Native phone memory, physical background eviction and audio were not measured.

Browser checks also covered 360 and 430 px portrait layouts, all ten picks with motion, arena entry and resume, pack opening, collection, team switching and editing, performance replay, simulated visibility events, a delayed pose with cancellation, a failed menu image and a failed Pixi floor texture with retry.

## Owner check

On a phone, open a fresh private tab on mobile data. Enter Qualifying immediately, advance and skip, then return through the menu to the same offer. Try a second run with reduced motion. Background and restore the studio. Use [isolated fixtures](PLAYTEST.md) to try a mid-series match and an unopened pack. Check for missing layers, flashes of text cards, unresponsive buttons and duplicate animation or audio after returning. Avoid clearing genuine local saves.
