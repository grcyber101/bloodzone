# BLOODZONE Game Structure

The [Stage 1 acceptance record](FRAMEWORK_ACCEPTANCE.md) documents the accepted end-to-end loop and the functional invariants for subsequent work.

The [CA.7 Creative Bible](../design/CREATIVE_BIBLE_CA7.md) governs Stage 2 presentation alongside the [Visual Standards](../design/VISUAL_STANDARDS.md). The implementation notes below describe the shipped game.

[Scene readiness](ASSET_STREAMING.md) controls when a composed view enters. It never generates a draft offer, commits a pick, acknowledges a receipt or writes a save.

## Entry points

[Live Arena](../design/LIVE_ARENA.md) shares its standard 7 × 7 broadcast frame and pit with the isolated visual Lab at `?dev=arena`. Use `?dev=1` for interaction tests. Nonstandard dimensions retain the prior Pixi venue.

The default URL opens **Draft New Team** (or **Continue Draft**, **Continue Qualifying**, **Continue Registration**) and up to three team buttons, with Settings and How to Play. Each team opens its own Locker Room. Three registered teams disable starting a draft.

**How to Play** opens a [25-card reference and loan-team training](SINGLE_PLAYER_FINISH.md). Training mounts a disposable managed arena using the shared engine, its own hands and the usual AI. The match ends on exit or reload. No campaign checkpoint, team inventory, competition receipt or professional record is involved.

Use `?dev=emblems` for the isolated [Emblem Lab](EMBLEM_LAB.md). It bypasses Coach progression and team storage.

Use `?dev=1` to boot directly into the arena prototype and its existing Game menu. Match Lab, test decks, hot-seat play and the Broadcast Studio preview are available there. Use `?dev=1&renderer=html` for the maintenance fallback. Existing local-only diagnostics retain their local build requirements.

New matches use the standard 7×7 board. Qualifying and Play Match resume existing 8×12 checkpoints at their original size. In the PixiJS Match Lab, select **Arena dimensions** and restart to experiment with 8×12, 7×10, 6×9 or 5×7. [Battlefield visual language](../design/BATTLEFIELD_VISUAL_LANGUAGE.md)

Use `?dev=progression` to playtest the normal game with development-only progression fixtures. It uses an isolated save and preference namespace, with a **DEV PLAYTEST** indicator and a fixture tool on the playtest main menu. [Playtest guide](PLAYTEST.md)

## Ownership and lifecycle

- [GameShell](../src/ui/GameShell.tsx) owns the entry point, active player-facing screen and one local Draft Series session. The menu and Qualifying mount independently. Returning to the menu or reloading preserves the saved draft, offer or series record.
- [Qualifying](../src/ui/draft/DraftNight.tsx) owns its temporary dialogue, gestures, animation and card rendering. The [draft session](../src/ui/draft/draftNightSession.ts) connects the authoritative Team Draft and Draft Series engines to local persistence. Presentation resources are released when the screen closes.
- [The arena](../src/ui/App.tsx) owns combat interaction, AI, playback and audio. The shell mounts it with the saved fixture and opponent profile for a qualifying match. The development entry mounts the same arena with Match Lab and test controls. The competitive context offers presentation, accessibility and audio settings and saves before playback.

**Qualifying** reserves a slot at draft start. Draft Complete leads into the stadium campaign. On the tenth victory use **Register this team! → studio → mandatory Elite trade → identity → Team Registered! → Main Menu**. Resume registration from its durable step.

After **Next Match** saves the fixture, the shell mounts the arena directly. **Resume Match** uses the same path with the saved checkpoint. The shell returns from completed arena playback to the persisted result receipt. Only the series screen acknowledges that receipt. On the qualified stadium the registration action acknowledges it. The celebration itself never does. After defeat three, Continue dismisses the final receipt and opens the optional studio farewell. Menu dismisses it directly. Neither the stadium nor farewell reserves a team slot.

## Opening broadcast

The main menu’s **Studio broadcasts** switch defaults to On. Off takes new drafts straight to recruitment and advances the congratulatory broadcast checkpoint through the usual save path before Elite signing. The preference is local to the browser, isolated for progression playtests and independent of campaign saves. Studio replay diagnostics remain available.

