# Battlefield visual language

[CA.7E.1R](../docs/ARENA_ATMOSPHERE.md) projects the square logical board into a shallow frontal view. The original CA.7B.5 measurements below describe the earlier overhead layout.

The PixiJS battlefield sizes square tiles from the canvas's usable width divided by the column count. Its height follows the row count. The team strips, action dock and hands are positioned from that board geometry. The HUD uses a horizontal artwork coordinate system with a fluid height. There is no fixed whole-scene aspect ratio. The transient turn banner sits above the battlefield.

The layout compacts the two hands before reducing tile size where the available vertical space requires it. The turn dock retains a 44 CSS pixel touch height. The projected edges leave room for the rails. Input, terrain, previews, combat and playback consume the same layout geometry. Resizing updates the scene and cancels any in-progress gesture.

## Match Lab arena experiments

The owner approved 7×7 as the standard for all new matches. To experiment with **8×12**, **7×10**, **6×9** or **5×7**, open the PixiJS game with `?dev=1`, then **Game menu → Match lab → Arena dimensions** and restart. The choice stays in that Lab session and never writes progression checkpoints.

With sufficient height at 390 CSS pixels wide, the board is 390 pixels tall and tapers from 374.4 pixels near the Coach to 329.55 at the far edge. Player artwork, numerals and status treatments scale with the tiles.

All presets use connected, rotationally symmetric obstacle pairs. Draft Series, Exhibition and headless simulation all start new matches on the standard board. Checkpoint validators accept the original 8×12 geometry with its original obstacles and keep that geometry fixed for the rest of the saved match. The audit covered board bounds, home rows, terrain footprints, connectivity, pathfinding, line of sight, targeting, AI and PixiJS geometry. Card statistics, abilities and Action costs carry forward.

## On-field information

- Compact cards show larger portraits and bold Attack and Defence numerals. Cyan has a solid top rail and Magenta a split rail. Ready uses a pointed marker, spent a dash and reinforcing diagonal stripes. Inspection remains the detailed and accessible view.
- Status graphics sit between artwork and numerals. Shield uses a translucent barrier, Freeze tints the portrait and adds ice shards, and Enrage adds orange ink streaks. Chains, zigzags and chevrons show Ensnare, Fear and Inspire. Existing playback supplies activation, Shield break, thaw and release cues. Reduced-motion mode retains the persistent states and its existing cues.
- Both teams' Cover and Inspire fields stay on screen. The renderer uses engine aura sources and their clipped neighbourhoods, merging same-team tiles separately by effect. Shield motifs mark Cover and golden chevrons mark Inspire. Team accents and different motif positions identify overlapping sides. Actual beneficiaries are marked inside the compact cards using engine readouts. Movement and attack previews draw over the fields. Private setup uses the visible opening board only.

## Verification

Regression tests cover preset legality and connected obstacles, home-row and terrain placement, AI completion and attack legality on all boards, touch-coordinate boundaries and clipped or overlapping aura fields. Chromium touch emulation exercised deployment, Barricade placement, AI opening and a saved 8×12 progression resume. An isolated diagnostic render reviewed simultaneous statuses and overlapping fields at 360 × 800. Physical devices and balance are outside this verification.

Chromium measurements after the responsive layout change. Values are CSS pixels per tile side.

| Arena | 360×800 | 390×844 | 430×932 |
| --- | ---: | ---: | ---: |
| 8×12 | 44.06 | 46.53 | 52.18 |
| 7×10 | 51.43 | 55.71 | 61.43 |
| 6×9 | 58.75 | 62.04 | 69.57 |
| 7×7 | 51.43 | 55.71 | 61.43 |
| 5×7 | 72.00 | 78.00 | 86.00 |

The 7×7 board filled all three usable widths. The short 390×600 viewport narrowed the board and kept the dock and hands visible. The responsive browser check exercised touch drag, placement, hold inspection and resizing within the same match.

The adoption check repeated those interactions at emulated DPR 3. At 390×600 the board measured 314.4 CSS pixels, with 44.9 CSS pixel tiles. At 390×844 with simulated 12-pixel side insets and 24/18-pixel top/bottom insets, the board filled the usable 366-pixel width with 52.3 CSS pixel tiles. PixiJS capped the backing canvas at DPR 2.
