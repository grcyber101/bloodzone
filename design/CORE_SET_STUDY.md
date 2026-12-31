# Core Set · first team sheet

Historical first study. The owner subsequently adopted the [ability and offer recommendations](CORE_SET_TRIALS.md). See the [current Player review](PLAYER_REVIEW.md) for the individual proposals. The odds, live comparisons and price studies below refer to the earlier catalogue.

**Provisional design study against [a59aea4](https://github.com/grcyber101/bloodzone/commit/a59aea4).** The [live catalogue](../docs/CORE_SET.md) and approved art remain in force. Judge the names, game effects and future illustration briefs separately.

## Start with one choice

You have Iris Vane, the three-Action mantis sharpshooter. Which teammate gets your last two opening Actions?

- **Mr Velvet** stands beside her. The opponent must deal with Cover before directly targeting Iris. She fires at 6.
- **Rook Raye** raises her glove. Iris fires at 7 while adjacent, enough to drop the proposed 7-Defence Luma Lag in one unshielded hit. Both Players are exposed.

Same shooter, same five Actions, different reasons to want the next card. This is the benchmark for a Standard. See the [provisional cast and fan codes](CHARACTER_BIBLE.md#core-set-billing-study--provisional).

![Twelve provisional Standards printed with the official renderer and approved illustrations](references/ca7/core-set-study/first-team.webp)

## How much variety?

Start with **25**. The [draft](../src/engine/teamDraft.ts) gives new teams twelve Standard faces across picks 1–3, then seven mixed offers. A mixed offer averages 2.1 Standards, 0.95 Arenas and 0.95 Specials. The forty faces include repeats. The Coach keeps ten.

| Category | Cards | Expected faces in a draft | Chance of seeing a particular card at least once |
|---|---:|---:|---:|
| Standard Player | 12 | 26.70 | 92.3% |
| Elite Player | 5 | 0 | 0% |
| Arena | 3 | 6.65 | 93.0% |
| Special | 5 | 6.65 | 77.1% |

For a Standard, the chance of missing it is (1 − 4/12)³ × (1 − 2.1/12)⁷. Use (1 − 0.95/pool size)⁷ for each support category. [Elite signing and trades](../src/engine/teamProgress.ts) have separate pools. Four of five Elites means an 80% chance of seeing a specific star at first signing. With one Elite owned, four distinct offers from 24 give a 54.4% chance of at least one new Elite.

**Arena variety is the first distribution problem.** All 6.65 expected Arena appearances sell a two-Action solid obstacle. Keep the three silhouettes as controls. If the lane divider consistently feels interchangeable with the wall, test a separate four-Arena pool with a reason to fight for ground. The reserved Power Station concept (019) would be a candidate. That would lower individual Arena exposure to 85.0% and new-Elite pack probability to 52.7%. Keep 018–020 reserved, all existing IDs intact and the current odds unchanged pending that decision.

## Five individual tests

One innate ability at most per Player. Preserve uncomplicated choices for speed (Jett), cheap melee (Kip), range (Iris), staying power (Ma Shale) and Elite finishing (WIDOWMAKER). Values below are **Actions · Attack / Movement / Range / Defence**. Every other card keeps its current values.

| No. | Trial print | Live | Proposed | Reason to recruit and how to answer |
|---|---|---|---|---|
| 003 | Gill Brass | 2 · 4/2/4/9 | 2 · 4/2/4/8 | Ensnare pins a runner even through Shield. Return fire still works. Two clean hits of 4 now drop Gill. |
| 004 | Bront | 2 · 5/3/1/12 | 2 · 4/3/1/12 | Counter 2 punishes a surviving hit, even from range. A knockout avoids retaliation. Shield buys a safe first counter. |
| 008 | Rook Raye | 3 · 3/3/3/14 | 2 · 2/3/2/10 | Inspire +1 now fits beside Iris. Break adjacency or take out the lighter captain. Two identical auras do not stack. |
| 009 | Feedback | 3 · 4/3/1/16 | 2 · 3/3/1/14 | Enrage +3 turns a wounded drummer into a 6-Attack threat. Armour preserves missing Defence. Healing to full switches the bonus off. |
| 026 | Luma Lag | 2 · 3/4/4/8 | 2 · 3/4/3/7 | Retreat 2 trades reach and health for a return to safety after a positive attack. Cut off the escape lane or pin her with Gill. |

**Keep Cover.** Mr Velvet and DEADLOCK protect adjacent allies in all eight directions, including diagonals. Cover providers cannot shelter each other. Freeze leaves the aura up. Cryo Blast can freeze the protected shooter instead. Test a guard screened by a wall as well as an open formation. The illustration should show an interception, never imply damage transfers to the guard.

**Keep Shield, Rally, Inspire and Enrage.** Bell-9 wants one big incoming shot. Strip Shield cheaply. Doc Bliss heals another wounded ally on deployment, whereas SHOWTIME wants another Player already down for a permanent Attack boost. Compare Rook’s adjacency requirement to that one-time pass. Freeze stays on Cryo Blast.

**Try three additions** from the existing [mechanics library](../docs/MECHANICS.md). Ensnare controls space, Counter makes target order matter, Retreat rewards a safe route out. Check all three together and in isolation. Leave Aftershock on the bench for now. Hold Charge and Momentum until opening knockouts and chained finishes have been tested with people. Fear would introduce a second, negative adjacency calculation while Coaches are learning Inspire.

**Elite tension.** VIPER and WIDOWMAKER outclass their equivalent Standards at equal cost. At first signing compare VIPER’s cheap protected flank to SHOWTIME’s assist, WIDOWMAKER’s immediate reach, DEADLOCK’s mobile shelter and OVERKILL’s solo five-Action commitment. Try DEADLOCK plus Kip against Mr Velvet plus Iris. Log who gets passed over and which outgoing card the Coach is willing to lose before tuning gold cards.

## Art direction for the other eight

Use the new cast across the sport. Keep each effect legible before the cameo. These are future briefs. The proofs show the current paintings.

| No. | Card | Sporting moment and detail to protect in a tight crop |
|---|---|---|
| 016 | Blast Wall | Three shutters slam across a firing lane. Jett ducks beneath the last shower of sparks. Hold the horizontal edge. |
| 017 | Gambit | Look down the dividing spine as Kip slides past a grasping hand. Keep the long seam and gold fang. |
| 028 | Bunker | Four corner locks bite into the steel. Keep the squat square and ricochets. The current painting already sells this. |
| 021 | Armour | A pit crew rivets a plate over Feedback’s split shell. Let the old crack show beneath it. |
| 022 | Firepower | A loader feeds a second brass belt into Gill’s cannon. Frame the coupler, gills and sudden increase in muzzle blast. |
| 023 | Energy Shield | A single strike splinters a curved field around Bront. Keep the chrome shoulder and the fracture point. |
| 024 | Medkit | An open pitch-side kit seen between Doc’s webbed fingers. Keep the bright ampoule and a wounded teammate’s hand. |
| 025 | Cryo Blast | Catch Luma mid-vault in a jagged ice shell. The wing tips and delayed replay show the instant she stopped. |

## Evidence and limits

Isolated AI experiments used the [existing simulator](../src/simulation/experiments.ts), 7×7 board, normal opening income, 60-turn cap and four seat/initiative permutations per block. Each variant changed one definition in a disposable in-memory catalogue. No saved teams or live balance changes. Seed 7781 supplied 48 pairs of drafted rosters. Replay only the blocks with the test Player on exactly one team. Count games where that side deployed at least one copy, then count its wins across **all** eligible games, including unused copies.

| Single change | Games | Deployed, live → trial | Wins, live → trial |
|---|---:|---:|---:|
| Gill, Ensnare at 3 Attack and 9 Defence | 104 | 91 → 62 | 62 → 64 |
| Gill, Ensnare at 4 Attack and 8 Defence | 104 | 91 → 91 | 62 → 63 |
| Bront, Counter 2 | 76 | 57 → 58 | 36 → 35 |
| Rook, cheaper Inspire | 104 | 15 → 50 | 54 → 54 |
| Feedback, cheaper Enrage | 120 | 10 → 50 | 66 → 70 |
| Luma, Retreat 2 | 104 | 86 → 74 | 49 → 53 |
| Ma Shale, 7 Attack / 20 Defence and Aftershock 3 to adjacent enemies on KO | 100 | 47 → 27 | 65 → 51 |

Gill’s second version recovered all 29 lost appearances. Keep Ma’s 8 Attack and 24 Defence. Her result tests the whole trade-off, so it cannot isolate Aftershock’s value. Rook earned more playing time even though the [draft AI](../src/engine/aiCoach.ts) picked her less often in a fresh run of the same offers (36/215 versus 59/215). Its drafting weights only price the five live innate families directly. Repeated seats share rosters. These are directional AI observations, with no human preference data.

### What happens if all five change together?

Four fresh seeds (1247, 8733, 15249, 28076), 128 Core matches each per catalogue. Same offers and profiles across the two runs. Coaches could change picks. Each side of the comparison contains 128 pairs of drafts played four ways.

| Measure | Live | Five proposals together |
|---|---:|---:|
| Rook deployments per drafted copy | 92/632 (14.6%) | 164/400 (41.0%) |
| Feedback deployments per drafted copy | 83/660 (12.6%) | 354/892 (39.7%) |
| Mr Velvet deployments per drafted copy | 197/416 (47.4%) | 149/420 (35.5%) |
| Luma deployments per drafted copy | 592/816 (72.5%) | 347/604 (57.5%) |
| Games with a knockout on the first combat turn | 171/512 | 165/512 |
| First mover wins | 192/512 | 197/512 |
| Mean team turns | 13.10 | 13.65 |
| Draws or timeouts | 0 | 0 |

**Test Rook and Feedback separately first.** The cheaper pair earns minutes but puts seven of twelve Standards at cost two, up from five. Watch whether they crowd out Velvet and Luma. The first mover is already struggling in this mixed-profile sample. Check that separately against the [RC2 benchmark](../docs/RC2_BALANCE.md) before any balance release.

## First human review

1. Recognise all twelve Standards in a crowded hand and on the pitch. Read the names aloud. Keep the role as a lookup aid and preserve duplicate Standard copies.
2. Compare the Iris openings above. Then try Gill + Velvet + Firepower against Gill + Rook + Jett. Track whether the unguarded formation buys enough pressure.
3. Give Bront Energy Shield and compare shooting him first with finishing him in one hit. Wound Feedback and choose between Armour and Medkit. Try escaping into Cover with Luma before and after Ensnare.
4. Record the offers, picks, actual deployments and the moment each card changed a decision. Check for repeated two-Action openings, draw or stall risk, unanswered long-range KOs and Elite auto-picks. Separate the Coach’s favourite character from the strongest draft choice.

Before any release, verify AI valuation, status explanations, preview accuracy, fan codes, legacy names, saved match validation and all card references. Review full and square crops before commissioning replacement art. No implementation or acceptance is implied by these proofs.
