# BTV opening broadcast

The [creative brief](CREATIVE_RENAISSANCE.md) governs the menu, Draft Night studio and offer table. The series overview, gallery and match still use their established presentation. Play **Team Draft**, watch or skip the desk, tap an offer, then use **Menu** and return to check the same hand and offer. Use `?dev=progression` for isolated saves.

## Runtime

- `src/ui/broadcast/Channel.tsx` shares the masthead, arena plate, effects bus and wipe. Native controls retain touch, keyboard, disabled and focus behaviour in the React shell. `mainMenu.css` supplies the colour, motion, scan, chrome and type tokens. `draftChannel.css` scopes the desk and offer layout. The BTV bug, tagline and programme title are live type.
- The menu adds a transparent ensemble above sweeping lights. `pixi/stadiumLights.ts` uses one fixed 390 × 844 transparent surface, seven camera glints and 34 confetti pieces with retained geometry. No simulation clock or random stream is involved. Visibility and motion changes release the effect surface. Reduced motion retains the static layers, skips the cut and uses the existing accessible draft path.
- A press responds over 120 ms. Two 185 ms diagonal sweeps bracket a 65 ms station ident. The shell keeps the curtain closed while React loads Draft Night. The existing dialogue, offer, pick and burn logic drives the next scene. Cards arrive over 450 ms with a 50 ms stagger.
- The existing Pixi face renderer accepts a broadcast treatment. A separate portrait map and in-memory face cache keep the five Elite illustrations and magenta ribbons local to drafting. A yellow star marks an Elite. Card labels for assistive technology retain the classification. Later picks keep existing art or symbols. Cold loads can show printed fallback values until the renderer is ready.
- The existing MatchAudio synthesizer plays a channel sweep, a dialogue click and a deployment impact on user input. No recorded samples or arena bed. It reads mute and level settings in the current environment and closes on exit.

## Art handoff

All paths below are under `public/assets/branding/`. These are independent runtime files. References remain in `design/references/`. Bangers and Barlow Condensed Black Italic are self-hosted with their SIL OFL licences in `fonts/`. Bangers approximates the painted lettering.

| Layer | Current asset | Production handoff |
| --- | --- | --- |
| Approved logo | bloodzone-logo.png, 1672 × 941 RGBA | Retain the transparent padding and separate live tagline |
| Stadium | bowl.webp, opaque | For independent crowd motion, clean plate 1080 × 2340 RGB plus foreground crowd 1080 × 360 RGBA, bottom aligned |
| Five stars | cast.webp, 1254 × 1254 RGBA | For independent staging, back pair and front trio as two registered 1600 × 1600 RGBA layers with clean silhouette edges |
| Draft host | max.webp, masked with CSS | 768 × 768 RGBA cutout, microphone and hand inside bounds |
| Studio | desk.webp, 900 × 900 RGB | If separating presenters, 1200 × 1200 RGB empty desk set and two matching full-canvas RGBA host layers |
| Elite art | core-011.webp through core-015.webp, 552 × 458 RGB | Final 1040 × 800 RGB action paintings with faces clear of top corners. Same size for the other 20 cards in a later approved pass |

The real mode names, locked Pro Leagues, ten picks and single-tap choice replace the concept's invented controls. The fanned hand needs the lower stage. Existing stat order, rules and crests take priority over the sample card layouts.

## Provisional generation prompts

Built-in image generation produced the following separate assets. Delivery encoding uses WebP. The six original illustrations were split into individual files before shipping.

### Arena plate

Create a standalone environmental background plate of the illustrated sports stadium from the reference, rebuilt without the five foreground stars, typography, buttons, logo, TV bug or any interface. Very tall 9:19 portrait. Symmetrical inside view up from the stands: midnight navy blue smoky dark central space with luminous blue searchlights and dramatic hot pink stadium light banks on side trusses to either edge at upper quarter, small jumbotrons partway down edges, tiered magenta lighting gantries and stands on the SIDES. Bottom 20 percent is important: two large vintage jumbotron screens left and right showing silhouettes of wrestling athletes, a low foreground of backlit cheering audience silhouettes with raised fists (bottom 9 percent, never taller) against brilliant hot pink arena lights. Keep center dark mysterious spacious inky navy haze for compositing. Exquisite 1987 hand painted pulp arcade poster illustration, crunchy ink, screen print grit, vivid electric pink, cyan and blue edge light, tiny star glints. Full bleed, absolutely NO text, UI, logo, borders or lettering.

