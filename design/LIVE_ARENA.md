# Live Arena — CA.7E.2C

[Single-player RC2](../docs/RC2.md) supersedes RC1 for opening income, AI calibration, Core tuning, arena recovery and sound. Release approval remains with the owner.

The [release record](../docs/RELEASE_CANDIDATE.md) covers the subsequent combat, living venue, sound and result work. The in-pit reveal reads the existing receipt after playback. It never settles a match. Standard 7×7 matches use the integrated frame. Legacy boards keep their original framing.

**CA.7E.2 closed.** Owner accepted 2A (8/8), 2B (9/9) and 2C (9/9 at `3a0717558936175170498db8f48f70aa69a7c095`). Earlier pending gates below are historical. See [single-player RC](../docs/RELEASE_CANDIDATE.md) for subsequent engineering checks.

The owner accepted E.1A direction and E.1B artwork, then formally accepted E.1C at `f88572328b1a7266a0a00f5938703d1d8f336508` with all eight checks passed. The Lab is the visual authority. The owner formally accepted CA.7E.1D at `446632f333c579fcdfcabb7bfbd7cf67c8dabf27` after all eight checks passed.

## Tactical Foundations

The owner formally accepted CA.7E.2A at `e199876b8555788a23ddbc1cf1c9424b4cc7fc71` with 8/8 checks passed.

[CA.7E.2 tactical language](TACTICAL_VISUAL_LANGUAGE.md) governs tracking, deployment, movement and targeting. Use [interactive rehearsals](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=move) for the same engine, dock and Pixi rendering as playable matches, with session-only state.

## Tactical Intelligence

The owner formally accepted CA.7E.2B at `8b9fb10b8ace2ce73dd4d0aff83a4f051715e28a` with 9/9 checks passed.

TV.05–06 use the playable scene and the same isolated rehearsals. Compare [dense status rails](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=stacked) with [Aftershock](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=chain). Confirm to compare the yellow projected wells with the committed values. The [implementation record](TACTICAL_VISUAL_LANGUAGE.md) covers the effect audit, lifecycle, measurements and open checks. The Lab, static arena, team art and live matches retain their existing projection and assets.

## Tactical Transitions and Cohesion · awaiting owner review

TV.07 replaces the ordinary round banner with illumination from the active pit rail, a relay cue, and coordinated accents on cyan tracking markers and the existing Actions gauge. The HUD updates on the authoritative snapshot. Play never waits for light or sound. See the [technical record and integrated checks](TACTICAL_VISUAL_LANGUAGE.md).

Open [mixed readiness](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=turns), [crowded ranks](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=ranks), [opening](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=kickoff) or [restored opponent](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=restored). Menu reveals the external controls on phones. Advance turn alternates sides through the engine with automated opponent play suppressed only in these rehearsals. Reset rehearsal recreates the initial position. The sound and motion switches are local to the Lab and respect global mute and device motion preferences.

## Playable review

