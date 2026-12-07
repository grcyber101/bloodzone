# BLOODZONE AI Coaches

## Profiles

An AI Coach has an immutable drafting intelligence, tactical intelligence and playing style. Roll each intelligence independently as a uniform integer in the inclusive band for the human Coach's current victories.

| Victories | Intelligence range |
| --- | --- |
| 0–3 | 10–40 |
| 4–6 | 30–70 |
| 7–9 | 60–100 |

A separate roll assigns Aggressive, Defensive, Tactical or Balanced with equal probability. The profile values are internal.

## Drafting

Call `draftAICoach(victories, { profile, offers, selections })` from [the AI Coach module](../src/engine/aiCoach.ts). Each callback supplies numbers in `[0, 1)`. Use separate seeded streams when reproducing a run. The returned profile and ordered ten-card roster are independent of the UI and match state.

The shared Team Draft engine generates every offer and accepts every pick, including final Core Set deck validation. Profile rolls and selection rolls are separate from offer rolls. The first Elite choice affects which card is excluded from the second offer as it does in a human draft.

Each pick uses the valuation with probability equal to drafting intelligence divided by 100. Otherwise it selects uniformly from the four cards. On considered picks, ties retain offer order.

## Provisional valuation

Weights live together in `valuation` in the AI Coach module. Player scoring combines printed attributes, estimated ability strength and Action cost. Arena and Special scores use their catalogue effects and costs. Roster scoring favours coverage across pressure, frontline durability, range and mobility. It modestly discounts repeat picks and rewards pairings such as Cover or walls with ranged Players, Inspire with attackers, and healing with durable Players.

The heuristic aims for five Players, including two costing at most two Actions. When remaining picks run short, considered choices prioritise filling those gaps when an eligible Player is offered. These are drafting preferences, not additional deck rules or guaranteed outcomes. The maximum style bonus is 0.8 valuation points. Aggressive weights pressure, Defensive favours protection, Tactical favours positioning, and Balanced primarily favours gaps in role coverage.

The evaluator uses static roster estimates. It does not simulate matches, predict opposing drafts or weight future offers. The game currently has no mode that creates these profiles or consumes the resulting rosters.

## Tactical AI

`playAIMatchTurn(battle, profile?)` plans card plays and fighter activations. Use `playAISetup(battle, chooseFirst?, profile?)` during private opening setup and `playAITurn(battle, profile?)` for activations alone. Existing callers use Balanced at 55 tactical intelligence. Drafting intelligence has no influence in combat. Decisions run in stable order without random tie-breaks. For a reproducible opening reveal, supply the existing first-team callback.

[AI evaluation](../src/engine/aiEvaluation.ts) holds the provisional weights. All skill levels resolve legal movement and attacks to measure damage, status changes, knockouts and outcomes. Higher intelligence gives more weight to exposure, retention of Actions and helpful positioning. From 50 it samples moving retaliation and checks up to two nearby allies for follow-up shots. From 70 it also prioritises activations with promising immediate shots and considers extra reinforcements when behind or even. Aggressive increases offence by 12% and lowers protection by 13%. Defensive raises protection by 18% and reduces offence by 9%. Tactical raises positioning by 18% and protection by 4%. An engine-confirmed win takes priority over these weights.

[Card planning](../src/engine/aiCards.ts) works from the shared card definitions, legal targets and Rally previews. Openings score only the Coach's own projected formation and prioritise fielding at least one Player. Combat weighs reinforcements against remaining Actions, compares legal wall footprints against current firing lanes, and considers target-specific rewards from upgrades, healing, Shield and Freeze. Reserved terrain and test decks use the same engine queries and resolution.

An activation considers 12–24 shortlisted movement destinations and previews up to 2–4 shots per destination. It checks all legal shots after movement. Moving replies are estimated for the best four destinations, using up to three nearby enemies and six approach positions each. Retreat considers up to 12 destinations. Card planning checks 6–12 terrain anchors per definition and plays at most four cards, including at most one combat reinforcement, before activations. Activation effort is bounded by the starting roster and the number of knockouts that can extend Momentum. Movement search still scans the board when finding a route to a future firing tile.

Opponent replies and friendly follow-ups are positional estimates. The AI neither rolls out complete opposing turns nor searches card sequences or a game tree. Shortlists can miss a better route or placement. The weights and caps are provisional pending balance and device performance testing.

See [Headless Simulation](SIMULATION.md) for reproducible match experiments and [Competitive Balance Baseline](BALANCE_BASELINE.md) for the first measured results.
