# CA.7B.5 Battlefield visual language

The PixiJS battlefield sizes square tiles from the canvas's usable width divided by the column count. Its height follows the row count. The team strips, action dock and hands are positioned from that board geometry. The HUD uses a horizontal artwork coordinate system with a fluid height. There is no fixed whole-scene aspect ratio. The transient turn banner sits above the battlefield.

The layout compacts the two hands before reducing tile size where the available vertical space requires it. The turn dock retains a 44 CSS pixel touch height. When the board can fill the available width it sits flush to both edges. Input, terrain, previews, combat and playback consume the same layout geometry. Resizing updates the scene and cancels any in-progress gesture.

## Match Lab arena experiments

Open the PixiJS game with `?dev=1`, then **Game menu → Match lab → Arena dimensions**. Select **8×12**, **7×10**, **6×9**, **7×7** or **5×7** and restart. Restarting resets the Lab match. The selection stays in that Lab session. All alternatives to 8×12 are experimental pending owner playtesting.

The 7×7 preset is the focus for owner playtesting. With sufficient height and a usable width of 390 CSS pixels, it measures 390×390 with tiles of about 55.7 CSS pixels. Player artwork, numerals and status treatments scale with the tiles.

The smaller presets use connected, rotationally symmetric obstacle pairs. The 8×12 preset keeps its existing obstacle layout. The audit checked board bounds, home rows, terrain footprints, connectivity, pathfinding, line of sight, targeting, AI and PixiJS geometry. The engine already uses match dimensions for its rules. Draft Series, Exhibition, save validators and simulation defaults still use the original 8×12 factory. Lab matches never write progression checkpoints. Card statistics and rules are unchanged.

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
