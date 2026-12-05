# Arena atmosphere

Phase 6.9 adds [arena-floor.webp](../public/assets/arena-floor.webp), a 576 × 864 gunmetal texture (24 KiB) for the existing 8 × 12 board. The PixiJS scene loads it once through the asset cache, using Vite's base URL. If it fails to load, the solid steel base, recessed seams and tactical overlays still render. The existing [spectator illustration](CARD_PRESENTATION.md#arena-surround) and arena frame provide the surrounding architecture.

The floor, physical seams and soft reflections are drawn once per board size. Cyan and magenta reflections are pinned to the teams' physical deployment ends. The floor and its lighting sit below all fighters, obstacles, targeting and playback effects. The shared scene layout and hit areas continue to define board geometry.

[Arena atmosphere](../src/ui/pixi/arenaAtmosphere.ts) anchors spectator flashes, broadcast lamps and CRT screen glows to the illustrated stands and service deck. Nine reusable sprites share a single 64 × 64 glow texture. Timing comes from a scene-local random stream, independent of the match. Individual fixtures vary in intensity, interval and duration. Spectator flashes are localised and spaced at least 1.9 seconds apart. Playback modestly increases their intensity and frequency. The existing LIVE badge, scoreboard and elimination sequence keep their established presentation.

Ambient activity pauses when the page or match is hidden, during blocking overlays and handovers, and whenever the system requests reduced motion. Pausing clears active glows and freezes the countdowns. Static reflections remain visible. The scene releases its glow texture, observers and listeners on teardown. The HTML fallback uses its existing presentation.

<details>
<summary>Floor artwork prompt</summary>

> Create an original portrait 2:3 texture for the playing surface of BLOODZONE, a dystopian 1987 television arena sport. Absolutely orthographic directly overhead. Dark neutral charcoal and blackened gunmetal steel with very restrained broad tonal mottling, fine worn scratches and scuffs from years of use, almost entirely matte. Uniform low-key exposure, seamless-looking material across the full frame, texture remains calm behind small tactical board-game pieces. No grid lines, seams, discernible large motifs, graphics, lettering, objects, blood, neon streaks, perspective or framing. This will sit under a separately drawn 8×12 tactical grid.

</details>
