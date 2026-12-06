# BLOODZONE Mechanics Implementation

## Mechanics playtest

The [Mechanics Library](MECHANICS.md) remains the approved design. All thirteen mechanics are playable in the Mechanics Test Deck. Phase 2 added Rally, Aftershock, Shield, Enrage and Counter. Phase 3 added Charge, Momentum and Retreat. Phase 4 added Freeze and Ensnare. Phase 5 adds Inspire, Fear and Cover.

Choose **Game menu → Match lab → Match deck → Mechanics Test Deck**, then **Start Mechanics Test Deck**. The same deck is used by both teams. Switching the selector configures the next match. The standard Prototype Deck is the default and remains selectable.

| Card | Copies | Temporary ability |
| --- | ---: | --- |
| Runner | 2 | Shield, Retreat 2 and Ensnare. |
| Brawler | 2 | Momentum, Enrage (+2 Attack while below maximum Defence) and Fear (adjacent enemies lose 1 Attack). |
| Gunner | 2 | Aftershock deals 3 damage to all adjacent enemies. Inspire grants adjacent allies +1 Attack. |
| Enforcer | 1 | Charge, Counter 2, Rally (apply Shield to another chosen friendly fighter) and Cover. |
| Barricade and Armour | 1 each | Existing effects. |
| Cryo Blast | 1 | Combat-only Special. Spend 1 Action to Freeze an opposing fighter. |

The Mechanics Test Deck replaces Firepower with Cryo Blast and still has ten cards. The Prototype Deck retains Firepower. Other card costs, base attributes and quantities are shared. If no other friendly fighter exists, Enforcer deploys without a Rally target. With an eligible ally, dropping or tapping the deployment tile starts the targeting step. Tap an ally and confirm to spend the card and Actions. Cancel abandons the whole draft.

## Spatial auras

[Aura evaluation](../src/engine/auras.ts) derives a fighter's effective attributes, abilities and Cover protection from the current board. All three auras use the eight surrounding tiles without line-of-sight checks. They exclude their own source. Frozen, spent and reinforcing fighters continue to supply auras while alive.

- **Inspire** gives adjacent allies a card-defined boost to Attack, Movement or Range, or grants a permitted ability. **Fear** penalises those attributes on adjacent enemies or suppresses a permitted ability. Each attribute takes the strongest positive and strongest negative aura modifier and combines them with the fighter's existing permanent attributes and active Enrage. Attack and Movement floor at zero and Range floors at one. Ensnare caps the final Movement.
- **Cover** protects adjacent allies from direct attack targeting unless those allies also possess Cover. Unprotected targets still require a legal shot. Protected fighters still block line of sight and can receive indirect damage, Counter, Aftershock and hostile cards.
- The evaluator records stored, conditional and aura-granted abilities separately. Fear takes precedence over an ability of the specified kind, including grants. The underlying ability remains stored and returns when suppression ends. Continuous grants cannot grant or suppress auras or create Shield. Nested grants and triggered payloads are validated to enforce those limits. Discrete effects can grant an aura. Rally granted by Inspire triggers if present when the fighter is deployed. Acquiring it after deployment does not replay Rally.
- A movement phase uses the allowance at its starting tile for the whole path. The destination's aura relationships govern later choices and attacks. Retreat uses its own allowance, including Ensnare, independent of ordinary Movement aura modifiers. The planner replays changed activations from their original board and reports retained shots cleared by lost range, Cover or line of sight.

PixiJS marks aura sources and affected fighters, outlines the surrounding area when a source is selected or inspected, and reports effective attributes, grants, suppression and Cover sources in inspection. Tapping a covered enemy during attack planning explains its protection. The AI uses effective attributes and legal attack previews, values openings created by removing Cover and prefers favourable aura positions when its other evaluation scores tie. It evaluates formations locally.

## Arena terrain

