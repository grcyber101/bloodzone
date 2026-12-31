# BLOODZONE Core Set

The [Core Set catalogue](../src/engine/coreSet.ts) defines 25 active cards: 12 Standard Players, 5 Elite Players, 3 Arena Cards and 5 Special Cards. It stores costs, base attributes, abilities, Arena footprints and effect parameters. Stable identifiers use the form `core-001` and are separate from Prototype and Mechanics Test identifiers. Collection numbers `018`–`020` remain assigned to reserved cards. Runtime copies have their own team-scoped instance IDs. When a Player Card is deployed, the Player retains that instance ID and tracks their own current Defence, maximum Defence, abilities and statuses.

| Collection numbers | Card type | Availability |
| --- | --- | --- |
| 001–010, 026–027 | Standard Player Cards | Engine-playable |
| 011–015 | Elite Player Cards | Engine-playable |
| 016–017, 028 | Arena Cards | Engine-playable |
| 021–025 | Special Cards | Engine-playable |

A **Player** is an individual combatant in the arena. A **Coach** controls a team. An **AI Coach** is a computer-controlled opponent. Player Card attributes are listed in Attack, Movement, Range, Defence order. Core Set Players have zero or one innate ability. SHOWTIME uses the existing Rally flow to give another friendly deployed Player +1 permanent Attack. In opening setup, it can target a friendly Player already in the same private formation. If there is no eligible Player, SHOWTIME can deploy without a Rally target.

- **Gill Brass** costs 2 Actions and has 4 ATK, 2 MOV, 4 RNG and 8 DEF. Ensnare limits the target's Movement and Retreat to one tile through its next team turn.
- **Bront** costs 2 Actions and has 4 ATK, 3 MOV, 1 RNG and 12 DEF. Counter 2 hits back against a positive-power attack if Bront survives.
- **Luma Lag** costs 2 Actions and has 3 ATK, 4 MOV, 3 RNG and 7 DEF. Retreat 2 allows an optional move after attacking.
- **Doc Bliss** costs 2 Actions and has 2 ATK, 3 MOV, 2 RNG and 10 DEF. On deployment, choose another wounded friendly Player to restore up to 4 lost Defence. If none is eligible, Doc Bliss deploys without a Rally target. Full recovery ends Enrage.

All three attack interactions can trigger through Shield. See [mechanics](MECHANICS.md) and the [individual Player review](../design/PLAYER_REVIEW.md). Previous combat saves retain each deployed instance's attributes, damage and abilities. Opening plans and new deployments use the current catalogue. Stable card IDs, roster ownership and the save format are unchanged.

