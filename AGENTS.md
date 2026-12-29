# BLOODZONE development guidance

- Follow the [development roadmap](design/FEATURE_COMPLETENESS.md). Read the authoritative [CA.7 Creative Bible](design/CREATIVE_BIBLE_CA7.md) and [Game Structure](docs/GAME_STRUCTURE.md) before relevant work. Earlier creative specifications are historical. [CA.7 visual references](design/references/ca7/README.md) remain candidates until explicitly verified by the project owner. Undertake artwork and redesign only within the requested milestone.
- For visual work also read the [Visual Standards](design/VISUAL_STANDARDS.md), [refinement register](design/VISUAL_REFINEMENTS.md) and [curated references](design/references/visual-standards/README.md). These complement the Creative Bible. Each J.4 stage needs separate commissioning and owner acceptance. Obtain separate approval before integrating any revised Locker Room art.
- Read and maintain the [Character Bible](design/CHARACTER_BIBLE.md) for Player, card and promotional work. Preserve approved identities across scales. Mark proposals as provisional. [VIPER](design/references/viper.png) is the approved benchmark for storytelling and finish. Give every Standard, Elite, Arena and Special its own action or effect composition. Review both full and compact crops. Keep illustrations free of frames, numbers and UI.
- Use the CA.7 branding specification and master wordmark at `public/assets/ca7/logo.webp` for new treatments. BTV, BZTV and the earlier chrome logo are superseded.
- Never flatten a concept into a runtime screen, slice a reference sheet into production textures or overlay hotspots on a screenshot. Compose independent artwork, live labels, controls, lighting and motion. Keep reference files out of the build. Export approved standalone paintings as optimised assets. Follow the scope and review gates for each CA.7 milestone.

- The `main` branch of `https://github.com/grcyber101/bloodzone` is the authoritative source. Work in this project only. Never modify the original Echoes of Albra project.
- Inspect local Git status, remotes and branch divergence before starting. Preserve user changes. Safely reconcile incoming commits before publishing.
- Implement only the requested scope. Preserve the existing simulation architecture, deterministic resolution and shared movement rules. Avoid speculative features and unnecessary refactors.
- Preserve the [accepted Stage 1 framework](docs/FRAMEWORK_ACCEPTANCE.md) during UI and presentation work. Scope intentional gameplay changes separately.
- Develop new UI and interactions in the PixiJS renderer only. Keep the HTML renderer as a maintenance-only fallback and touch it only to fix regressions from shared changes. Implement gameplay rules once in the shared engine.
- Prioritise portrait mobile gameplay and touch controls. Keep the arena in view horizontally, preserve the fixed turn dock and maintain LAN access on `0.0.0.0:5173`.
- Run relevant automated tests and the production build. Commit validated changes with a meaningful message and push to `main` unless explicitly instructed otherwise.
- Check the GitHub Actions deployment where permissions allow. Report the commit SHA and deployment status. State any authentication, validation, synchronisation or deployment blocker explicitly.
- Never force-push, publish secrets or knowingly deploy broken code. Keep `node_modules` and generated build output out of Git.
- Treat Codex usage efficiency as a development constraint. Inspect relevant files, reuse existing components, keep documentation concise and run focused checks.

Temporary exception for BLOODZONE-Finish-the-Game.md only. Use internal stage checks until RC handover. Resume via docs/RELEASE_CANDIDATE.md. Final release acceptance remains with the owner.
