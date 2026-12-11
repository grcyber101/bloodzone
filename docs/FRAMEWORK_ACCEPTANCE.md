# BLOODZONE Stage 1 framework acceptance

FC.9 accepts the Stage 1 functional baseline. The annotated Git tag `stage-1-framework-complete` identifies the baseline. [Development roadmap](../design/FEATURE_COMPLETENESS.md)

## FC.8 project-owner playtest

The project owner reported **33/33 functional checks passed**, an assessment of **22/30**, and no specific defects.

| Functional area | Checks passed |
| --- | ---: |
| New Coach experience | 4/4 |
| Draft Night | 4/4 |
| Draft Series and combat | 4/4 |
| Professional qualification | 5/5 |
| Exhibition and rewards | 5/5 |
| Collection and team management | 5/5 |
| Reliability and recovery | 6/6 |

| Assessment area | Score |
| --- | ---: |
| Gameplay functionality | 3/5 |
| Navigation and continuity | 3/5 |
| Onboarding and clarity | 3/5 |
| Progression and rewards | 3/5 |
| Persistence and recovery | 5/5 |
| Overall reliability | 5/5 |

These are owner-reported results. For FC.9, all 406 automated tests passed across 37 files and the production build succeeded. The FC.7 audit records earlier fixture-assisted Chromium checks and their coverage. [FC.7 functional audit](FUNCTIONAL_AUDIT.md)

## Accepted gameplay loop

1. A new Coach starts from the Main Menu, uses How to Play or Settings as needed, and drafts a temporary ten-card roster in Team Draft. Free Draft Series attempts can be resumed, completed or voluntarily disbanded. [Game Structure](GAME_STRUCTURE.md) · [Draft Series](DRAFT_SERIES.md)
2. The Coach plays arena matches against drafted AI opponents. The shared combat engine governs placement, Actions, movement, targeting, abilities and results. The roster resets to its original cards each match. Ten victories before three defeats qualify the roster, and draws count toward neither threshold. [Mechanics](MECHANICS.md) · [Core Set](CORE_SET.md) · [AI Coaches](AI_COACHES.md) · [Draft Series](DRAFT_SERIES.md)
3. Qualification awards the ten drafted cards to the shared collection. Registration establishes the team's identity and founding record and unlocks Exhibition. A Coach may register multiple teams from separately qualified series. [Draft Series](DRAFT_SERIES.md#professional-teams) · [Card Collection](CARD_COLLECTION.md)
4. Registered teams play Exhibition against AI opponents. Every three eligible victories award one Core Pack. Opening packs expands the shared collection. Owned cards can be used to edit active professional rosters, which then enter future Exhibition matches. [Exhibition](EXHIBITION.md) · [Exhibition Rewards](EXHIBITION_REWARDS.md) · [Card Packs](CARD_PACKS.md) · [Professional Teams](PROFESSIONAL_TEAMS.md)
5. Saved offers, committed match checkpoints, registration progress and result or pack receipts can be resumed through the existing navigation and recovery paths. Progression fixtures exercise the same screens in isolated development storage. The arena development entry remains available separately. [Game Structure](GAME_STRUCTURE.md) · [FC.7 functional audit](FUNCTIONAL_AUDIT.md) · [Playtest guide](PLAYTEST.md)

## Invariants for presentation development

- Keep the shared engine authoritative for combat, legal actions, deterministic resolution, checkpoints and match outcomes. Previews, AI and playback must agree with the committed rules.
- Preserve Core Set card legality, deck constraints and per-roster ownership validation. Assigning owned cards to a team leaves shared quantities intact.
- Preserve draft offers and final selections, locked Draft Series rosters, qualification thresholds and neutral draws. Registration requires a qualifying series and can establish a team only once from that series.
- Preserve team identity and immutable founding records. Roster edits affect future matches. A suspended match retains the team, roster and opponent captured at creation and resumes from its last committed battle.
- Award qualification ownership and eligible Exhibition rewards once. Preserve pending processing, durable receipts, pack inventory and atomic inventory-to-collection opening even across retries and refreshes.
- Preserve save migration, stale-write checks, explicit recovery and result acknowledgement. Development fixtures and resets must remain isolated from production saves.
- Preserve the Main Menu and existing return, resume, cancel and acknowledgement routes. Keep portrait touch controls, accessible alternatives and shared presentation preferences available.

Intentional changes to gameplay or tuning belong in a separately scoped development stage.

## Remaining limitations

Saves remain browser- and origin-local, with no cross-device synchronisation. Multi-tab writes lack atomic locking. Storage failures, browser data removal and corrupt or incompatible saves retain the recovery limits described in FC.7. That browser pass used Chromium touch emulation and fixtures. Physical devices, mobile Safari and native background suspension were outside its coverage. FC.9 adds automated regression and build verification. [FC.7 functional audit](FUNCTIONAL_AUDIT.md)

Current artwork, UI composition, audio, card balance, AI balance and reward tuning remain provisional. Stage 1 acceptance establishes functional readiness for UI and Aesthetics. Final creative and balance approval belong to their respective stages.