[Terrain queries](../src/engine/terrain.ts) combine the original obstacle tiles and Barricades with solid terrain for movement and line of sight. A terrain instance retains the played card copy's ID, definition ID, anchor and tiles in battle snapshots. The active [Core Set](CORE_SET.md) contains Blast Wall, Gambit and Bunker. Electro Grid, Power Station and Launch Pad retain their runtime definitions and the behaviour described below as reserved cards. Core Set deck construction excludes them. Traversable terrain can be occupied and remains valid for the arena connectivity check. The check ignores Player occupancy, including on a tile that could be enclosed. Opening terrain is rebuilt from each private plan on preview and undo. The combined reveal gives Cyan's legal placements precedence and returns conflicting Magenta cards without deducting Actions.

Movement uses shortest paths. Equal-length paths prefer lower total attempted Electro Grid damage, with existing neighbor order breaking the remaining ties. Each entered tile is resolved through the shared damage engine before the next step. Electro Grid consumes Shield normally, can activate Enrage and can cause a KO and Aftershock, but cannot trigger Counter or Ensnare. A lethal step ends the path and activation. Deploying on, standing on, or leaving the Grid without entering another hazardous tile deals no damage.

Power Station contributes to effective Attack before the minimum is applied and stacks with permanent upgrades, Enrage, Inspire and Fear. Launch Pad increases the allowance sampled at the start of a normal move or Retreat, after the ordinary Movement minimum where applicable. Freeze still prevents movement and Ensnare caps the final allowance at one. Passing through or ending on a Launch Pad leaves the current allowance fixed. Applying Launch Pad to Retreat treats it as a separate movement command with its own starting tile.

PixiJS displays footprint previews, terrain beneath occupied tiles, environmental modifiers in Player inspection, and amber markers for hazardous routes. The selected activation forecast uses the actual step-by-step damage sequence, including Shield and early KO. The red footprint preview is clipped at the board boundary when an anchor would place terrain outside it.

## Temporary statuses

