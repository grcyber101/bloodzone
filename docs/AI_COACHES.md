# BLOODZONE AI Coaches

## Profiles

An AI Coach has an immutable drafting intelligence, tactical intelligence and playing style. Roll each intelligence independently as a uniform integer in the inclusive band for the human Coach's current victories.

| Victories | Intelligence range |
| --- | --- |
| 0–3 | 10–40 |
| 4–6 | 30–70 |
| 7–9 | 60–100 |

A separate roll assigns Aggressive, Defensive, Tactical or Balanced with equal probability. The profile values are internal. Tactical intelligence is reserved for a later combat AI phase.

## Drafting

Call `draftAICoach(victories, { profile, offers, selections })` from [the AI Coach module](../src/engine/aiCoach.ts). Each callback supplies numbers in `[0, 1)`. Use separate seeded streams when reproducing a run. The returned profile and ordered ten-card roster are independent of the UI and match state.

The shared Team Draft engine generates every offer and accepts every pick, including final Core Set deck validation. Profile rolls and selection rolls are separate from offer rolls. The first Elite choice affects which card is excluded from the second offer as it does in a human draft.

Each pick uses the valuation with probability equal to drafting intelligence divided by 100. Otherwise it selects uniformly from the four cards. On considered picks, ties retain offer order.

## Provisional valuation

Weights live together in `valuation` in the AI Coach module. Player scoring combines printed attributes, estimated ability strength and Action cost. Arena and Special scores use their catalogue effects and costs. Roster scoring favours coverage across pressure, frontline durability, range and mobility. It modestly discounts repeat picks and rewards pairings such as Cover or walls with ranged Players, Inspire with attackers, and healing with durable Players.

The heuristic aims for five Players, including two costing at most two Actions. When remaining picks run short, considered choices prioritise filling those gaps when an eligible Player is offered. These are drafting preferences, not additional deck rules or guaranteed outcomes. The maximum style bonus is 0.8 valuation points. Aggressive weights pressure, Defensive favours protection, Tactical favours positioning, and Balanced primarily favours gaps in role coverage.

The evaluator uses static roster estimates. It does not simulate matches, predict opposing drafts or weight future offers. The game currently has no mode that creates these profiles or consumes the resulting rosters.
