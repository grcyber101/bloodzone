# BLOODZONE Mechanics Library v1.0

This library records approved game design. Phase 1 establishes engine foundations for these rules. See [Mechanics implementation](MECHANICS_IMPLEMENTATION.md) for the current implementation and open technical decisions.

## Team-centric Progression (TP.1)

Reserve one of three slots at draft start. Ten wins before three losses qualify a team. Draws are neutral. New qualifiers must exchange one roster card for one of four eligible Elites before registration. Each team's third professional win earns it a Core Pack. Opening spends one pack for four distinct offers. Confirm one permanent exchange or reject all without refund. Preserve ten cards, at least one Player and at most one of each named Elite. Other copies are unrestricted. Match rosters remain locked. See [save and trade rules](TEAM_PROGRESSION.md).

## Universal design principles

- Combat and ability resolution are deterministic.
- Players make decisions exclusively during their own turns or their own private opening planning phase.
- Abilities may trigger automatically during either player's turn. Reactive player interaction during the opponent's turn is prohibited.
- All deployed fighter attributes, abilities and active statuses are public information.
- Fighters may possess multiple abilities. Abilities may be innate or granted by other cards and effects.
- Generic and named fighters may both possess abilities.
- Mechanics are reusable across cards and future card sets.
- Tactical previews, AI, committed gameplay and visual playback use the same authoritative rules.

## Standard arena

New matches use a square 7×7 battlefield, columns A–G and rows 1–7. The neutral permanent obstacles occupy B3 and F5. Players deploy on their own home row: row 7 for Cyan and row 1 for Magenta. During opening setup an Arena Card’s entire footprint must fit within its Coach’s three home rows (5–7 for Cyan, 1–3 for Magenta). The usual placement and connectivity rules still apply.

Existing 8×12 checkpoints resume on their saved board, using its original coordinates and obstacles. Other board sizes are selectable for experiments in Match Lab.

## Rally

Triggers when a fighter is played from hand, during opening setup or normal combat deployment.

- Supports card-defined effects and automatic, conditional automatic and manual targeting.
- Friendly opening Rally effects resolve against the player's own planned formation, in deployment order.
- Hostile opening Rally effects are deferred until both opening formations are revealed.
- Opening setup privacy must be preserved.

## Aftershock

Triggers when a fighter is KOed, regardless of the damage source.

- Supports card-defined effects and can trigger further Aftershock effects.
- Capture the eliminated fighter's relevant attributes, abilities and position before removal.
- Effects occurring during an opponent's turn resolve automatically without a reactive player decision.

## Shield

Absorbs the entirety of the next positive incoming damage event, regardless of magnitude or source.

- Absorbing damage consumes Shield. The status is binary and can be reapplied after consumption.
- Zero-damage events do not consume Shield.
- Shield does not inherently prevent other consequences of an attack. A positive-power attack absorbed by Shield can still trigger Counter, apply Ensnare and unlock Retreat.

## Enrage

Provides a card-defined bonus whenever current Defence is below maximum Defence.

- The bonus is conditional. Repeated damage does not increase or stack it.
- The bonus deactivates when Defence is fully restored.
- Enrage may modify attributes or grant appropriate abilities.

## Counter X

Returns X damage to the attacker, using a card-defined value independent of the defender's Attack.

- Triggers when attacked with positive offensive power, including when Shield absorbs the attack.
- Does not trigger if the defender is knocked out by the attack or the attack has zero offensive power.
- Counter deals ability damage. It cannot trigger another Counter but can cause knockouts and subsequent Aftershock effects.

## Charge

Permits a fighter to attack during its deployment turn.

- Charge grants no movement during the deployment turn. The player can choose when to attack during that turn.
- Normal activation rules apply on subsequent turns. Opening fighters retain their existing first-combat-turn eligibility.
- Charge does not override other restrictions, such as Freeze.
- A newly deployed fighter with both Charge and Retreat cannot Retreat during its deployment turn.

## Momentum

A direct knockout achieved by a fighter's attack grants that fighter another attack.

- Additional attacks can chain without a numerical limit while each attack achieves a direct knockout and the attacker survives the resulting effect chain.
- Additional attacks follow normal range, line-of-sight and targeting rules. They grant no additional movement.
- Knockouts from indirect ability damage do not grant Momentum.
- The player may voluntarily stop the chain.
- All additional attacks occur before Retreat when both mechanics apply.

## Retreat X

Grants an optional additional movement phase after attacking. X is a card-defined movement allowance independent of normal Movement.

