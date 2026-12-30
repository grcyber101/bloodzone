# CA.7J.4A · Shared interface foundations

Owner accepted J.4A at `c376b8edc4116125c7b7475751f44acd87395c8c`. Implements [MM.01–04](VISUAL_REFINEMENTS.md) only. [Visual Standards](VISUAL_STANDARDS.md) remain authoritative. Original [audit](../docs/VISUAL_INVENTORY.md) revision baa5c71. The before captures were repeated at 420e235 with identical production sources to permit matching shots for every size.

## Main Menu team access

The current poster replaces the single My Teams control in the J.4A measurements below. Each occupied professional slot gets one angled secondary button at least 48 px high with a fitted name, an upright crest and both team inks. Keep the primary campaign action and utility controls separate. The original three-slot carousel remains available in development fixtures.

## Reference measurements

Mobile Chromium, DPR 2. Dimensions in CSS pixels. The DOM layout size excludes transforms. The visible envelope includes skew and rotation. At 390 × 844, [A01](references/visual-standards/A01.webp) measures x169.4, y304.8, 209.8 × 84.9 for the primary action. [A10](references/visual-standards/A10.webp) measures x9, y6, 63.1 × 44 for Menu and x312, y6, 69 × 44 for Skip. Both have 4 × 10 padding, a 2 px ivory edge, dark hatch on #13091c, −7° skew, and Shout 19.5 px at line height 1. The studio masthead uses 3% horizontal insets and a minimum 6 px top clearance plus safe-area handling.

| Viewport | Primary layout | My Teams layout | Primary font | Old utility font | New utility font |
| --- | --- | --- | --- | --- | --- |
| 320 × 568 | 164 × 50 | 154 × 44 | 19.84 | 17 | 15 |
| 360 × 640 | 185 × 53 | 173 × 44 | 22.32 | 17 | 15.3 |
| 390 × 844 | 200 × 70 | 187 × 53 | 24.18 | 17.55 | 16.58 |
| 430 × 932 | 221 × 77 | 206 × 59 | 26.66 | 19.35 | 18.28 |

- **MM.01** keeps the shield and replaces magenta with an ivory edge and lettering on dark hatched ink. The disabled primary retains native disabled semantics, grey ink and lock.
- **MM.02** retains A01's zero padding, −4° rotation and −12° skew. The octagonal shoulder cuts span 5–6% horizontally and 21–23% vertically. Preserve the ivory outer plate, 2 px inset, 2 px black keyline, rivets and 3 px dot pitch. The primary retains its 2 px yellow inner bevel. Secondary uses a quieter 1 px inner line. Both use Shout 400 at the smaller of 6.2cqw and 3.5cqh with unit line height. My Teams previously used 6.5cqw. Long campaign labels retain the 82% adjustment.
- **MM.03** replaces wrapping utility rows with a switch above a 1.25:1 grid. All three use the navigation edge, angle, 44 px minimum, 4 px vertical padding and shared size from the table. Use 2 px horizontal padding for paired labels and 3% / 2% for the switch. The original 6 px utility gap remains vertically and doubles horizontally for skew clearance. The gap between angled actions increases from 5–10 px to max(16px, 4.4cqw) to separate transformed bounds. Utilities have a further 6 px clearance.
- **MM.04** retains the 48% right column, minimum 4cqw right inset and primary's −7% leading margin. The utility group now shares that margin instead of −90%. At 390 the switch moves from x79 to x171. Hero, guest, tagline, traffic and primary anchors remain untouched. No destination changes.

## Opt-in usage

[interface.css](../src/ui/interface.css) supplies local variables on .bz-ui. Use native buttons with .bz-control and the existing .arcade primary or secondary treatment and a label span. Compact buttons use .bz-nav. Apply .bz-danger to the existing three-stage ConfirmAction only. The proof imports the actual guard from draft/DraftSeriesOverview.tsx. It cycles dark, red warning and red confirmation, then resets locally. No real disband callback or game session exists there. Direct and two-stage flows retain their own existing semantics.

The keyboard ring uses ivory on black instead of the existing yellow-on-yellow state. Hover brightens only on hover-capable devices. Active darkens and retains arcade travel or a 2 px navigation press. Reduced motion removes travel on opted-in controls. Retain native disabled attributes.

