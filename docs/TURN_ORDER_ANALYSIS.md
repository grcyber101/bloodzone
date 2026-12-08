# BLOODZONE turn-order balance investigation

This is the original comparison against the production rule, B. The [fresh-seed calibration](AI_CALIBRATION.md) retained B after measuring how the new AI policy changed the initiative balance.

Removing the production second-Coach bonus improved first-Coach wins from **37.5% to 45.0%** in 200 matched games per configuration. The paired gain was **7.5 percentage points** (95% interval **1.5 to 13.5**). The second Coach still dealt first damage in **78.5%** of games with equal income. Both opening Actions and the opportunity to respond to the first advance contributed to the observed advantage. The Action bonus explained more of the win-rate gap in this sample. The response opportunity dominated the opening exchange.

## Configuration and method

The [baseline](BALANCE_BASELINE.md) found 33.2% first-Coach wins across 840 mirrored games from several presets. The production rules at the time granted the second Coach **two Actions total** on its first combat turn, consisting of one normal Action and one bonus Action. Configuration B reproduces those rules. Configuration A tests the requested two-Action bonus, which gives the second Coach three Actions of first-turn income. All arms keep five Actions for private deployment, normal income of one per team turn, carry-over and a cap of ten.

| Arm | Bonus to first Coach | Bonus to second Coach | First combat turn income, first / second |
| --- | ---: | ---: | ---: |
| A | 0 | +2 | 1 / 3 |
| B (production) | 0 | +1 | 1 / 2 |
| C | 0 | 0 | 1 / 1 |
| D | +1 | 0 | 2 / 1 |

The existing `core` preset generated 50 independently seeded blocks (`7781`) on the standard 8×12 arena with a 60-team-turn cap. Each block held two independently drafted Core Set rosters. Each roster and profile took both colours and both turn orders. The four arms repeated the same 200 conditions, including identical revealed formations per condition, for 800 games and 100 distinct drafted rosters. Tactical intelligence ranged from 10 to 100, with 49 profiles at 10–40, 32 at 41–69 and 19 at 70–100. All four playing styles were represented. The first 192 B games reproduced the baseline Core Set subset's 71 first-Coach wins. The study extends that subset by two blocks and isolates the compensation factor on the same conditions.

Percentile 95% intervals use 10,000 bootstrap replicates of whole four-game blocks, seeded with `7782`. Paired differences resample the same blocks in both arms. Win rates use all matches. Cyan and Magenta identify the two starting ends of the arena. Private spend counts committed card costs after any terrain returns. First combat turn spend and reinforcement frequency use team turns that occurred. Damage is actual Defence lost from hostile Coach-sourced hits, excluding Shield absorption. First damage and first elimination are credited to the effect source in engine event order, including reactions. A round comprises the first turn of each Coach. Mean turn-end unspent Actions weight each match equally, using that Coach's mean across its own completed turns.

## Results

| Arm | First Coach wins (95% CI) | Second Coach wins (95% CI) | Cyan wins (95% CI) | Cyan wins moving first / second | Draws / timeouts |
| --- | ---: | ---: | ---: | ---: | ---: |
| A | 71/200 · 35.5% (29.5–41.0) | 129/200 · 64.5% (59.0–70.5) | 48.5% (43.5–53.5) | 34% / 63% | 0 / 0 |
| B | 75/200 · 37.5% (33.0–42.0) | 125/200 · 62.5% (58.0–67.0) | 49.5% (44.0–55.0) | 37% / 62% | 0 / 0 |
| C | 90/200 · 45.0% (39.5–50.5) | 110/200 · 55.0% (49.5–60.5) | 46.0% (40.5–51.5) | 41% / 51% | 0 / 0 |
| D | 104/200 · 52.0% (45.0–58.5) | 96/200 · 48.0% (41.5–55.0) | 48.0% (43.0–52.5) | 50% / 46% | 0 / 0 |

Magenta won 51.5%, 50.5%, 54.0% and 52.0% in A through D. Each colour moved first in 100 games per arm. All starting-end differences were close to zero relative to their intervals. In B, Cyan minus Magenta was −1.0 percentage point (−12.0 to +10.0). The change in Cyan's win rate when it started second was much larger.

| Paired change | First-Coach win rate, pp (95% CI) |
| --- | ---: |
| A → B | +2.0 (−3.0 to +7.0) |
| B → C | +7.5 (+1.5 to +13.5) |
| A → C | +9.5 (+3.5 to +15.5) |
| C → D | +7.0 (+2.0 to +12.0) |
| B → D | +14.5 (+7.0 to +22.0) |

Both Coaches spent **4.81 Actions** on private setup in every arm (95% interval 4.74–4.88 for each). The remaining opening budget plus first-turn income determined what each Coach could play after reveal. Each role completed its first turn in all 200 matches per arm.

