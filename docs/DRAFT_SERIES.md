# BLOODZONE Draft Series

**Qualifying** includes the initial draft and subsequent matches. Choose **Draft New Team** to begin or resume with **Continue Draft** through roster review and **Continue Qualifying** through the matches, then **Continue Registration**. It is free PvE with unlimited attempts and one active series per local Coach. The tenth pick starts the series and locks the ten cards in order. Teams remain unnamed through the series. Ten victories earn professional registration. Three defeats disband the team. Draws are recorded without affecting either threshold. Voluntary disbandment records no defeat and awards nothing.

## Lifecycle

[Draft Series](../src/engine/draftSeries.ts) owns the lifecycle and validates the draft, locked roster, timestamps, counters, match identities and ordered history. Draft picks use the Team Draft engine. There is no roster-edit transition. A qualified roster remains in the overview, and voluntary disbandment leaves a record until the next draft. Defeat three retains the roster only for final review.

`prepareSeriesMatch` creates one pending fixture with its own ID and an AI opponent drafted using the Coach's current victory band. Coaches keep the same complete roster for every match. `createSeriesBattle` creates a fresh battle with the Coach as Cyan, the opponent as Magenta and no effects from a previous fixture. `recordSeriesResult` accepts a completed battle's result only for the matching pending fixture. It clears that fixture, appends exactly one history entry and checks the qualification and defeat thresholds. A replayed result cannot advance the record.

## Foundations First and first professional signing

