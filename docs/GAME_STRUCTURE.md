# BLOODZONE Game Structure

## Entry points

The default URL opens the main menu. **Team Draft** opens the full-screen Draft Night broadcast. **Pro Leagues** is visible and disabled. The opening menu has no automatic dialogue. The menu and Draft Night share the game's creative identity and can operate without an arena match.

Use `?dev=1` to boot directly into the arena prototype and its existing Game menu. Match Lab, test decks, hot-seat play and the Broadcast Studio preview are available there. Use `?dev=1&renderer=html` for the maintenance fallback. Existing local-only diagnostics retain their local build requirements.

## Ownership and lifecycle

- [GameShell](../src/ui/GameShell.tsx) owns the entry point, active player-facing screen and one in-memory Draft Night session. The menu and Draft Night mount independently. Returning to the menu preserves the current picks and offer. Reloading starts a new session.
- [Draft Night](../src/ui/draft/DraftNight.tsx) owns its temporary dialogue, gestures, animation and card rendering. The [draft session](../src/ui/draft/draftNightSession.ts) uses the existing authoritative Team Draft engine. When the screen closes, its presentation resources are released and the session remains available for re-entry.
- [The arena prototype](../src/ui/App.tsx) owns combat state, AI, playback, audio and Match Lab. The shell loads and mounts it exclusively through the development entry point. Engine rules remain shared between arena renderers.

The future route is **Main Menu → Team Draft → Draft Night → Draft Series → Arena Matches → Professional Qualification**. The current player-facing journey ends with the drafted roster awaiting its Draft Series.

## Main menu assets

The temporary logo lives at `public/assets/bloodzone-logo.png` and includes the tagline. Replace the asset at that path or update the URL and intrinsic dimensions in GameShell. The generated tunnel artwork lives at `public/assets/broadcast/main-menu.webp` and is loaded using the Vite base path. It was generated as a portrait, straight-on view of a black lacquer and chrome arena entrance with practical red lighting, CRT equipment and dark space for the menu. The quiet lighting animation is CSS-only and becomes static with reduced motion.
