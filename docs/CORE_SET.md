# BLOODZONE Core Set

The [Core Set catalogue](../src/engine/coreSet.ts) is the source of truth for the inaugural 25 cards. It stores costs, base attributes, abilities, Arena footprints and effect parameters. Collection numbers run from `001` through `025`. Stable identifiers use the form `core-001` and are separate from Prototype and Mechanics Test identifiers. Runtime copies have their own team-scoped instance IDs. When a Player Card is deployed, the Player retains that instance ID and tracks their own current Defence, maximum Defence, abilities and statuses.

| Collection numbers | Card type | Phase 7.6A availability |
| --- | --- | --- |
| 001–010 | Standard Player Cards | Engine-playable |
| 011–015 | Elite Player Cards | Engine-playable |
| 016–020 | Arena Cards | Catalogue-only until Phase 7.6B |
| 021–025 | Special Cards | Catalogue-only until Phase 7.6C |

A **Player** is an individual combatant in the arena. A **Coach** controls a team. An **AI Coach** is a computer-controlled opponent. Player Card attributes are listed in Attack, Movement, Range, Defence order. Core Set Players have zero or one innate ability. SHOWTIME uses the existing Rally flow to give another friendly deployed Player +1 permanent Attack. In opening setup, it can target a friendly Player already in the same private formation. If there is no eligible Player, SHOWTIME can deploy without a Rally target.

## Deck construction

- A deck contains exactly ten Core Set card copies and at least one Player Card.
- Each individual Elite Player may appear once. A deck may include all five distinct Elites.
- Copies of Standard Player, Arena and Special Cards are unrestricted within the ten-card limit.

`validateCoreDeck(ids)` validates composition using Core Set IDs. It returns definitions in deck order or structured issues, with zero-based indices for unknown cards and duplicate Elites. A ten-card list with one Player and nine catalogue-only cards is a valid deck.

Runtime availability is a separate check. `runtimeCardDefinition(id)` resolves supported cards, and `createBattle(8, 12, { core: { blue, red } })` creates a match for engine callers only if both supplied lists are valid and contain exclusively playable cards. The public game continues to offer the Prototype Deck and Mechanics Test Deck. The Core Set deck picker and AI Coach integration are outside this phase.
