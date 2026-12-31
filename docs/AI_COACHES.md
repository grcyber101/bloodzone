# BLOODZONE AI Coaches

## Profiles

An AI Coach has an immutable drafting intelligence, tactical intelligence and playing style. Roll each intelligence independently as a uniform integer in the inclusive band for the human Coach's current victories.

| Victories | Intelligence range |
| --- | --- |
| 0–3 | 10–24 |
| 4–6 | 20–40 |
| 7–9 | 35–62 |

These are RC2 Foundations First Qualifying ranges. Legacy drafts, exhibition and professional tiers retain 10–40, 30–70 and 60–100. Existing saved profiles remain valid. A separate roll assigns Aggressive, Defensive, Tactical or Balanced with equal probability. The profile values are internal.

## Drafting

Call `draftAICoach(victories, { profile, offers, selections })` from [the AI Coach module](../src/engine/aiCoach.ts). Each callback supplies numbers in `[0, 1)`. Use separate seeded streams when reproducing a run. The returned profile and ordered ten-card roster are independent of the UI and match state.

The shared Team Draft engine generates every offer and accepts every pick, including final Core Set deck validation. Profile rolls and selection rolls are separate from offer rolls. New Qualifying opponents use [Foundations First](CORE_SET.md#team-draft-engine) exactly as human Coaches do. Legacy Qualifying keeps its two-Elite format. New [professional opponents](PROFESSIONAL_COMPETITION.md) use their own franchise lineups, shuffled once at commitment.

Each pick uses the valuation with probability equal to drafting intelligence divided by 100. Otherwise it selects uniformly from the four cards. On considered picks, ties retain offer order.

## Provisional valuation

Weights live together in `valuation` in the AI Coach module. Player scoring combines printed attributes, estimated ability strength and Action cost. Arena and Special scores use their catalogue effects and costs. Roster scoring favours coverage across pressure, frontline durability, range and mobility. It modestly discounts repeat picks and rewards pairings such as Cover or walls with ranged Players, Inspire with attackers, and healing with durable Players.

RC2 prioritises shields, endurance and range while discounting redundant heavy purchases. Below tactical 50, opening assessment uses a shortlist of affordable choices. Below 35 the movement scorer examines the top three candidates. Setup values shielded anchors and staggers fragile shooters on the standard board.

The named Core Set adds modest draft values for Ensnare, Counter damage and Retreat distance. Each current version adds 0.4 points on a considered pick. Random picks, offer probabilities and skill bands stay unchanged.

The heuristic aims for five Players, including two costing at most two Actions. When remaining picks run short, considered choices prioritise filling those gaps when an eligible Player is offered. These are drafting preferences, not additional deck rules or guaranteed outcomes. The maximum style bonus is 0.8 valuation points. Aggressive weights pressure, Defensive favours protection, Tactical favours positioning, and Balanced primarily favours gaps in role coverage.

The evaluator uses static roster estimates. It does not simulate matches, predict opposing drafts or weight future offers. The [Draft Series lifecycle](DRAFT_SERIES.md) prepares the opponent and supplies the saved profile to the existing arena AI.

## Tactical AI

`playAIMatchTurn(battle, profile?)` plans card plays and fighter activations. Use `playAISetup(battle, chooseFirst?, profile?)` during private opening setup and `playAITurn(battle, profile?)` for activations alone. Existing callers use Balanced at 55 tactical intelligence. Drafting intelligence has no influence in combat. Decisions run in stable order without random tie-breaks. For a reproducible opening reveal, supply the existing first-team callback.

[AI evaluation](../src/engine/aiEvaluation.ts) holds the provisional weights. All skill levels resolve legal movement and attacks to measure damage, status changes, knockouts and outcomes. From 50 the AI samples moving retaliation, evaluates shorter approaches and alternate firing routes, and checks up to two allies for follow-up shots. From 70 it also estimates moving follow-ups and prioritises timely knockouts or opening a Shield for a stronger ally. Aggressive increases offence by 12% and lowers protection by 13%. Defensive raises protection by 18% and reduces offence by 9%. Tactical raises positioning by 18% and protection by 4%. An engine-confirmed win takes priority over these weights.

[Card planning](../src/engine/aiCards.ts) works from the shared card definitions, legal targets and Rally previews. Openings score the Coach's own projected formation and consider a recruit's strength and what can deploy alongside them. In combat higher skill considers saving towards a specific expensive recruit with a legal home-row landing, up to three own turns ahead. The forecast prices delays from minor spending. Urgent protection, useful reinforcements when the last Player is threatened and decisive attacks can take priority. Recruitment value comes from attributes, abilities, board position and roster needs. Cards are reconsidered before, between and after activations, with a combined budget of four plays and no separate reinforcement cap.

An activation considers 12–24 shortlisted movement destinations and previews up to 2–4 shots per destination. It checks all legal shots after movement. Moving replies are estimated for the best four firing destinations, using up to three nearby enemies and six approach positions each. Where no shot is available, it rates up to ten approach positions on the shortest or nearby routes. Retreat considers up to 12 destinations. Card planning checks 6–12 terrain anchors per definition. The activation budget allows for Players already deployed and reinforcements played this turn. Within an activation, only knockouts can extend Momentum.

Opponent replies and friendly follow-ups are positional estimates. The AI neither rolls out complete opposing turns nor searches card sequences or a game tree. Shortlists can miss a better route or placement. The weights and caps are provisional pending balance and device performance testing.

See [Headless Simulation](SIMULATION.md) for reproducible match experiments and [AI Calibration](AI_CALIBRATION.md) for comparisons with the previous policy.

## Named Player release checks

The previous opening evaluator missed the benefit of placing a second recruit beside an existing guard. It now values either order, credits a first guard for a potential pairing only when a non-guard fits the remaining budget, and uses actual Cover after deployment. A working screen earns a durability bonus. Enrage gets a discounted estimate of future Attack. Deployment never awards the damage early. No bonuses depend on a particular Player ID.

An isolated comparison used the [Elite study](../scripts/core-elite-trials.mjs) cohorts with the new Player stats, keeping the nine other picks, opponents and their AI fixed at the earlier policy (`91d9080`). Each signing faced eight franchises with four styles, two roster groups and both seats and initiatives. Across 256 games per signing, DEADLOCK opened 0 → 64 times and played 44 → 93 times. OVERKILL opened 0 → 128 times and played 8 → 133 times. The signing teams won 231 → 254 of the combined 512 games, with zero timeouts or draws. Coaches still differ on the risk of a solo opening.

### Campaign and franchise verification

The current catalogue and AI completed **5,162 simulated matches** with no draws or 60-turn timeouts. All 480 campaigns ended by reaching ten wins or three losses in 3,722 matches. No campaign loss occurred within two turns. The [historical RC2 comparison](RC2.md) uses the same seeds. These are AI proxies and repeated pairings.

| Measure | RC2 | Named Players |
|---|---|---|
| Qualified at skills 20 / 50 / 75 / 95, each out of 120 | 9 / 19 / 23 / 24 | 10 / 11 / 26 / 30 |
| Qualified overall | 75/480 (15.6%) | 77/480 (16.0%) |
| Franchise wins against unsigned squads by tier 1 / 2 / 3, each out of 384 | 150 / 214 / 293 | 132 / 241 / 261 |
| Franchise wins against registered squads by tier, each out of 96 | 36 / 52 / 67 | 39 / 49 / 58 |

Keep the existing ladder and tiers. Average-skill qualification fell to 9.2% despite a stable overall rate. Test new Coaches and second-seat advantage with people. Across all twelve franchise matchups the tier order holds in both samples, but individual opponents vary. The Congregation opened DEADLOCK and Kip in all 96 unsigned tests and fell from 78 wins to 43. Against registered squads it won 15/24. The Last Colony remains a tough outlier at 86/96 and 20/24. Review both before further balancing.

Run `node scripts/rc2-study.mjs ../named campaign,pro 8`, then `node scripts/rc2-study.mjs ../holdout campaign,registered 2 8` and `node scripts/rc2-report.mjs ../named ../holdout` with empty output directories.
