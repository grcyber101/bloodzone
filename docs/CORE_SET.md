# BLOODZONE Core Set

The [Core Set catalogue](../src/engine/coreSet.ts) is the source of truth for the inaugural 25 cards. It stores costs, base attributes, abilities, Arena footprints and effect parameters. Collection numbers run from `001` through `025`. Stable identifiers use the form `core-001` and are separate from Prototype and Mechanics Test identifiers. Runtime copies have their own team-scoped instance IDs. When a Player Card is deployed, the Player retains that instance ID and tracks their own current Defence, maximum Defence, abilities and statuses.

| Collection numbers | Card type | Phase 7.6B availability |
| --- | --- | --- |
| 001–010 | Standard Player Cards | Engine-playable |
| 011–015 | Elite Player Cards | Engine-playable |
| 016–020 | Arena Cards | Engine-playable |
| 021–025 | Special Cards | Catalogue-only until Phase 7.6C |

A **Player** is an individual combatant in the arena. A **Coach** controls a team. An **AI Coach** is a computer-controlled opponent. Player Card attributes are listed in Attack, Movement, Range, Defence order. Core Set Players have zero or one innate ability. SHOWTIME uses the existing Rally flow to give another friendly deployed Player +1 permanent Attack. In opening setup, it can target a friendly Player already in the same private formation. If there is no eligible Player, SHOWTIME can deploy without a Rally target.

## Deck construction

- A deck contains exactly ten Core Set card copies and at least one Player Card.
- Each individual Elite Player may appear once. A deck may include all five distinct Elites.
- Copies of Standard Player, Arena and Special Cards are unrestricted within the ten-card limit.

`validateCoreDeck(ids)` validates composition using Core Set IDs. It returns definitions in deck order or structured issues, with zero-based indices for unknown cards and duplicate Elites. A ten-card list with one Player and nine Special Cards is valid for deck construction.

Runtime availability is a separate check. `runtimeCardDefinition(id)` resolves supported cards, and `createBattle(8, 12, { core: { blue, red } })` creates a match for engine callers only if both supplied lists are valid and contain exclusively playable cards. Match lab offers the Prototype Deck, Mechanics Test Deck and Arena Test Deck. The Arena Test Deck is a fixed preset for two local Coaches.

## Arena Cards

The selected tile anchors the upper-left corner of a fixed footprint. All tiles must be on the board, clear of Players, obstacles and existing terrain. During opening planning, the entire footprint must fit in the Coach's three home-end rows. Combat placement can use any eligible tile. Player Cards still deploy on the home row, including onto traversable terrain. Terrain is permanent and works for both teams.

In PixiJS, drag an Arena Card onto the board or select a tile to preview it. A diamond marks the anchor.
Green checks mark a legal footprint and red crosses mark an illegal one. Edge chevrons show where an illegal
footprint extends off the board. Use Confirm or Cancel in the existing action dock, or choose a different anchor.
Occupied terrain stays identifiable by its floor markings: red electrical teeth for Electro Grid, amber rails
for Power Station and green chevrons for Launch Pad.

| Card | Footprint | Effect |
| --- | --- | --- |
| Blast Wall | 3×1 | Blocks movement and line of sight |
| Partition | 1×3 | Blocks movement and line of sight |
| Electro Grid | 2×2 | Deals 2 environmental damage per tile entered during movement |
| Power Station | 2×1 | Adds +2 effective Attack while occupying a tile |
| Launch Pad | 1×2 | Adds +2 to the allowance of a movement command starting on a tile |

Solid placements, including the existing Barricade, must leave every playable tile connected under ordinary eight-way movement. Opening plans validate cumulatively in private. At reveal, Cyan's terrain takes precedence, then Magenta's placements are checked in original order against the combined board. Any resulting conflict returns the rejected card without spending its Actions. The resolution journal records the return after reveal.

### Arena Test Deck

In the public or local game, open **Game menu → Match lab**, select **Arena Test Deck** under **Match deck**, then choose **Start Arena Test Deck**. Each Coach gets the same deck containing all five Arena Cards and receives a private handover during setup and between turns. Return to Match lab and choose **Restart Arena Test** for a fresh match. Select either original deck from the same menu to switch back.
