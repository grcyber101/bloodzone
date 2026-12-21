# CA.7J.4A · Shared interface foundations

Awaiting owner review. Implements [MM.01–04](VISUAL_REFINEMENTS.md) only. [Visual Standards](VISUAL_STANDARDS.md) remain authoritative. Original [audit](../docs/VISUAL_INVENTORY.md) revision baa5c71. The before captures were repeated at 420e235 with identical production sources to permit matching shots for every size.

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

Existing .arcade paint, icon pseudo-elements, Shout registration, scene sizing and hatch variables still come from mainMenu.css, styles.css and ca7.css. This milestone does not migrate existing family selectors. Recheck legacy specificity and actual artwork clearance at each future adoption. Diagnostic panel weight, red tones and type scales remain subject to owner review. No new pack icon.

## Evidence and verification

[Open the isolated proof](https://grcyber101.github.io/bloodzone/?dev=interface). Labels toggles length. Reset restores defaults. Tab, hold Space and step through Disband Team with deliberate presses. Escape or outside input cancels. The final step only updates the local sample.

Run local Vite on port 5173 with playwright-core available through NODE_PATH and Chromium at CHROME_PATH. Run `node scripts/check-interface.cjs after` and `node scripts/check-interface.cjs proof`. Set J to an external output directory to retain full PNGs and measurements. Use before with this script against the baseline server. The comparison archive remains outside Git. Matching motion samples seek existing animations to 1500 ms after readiness. Rotation itself advances naturally. State and preference comparisons use reduced motion.

The review set contains 44 paired states and 20 diagnostic views across four sizes. Checks include all menu destinations, keyboard and touch, persistence of the studio switch, confirmation guard, reset, cancellation, disabled actions, geometry and diagnostic storage isolation. Headless emulation cannot establish physical-device frame pacing, safe-area behaviour or subjective audio quality. Protected scenes are outside the new selector scope. No claim of an exhaustive replay of their gameplay or animations.
