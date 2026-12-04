# BLOODZONE Mechanics Implementation

## Phase 1 foundations

- [Ability definitions](../src/engine/abilities.ts) model innate and granted abilities, numeric parameters, triggers, targeting, effect payloads, conditional modifiers, activation modifiers, statuses and auras. A character card can carry optional innate definitions. Deployed fighters can hold ability and status data. The existing cards carry neither.
- [Fighter state](../src/engine/types.ts) uses `defence` for current Defence and `maxDefence` for its cap. Deployment initializes both from the card's Defence, Armour raises both equally and damage affects current Defence alone. This applies to private opening projections, combat card previews and committed play.
- [Damage transactions](../src/engine/effects.ts) resolve the existing direct attack and record kind, source, target, attempted damage, actual Defence lost, absorbed damage and knockout. Actual damage is capped at the target's remaining Defence. Overkill is excess attempted damage. Absorbed damage stays at zero in Phase 1.
- [Combat commands](../src/engine/resolve.ts) use the transaction for attacks and publish the existing shot, damage and knockout events, with structured damage records attached to the latter two. Editable activation previews and AI already call the command resolver. The PixiJS playback uses the captured victim to defer the scoreboard change until the knockout frame. A completed draw uses the existing result and rematch flow.

## Wave extension points

The damage transaction accepts an initiating batch, then an optional function that can queue a follow-up batch. Each wave exposes its input snapshot, ordered damage records and resulting board. The damage record retains the source and the target immediately before the corresponding hit, including the victim's position, Defence and ability data. The board publishes all removals at the end of the wave. Follow-up targeting can use the resulting board as the common snapshot for the next batch. Only the finished combat transaction evaluates victory. Setup remains outside this combat pathway.

The current executor uses caller-supplied order and skips a damage entry if its target is missing or already at zero within the batch. These are technical conventions for the Phase 1 damage executor and its synthetic fixtures. Future mechanics need an explicit targeting and conflict policy. A production follow-up producer will also need a reviewed termination strategy. The current game has no such producer.

## Mechanics still pending

Rally, Aftershock, Shield, Enrage, Counter, Charge, Momentum, Retreat, Freeze, Ensnare, Inspire, Fear and Cover have no runtime behaviour in Phase 1. Ability damage and multi-wave draws are exercised by synthetic tests. The current card pool has no effects that invoke them. Healing, status expiry, aura derivation, triggered manual targeting and ability-aware AI remain future work.

## Open implementation decisions

| Topic | Decision still needed |
| --- | --- |
| Deterministic automatic targeting | Choose tie-breaks when multiple targets satisfy the same criteria. |
| Conflicting effects in a wave | Decide how conflicting effects are prioritised, including competition for a single protection event. |
| Target invalidation | Decide whether an effect fails, retargets or uses captured information when its selected target becomes invalid between snapshot selection and application. |
| Manual targeting and multi-stage resolution | Define how an own-turn decision pauses, previews and resumes resolution while keeping committed outcomes deterministic. |
| Hostile opening Rally | Define ordering and snapshots for hostile effects after simultaneous reveal. |
| Pathological effect chains | Decide how to detect and handle cycles or non-terminating resolution without silently changing outcomes. |
| Momentum and Retreat activation planning | Define how optional chained attacks and post-attack movement fit into planning, preview, cancellation and confirmation. |
