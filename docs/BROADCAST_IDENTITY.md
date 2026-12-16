# BLOODZONE Broadcast Identity

## CA.7D.1 · The Theatrical Stage

The owner formally accepted CA.7D.1 after all five final playtest checks passed. Vocalisations remain placeholders until CA.7I. Further dialogue and caption refinement is deferred. [CA.7D.2](ASSET_STREAMING.md) prepares the studio and scripted poses before starting the performance, including replay.

The studio window now looks onto a tiled 7×7 tactical arena. The landscape alone was revised with ImageGen and exported to `arena-view.webp`. The studio, crew and cast remain separate. During text reveal the accessible advance button keeps its label without an on-screen instruction.

Tapping **LETS GO!** brings both hosts forward for **Start your Team Draft!** with sweeping lights and a synthesised sting. The finale holds for about 2.1 seconds including the pose and lettering, then cuts directly to recruitment or the shared CRT signal while assets finish loading. Skip bypasses the remaining performance at any point. Reduced motion bypasses the finale. In the independent preview, completion returns to Replay without starting a draft.

The [Creative Bible](../design/CREATIVE_BIBLE_CA7.md#character-performance-direction) governs the current identities. **Draft New Team** opens directly on Max’s first line. Signal Lost shares the Standby CRT and adds recovery controls. Tap once to reveal a line and again to advance, or skip directly to recruitment. Menu leaves before a draft begins. Returning to a saved pick bypasses the introduction.

**Replay** at [the performance preview](https://grcyber101.github.io/bloodzone/?dev=performance). Replay Welcome to Qualifying mounts the same production without a campaign, uses the current audio preferences and returns to the replay button after completion or Skip.

The [script](../src/ui/draft/draftNightScript.ts) supplies a beat per line. Set speaker, text, voice cue, camera zoom and optional marks for each actor. A mark gives a pose suffix, horizontal centre and height in stage percentages, and optional horizontal reversal. Omit a mark to exit. Speaking brings a performer forward. A smaller listening pose keeps its feet on the stage. The [React stage](../src/ui/broadcast/Performance.tsx) uses the shared dialogue controller and channel audio. CSS composites the vista, architecture, spotlights, performers, camera operator and live captions. Reduced motion cuts directly between poses. Hiding pauses text and animation and stops audio. Unmount releases timers and listeners.

Generated six transparent full-body plates, using the first drawing of each host as the continuity reference for the other two. Standalone arena, transparent proscenium and alien camera operator illustrations complete the set. All are optimised WebP files in `public/assets/ca7/studio/`. Replace poses as `<presenter>-<pose>.webp` on the same 680 × 1020 transparent canvas, keeping feet on the baseline. The [original vocal synthesis](../src/ui/broadcast/vocalisations.ts) drives three resonances with pitched pulses and breath noise. The shared Web Audio effects bus caches clips and honours master volume, effects and mute. No recorded dialogue or samples.

## Historical studio and earlier implementations

The notes below describe earlier artwork, including the legacy development preview and optional commentary. They do not define the CA.7D.1 cast or setting.

This document records the established presenters and shipped studio. For future treatments, the [CA.7 Creative Bible](../design/CREATIVE_BIBLE_CA7.md) supersedes the alternate-1987 setting and earlier studio and branding direction below.

**The Coach never leaves the broadcast.** BLOODZONE is live television from an alternate 1987, where a futuristic professional arena sport sells danger, celebrity and spectacle. Modes, rules explanations, Team Draft, match commentary and qualification should feel like segments of the same show. Clear game information comes first. The presenters, studio and broadcast graphics give it a consistent voice.

## Presenters

Max and Nikki represent BLOODZONE directly. Use the master logo for transitions, BLOODZONE on microphone flags and BLOODZONE LIVE for on-air graphics. Older reference sheets show superseded branding. The [opening broadcast](../design/OPENING_BROADCAST.md) uses its own painted studio shot.

### Max Sterling — The King of Prime Time

Max is the theatrical host. He talks up the spectacle, courts celebrities, flirts shamelessly and treats ratings as a competitive sport. His look pairs sculpted dark hair and an athletic build with a dazzling smile, an ivory designer suit, an open black silk shirt and gold jewellery. He sits camera-left.

### Nikki Vice — Beauty, Brains and Brutality

Nikki is the tactical analyst. She explains the play precisely, spots what the cameras missed and punctures Max's hype with a dry, dark sense of humour. Her look pairs voluminous platinum-blonde hair and dramatic 1980s makeup with fitted black leather, chrome detailing and bold jewellery. She sits camera-right.

Both presenters are equal stars. Their playful rivalry, flirtation and sarcasm depend on mutual confidence. Max makes the audience care about the moment. Nikki makes sure the audience understands what happened and why.

## Studio and artwork continuity

Use a straight-on camera for the master studio shot. Seat both presenters behind an extravagant black-and-chrome desk with prominent BLOODZONE branding and frame them with CRT monitors and electronic broadcast graphics. Red, cyan and magenta lighting should suggest a lavish corporate sports production, with the styling of late-1980s television, professional wrestling and glam metal.

The approved presenter references establish each character's face, hair, clothing and accessories. Keep those details consistent across the individual dialogue portraits and the studio shot. Frame both faces and the desk branding so the studio composition remains intelligible at portrait phone widths. Use the existing BLOODZONE wordmark when branding appears in the interface.

## Artwork and preview

Open **Game menu → Match lab → Broadcast Studio preview** in the PixiJS interface. The gallery keeps the full studio frame visible on narrow screens and presents the two portraits side by side. Images load when the preview opens.

| Asset in `public/assets/broadcast` | Dimensions | Purpose |
| --- | --- | --- |
| `broadcast-studio.webp` | 1254 × 1254 | Straight-on master with both presenters and the branded desk |
| `max-sterling.webp` | 800 × 1000 | Max's dialogue portrait |
| `nikki-vice.webp` | 800 × 1000 | Nikki's dialogue portrait |

The built-in ImageGen tool generated all three images using the supplied visual references. The master used both reference images, with Max first and Nikki second. The portraits each used their own reference. The WebP derivatives total about 648 KiB and preserve the original compositions.

## Broadcast dialogue

Choose **Play intro** in the Broadcast Studio preview. Tap the studio shot or the speech bubble once to reveal the current line, then tap again to advance. **Skip dialogue** returns to the artwork gallery, where **Replay intro** restarts the sequence. Reduced motion reveals each line in full. Assistive technology receives each complete line once.

- [Dialogue controller](../src/ui/broadcast/dialogue.ts) owns a sequence of typed `{ speaker, text }` entries. It provides `getState()` and `subscribe(listener)` for a view, plus `start(script, { instant, onComplete })`, `tick(frame)`, `reveal(frame)`, `advance(frame, instant)` and `skip(frame)`. Pass the last displayed frame to input methods so stale events cannot consume a later line. The completion callback receives `"completed"` or `"skipped"` exactly once per run.
- [React playback hook](../src/ui/broadcast/useBroadcastDialogue.ts) manages the reveal clock and reduced-motion preference. It exposes `{ state, start, advance, skip }`. A React caller can use `start(script, onComplete)` with its own layout. The timer and preference listener are cleared when playback stops or the host unmounts. Closing the preview via the surrounding dialog ends the session without reporting sequence completion.
- [Intro script and presenter metadata](../src/ui/broadcast/studioIntro.ts) supply the lines and portraits to the existing studio preview. The dialogue controller has no references to Team Draft, qualification, combat or studio assets.

The skippable Qualifying introduction explains the three Standard Player picks, mixed offers and post-registration signing. There is no mid-draft desk break. [Draft Night scripts](../src/ui/draft/draftNightScript.ts) are fixed broadcast segments. Card offers and picks are handled separately by the draft engine. Studio commentary has no effect on either.

Max and Nikki bookend Qualifying. Keep the welcome and optional elimination script. The qualified stadium hands off directly to registration until CA.7F.2. Its original 4.4-second fanfare uses the [shared synth voices](../src/ui/broadcast/draftFanfare.ts) and effects volume. The title and first burst land on the 0.85-second downbeat. Routine matches proceed without commentary. The standings graphic uses ten victory lamps and three defeat lamps, and outlines the lamp earned by the current result. The small entrance and result animations are static with reduced motion.

The tenth victory carries a dedicated **Qualification broadcast**. Max and Nikki present the franchise's arrival before the Coach confirms its name, colours and insignia. Registration and the team gallery use the same chrome broadcast treatment and draft-room backdrop. Original team insignia are drawn as monochrome SVG paths in [FranchiseIdentity](../src/ui/teams/FranchiseIdentity.tsx).

## Generation prompts

### Draft Night backdrop

The built-in ImageGen tool used the studio master as a materials and lighting reference. The 850 × 1700 WebP is about 140 KiB and loads on the Draft Night screen. [Draft Night artwork](../public/assets/broadcast/draft-night.webp)

> Use case: historical-scene. Create one finished edge-to-edge portrait 1:2 background plate for the BLOODZONE Draft Night game screen, an original late-1980s dystopian professional arena-sport television broadcast. The input image is exclusively a style and materials reference for the existing studio: lacquered black, ribbed chrome, hot red and magenta practical neon, cobalt-cyan CRTs and analog camera atmosphere. Scene: a special draft-selection table with no people, near-overhead broadcast camera looking down nearly vertically, straight axis, parallel sides, subtle analog film texture, cinematic premium artwork. Compose precisely for live UI: top 8–15 percent can show a recessed row of believable small curved CRT monitors with abstract graphics and analog indicator lights; centre from 14–82 percent height and 8–92 percent width is a quiet, nearly black graphite table surface with faint dark felt texture, simple rectangular beveled chrome edging close to the side margins, restrained electrical reflections and no objects inside. At the bottom 82–100 percent place a physically connected shallow recessed hand bay in charcoal, trimmed with thin cyan and reddish lighting toward the lower corners, dark enough for fanned cards to dominate. Decorative knobs, cooling grilles and cabling live in the corners and narrow outer strips, densely detailed there but subdued. Keep the entire middle low contrast and mostly matte so four brightly illustrated 2×2 offer cards and burning ember effects take focus. Preserve vertical composition from compact portrait to tall phone, with safe headroom and no essential detail on the outermost edge. Original atmospheric photoreal painted production art, glamorous retro corporate sports set, no wrestling ring, crowd, people, letters, logos, words, numbers, icons, game cards, card slots, on-screen UI, or watermarks.

### Max Sterling

Use case: historical-scene. Generate a finished 4:5 vertical waist-up dialogue portrait of adult fictional BLOODZONE TV host Max Sterling. Image 1 is the approved identity, clothing and lighting reference. Closely preserve his particular jaw, eyebrows, dazzling smile, sculpted dark swept mullet, tan, broad-shouldered ivory designer suit, open black silk shirt, gold chain, gold watch and lapel pin. He is at ease addressing the studio camera, with a charismatic smile and relaxed shoulders. Around his hair leave a small safe margin; keep his face large and centred within the top half for cropped phone displays. Background: dark 1987 black-chrome broadcast set with defocused CRT lights and red, cyan and magenta practical light accents, natural facial exposure, restrained period bloom and fine grain. High-end photoreal 1987 sports television publicity photography, visible skin and fabric texture. Portrait only, no printed text, logos, frame or watermarks.

### Nikki Vice

Use case: historical-scene. Generate a finished 4:5 vertical waist-up dialogue portrait of adult fictional BLOODZONE tactical analyst Nikki Vice. Image 1 is the approved identity, clothing and lighting reference. Preserve her facial structure, voluminous swept platinum hair, bold violet eye makeup and red lipstick, fitted glossy black leather jacket with dramatic pointed shoulders and chrome studs, silver hoops and cuff. Her direct studio-camera look is intelligent, composed and wry, a barely amused half-smile. Leave a small margin around her hair and keep her face large and centred in the top half for cropped phone displays. Background: dark 1987 black-chrome broadcast set with defocused CRT lights and red, cyan and magenta practical light accents, natural facial exposure, restrained period bloom and fine grain. High-end photoreal 1987 sports television publicity photography, realistic skin and leather. Portrait only, no printed text, logos, frame or watermarks.

### Studio master

Use case: historical-scene. Generate the finished master camera shot for fictional BLOODZONE, a live televised arena sport in an alternate 1987. Image 1 is the approved Max Sterling facial, hair and costume reference; image 2 is the approved Nikki Vice facial, hair and costume reference. Closely preserve Max's tan, sculpted dark swept mullet, broad smile, ivory suit, open black silk shirt and gold jewellery, and Nikki's voluminous platinum hair, precise dark violet makeup, red lips, fitted glossy black leather, chrome trim and silver jewellery. Straight-on eye-level camera in a near-square frame. Both clearly seated shoulder-to-shoulder with equal prominence behind a lavish black and chrome sports broadcast desk, Max on the viewer's left and Nikki on the viewer's right. Both are looking at the viewer as if opening the show, Max theatrical and welcoming, Nikki poised and slyly amused. Keep both complete heads and the desk's main logo within the central 70 percent of the composition so a modest vertical phone crop can preserve both. A bold illuminated red-and-steel italic wordmark reads exactly BLOODZONE. Frame the desk in physical curved-glass CRT stacks displaying abstract score grids, studio rafters and incandescent strips, with strong red, cyan and magenta accents and warm flattering skin light. Photoreal glamorous 1987 analog syndicated wrestling-and-arena studio, polished practical set, rich black leather and glossy chrome, restrained film grain. No generic cyberpunk costumes, modern esports hardware, additional people, gore, captions or watermarks.

## CA.7F.2 — Welcome to the Big Leagues

Open [performance diagnostics](https://grcyber101.github.io/bloodzone/?dev=performance) and select **Welcome to the Big Leagues**. The six beats in `broadcast/bigLeagues.ts` reuse the welcome manifest, actors, dialogue and channel audio. Next through the last line or Skip brings up the same held finale. Only **MEET THE ELITES!** invokes the completion callback. The preview returns to diagnostics with a development message and never opens a save. Menu exits to the main menu.

For CA.7F.3, Register This Team! should open this episode until the completion callback durably advances registration and stores the four offers once. Keep dialogue position transient. On failure allow retry. Leaving early must preserve access. After success resume signing or identity directly, without replaying, rerolling or awarding twice. Until that trade exists, live registration and its subsequent collection reward stay unchanged.
