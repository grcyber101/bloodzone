# CA.7B — integration brief

CA.7B uses the supplied standalone wordmark and card back. The [visual sheets](ca7b/) are reference material pending owner review. Visual acceptance takes place in the running game.

## Shared tokens
Ink #141210, bone #F2E7CE, red #E52425, yellow #FFC900, cyan #00D5DC, magenta #E72C91. Primary yellow, destructive red, secondary ink/bone, disabled subdued. Preserve team cyan/magenta independently of card type. Use existing licensed fonts (Bangers for expressive headings, Barlow Condensed for labels if available); readable body text and tabular numbers. Live text, 44px touch targets, visible focus, reduced motion.

## Implementation

- The [runtime assets](../../public/assets/ca7/) use the supplied 1080×363 master wordmark and 720×1026 card back in WebP. Each frame builds on the supplied geometry with cut edges, accent inks, halftone and wear. The four full overlays keep the 208×160 portrait opening. Compact cards retain the square footprint and readable Attack and Defence crests.
- Pixi draws live names, costs, category labels, abilities and statistics over the art. Draft, arena hand and inspection, Collection, team gallery, editor and pack results share that card template. Existing illustrations or equipment emblems fill the portrait window.
- Shared controls carry the palette into existing screen layouts. Bangers and the shipped Barlow Black Italic retain the expressive hierarchy. Body text remains system-rendered for readability. Team colours, labels, focus, reduced-motion and accessibility controls remain separate from rarity and card-type treatments.

## Scope
Existing environments and the maintenance renderer retain their established layouts. Frame texture is restrained for the mobile scale. Individual art and scene composition remain for their designated phases. Review the new treatment in play before advancing to CA.7C. [Card presentation](../../docs/CARD_PRESENTATION.md)
