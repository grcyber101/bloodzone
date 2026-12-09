# Live Arena

Road to Prime Time hands a fresh match to a 1.7-second arena ident using the master wordmark, diagonal station wipe and synthesised broadcast cue. The Coach can skip it with the button or Escape. Reduced motion and saved match resumes go straight to the arena. The ident mounts before the match renderer and disposes its timer and preference listener when it ends.

## Venue and presentation

- `public/assets/branding/live-grandstand.webp` is a 920 px wide panoramic illustration of cheering spectators and contrasting floodlight towers. It appears at the arena ends as a separate environment layer so spectator proportions remain intact.
- The arena retains its industrial floor and compact Player cards. The floor carries a translucent BLOODZONE decal beneath the grid. Rendered chrome rail sections frame the sides. Pixi draws the Overvolt and Chrome Cola boards below the dock when the viewport leaves enough room. Existing ambient flashes originate in the grandstand.
- The reference's perspective battlefield becomes the established top-down 8 × 12 grid. Sponsors and spectators sit outside its footprint. The lower chrome dock borrows the shock yellow of the Draft Series primary action. The taller heading gives the master logo and the stacked active-Player counters room to read. Tile coordinates and the existing turn dock are shared with the original layout.
- Draft, arena hand, card inspection and compact battlefield art share the existing card pipeline. VIPER retains the approved image and dedicated compact crop. The other Elites use their existing provisional illustrations. Remaining Players use the current art or badge placeholders.

## Playback and lifecycle

Scoreboard updates use the same authoritative playback snapshots as the battlefield. The affected counter reacts during a knockout frame. The last-Player warning, final power cut and draw behavior still follow the existing outcome rules. Deployment uses a short illuminated arrival marker, while knockout playback adds a brief frame break and a new synthesised impact. Major damage, Shield breaks, Aftershock and knockouts drive the existing venue response. Movement, attacks, abilities and Specials retain their distinct playback and previews.

The stage uses the existing Pixi and audio lifecycle. Ambient reactions pause when the match is hidden, out of view or running with reduced motion. Reduced motion keeps static lighting and a brief scoreboard outline. The audience mix and new impact tones use the original procedural sound infrastructure and existing volume, mute and gesture-unlock controls. No recorded samples were added.

Use `?dev=progression` for the full broadcast handoff and `?dev=1&combat=preview` on a local Vite dev server to preview effects. The HTML fallback retains its existing presentation.

Mobile emulation covers 360 × 800, 390 × 844 and 430 × 932. Hardware-accelerated phone performance remains unverified.
