# Professional competition · CA.7G.4A

Owner accepted G.4A at `85c34f67fabf644535d5dcfca171d3a1ac09f84d` with all eight checks passed. [G.4B.1](../design/FRANCHISES.md) is active for visual review only. The owner accepted CA.7J.5 and completed CA.7J with the [independent verification limits](INTEGRATED_REVIEW.md) retained. The existing Compete route uses Scrim in normal play. The final entry flow, notifications and opponent reveal await G.4C.

## Singleplayer

- Scrim automatically draws a practice opponent from the full field. Free and unlimited. No inventory or professional record impact, even when abandoned.
- Skirmish automatically draws from the matching tier. One, two or three unopened Core Trade Packs select tier 1, 2 or 3. Victory pays two, four or six gross. A draw returns the stake. Loss pays nothing. Abandoning records a defeat and forfeits the stake. No automatic competitive replay.
- [Competition rules](../src/engine/competition.ts) use the normal match factory and current roster. Four seeded temporary squads per tier use existing Easy, Normal and Hard intelligence bands with equal resources and standard rules. Each checkpoint stores the actual AI profile and roster. G.4B.1 records stable identities independently. G.4B.2 will attach provisional squads after approval. Multiplayer remains reserved. No production franchise designs or AI evolution here.

## Transaction boundaries

Coach v10 stores one optional competition alongside clubs. A single synchronous expected-value write replaces the Coach document for each transition.

1. Check the legacy slot, selected club, available inventory and absence of an outstanding match. Build the match before spending. Save the debit, match ID, owner, opponent ID, tier, stake, both squads, committed state and opening checkpoint together. Enter only on success.
2. Resume the stored assignment. Checkpoint only against the current ID and preceding battle, using the engine validator. Trade and disband stay locked for this owner, including pending results.
3. Persist terminal battle, settled state, gross payout and record together. Victories reuse the existing receipt ledger. Losses and draws update their counter and last match ID. A forfeit writes the loss and removes the active match together. A Scrim changes only its checkpoint.
4. Acknowledgement removes the settled match or replaces it with a free Scrim. It never pays again. If interrupted before a write, reload the preceding checkpoint. After a write, reload the committed match or settled result. On failure restore storage access and retry or reload. Stale writes require refreshing the save.

No new wager depends on a second localStorage write. v9 clubs, offers, rosters, partial records, receipts and archived resources migrate on write. Earlier migrations retain their original validators. Existing separate v1/v2 checkpoints block new entry and resume unwagered. A previously completed eligible v2 victory can finish its old award once. An unfinished legacy match completed now records its result without advancing the historical three-win counter. A legacy result acknowledged before a failed new entry stays acknowledged.

## Daily Sponsorship

Each registered club stores the last evaluated UTC day (Unix milliseconds divided by 86,400,000 and rounded down). Registration grants one Core pack and stamps that day atomically. On visible main-menu entry or return, evaluate every registered club independently. Stamp even if inventory is nonempty or a stake is committed. Grant one only if empty and without an unresolved stake. Existing offers remain untouched. Never backfill missed days or roll the marker backwards.

Storage is device and browser local. Clearing data, changing the clock or editing saves can defeat these controls. Advancing the clock can also delay later grants. Expected-value checks catch stale snapshots but cannot lock concurrent tabs. Use one tab. There is no cross-device sync or server authority.

## Owner checklist

Open [competition diagnostics](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1). Choose Load fixture and Replace development save. This replaces only the isolated development state. Reload without the fixture parameter to resume. The sponsor flag keeps daily checks enabled in diagnostics after refresh. Other visual fixtures keep their authored counts by default.

- [ ] My Teams shows three clubs with 3, 1 and 3 packs after the empty second club receives sponsorship. Reopening adds nothing.
- [ ] Enter Locker Room → Compete. Check the second club can stake only one pack. Play a free Scrim and check the record and inventory.
- [ ] Wager three with the first club. Leave and reload. Check zero unopened, the same opponent ID and stake, and locked roster. Resume or confirm abandonment and verify a defeat.
- [ ] Check a win, draw and loss against the payout table above. Reopen each result and confirm the other clubs remain unchanged.
- [ ] Register a team, open its starting pack and return to the menu. Check no second same-day grant. Check an unresolved offer survives.
- [ ] Load the suspended Locker Room fixture and verify unwagered recovery. Check normal Compete hides diagnostic wagers.

Automated coverage includes all stake/outcome pairs, duplicate callbacks, failed writes, legacy recovery, migration, daily checks and roster locks. Mobile Chromium checks exercised isolated wagering, reload, forfeiture, Scrim, sponsorship and Locker Room navigation. Device clock enforcement, simultaneous writes and final competition visuals remain outside this gate.