- A positive-power attack unlocks Retreat, including an attack absorbed by Shield. Skipping an attack or making a zero-power attack does not qualify.
- Normal movement legality applies. Ensnare limits Retreat to one tile.
- Retreat follows all Momentum attacks and ends the activation.
- Newly deployed fighters cannot Retreat on their deployment turn, even with Charge.

## Freeze

Prevents voluntary movement and attacking.

- The fighter stays in the arena and continues to obstruct movement and line of sight normally.
- The fighter retains passive and automatic reactive abilities, including Inspire, Fear, Cover, Counter and Aftershock.
- Freeze expires at the end of the fighter's next full team turn. Reapplication refreshes the duration without stacking.

## Ensnare

Attacks apply Ensnared to their target. A positive-power attack can apply it through Shield.

- Ensnared limits Movement to at most one tile without increasing a Movement of zero. It also limits Retreat to at most one tile.
- The effect is not parameterised and does not prevent attacking.
- It expires at the end of the fighter's next full team turn. Reapplication refreshes the duration without stacking.

## Inspire

Provides a continuous card-defined benefit to adjacent friendly fighters, excluding its source.

- It may modify attributes or grant permitted abilities.
- The benefit applies immediately when entering the aura and disappears immediately when leaving the aura or losing the source.

## Fear

Provides a continuous card-defined penalty to adjacent enemy fighters.

- It may modify attributes or suppress permitted abilities.
- The penalty applies immediately when entering the aura and disappears immediately when leaving the aura or losing the source.

## Cover

Prevents direct attacks from targeting adjacent friendly fighters.

- Fighters with Cover cannot themselves benefit from Cover, preventing mutually invulnerable formations.
- Cover does not protect against indirect damage or other ability effects.
- Unprotected fighters remain subject to normal targeting legality, including range and line of sight.

## Universal aura rules

- All auras use a fixed radius of one tile, including all eight surrounding squares and diagonals.
- Auras operate independently of line of sight, including through barricades.
- Effects are continuous and dynamically derived from the current battlefield.
- Identical bonuses do not stack. The strongest applicable bonus takes precedence.
- Identical penalties do not stack. The strongest applicable penalty takes precedence.
- Different effects can coexist. Applicable bonuses and penalties can offset one another.
- Movement and Attack have a minimum of zero. Range has a minimum of one.
- A continuous aura cannot grant, remove or modify another aura or grant a consumable status such as Shield.
- Discrete effects and Special cards may grant aura abilities.
- Continuous Defence-modifying auras are deferred from the initial implementation.

## Universal status rules

- Identical temporary statuses do not stack. Reapplication refreshes the duration.
- Where future statuses have numerical strengths, the strongest applicable strength takes precedence.
- Different statuses can coexist and expire independently.
- A one-turn status expires at the end of the affected fighter's next full team turn. If applied during that team's own turn, it takes effect immediately and persists through its next full turn.
- Status duration is based on the affected fighter's team turns. Global turn numbers alone are insufficient.

## Defence and permanent upgrades

- Newly deployed fighters start at maximum Defence. Damage reduces current Defence.
- A permanent increase raises current and maximum Defence equally, establishes a new maximum and preserves existing missing Defence.
- Healing restores current Defence up to maximum Defence. Enrage compares current and maximum Defence.

A fighter at 7/12 Defence that receives Armour granting +4 Defence ends at 11/16.

## Damage classifications

- Distinguish direct attacks from ability damage and track attempted damage, actual damage received, damage absorbed by protection and knockouts.
- Zero offensive power does not trigger Counter or unlock Retreat.
- A positive-power attack absorbed by Shield still qualifies for Counter and Retreat.

## Trigger resolution and waves

Resolve triggered effects through a shared deterministic system.

1. Resolve the initiating action and identify triggered abilities.
2. Capture relevant source information and abilities before removing fighters knocked out simultaneously. Remove those fighters together.
3. Put simultaneously triggered abilities into the same resolution wave. Determine automatic targets within a wave from a common battlefield snapshot.
4. Apply effects in consistent deterministic order where needed. Queue subsequent triggers in the next wave.
5. Repeat until no unresolved effects remain, then evaluate victory.

Shield absorbs a single qualifying damage event within a wave.

## Targeting

- Support automatic targeting, conditional automatic targeting and manual targeting during the controlling player's turn.
- Effects that trigger during the opponent's turn must resolve deterministically and automatically. Card definitions cannot require a manual decision during that turn.

## Victory

- The objective is to eliminate all active enemy fighters, regardless of undeployed cards.
- Evaluate victory after all associated effects and trigger waves finish. A sole surviving team wins. If neither team has a surviving fighter, the match is a draw.
- Preserve existing opening setup victory restrictions.