| Arm | First combat turn Actions available, first / second | First combat turn Actions spent, first / second | Reinforced on first combat turn, first / second | Inflicted first damage, first / second | Achieved first elimination, first / second | Round-one damage inflicted, first / second |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 1.19 / 3.19 | 0.68 / 1.63 | 49% / 58% | 21.5% / 78.5% | 32.0% / 68.0% | 0.00 / 3.80 |
| B | 1.19 / 2.19 | 0.68 / 1.26 | 49% / 57% | 21.0% / 79.0% | 32.5% / 67.5% | 0.00 / 3.80 |
| C | 1.19 / 1.19 | 0.68 / 0.71 | 49% / 48% | 21.5% / 78.5% | 32.5% / 67.5% | 0.00 / 3.80 |
| D | 2.19 / 1.19 | 1.16 / 0.71 | 57% / 48% | 23.0% / 77.0% | 33.5% / 66.5% | 0.00 / 3.75 |

The first Coach dealt zero Defence damage on its initial turn in every game. In C, the second turn delivered the first damaging hit in 150 games and the first elimination in 52. Including later turns, the second Coach's first-damage rate in C was 78.5% (71.0–85.5%) and its first-elimination rate was 67.5% (59.5–75.0%). Round-one damage by team was identical in every matched A, B and C game. D's effect on second-Coach round-one damage relative to C was −0.06 Defence per game (−0.21 to +0.05).

| Arm | Combat team turns, mean (95% CI) | Median / 95th percentile / max | Mean unspent after own turns, first / second | Mean final unspent, first / second |
| --- | ---: | ---: | ---: | ---: |
| A | 15.59 (14.17–17.01) | 13 / 35 / 48 | 0.77 / 1.36 | 1.54 / 1.96 |
| B | 15.28 (13.85–16.76) | 12 / 34 / 52 | 0.76 / 1.05 | 1.39 / 1.78 |
| C | 14.62 (13.16–16.25) | 12 / 31 / 47 | 0.74 / 0.79 | 1.38 / 1.45 |
| D | 15.57 (14.19–17.06) | 13 / 31 / 54 | 0.96 / 0.78 | 1.55 / 1.51 |

## Paired traces

Block numbers are zero-based. Coach slots `a` and `b` identify the same drafted roster and profile on either end. These cases illustrate several ways opening turns changed the match.

- **Response opportunity, C, block 1, Cyan = `a`.** With Magenta first, VIPER reached E6. Cyan's Spook burned its Shield, then VIPER and SHOWTIME combined to eliminate it on turn two. Cyan won in eight turns. With Cyan first and the same formations, Cyan exposed SHOWTIME at E9 and Spook at C8. Magenta's WIDOWMAKER and VIPER dealt seven and three Defence damage there. Magenta took the first elimination on turn four and won in 16 turns. Both teams received one Action and spent it on Armour in each game.
- **Reinforcement threshold, A–D, block 31, Cyan = `b`, Cyan first.** On turn two Magenta deployed Sniper with three Actions in A and Spook with two Actions in B. With one Action in C and D it held the Action. In all four arms Magenta's WIDOWMAKER dealt eight damage to Runner and SHOWTIME burned VIPER's Shield. Cyan's WIDOWMAKER made the first elimination on turn three in all four. Magenta won A and B in 22 and 12 turns. Cyan won C and D in seven. The reinforcement changed the reserve of fighters available after the opening exchange.
- **Reversed bonus, C and D, block 4, Cyan = `a`, Cyan first.** Cyan saved its single Action in C and used two to deploy Spook in D. Both opening rounds had zero damage and Magenta's Runner made the first elimination on turn four in both. Magenta won C in 20 turns. Cyan won D in 29. Moving the Action to the first Coach could alter the result even where the opening advance and first elimination stayed fixed.

## Interpretation and recommendation

In the production comparison, eliminating the bonus removed 7.5 points of the observed 12.5-point first-Coach shortfall from parity. The remaining five-point shortfall in C is compatible with parity at this sample size. The early tactical asymmetry is clearer. The Coach moving second can target the first advance while the opening distance prevents the first Coach from dealing damage. The second-Coach bonus substantially increased immediate reinforcement from 48% to 57% in B (paired increase 4–16 points). Earlier reinforcement and carried Actions changed later exchanges while the first-round damage stayed fixed in A–C. The traces show plausible pathways through card affordability and timing. They do not estimate the separate share of wins attributable to each card choice.

**The original recommendation was to take D (+1 first, +0 second) forward for confirmation.** It was closest to parity and improved first-Coach wins by 14.5 points relative to B in paired games. C was also compatible with parity and served as a comparator for confirmation. D could modestly favour either Coach within its interval.

The opening planners, deterministic movement and retaliation estimates belong to this AI and arena. A human opener might delay or contest the first approach differently. The experiment samples one arena, one Core Set draft distribution and 50 independent roster pairs, partly reused from the original study. It cannot establish the precise parity point on fresh seeds or distinguish all interactions among initiative, roster and skill. No sampled match drew or timed out. Those zero counts do not establish that either outcome is impossible. Fresh roster blocks and human games with slower or more defensive openings would help confirm the recommendation.

The [machine-readable export](turn-order-7781.json) contains arm and paired estimates, sample denominators, seeded roster and profile blocks, and the 800 match records. The [simulation instructions](SIMULATION.md#turn-order-comparison) reproduce the full first-round traces and the export.
