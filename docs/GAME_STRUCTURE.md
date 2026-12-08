# BLOODZONE Game Structure

## Entry points

The default URL opens the main menu. **Team Draft** opens the full-screen Draft Night broadcast. **Professional Teams** appears once the Coach has registered a qualified roster. **Pro Leagues** is visible and disabled. The opening menu has no automatic dialogue. The menu, Draft Night and team gallery can operate without an arena match.

Use `?dev=1` to boot directly into the arena prototype and its existing Game menu. Match Lab, test decks, hot-seat play and the Broadcast Studio preview are available there. Use `?dev=1&renderer=html` for the maintenance fallback. Existing local-only diagnostics retain their local build requirements.

Use `?dev=progression` to playtest the normal game with development-only progression fixtures. It uses an isolated save and preference namespace, with a **DEV PLAYTEST** indicator and a fixture tool on the playtest main menu. [Playtest guide](PLAYTEST.md)

## Ownership and lifecycle

- [GameShell](../src/ui/GameShell.tsx) owns the entry point, active player-facing screen and one local Draft Series session. The menu and Draft Night mount independently. Returning to the menu or reloading preserves the saved draft, offer or series record.
- [Draft Night](../src/ui/draft/DraftNight.tsx) owns its temporary dialogue, gestures, animation and card rendering. The [draft session](../src/ui/draft/draftNightSession.ts) connects the authoritative Team Draft and Draft Series engines to local persistence. Presentation resources are released when the screen closes.
- [The arena](../src/ui/App.tsx) owns combat interaction, AI, playback and audio. The shell mounts it with the saved fixture and opponent profile for a Draft Series match. The development entry mounts the same arena with Match Lab and test controls. The competitive context offers presentation, accessibility and audio settings and saves before playback.

The production route reaches **Main Menu → Team Draft → Draft Night → Draft Series → Arena Match → Match Result → Draft Series**. Leaving the arena for the menu releases its resources and keeps its last committed checkpoint. The tenth victory opens **Qualification → Team Registration → Professional Teams**. The professional gallery shows the founding record and original cards with inspection. Registration and the gallery load separately from the arena. See [Draft Series](DRAFT_SERIES.md) for the lifecycle and storage contract.

The shell holds a fresh fixture at the Draft Series pre-match graphic until the Coach selects **Enter Arena**. Resumed fixtures mount the arena directly. The shell returns from completed arena playback to the persisted result receipt. Only the series screen acknowledges that receipt, and optional studio dialogue leaves it intact.

## Main menu assets

The temporary logo lives at `public/assets/bloodzone-logo.png` and includes the tagline. Replace the asset at that path or update the URL and intrinsic dimensions in GameShell. The generated tunnel artwork lives at `public/assets/broadcast/main-menu.webp` and is loaded using the Vite base path. It was generated as a portrait, straight-on view of a black lacquer and chrome arena entrance with practical red lighting, CRT equipment and dark space for the menu. The quiet lighting animation is CSS-only and becomes static with reduced motion.
