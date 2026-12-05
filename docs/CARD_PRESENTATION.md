# BLOODZONE card presentation

`src/ui/pixi/cardPresentation.ts` maps engine card definitions and fighter readouts to display data. `cardArt.ts` renders the hand, drag preview and both kinds of enlarged inspection with the same 240×342 PixiJS template. It owns the portrait window, nameplate, rules area and four attribute positions. Card cost, ability text and attributes remain live data. The arena uses a square frame with the same portrait source and the Attack and Defence crests.

Cards in hand use printed attributes. Deployed inspections use the effective attributes and effects from the current or projected board. The arena follows each playback event and continues to animate remaining Defence. A supplemental, scrollable inspection area holds team, availability, maximum Defence and effect details. The existing keyboard and touch inspection paths use the same information.

## Replacing graphical assets

The chrome, nameplate, rules panel, square frame, card back and five crest backgrounds are separate SVG files in [public/assets/cards](../public/assets/cards). Keep each asset's viewBox and transparency when replacing it. The four attribute crests follow the same tall, pointed shield profile traced from the concept. Their bright rims and etched textures are part of the SVG, with a dark area below each symbol for the live number.

Replace a fighter's named WebP with a square image framed around the head and upper torso. The current files are 480×480. The compact tile uses the square artwork. The full-card window takes a 208×160 crop from the same image with a slight upward bias. Keep the face and any signature features toward the upper middle. Both views update together. PixiJS caches the loaded textures and uses the Vite base path for development and Pages. Changing any gameplay information belongs in the existing game data and readouts.

## Gunner reference

The reference guides the scratched chrome surround, red hazard bands, overlapping cyan cost crest, portrait framing, illustrated ability rows and Attack–Movement–Range–Defence order. Crossed blades, double chevrons, a crosshair and a shield identify the four attributes. Accessible inspection still names the attributes. The implementation uses a slightly narrower card to fit the existing fan. Neon highlights stay within the card. The concept's values are illustrative. Gunner displays the values for the current deck and board, including the printed 4 Attack. The four portraits are placeholders. Arena and Special cards use equipment emblems and category accents.

## Placeholder artwork prompts

The portraits were made with the built-in image generation tool. The first generation supplied Runner, Brawler and Enforcer. A second generation used the supplied image as the visual reference for Gunner.

<details>
<summary>Generation prompts</summary>

> Original placeholder artwork atlas for BLOODZONE, a 1987 dystopian televised arena bloodsport collectible card game. One square illustration split seamless exactly 2x2 equal quadrant panels with edge-to-edge content and hard straight cuts at the exact center lines (no gutters or margins). Each square is a separate portrait window, centered head-and-shoulders with head fully contained around the middle of the square so it still works when vertically cropped to a landscape window. Top left Runner: agile racer with chrome wraparound visor, cyan mullet streak and scarlet racing harness. Top right Brawler: muscular swaggering ring fighter, magenta mohawk, battered chrome shoulder pads. Bottom left Gunner: flamboyant arena athlete with yellow tinted aviators, black teased hair, purple and chrome shoulder pads and an exaggerated fictional blaster held at the side. Bottom right Enforcer: imposing champion in a dark full-face helmet, heavy brass and chrome armor, magenta arena lights. Premium richly hand-painted 1980s arcade cabinet illustration, collage-like airbrush texture and vivid neon rim lights, dramatic flooded arena backdrops, halftone and subtle weathering. Strong distinct silhouettes legible as 35px thumbnails. No text, letters, numbers, logos, frames, borders, UI or gore. Use the four quadrants as a texture atlas.

> Generate a standalone Gunner fighter illustration for the BLOODZONE game, using the supplied Gunner card strictly as the visual reference for the portrait inside the card. Remove all card elements, frames, numbers, typography, text, lettering and badges. Reimagine the portrait as an edge-to-edge square 1987 arcade-cabinet oil/airbrush illustration of a flamboyant athlete, with the same curly dark hair, red headband, electric cyan mirrored visor, scuffed lacquered red-and-chrome gridiron shoulder pad and muscular tank-top silhouette, holding an exaggerated fictional blaster horizontally across the lower chest while roaring in a packed dystopian arena. Vibrant hot-magenta and cyan stadium lights, off-register halftone, heavy dark brushwork with glowing highlights, no blood or injury. Keep face and the shoulder pad central and within the middle 60% of the image so the art remains recognisable in a square battlefield thumbnail and a 4:3 window. No uniforms from existing games, logos, lettering, text or numbers.

</details>