### Ensemble

Extract/reillustrate ONLY the spectacular tight hero group of five adult sports celebrities from the provided BLOODZONE main menu image. An isolated cutout of the five athletes together as a single transparent layer, waist to heads, fill roughly square image. Preserve the precise charismatic faces, flamboyant hairstyles, poses, rendering, sculpted musculature and original composition of the reference, two men in back and three women in front, heroic low angle, looking upward. Bald roaring heavyweight in red face paint spiked shoulder at upper left, handsome blond smiling showboat in sunglasses and sequinned pink jacket upper right, red mohawk in red and chrome athletic armour lower left, raven-haired glamour wrestler in black studded athletic leotard center foreground, blonde blue facepaint athlete on right. Fully dressed adult pro wrestling outfits. Exact original rich high contrast 1987 handpainted pulp arcade illustration, hot orange skin, blue-white and magenta neon rim highlights, distressed ink texture. Keep heads fully inside frame, bodies overlap all the way to bottom edge with no gaps, crop at hips. NO arena, scenery, glow field, menu, logo, text, buttons, stands, or border. Transparent background.

### Elite portraits and Max

Produce an original game-art production sprite sheet of six NEW 1987 painted pulp action portrait vignettes, filling EXACT 2 columns x 3 rows, edge to edge equal panels, no margins or gaps (vertical seam at 50%, horizontal seams at 33.33%,66.66%). Portrait canvas 4:5, each of six panels landscape. Zero typography, no UI, frames, stars, logos, text, markers or borders. Use attached master key art for face, costume, hot saturated orange skin, inky halftone texture, luminous pink, cyan and white rim highlights and giddy 80s wrestling glamour. Each quadrant is a separate full-bleed painting in a brilliantly lit blue-magenta stadium. Keep faces large and centered with air above hair, no clipping, tight dynamic upper-torso action portraits. Top left VIPER red mohawk female superstar with red lightning eye makeup red and silver shoulder pads lunging forward to deliver a punch. Top right SHOWTIME smug smiling blond mullet man in black sunglasses, sparkling pink star patterned jacket open, pointing at camera in triumph. Middle left WIDOWMAKER black teased hair studded black sports outfit, purple eye makeup aiming down arena with fierce gaze, foreshortened reaching arm. Middle right DEADLOCK massive masked wrestler in blue steel goalie mask and massive futuristic cyan football shoulder pads, braced to block. Bottom left OVERKILL roaring towering bald spiked red armoured strongman with red eye stripe in reference, shoulder charging. Bottom right original adult TV host Max Sterling, sculpted dark brown 80s mullet, handsome white teeth, aviator sunglasses, white suit and black shirt, holding television microphone, pointing out to camera laughing. No labels. Entire artwork is six separate paintings tiled exactly 2 across by 3 down.

### Desk

Redraw the first image as a stand-alone SQUARE illustration of two celebrity hosts at a broadcast desk, matching the painted style and colours of the second reference. This is a new vignette for a 1987 arcade sports game. Preserve the speakers' identities, wardrobe, hair, left-right arrangement and charisma of the first image, both faces large and in upper half of frame, close camera. Theatrical handsome Max Sterling on left, huge smile laughing and pointing to camera, sculpted dark brown mullet, gold chain, open black silk shirt, glowing ivory suit. Equally prominent on right platinum blonde voluminous windblown hair, stunning Nikki Vice in shiny black studded leather jacket with big earrings smirking wryly at camera. One handheld reporter microphone with square blue mic flag marked BTV for each. Glossy black desk edge across the very bottom. Packed stadium and CRT monitors with wrestling silhouettes behind them. Saturated 80s pink and blue stage lighting, warm orange paint highlights on skin, dramatic neon rim light, extraordinarily detailed vintage action arcade box art airbrush, black ink shadows, printed grit. No borders, no logo or writing outside the microphones, no other graphic elements, no captions or UI.
