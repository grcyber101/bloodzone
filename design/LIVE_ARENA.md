# Live Arena

Road to Prime Time hands a fresh match to a 1.7-second arena ident using the master wordmark, diagonal station wipe and synthesised broadcast cue. The Coach can skip it with the button or Escape. Reduced motion and saved match resumes go straight to the arena. The ident mounts before the match renderer and disposes its timer and preference listener when it ends.

## Venue and presentation

- `public/assets/branding/live-stands.webp` is a transparent, 970 px tall grandstand illustration. The arena concepts guided its production. The prompt called for a narrow high-angle section of cheering 1987 punk and glam spectators, chrome catwalks and pink and cobalt light strips. The same asset is mirrored on the two rails.
- The arena retains its industrial floor, spectator concourse and existing compact Player cards. Pixi draws Overvolt, Chrome Cola, K.O. Cable and Neon Motor sponsor displays separately. These are original provisional brands. Existing ambient flashes and rail fixtures animate over the venue.
- The reference's perspective battlefield becomes the established top-down 8 × 12 grid. Sponsors and spectators sit outside its footprint. The lower chrome dock borrows the shock yellow of the Draft Series primary action. The heading combines the master logo with two team-coloured active-Player counters.
- Draft, arena hand, card inspection and compact battlefield art share the existing card pipeline. VIPER retains the approved image and dedicated compact crop. The other Elites use their existing provisional illustrations. Remaining Players use the current art or badge placeholders.

## Playback and lifecycle

Scoreboard updates use the same authoritative playback snapshots as the battlefield. The affected counter reacts during a knockout frame. The last-Player warning, final power cut and draw behavior still follow the existing outcome rules. Deployment uses a short illuminated arrival marker, while knockout playback adds a brief frame break and a new synthesised impact. Major damage, Shield breaks, Aftershock and knockouts drive the existing venue response. Movement, attacks, abilities and Specials retain their distinct playback and previews.

The stage uses the existing Pixi and audio lifecycle. Ambient reactions pause when the match is hidden, out of view or running with reduced motion. Reduced motion keeps static lighting and a brief scoreboard outline. The audience mix and new impact tones use the original procedural sound infrastructure and existing volume, mute and gesture-unlock controls. No recorded samples were added.

Use `?dev=progression` for the full broadcast handoff and `?dev=1&combat=preview` on a local Vite dev server to preview effects. The HTML fallback retains its existing presentation.

Mobile emulation covered 360 × 800, 390 × 844 and 430 × 932. A three-second idle setup sample at 390 × 844 measured 6 frame callbacks per second in headless SwiftShader on both the previous public build and the Live Arena local build. Hardware-accelerated phone performance remains unverified.
