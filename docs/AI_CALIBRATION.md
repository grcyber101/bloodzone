# BLOODZONE tactical AI calibration

## Turn order

The fresh confirmation used seed `20261127`, 50 independent mirrored Core Set roster blocks per arm, the 8×12 arena and a 60-team-turn cap. Both Coaches used the reference AI at commit `1eea2bc`. Opening formations were identical across arms. The paired intervals resample complete blocks.

| Arm | Initial income, first / second | First wins | 95% interval |
| --- | --- | ---: | ---: |
| B | 1 / 2 | 86/200 · 43.0% | 37.0–48.5% |
| C | 1 / 1 | 100/200 · 50.0% | 43.5–56.5% |
| D | 2 / 1 | 111/200 · 55.5% | 49.0–62.0% |

D increased first-Coach wins by 12.5 percentage points relative to B (paired 95% interval 3.5–22.0). The gain over C was 5.5 points (−1.5 to 13.5). All 600 games resolved decisively. The test reproduced the direction of the [earlier investigation](TURN_ORDER_ANALYSIS.md) and also showed that C remains a plausible parity point.

The calibrated AI materially changed the result. With both Coaches calibrated, a second seed gave the following first-Coach win rates over 144 games per column and arm.

| Arm | Varied Core Set rosters | Identical rosters, different tactical skill |
| --- | ---: | ---: |
| B | 43.1% | 45.1% |
| C | 50.0% | 57.6% |
| D | 60.4% | 67.4% |

D increased the first-Coach win rate over B by 17.4 points in Core (paired 95% interval 8.3–26.4) and by 22.2 points in tactical comparisons (9.7–34.7). **Historical production retained B. [RC2](RC2.md) now uses one / three income**. Each Coach starts with five Actions. Under historical B initial combat income was one for the first Coach and two for the second, then one per team turn with carry-over and a cap of ten. C remains a useful comparator for human playtesting.

## AI changes

- **Resource management.** Higher skill estimates when a specific recruit costing four or more will become affordable and checks for a legal home-row tile. Spending that delays the recruit is less attractive. A finishing opportunity or an urgent defensive play can override saving. Roster size applies diminishing returns to recruitment. Opening evaluation considers strength and which other Players can be afforded alongside a recruit. Card classification adds no priority.
- **Engagements.** The previous AI generally took the furthest reachable step along a shortest route to a firing tile. High-skill evaluation now considers shorter steps and nearby routes, using projected moving retaliation to weigh exposure against progress. Initiative favours eliminations and Shield-breaking shots when stronger allies can follow. Follow-up planning can include up to two remaining allies and short moves.
- **Sequencing.** The AI rechecks legal cards before, between and after complete activations. A previously ineligible Medkit can be used after Counter damage. Multiple funded reinforcements can be played in the same turn. The total remains capped at four card plays per combat turn, independently of activation limits.

## Comparison design

Seed `20261202` generated fresh rosters and seating. Every non-Series comparison reused the same configurations across the applicable runs and paired all four seat/initiative conditions. The head-to-head shared each roster and profile between calibrated and reference AI. Core used varied drafted rosters and profiles. Tactical used identical rosters with 25/55, 55/85 and 25/85 profiles. The fixed check used four seat/order conditions with a roster containing Juggernaut, Enforcer, DEADLOCK and OVERKILL against the same reference deck. Series used fixed Balanced 25/25, 55/55 and 85/85 subjects and new victory-banded opponents under the established analytical rules.

The compensation arms isolate income. The mixed-AI comparison measures the full policy change. The focused scenarios isolate saving versus urgent expenditure, approach safety, and timing around activations. The match experiments do not independently estimate the effect of each AI change.

## Results under the retained rule

**Head-to-head.** The calibrated AI won **96/144 games (66.7%)** against the reference AI with matching rosters and profiles, with a 95% block interval of 59.7–72.9%. The higher tactical setting improved from **74/144 to 81/144** (51.4% to 56.3%) in same-policy comparisons. The paired change was 4.9 points (−4.2 to 13.9). Most of the measured gain came from 55 versus 25, where the higher setting moved from 24/48 to 34/48. At 85 versus 55 it remained at 21/48. The new policy is stronger head-to-head. The tactical difficulty curve remains uneven.

**Recruitment.** Across 144 matched Core games per policy, more expensive cards reached a funded turn and more were ultimately played. A funded copy was still in hand when a combat turn began with sufficient Actions. Every funded copy in this sample also had at least one observed legal opportunity. Opening deployments count separately.

| Player | Copies | Funded combat, reference → calibrated | Total deployed, reference → calibrated |
| --- | ---: | ---: | ---: |
| Juggernaut | 240 | 57 → 133 | 42 → 117 |
| Enforcer | 236 | 42 → 104 | 15 → 50 |
| DEADLOCK | 40 | 7 → 18 | 1 → 7 |
| OVERKILL | 76 | 5 → 7 | 5 → 6 |

In the fixed roster check, both policies opened with Juggernaut in all four conditions. The reference reached only one funded Enforcer and no funded OVERKILL. Calibration reached two funded Enforcers and one funded OVERKILL, and deployed OVERKILL when it became affordable. Core traces also show funded Enforcers losing budget to Juggernaut purchases. That is competition for the same Actions, so the affordability counts alone cannot establish whether spending was premature. The controlled Firepower and Shield regressions check the distinction between deferrable and urgent spending.

**Flow and cost.** All 1,592 comparison games and 600 confirmation games resolved without a draw or timeout. Under B, Core median duration rose from 12 to 15 team turns, mean Actions spent per Coach rose from 11.60 to 13.33, and average unused cards fell from 4.07 to 3.60. Mean unspent Actions per team turn rose from 0.95 to 1.08. The Core combat decision median moved from 8.8 ms to 8.3 ms, while p95 rose from 49.0 ms to 64.5 ms. These are concurrent headless desktop timings. Mobile performance was not measured.

**Draft Series.** The reference qualified four of 17 completed series and calibration qualified one of 18, with one incomplete series in each 144-match run. Reference qualification counts at 25/55/85 were 1/6, 1/6 and 2/5. Calibrated counts were 0/6, 0/6 and 1/6. These small, budget-capped cohorts are indicative. They do not estimate human qualification rates.

## Follow-up

Prioritise human turn-order checks with the current rule and a C comparison. Replay the 85-versus-55 losses before further skill tuning, especially positions where safer movement yields initiative or where a shrinking roster should spend immediately. Recheck expensive Player competition and mobile turn latency with a larger variety of formations. Keep the draft and qualification rules fixed while collecting that evidence.

The [JSON results](ai-calibration-20261202.json) contain seeds, sample sizes, per-card opportunities, fixed-roster traces, paired intervals and qualification counts. Confirmation intervals use block resampling with seed `7782`. Comparison intervals use 10,000 block draws with seed `20261203`.
