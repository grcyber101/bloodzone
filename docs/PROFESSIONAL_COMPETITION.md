# Professional competition · CA.7G.4

Owner accepted G.4A at `85c34f67fabf644535d5dcfca171d3a1ac09f84d` with all eight checks passed. Owner accepted [G.4B.1](../design/FRANCHISES.md) with 8/8 checks at `75a27e0f53e9c3d995853c1fe487d24b131b4830`. Owner accepted G.4B.2 at `5f888e013dcde48ad2d0cdeb06ae520628ab6426` with all eight checks passed. The owner rejected the G.4C.1 composition at `ce872b594d9233f745b6ccb4853ad6de05e757fd` and approved the G.4C.1R Competition Carousel direction. Owner accepted G.4C.1R at `10dfc3e3dd0a2ee7d2629e2751d37af16735f513` with all eight checks passed. [G.4C.2 Collision](#matchup-broadcast-lab) was accepted by the owner at `6c3666bc41df2615732e3ab5bd55faab74d47c4b` with all eight checks passed. Owner accepted G.4C.3 live integration at `73f7c73f4d8e14955304bf769287631986aa1bd2` with 8/8 checks passed. All preceding professional competition milestones are accepted. [G.4D Integrated Professional Competition Playtest](PROFESSIONAL_REVIEW.md) was accepted by the owner at `86263b238d6e85aa89d9881c564a527713c7c1ba` with 8/8 checks passed. Professional Competition is complete. The owner accepted CA.7J.5 and completed CA.7J with the [independent verification limits](INTEGRATED_REVIEW.md) retained.

## Singleplayer

- Scrim automatically draws a practice opponent from the full field. Free and unlimited. No inventory or professional record impact, even when abandoned.
- Skirmish automatically draws from the matching tier. One, two or three unopened Core Trade Packs select tier 1, 2 or 3. Victory pays two, four or six gross. A draw returns the stake. Loss pays nothing. Abandoning records a defeat and forfeits the stake. No automatic competitive replay.
- [Competition rules](../src/engine/competition.ts) use the normal match factory and current roster. Scrim draws uniformly from all twelve founding franchises. Skirmish draws uniformly from the four matching its stake. Tiers 1–3 use the existing Easy, Normal and Hard profile bands. The approved philosophies remain design guidance. Multiplayer remains reserved. No production franchise designs or AI evolution here.

## G.4B.2 · Opponent snapshot

The [provisional roster register](../design/FRANCHISES.md#G4B2--provisional-roster-register) is separate from permanent identities. All ten cards start in hand. Each new AI lineup passes Core Set validation and is shuffled once before setup. Detailed roster construction and balancing are deferred to Stage 3 or later.

Coach v10 keeps its transaction boundaries. New contests include a franchise snapshot with permanent ID, name, Coach, logo layers, colours, original tier and design notes alongside the ordered opponent roster, sampled AI profile and battle. Resume checks the permanent ID, snapshot structure, saved difficulty band, legal roster and checkpoint. It never substitutes today's name, colours, tier, cards or AI. Retain permanent IDs and supported component IDs across catalogue revisions. Older G.4A fixture IDs without a franchise snapshot retain the previous two-Elite draft validation, saved opposition and settlement path.

The existing Match Header receives the saved identity. Its compact typography can split long words across lines. The tactical bars retain side colours. Legacy fixtures have no fictional identity and retain the AI fallback. Match Results remain unchanged.

[Competition fixtures](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1) accept an optional opponent query parameter containing a permanent ID. Only isolated playtest mode honours it, and only for eligible new draws. A mismatched tier uses the ordinary random pool. Remove the fixture parameter when resuming. See the roster register for all twelve links and the owner checklist.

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

## G.4A diagnostic reference

Open [competition diagnostics](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=competition&sponsor=1). Choose Load fixture and Replace development save. This replaces only the isolated development state. Reload without the fixture parameter to resume. The sponsor flag keeps daily checks enabled in diagnostics after refresh. Other visual fixtures keep their authored counts by default.

- [ ] Open each team from the Main Menu. The three Locker Rooms show 3, 1 and 3 packs after the empty second club receives sponsorship. Reopening adds nothing.
- [ ] Enter Locker Room → Compete. Check the second club can stake only one pack. Play a free Scrim and check the record and inventory.
- [ ] Wager three with the first club. Leave and reload. Check zero unopened, the same opponent ID and stake, and locked roster. Resume or confirm abandonment and verify a defeat.
- [ ] Check a win, draw and loss against the payout table above. Reopen each result and confirm the other clubs remain unchanged.
- [ ] Register a team, open its starting pack and return to the menu. Check no second same-day grant. Check an unresolved offer survives.
- [ ] Load the suspended Locker Room fixture and verify unwagered recovery. Check a suspension prevents new wagers.

Automated coverage includes all stake/outcome pairs, duplicate callbacks, failed writes, legacy recovery, migration, daily checks and roster locks. Mobile Chromium checks exercised isolated wagering, reload, forfeiture, Scrim, sponsorship and Locker Room navigation. Device clock enforcement, simultaneous writes and final competition visuals remain outside this gate.

## Competition Selection

CA.7G.4C.1R starts on SCRIM — Practice Match. Swipe, use the side arrows or press Left or Right to switch to SKIRMISH — Gamble Trade Packs. Modes never rotate automatically. Switching clears the stake and disarms confirmation. Selection and confirmation are local to the current team and inventory. The competition transaction validates and saves before Collision begins. Suspensions and results retain priority.

The [Scrim ensemble](../design/references/ca7/scrim-master.png) and [Skirmish confrontation](../design/references/ca7/skirmish-master.png) are the approved masters. The production WebPs are text-free illustrated edits with reconstructed sky, armour and stadium detail. Scrim puts live type below the group and Skirmish above the rivals. The shared side arrows and bottom action keep their positions. Both 1024 × 1536 plates load through scene prediction and readiness together (1.27 MiB total compressed, approximately 12 MiB decoded RGBA). Only the active poster is visible at rest. Reduced motion skips the crossfade and type entrance.

Local verification passed 525 automated tests and the production build. Edge mobile emulation covered 320 × 568, 360 × 640, 390 × 844 and 430 × 932 with normal and reduced motion across the set. The competition and Locker Room checks exercised gesture safety, keyboard navigation, stakes, confirmation cancellation, Back and suspended recovery. Physical-device review is pending.

### Owner checklist

G.4C.1R accepted, 8/8.

[0 packs](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=compete0) · [1 pack](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=compete1) · [2 packs](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=compete2) · [3 packs](https://grcyber101.github.io/bloodzone/?dev=progression&fixture=compete3)

Choose Load fixture then Replace development save. Only the isolated development save is replaced.

- [x] Compare both posters with the ensemble and confrontation masters on short and tall screens. Check swipe, arrows, keyboard, mode changes and stable action placement.
- [x] Back returns to the correct Locker Room. Re-enter with no stake selected.
- [x] Multiplayer stays locked. Play Scrim starts free practice immediately, including at zero packs.
- [x] Check inventory, affordability and gross victory returns for all three stakes.
- [x] Arm a wager. Change stake, tap outside, press Escape or go Back. Check no pack was spent.
- [x] Confirm the displayed quantity deliberately. Check one deduction and automatic arena entry.
- [x] Reload without replacing the fixture. Check the same opponent and stake, then settle or abandon once.
- [x] Check keyboard focus, touch targets, reduced motion and unchanged production progress.

Run `node scripts/check-compete.cjs` with Playwright Core and Chromium. Set BASE to target a deployment and EVIDENCE to save screenshots outside Git.

## Matchup Broadcast Lab

Open [Collision](https://grcyber101.github.io/bloodzone/?dev=matchup). Scroll below the frame on portrait devices for controls. The opening still is Heavy Industry versus Neon Saints with two packs committed in the graphic only. Choose either franchise, swap, select a mode and stake, or try a test pairing. Test identities and the legacy crest are local examples. Replay returns to the frame. Tap anywhere in the broadcast or press Escape, Space or Enter to skip. Static cancels playback. Neither exit creates a match.

The lazy Lab supplies two TeamIdentity values with Coach names and a stake to MatchupBroadcast. Zero means Scrim. The shared scene gate prepares the wordmark, neutral studio arena view, stadium structures, franchise ink, draft burst and arena VS. The two territories use separate colour matrices. Custom marks use the existing bounded emblem renderer at 640 px with ink fitting. The legacy renderer remains available. Lettering fits the available width and height. No per-pair poster or perpetual animation is needed.

Replay starts only after both logos are painted. A foreground clock samples the wipes, identities and impact together. The original three-second synth-brass and drum cue follows the same timing constants, using the existing broadcast master/effects levels and mute preference. Reduced motion holds the finished art. Hiding the page pauses playback. Ending, skipping or replacing a take releases its animations and audio context. Natural completion and skip each report at most once. Snapshot wiring, live commitment, automatic arena handoff and resume bypass belong exclusively to G.4C.3.

The owner approved the refined Concept A master. Its source file was unavailable for archival and visual comparison. The owner subsequently approved the implemented composition and playback, including the existing VS artwork.

Verification covered 528 passing automated tests, production build and Edge mobile emulation at 320 × 568, 360 × 640, 390 × 844 and 430 × 932. Run `node scripts/check-matchup.cjs` with Playwright Core and Chromium. BASE selects the deployment and EVIDENCE selects an external screenshot folder. Visibility was simulated. Hardware audio latency and physical-device performance remain unmeasured.

### Collision Lab owner checklist · G.4C.2 accepted 8/8

- [x] Review the implemented frame, including the stadium, diagonal split and VS.
- [x] Review all twelve marks, swap sides and try complex and custom marks.
- [x] Check similar colours, long names and international characters.
- [x] Check Scrim has no stake and each Skirmish quantity reads correctly.
- [x] Check the takeover, team entrances, musical impact and final hold.
- [x] Skip, replay, interrupt and return without lingering audio.
- [x] Check static, mute and reduced-motion modes in short and tall portrait.
- [x] Confirm the G.4C.2 build still enters the arena directly and the Lab leaves saves untouched.

## CA.7G.4C.3 · Live Collision

Locker Room → Competition Carousel → durable commitment → Collision → Live Arena. Only a successful new entry can arm the presentation. The existing transaction assigns the opponent and saves the match and any deduction together. A failed write stays in recovery. Match entry resolves the permanent home team by saved ID and takes the visiting name, Coach and logo directly from the committed franchise snapshot. Both views share these identities. The save has no human name field, so both use “Coach”. The saved mode and stake determine the caption. No opponent lookup or second transaction occurs.

Selection warms the shared artwork and arena. The studio stadium is visible while custom marks paint. Playback waits for both marks and the artwork. The mounted arena remains hidden and inert with AI and sound paused. Tap, Escape, Enter, Space and the foreground clock share one handoff. The arena retains its normal standby and retry path if still preparing. A presentation failure releases the same match. Foreground safeguards bound preparation to eight seconds and stalled playback to four. No presentation phase is saved. Reload, existing results, legacy checkpoints and suspended matches bypass Collision. Qualifying and the isolated Lab retain their own routes.

Verification used 532 automated tests, the production build and Edge mobile emulation at 320 × 568, 360 × 640, 390 × 844 and 430 × 932. Run scripts/check-compete.cjs and scripts/check-collision-entry.cjs with Playwright Core. The latter uses isolated development saves, simulated visibility and injected storage, artwork and animation failures. Set VIDEO to an external directory for a silent transition recording instead. Physical device timing and speaker output remain owner checks.

### G.4C.3 owner checks · accepted 8/8

- [x] Start Scrim at zero packs and check the stake-free introduction and automatic arena entry.
- [x] Try each Skirmish quantity and verify one deduction and the correct caption.
- [x] Compare both names, Coaches, logos and colours with the arena.
- [x] Check the wipe, sting, VS impact and uninterrupted handoff.
- [x] Skip immediately by touch and keyboard. Check the same match opens once.
- [x] Try mute, reduced motion and a background interruption.
- [x] Reload during Collision and resume directly with the same opponent and stake.
- [x] Check outstanding results, the standalone Lab and Qualifying retain their routes.

## Single-player candidate

See the [balance record](RELEASE_CANDIDATE.md) for four revised starting rosters. Previously committed opponents remain in the save. The in-arena finish reads settled competition data before the existing acknowledgement route. Ordinary trades retain their review step while changed locker artwork loads.
