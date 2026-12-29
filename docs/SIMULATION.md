# BLOODZONE headless simulation

New simulations use the current standard 7×7 arena. The committed Stage 1 balance and turn-order reports record the former 8×12 arena.

Run from the repository root with Node.js 24 and the project's existing dependencies. The headless runner loads TypeScript through Vite without starting the game UI or an HTTP listener.

```powershell
npm run simulate -- --help
npm run simulate -- --experiment tactical --seed 7781 --matches 168 --max-turns 60 --output tactical.json
npm run simulate -- --experiment core --matches 10 --mirror no --first red --roster-a reference --roster-b draft --tactical-a 80 --style-a Tactical
```

Counts are individual games. Mirroring runs a four-game block with both colour assignments and both first-turn assignments using the same paired rosters and profiles. Use a multiple of four. `--first` selects the base condition in mirrored blocks and the actual first team when mirroring is off. Series always uses single games. Named seeded streams isolate profile generation, draft offers, draft selections and seating. Game results and logs repeat at the same configuration and engine revision. Wall-clock timings vary.

`--roster-a` and `--roster-b` accept `draft`, `reference` or ten comma-separated Core Set IDs. Each fixed roster is validated by the Core Set engine. The flags `--draft-a/b`, `--tactical-a/b` and `--style-a/b` override the corresponding profile fields where the experiment permits variation.

| Preset | Control |
| --- | --- |
| `baseline` | Coach A's roster and profile are shared. Uses a fixed reference roster by default. Set `--roster-a draft` for one shared draft per block. |
| `drafting` | Independent drafts at 25/55, 55/85 and 25/85. Both play with Coach A's tactical intelligence and style. |
| `tactical` | One shared roster per block. Combat intelligence varies across the same three pairs. Both use Coach A's style and drafting intelligence. |
| `styles` | All six pairings at equal intelligence. Tactical comparisons share Coach A's roster. Drafting comparisons use separate drafts and Balanced combat. Use multiples of 48 games for an even set of mirrored comparisons. |
| `core` | Independently drafted rosters and profiles sampled from the existing qualification bands using a uniformly sampled victory count from 0 through 9. |
| `series` | A fixed Coach profile and roster per series, facing fresh opponents generated from the current victory band. Default subjects are Balanced with both intelligences at 25, 55 or 85. An A override makes one custom profile with other fields defaulting to 55 and Balanced. B's profile is generated from the band. |

The analytical Series ends at ten wins or three losses. Draws and timeouts consume an attempted game without changing those totals. A series is incomplete at 24 attempts or when the total match budget runs out. Estimates and Wilson intervals use finished series, with incomplete series reported separately.

## Output

The default prints JSON summary data. `--output` saves the summary with match and series records, including the configuration, offers and picks, seats, outcomes and AI timings. It requires a new file path. Add `--summary-only` for a compact export.

- Win rates use all opportunities, with a separate decisive-only rate. A timeout never creates an engine draw or a win. Duration counts completed combat team turns, including the final turn. Private openings are excluded.
- Draft offer and selection metrics count each unique draft once, even when a roster is reused. Inclusion rates use team entries, usage and deployment rates use roster copies, and card outcome associations count each card at most once per team entry.
- Consumed cards are counted from hand changes after authoritative resolution. An opening terrain card returned by the engine is unused until it is actually played. Final Actions are the engine snapshot. Per-turn unspent Actions are measured for the acting team before it next receives income.
- A quiet turn has no card play, knockout, damage or Shield absorption. Movement alone does not end a quiet streak. A repeated final state is a diagnostic signal only. The runner keeps playing until an engine outcome or the external turn cap.
- Timing summaries show sample count, mean, median, 95th percentile and maximum for a full draft, an opening decision and a combat turn. Timings include authoritative previews and execution but no rendering.

See the [initial balance analysis](BALANCE_BASELINE.md) for the measured baseline and limitations.

## Turn-order comparison

`--opening-bonus FIRST,SECOND` supplies extra Actions on each Coach's first combat turn, in turn order. Omit it for the RC2 production default of `0,2`. Private deployment starts with five Actions per Coach. Recurring income and the cap still apply. Match records include the revealed formation, private spend, first-round card and damage events, and the first positive damage and elimination with source team and turn.

Run from the repository root with four new output paths. Each command recreates the same mirrored conditions for a different bonus. The analyzer verifies that conditions match and resamples complete paired blocks.

```powershell
node scripts/simulate.mjs --experiment core --seed 7781 --matches 200 --opening-bonus 0,2 --output A.json
node scripts/simulate.mjs --experiment core --seed 7781 --matches 200 --opening-bonus 0,1 --output B.json
node scripts/simulate.mjs --experiment core --seed 7781 --matches 200 --opening-bonus 0,0 --output C.json
node scripts/simulate.mjs --experiment core --seed 7781 --matches 200 --opening-bonus 1,0 --output D.json
node scripts/analyze-turn-order.mjs turn-order-7781.json A.json B.json C.json D.json
```

See the [turn-order analysis](TURN_ORDER_ANALYSIS.md) for the original results and trace examples. Reproducing those results requires the AI from that revision, and the analyzer also accepts just B, C and D.

## Comparing AI revisions

Use `--reference-root` with a trusted local BLOODZONE worktree at the reference commit. The simulator loads that revision's opening and combat controllers for slot B by default. `--reference-side both` runs both slots with the reference AI. Supply an explicit `--opening-bonus` and keep other flags and seeds fixed. Use compatible engine revisions. The export records the reference commit and slots.

```powershell
git worktree add --detach ../BLOODZONE-reference 1eea2bc
node scripts/simulate.mjs --experiment baseline --seed 20261202 --matches 144 --roster-a draft --opening-bonus 0,1 --reference-root ../BLOODZONE-reference --resource-trace --output comparison.json
```

The optional `--resource-trace` follows individual Player cards costing at least four Actions. It records combat turns when the copy was affordable, turns with an observed legal deployment, actual deployment timing and the first eligible turn where other card spending left it unaffordable. Observation occurs at turn start and at recorded resolution frames with no active activation. A legal opportunity records what was possible, not whether deploying was tactically advisable.