Rook Raye costs 2 Actions at 2/3/2/10. Deploy her beside Iris Vane for a seven-damage opening shot. Feedback has 5 Attack and reaches 8 while wounded. VIPER has 5 Defence behind Shield. WIDOWMAKER has 7 Defence. See [all Player stats](../design/PLAYER_REVIEW.md#the-individual-decisions) and **How to Play → Card Guide**.

## Deck construction

- A deck contains exactly ten Core Set card copies and at least one Player Card.
- Each individual Elite Player may appear once. A deck may include all five distinct Elites.
- Copies of Standard Player, Arena and Special Cards are unrestricted within the ten-card limit.

`validateCoreDeck(ids)` validates composition using Core Set IDs. It returns definitions in deck order or structured issues, with zero-based indices for unknown cards and duplicate Elites. A ten-card list with one Player and nine Special Cards is valid for deck construction.

`runtimeCardDefinition(id)` resolves all 25 active Core Set cards. Engine callers can supply two valid lists to `createBattle(8, 12, { core: { blue, red } })`. Match Lab offers the Prototype and Mechanics Test decks alongside two fixed Core Set presets for local hot-seat play.

### Team Draft engine

The [Team Draft engine](../src/engine/teamDraft.ts) builds a Core Set deck in ten final picks. Under **Foundations First**, each of picks 1–3 offers four distinct Standard Players. Each of picks 4–10 independently draws one composition before sampling the active pools without replacement.

| Weight | Standard Players | Arena | Special |
| --- | ---: | ---: | ---: |
| 50% | 2 | 1 | 1 |
| 15% | 3 | 1 | 0 |
| 15% | 3 | 0 | 1 |
| 20% | 1 | 1 | 2 |

Each new offer contains at most one Arena card. A saved offer of one Standard, two Arenas and one Special remains selectable. Subsequent picks use the new weights.

All four choices are distinct. Cards return to their pools between picks, so repeated selections are legal. There are no Elites, rerolls or roster-dependent weights. AI opponents in Qualifying use the campaign's format. Legacy drafts offer four Elites on picks 1 and 2, excluding the first selection from pick 2, then two Standards, one Arena and one Special.

`createTeamDraft(random)` starts a draft and `selectDraftCard(state, cardId, random)` advances it. The caller supplies random numbers in `[0, 1)`. State holds the ordered picks and the current offer, which is `null` after the tenth pick. `isTeamDraftState` validates a JSON-restored state without drawing cards. The completed picks pass Core Set validation before the final selection is accepted.

Choose **Draft New Team** or **Continue Draft** to enter Qualifying. Tap one of the four offers to draft it immediately. Hold or skim across cards in the bottom hand to preview them, or tap a drafted card to keep its preview open. Picks and the current offer are saved locally across reloads. The completed hand becomes the locked [Draft Series](DRAFT_SERIES.md) roster and remains inspectable.

After each pick, the other three offers withdraw and the chosen card flies into the hand. Reduced-motion mode adds the card immediately.

## Arena Cards

The selected tile anchors the upper-left corner of a fixed footprint. All tiles must be on the board, clear of Players, obstacles and existing terrain. During opening planning, the entire footprint must fit in the Coach's three home-end rows. Combat placement can use any eligible tile. Player Cards still deploy on the home row, including onto traversable terrain. Terrain is permanent and works for both teams.

In PixiJS, drag an Arena Card onto the board or select a tile to preview it. A diamond marks the anchor.
Green checks mark a legal footprint and red crosses mark an illegal one. Edge chevrons show where an illegal
footprint extends off the board. Use Confirm or Cancel in the existing action dock, or choose a different anchor.

| Card | Footprint | Effect |
| --- | --- | --- |
| Blast Wall | 3×1 | Blocks movement and line of sight |
| Gambit | 1×3 | Blocks movement and line of sight |
| Bunker | 2×2 | Blocks movement and line of sight |

Solid placements, including the existing Barricade, must leave every playable tile connected under ordinary eight-way movement. Opening plans validate cumulatively in private. At reveal, Cyan's terrain takes precedence, then Magenta's placements are checked in original order against the combined board. Any resulting conflict returns the rejected card without spending its Actions. The resolution journal records the return after reveal.

Electro Grid (`core-018`), Power Station (`core-019`) and Launch Pad (`core-020`) are reserved for future expansions. Their definitions, placement and movement mechanics, and occupied-tile visuals remain available to the engine and tests. Core Set deck validation rejects those IDs.

### Arena Test Deck

At `?dev=1`, open **Game menu → Match lab**, select **Arena Test Deck** under **Match deck**, then choose **Start Arena Test Deck**. Each Coach gets two copies of Jett Skarr and one each of Gill Brass, Bront, Feedback, Luma Lag, Doc Bliss, Blast Wall, Gambit and Bunker. Hot-seat play gives both Coaches a private handover during setup and between turns. Return to Match lab and choose **Restart Arena Test** for a fresh match.

## Special Cards

| Card | Cost | Phase | Target and effect |
| --- | ---: | --- | --- |
| Armour | 1 | Setup or combat | A friendly deployed Player gains 4 current and maximum Defence. Stacks and preserves lost Defence. |
| Firepower | 1 | Setup or combat | A friendly deployed Player gains 1 permanent Attack. Stacks with other permanent boosts and active modifiers. |
| Energy Shield | 1 | Setup or combat | An unshielded friendly deployed Player gains Shield until the next positive damage event consumes it. |
| Medkit | 1 | Combat | A wounded friendly Player recovers up to 6 Defence, capped at maximum. Full healing ends Enrage. |
| Cryo Blast | 2 | Combat | Any enemy Player is Frozen until the end of their next team turn. Range, line of sight and Cover do not restrict targeting. Shield, tile occupancy and passive abilities continue to work. Reapplying within the same team turn keeps the same expiry. |

During private setup the eligible targets are Players already deployed in the same Coach's plan. The existing undo returns a planned Special to hand and rolls back its effect. Choose a highlighted target by dragging or tapping, then use **Confirm** to play the card or **Cancel** to abandon the preview. The Mechanics Test Deck retains its separate 1-Action Cryo Blast.

### Special Test Deck

Choose **Game menu → Match lab → Match deck → Special Test Deck**, then **Start Special Test Deck**. Both Coaches receive Jett Skarr, Feedback, Bell-9, Doc Bliss, Mr Velvet and one of each Core Set Special. Setup and turns use the same pass-device handovers as the Arena Test Deck. Choose **Restart Special Test** for a fresh match.