[Channel](../src/ui/broadcast/Channel.tsx) shares the masthead and effects bus between the menu and Qualifying. Cut straight to ready scenes. The shared CRT signal is the only loading transition. The React shell retains accessible mode buttons and navigation. The CA.7C [spaceport](../src/ui/broadcast/Spaceport.tsx) combines separate sky, architecture and character layers from `public/assets/ca7/menu/` with passing spacecraft, a brief scale and tilt as each character appears and PixiJS foreground effects. The four original menu guests are provisional illustrations with no card identities. The menu loads the next guest on demand, pauses when hidden and keeps a static composition under reduced motion. Live Arena uses the PixiJS match renderer.

[CA.7D.1](BROADCAST_IDENTITY.md) opens new drafts with a skippable theatrical welcome. The isolated `?dev=performance` replay bypasses GameModes and both save adapters. The recruitment bay places four prepared offers against the illustrated facility. The pick strip includes Menu and progress. Qualifying remains the accessible screen name. After pick ten lands, the same recruitment screen shows Draft Complete! above the inspectable hand. Continue Draft restores that review until Begin Qualifying opens the Qualifying stadium. The shared hand keeps its resting geometry. Qualifying layers the arena gate, warm entrance lighting and slow haze over the spaceport sky and traffic. All ten victory lights and three defeat lights use the series record.

Recruitment preloads four WebPs from `public/assets/ca7/draft/`. Two banks of three beams (`light-shaft.webp`) sweep through the vent haze (`steam.webp`) in `tunnel.webp`, behind matching cases (`kit-case.webp`). Both banks mirror one choreography in `draftChannel.css`. Offer, pick and completion lighting follows card readiness and the existing flight state without delaying input. Motion pauses with the channel and stays off for reduced motion.

Both locations use one inspectable fan with the shared card textures. Tap or use the keyboard for a persistent preview, or hold, slide and release to browse. A pick commits before the chosen card lifts into the fan and the other three withdraw. Reduced motion skips the flight and freezes the scenery. The shared Channel pauses ambient animation when hidden and releases Pixi lighting on exit.

See [Live Arena](../design/LIVE_ARENA.md) for the arena assets, scoreboard timing and presentation lifecycle.

## Professional teams

[Team-centric Progression](TEAM_PROGRESSION.md) is authoritative. Select the team name and logo on the Main Menu to open its Locker Room for record review, roster inspection, team pack opening, permanent trades and disbandment. Trade Packs opens a sealed wrapper or resumes an outstanding offer in the recruitment bay. Only activating the wrapper spends inventory. Compete opens the Competition Carousel on Scrim or restores an outstanding match or result. Back from selection restores the selected Locker Room. The campaign button handles drafting and continuation. Unregistered slots have no separate button. New [Singleplayer competitions](PROFESSIONAL_COMPETITION.md) save the match and team inventory together in Coach v10. Scrim commits free practice immediately. New professional commitments introduce both saved identities through the skippable three-second Collision broadcast before arena play. Resuming bypasses Collision. Outstanding matches and results take priority even from another Locker Room. Match Results can return directly to the match owner’s Locker Room or to the Main Menu. See the [integrated playtest](PROFESSIONAL_REVIEW.md). Skirmish commits one to three unopened team packs only after a separate confirmation. Multiplayer is reserved. Older matches retain their separate checkpoint. Former shared resources are archived.

## Navigation and support

The main menu keeps status hints in accessible button descriptions without visible captions. Open a team’s Locker Room and choose Compete for suspended matches, results and pending rewards. Compete prioritises the saved match and preserves its original roster even if the Coach selects a different team. If a saved match lacks a team button or the match save is unreadable, Match Recovery provides an independent route. Starting a new match requires a registered team.

How to Play and Settings are available from the main menu and in the arena. They share the same rules guide and presentation preferences. The main menu can refresh saved progress when another tab writes or the page becomes visible. Trade and match writes retain their existing stale-save checks.

A reward receipt links to the earning team. Resolve it before changing the roster.
