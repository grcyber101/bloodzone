# BLOODZONE visual standards · CA.7J.3

**Standardise the best of what we've already created.**

The [Creative Bible](CREATIVE_BIBLE_CA7.md) governs the universe, character direction and staging. This companion governs visual decisions across screens. The [refinement register](VISUAL_REFINEMENTS.md) specifies the approved changes and their review gates. The [reference library](references/visual-standards/README.md) identifies exactly which qualities to carry forward. The [functional baseline](../docs/FRAMEWORK_ACCEPTANCE.md) remains binding.

CA.7J.2 is complete. Owner accepted CA.7J.3 with 7/7 checks at `420e2357eeffe22e884941b6921ee0ebed36293e`. Implementation requires separate commissioning. See [J.4A measurements and adoption](SHARED_INTERFACE.md). The [inventory](../docs/VISUAL_INVENTORY.md) captured `baa5c71ec471653e4396e3ab4905b89c53a56295`. The only intervening commit, `88d90f4a16f580691baeb8845b70e69de4701e55`, added audit tooling and documentation. No intervening production change affects comparison.

## Decision rules

**Mandatory** means a shared contract or an explicit refinement below. **Exception** applies only to the named context and property. **Creative freedom** covers illustration, framing, performance, atmosphere and expressive details inside the protected composition. A successful screenshot can exemplify one attribute while containing another slated for revision. Follow the numbered decision for the latter. Audit mock-ups communicate intent only. Never bake a screen, text or controls into production artwork.

When a new requirement conflicts with a protected element, identify the screen, rule and competing needs for owner review. Record any approved exception with its scope and reference. A local workaround does not establish a precedent.

## Ten principles

1. Consistency without homogeneity.
2. Illustrations chaotic; interface disciplined.
3. Artwork is a first-class element.
4. Visual communication before unnecessary explanation.
5. Personalisation without fragmentation.
6. Celebration proportional to achievement.
7. Illustrated foundations, dynamic enhancements.
8. Shared functionality deserves shared presentation.
9. Unique experiences deserve unique spectacle.
10. Standardise the best of what already exists.

## One universe, three complementary artistic treatments

### AS.01 — Character illustration

