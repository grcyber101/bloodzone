# CA.7F.4A.2 • Emblem Lab

[Open the development Lab](https://grcyber101.github.io/bloodzone/?dev=emblems). The query selects a lazy diagnostic before GameModes mounts. Menu returns to the normal entry. Changes live in memory until exit. Professional registration shares the catalogue and renderer. Lab changes never write team data.

## Review

The owner formally accepted CA.7F.4A at `4e1df9d2c3be12498df5df2450f4fe2e5750efb4` on 17 December 2026 after 10/10 owner checks passed. The thirteen original illustrations, composition system and dynamic recolouring are approved. The [original production plates](../public/assets/ca7/emblems/) are the visual authority for expansion.

Use the four selectors beside their individual proofs. Compare the assembled mark at 256, 128, 64 and 32 CSS pixels on Light, Dark or Broadcast. The latter uses the menu sky. Disabled swatches indicate the other team colour. Randomise Emblem samples valid choices. Reset restores the crimson and turquoise winged skull. Configuration exposes the six IDs.

The owner formally accepted CA.7F.4A.2 at `60f6fe103bbeb20137c6f84de2629ce8329dd89a` after 10/10 checks. The 52 illustrations, four-ink renderer, modular composition and expanded Emblem Lab are approved. Use Layers to browse 52 isolated proofs grouped by category. Background proofs use the shield aperture. Tap a proof to replace that layer in Build, keeping your colours. Line-up shows [24 fixed examples](../src/ui/emblems/examples.ts) covering every component and both empty options. Tap one to inspect its full configuration. Galleries render nearby proofs sequentially on demand and disconnect when closed.

## Composition contract

[emblem.ts](../src/engine/emblem.ts) defines the stable, case-sensitive IDs. No transform controls or additional fields are valid.

| Field | Values |
| --- | --- |
| foundation | shield, ring, diamond, hex, badge, triangle, cog, kite |
| background | none, chevrons, burst, split, stripes, hazard, rings, quarters, cosmos |
| decoration | none, wings, blades, bolts, flames, pincers, cannons, horns, chains, orbits, laurels, exhaust, rays |
| insignia | skull, alien, robot, serpent, wolf, drake, wasp, cat, scorpion, squid, worker, watcher, helmet, raptor, seer, fiend, lich, oracle, warlord, hood, fist, planet, eye, comet |
| primary and secondary | Two distinct palette keys |

The 8 × 9 × 13 × 24 choices give 22,464 structures. The ten provisional swatches make 90 ordered colour pairs for 2,021,760 configurations. Competitive contrast rules remain open.

Use a 1024-unit square centred at (512, 512). Tight plates retain their aspect ratio. Decorations sit behind the silhouette with a 1000-unit longest side and 12-unit minimum outer clearance. Wings sit 44 units higher. Frame spans in catalogue order are 720, 728, 760, 738, 812, 808, 790 and 792 units. Lift the insignia by 24 on the shield, 52 on the triangle and 36 on the long shield. Marks span 530–598 units with extra reach for wide shapes such as the eye and comet. Scale the central group including those offsets by 1.22 without supporters and 0.88–1 with them. See frames, marks and supporters in emblem.ts. Projecting horns and jaws may break the inner border deliberately.

## Artwork and rendering

Each of the 52 designs was generated independently with imagegen. Use bold red and turquoise spot areas, black hatchwork and warm ivory cuts. Export isolated transparent art for the supporters, frames and mascots. Patterns are full-bleed square prints whose runtime transparency comes from the selected frame's aperture. The [production files](../public/assets/ca7/emblems/) are lossless WebP coverage plates. Their raw false colours are intentional.

The offline Node/Sharp export trims transparent margins, normalises scale, reinforces silhouette ink and separates colour coverage. The source red and turquoise intensities remaining after extracting near-neutral light become primary and secondary coverage. Red, green and blue bytes of each exported plate store primary, secondary and ivory weights respectively. The remaining weight represents fixed black ink. Alpha stores opacity. Preserve antialiasing, cut lines and halftones. Never apply a whole-image tint or lossy conversion. Eight extra black alpha masks come from filling each closed frame's transparent centre and extending five pixels beneath the edging. Keep mask and frame bounds identical.

[createEmblemRenderer](../src/ui/emblems/renderEmblem.ts) returns an asynchronous draw function taking configuration, optional output size and optional isolated layer. It outputs a transparent canvas suitable as a future texture source. It clips pattern ink to the mask with source-in, paints the frame, places supporters behind it and draws the insignia last. An absent pattern leaves a black field. The renderer reuses AssetPool for decoded coverage (24 MiB) and colour variants (16 MiB), with in-flight deduplication and least-recently-used eviction. These ceilings cover cached pixels only. The Lab resamples one master for all display sizes, clears scratch backing stores, ignores superseded results and releases the renderer on exit. No ticker or animation loop runs.

### Adding artwork

1. Generate one isolated original per ID. Check silhouettes against the thirteen approved plates. Keep frame interiors transparent and closed. Use square, opaque backgrounds.
2. With Sharp available to Node outside the game dependencies, run e.g. `node scripts/prepare-emblems.cjs foundation myframe original.png staging`. Use foundation, decoration, background or insignia. The script refuses overwrites. It exports plates up to 944, 1000, 700 or 720 pixels respectively and automatically builds the matching foundation mask. It needs the original illustration as input. The repository ships the prepared plates.
3. Copy reviewed plates into public/assets/ca7/emblems, extend the catalogue and optical tables, then update the examples, counts and tests. Inspect light, dark and broadcast grounds at each size. Fine lines merge at 32px and close colour pairs can reduce contrast.

The 39 additions and five new masks bring the full set to 60 WebPs (9,966,118 bytes total, largest 366,814 bytes). Build initially requests only the five reference files. Opening the regular game requests none of these plates.

## Verification

Run npm test and npm run build. Unit tests check all 22,464 deterministic plans, invalid configurations, both ink channels, the original reference and 1,000 seeded random choices. With Vite on port 5173, playwright-core available and CHROME_PATH pointing to Chromium, run node scripts/check-emblems.cjs. It uses an isolated browser context and the local Vite modules to exercise 288 deterministic compositions, all foundation/pattern pairings, both galleries, cache turnover, colour exclusion, optional layers, preview sizes, reset, storage isolation and Menu return. Short portrait screens scroll to the lower controls. Physical hardware and long-session memory profiling remain separate checks.

CA.7F.4A.2 Chromium checks passed at 360×640, 390×844 and 430×932 for preview sizing. Both galleries loaded, all eight aperture edges sat under frame ink, all 72 frame and field pairings passed, and the original pixels returned after cache turnover. A local headless run took 5.52 seconds for 40 sequential random 128px renders. This includes image loading and is machine-dependent. The diagnostic made zero storage writes. Visual review covered the 52 proofs and 24 fixed examples, a sample of the full combination space.
