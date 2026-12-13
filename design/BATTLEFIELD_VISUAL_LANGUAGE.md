# CA.7B.5 Battlefield visual language

The PixiJS battlefield uses a thinner perimeter and a larger square-tile envelope. The dock, hand and score remain outside the tile grid. The transient turn banner sits above the battlefield. All presets share board coordinates for input, terrain, previews, combat and playback.

## Match Lab arena experiments

Open the PixiJS game with `?dev=1`, then **Game menu → Match lab → Arena dimensions**. Select **8×12**, **7×10**, **6×9**, **7×7** or **5×7** and restart. Restarting resets the Lab match. The selection stays in that Lab session. All alternatives to 8×12 are experimental pending owner playtesting.

The 7×7 board is limited by available width. Its tiles are about 26% larger per side than 8×12 and about 5% smaller than 6×9 at the same viewport. The opponent's hand and team strip follow the grid's top edge, while the action dock stays anchored.

The 5×7 readability preset uses the full height of the 8×12 board and about 97% of the width of 7×7. Its tiles are about 36% larger per side than 7×7 in the same viewport. Player artwork, numerals and status treatments scale with the tiles.

The smaller presets use connected, rotationally symmetric obstacle pairs. The 8×12 preset keeps its existing obstacle layout. The audit checked board bounds, home rows, terrain footprints, connectivity, pathfinding, line of sight, targeting, AI and PixiJS geometry. The engine already uses match dimensions for its rules. Draft Series, Exhibition, save validators and simulation defaults still use the original 8×12 factory. Lab matches never write progression checkpoints. Card statistics and rules are unchanged.

## On-field information

- Compact cards show larger portraits and bold Attack and Defence numerals. Cyan has a solid top rail and Magenta a split rail. Ready uses a pointed marker, spent a dash and reinforcing diagonal stripes. Inspection remains the detailed and accessible view.
- Status graphics sit between artwork and numerals. Shield uses a translucent barrier, Freeze tints the portrait and adds ice shards, and Enrage adds orange ink streaks. Chains, zigzags and chevrons show Ensnare, Fear and Inspire. Existing playback supplies activation, Shield break, thaw and release cues. Reduced-motion mode retains the persistent states and its existing cues.
- Both teams' Cover and Inspire fields stay on screen. The renderer uses engine aura sources and their clipped neighbourhoods, merging same-team tiles separately by effect. Shield motifs mark Cover and golden chevrons mark Inspire. Team accents and different motif positions identify overlapping sides. Actual beneficiaries are marked inside the compact cards using engine readouts. Movement and attack previews draw over the fields. Private setup uses the visible opening board only.

## Verification

Regression tests cover preset legality and connected obstacles, home-row and terrain placement, AI completion and attack legality on all boards, touch-coordinate boundaries and clipped or overlapping aura fields. Chromium touch emulation exercised deployment, Barricade placement, AI opening and a saved 8×12 progression resume. An isolated diagnostic render reviewed simultaneous statuses and overlapping fields at 360 × 800. Physical devices and balance are outside this verification.
