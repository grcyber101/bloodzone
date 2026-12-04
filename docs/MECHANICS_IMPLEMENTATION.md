# BLOODZONE Mechanics Implementation

## Mechanics playtest

The [Mechanics Library](MECHANICS.md) remains the approved design. Rally, Aftershock, Shield, Enrage and Counter are playable from Phase 2. Phase 3 adds Charge, Momentum and Retreat. Freeze, Ensnare, Inspire, Fear and Cover remain pending.

Choose **Game menu → Match lab → Match deck → Mechanics Test Deck**, then **Start Mechanics Test Deck**. The same deck is used by both teams. Switching the selector configures the next match. The standard Prototype Deck is the default and remains selectable.

| Card | Copies | Temporary ability |
| --- | ---: | --- |
| Runner | 2 | Shield and Retreat 2. |
| Brawler | 2 | Momentum and Enrage (+2 Attack while below maximum Defence). |
| Gunner | 2 | Aftershock deals 3 damage to all adjacent enemies, including diagonals. |
| Enforcer | 1 | Charge and Counter 2. Rally applies Shield to another friendly fighter chosen by the player. |
| Barricade, Armour and Firepower | 1 each | Existing effects. |

Costs, base attributes and deck quantities are shared with the Prototype Deck. If no other friendly fighter exists, Enforcer deploys without a Rally target. With an eligible ally, dropping or tapping the deployment tile starts the targeting step. Tap an ally and confirm to spend the card and Actions. Cancel abandons the whole draft.

## Extended activations

The [command resolver](../src/engine/resolve.ts) supports movement, attack, Momentum and Retreat stages. [The activation planner](../src/engine/activationPlan.ts) stores the initial destination, ordered attack targets and optional Retreat choice. It replays the choices through the resolver from the committed board. Each attack finishes its automatic effect waves before the next stage is determined. The projected board supplies legal targets, paths, effective attributes and playback. Initial movement and targets can be revised. Later choices are retried in order and kept if still legal. An invalidated Retreat destination is cleared so the player can make another choice.

- Charge makes a newly deployed fighter selectable in its own combat turn for an attack-only activation. Normal movement resumes on its following turn. Opening fighters start with normal movement. Charge can chain Momentum attacks, and deployment-turn reinforcements are ineligible for Retreat.
- Momentum follows a direct knockout when the attacker survives the resulting effects, the match continues and a legal target remains. There is no separate chain length cap. Removed fighters stop blocking shots. Counter or Aftershock can end the activation by taking out the attacker. Damage from automatic effects can also activate Enrage, so later shots use fresh attributes.
- Retreat is considered after the last attack or after the player chooses **Finish attacks**. A positive-power attack qualifies even when absorbed by Shield. Use the purple destination markers or choose **Stay**. Retreat uses its own allowance with the normal movement pathfinder. The allowance is the extension point for future Ensnare restrictions.

PixiJS marks Charge-ready fighters and numbers planned shots. During an extended activation, use **Edit shot** or **Edit shots** to revise targets on the board that existed before that shot. Use the **Shot n/N** control to cycle through the sequence, or tap the original target to remove that shot. **Edit move** switches from Retreat to initial movement. Tapping the fighter after choosing a Retreat destination removes that movement. The same dock confirms the whole sequence. Tapping away cancels the activation. The scoreboard follows committed playback.

The AI uses the same commands and effect forecasts for Charge and each Momentum opportunity. It chooses Retreat destinations that reduce predicted incoming attack power, or stays if none improve exposure. It evaluates each step locally.

## Shared resolution

[Effects](../src/engine/effects.ts) extends the Phase 1 waves to handle attacks, ability damage, healing, Shield, grants and related triggers. Card planning and attack confirmation call the same engine as committed play. AI evaluates experimental attacks through that engine and picks a legal friendly target for manual Rally. The AI's movement and trading heuristics remain provisional.

At the start of each wave, the executor selects targets from the same snapshot. It applies the resulting effects in queue order. Damage records capture source and pre-hit target data and track attempted, absorbed and actual damage. Actual damage is capped at remaining Defence. Shield absorbs a positive damage event completely and is consumed before the next event. Independent damage events may therefore hit a fighter more than once in a wave.

Lethal hits capture the victim and mark it ineligible for later effects in that wave. Removals are published together at wave end. Aftershock uses the captured fighter and Counter uses a surviving defender. Both produce next-wave effects. Counter only reacts to positive direct attacks. Victory and draws are determined after the final wave. During setup, victory remains disabled until both formations are revealed and their deferred effects have resolved.

PixiJS uses those records for preview, trigger playback and joint knockout frames. The scoreboard counts fighters until their knockout frame. The final result appears after playback ends.

## Provisional conventions

- Automatic single-target effects pick the first eligible fighter in row-major order. All-target effects use that same ordering. Conditions can test adjacency or missing Defence. An absent or already knocked-out target is skipped without replacement. Eligibility is checked at wave selection time.
- Effect ordering uses the initiating request order, then target order and the order of abilities on the triggering fighter. Reactions are queued in the order of their originating damage events. Knockout capture uses the fighter immediately before the lethal hit, so a grant already active at that point can trigger Aftershock.
- Friendly opening Rally resolves in the owner's private projection in deployment order. Undo and preview rebuild the projection from its original state and remaining card plays. Hostile opening Rally uses automatic targets and enters one initial reveal wave in Cyan then Magenta deployment order. Its targets are chosen only after both formations are present. The currently playable deck uses friendly Rally.
- This phase supports one manual friendly Rally target per deployment. General manual interruption or resumption of an effect chain is still open. Enrage can modify Movement, Range or Attack and conditionally grant Rally, Aftershock or Counter. Temporary Defence modifiers and additional conditional grants require a later policy. Discrete grants can add the implemented abilities or apply Shield as a status. The current test deck grants Shield only.
- The engine aborts atomically if a transaction exceeds 64 waves or 4,096 bound effects, or if it encounters an invalid amount or unsupported executable payload. It returns the input state, an error and no playback frames. Attack and card callers preserve the pre-command state, including resources. A reveal failure preserves the uncommitted opening so it can be revised.
- Friendly opening Rally feedback appears in the private preview and projected board. The reveal plays deferred hostile effects, with no replay of each player's private planning steps.
- The planner drops illegal attacks and tests remaining targets in order. It does not fill in replacement targets. If there are no legal Retreat destinations, the activation finishes without a Stay prompt. If synthetic data grants multiple Retreat definitions, the first active definition supplies the allowance. Stacking or selecting between Retreat grants remains a design decision.

## Outstanding design decisions

Review single-target tie-breaks, priority rules for conflicting effects, and target invalidation for future ability types before using them as permanent rules. More complex manual targeting, final hostile Rally ordering, more precise cycle diagnostics and conditional Defence remain open. The temporary deck values are for playtesting. Standard card designs and balance are separate decisions.

## Deferred presentation requirements

- Higher overall visual fidelity.
- Permanently visible effective Attack and current Defence on battlefield fighters.
- Compact ability and status indicators.
- Improved tactical information hierarchy.
- Premium card and battlefield presentation.
