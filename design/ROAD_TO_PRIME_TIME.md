# Road to Prime Time

Draft Series airs as a BLOODZONE LIVE segment. The final drafted card joins the hand, then the shared station wipe cuts to Road to Prime Time. A saved series opens directly at its current record. Reduced motion shows the static composition and skips the entrance animation. Returning from the arena uses the same composition for the pending result, with the existing acknowledgement and optional presenter segment.

The standings use live win and defeat counts and individual lamps. The latest result remains visible after acknowledgement. The two rows show all ten draft picks in order, including duplicate cards. Tapping or using the keyboard enlarges the same Pixi-rendered card used on Draft Night. The arcade button follows the existing next match, enter arena, resume and result routes. Qualification, registration and the professional gallery retain their own treatments.

## Artwork

Three independent WebP illustrations in `public/assets/branding/` total about 239 KiB. The Draft Series concept guided their production. No concept image is shipped as a screen.

| Asset | Width | Treatment and generation direction |
| --- | ---: | --- |
| `road-nikki.webp` | 420 px | Transparent waist-up Nikki Vice holding a chrome microphone. Pulp airbrush style, platinum hair, pink makeup, studs and sequins. |
| `road-cup.webp` | 360 px | Transparent athlete trophy lifting a championship belt, framed by laurels above a black chrome base. |
| `road-arena.webp` | 840 px | Wide nighttime stadium exterior, BLOODZONE ARENA signage, searchlights and cheering silhouettes. |

The presenter and stadium illustrations are provisional. The live master logo and LIVE badge replace the reference’s secondary network mark. Both record tracks sit beside the trophy so the two thresholds stay together. The roster uses existing Core Set card faces, including VIPER and the existing art placeholders.

The scene shares the opening broadcast typography, station wipe, searchlight and Pixi particle system. Ambient particles are released on navigation and suspended when hidden or in reduced motion. Audio uses the existing broadcast cues and preference handling. Draft, match, result and storage state stay with the existing session.

Open `?dev=progression` to inspect a fresh series, a progressing series or a qualifying roster through the production game shell.
