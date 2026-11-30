# GRIDLOCK prototype rules

Numerical definitions live in `src/engine/config.ts`.

## Characters

| Type     | Category | Movement | Range | Attack | Defence |
| -------- | -------- | -------: | ----: | -----: | ------: |
| Brawler  | Melee    |        1 |     1 |      3 |       8 |
| Runner   | Melee    |        3 |     1 |      4 |       6 |
| Gunner   | Ranged   |        1 |     3 |      3 |       4 |

Each side starts with two Brawlers, one Runner and one Gunner. A unit occupies exactly one tile. Defence is remaining fighting strength: damage subtracts directly, zero or less knocks out the character, and Attack remains unchanged. There is no armour or separate health.

## Orders and turn sequence

**Alternating turns** is an optional playtest mode. One team acts at a time, starting with Cyan. Each character gets one move or volley before its team ends the turn. Each chosen action resolves against the current board before another can start. Friends block movement because they are stationary, and volleys hit the current occupant of the target tile. Melee still exchanges damage on contact. Future exchanges require a new action that makes contact. After both teams have acted, the round counter advances.

In the default **Simultaneous orders** mode:

1. Planning records at most one tagged `move` or `attack` order per unit. Replacement overwrites the previous order. Missing orders mean hold. Planning never changes arena state.
2. The AI plans from a copy of the current arena before any player orders are merged. Manual mode supplies both sides' orders instead.
3. The engine validates orders against the arena state at commitment, then resolves simultaneous eight-way movement steps.
4. Collisions cause melee during the movement step. Established, still-adjacent engagements continue after all movement, provided both units have exchange allowance left.
5. Surviving Gunners with attack orders fire at their originally selected tiles. All ranged damage is accumulated before removing casualties.
6. Check elimination, including a draw, and advance the turn. The UI then plays the already-computed events before allowing new planning.

Illegal orders are ignored as holds. An invalid initial state (including duplicate occupants or unit IDs) is rejected. Every emitted snapshot is checked for valid occupancy. Moves are applied as one replacement unit array, not as sequentially visible board updates.

## Paths and movement

- Eight-way movement, one tile per step. A diagonal step costs one movement point, exactly like an orthogonal step.
- Deterministic breadth-first search visits north, east, south, west, northeast, southeast, southwest, northwest. Paths cannot exceed Movement. The tie-break is geographical; it does not depend on player IDs or unit insertion order.
- A diagonal step may pass the corner of an occupied neighbouring tile; only its destination is entered. This deliberately allows diagonal gaps between characters. Opposing diagonal paths that cross through the same square during the same step initiate melee and stop; a sole survivor may finish its step. Friendly crossing paths are allowed if they have distinct legal destinations.
- Friendly-occupied tiles are allowed in planned routes because they might vacate. An enemy may be the endpoint of a route, never an intermediate cell.
- Paths are fixed at commitment; no automatic replanning around a newly blocked tile.
- If two or more friendlies propose the same next tile, **all those contenders stop for the rest of the turn**. Friendly contention is processed before enemy collisions. In a mixed three-way contest, the cancelled friendlies do not participate and an unopposed enemy can enter.
- A friendly occupant must successfully vacate during that exact step. Chains into a holder stop; chains into a free tile move together. Friendly swaps and longer friendly rotation cycles are allowed.
- Moving into an opposing occupant initiates contact even if it planned to leave that step. The opposing unit is intercepted and its movement stops. Opposing swaps therefore engage in place and cannot cross.
- Opponents proposing the same empty tile engage from their original tiles. Two survivors stay put, one survivor may take the contested tile, and two casualties leave it empty. Two ranged characters colliding have no melee exchange and both stop.
- A survivor whose intended next tile is an enemy's newly vacated casualty tile may advance into it. Contact ends any remaining movement for this turn.
- When several possible engagements overlap, distinct pairs are considered by their physical tile indices (top to bottom, left to right), ordered first by the smaller endpoint and then by the larger. Pairs involving a unit that has already used its exchange allowance are skipped. This is deterministic and independent of side/ID/array order, **but is deliberately not rotationally symmetric**. Revisit it if positional arbitration proves significant.
- Additional destination conflict and vacating-chain checks run after casualties, so advancement cannot create double occupancy.

## Melee and sustained contact

- Brawlers and Runners attack by moving into opponents. Stationary melee defenders inflict their full Attack in the exchange.
- Damage is simultaneous. Even a character knocked out by the exchange deals its full eligible damage.
- Each unit participates in at most **one melee exchange per turn**, including when surrounded.
- Gunners never automatically retaliate in melee. They can still perform a previously ordered normal volley later that turn **if they survive**; that volley remains tile-based. Knocked-out Gunners cannot fire.
- Successfully exchanged opposing pairs are remembered only while surviving and adjacent in any of the eight directions (Chebyshev distance 1). Holding maintains an established engagement on later turns. Moving beyond that adjacency breaks it before the sustained-contact check. Simply moving beside a previously unengaged enemy does not start combat.
- Opponents contesting an empty tile from opposite sides can be two tiles apart after the exchange. That is not persistent adjacency: they need new movement orders to engage again.

## Volleys

- Gunners choose movement **or** a volley, never both. Range uses Manhattan distance and is checked when the order is committed.
- Attack orders target in-bounds tiles at distance 1–Range. Any tile in range can be targeted. The AI aims at enemy positions.
- Shots land after all movement and melee. A vacating enemy avoids a shot; a different enemy arriving at the tile can take it instead.
- Empty tiles take no damage. **Friendly fire is enabled:** a volley damages any character occupying the target tile at impact, regardless of team. Allies moving into the tile can be hit; allies moving away escape. Friendly and hostile shot damage accumulates together, including lethal simultaneous friendly volleys. The firing character cannot target its own tile (minimum range 1).
- All surviving shooters deal damage simultaneously, including mutual knockouts. There are no hit rolls, random damage, critical hits, or mitigation.

## Arena

- Both teams and the AI see the entire arena and all active characters. Each team sees its own pending orders during planning.
- The default 8×8 arena includes two mirrored impassable industrial obstacles. Movement can route around them and may pass obstacles on a diagonal as long as the destination is clear. Shots retain their tile-based range rules, including across obstacles.
- A match ends when one team has no active characters. Simultaneous elimination is a draw.

## Configuration boundaries

`UNIT_DEFINITIONS`, grid dimensions, melee-exchange limit, ranged retaliation, friendly fire, and animation durations are consumed directly from `config.ts`. `distance()` centralises Manhattan attack range; `movementDistance()` uses Chebyshev distance for eight-way movement and melee adjacency. `MOVEMENT_DIRECTIONS` defines the deterministic neighbour order used by pathfinding and AI retreats. Use `createBattle(width, height)` to run custom dimensions.

`friendlyConflict`, `enemySwap`, and `rangedTiming` are **documentary policy constants**, not a catalogue of implemented alternatives. Changing one requires modifying the corresponding focused stage in `resolve.ts` and adding/updating tests. `friendlyFire` is a working boolean used by volley resolution. Likewise, changing melee Range above 1 requires a new engagement algorithm; the current prototype uses contact melee only. Keep this explicit rather than pretending every experimental choice is a supported configuration toggle.

The engine has no timers. Resolution event snapshots are the sole authority for animation. Normal playback uses 650 ms per event, fast playback 200 ms (shown approximately as 3×); skipping consumes the same precomputed final state. Reduced-motion users retain readable event pacing with motion effects disabled.
