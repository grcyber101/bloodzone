# CA.7E.2 — Tactical visual language

The arena is physical. The tactical information is digital. The combat is visceral.

This is the authoritative owner-approved specification. E.2A implements TV.01–04 and awaits visual acceptance. TV.05–07 require later commissions. Preserve the [approved arena](LIVE_ARENA.md), illustrated steel, obstacles, Player art, statistics and physical lighting. Cyan signals possibilities, yellow marks selection and proposals, red identifies hostile targets and offence. These colours are independent of team branding. Pair colour with shape, pattern and direction. Avoid opaque washes, blanket glow, competing fields and instructional clutter.

## TV.01 — Tactical tracking brackets

Subtle cyan upper corners mark available Players. A brief acquisition draws four strong yellow corners onto the selected card. Indicate the actual remaining legal command on partially activated Players. Exhausted Players lose readiness. Respect deployment restrictions, active conditions and the engine’s Move and Attack sequence. Keep artwork and statistics in full colour.

## TV.02 — Deployment corridor

Illuminate the boundary of legal destinations with directional chevrons inside. Omit occupied, blocked and otherwise unavailable destinations. Show the proposed card translucently with yellow tracking brackets until the existing placement confirmation. Apply the same rules to Arena cards using their complete footprint.

## TV.03 — Tactical movement territory

A continuous cyan perimeter and light translucent tint follow reachable cells around cover, occupied positions and holes. Keep the original Player in place. Show the proposed path in yellow with directional chevrons and a restrained travelling accent. Preview the destination with a translucent Player until confirmation.

## TV.04 — Threat territory and target brackets

Segmented red edges with slight red tint show engine attack coverage. Bracket eligible enemies in red. Give a proposed ranged attack a distinct target lock and restrained directional line. Keep yellow brackets on the attacker. Preserve melee engagement and all automatic effects. Prefer one territory at a time.

## TV.05 — Integrated Status Rail (deferred)

Show every active condition simultaneously within each battlefield Player card. Use distinct ability and condition symbols in a stable order. No external rails, hidden icons, rotation, overflow counts or extra interaction. Protect Attack, Defence, team identification and selection. Keep innate abilities inspectable, reveal area influences contextually and reflect permanent stat changes in the actual figures. Combat playback should pair physical manifestations with these signals.

The current FighterStatus union has three distinct kinds (Shield, Freeze and Ensnared). Temporary reapplication refreshes duration. Before implementing, prove the maximum simultaneous display load including ability and area interactions under then-current rules, and validate the busiest case on crowded mobile rear rows.

## TV.06 — Live statistical preview (deferred)

Temporarily show predicted values in existing battlefield stat positions, visibly distinct from committed values. Include every reliably predictable affected Player, accounting for abilities and conditions, damage, healing, elimination and other supported effects. Never write to battle state before confirmation. Keep contextual Confirm and End Turn in the dock. No floating confirmations or popups.

## TV.07 — Arena lighting and tactical activation (deferred)

Proposed non-blocking timing for an ordinary turn change follows.

- 0–150 ms — clear previous overlays and update the active Coach.
- 150–400 ms — surge the active end’s physical lighting briefly with a distinctive electronic cue.
- 400–700 ms — acquire eligible Players digitally and illuminate refreshed Actions.
- After 700 ms — settle into a restrained active-team accent.

Reserve full-screen announcements for significant events. Never make input wait for the sequence.

## E.2A implementation record

- App.tsx and pixi/model.ts supply the current engine view, legal card targets, movement and retreat paths, attackVision, attackTargets and availability. Before the first opening pick, an affordable Player supplies the corridor. Arena chevrons identify legal anchors. The yellow outline covers the entire proposed object. Existing invalid-footprint feedback remains.
- pixi/tactics.ts emits only exposed edges of unique projected tile quads, including islands, concave edges and holes. pixi/tacticalArt.ts draws keyed lines and thin tints. pixi/terrainArt.ts outlines footprints. pixi/scene.ts attaches brackets to the moving card, caches terrain independently and uses the existing scene ticker, visibility, disposal and reduced-motion paths. Acquisition lasts 160 ms. The route tracer travels for 950 ms of a 1250 ms cycle. Static arrows remain with reduced motion.
- An advance or retreat chevron indicates available movement. A sight indicates an available attack after moving or holding. Editable movement during review is not another move. Charge and Momentum cannot grant a spurious move. Targets remain marked during movement without a second competing field. Existing targeting and resolution govern melee. No new automatic target selection, command, damage prediction, sound, turn transition or save data was added.
- playtest/ArenaLab.tsx and tacticalDemo.ts mount the playable App with deterministic in-memory battles. matchPreferences.tsx and pixi/useMatchAudio.ts isolate preferences and sound in these rehearsals. Open [the Lab](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=readiness), use Menu for the external selectors and Reset rehearsal to discard edits. The original static Lab scenes remain available.

## Review scenarios

Append the indicated tactic to `?dev=arena&tactic=`. Each row is an open owner check.

| Check | Rehearsal | Inspect |
| --- | --- | --- |
| AC.01 | readiness | Compare ready C5 and D5 with spent B7 and waiting E7. Select C5. |
| AC.02 | deploy, player, footprint | Check holes, D7 placement, E1 two-by-two coverage and Cancel. |
| AC.03 | move | Trace the cyan contour around occupied cells and cover. |
| AC.04 | route | Follow the bend from C5 to E2 and compare origin with destination. |
| AC.05 | attack | Compare segmented coverage with the actual bracketed enemies. |
| AC.06 | lock | Inspect D2 and the attacker. Check a close attack in Match Lab. |
| AC.07 | dense | Select Identical colours and inspect adjacent rear-row cards on a short phone. |
| AC.08 | [Match Lab](https://grcyber101.github.io/bloodzone/?dev=1) | Inspect, deploy, cancel, confirm and play a turn. Resize and repeat with reduced motion. |

## Verification and limitations

- 557 tests in 49 files and the production build passed. pixi/tactics.test.ts covers projected edges, holes, diagonals, rotated path direction, readiness, remaining commands, lock priority, footprint legality and immutable previews.
- scripts/check-tactics.cjs exercised all nine scenarios, identical colours, cancellation, confirmation, single-canvas teardown and unchanged storage in Edge. A pending route survived resize and return. Two reduced-motion frames matched byte for byte. scripts/check-live-pit.cjs also exercised live input, hand inspection, drag, melee against Shield, ranged fire, movement, terrain, Cryo Blast, reinforcement, legacy dimensions, asset retry and Qualifying resume. Combat cases use controlled starting positions.
- Captures outside Git in Desktop/BLOODZONE-ArenaLab/{tactics,live-pit} cover 320 × 568, 360 × 800, 390 × 844, 430 × 932 and desktop 1366 × 900. Visual review included the rear ranks with identical logos, projected footprint, route, lock and live ranged preview. Strengthened thin corners against matching card trim. Dense adjacent rear cards at 320 remain the most demanding owner check.
- A local headless Edge route sample at 390 × 844 measured median frame callbacks of 18.1 ms before and after six alternating resizes, one gameplay canvas and collected JS heap of 10.24 then 11.10 MiB. This short sample cannot establish long-session memory stability or GPU costs. No physical phone or exhaustive ability permutation testing. No intended rule or art changes.
