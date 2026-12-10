# BLOODZONE development guidance

- Prioritise feature completeness, gameplay refinement and creative production in that order. The Creative Renaissance is suspended. Reuse the existing presentation and assets. Undertake artwork and artistic redesign only when explicitly requested. Read [Feature Completeness](design/FEATURE_COMPLETENESS.md), [the Creative Bible](docs/CREATIVE_BIBLE.md) and [Game Structure](docs/GAME_STRUCTURE.md) before relevant work. Approved references govern explicitly requested visual work.
- Read and maintain the [Character Bible](design/CHARACTER_BIBLE.md) for Player, card and promotional work. Preserve approved identities across scales. Mark proposals as provisional. [VIPER](design/references/viper.png) is the approved benchmark for storytelling and finish. Give every Standard, Elite, Arena and Special its own action or effect composition. Review both full and compact crops. Keep illustrations free of frames, numbers and UI.
- BLOODZONE alone names the sport, broadcast and entertainment brand. Use BLOODZONE LIVE and the master logo at `public/assets/branding/bloodzone-logo.png` for idents. Ignore superseded network marks and character designs in older references.
- Never flatten a concept into a runtime screen, slice a reference sheet into production textures or overlay hotspots on a screenshot. Compose independent artwork, live labels, controls, lighting and motion. Keep reference files out of the build. Export approved standalone paintings as optimised assets. Keep the new screen treatment confined to the menu, Draft Night, Draft Series overview and live arena until approved.

- The `main` branch of `https://github.com/grcyber101/bloodzone` is the authoritative source. Work in this project only. Never modify the original Echoes of Albra project.
- Inspect local Git status, remotes and branch divergence before starting. Preserve user changes. Safely reconcile incoming commits before publishing.
- Implement only the requested scope. Preserve the existing simulation architecture, deterministic resolution and shared movement rules. Avoid speculative features and unnecessary refactors.
- Develop new UI and interactions in the PixiJS renderer only. Keep the HTML renderer as a maintenance-only fallback and touch it only to fix regressions from shared changes. Implement gameplay rules once in the shared engine.
- Prioritise portrait mobile gameplay and touch controls. Keep the arena in view horizontally, preserve the fixed turn dock and maintain LAN access on `0.0.0.0:5173`.
- Run relevant automated tests and the production build. Commit validated changes with a meaningful message and push to `main` unless explicitly instructed otherwise.
- Check the GitHub Actions deployment where permissions allow. Report the commit SHA and deployment status. State any authentication, validation, synchronisation or deployment blocker explicitly.
- Never force-push, publish secrets or knowingly deploy broken code. Keep `node_modules` and generated build output out of Git.
- Treat Codex usage efficiency as a development constraint. Inspect relevant files, reuse existing components, keep documentation concise and run focused checks.
