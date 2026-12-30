# BLOODZONE card presentation

`src/ui/pixi/cardPresentation.ts` maps engine card definitions and fighter readouts to display data. `cardArt.ts` renders the hand, drag preview and both kinds of enlarged inspection with the same 240×342 PixiJS template. It owns the portrait window, nameplate, rules area and four attribute positions. Card cost, ability text and attributes remain live data. The arena uses a square frame with the same portrait source and the Attack and Defence crests.

Cards in hand use printed attributes. Deployed inspections use the effective attributes and effects from the current or projected board. The arena follows each playback event and continues to animate remaining Defence. The visual inspection supplement appears only for battlefield context. It shows relevant availability, maximum Defence after damage, active effects and their sources, and modifier arithmetic. The accessible inspection keeps the full card text available to screen readers, with a separate close button and a scrollable context area when needed.

Draft Night renders offers and enlarged hand previews with the same PixiJS full-card template and printed card presentation used by Collection, Professional Teams, the team editor and pack receipts. Player Cards show their Elite or Standard classification. Card details remain available to screen readers. Each screen releases its on-demand renderer on exit. Successful printed faces are cached by card definition for the session.

Compact fighters use simplified, high-contrast Attack and Defence shields with live numerals. Status and availability marks sit inside the tile footprint, and the damage forecast looks for open space beside its target before using an edge of the board.

## Official card faces