The [Core Set Specials](CORE_SET.md#special-cards) reuse the shared card planner. Armour and Firepower use the existing permanent boosts. Energy Shield and Medkit resolve through the effect transaction, and both versions of Cryo Blast use the same team-turn status clock. Their costs come from their separate card definitions. Special previews stay uncommitted until confirmation, including inside private opening plans.

[Status handling](../src/engine/statuses.ts) records the affected team's expiry turn in authoritative fighter state. Each team has its own counter, incremented at the start of its combat turn. Setup starts with both counters at zero. A status applied during setup expires at the end of its target team's first combat turn. In combat, the expiry is the affected team's current counter plus one. That names the upcoming turn if the other team is active, or the following turn if the affected team is already active. The end-turn command expires matching statuses before starting the next turn. Reapplication keeps the later expiry and replaces the existing entry of that kind. Other statuses expire independently. Shield retains its separate event-based consumption.

- Frozen fighters cannot start voluntary activations or move, attack, Charge, continue Momentum or Retreat. They still block tiles and line of sight and keep automatic abilities and other statuses. If Freeze lands during an attack's automatic effects, the effect chain finishes before the activation closes.
- Ensnared caps effective Movement and the independent Retreat allowance at one tile. Movement zero stays zero. Attack, Range, Charge and Momentum remain available. The cap is reapplied when an edit rebuilds the activation. A previously planned Retreat destination can become illegal.
- Ensnare queues an effect after a positive-power direct attack against a target that survives the wave, including hits absorbed by Shield. It queues before that hit's Counter. Damage from Counter or Aftershock cannot trigger the attack ability. Rally and Aftershock can apply either temporary status directly through effect definitions.

Cryo Blast highlights enemy fighters during combat. Dropping it on an enemy opens the same editable preview as tap targeting. Confirm spends the card and Actions. PixiJS shows compact Freeze and Ensnare icons, effective Movement and expiry in fighter inspection, and feedback for application, refresh and expiry. The AI searches for opponents that can threaten its fighters now or after one legal move. It preserves Cryo Blast when the only threats are already Frozen or no threat is in reach.

## Extended activations

The [command resolver](../src/engine/resolve.ts) supports movement, attack, Momentum and Retreat stages. [The activation planner](../src/engine/activationPlan.ts) stores the initial destination, ordered attack targets and optional Retreat choice. It replays the choices through the resolver from the committed board. Each attack finishes its automatic effect waves before the next stage is determined. The projected board supplies legal targets, paths, effective attributes and playback. Initial movement and targets can be revised. Later choices are retried in order and kept if still legal. An invalidated Retreat destination is cleared so the player can make another choice.

- Charge makes a newly deployed fighter selectable in its own combat turn for an attack-only activation. Normal movement resumes on its following turn. Opening fighters start with normal movement. Charge can chain Momentum attacks, and deployment-turn reinforcements are ineligible for Retreat.
- Momentum follows a direct knockout when the attacker survives the resulting effects, the match continues and a legal target remains. There is no separate chain length cap. Removed fighters stop blocking shots. Counter or Aftershock can end the activation by taking out the attacker. Damage from automatic effects can also activate Enrage, so later shots use fresh attributes.
- Retreat is considered after the last attack or after the player chooses **Finish attacks**. A positive-power attack qualifies even when absorbed by Shield. Use the purple destination markers or choose **Stay**. Retreat uses its own allowance with the normal movement pathfinder and the shared Ensnare cap.

PixiJS marks Charge-ready fighters and numbers planned shots. During an extended activation, use **Edit shot** or **Edit shots** to revise targets on the board that existed before that shot. Use the **Shot n/N** control to cycle through the sequence, or tap the original target to remove that shot. **Edit move** switches from Retreat to initial movement. Tapping the fighter after choosing a Retreat destination removes that movement. The same dock confirms the whole sequence. Tapping away cancels the activation. The scoreboard follows committed playback.

The AI uses the same commands and effect forecasts for Charge and each Momentum opportunity. It chooses Retreat destinations that reduce predicted incoming attack power, or stays if none improve exposure. It evaluates each step locally.

## Shared resolution

[Effects](../src/engine/effects.ts) extends the Phase 1 waves to handle attacks, ability damage, healing, Shield, grants and related triggers. Card planning and attack confirmation call the same engine as committed play. AI evaluates experimental attacks through that engine and picks a legal friendly target for manual Rally. The AI's movement and trading heuristics remain provisional.

At the start of each wave, the executor selects targets from the same snapshot. It applies the resulting effects in queue order. Damage records capture source and pre-hit target data and track attempted, absorbed and actual damage. Actual damage is capped at remaining Defence. Shield absorbs a positive damage event completely and is consumed before the next event. Independent damage events may therefore hit a fighter more than once in a wave.

Lethal hits capture the victim and mark it ineligible for later effects in that wave. Removals are published together at wave end. The wave uses its starting aura providers while evaluating abilities of the source and the target at the hit. A later knockout in the same wave can therefore capture an aura-granted Aftershock even if the provider was eliminated earlier in that wave. Counter uses the surviving defender, including applicable post-hit conditional abilities, with the same wave providers. Captured Aftershock and Counter effects enter the next wave, whose targets and aura providers are drawn from the resolved board. Counter only reacts to positive direct attacks. Victory and draws are determined after the final wave. During setup, victory remains disabled until both formations are revealed and their deferred effects have resolved.

PixiJS uses those records for preview, trigger playback and joint knockout frames. The scoreboard counts fighters until their knockout frame. The final result appears after playback ends.

## Provisional conventions

- Automatic single-target effects pick the first eligible fighter in row-major order. All-target effects use that same ordering. Conditions can test adjacency or missing Defence. An absent or already knocked-out target is skipped without replacement. Eligibility is checked at wave selection time.
- Effect ordering uses the initiating request order, then target order and the order of abilities on the triggering fighter. Reactions are queued in the order of their originating damage events. Knockout capture uses the fighter immediately before the lethal hit, so a grant already active at that point can trigger Aftershock.
- Friendly opening Rally resolves in the owner's private projection in deployment order. Undo and preview rebuild the projection from its original state and remaining card plays. Hostile opening Rally uses automatic targets and enters one initial reveal wave in Cyan then Magenta deployment order. Its targets are chosen only after both formations are present. The currently playable deck uses friendly Rally.
- This phase supports one manual friendly Rally target per deployment. General manual interruption or resumption of an effect chain is still open. Enrage can modify Movement, Range or Attack and conditionally grant Rally, Aftershock or Counter. Temporary Defence modifiers and additional conditional grants require a later policy. Discrete grants can add the implemented abilities or apply Shield as a status. The current test deck grants Shield only.
- The engine aborts atomically if a transaction exceeds 64 waves or 4,096 bound effects, or if it encounters an invalid amount or unsupported executable payload. It returns the input state, an error and no playback frames. Attack and card callers preserve the pre-command state, including resources. A reveal failure preserves the uncommitted opening so it can be revised.
- Friendly opening Rally feedback appears in the private preview and projected board. The reveal plays deferred hostile effects, with no replay of each player's private planning steps.
- The planner drops illegal attacks and tests remaining targets in order. It does not fill in replacement targets. If there are no legal Retreat destinations, the activation finishes without a Stay prompt. If synthetic data grants multiple Retreat definitions, the first active definition supplies the allowance. Stacking or selecting between Retreat grants remains a design decision.
- Zero-power attacks do not apply Ensnare in this playtest. The interaction remains open for design review. Cryo Blast is combat-only to preserve opening privacy. It is the only playable source of Freeze in this deck. Multi-status and automatic Freeze scenarios use synthetic fixtures.
- One aura-granted definition per ability kind can take effect. An existing usable stored or conditional ability of that kind takes precedence. For aura-only conflicts, choose the first provider in row-major order, then the first definition on that provider. Suppression wins against stored and granted versions of a kind, including a suppressed Enrage's derived grant. Fear suppresses non-aura abilities with runtime behaviour. Shield and Freeze status entries remain independent. Distinct stored triggers still work. Keep this policy provisional until a broader card set establishes copy and conflict rules.
- Movement allowances are sampled at phase start. Wave aura providers are sampled at wave start. Neither convention retroactively modifies completed actions, applied statuses or captured triggers.

## Outstanding design decisions

Review single-target tie-breaks, priority rules for conflicting effects, wave aura timing, movement budgeting and same-kind aura grants before using them as permanent rules. More complex manual targeting, final hostile Rally ordering, more precise cycle diagnostics and conditional Defence remain open. Continuously modifying Defence and advanced formation-building AI are outside this phase. The bounded AI smoke matches check resolution and turn completion. They do not establish balance. The temporary deck values are for playtesting. Standard card designs and balance are separate decisions.

## Phase 6A battlefield readouts

- PixiJS fighters show effective Attack and current Defence throughout planning and playback. A chevron marks changes from permanent Attack. The existing availability marks remain separate.
- The engine's trait evaluator exposes contributing Enrage and aura modifiers, their selected aura sources, attribute floors, the Ensnare cap and the source of ability suppression. Equal-strength aura ties show the first provider in the existing row-major ordering. This readout does not affect resolution.
- The arena and inspection share vector symbols for all thirteen mechanics. The compact arena rail shows up to three badges, or two and an overflow count. Active effects take priority over possessed abilities. Hold any fighter for full details, drag vertically while holding to scroll a longer panel, or use **Inspect** in Accessible match controls. Inspection leaves the tactical plan intact.
- Inspection lists actual ability origins, current effects and team-turn expiry. It identifies aura sources and ability grantors when the current state still identifies them. Existing Shield and temporary status records do not store who applied them. Changed fighter details from a valid card proposal are labelled **Card preview**. Combat playback uses the board of the current event.
- Aura inspection shows the surrounding tiles and marks recipients with active effects from the focused source. Inspection outside a tactical plan also shows unobstructed attack tiles using the current effective Range. During planning the existing targeting and forecast overlays take priority.

## Unified card presentation

The [card presentation guide](CARD_PRESENTATION.md) documents the shared PixiJS card template and replacement assets. The Phase 6A icon rail has been replaced by on-card treatments for current effects. Intrinsic abilities and exact modifier details remain available on the enlarged card and its supplementary inspection area.

## Deferred presentation requirements

- Higher overall visual fidelity.
- Final card illustrations and a separate battlefield materials pass.
