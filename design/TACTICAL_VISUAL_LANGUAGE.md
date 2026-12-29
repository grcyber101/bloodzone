# CA.7E.2 — Tactical visual language

The arena is physical. The tactical information is digital. The combat is visceral.

This is the authoritative owner-approved specification. The owner formally accepted CA.7E.2A at `e199876b8555788a23ddbc1cf1c9424b4cc7fc71` with 8/8 checks passed. Preserve the [approved arena](LIVE_ARENA.md), illustrated steel, obstacles, Player art, statistics and physical lighting. Cyan signals possibilities, yellow marks selection and proposals, red identifies hostile targets and offence. These colours are independent of team branding. Pair colour with shape, pattern and direction. Avoid opaque washes, blanket glow, competing fields and instructional clutter.

## TV.01 — Tactical tracking brackets

Subtle cyan upper corners mark available Players. A brief acquisition draws four strong yellow corners onto the selected card. Indicate the actual remaining legal command on partially activated Players. Exhausted Players lose readiness. Respect deployment restrictions, active conditions and the engine’s Move and Attack sequence. Keep artwork and statistics in full colour.

## TV.02 — Deployment corridor

Illuminate the boundary of legal destinations with directional chevrons inside. Omit occupied, blocked and otherwise unavailable destinations. Show the proposed card translucently with yellow tracking brackets until the existing placement confirmation. Apply the same rules to Arena cards using their complete footprint.

## TV.03 — Tactical movement territory

A continuous cyan perimeter and light translucent tint follow reachable cells around cover, occupied positions and holes. Keep the original Player in place. Show the proposed path in yellow with directional chevrons and a restrained travelling accent. Preview the destination with a translucent Player until confirmation.

## TV.04 — Threat territory and target brackets

Segmented red edges with slight red tint show engine attack coverage. Bracket eligible enemies in red. Give a proposed ranged attack a distinct target lock and restrained directional line. Keep yellow brackets on the attacker. Preserve melee engagement and all automatic effects. Prefer one territory at a time.

## TV.05 — Integrated Status Rail

Show every active condition simultaneously within each battlefield Player card. Use distinct ability and condition symbols in a stable order. No external rails, hidden icons, rotation, overflow counts or extra interaction. Protect Attack, Defence, team identification and selection. Keep innate abilities inspectable, reveal area influences contextually and reflect permanent stat changes in the actual figures. Combat playback should pair physical manifestations with these signals.

The E.2B audit below establishes the rail requirement.

## TV.06 — Live statistical preview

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

## E.2A review scenarios

Append the indicated tactic to `?dev=arena&tactic=`. All eight checks passed.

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

## E.2A verification and limitations

- 557 tests in 49 files and the production build passed. pixi/tactics.test.ts covers projected edges, holes, diagonals, rotated path direction, readiness, remaining commands, lock priority, footprint legality and immutable previews.
- scripts/check-tactics.cjs exercised all nine scenarios, identical colours, cancellation, confirmation, single-canvas teardown and unchanged storage in Edge. A pending route survived resize and return. Two reduced-motion frames matched byte for byte. scripts/check-live-pit.cjs also exercised live input, hand inspection, drag, melee against Shield, ranged fire, movement, terrain, Cryo Blast, reinforcement, legacy dimensions, asset retry and Qualifying resume. Combat cases use controlled starting positions.
- Captures outside Git in Desktop/BLOODZONE-ArenaLab/{tactics,live-pit} cover 320 × 568, 360 × 800, 390 × 844, 430 × 932 and desktop 1366 × 900. Visual review included the rear ranks with identical logos, projected footprint, route, lock and live ranged preview. Strengthened thin corners against matching card trim. Dense adjacent rear cards at 320 remain the most demanding owner check.
- A local headless Edge route sample at 390 × 844 measured median frame callbacks of 18.1 ms before and after six alternating resizes, one gameplay canvas and collected JS heap of 10.24 then 11.10 MiB. This short sample cannot establish long-session memory stability or GPU costs. No physical phone or exhaustive ability permutation testing. No intended rule or art changes.

## CA.7E.2B — Tactical Intelligence · awaiting owner review

### Audit of current mechanics

The maximum simultaneous rail load is **three distinct stored conditions**. The engine's FighterStatus union, grant and damage handlers and team-turn expiration agree. Shield can be granted to a frozen, ensnared survivor. Repeated Shield grants retain one charge. The next positive damage event consumes it. Freeze blocks voluntary action without disabling passives. Ensnared limits movement and Retreat to one and can be inflicted through a Shield. Both timed conditions refresh independently and expire at the end of the affected team's next full turn. A refresh leaves the same symbol in place. No duration, ability count or graphical cap determines the rail length.

| Other mechanic | Representation |
| --- | --- |
| Enrage, Charge | A conditional flank accent and deployment readiness cue. Effective stat changes use the actual figures. |
| Inspire, Fear, Cover | Selecting or inspecting a source reveals its eight neighbouring cells clipped at the board edge. Walls do not cancel influence. Effective ally boosts, hostile penalties, grants, suppression and protection follow fighterTraits and fighterReadout source IDs. The strongest like modifier wins. Cover sources cannot protect one another. |
| Rally, Counter, Aftershock, Ensnare | Event-triggered changes appear through the resulting stats, condition changes and knockouts. Innate definitions remain inspectable. |
| Momentum, Retreat | Follow the editable attack chain or movement choice. Never assume an optional follow-up. |
| Armour, Firepower, healing and permanent grants | Current Attack and Defence include effective modifiers. Armour also raises maximum Defence. No extra upgrade badges. |
| Arena | Electro Grid deals entry damage. Power Station affects Attack while occupied. Launch Pad affects movement eligibility. Solid structures constrain play. None adds a stored condition by itself. |

