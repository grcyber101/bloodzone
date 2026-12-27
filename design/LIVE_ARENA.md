# Live Arena — CA.7E.1C

The owner approved CA.7E.1A Creative Direction and Artistic Master and CA.7E.1B Production Artwork at the artistic level. CA.7E.1C authorises technical preparation and an isolated Lab only. The approved master and component references are required before implementation. The Lab needs separate owner visual acceptance. Playable matches remain unchanged.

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