The four Main Menu personalities (A01–04) are definitive. Differentiate exaggerated personalities and imaginative species through silhouette, anatomy, gesture, attitude and equipment. Use confident black contours, fine crosshatching, illustrated shadows, rich balanced saturation and deliberate print texture. Preserve underground science-fiction comic craftsmanship. Avoid photorealism, generic cyberpunk, anime, smooth digital painting and halftone that overwhelms drawn detail. For Player cards use the [four approved paintings](CHARACTER_BIBLE.md#approved-player-benchmarks) as the standard for storytelling and finish. Check the action in the full frame and recognition by silhouette in the fan and rear battlefield row.

### AS.02 — Environmental illustration

The Qualifying Stadium (B05) is definitive. Draw architecture, spacecraft, machinery, furniture and physical spaces with the same ink discipline as characters. Separate silhouettes, planes and practical light sources to create depth. Keep value contrast behind labels and cards under control. Avoid photographic surface textures and digitally smooth lighting at odds with the illustration.

### AS.03 — Graphic illustration

My Teams (D01) and the approved Trade Pack (E01) are definitive. Use bold screen-printed compositions, aggressive sporting typography, deliberate halftones, strong contrasting colours, distressed ink, exaggerated sporting iconography and clear silhouettes. Apply to broadcast graphics, team logos, advertising, merchandise and packaging. Distress belongs to the print. Preserve readable controls and live information.

### ART.01 — Locker Room

D04 fixes the composition, perspective, team identity placement, customisable surfaces, trophy cabinet and industrial sporting atmosphere. Only a separately commissioned J.4E revision may reinterpret the physical architecture with stronger AS.02 craftsmanship and more distinctive futuristic forms. Compare the painting alone and under the complete interface. Keep cabinet contents unobstructed. **Separate owner approval of the new art is required before integration.** Retain Main Menu, studio, Recruitment Bay and stadium art.

### ART.02 — Environmental effects

The static composition must work on its own. Light nearby surfaces from credible sources. Keep atmosphere subtle and celebrations purposeful. Avoid blanket environmental overlays, arbitrary glow, excessive particles, constant distraction or hidden illustration. Preserve approved effects unless a specific conflict is documented and authorised. Local inspection dimming and the CRT interruption have functional purposes. B05, B08 and B09 show different emotional states in one place.

## Universal interface contracts

### UI.01 — Buttons

| Family | Role and treatment |
| --- | --- |
| Primary | Yellow face with bold black lettering. Normally one visually dominant action. A01 Draft New Team supplies the geometry reference. |
| Secondary | Dark face, ivory outline and lettering. Under MM.01 each registered team adds its own logo and two ink accents to this treatment. |
| Navigation | Compact dark metallic treatment. A10 Menu supplies the control reference. |
| Destructive confirmation | Red identifies consequential confirmation. Preserve the existing number of decisions. |
| Disabled | Desaturate the entire control, maintain readable labels and prevent activation. See A15 in the audit. |

Standardise corners, bevels, borders, type, rest, press, focus, hover where supported, warning, confirmation and disabled treatments within families. Keep control bounds stable across labels. Team colours never override semantic colours. Three-stage destructive actions progress from neutral dark and ivory to dark red-tinted with red lettering and border, then solid red. Keep two-stage actions at two and direct choices direct. Preserve all guarded intervals, cancellation, keyboard and duplicate-input safeguards. The current shared ConfirmAction guards later presses at 400 ms. Do not generalise that guard to unrelated controls.

### UI.02 — Spatial composition

Read top to bottom. These are relationships, without mandatory visible panels.

1. Masthead with Menu or Back left, logo or title centred, contextual action right.
2. Context and progress near the activity they describe.
3. Main creative stage with protected focal artwork or interactive content.
4. Action dock immediately above the roster where present.
5. Persistent roster anchored to the bottom.

Leave unused zones free. Recruitment remains direct selection. Pack inventory can use the dock. **Exceptions** are the asymmetric Main Menu poster, character-led broadcasts with their dialogue and finales, and the My Teams carousel with slot navigation. The Live Arena has its own layout, scoreboard and hands. Its composition and results remain parked.

### UI.03 — Typography

| Level | Use |
| --- | --- |
| Spectacle | Expressive Shout at dramatic scale. Reserve strong shadows, angled banners and heavy decoration primarily for impact. |
| Screen identity | Restrained bold headings. Routine identity titles use ivory. Preserve named exceptions such as the stadium masthead and showcase team banners. |
| Functional | Highly legible action labels, numbers, counters and selections with stable placement. |
| Supporting | Understated readable context, explanations and help. |

Use uppercase for short titles, labels and controls, sentence case for dialogue and extended text. Preserve stored names, international script support and established message casing. Default to warm ivory, emphasise in yellow and assign other colours meaningful roles. Keep speaker identity, team personalisation and record semantics distinct.

### UI.04 — Panels

Prefer unframed information. Use dark angular functional panels with restrained ivory borders for necessary grouping or contrast. Feature panels can use expressive accents tied to a significant event. Avoid nested panels and arbitrary coloured outlines. A state change must not push adjacent controls around.

### UI.05 — Brand presence

- **Hero** — Main Menu, Standby and major broadcast introductions. In dialogue the studio logo returns to its supporting role.
- **Supporting** — Qualifying, Locker Room and My Teams. Custom team logos dominate franchise identity screens.
- **Contextual** — omit redundant mastheads in Recruitment, signing, trading and the identity editor. Preserve the Draft Complete flourish and the printed wrapper mark. The specialised arena scoreboard remains outside scope.

Use the [original wordmark](../public/assets/ca7/logo.webp) at its native aspect ratio. Never distort, recolour, reinterpret or stretch it. A shared signal effect does not authorise alteration of the master.

### UI.06 — Persistent roster

Use the same card art, proportions, curve, spacing, overlap, scale response and bottom anchor in Recruitment, Draft Complete, Qualifying, signing, registration, Locker Room and Trade Packs. Share inspection, selection where legal, removal, return and insertion. Picking up an outgoing card vacates its place. Cancelling restores it. A confirmed incoming card occupies that exact roster index. Never duplicate or silently reorder cards. Review-only hands remain review-only. No hand in Main Menu, broadcast or My Teams. Arena hands remain specialised.

The live Qualifying fan is the definitive inspection reference (J.4B.2). Use [useRosterHand and CardPeek](../src/ui/draft/useRosterHand.tsx) with the existing draft-peek styles and cardPreviewPlacement. The source card lifts and the preview tracks its position, clamped within the fan. Hold, slide to skim and release to dismiss. Tap a review card for a persistent preview. Leave the surrounding scene visible. Inspection never selects or trades. Preserve direct taps and deliberate drags on selectable cards. This supersedes J.4B.1 modal guidance. Battlefield inspection stays independent.

### UI.07 — Artwork protection

Identify focal regions in the before capture. Keep the menu character silhouette, speaker faces and gestures, stadium skull, identity mark and locker cabinet visible under all relevant controls and longer labels. Compare the widest and tallest logo configurations, international and legacy names, short screens, warning text and keyboard-open states. Keep new features outside protected regions. Intentional cinematic close-ups and inspection overlays are contextual exceptions.

## Implementation and review

| Gate | Deliverable | Review boundary |
| --- | --- | --- |
| J.4A | Shared interface foundations | Measure references, propose shared families, states and layout contracts. Prove them against the menu before family rollout. |
| J.4B | Recruitment Bay family | Offers, roster, inspection, signing, exchange, pack opening and Draft Complete. |
| J.4C | Broadcast and stadium family | Episodes, finales, records and stadium outcomes. |
| J.4D | Professional franchise family | Identity, registration, carousel, pack icon and Locker Room interface. |
| J.4E | Locker Room artistic revision | Approve standalone artwork separately before integration, then review the assembled room. |
| J.4F | Supporting interfaces | Utilities, help, interruptions, recovery and cross-screen verification. |
| J.5 | Integrated visual acceptance | Compare all families against the original audit and accepted intermediate evidence. |

Each row needs a separate commission, comparison and owner acceptance before moving on. Shared dependencies do not pull later work forward. Use the [MT.06 sealed foil icon](../src/ui/teams/TradePackIcon.tsx) for pack inventory and future reward and competition interfaces. Pair it with the real unopened count, keeping pending opportunities separate. J.4D retains the existing room art.

**Open implementation decisions.** Derive dimensions, type sizes, spacing, optical alignment, touch targets, protected-region boundaries, breakpoints, colour values, bevel profiles, focus treatment, dimming strength, performance tolerances and exact icon artwork from measured references and review. Existing measurements describe the baseline only. No token values or new animation timings are approved here.

## Evidence required at every gate

1. Pair baseline and candidate captures at 390 × 844 CSS pixels, DPR 2. Repeat at 320 × 568, 360 × 640 and 430 × 932 at the same DPR. Use equivalent fixture, slot, roster order, names, colours, scroll, focus and confirmation state. Match fonts, readiness, animation settlement and motion preference. Record revision, fixture, viewport, DPR, reference ID and any unavoidable difference. Use isolated contexts and full unaltered frames.
2. Compare transformed bounds and actual painted edges against protected regions. No overlapping controls, clipped labels, inaccessible actions or involuntary shifts. Compare the hand baseline and card centres on related screens. Exercise extreme marks and names, empty, pending, locked, failed and restored states.
3. Exercise touch and keyboard separately. Verify adequate targets, focus visibility and restoration, hold, skim, release, cancellation and rapid input. Open and dismiss a real mobile keyboard with a long team name. Keep the input and confirmation reachable and recover the resting layout.
4. Record or observe transitions in motion and listen to their cues. Compare cold and warm starts, animation delivery, audio synchronisation, mute, reduced motion, backgrounding, interruption, return and teardown. Require no loading, animation or audio regression. Still frames alone cannot establish these behaviours.
5. Run relevant regressions and the production build. Preserve gameplay, AI, progression, rewards, ownership, save compatibility, recovery, card designs, approved artwork, animations, fanfares and performances. Report failures, untested states and owner decisions separately. No Live Arena or results redesign through shared changes. SH.01 reaches the existing in-match utility controls only.
