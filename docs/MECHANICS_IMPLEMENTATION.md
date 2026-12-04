# BLOODZONE Mechanics Implementation

## Phase 2 playtest

The [Mechanics Library](MECHANICS.md) remains the approved design. Phase 2 makes Rally, Aftershock, Shield, Enrage and Counter playable. Charge, Momentum, Retreat, Freeze, Ensnare, Inspire, Fear and Cover remain pending.

Choose **Game menu → Match lab → Match deck → Mechanics Test Deck**, then **Start Mechanics Test Deck**. The same deck is used by both teams. Switching the selector configures the next match. The standard Prototype Deck is the default and remains selectable.

| Card | Copies | Temporary ability |
| --- | ---: | --- |
| Runner | 2 | Deploys with Shield. |
| Brawler | 2 | Enrage grants +2 Attack while below maximum Defence. |
| Gunner | 2 | Aftershock deals 3 damage to all adjacent enemies, including diagonals. |
| Enforcer | 1 | Counter 2. Rally applies Shield to another friendly fighter chosen by the player. |
| Barricade, Armour and Firepower | 1 each | Existing effects. |

Costs, base attributes and deck quantities are shared with the Prototype Deck. If no other friendly fighter exists, Enforcer deploys without a Rally target. With an eligible ally, dropping or tapping the deployment tile starts the targeting step. Tap an ally and confirm to spend the card and Actions. Cancel abandons the whole draft.

## Shared resolution

[Effects](../src/engine/effects.ts) extends the Phase 1 waves to handle attacks, ability damage, healing, Shield, grants and related triggers. Card planning and attack confirmation call the same engine as committed play. AI evaluates experimental attacks through that engine and picks a legal friendly target for manual Rally. The AI's movement and trading heuristics remain provisional.

At the start of each wave, the executor selects targets from the same snapshot. It applies the resulting effects in queue order. Damage records capture source and pre-hit target data and track attempted, absorbed and actual damage. Actual damage is capped at remaining Defence. Shield absorbs a positive damage event completely and is consumed before the next event. Independent damage events may therefore hit a fighter more than once in a wave.

Lethal hits capture the victim and mark it ineligible for later effects in that wave. Removals are published together at wave end. Aftershock uses the captured fighter and Counter uses a surviving defender. Both produce next-wave effects. Counter only reacts to positive direct attacks. Victory and draws are determined after the final wave. During setup, victory remains disabled until both formations are revealed and their deferred effects have resolved.

PixiJS uses those records for preview, trigger playback and joint knockout frames. The scoreboard counts fighters until their knockout frame. The final result appears after playback ends.

## Provisional conventions

- Automatic single-target effects pick the first eligible fighter in row-major order. All-target effects use that same ordering. Conditions can test adjacency or missing Defence. An absent or already knocked-out target is skipped without replacement. Eligibility is checked at wave selection time.
- Effect ordering uses the initiating request order, then target order and the order of abilities on the triggering fighter. Reactions are queued in the order of their originating damage events. Knockout capture uses the fighter immediately before the lethal hit, so a grant already active at that point can trigger Aftershock.
- Friendly opening Rally resolves in the owner's private projection in deployment order. Undo and preview rebuild the projection from its original state and remaining card plays. Hostile opening Rally uses automatic targets and enters one initial reveal wave in Cyan then Magenta deployment order. Its targets are chosen only after both formations are present. The currently playable deck uses friendly Rally.
- This phase supports one manual friendly Rally target per deployment. General manual interruption or resumption of an effect chain is still open. Enrage can modify Movement, Range or Attack and conditionally grant Rally, Aftershock or Counter. Temporary Defence modifiers and additional conditional grants require a later policy. Discrete grants can add Rally, Aftershock, Enrage or Counter, or apply Shield as a status. The current test deck grants Shield only.
- The engine aborts atomically if a transaction exceeds 64 waves or 4,096 bound effects, or if it encounters an invalid amount or unsupported executable payload. It returns the input state, an error and no playback frames. Attack and card callers preserve the pre-command state, including resources. A reveal failure preserves the uncommitted opening so it can be revised.
- Friendly opening Rally feedback appears in the private preview and projected board. The reveal plays deferred hostile effects, with no replay of each player's private planning steps.

## Outstanding design decisions

Review single-target tie-breaks, priority rules for conflicting effects, and target invalidation for future ability types before using them as permanent rules. More complex manual targeting, final hostile Rally ordering, more precise cycle diagnostics, conditional Defence, and activation planning for Momentum and Retreat remain open. The temporary deck values are for playtesting; standard card designs and balance are separate decisions.