Open [Match Lab](https://grcyber101.github.io/bloodzone/?dev=1). Inspect the ten-card fan, deploy a Runner and confirm. Commit setup, play the opening turn, then try the Arena, Mechanics and Special test decks through Menu → Match lab. For isolated progression, [load Qualifying](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=opening) or [load three professional teams](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=proReview). Loading a fixture replaces development progress. Check Collision on a new professional match and direct arena entry after resume.

## Integration

- Standard 7 × 7 Pixi matches share ArenaFrame, its responsive grid, pitGeometry and pitArt with the Lab. The live scene measures the grid slot, fits the two rails, and uses the same projected row height for picking, combat, paths, ghosts and terrain. Nonstandard Match Lab dimensions and legacy 8 × 12 saves retain the preceding venue and square tile mapping.
- App supplies playback counts and existing match identities. Unnamed teams retain side and Coach role fallbacks. Only the opponent hand count reaches the fan. The live Pixi hand keeps its gesture capture, abbreviated labels, affordability shading and deployment previews. Dock controls use the existing command callbacks, with contextual Undo, Cancel, edit and ready fighter selection. Extra Action segments and a numeral handle pools above five.
- The existing prediction path warms the scene. Standby guards frame assets, both Logos and the first Pixi paint. The existing gameplay ticker handles combat and gestures. Static panels have no independent animation loop. Resize rebuilds the floor and aligns hit mapping. Existing visibility pause, context failure, retry and teardown remain in place. No engine, save format, settlement or AI changes.

## E.1D verification

551 tests across 48 files and the production build passed. venueLayout tests project and pick all 49 cells at three offsets across five sizes and check all 96 legacy centres. Edge automation used 320 × 568, 360 × 800, 390 × 844, 430 × 932 and a portrait stage on 1366 × 900 desktop. Empty Lab and opening live pit dimensions agreed within one CSS pixel. The live side uses real opening hands, setup eligibility and team data.

Run the following scripts with playwright-core, CHROME_PATH and local Vite on port 5173. Set EVIDENCE to a directory outside Git for captures.

- check-live-pit.cjs exercises Match Lab inspection, placement, cancellation, drag, legacy dimensions, a blocked steel texture and retry, Qualifying entry and resume. Browser-only controlled positions exercise movement, melee versus Shield, ranged attacks, Electro Grid, Cryo Blast and reinforcement down to an empty hand. Only the initial state is supplied by the test.
- check-arena-lab.cjs covers visual fixtures and storage isolation. check-compete.cjs and check-collision-entry.cjs cover all stake levels, committed identities, interrupted entry, visibility and mute. check-professional.cjs plays through Scrim and Skirmish against AI via accessible controls, including checkpoints, settlement and return to the correct franchise.
- In a headless Edge 390 × 844 opening scene, a 60-interval animation frame sample had a median of 18 ms before and after six alternating short/tall resizes. Collected JS heap measured 9.11 then 9.63 MiB with one gameplay canvas. This measures browser callbacks and JS heap only. Physical devices, peak GPU usage and every possible ability combination remain unverified.

Further status and statistical presentation, spectacle, living crowds and result artwork remain separate work.

## Accepted E.1C Lab


Open [Live Arena Lab](https://grcyber101.github.io/bloodzone/?dev=arena). Menu reveals fixture controls below the portrait frame or beside it on desktop. Choose a scene and two identities, then use View arena. Reload resets the Lab. In the original static scenes, End Turn and Confirm illustrate the same dock position without dispatching commands.

- Compare the default 4–3 scene with [01-master.png](references/ca7/arena-e1c/01-master.png). Check the stadium crop, centred scores, physical card depth and readable Attack and current Defence.
- Compare empty, opening, dense and pending-action states. Hold and slide across the ten-card hand, release or use Enter and Escape. Check the last card and disabled opponent-turn action.
- Compare the twelve franchise identities, complex Logos, similar or identical colours and long multilingual fixtures. The names and Logos are independent of the illustrative rosters. Home and away retain consistent cyan and red card edging even for identical club palettes.

## Composition and preparation

The [eight originals and manifest](references/ca7/arena-e1c/README.md) remain outside the build. With Sharp available, run `node scripts/prepare-arena-lab.cjs` from the repository root. The isolated stadium (03) retains its aspect ratio with a responsive crop and the official wordmark over the central sign. Stadium 02 guides the atmosphere. The narrow portrait frame prioritises playable width over the master’s broad side walls. Mirrored shoulders, repeated wall sections, corners and separate rails from 04 follow the projected tile edges.

The Lab projects 49 individually textured meshes using the existing symmetrical board transform with depth fitted to the available space. Six rectified steel samples and one corner warning from 05 keep the original ink density. Sheet 06 is supplementary. The central painted initials are omitted. The two physical pieces from 07 use traced alpha masks and independent contact shadows at B3 and F5. Sheet 08 guides the thinner live broadcast strips. Shared full card faces and backs replace the master’s illustrative cards. The hand uses the existing inspection hook. Scores derive from deployed Players and current Defence reflects fixture damage.

## Runtime budget

The Lab and playable standard matches share these WebPs. Shared scene readiness, both rendered emblems and the first Pixi paint gate reveal. The renderer draws on mount and resize without a ticker. Teardown disconnects the observer and destroys the stage and renderer. Pixi retains the finite shared texture set. Estimates below exclude shared cards, fonts, Logos, GPU copies, framebuffers and browser overhead.

| WebP | Pixels | File bytes | RGBA8 bytes |
|---|---|---:|---:|
| barricade.webp | 256 × 169 | 25786 | 173056 |
| block.webp | 256 × 212 | 33286 | 217088 |
| corner.webp | 280 × 258 | 29664 | 288960 |
| front.webp | 1112 × 182 | 68376 | 809536 |
| rear.webp | 976 × 140 | 51580 | 546560 |
| shoulder.webp | 348 × 182 | 27274 | 253344 |
| stadium.webp | 1320 × 743 | 681132 | 3923040 |
| steel0.webp | 160 × 160 | 9762 | 102400 |
| steel1.webp | 160 × 160 | 10358 | 102400 |
| steel2.webp | 160 × 160 | 12056 | 102400 |
| steel3.webp | 160 × 160 | 10504 | 102400 |
| steel4.webp | 160 × 160 | 10408 | 102400 |
| steel5.webp | 160 × 160 | 10058 | 102400 |
| wall.webp | 212 × 458 | 47122 | 388384 |
| warning.webp | 160 × 160 | 9448 | 102400 |
| Total | | 1036814 | 7316768 |

## E.1C verification

545 automated tests passed and the production build succeeded. Run `node scripts/check-arena-lab.cjs` with playwright-core, CHROME_PATH, an optional EVIDENCE directory and Vite on port 5173. Edge checks covered 320 × 568, 360 × 800, 390 × 844, 430 × 932 and 1366 × 900 desktop. Checks include layout, hand bounds, score, fixture changes, touch skimming on emulated phones, keyboard inspection, asset responses and unchanged local storage. The smallest Coach labels merit owner review. Physical device performance and peak GPU memory remain unmeasured.

## Historical CA.7E.1R

The owner declined the Artistic Renaissance implementation at `ba541d6`. The owner also declined the header at `af0af56`. The [supplied print](references/ca7/match-header.png) is the authoritative header reference. The new assembly awaits owner review.

## Match Header

Environment iteration is paused. Keep the eclipse stadium available. The header alone carries the rivalry. Centre the official wordmark over live scores facing across a hand-lettered VS flash, place a concise competition caption below and give each side an emblem, name and optional Coach line. The Pixi arena moves Menu to the left end of the Coach dock and drops LIVE.

[MatchHeader](../src/ui/pixi/MatchScoreboard.tsx) takes left and right identity data, counts, optional score effects and a competition label. The MatchScoreboard adapter derives warnings and elimination from playback. A future live registration preview must pass the evolving registration identity directly into MatchHeader, without creating a match or saving a team. Keep scores and emblems fixed while measuring names for up to two lines and Coach labels for one. Preserve full text and the existing 24-character save limit.

Registered teams use their stored colours and emblem. Missing names fall back to a supplied abbreviation or the arena side. The viper and helmeted skull are broadcast illustrations for sides without an emblem. Coach labels identify roles when no name exists. Qualifying numbers include prior draws.

The generated WebP layers in `public/assets/ca7/arena/` are the neutral cosmic print (`orbit`), independent `viper` and `reaper` illustrations and the `impact` VS burst. Multiply team inks into the empty paper fields, keep the official wordmark separate and set names, Coach strips, counts and competition in live type. Never ship the reference as a texture or save its example identities.

## Design the whole venue first

Start with a single environmental painting free of interface elements. Judge its silhouettes, negative space, light and sightlines before deriving any runtime layers. This [development master](references/ca7/bowl.webp) uses an eclipsed sun behind a starport, tiers of spectators above red arches, a broad cool court and a foreground ledge in shadow. It stays outside the build.

Use the painting as a common visual reference for separately generated assets. The production panorama compresses the terraces to protect space for the fan. The chipped crimson walls follow the projected board edges. Cold left and warm right reflections carry the floodlights onto the court. The hand rests on a darker continuation of the same material. Reserve strong team colours for live information and the yellow accent for the primary action.

Compare the assembled game with the Main Menu at actual portrait sizes. Keep the Menu silhouette, expressive lettering and large areas of ink. Leave the court and card bay quiet. Check real hands, controls, forecasts and motion before seeking approval.

## Layout and lifecycle

The production arena has 7×7 tiles in shallow frontal perspective. Board rendering, movement, previews and inverse pointer mapping share [layout.ts](../src/ui/pixi/layout.ts). Saved matches retain their own geometry, including 8×12. The hand bay and dock stay outside the playing surface.

[Venue assets and validation](../docs/ARENA_ATMOSPHERE.md) describe the Pixi layers, loading and lighting. Scores still follow playback. The existing motion, pause and audio preferences apply. The maintenance-only HTML fallback keeps its established presentation.

Use `?dev=1` for the arena, `?dev=progression` for the isolated Qualifying route and `?dev=1&combat=preview` on a local Vite server for playback checks. Further Player, terrain and tactical presentation belongs to CA.7E.2R.
