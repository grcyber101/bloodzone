# CA.7F.4A • Emblem Lab

[Open the development Lab](https://grcyber101.github.io/bloodzone/?dev=emblems). The query selects a lazy diagnostic before GameModes mounts. Menu returns to the normal entry. Changes live in memory until exit. The production emblem list, save format and team registration remain separate.

## Review

CA.7F.4A.1 artistic direction is approved. The [reference directory](../design/references/ca7/emblems/) awaits the original concept sheets, which were unavailable during implementation. The prototype interprets the owner's brief, the [Creative Bible](../design/CREATIVE_BIBLE_CA7.md) and the ink, helmet and serpent treatments in the existing [header reference](../design/references/ca7/match-header.png). Direct fidelity comparison is pending. Hold library expansion and registration integration for owner review.

Use the four selectors beside their individual proofs. Compare the assembled mark at 256, 128, 64 and 32 CSS pixels on Light, Dark or Broadcast. The latter uses the menu sky. Disabled swatches indicate the other team colour. Randomise Emblem samples valid choices. Reset restores the crimson and turquoise winged skull. Configuration exposes the six IDs.

## Composition contract

[emblem.ts](../src/ui/emblems/emblem.ts) defines the stable, case-sensitive IDs. No transform controls or additional fields are valid.

| Field | Values |
| --- | --- |
| foundation | shield, ring, diamond |
| background | none, chevrons, burst, split |
| decoration | none, wings, blades, bolts |
| insignia | skull, alien, robot, serpent |
| primary and secondary | Two distinct palette keys |

The 3 × 4 × 4 × 4 choices give 192 structures. The ten provisional swatches make 90 ordered colour pairs. Competitive contrast rules remain open.

Use a 1024-unit square centred at (512, 512). Tight plates retain their aspect ratio. Decorations sit behind the silhouette with a 1000-unit longest side and 12-unit minimum outer clearance. Wings sit 44 units higher. The shield, ring and diamond span 720, 728 and 760 units respectively before optical adjustment. Scale the central group by 1.22 without supporters, 0.94 with wings, 0.9 with bolts and 1 with blades. The four heads have individually balanced sizes, lifted 24 units on the shield before scaling. Projecting horns and jaws may break the inner border deliberately.

## Artwork and rendering

Each of the thirteen designs was generated independently with imagegen. Use bold red and turquoise spot areas, black hatchwork and warm ivory cuts. Export isolated transparent art for the supporters, frames and mascots. Patterns are full-bleed square prints whose runtime transparency comes from the selected frame's aperture. The [production files](../public/assets/ca7/emblems/) are lossless WebP coverage plates. Their raw false colours are intentional.

For this prototype an offline Node/Sharp export trimmed transparent margins, normalised scale, reinforced silhouette ink and separated colour coverage. The source red and turquoise intensities remaining after extracting near-neutral light become primary and secondary coverage. Red, green and blue bytes of each exported plate store primary, secondary and ivory weights respectively. The remaining weight represents fixed black ink. Alpha stores opacity. Preserve antialiasing, cut lines and halftones. Never apply a whole-image tint or lossy conversion. Three extra black alpha masks come from filling each closed frame's transparent centre and extending five pixels beneath the edging. Keep mask and frame bounds identical.

[createEmblemRenderer](../src/ui/emblems/renderEmblem.ts) returns an asynchronous draw function taking configuration, optional output size and optional isolated layer. It outputs a transparent canvas suitable as a future texture source. It clips pattern ink to the mask with source-in, paints the frame, places supporters behind it and draws the insignia last. An absent pattern leaves a black field. The renderer reuses AssetPool for decoded coverage (24 MiB) and colour variants (16 MiB), with in-flight deduplication and least-recently-used eviction. These ceilings cover cached pixels only. The Lab resamples one master for all display sizes, clears scratch backing stores, ignores superseded results and releases the renderer on exit. No ticker or animation loop runs.

After approval, add one isolated illustration per new ID, compile its coverage and any matching mask, set optical bounds in composition, extend ID and combination tests, then inspect every pairing against three grounds. Keep existing IDs stable. Fine ink lines naturally merge at 32px. Close colour pairs can reduce contrast.

## Verification

Run npm test and npm run build. With Vite on port 5173, playwright-core available and CHROME_PATH pointing to Chromium, run node scripts/check-emblems.cjs. It uses an isolated browser context and the local Vite modules to exercise all structures, aperture consistency, cache turnover, colour exclusion, optional layers, preview sizes, reset, storage isolation and Menu return. Short portrait screens scroll to the lower controls. Physical hardware and long-session memory profiling remain separate checks.