### Implementation and boundaries

- src/ui/App.tsx memoises a comparison between the visible committed board and the already isolated engine plan. Use planCard for valid ready proposals, the confirmation state for a complete activation, or the resolved prefix for Momentum, Retreat and shot edits. During move editing exclude the previous route. A missing, blocked or invalid proposal yields no speculative values. No new simulation, RNG, playback, persistence, economy or AI path runs during comparison.
- src/ui/pixi/intelligence.ts joins units by ID and compares effective Attack via fighterTraits, current Defence and condition sets. model.ts carries the comparison separately from legal picking and playback. A multi-step draft may omit a victim from targeting. scene.ts then draws its retained card without reintroducing a blocker. The scoreboard still follows committed playback. Confirmation relinquishes all predicted styles to event snapshots. Cancelling restores the baseline.
- railArt.ts draws shield, crystal and linked restraints in that order. Gold with a plus means pending application. A red slash keeps an expiring or consumed symbol visible. Yellow cut-corner wells with dark type replace changed numbers. A red KO replaces Defence for a predicted elimination. cardArt.ts keeps legacy digits over the wells. tacticalArt.ts shortens the crosshair only where it would cross the rail. No stat popups, extra textures, new timers, additional input or size changes. The existing scene owns graphics, visibility, reduced motion, resize and teardown.
- src/ui/playtest/tacticalDemo.ts uses in-memory positions. Counter and Aftershock examples grant existing Mechanics deck abilities to diagnostic targets. These demonstrate engine effects and do not change Core Set definitions. Only selected legal outcomes are forecast. Unchosen Rally recipients, future attack choices, opening reveal interactions with hidden opposing plans, future turns and AI choices are deliberately excluded. Immediate plays retain their existing commitment timing. A status that changes and returns to its initial state within a chain has no net change marker. Playback shows the intermediate events.
- This work changes tactical display only. The original card illustrations, including existing symbol-only portraits, are unchanged. Combat spectacle and living stadium work are deferred. TV.07 requires a separate E.2C commission.

### Reproducible review

Use `?dev=arena&tactic=` followed by the indicated name. Menu opens the external controls. Reset rehearsal recreates the original state. The following checks await the owner.

| Check | Rehearsal | Inspect |
| --- | --- | --- |
| AC.01 | conditions | Compare A1 Shield, F3 Freeze and D2 Ensnared. |
| AC.02 | stacked | Verify all three conditions on adjacent rear cards. B1 remains selectable with two. |
| AC.03 | apply, absorption | Confirm Cryo Blast, then compare proposed and consumed Shield in the second rehearsal. |
| AC.04 | influence | Inspect the Captain at D5, then change selection and watch the field clear. |
| AC.05 | lock, boost | Compare the temporary Defence or Attack well with its committed styling. |
| AC.06 | chain | Confirm D2 elimination and compare C2 and E2 with the forecast of 3 Defence each. |
| AC.07 | heal, absorption | Cancel Medkit at C5 to restore 7/12 from 4/16. Retarget D2 to F3, return and confirm. |
| AC.08 | stacked | Choose Identical colours, then View arena. Compare hostile corners, command marker and rear-row rail. |
| AC.09 | ?dev=1 | Inspect, deploy, cancel, confirm and play. Verify resume in a normal match. |

### Verification

- 568 Vitest tests in 50 files passed, including 11 new src/ui/pixi/intelligence.test.ts cases for deterministic engine agreement, secondary damage, identity, immutability, refresh, expiry, restoration, entry damage and aura changes. Production TypeScript and Vite build passed.
- scripts/check-tactics.cjs passed in headless Edge at 320 × 568, 360 × 800 with reduced motion, 390 × 844, 430 × 932 and 1366 × 900 desktop. Checks include changed targets, cancel, commit, unchanged score during KO prediction, save isolation, resize, static reduced-motion route and canvas teardown. Additional confirmations verified Aftershock (5–4 to 5–3, both survivors at 3), Cryo Blast and Medkit. scripts/check-live-pit.cjs passed with real Match Lab input from controlled combat positions, setup, legacy size, renderer retry and Qualifying resume.
- Full-frame captures outside Git are under Desktop/BLOODZONE-ArenaLab/intelligence, with live gameplay in its live subdirectory. Visual inspection at native browser sizes covered all five viewports. The 320 rear rail is the tightest case. All symbols fit but fine chain and crystal details need physical-phone review. No physical device, exhaustive ability chain, sustained GPU or long-session test was performed.
- A 390 × 844 local headless Edge Aftershock sample measured median animation-frame intervals of 18 ms before and after six resizes. Collected JS heap measured 10.38 then 10.88 MiB, with one gameplay canvas. This is a short browser sample only.
