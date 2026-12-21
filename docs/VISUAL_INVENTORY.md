# CA.7J.1 · Complete Visual Inventory

CA.7J.1 and the CA.7J.2 collaborative review are complete. This document records the original evidence. See [Visual Standards](../design/VISUAL_STANDARDS.md) for subsequent decisions. The owner accepted CA.7H.2 and CA.7H.2R after 8/8 refined opening checks at `baa5c71ec471653e4396e3ab4905b89c53a56295`. This is the captured revision. Group F includes deferred Professional Match Entry and the unfinished Live Arena and Match Results. Inclusion does not indicate acceptance. See the [roadmap](../design/FEATURE_COMPLETENESS.md).

The external BLOODZONE-Visual-Audit ZIP contains an offline index.html gallery, screen and source index, PNGs, 40 screen sheets, 27 control details on three sheets, computed CSS geometry, 16 source plates, technical observations and a JSON manifest. No screenshots are shipped in the game. The image inventory covers all 177 public and bundled source images, including retained alternatives, and lists two fonts.

| Series | Captures | Scope |
|---|---:|---|
| A | 16 | Spaceport rotation, menu states, support, CRT and welcome |
| B | 15 | Recruitment, roster, stadium, confirmation and elimination |
| C | 15 | Studio, signing, trade, branding and registration |
| D | 18 | Three franchises, reserved and empty slots, lockers, restrictions |
| E | 16 | Wrapper timeline, inventory, offers, decline and exchange |
| F | 15 | Entry, arena, overlays, professional and Qualifying outcomes |
| G | 19 | Recovery, archived progress, migration, inspection and help |
| R | 18 | Six representative views at each additional size |

## Method and boundaries

Local Chromium touch emulation at 390 × 844 CSS pixels and DPR 2, rotated for A08. R repeats menu, carousel, locker, pack, offers and brand at 320 × 568, 360 × 640 and 430 × 932. Each journey runs in an ephemeral context on the local game route using module imports of isolated fixture data. No persistent browser profile. F stages adjacent units and completed results. G includes deliberately invalid local checkpoints and simulated quota failures. E02–06 seek the real animation. No overlay stripping, restyling or retouching.

The hand zones in B02, B05, D04 and E07 all start at y=691.7 and measure 390 × 152.3. The associated buttons end at different heights. The same 146.8 × 209.2 offers start at y=123.5 in B02 and E07 and at y=138 in C04. Navigation, logo widths and confirmation patterns vary. These are measurements only. The original inventory made no design decisions.

Developer tools and maintenance-only renderers are outside the player inventory. Device keyboards, hardware-specific failures, cross-tab races and every possible card or animation permutation were not captured. Request lists can include prefetched art. Canvas internals are documented visually rather than as DOM metrics.

## Repeat captures

Use local Vite on 127.0.0.1:5173. Supply playwright-core and sharp via an external Node tool directory on NODE_PATH and CHROME_PATH for Chromium. No package changes required. Set AUDIT to a new absolute output directory outside the repository.

1. Run `node scripts/visual-audit.cjs` or pass journey names such as `menu pack pitch size320`. Retry individual journeys if machine load interrupts a timed capture. Check the actual PNGs. Live activity and offers can vary.
2. Run `node scripts/visual-inventory.cjs` after all journeys. AUDIT_REV defaults to the current Git revision. Override only when packaging previously captured evidence. This produces the gallery, sheets, extracts, indexes and manifest. The narrative start guide, layer notes and technical observations are separate editorial files in the delivered ZIP.
3. Check dimensions, hashes, labels, viewport state and unusual cases before archiving. Preserve the source PNGs independently of review thumbnails.

The production build passed. Default concurrency hit the 15-second AI smoke timeout twice. The complete suite passed with two workers, 492 tests in 44 files, with no timeout or test changes.
