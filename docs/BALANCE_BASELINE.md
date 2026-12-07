# BLOODZONE competitive balance baseline

## Configuration

A 48-match pilot used eight games per preset to measure cost. The main batch used seed `7781`, the standard 8×12 arena and a 60-team-turn cap. The first five experiments mirrored seat and initiative in blocks of four. Baseline used one fresh drafted roster and a shared Balanced 55/55 profile per block. Drafting and tactical comparisons used 25/55, 55/85 and 25/85. Style comparisons tested all six pairings at 55/55 in separate drafting and tactical cohorts. Series seats and initiative were seeded independently and subject profiles were fixed for each series.

| Experiment | Matches | Independent blocks or series | First team wins | Draws | Timeouts |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baseline | 120 | 30 | 38 | 0 | 0 |
| Drafting intelligence | 168 | 42 | 62 | 0 | 0 |
| Tactical intelligence | 168 | 42 | 52 | 0 | 0 |
| Playing styles | 192 | 48 | 56 | 0 | 0 |
| Core Set | 192 | 48 | 71 | 0 | 0 |
| Draft Series | 160 | 23 | 50 | 0 | 0 |
| **Total** | **1,000** | | **329** | **0** | **0** |

The Markdown intervals for mirrored comparisons resample whole four-game blocks within each reported comparison using 5,000 bootstrap draws and analysis seed `7782`. This accounts for reused rosters within blocks. Results describe this AI and roster distribution. The [machine-readable aggregate](balance-baseline-7781.json) contains the configurations, result counts, timing summaries, card-level metrics and series records. The [CLI](SIMULATION.md) regenerates individual match records and offers.

## Initiative and intelligence

Across 840 mirrored games, first initiative won **33.2%** (95% interval **29.6–36.8%**). It won **31.7%** in the identical-roster baseline (20.0–45.0%). Cyan won **47.7%** of the mirrored games (44.9–50.5%), so the stronger signal is turn order. The second team gets extra first-turn income and can respond to the first movement. This run does not isolate either explanation.

| Higher intelligence wins | 25 vs 55 | 55 vs 85 | 25 vs 85 | Overall |
| --- | ---: | ---: | ---: | ---: |
| Drafting | 33/56 | 35/56 | 32/56 | 100/168, 59.5% |
| Tactical | 27/56 | 31/56 | 28/56 | 86/168, 51.2% |

The higher drafter won more in each pairing, with a pooled interval of 48.8–69.6%. Tactical improvement was uneven and the pooled interval of 44.6–57.7% leaves the direction uncertain. Controlled scenarios show that the tactical AI can anticipate retaliation and coordinate shots, but this batch does not establish a dependable difficulty curve.

## Styles and qualification

| Style | Drafting only | Tactical only |
| --- | ---: | ---: |
| Aggressive | 23/48 | 25/48 |
| Defensive | 27/48 | 24/48 |
| Tactical | 19/48 | 23/48 |
| Balanced | 27/48 | 24/48 |

Each style pairing had four independent draft blocks per mode. Tactical combat weights produced similar aggregate results. The Tactical drafting profile had the lowest observed rate, with too few independent blocks to rank the styles confidently.

| Fixed subject | Qualified / completed | Incomplete | Conditional 95% interval |
| --- | ---: | ---: | ---: |
| Balanced 25/25 | 0/8 | 0 | 0–32% |
| Balanced 55/55 | 0/7 | 1 | 0–35% |
| Balanced 85/85 | 1/7 | 0 | 3–51% |

The incomplete series exhausted the global match budget. These are qualification estimates for AI stand-ins, with wide uncertainty for every profile.

## Card usage and match flow

In the varied Core Set experiment, the 96 unique drafts averaged **7.73 Players** and the 384 match entries left **3.74 unplayed cards** on average. Mean unspent Actions after a team turn were **1.02**. The median match across the full batch lasted **14 team turns**, the 95th percentile was **39**, and the longest lasted **58**.

- **Expensive deployments.** Juggernaut was picked on 62/116 offers but deployed in 30/248 roster copies. Enforcer was 69/136 offered and 34/276 deployed. DEADLOCK and OVERKILL were deployed in 10/104 and 6/112 copies respectively. This warrants checking the AI's saving and reinforcement decisions before attributing the result to card costs.
- **Potential overperformers.** WIDOWMAKER went 114/188 and SHOWTIME 51/80 when included. These are team-entry associations with reused drafts and uncontrolled roster partners. They cannot establish that either card caused the higher win rate.
- **Terrain.** Teams that played Blast Wall, Gambit or Bunker won 10/45, 8/40 and 21/74 respectively. The AI may choose walls when already under pressure. The next comparison should distinguish defensive necessity from misplaced walls and poor card value.

No game reached the 60-turn cap. The 95th percentile of the longest quiet streak per game was two team turns, and the maximum was six. This batch found no persistent stalemates. It did find long matches and low use of expensive Players, which warrant targeted AI replay review.

## Performance

The pilot presets took 0.60–0.82 seconds each after CLI startup. In the six-process main batch, the slowest preset took about 42 seconds of wall time. Across 16,583 combat decisions, median execution was **7.4 ms**, the 95th percentile was **38.5 ms**, and the maximum was **106 ms**. Timings reflect concurrent headless desktop runs. They do not establish mobile frame time or touch responsiveness.

## Priorities

1. **Diagnose second-turn advantage.** Measure opening spend, first-turn reinforcement, exposure and the first damaging exchange in paired replay traces. Compare matched starting formations before recommending any rules change.
2. **Validate tactical difficulty.** Repeat the controlled tactical comparisons with fresh seeds and deliberately varied threat layouts. Trace the decisions behind missed opportunities before adjusting intelligence thresholds.
3. **Audit expensive deployments and wall choices.** Use controlled, legal fixed-roster substitutions and report both opportunity to play and actual use. Investigate AI policy separately from printed card strength.
4. **Expand qualification sampling after the AI audit.** Use more independent series and budgets that finish each subject so estimates are less sensitive to censoring and roster luck.
