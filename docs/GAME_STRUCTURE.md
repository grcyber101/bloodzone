# BLOODZONE Game Structure

The [Stage 1 acceptance record](FRAMEWORK_ACCEPTANCE.md) documents the accepted end-to-end loop and the functional invariants for subsequent work.

The [CA.7 Creative Bible](../design/CREATIVE_BIBLE_CA7.md) governs Stage 2 presentation. The implementation notes below describe the shipped game.

## Entry points

The default URL opens the main menu. **Team Draft** opens the full-screen Draft Night broadcast. **Card Collection** browses the Core Set and the Coach’s owned cards. **Card Packs** shows unopened packs and opening results. **Professional Teams** appears once the Coach has registered a qualified roster. **Pro Leagues** is visible and disabled. The opening menu has no automatic dialogue. The menu, Draft Night and team gallery can operate without an arena match.

Use `?dev=1` to boot directly into the arena prototype and its existing Game menu. Match Lab, test decks, hot-seat play and the Broadcast Studio preview are available there. Use `?dev=1&renderer=html` for the maintenance fallback. Existing local-only diagnostics retain their local build requirements.

New matches use the standard 7×7 board. Draft Series and Exhibition resume existing 8×12 checkpoints at their original size. In the PixiJS Match Lab, select **Arena dimensions** and restart to experiment with 8×12, 7×10, 6×9 or 5×7. [Battlefield visual language](../design/BATTLEFIELD_VISUAL_LANGUAGE.md)

Use `?dev=progression` to playtest the normal game with development-only progression fixtures. It uses an isolated save and preference namespace, with a **DEV PLAYTEST** indicator and a fixture tool on the playtest main menu. [Playtest guide](PLAYTEST.md)

## Ownership and lifecycle

- [GameShell](../src/ui/GameShell.tsx) owns the entry point, active player-facing screen and one local Draft Series session. The menu and Draft Night mount independently. Returning to the menu or reloading preserves the saved draft, offer or series record.
- [Draft Night](../src/ui/draft/DraftNight.tsx) owns its temporary dialogue, gestures, animation and card rendering. The [draft session](../src/ui/draft/draftNightSession.ts) connects the authoritative Team Draft and Draft Series engines to local persistence. Presentation resources are released when the screen closes.
- [The arena](../src/ui/App.tsx) owns combat interaction, AI, playback and audio. The shell mounts it with the saved fixture and opponent profile for a Draft Series match. The development entry mounts the same arena with Match Lab and test controls. The competitive context offers presentation, accessibility and audio settings and saves before playback.

The production route reaches **Main Menu → Team Draft → Draft Night → Draft Series → Arena Match → Match Result → Draft Series**. Leaving the arena for the menu releases its resources and keeps its last committed checkpoint. The tenth victory opens **Qualification → Team Registration → Professional Teams**. The professional gallery shows the founding record and active cards with inspection and roster editing. Registration and the gallery load separately from the arena. See [Draft Series](DRAFT_SERIES.md) for the lifecycle and storage contract.

The shell holds a fresh fixture at the Draft Series pre-match graphic until the Coach selects **Enter Arena**, then plays the short skippable Live Arena intro. Resumed fixtures mount the arena directly. The shell returns from completed arena playback to the persisted result receipt. Only the series screen acknowledges that receipt, and optional studio dialogue leaves it intact.

## Opening broadcast

[Channel](../src/ui/broadcast/Channel.tsx) shares the masthead, effects bus and diagonal cut between the menu and Draft Night. The React shell retains accessible mode buttons and navigation. The CA.7C [spaceport](../src/ui/broadcast/Spaceport.tsx) combines separate sky, architecture and character layers from `public/assets/ca7/menu/` with passing spacecraft, a brief scale and tilt as each character appears and PixiJS foreground effects. The four original menu guests are provisional illustrations with no card identities. The menu loads the next guest on demand, pauses when hidden and keeps a static composition under reduced motion. Live Arena uses the PixiJS match renderer.

CA.7D uses separate illustrations in `public/assets/ca7/draft/`. Draft Night stages four live offers in a backstage recruitment bay with moving lifts, rotating sponsor copy and individual Max and Nikki portraits. Road to Prime Time layers the arena entrance and crowd over the spaceport sky, with passing traffic and live record lights. Both locations use the same fanned hand, tap and keyboard inspection, hold and slide gestures, and shared card textures. The hand shows the saved picks during recruitment and the locked roster during the Series. The CA.7D illustrations are provisional pending playtesting.

Road to Prime Time presents the existing Draft Series overview and result receipt in the Creative Renaissance broadcast style. See [Road to Prime Time](../design/ROAD_TO_PRIME_TIME.md) for its transition, artwork and presentation lifecycle.

See [Live Arena](../design/LIVE_ARENA.md) for the arena assets, scoreboard timing and presentation lifecycle.

## Exhibition

**Exhibition** unlocks after registering a professional team. The Coach selects a team and difficulty, then enters the shared arena against an AI-drafted opponent. Exhibition has its own persistent match slot and result acknowledgement. See [Exhibition](EXHIBITION.md) and [Exhibition Rewards](EXHIBITION_REWARDS.md).

## Card Collection

Qualification adds the drafted roster to the Coach’s shared ownership in the same save as the tenth victory. See [Card Collection](CARD_COLLECTION.md) for the rules and migration.

See [Card Packs](CARD_PACKS.md) for opening, recovery and isolated test fixtures.

See [Professional Team Management](PROFESSIONAL_TEAMS.md) for roster editing, migration and Exhibition snapshot behaviour.

## Navigation and support

The main menu shows draft or series progress, suspended matches, unread or pending results, pack inventory and established teams when relevant. Existing Exhibition saves remain reachable for result acknowledgement or recovery if the Coach save is unreadable. Registering a team is still required to start an Exhibition match. The gallery can open Exhibition with its selected team. A suspended match takes priority and keeps its original roster and team.

How to Play and Settings are available from the main menu and in the arena. They share the same rules guide and presentation preferences. The main menu can refresh saved progress when another tab writes or the page becomes visible. Editor and match writes retain their existing stale-save checks.

From an Exhibition reward receipt, go directly to Card Packs, then to Card Collection. If you have a registered team, Collection links to Professional Teams and the roster editor. See the [FC.7 functional audit](FUNCTIONAL_AUDIT.md) for verification and remaining storage limitations.
