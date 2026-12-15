# Live Arena — CA.7E.1R

*Neon Bloodzone Arena Showdown* sets the ambition for the arena. The owner found the layout and depth at `14f0dad` promising but declined the art. The Artistic Renaissance pass awaits owner review.

## One continuous venue

The Main Menu sets the scale of the foreground silhouettes, the hard black shadows and the turquoise planet. Recruitment supplies the language of worn machinery, warm practical lighting and equipment that frames the hand. The arena brings these together under open sky.

- Frame the official wordmark and live scores in the same worn metal as the stands. Keep the terraces continuous across the full width, with the spectators at crowd scale. Raise the opponent fan to show the printed card backs above the strip. The crowd and the opponent's face-down cards occupy separate layers. Omit the earlier portrait screen.
- Carry the orange enamel from the terraces down the sloping hydraulic rails to the wings of the recessed hand bay. The illustrated team strips bridge the ends. Keep hands and controls unobstructed even when the short layout crops the stands.
- Keep the brightest scrapes and printed colour at the edges of the floor. Leave a quieter centre for movement, targeting, statuses and Cover or Inspire fields. Use Cyan and Magenta for team information and reflected end lights.
- Keep scores, Actions, availability, turn state and contextual controls live. The shock-yellow lever shows the current action and darkens when disabled. Place the shared Menu button at top left and LIVE at top right. Preserve the independent card pipeline, gestures and accessible alternatives.

## Layout and lifecycle

The production arena has 7×7 tiles in shallow frontal perspective. Board rendering, movement, previews and inverse pointer mapping share [layout.ts](../src/ui/pixi/layout.ts). Saved matches retain their own geometry, including 8×12. The hand bay and dock stay outside the playing surface.

[Venue assets and validation](../docs/ARENA_ATMOSPHERE.md) describe the Pixi layers, loading and lighting. Scores still follow playback. The existing motion, pause and audio preferences apply. The maintenance-only HTML fallback keeps its established presentation.

Use `?dev=1` for the arena, `?dev=progression` for the isolated Qualifying route and `?dev=1&combat=preview` on a local Vite server for playback checks. Further Player, terrain and tactical presentation belongs to CA.7E.2R.
