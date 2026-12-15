# Live Arena — CA.7E.1R

The owner declined the Artistic Renaissance implementation at `ba541d6`. The composition-first revision awaits owner review.

## Design the whole venue first

Start with a single environmental painting free of interface elements. Judge its silhouettes, negative space, light and sightlines before deriving any runtime layers. This [development master](references/ca7/bowl.webp) uses an eclipsed sun behind a starport, tiers of spectators above red arches, a broad cool court and a foreground ledge in shadow. It stays outside the build.

Use the painting as a common visual reference for separately generated assets. The production panorama compresses the terraces to protect space for the fan. The chipped crimson walls follow the projected board edges. Cold left and warm right reflections carry the floodlights onto the court. The hand rests on a darker continuation of the same material. Reserve strong team colours for live information and the yellow accent for the primary action.

Compare the assembled game with the Main Menu at actual portrait sizes. Keep the Menu silhouette, expressive lettering and large areas of ink. Leave the court and card bay quiet. Check real hands, controls, forecasts and motion before seeking approval.

## Layout and lifecycle

The production arena has 7×7 tiles in shallow frontal perspective. Board rendering, movement, previews and inverse pointer mapping share [layout.ts](../src/ui/pixi/layout.ts). Saved matches retain their own geometry, including 8×12. The hand bay and dock stay outside the playing surface.

[Venue assets and validation](../docs/ARENA_ATMOSPHERE.md) describe the Pixi layers, loading and lighting. Scores still follow playback. The existing motion, pause and audio preferences apply. The maintenance-only HTML fallback keeps its established presentation.

Use `?dev=1` for the arena, `?dev=progression` for the isolated Qualifying route and `?dev=1&combat=preview` on a local Vite server for playback checks. Further Player, terrain and tactical presentation belongs to CA.7E.2R.
