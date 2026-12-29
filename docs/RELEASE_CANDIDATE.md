# Single-player v1.0 candidate

Mandate in [Finish the game](../BLOODZONE-Finish-the-Game.md) replaces intermediate approvals only. Owner closed CA.7E.2 at 3a07175. Main 5b26ab9, Node 24.12, npm ci, 575 tests and production build passed. Preserve all saves. Evidence outside Git in Desktop/BLOODZONE-RC.

## Implementation

The Pixi scene now lifts cards along actual steps (96 ms), winds up melee and recoils ranged attacks (235 ms + 225 ms damage), drops reinforcements and clears KOs (555 ms). Private planning remains silent to the opponent. The existing Shout lettering, rim lighting, spectator groups and a dismissible reveal frame the final committed receipt. Reused the gesture-unlocked MatchAudio bus for original FM pit and quieter team arrangements, steel impacts and distinct outcomes. First pick and first Qualifying match prompts supplement How to Play. The normal fresh browser journey reached a live AI loss and acknowledged a restored receipt. Fixed a trade remount when the locker reloaded the changed roster. The trade view now owns readiness until the Coach returns to the room.

## Balance record

Run `node scripts/rc-balance.mjs PATH` with an existing empty output directory outside Git. Use the pre-tuning roster file at 07cd7ed for paired comparisons. No service or game saves involved. Before tuning, ran the CLI help and the requested 48-match core and series samples, plus 48 each for styles, drafting and tactics at 7781. Exploratory runs compared single substitutions. The table uses 24 matches per franchise per seed, mirrored in four-game blocks, standard 7×7, 60 team-turn limit. Opponents use fixed tier midpoint tactical intelligence (25/50/80), random style and listed order against a 55/55 drafted side. Live assignments instead roll within bands and shuffle their roster.

| Franchise | Before wins /48 | After /48 | Fresh /24 | Decision |
|---|---:|---:|---:|---|
| Bad Company |40|40|22|Keep melee rush. Strong for its tier.|
| Meat Market |35|30|14|One Runner to Gambit for lane control.|
| Orion Comets |48|25|19|Medic replaces SHOWTIME. Keep the mobile pair, remove the opening boost.|
| Public Enemy |24|24|10|Keep double Freeze control.|
| Cinder City Kings |42|42|21|Keep coordinated support.|
| Heavy Industry |11|32|20|Gunner replaces Energy Shield. Add affordable fire before heavies arrive.|
| Neon Saints |26|26|18|Keep long-range pressure.|
| Iron Borough |25|25|12|Keep defensive cover.|
| Dead Air |38|38|22|Keep disruption.|
| Vesper Vipers |47|36|23|Berserker replaces SHOWTIME. Preserve VIPER and reduce early ranged pressure.|
| The Congregation |33|33|20|Keep heavy core and Rally.|
| The Last Colony |36|36|22|Keep mixed ranges.|

Paired seeds 7781 and 39143, fresh seed 84217. Post-tuning franchise wins by tier were 178, 196 and 230 per 288. These measure this specific AI benchmark. Individual opponents overlap. No edits to existing opponents, card IDs, costs, effects, economy or AI decision rules. The trial changes target roster composition because cheap bodies deploy early and expensive reinforcements compete with cheap buffs. The existing AI evaluates private plans through openingView, considers finishing shots before spending and can reserve for recruits. No justification for changing private information, income or initiative.

Across three 192-match mirrored Core samples (576 total), first mover won 360 (62.5%), blue seat 284 (49.3%). Mean length 12.83 team turns, seed medians 11, 11, 10. Across 720 series matches, 7 of 101 completed runs qualified (6.9%), 94 eliminated, three unfinished at the sample boundary. No engine draws or simulation timeouts across these or the 864 tuned franchise matches. The qualification rate and initiative advantage deserve human review. Qualification is deliberately demanding. These outcomes cannot establish human enjoyment or imply every matchup is even.

### Card use

AI plays / roster copies across both sides of those 864 franchise matches. Copies include cards never funded or needed before the match ended. The first three picks and normal recruitment exclude Elites. High counts are correlated with affordability, not causal win estimates.

Runner 982/1032 · Rogue 1315/1320 · Gunner 1405/1536 · Brawler 880/1464 · Sniper 463/648 · Juggernaut 109/1080 · Bodyguard 151/456 · Captain 69/504 · Berserker 57/696 · Enforcer 38/1032 · VIPER 144/144 · SHOWTIME 72/72 · WIDOWMAKER 216/216 · DEADLOCK 74/216 · OVERKILL 17/144 · Blast Wall 77/408 · Gambit 51/312 · Armour 719/720 · Firepower 852/888 · Energy Shield 418/432 · Medkit 552/576 · Cryo Blast 349/624 · Spook 1199/1656 · Medic 424/648 · Bunker 113/456.
