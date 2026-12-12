# BLOODZONE — Creative Renaissance

## Status
Historical specification. The [CA.7 Creative Bible](CREATIVE_BIBLE_CA7.md) supersedes conflicting guidance below, including the setting, art direction, branding and original screen scope. This file records the earlier work and its design context.

## Authority
Approved direction: arcade excess + analogue television + pulp action + exploitation glamour. Alternate 1987 hyperviolent commercial sport; irreverent, glamorous, exaggerated adult sporting celebrities. Fluorescent pink, cyan, electric blue, yellow, chrome, midnight blue; gold reserved for professional achievements. PRIME TIME. NO MERCY. The Coach never leaves the broadcast.

References guide visual decisions. Existing rules and routes remain authoritative over invented names, stats, controls, grid sizes, trophies and modes. Compose environments, characters, controls, live text, lighting, particles and animation independently. Never ship full-screen concept images as runtime backgrounds, place hotspots on screenshots or use concept sheets as texture atlases.

## CR.6A · Permanent creative requirements

**One brand.** BLOODZONE is the sport, the television broadcast and the entertainment brand. Use the master wordmark on animated idents and BLOODZONE LIVE on broadcast graphics. A LIVE lamp beside the masthead reads as one signature. Microphones carry BLOODZONE. Ignore rival network marks in earlier concept art.

**Make the Coach care who walks out.** Follow the [Character Bible](CHARACTER_BIBLE.md). Cast silhouettes and temperaments as deliberately as costumes. Draw on wrestling showmanship, physical comedy, menace, glamour and eccentric eighties occupations. Let the crowd react to a signature gesture. Light, sound, animation and touch should build anticipation and celebrate the moment a Coach discovers a favourite.

**Card art sells the game.** Commission every card as a standalone piece worth inspecting even if the Coach never plays it. Give Standards and Elites equal artistic care. Show personality, movement and mechanical identity in action. For Arena cards, show how the structure changes the space. For Specials, show the instant the effect changes someone's fortunes. Change the angle, environment, scale, pose and lighting between cards. Avoid repeated headshots. Check rich colour, silhouette and focal contrast at offer, inspection and battlefield sizes. Keep frames, labels, statistics and UI out of the painting.

**Approved benchmark.** [VIPER — The Untouchable](references/viper.png) establishes the storytelling and finish expected of the set. Preserve her identity across presentations. Other Players need their own visual language, palette and composition. Only approved independent illustrations and the master logo may be exported from the references for runtime use.

## CR.6 vertical slice
Read AGENTS.md and existing creative/game structure docs. Inspect current PixiJS, React shell, audio and draft lifecycle. Implement living main menu and transition into existing Draft Night, with a limited shared styling pass on its entry/first pick so continuity can be assessed. Preserve actual menu modes, existing draft rules and persistence. Do not rewrite engine, AI, storage, arena or progression. No new dependencies unless justified. Establish reusable typography, palette, controls, scene lifecycle and motion tokens. Choose licensed fonts or existing assets; document choices. Use real runtime motion (lighting, particles, responsive controls, broadcast wipe), not merely moving a whole poster. Use existing assets provisionally where appropriate; list missing isolated production assets with exact sizes, alpha and layer requirements. Do not claim final visual fidelity if assets are missing. Audio: reuse existing infrastructure, original provisional cues only, gesture unlock and mute. Target portrait 360x800, 390x844, 430x932, safe areas, reduced motion, pause hidden rendering, bounded GPU resources. Target 60fps; measure where possible, distinguish desktop from phone. Proposed wipe 350ms, button response 120ms, card entrance 450ms; skippable longer sequences. Keep production saves isolated from dev testing.

## Acceptance
Run focused tests and build; capture actual mobile viewport screenshots of menu and Draft Night plus transition recording if feasible. Compare to references. Report missing assets and visual deviations, performance evidence, tests, commit and deployment. No full-game redesign until user approves running slice. Update AGENTS.md with no-flattened-concepts rule and reference authority; reconcile conflicting old creative guidance. Keep references outside public runtime assets. Follow repo workflow and preserve unrelated changes.
