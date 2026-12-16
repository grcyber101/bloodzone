# BLOODZONE Game Structure

The [Stage 1 acceptance record](FRAMEWORK_ACCEPTANCE.md) documents the accepted end-to-end loop and the functional invariants for subsequent work.

The [CA.7 Creative Bible](../design/CREATIVE_BIBLE_CA7.md) governs Stage 2 presentation. The implementation notes below describe the shipped game.

[Scene readiness](ASSET_STREAMING.md) controls when a composed view enters. It never generates a draft offer, commits a pick, acknowledges a receipt or writes a save.

## Entry points

The default URL opens the main menu with **Draft New Team** (or **Continue Draft** / **Continue Qualifying**), **My Teams**, **My Collection** and **Card Packs**. Settings and How to Play remain available. My Teams unlocks when a team is registered and also provides recovery for an existing match save. The opening menu has no automatic dialogue or background arena.

Use `?dev=1` to boot directly into the arena prototype and its existing Game menu. Match Lab, test decks, hot-seat play and the Broadcast Studio preview are available there. Use `?dev=1&renderer=html` for the maintenance fallback. Existing local-only diagnostics retain their local build requirements.

New matches use the standard 7×7 board. Qualifying and Play Match resume existing 8×12 checkpoints at their original size. In the PixiJS Match Lab, select **Arena dimensions** and restart to experiment with 8×12, 7×10, 6×9 or 5×7. [Battlefield visual language](../design/BATTLEFIELD_VISUAL_LANGUAGE.md)

Use `?dev=progression` to playtest the normal game with development-only progression fixtures. It uses an isolated save and preference namespace, with a **DEV PLAYTEST** indicator and a fixture tool on the playtest main menu. [Playtest guide](PLAYTEST.md)

## Ownership and lifecycle

- [GameShell](../src/ui/GameShell.tsx) owns the entry point, active player-facing screen and one local Draft Series session. The menu and Qualifying mount independently. Returning to the menu or reloading preserves the saved draft, offer or series record.
- [Qualifying](../src/ui/draft/DraftNight.tsx) owns its temporary dialogue, gestures, animation and card rendering. The [draft session](../src/ui/draft/draftNightSession.ts) connects the authoritative Team Draft and Draft Series engines to local persistence. Presentation resources are released when the screen closes.
- [The arena](../src/ui/App.tsx) owns combat interaction, AI, playback and audio. The shell mounts it with the saved fixture and opponent profile for a qualifying match. The development entry mounts the same arena with Match Lab and test controls. The competitive context offers presentation, accessibility and audio settings and saves before playback.

**Qualifying** starts with ten picks and continues through the qualifying matches. Continue Draft resumes recruitment or roster review. Continue Qualifying resumes matches, pending results and registration. Leaving the arena releases its resources and keeps the last committed checkpoint. For new campaigns the tenth victory opens **Qualified! stadium → Register this team! → Your First Professional Signing → My Teams**. Deferred signings are available under **My Teams → Claim Elite**. Legacy campaigns go directly from registration to My Teams. See [Qualifying lifecycle](DRAFT_SERIES.md).

After **Next Match** saves the fixture, the shell mounts the arena directly. **Resume Match** uses the same path with the saved checkpoint. The shell returns from completed arena playback to the persisted result receipt. Only the series screen acknowledges that receipt. On the qualified stadium the registration action acknowledges it. The celebration itself never does.

## Opening broadcast

[Channel](../src/ui/broadcast/Channel.tsx) shares the masthead and effects bus between the menu and Qualifying. Cut straight to ready scenes. The shared CRT signal is the only loading transition. The React shell retains accessible mode buttons and navigation. The CA.7C [spaceport](../src/ui/broadcast/Spaceport.tsx) combines separate sky, architecture and character layers from `public/assets/ca7/menu/` with passing spacecraft, a brief scale and tilt as each character appears and PixiJS foreground effects. The four original menu guests are provisional illustrations with no card identities. The menu loads the next guest on demand, pauses when hidden and keeps a static composition under reduced motion. Live Arena uses the PixiJS match renderer.

[CA.7D.1](BROADCAST_IDENTITY.md) opens new drafts with a skippable theatrical welcome. The isolated `?dev=performance` replay bypasses GameModes and both save adapters. The recruitment bay places four prepared offers against the illustrated facility. The pick strip includes Menu and progress. Qualifying remains the accessible screen name. After pick ten lands, the same recruitment screen shows Draft Complete! above the inspectable hand. Continue Draft restores that review until Begin Qualifying opens the Qualifying stadium. The shared hand keeps its resting geometry. Qualifying layers the arena gate, warm entrance lighting and slow haze over the spaceport sky and traffic. All ten victory lights and three defeat lights use the series record.

Recruitment preloads four WebPs from `public/assets/ca7/draft/`. Two banks of three beams (`light-shaft.webp`) sweep through the vent haze (`steam.webp`) in `tunnel.webp`, behind matching cases (`kit-case.webp`). Both banks mirror one choreography in `draftChannel.css`. Offer, pick and completion lighting follows card readiness and the existing flight state without delaying input. Motion pauses with the channel and stays off for reduced motion.

Both locations use one inspectable fan with the shared card textures. Tap or use the keyboard for a persistent preview, or hold, slide and release to browse. A pick commits before the chosen card lifts into the fan and the other three withdraw. Reduced motion skips the flight and freezes the scenery. The shared Channel pauses ambient animation when hidden and releases Pixi lighting on exit. The owner accepted the underlying drafting and signing rules (7/7), with the visual treatment awaiting playtesting. Signing retains its functional screen until CA.7F.

See [Live Arena](../design/LIVE_ARENA.md) for the arena assets, scoreboard timing and presentation lifecycle.

## My Teams

Select a registered team and choose **Play Match** or **Edit Team**. Play Match offers difficulty selection, Core Pack progress and access to the shared arena. Exhibition remains the internal identifier for this separate saved match. See [Play Match](EXHIBITION.md) and [match rewards](EXHIBITION_REWARDS.md).

## My Collection

Qualification adds the drafted roster to the Coach’s shared ownership in the same save as the tenth victory. See [My Collection](CARD_COLLECTION.md) for the rules and migration.

See [Card Packs](CARD_PACKS.md) for opening, recovery and isolated test fixtures.

See [Professional Team Management](PROFESSIONAL_TEAMS.md) for roster editing, migration and registered match snapshots.

## Navigation and support

The main menu keeps status hints in accessible button descriptions without visible captions. My Teams leads to suspended matches, results and pending rewards. The gallery initially selects the suspended team. Play Match prioritises the saved match and preserves its original roster even if the Coach selects a different team. If the team list cannot load, My Teams still routes to match recovery. Starting a new match requires a registered team.

How to Play and Settings are available from the main menu and in the arena. They share the same rules guide and presentation preferences. The main menu can refresh saved progress when another tab writes or the page becomes visible. Editor and match writes retain their existing stale-save checks.

From a match reward receipt, go directly to Card Packs, then to My Collection. If you have a registered team, My Collection links to My Teams and the roster editor. See the [FC.7 functional audit](FUNCTIONAL_AUDIT.md) for verification and remaining storage limitations.