The owner approved the [d72ede3 print](https://github.com/grcyber101/bloodzone/commit/d72ede326ba806cb386b286c491a4e225fedd312) across all 25 playable Core Set cards. The thirteen alternative Player paintings remain under separate review.

The coloured Action corner stays visible in the overlapping fan. Its silhouette and the stamp at the start of the name ribbon identify the category even when a neighbouring card covers the type line. Inspect the card to read the full rules.

| Print | Ink and stamp | Reading order below the painting |
| --- | --- | --- |
| Standard Player | Scarlet, helmet | Name, ability or deployment information, four stats |
| Elite Player | Gold, star | Same positions as Standard with a burst-shaped cost tab |
| Arena | Cyan, wall | Name, occupied squares and dimensions, rule |
| Special | Orchid, bolt | Name, effect, full targeting and timing text |

The [official Pixi print](../src/ui/pixi/cardPrint.ts) combines one [transparent ink layer](../public/assets/ca7/card-ink.svg) with the category colour, live lettering, symbols, costs and values. The Arena diagram and Special caption use the game definition. The back, deployed card geometry, team colours and tactical indicators retain their independent treatments.

[Compare Previous and Official](https://grcyber101.github.io/bloodzone/?dev=cards) with identical art in the Recruitment Bay. Tap to inspect and toggle the print in place. Use the arrows to browse all 25 cards. The [Lab](../src/ui/playtest/CardLab.tsx) alone loads the previous four frame overlays and five crest SVGs into a separate cache. The [alternative cast](https://grcyber101.github.io/bloodzone/?dev=cards&cast=studio) opts into the provisional paintings for both prints.

[Browser verification](../scripts/check-card-design.cjs) checks all pairs, the normal draft, inspection, navigation, layout and save isolation. [Live Arena verification](../scripts/check-live-pit.cjs) checks all four stat glyphs and numerals above the action dock during inspection and skimming.

## Replacing graphical assets

Keep the 208×160 opening at (16, 32) transparent in the 240×342 template. Keep the illustration separate from all lettering and statistics.

Follow the [Character Bible](../design/CHARACTER_BIBLE.md) and the [CA.7 Creative Bible](../design/CREATIVE_BIBLE_CA7.md#brand-and-shared-ui) for new creative work. The shipped card system uses a full 208×160 window and a square crop that preserves the defining gesture at tile size. [Runner, Brawler, Enforcer and VIPER](../design/CHARACTER_BIBLE.md#approved-player-benchmarks) are the official artistic benchmarks for all remaining Players.

The same loader handles prototype and Core identities in every scene. Runner (001), Brawler (004) and Enforcer (010) use their complete 780 × 600 `-league.webp` paintings on the card. The pit shares each source texture and takes a top-aligned square. In source pixels, Runner starts at x = 192 with a 474 px side, Brawler at x = 261 with a 492 px side, and Enforcer at x = 61 with a 486 px side. Gunner retains the upward-biased crop from the square prototype.

VIPER uses the [approved painting](../design/references/viper.png) encoded at 1040×800 in `public/assets/branding/core-011.webp`. The shared Pixi loader displays the complete painting on full cards and uses the upper-left 72% of the image height as a square subtexture on the battlefield. Each of the other four Elite Players uses its existing illustration in all contexts. The illustration depicts Shield in action. Current protection still comes from authoritative status data.

## Historical Gunner reference

The reference guides the scratched chrome surround, red hazard bands, overlapping cyan cost crest, portrait framing, illustrated ability rows and Attack–Movement–Range–Defence order. Crossed blades, double chevrons, a crosshair and a shield identify the four attributes. Accessible inspection still names the attributes. The implementation uses a slightly narrower card to fit the existing fan. Neon highlights stay within the card. The concept's values are illustrative. Gunner displays the values for the current deck and board, including the printed 4 Attack. The original four portraits were placeholders. Arena and Special cards use equipment emblems and category accents.

## Historical placeholder artwork prompts

The portraits were made with the built-in image generation tool. The first generation supplied Runner, Brawler and Enforcer. A second generation used the supplied image as the visual reference for Gunner.

<details>
<summary>Generation prompts</summary>

> Original placeholder artwork atlas for BLOODZONE, a 1987 dystopian televised arena bloodsport collectible card game. One square illustration split seamless exactly 2x2 equal quadrant panels with edge-to-edge content and hard straight cuts at the exact center lines (no gutters or margins). Each square is a separate portrait window, centered head-and-shoulders with head fully contained around the middle of the square so it still works when vertically cropped to a landscape window. Top left Runner: agile racer with chrome wraparound visor, cyan mullet streak and scarlet racing harness. Top right Brawler: muscular swaggering ring fighter, magenta mohawk, battered chrome shoulder pads. Bottom left Gunner: flamboyant arena athlete with yellow tinted aviators, black teased hair, purple and chrome shoulder pads and an exaggerated fictional blaster held at the side. Bottom right Enforcer: imposing champion in a dark full-face helmet, heavy brass and chrome armor, magenta arena lights. Premium richly hand-painted 1980s arcade cabinet illustration, collage-like airbrush texture and vivid neon rim lights, dramatic flooded arena backdrops, halftone and subtle weathering. Strong distinct silhouettes legible as 35px thumbnails. No text, letters, numbers, logos, frames, borders, UI or gore. Use the four quadrants as a texture atlas.

> Generate a standalone Gunner fighter illustration for the BLOODZONE game, using the supplied Gunner card strictly as the visual reference for the portrait inside the card. Remove all card elements, frames, numbers, typography, text, lettering and badges. Reimagine the portrait as an edge-to-edge square 1987 arcade-cabinet oil/airbrush illustration of a flamboyant athlete, with the same curly dark hair, red headband, electric cyan mirrored visor, scuffed lacquered red-and-chrome gridiron shoulder pad and muscular tank-top silhouette, holding an exaggerated fictional blaster horizontally across the lower chest while roaring in a packed dystopian arena. Vibrant hot-magenta and cyan stadium lights, off-register halftone, heavy dark brushwork with glowing highlights, no blood or injury. Keep face and the shoulder pad central and within the middle 60% of the image so the art remains recognisable in a square battlefield thumbnail and a 4:3 window. No uniforms from existing games, logos, lettering, text or numbers.

</details>

## Provisional Player artwork review

[Player studies](https://grcyber101.github.io/bloodzone/?dev=players) pairs each [proposed portrait](../design/CHARACTER_BIBLE.md#interstellar-roster-studies--provisional) with its exact battlefield crop. Open a Player to switch between **Painting**, **Card** (the shared Pixi print) and **Current** (the existing source). Use the arrows to compare consecutive Players in the same view. Each Player has a direct link, e.g. [Medic](https://grcyber101.github.io/bloodzone/?dev=players#027).

The nine Standard and four Elite proposals are standalone 780 × 600 WebPs in `public/assets/cards/studies/` (3.92 MB total, about 23.2 MiB decoded RGBA for all thirteen before card printing). [playerStudies.ts](../src/ui/pixi/playerStudies.ts) records the square sample in source pixels. The sample reuses the full texture. Normal play retains the original artwork. For in-context evaluation append `&cast=studio` to `?dev=arena`, `?dev=progression` or `?dev=1`. These switches affect presentation only, with separate cache keys and no saved art preference.

Verification included the full unit suite (595 passed), production build and [Edge browser check](../scripts/check-player-art.cjs) covering all three views, navigation, save isolation and asset requests. The gallery was checked at 320 × 568, 360 × 800, 390 × 844, 430 × 932 and desktop. A staged battlefield, a ten-pick draft and pack offers were reviewed in browser diagnostics. Physical phone review and owner decisions remain outstanding.

## Arena surround

The [CA.7E.1R venue](ARENA_ATMOSPHERE.md) replaces the historical [arena plate](../public/assets/arena-surround.webp) in PixiJS. The opponent fan sits in front of the terraces. The Coach’s fan sits on a recessed metal deck below the single action bar.

<details>
<summary>Arena artwork prompt</summary>

> Generate a portrait 1:2 environment plate for the original BLOODZONE game, a 1987 televised dystopian arena sport. It will be layered behind live game UI. The entire image is a continuous near-vertical overhead view into a real, compact industrial indoor arena, bird’s-eye directly above with minimal perspective and no horizon. Very specific composition: reserve a plain dark central rectangular void from roughly x=8% to 92% and y=12% to 80%; our game board completely covers that part. Pack the extreme left and right narrow strips right up to the edge with tiered grandstands of tiny clearly recognizable human spectators seen from overhead, concrete stairs, railings, warm faces and occasional cyan/magenta camera flashes and light strips. Bring stands to both outer margins, no border or margin. Make those side bands readable even around 30 pixels wide on a phone. Top 12% has a shadowy broadcast gallery flanking the middle, broadcast cameras on platforms, spectators and red warning lamps around an unobstructed center. Bottom 20% shows the team bench and service deck viewed from above. Leave a dark shallow recess with a relatively quiet matte metal floor in the lower central 80% width where colorful cards will be fanned on top; occupy lower corners with modest cathode-ray equipment, steel grilles, hazard paint, cable runs and a few human silhouettes. All surroundings connect physically to the central field's edges, no framing cutouts. Premium richly painted arcade-cabinet environment, vintage movie-poster airbrush and halftone, high detail on crowd and industrial equipment, distressed steel, tungsten highlights, worn black and violet metal, disciplined magenta and cyan lighting. The central void and card staging surface stay low contrast. Nothing drawn in the middle. No letters, numbers, title, logos, UI, cards, playing grid, floating objects or gore. Original art with a tactile industrial 1980s broadcast atmosphere.

</details>