New drafts carry `rules: "foundations"` on the draft state. The [offer table](CORE_SET.md#team-draft-engine) applies to the Coach and each Qualifying opponent. An absent rules marker means legacy, including partially drafted saves, locked rosters and existing qualifications. Opponent history and prepared fixtures validate against the same format. Registered teams reconstruct that format from the immutable first founding pick (Elite for legacy, Standard for Foundations First), never the edited roster.

[TP.1](TEAM_PROGRESSION.md) saves a mandatory four-Elite opportunity at qualification. The original ten remain founding history. Replace one position before registration. Older two-Elite campaigns keep their original roster.

## Local persistence

[The storage adapter](../src/ui/draft/draftSeriesStorage.ts) uses one browser-local key, `bloodzone.draft-series`, with a version 9 envelope. [The Draft Night session](../src/ui/draft/draftNightSession.ts) writes the entire record after generating the initial offer, each card pick, opening or updating a fixture, a recorded result, voluntary disbandment or registration changes. The tenth pick, roster lock and optional `pendingReview: true` marker are one save. Draft Complete displays the same ordered picks, including duplicates. Menu and refresh retain that review. Begin Qualifying clears the marker through a conflict-checked durable write before Road opens. Match preparation stays separate. Older saves without the marker bypass review, even at zero matches. A prepared opponent or any match history always takes precedence. The tenth win saves qualification and the new Elite offers together. Timestamps are integer UTC milliseconds. The exact current offer is restored without drawing replacement cards.

Corrupt series records require explicit replacement. An incompatible version is kept for a compatible build. Draft picks can still be kept in memory if storage is unavailable. Arena transitions require a successful write before advancement. A failed write pauses the transition with **Retry save** and **Main Menu** controls. The adapter checks for a changed save before writing and reloads the newer record on conflict. The single local slot is for one Coach on one browser profile. It does not synchronise across devices or provide atomic multi-tab locking.

## Arena hand-off and recovery

**Next Match** prepares and saves a fresh battle using the locked roster and the opponent drafted for the current victory band. A successful save opens the battlefield directly. **Resume Match** reuses the same opponent and [validated battle checkpoint](../src/engine/seriesBattle.ts), including if the Coach left while the arena was loading. Versions 1–6 migrate on the next write, with version 2 and 3 checkpoints and results intact. A fixture prepared in version 1 starts once with its original opponent. A pending fixture saved with a missing, mismatched or invalid checkpoint shows a recovery notice and remains blocked. The Coach can leave it in place or voluntarily disband the series.

The arena checkpoints resolved human commands, whole AI turns and the opening reveal before playback starts. It keeps gestures, animation frames and unconfirmed tactical plans in memory. The engine selects the first Coach at reveal, and the checkpoint preserves that choice. Reloading during playback opens the committed board. An AI turn runs again only if the restored checkpoint still requires one. Each write checks the series and match IDs and the expected prior board. New matches use 7×7. Existing 8×12 checkpoints keep their original geometry until the match ends.

Completion atomically records the outcome, clears the arena checkpoint and saves the result's history ID. **Qualifying Result** leaves the live arena for the same receipt view that a reload opens. Ordinary results retain **Continue** and the latest lamp. Draws have their own tally. The elimination receipt offers one final roster review.

**Qualified!** uses the same stadium. The tenth victory write also sets an optional `pendingCelebration` flag. Only a qualified record with its final receipt and no registration draft can restore the flag. At the first visible presentation a conflict-checked write clears just this flag before playback. A failed write leaves the show pending and displays the settled record. Reduced motion goes straight to the settled state. Old saves without the flag stay settled. Leaving during playback never changes the receipt or roster. **Register this team!** acknowledges any remaining receipt durably before opening or resuming registration. A failed acknowledgement keeps the Coach on the stadium screen for retry.

The qualified stadium retains **Disband Team → Really Disband? → Confirm**. The final press retires the campaign, any unfinished registration and its receipt in one durable write. Release the slot and discard any pending signing. Other teams are unaffected. Declining registration creates no team or new Elite signing. The one-time fanfare is separate from continuous fireworks, which pause offscreen and stop with reduced motion.

See [Universal Trade Experience](TEAM_PROGRESSION.md) for the live studio hand-off, signing and review checkpoints.

## Professional teams

[The professional team model](../src/engine/professionalTeam.ts) validates the qualified series and copies the locked roster, founding record and full match history into immutable founding data. The [active roster evolves through trades](TEAM_PROGRESSION.md). Each record has a unique ID, founding series ID, registration timestamp, name, two palette colours and a [permanent custom emblem](TEAM_PROGRESSION.md). Names take 1–20 printable Unicode code points after trimming. Colours must be distinct. Previously registered teams retain their original names, SVGs and palette. Team names can repeat across independently qualified franchises.

Registration progress belongs to one qualifying series and saves as the Coach edits their identity. A failed write keeps the form available to retry. Final confirmation appends the team and retires the qualifying series, receipt and registration draft in one local write. Stale writes check the stored envelope, and a founding series can establish only one team. The main menu gallery reads the saved teams. Starting or disbanding a later Draft Series preserves them.

## Elimination

CA.7F.5 releases the slot and saves the final result ID with the disbanded series in one write. Its original roster supplies the stadium hand. The optional v9 `pendingElimination` flag is read only with the matching defeat receipt. The first visible stadium clears it durably before starting the 2.64-second sting. A failed write leaves the cue pending. Older receipts and repeat visits show the settled record. Reduced motion keeps the title and lighting still. Mute suppresses the sting.

Continue clears the receipt and series before entering the farewell. Menu dismisses directly. A failed acknowledgement keeps the receipt available for retry. With studio broadcasts off, Continue returns to Menu. The farewell holds no progression state. Skip, Menu, refresh or the automatic finale end it without replaying a result or spending a slot.

**Max** “Well, Coach... that's three defeats. And in BLOODZONE, three strikes means you're OUT!”

**Nikki** “Look on the bright side, Max. Some of them are still alive.”

**Max** “That's show business, baby! But there's always room for another team in the BLOODZONE.”

**Nikki** “Better luck next time, Coach. We'll be watching.”

**NEXT VICTIM, PLEASE!**

In [Progression Lab](https://grcyber101.github.io/bloodzone/?dev=progression) select **Third defeat** to exercise the real match checkpoint and terminal write in memory with a staged final loss. **Eliminated!** fixtures cover the full stadium, interrupted presentation and two existing teams. **Studio · elimination farewell** opens the performance independently. Direct links with `&fixture=thirdDefeat`, `eliminated`, `interruptedElimination`, `eliminatedWithTeams` or `farewell` preselect the fixture and still require confirmation. Run `node scripts/check-elimination.cjs` with local Vite and Playwright Core for the isolated browser checks.