.bz-spectacle, .bz-identity, .bz-functional and .bz-support describe the four text roles. .bz-panel and .bz-feature demonstrate the restrained and accented containers. .bz-masthead centres its middle item, .bz-poster-rail protects the composition and .bz-dock groups activity actions. Use .bz-mark for supporting scale and .bz-hero for hero width, always with native aspect ratio. Contextual layouts omit redundant branding. No panel is required for the Main Menu.

Existing .arcade paint, icon pseudo-elements, Shout registration, scene sizing and hatch variables still come from mainMenu.css, styles.css and ca7.css. J.4B extends these classes to the Recruitment Bay. Recheck legacy specificity and actual artwork clearance at each future adoption. Diagnostic panel weight, red tones and type scales remain subject to owner review. No new pack icon.

## Evidence and verification

[Open the isolated proof](https://grcyber101.github.io/bloodzone/?dev=interface). Labels toggles length. Reset restores defaults. Tab, hold Space and step through Disband Team with deliberate presses. Escape or outside input cancels. The final step only updates the local sample.

Run local Vite on port 5173 with playwright-core available through NODE_PATH and Chromium at CHROME_PATH. Run `node scripts/check-interface.cjs after` and `node scripts/check-interface.cjs proof`. Set J to an external output directory to retain full PNGs and measurements. Use before with this script against the baseline server. The comparison archive remains outside Git. Matching motion samples seek existing animations to 1500 ms after readiness. Rotation itself advances naturally. State and preference comparisons use reduced motion.

The review set contains 44 paired states and 20 diagnostic views across four sizes. Checks include all menu destinations, keyboard and touch, persistence of the studio switch, confirmation guard, reset, cancellation, disabled actions, geometry and diagnostic storage isolation. Headless emulation cannot establish physical-device frame pacing, safe-area behaviour or subjective audio quality. Protected scenes are outside the new selector scope. No claim of an exhaustive replay of their gameplay or animations.

## CA.7J.4B · Recruitment Bay family

Owner accepted at `9de405d920418e161bce3447410e16833efc6470`. Protect the dynamic J.4B.2 inspection. Compare [B02](references/visual-standards/B02.webp), [B04](references/visual-standards/B04.webp) and [E01](references/visual-standards/E01.webp) with the external DPR 2 evidence. The archive retains J.1 originals at 390 and repeat captures at J.4A across all four sizes. Live draws can differ between runs.

- **RB.01–02** use one ivory pick readout with the existing yellow progress mask. The lower counter is gone.
- **RB.03 / TP.02** share [OfferStage](../src/ui/draft/OfferStage.tsx), the same grid tracks and actual button bounds. The inert grid remains measurable throughout the foil sequence.
- **RB.04–05** dock Begin Qualifying above the existing fan. J.4B.2 supersedes the J.4B.1 dialog. All non-battlefield hands use the live Qualifying fan implementation. OfferStage places the same CardPeek inside the hand container using the offered card centre relative to the fan. Hold and slide to inspect, release to dismiss. Tap a review card to keep the preview open. Press I on a selectable card and Escape to dismiss. A deliberate lift before inspection starts a drag. Run `node scripts/check-bay-popup.cjs` for four sizes and `node scripts/check-hand-motion.cjs` for the motion comparison. Set CAPTURE to an existing external directory for the five-frame sequences and positions.json.
- **PR.01–02 / TP.04** use an ivory signing title and one paired exchange with directional cue, yellow Incoming and ivory Outgoing with a red edge. Trade arms the existing two-step confirmation. Transfer indices and persistence remain in Recruitment and the original session. J.4D extends the signing masthead to Team Brand.
- **TP.01 / TP.03** keep unopened inventory centred on one line in a minimum 52cqw field capped at 245px. MT.06 shares this inline space in J.4D. The destructive guard uses the shared three states. Its no-refund warning sits above the count.
- **TP.05** retains the original wrapper, 2500 ms score, four accents, foil motion tracks and completion effects. No new art, cue, storage or game rules.

### Measured CSS pixels

| Viewport | Offer width × height (left) | Left / right x | Top / bottom row y | Hand top | Begin / Trade top |
| --- | --- | --- | --- | --- | --- |
| 320 × 568 | 110.73 × 157.78 | 45.02 / 164.23 | 59.20 / 225.47 | 459.14 | 405.14 |
| 360 × 640 | 128.84 × 183.59 | 46.23 / 184.91 | 63.75 / 257.17 | 518.34 | 464.02 |
| 390 × 844 | 146.78 × 209.17 | 42.89 / 200.31 | 117.75 / 337.56 | 691.70 | 628.42 |
| 430 × 932 | 161.83 × 230.63 | 47.30 / 220.86 | 127.63 / 369.98 | 764.91 | 695.03 |

All 492 automated tests, the production build and the interface, foil and trade Chromium checks passed. The trade check passed on a standalone rerun after a timeout during concurrent capture. All three grids agreed at each size. At 2499 ms the maximum measured difference from the interactive slots was 0.04 CSS px. The full ten-card fan matched across review, signing, sealed pack, offers and completed trade.

Run the Chromium checks above plus `node scripts/check-trade.cjs` and `node scripts/check-foil.cjs`. Compare timed frames at 450, 625, 1080, 1550 and 1930 ms. Check the last landing against the interactive grid. The live check observes Web Audio source start and duration against the animation clock. Physical speaker latency and device frame pacing require owner testing.

Shared classes remain opt-in. The bay relies on the original styles.css hand and grid, ca7.css ink and type, mainMenu.css arcade paint, draftCelebration.css sparkle and trade.css motion. The registration editor retains its original masthead.

## CA.7J.4C · Broadcast and stadium family

Owner accepted at `297cd68750a6561d426b31d1dd7c673bacbf7107` with 8/8 owner checks passed. Scope ends at BC.01–04 and QL.01–04.

- **BC.01–03** All three episodes share the A10 masthead with equal Menu and Skip controls, a centred supporting mark and the original full-scene advance target. Reserve four lines in the lower caption area and a row for Next during reveal. Max and Nikki share one nameplate width in yellow and cyan respectively. Leave the original camera, gestures and reactions intact.
- **BC.04** StudioFinale renders the A12 banner, ivory lead, yellow impact and red shadow from each episode's script. Performance owns cues, interruption handling and the automatic cut.
- **QL.01–03** Keep B05's narrower supporting mark between the controls. Use an ivory record edge and the existing gold and red outcome exceptions. Disband uses the shared three-stage warning colours and retains the 400 ms guard. Dock the primary above the original fan. Preserve source-relative inspection.
- **QL.04** Future competition scenes should transform the same place. B05 retains entrance light, haze and spacecraft. B08 warms the architecture and celebrates with continuing fireworks. B09 dims the venue after the third defeat. Preserve the one-time fanfares and the existing motion preferences.

Compare all 16 dialogue beats, three finales, three stadium states and three Disband steps at 320 × 568, 360 × 640, 390 × 844 and 430 × 932. At 390 × 844 the resting action begins at y628 and the hand at y692. Check the same touch skim across all stadium states with `scripts/check-hand-motion.cjs`. Run `scripts/check-elimination.cjs` for caption stability, acknowledgement, exit and recovery. Keep comparison captures outside Git.

## CA.7J.4D · Professional franchise family

Owner accepted at `01ae2d739b7c49d4985a2a05f6ff3ddbc2e29b5b` with 13/13 checks passed. No LR.01 artwork changes.

- **PR.01, PR.03–05** Team Brand uses the bay title and navigation. Keep yellow tabs and selected outlines, ivory control edges and team inks on the field. Fit the editable name down to 16px, retaining native input scrolling for longer text. The same ink-fitted preview and grid budget serve both sides of confirmation. Keep the brief signing impact and the larger registration flourish with its 3.3 s fanfare.
- **MT.01–05** The numbered slot buttons carry carousel position. Keep the arrows clear of the logo by 6px at rest. Reserve both team inks for registered slots. Empty and reserved slots retain steel grey. Protect the angled banner.
- **MT.03, LR.04** ProfessionalRecord already supplies the persisted values. Both scenes now use one horizontal layout, green wins, red losses and ivory draws. Preserve the dash for unknown history and plus sign for partial counts.
- **MT.06, TP.01** TradePackIcon is a small hand-authored inline silhouette derived from E01 with cyan crimped seals, a scarlet slash, ivory flash and black keylines. Use beside live counts in My Teams, the locker dock and the pack scene. Future competition and reward graphics should reuse this mark. Its adjacent text carries the accessible meaning.
- **LR.02–05** The original artwork ended the cabinet at about 63% height. Place the record at 64–70.4% and end the paired dock at 80.4%, clear of the anchored hand. The J.4E.2 check is below. Preserve the room lighting, mounted franchise, three Disband safeguards and dynamic fan.

Compare the four standard portrait sizes with the external J.4D captures. Check wide and tall marks, long and international names, every editor category, the three confirmation colours, disabled inventory and pending offers. Run check-showcase, check-locker, check-trade and check-foil under scripts with local Chromium. Keep evidence outside Git.

## CA.7J.4E.2 · Locker Room integration

Owner approved the artistic master at `4c8de65d4eb2cae9857d10c32ba4ebd255156d82`. Owner accepted J.4E.2 at `b7a26dc302c68ed64ef3ec027d7d1c3c7959d229` with all 7/7 checks passed. [Reference plates and original proofs](references/ca7/locker-j4e1/README.md) remain outside the build. The previous neutral is archived as original.webp.

| Three layers | Neutral bytes | Primary bytes | Secondary bytes | Total bytes | Decoded RGBA estimate |
| --- | ---: | ---: | ---: | ---: | ---: |
| J.4D · 960 × 1366 | 532,766 | 223,440 | 51,518 | 807,724 | 15.01 MiB |
| Approved master · 1024 × 1536 | 2,551,590 | 101,838 | 70,546 | 2,723,974 | 18 MiB |
| Production AVIF | 460,344 | 101,838 | 70,546 | 632,728 | 18 MiB |
| Compatibility WebP | 700,124 | 101,838 | 70,546 | 872,508 | 18 MiB |

Encode neutral.webp directly at native size with Sharp 0.35.6. AVIF uses quality 76, effort 6 and 4:4:4 to retain fine colour boundaries. WebP uses quality 91, effort 6 and smart subsampling. Copy both alpha masks byte for byte. The scene pool waits for the wall and both masks. Only load WebP on AVIF failure and reuse the successful choice. No new animation, artwork transforms or controls.

At 320 × 568, 360 × 640, 390 × 844 and 430 × 932 the cabinet bottom at row 935 clears the record by 18, 20, 26 and 29 CSS pixels. Compare turquoise/violet against the approved proofs and check gold/cobalt, crimson/lime, navy/cobalt and glacier/gold. The J.4D dock and hand anchors remain unchanged.

Nine alternating local Chromium createImageBitmap runs per three-layer set gave median decode times of 77 ms for J.4D and 78 ms for production AVIF, with ranges of 67–90 ms and 64–176 ms. The test excludes transfer time. One local Chromium session measured 2044 ms from cold click to mounted locker including card preparation, then 16–26 ms on five returns. No extra plate decodes on warm entry. Post-GC JS heap was 8.8–9.3 MiB across exits. Decoded estimates assume four bytes per pixel per layer in the existing 48 MiB pool. Neither heap readings nor these estimates measure GPU memory or device-specific decode costs.

## CA.7J.4F · Shared and exceptional screens

Owner accepted J.4F at `0504717518c98a915374ea5d6cdb9751c72f9c27` with all 6/6 checks passed. All 44 refinements are individually accepted. Owner formally accepted J.5, completing CA.7J. Independent review was sampled, with physical-device and listening limits recorded in the integrated review.

- **SH.01 and SH.05** Menu and managed match utilities keep the navigation row outside the scroller. Both use MatchPreferenceControls and HowToPlay. Native disclosure controls expose five rules topics with existing card crests and mechanic strokes. Preserve the fallback guide's expanded sections.
- **SH.02** Standby, landscape and failure share the bootstrap signal. Only failure exposes the yellow Retry and contextual dark alternatives.
- **SH.03** Keep J.4B.2 intact. Exercise source switching and release with check-hand-motion.cjs, then hold, keyboard inspection, selection and drag with check-bay-popup.cjs. Battlefield gestures remain separate.
- **SH.04** Use ivory for context, yellow for warnings and red for errors. Keep retry and cancellation distinct. Existing save removal retains its warning and final confirmation. Never replace unreadable data implicitly.
- **SH.06** Compare 320 × 568, 360 × 640, 390 × 844 and 430 × 932 in Chromium. External BLOODZONE-J4F captures cover touch emulation, keyboard, scrolling, rotation, failed loading, retry and save recovery. A physical mobile keyboard still needs device testing.

**Verification** 495 tests passed and the production build succeeded. The external review gallery includes 84 paired captures and motion-on inspection sequences. Locker Room, showcase, trade and hand-motion checks passed. The offer check timed out once returning a card during concurrent browser testing and passed on an isolated rerun.

**Guide review** The current board, deployment, Freeze, Cover, Enrage, Inspire, Shield and Rally descriptions agree with MECHANICS.md for standard play. J.5 corrected the route through Enter Locker Room and Compete and clarified the studio-off path. See the [review methodology](../docs/INTEGRATED_REVIEW.md).
