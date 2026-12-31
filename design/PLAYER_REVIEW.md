# Core Set · the starting line-up

[Browse all 17 Players](https://grcyber101.github.io/bloodzone/?dev=players&review=core) · [Character Bible](CHARACTER_BIBLE.md#core-set-billing) · [Live rules](../docs/CORE_SET.md)

**Live.** The owner approved the [ability and draft recommendations](CORE_SET_TRIALS.md). Gill Brass pins, Bront counters and Luma Lag can withdraw. Each keeps its two-Action cost. New mixed draft offers contain at most one Arena. Keep 12 Standards, five Elites, three Arenas and five Specials.

**In play.** All twelve Standards now have individual identities. Rook, Feedback, VIPER and WIDOWMAKER use the four tested changes. The [release notes](../docs/SINGLE_PLAYER_FINISH.md) cover coaching and the follow-up simulations. Select **Both** in the Lab to compare live and prior prints. The Lab never writes a team.

## Start with the same five Actions

Take Iris Vane. Two Actions remain. Mr Velvet takes away the opponent’s direct shot. Rook Raye gives Iris the seventh point of damage that drops Luma Lag through a clear lane. Velvet keeps Iris alive. Rook bets on shooting first.

[Play the fork](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=wings) with the **live** Players already in place. Move Iris one tile left or right, then shoot D1. The Lab demonstrates the decision after deployment. Try either opening yourself in **How to Play → Train now**.

## The individual decisions

Each number opens that Player. Figures show **Actions · Attack / Movement / Range / Defence**. Only the four bold prices or attributes differ from the prior print. A dash means the Player has no innate ability.

| No. | Role → live | Actions · stats | Ability | Why take this Player? |
|---|---|---|---|---|
| [001](https://grcyber101.github.io/bloodzone/?dev=players&review=core#001) | Runner → Jett Skarr | 1 · 2/4/2/6 | — | Run down a wounded opponent or break a Shield for Iris. Six Defence makes the trip risky. |
| [002](https://grcyber101.github.io/bloodzone/?dev=players&review=core#002) | Rogue → Kip Ransom | 1 · 4/2/1/8 | — | Twice Jett’s punch for the same price. Use a blind corner to compensate for the short approach. |
| [003](https://grcyber101.github.io/bloodzone/?dev=players&review=core#003) | Gunner → Gill Brass | 2 · 4/2/4/8 | Ensnare | Stop a flanker escaping into Cover. A pinned shooter can still return fire. |
| [004](https://grcyber101.github.io/bloodzone/?dev=players&review=core#004) | Brawler → Bront | 2 · 4/3/1/12 | Counter 2 | Punish a ranged hit even through Shield. Finish Bront cleanly to avoid the reply. |
| [005](https://grcyber101.github.io/bloodzone/?dev=players&review=core#005) | Sniper → Iris Vane | 3 · 6/1/6/8 | — | Fire from home row to home row. Blocking the lane costs a slow mantis valuable time. |
| [006](https://grcyber101.github.io/bloodzone/?dev=players&review=core#006) | Juggernaut → Ma Shale | 4 · 8/2/2/24 | — | Hold the middle and hit for eight without needing a wound. Leave pursuit to Jett. |
| [007](https://grcyber101.github.io/bloodzone/?dev=players&review=core#007) | Bodyguard → Mr Velvet | 2 · 2/2/1/12 | Cover | Shelter a marksman even while Frozen. Cryo Blast still reaches the marksman. |
| [008](https://grcyber101.github.io/bloodzone/?dev=players&review=core#008) | Captain → Rook Raye | **2 · 2/3/2/10** | Inspire +1 | Trade personal power for a five-Action partnership. Break adjacency to end the bonus. |
| [009](https://grcyber101.github.io/bloodzone/?dev=players&review=core#009) | Berserker → Feedback | 3 · **5**/3/1/16 | Enrage +3 | One wound puts Gill, Iris or Kip within knockout range. Armour preserves that wound. |
| [010](https://grcyber101.github.io/bloodzone/?dev=players&review=core#010) | Enforcer → Bell-9 | 4 · 6/2/3/18 | Shield | Stop one big shot and reach further than Ma. A small hit can squander the Shield. |
| [026](https://grcyber101.github.io/bloodzone/?dev=players&review=core#026) | Spook → Luma Lag | 2 · 3/4/3/7 | Retreat 2 | Borrow a lane and return to safety. Gill cuts the escape to one tile. |
| [027](https://grcyber101.github.io/bloodzone/?dev=players&review=core#027) | Medic → Doc Bliss | 2 · 2/3/2/10 | Rally, heal 4 | Save a frontliner and put another body on the pitch. Healing to full switches off Enrage. |
| [011](https://grcyber101.github.io/bloodzone/?dev=players&review=core#011) | VIPER | 1 · 3/5/2/**5** | Shield | Pay for the shielded sprint with fragility. After Shield breaks, SHOWTIME’s five drops VIPER but leaves Jett standing. |
| [012](https://grcyber101.github.io/bloodzone/?dev=players&review=core#012) | SHOWTIME | 2 · 5/3/3/10 | Rally, +1 Attack | Deploy after Iris, pass her a permanent boost, then leave her side. Playing first wastes the pass. |
| [013](https://grcyber101.github.io/bloodzone/?dev=players&review=core#013) | WIDOWMAKER | 3 · 7/2/6/**7** | — | Finish Luma unaided. An inspired Iris can answer with a lethal shot of her own. |
| [014](https://grcyber101.github.io/bloodzone/?dev=players&review=core#014) | DEADLOCK | 4 · 5/3/3/20 | Cover | Open with Kip behind a mobile screen. Pairing two Cover providers offers neither protection from the other. |
| [015](https://grcyber101.github.io/bloodzone/?dev=players&review=core#015) | OVERKILL | 5 · 8/2/3/20 | Enrage +2 | Bet the whole opening on ten damage once wounded. An early Freeze can strand the solo star. |

## Evidence and limits

The following tables, recommendations and reproduction commands describe the earlier AI policy and the comparison against `91d9080`. In this section **live** refers to that earlier catalogue. For current AI results see [AI Coaches](../docs/AI_COACHES.md).

**Standards.** Seven runs of 512 AI matches, including the historical control, reused four equal-skill bands and swapped seats and initiative. Each drafted copy got four opportunities to deploy. The fraction counts deployed copies across those opportunities. First KO counts matches with a knockout on the first turn. Changing stats can change draft choices. These are repeated simulations, not independent human games.

| Mix and roster | Captain deployed | Berserker deployed | First KO | First mover wins |
|---|---:|---:|---:|---:|
| original original | 64/648 | 45/612 | 321 | 296 |
| single skills · now live | 74/688 | 59/672 | 274 | 274 |
| single rook · 2 Actions, 2/3/2/10 | 153/364 | 93/732 | 275 | 262 |
| single feedback · 2 Actions, 3/3/1/14 | 87/660 | 372/924 | 292 | 267 |
| single drummer · Movement 4 | 85/656 | 72/976 | 272 | 260 |
| single heavy · Attack 5 | 46/628 | 105/936 | 274 | 267 |
| single duet · Rook and Attack 5 | 168/364 | 104/956 | 274 | 259 |

**Try Rook first.** Live Captain costs 3 at 3/3/3/14. The cheaper version was drafted less but deployed much more often. Feedback’s movement trial attracted more picks yet a smaller fraction of deployed copies. The cheaper drummer saw much more play, but would put another melee fighter at Bront’s price. Try 5 Attack at the existing price of 3 first. This gives the drummer a clean eight-damage threshold when hurt. Watch the opening alongside Rook. The AI gives no direct draft bonus to the three newly active abilities.

**Elite signing.** 2,304 games across 18 comparisons. Four AI styles each supplied a nine-card roster in each group. The first group excluded Runner and Sniper from those nine. The second excluded Ma and Bell-9. Add the signing and play eight franchises four ways. These are **team wins** and include games where the signing never played.

| Signing | Deployed / 256 | Team wins / 256 |
|---|---:|---:|
| VIPER, live → 5 Defence | 256 → 256 | 128 → 122 |
| WIDOWMAKER, live → 7 Defence | 256 → 256 | 136 → 128 |
| SHOWTIME | 255 | 154 |
| DEADLOCK | 39 | 105 |
| OVERKILL | 8 | 95 |

The two Defence proposals preserve the stars’ signature reach while giving the corresponding Standards a survival advantage. Keep an eye on SHOWTIME as a first signing. The AI never opened with DEADLOCK or OVERKILL here. Engine checks verified both five-Action setups, Kip’s protection and OVERKILL’s 8 → 10 Attack. Try them deliberately against human opponents before drawing balance conclusions.

Reproduce with `node scripts/core-set-trials.mjs single duet 128` (substitute the first two arguments from the table) and `node scripts/core-elite-trials.mjs`. The additional first-group controls are Runner, Sniper, a melee VIPER and Range 5 WIDOWMAKER. Use `node scripts/check-player-study.cjs` for the gallery, paired prints, touch, keyboard and storage checks. See the [rehearsal setup](CORE_SET_TRIALS.md#reproduce) for browser prerequisites.
