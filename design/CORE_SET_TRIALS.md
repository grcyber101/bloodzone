# Core Set · abilities and draft review

**Owner decision following [a4b3f18](https://github.com/grcyber101/bloodzone/commit/a4b3f18fa60bb34e4ba5f529924c6e5980144ef0).** Keep the [25 cards](../docs/CORE_SET.md), adopt all three abilities at the stat prices below and replace the second blocker in fresh offers with a Special. The study tables retain their historical labels. “Live” in those tables refers to the previous baseline. “Recommended” with all three abilities is now in play. See the [individual proposals](PLAYER_REVIEW.md) for further price and identity decisions.

## Play the decision

Open a link below. Use **Menu** to reach the Lab controls, then **Live cards**, **Previous cards** or **Reset rehearsal** to replay the same position. On desktop the controls sit beside the pitch. No drafts, charges or saves are involved. Switching prints preserves the starting positions and deliberately staged conditions.

| Rehearsal | Decision |
|---|---|
| [Cover or Inspire?](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=wings) | Move the Sniper one step left, then shoot the centre opponent on the far row. The target survives on 1 Defence and your Sniper gets Cover. Reset and move right. Inspire turns the shot into a knockout, but the other marksman has a clear reply. Switch to Previous cards and the target survives either shot. |
| [Ensnare vs Shield](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=pin) | Shoot the shielded Brawler on D3. Shield absorbs the damage, the Brawler becomes Ensnared and Counter costs the Gunner 2 Defence. |
| [Beat Counter](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=finish) | Take the same shot against a wounded opponent. A lethal hit prevents retaliation. |
| [Retreat into Cover](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=retreat) | Shoot D3, then move the Spook two tiles to F6 beside the Bodyguard. Compare with Stay. |
| [Retreat while Ensnared](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=snared) | Take the same shot. The one-tile limit allows E6 but cuts off F6. |
| [Cover vs Cryo Blast](https://grcyber101.github.io/bloodzone/?dev=arena&tactic=cover) | The frozen Bodyguard still protects the Sniper. Shoot the guard at E3 or play Cryo Blast on the sheltered Sniper at D3. |

## Which abilities belong?

**Keep Cover.** It gives the Coach a reason to take a low-Attack Player and plan a formation. Keep it on Bodyguard and DEADLOCK. Cover providers cannot hide behind one another. A screen of steel can hide a guard, so check this case before increasing its strength. Keep Inspire, Rally, Shield and Enrage. Keep Freeze on Cryo Blast.

| Trial | Stat price | What it adds | Watch for |
|---|---|---|---|
| Gunner / Gill Brass · Ensnare | Defence 9 → 8 | Pin a fast opponent even through Shield. Two clean hits of four now finish Gill. | Too many turns spent unable to close the gap. The target can still attack. |
| Brawler / Bront · Counter 2 | Attack 5 → 4 | Make an opponent choose who breaks the Shield and who delivers the knockout. | A ranged attacker can be surprised by retaliation. Check the projected Defence. |
| Spook / Luma Lag · Retreat 2 | Range 4 → 3 and Defence 8 → 7 | Borrow a firing lane and escape before the reply. | Repeated retreats into Cover and the extra step after shooting. |

That makes eight innate families across 12 of 17 Players. Runner, Rogue, Sniper, Juggernaut and WIDOWMAKER stay simple. Hold Aftershock, Charge, Momentum and Fear for a separate decision. Keep the live cost curve for this ability trial.

## Distribution

Retain **12 Standard, 5 Elite, 3 Arena, 5 Special**. The first three picks still offer four Standards. Keep Elite signing and Trade Packs separate. In picks 4–10 change only the 10% draw that offers two solid blockers. Offer a second Special in its place. Preserve old saved offers if this is adopted.

| Standard / Arena / Special per offer | Live | Recommended trial | Fewer walls |
|---|---:|---:|---:|
| 2 / 1 / 1 | 50% | 50% | 50% |
| 3 / 1 / 0 | 15% | 15% | 5% |
| 3 / 0 / 1 | 15% | 15% | 25% |
| 1 / 1 / 2 | 10% | 20% | 20% |
| 1 / 2 / 1 | 10% | 0% | 0% |

| Exact opportunity over ten picks | Live | Recommended trial | Fewer walls | Add Power Station at live weights |
|---|---:|---:|---:|---:|
| At least one offer with two blockers | 52.2% | 0% | 0% | 30.2% |
| Expected blocker appearances | 6.65 | 5.95 | 5.25 | 4.99 |
| Expected Special appearances | 6.65 | 7.35 | 8.05 | 6.65 |
| Can draft a specific pair of Standards | 84.6% | 84.6% | 84.6% | 84.6% |
| Can draft Brawler and Energy Shield | 70.6% | 74.0% | 77.0% | 70.6% |
| Can draft Gunner, Bodyguard and Firepower | 64.1% | 67.3% | 70.0% | 64.1% |
| Can draft a specific Standard and a specific wall | 85.5% | 82.9% | 79.5% | 78.0% |
| New Elite offered in a pack with one Elite held | 54.4% | 54.4% | 54.4% | 52.7% |

The recommended mix eliminates the two-wall choice with the smallest change to access to a specific wall. The lighter mix shifts more offers to Specials even though Arena choices are already uncommon in AI rosters. The Station introduces a different decision, but leaves double-wall offers and dilutes packs. It was played just 28 times in 192 drafted copies, never during setup. Bots favour deploying a Player first, missing a strong Station-first opening. Keep 018–020 reserved.

## Match evidence

15 configurations × 512 games = **7,680 simulated games**. Fresh processes used the existing AI, 7×7 battlefield and normal income. Per configuration, four equal-skill bands (20, 50, 75, 95) each supplied 32 roster pairs played four ways, swapping seat and initiative. Each configuration reused those profile and offer seeds. Changing a card can change which cards are drafted. Repeated games share rosters and the AI draft scores the five existing ability families directly. These are descriptive comparisons, with no human pick data.

| Offer mix | Player changes | First-turn KO games | First mover wins | Mean team turns |
|---|---|---:|---:|---:|
| Live | Live | 321 | 296 | 12.91 |
| Live | Three trials | 274 | 273 | 13.87 |
| Recommended | Live | 324 | 299 | 12.67 |
| Recommended | Stat prices only | 290 | 255 | 13.29 |
| Recommended | Stat prices + Ensnare alone | 297 | 269 | 13.58 |
| Recommended | Stat prices + Counter alone | 266 | 261 | 13.22 |
| Recommended | Stat prices + Retreat alone | 294 | 253 | 13.51 |
| Recommended | Three trials | 274 | 274 | 13.79 |
| Recommended | Three trials + cheaper Captain | 275 | 262 | 14.50 |
| Recommended | Three trials + cheaper Berserker | 292 | 267 | 14.76 |
| Fewer walls | Live | 325 | 291 | 12.49 |
| Fewer walls | Three trials | 272 | 269 | 13.47 |
| Fewer walls | Three trials + cheaper Captain | 273 | 257 | 14.32 |
| Fewer walls | Three trials + cheaper Berserker | 290 | 257 | 14.57 |
| Power Station | Three trials | 274 | 265 | 13.42 |

No draws or 60-turn timeouts. With the recommended mix the stat changes account for much of the opening difference (324 → 290 → 274). Counter had the largest individual reduction against the same stat prices. Ensnare triggered in 390/512 games with all three, Counter in 264 and actual Retreat movement in 213. Check whether Ensnare becomes oppressive before granting it to anyone else.

The previous [mixed-profile study](CORE_SET_STUDY.md) and this equal-skill comparison differ on initiative. Keep the existing Action economy. Validate both seats with people. In separate simulations the first study’s cheaper Captain rose from 74/688 deployed copies to 153/364, and cheaper Berserker from 59/672 to 372/924. Test Captain first. Lowering both prices crowds the two-Action tier.

### Reproduce

Run with Node 24 from the repository root. The odds calculation counts legal ways to obtain cards on separate picks, allowing a Coach with full foresight. It counts each possible draft once. The match runner uses a disposable in-memory module graph. It never loads a Coach save. The Lab and simulations share the live catalogue and the [historical comparison](../src/ui/playtest/coreHistory.ts).

```sh
node scripts/core-draft-odds.mjs
node scripts/core-set-trials.mjs single skills 128
node scripts/check-core-rehearsals.cjs
```

Mix arguments are `original`, `single`, `lighter` and `station`. Player arguments are `original`, `stats`, `pin`, `counter`, `retreat`, `skills`, `rook`, `feedback`, `drummer`, `heavy` and `duet`. Use `original original` for the previous game and `single skills` for the current game. The final number is games per skill band. Browser checks use Playwright Core, `CHROME_PATH`, a running local Vite server or `BASE`, and optional `EVIDENCE`.
