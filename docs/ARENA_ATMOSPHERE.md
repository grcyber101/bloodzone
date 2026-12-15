# Arena atmosphere

## CA.7E.1R — Unified Arena Redesign

The owner rejected the presentation at `bc2b622` and approved *Neon Bloodzone Arena Showdown* as the new artistic reference. This implementation awaits owner playtesting. The concept is not shipped in the game.

The scoreboard retains live totals, last-Player warnings and elimination feedback. A separate stadium screen hangs above the hidden opponent hand. Both team bars show Actions, with a single contextual dock on the Coach's side. The turn labels follow the active team. Setup, handover and final results have their own labels.

### Venue assets

Five standalone generated WebPs in [the arena directory](../public/assets/ca7/arena/) total about 676 KiB. The arena preparation gate awaits all five alongside the cards. Pixi Assets caches source textures across visits. The scene owns its sprites, masks and lighting resources. Existing motion, tab visibility and orientation controls still govern the ticker.

| File | Role |
| --- | --- |
| `newstands.webp` | Spectators, hanging pennants and floodlights, cropped above the opponent bar |
| `cast.webp` | Jumbotron portrait under a separate bezel and scanlines |
| `iron.webp` | Steel under live rivets, seams and team reflections, also used for the recessed hand bay |
| `bumper.webp` | Repeating perimeter armour with independently lit recesses |
| `block.webp` | Transparent cover block above a contact shadow |

### Projection and validation

[Layout](../src/ui/pixi/layout.ts) keeps row heights constant. Horizontal distances from the centre scale linearly from 84.5% at the far edge to 96% nearest the Coach. Touch and drag invert that scale at the pointer's height. Ground polygons, centres, card scale and playback use the same geometry, including saved 8×12 matches. Cards remain upright for readability. The desktop composition is centred.

Chromium checks covered 360×800, 390×844, 430×932, 320×568 and 1440×900. Touch checks included hold inspection, drag deployment, movement and attack confirmation, rotation during playback and reloading a Qualifying setup with a Bunker and Runner. A temporary browser fixture exercised overlapping statuses and aura fields. Automated checks include seam hit tests across all presets. Short screens crop more of the terraces. Physical-device performance and owner visual approval remain open. CA.7E.2R covers detailed Player, terrain and tactical treatment.

## Historical CA.7E.1 — rejected Live Arena environment

The interstellar colosseum frames the existing PixiJS match. Floodlights pick out an elevated hospitality box above the cheap seats. Alien spectators lean over the visitor end. A closer view of the sponsor fascia and lower galleries sits beyond the Coach's hand.

Four independent generated WebPs live in [the venue directory](../public/assets/ca7/arena/) and total about 836 KiB.

| Asset | Use |
| --- | --- |
| `steel.webp` (960 × 960) | Unmarked, ink-scuffed gunmetal. Live seams and team reflections follow the saved geometry, including legacy 8×12. No centre decal. |
| `terraces.webp` (1440 × 480) | Banked crowd, alien advertising and stadium lighting. Two crops share one texture. |
| `front-row.webp` (1080 × 360, transparent) | Separate foreground spectators behind the opponent fan. |
| `barrier.webp` (384 × 128) | Repeated steel armour with recessed lamps drawn independently. Side modules use only existing spare width. |

The [scene readiness gate](ASSET_STREAMING.md) awaits `prepareArena`, including `loadVenue`, before entry. Pixi Assets caches the textures. Resizing or leaving destroys scene objects and local lighting resources without evicting shared artwork. The venue has no input handlers or extra animation loop. Existing motion preferences, visibility gates and playback timing apply to the repositioned fixtures and spectator flashes.

The board and touch controls take priority. Short screens show a narrow crop of the crowd and full hands conceal parts of the barriers. The central floor stays neutral under tactical overlays. Interface work, combat presentation and further crowd choreography belong to CA.7E.2–4 respectively.

## Historical construction and retained animation behaviour

The floor, spectator art and fixture positions described below predate CA.7E.1.

Phase 6.9 adds [arena-floor.webp](../public/assets/arena-floor.webp), a 576 × 864 gunmetal texture (24 KiB) for the existing 8 × 12 board. The PixiJS scene loads it once through the asset cache, using Vite's base URL. If it fails to load, the solid steel base, recessed seams and tactical overlays still render. The existing [spectator illustration](CARD_PRESENTATION.md#arena-surround) and arena frame provide the surrounding architecture.

Phase 6.9B adds illuminated channels to the existing end and side rails. Each fixture has a metal housing, coloured light and a bright core. Team lighting is pinned to the physical deployment ends and fades over the nearest two to three rows, leaving the middle neutral. The floor and its light gradient share the original 8 × 12 tile geometry. Its recessed seams render over the reflections. All board lighting sits below obstacles, fighters, tactical information and playback.

[Arena atmosphere](../src/ui/pixi/arenaAtmosphere.ts) varies end and side illumination independently and moves reflections along both rails. The CRTs draw a moving scan band and status lamps over the monitors on the service deck. Those effects render above the staging-bay surfaces and below the cards and controls. Seven reusable sprites share a single 64 × 64 glow texture. The ticker changes transforms and opacity of existing objects and uses a scene-local random stream. The approved textures are reused.

Spectator flashes originate at one of six places in the stands. The first is scheduled 0.85–1.5 seconds into active rendering. Later intervals vary between 3.6 and 6.7 seconds during planning. Each flash has a crisp core and a 41 × 39 logical-unit falloff, fading within 480 ms. A shared 2.6-second cooldown applies during planning, playback and previews. Combat playback raises illumination gradually, speeds the camera countdown and adds a brief response to shots and damage. The LIVE badge, LED scoreboard and elimination feedback use their existing presentation.

Ambient activity pauses while the document is hidden, the arena is outside the viewport or reduced motion is enabled. Pausing cancels transients and leaves the fixtures lit at a static level. Input-blocking overlays and handovers do not pause a visible scene. The scene releases its glow texture, observers and listeners on teardown. The HTML fallback uses its existing presentation.

## Local preview

Run `npm run dev` and append `?atmosphere=preview` to the local match URL. Open **Atmosphere preview** to trigger a spectator flash, neon variation, industrial fixtures, CRT activity, floor lighting or simulated combat lighting. A flash requested during cooldown plays as soon as the cooldown clears. The panel reports whether the scene is planning, playing combat or paused, and gives the reason for a pause. **Simulate reduced motion** exercises the same ambient pause path as the system setting. The preview is available only in the Vite development build.

<details>
<summary>Floor artwork prompt</summary>

> Create an original portrait 2:3 texture for the playing surface of BLOODZONE, a dystopian 1987 television arena sport. Absolutely orthographic directly overhead. Dark neutral charcoal and blackened gunmetal steel with very restrained broad tonal mottling, fine worn scratches and scuffs from years of use, almost entirely matte. Uniform low-key exposure, seamless-looking material across the full frame, texture remains calm behind small tactical board-game pieces. No grid lines, seams, discernible large motifs, graphics, lettering, objects, blood, neon streaks, perspective or framing. This will sit under a separately drawn 8×12 tactical grid.

</details>
