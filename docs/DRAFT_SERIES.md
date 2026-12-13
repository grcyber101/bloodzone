# BLOODZONE Draft Series

**Qualifying** includes the initial draft and subsequent matches. Choose **Draft New Team** to begin or **Continue Draft** to resume. It is free PvE with unlimited attempts and one active series per local Coach. The tenth pick starts the series and locks the ten cards in order. Teams remain unnamed through the series. Ten victories earn professional registration. Three defeats disband the team. Draws are recorded without affecting either threshold. Voluntary disbandment records no defeat and awards nothing.

## Lifecycle

[Draft Series](../src/engine/draftSeries.ts) owns the lifecycle and validates the draft, locked roster, timestamps, counters, match identities and ordered history. Draft picks use the Team Draft engine. There is no roster-edit transition. A qualified roster remains in the overview, and a disbanded record remains until the Coach starts a new draft.

`prepareSeriesMatch` creates one pending fixture with its own ID and an AI opponent drafted using the Coach's current victory band. Coaches keep the same complete roster for every match. `createSeriesBattle` creates a fresh battle with the Coach as Cyan, the opponent as Magenta and no effects from a previous fixture. `recordSeriesResult` accepts a completed battle's result only for the matching pending fixture. It clears that fixture, appends exactly one history entry and checks the qualification and defeat thresholds. A replayed result cannot advance the record.

## Foundations First and first professional signing

New drafts carry `rules: "foundations"` on the draft state. The [offer table](CORE_SET.md#team-draft-engine) applies to the Coach and each Qualifying opponent. An absent rules marker means legacy, including partially drafted saves, locked rosters and existing qualifications. Opponent history and prepared fixtures validate against the same format. Registered teams reconstruct that format from the immutable first founding pick (Elite for legacy, Standard for Foundations First), never the edited roster.

A qualified Foundations draft is the durable entitlement to one signing. Registration atomically retires that draft, establishes its team and adds the team's four distinct Elite choices to `signings`. No choice is shown before this write succeeds. The list allows separate claims for multiple teams. **My Teams → Claim Elite** reopens the stored offer. Inspect a card, then use **Sign** to confirm. A single guarded save removes that offer and credits one copy in My Collection, leaving both rosters unchanged. Failed writes allow retry. Repeated callbacks require the same pending entry and stale saves reload the current envelope. Browser storage still cannot serialise truly concurrent tab writes.

Versions 1–7 start with no pending offers and retain their original awards. The next successful write upgrades the envelope. Version 7 reward receipts, existing pack and collection counts, teams and arena checkpoints remain intact. Registration of an older qualification grants no bonus Elite.

## Local persistence

[The storage adapter](../src/ui/draft/draftSeriesStorage.ts) uses one browser-local key, `bloodzone.draft-series`, with a version 8 envelope. [The Draft Night session](../src/ui/draft/draftNightSession.ts) writes the entire record after generating the initial offer, each card pick, opening or updating a fixture, a recorded result, voluntary disbandment or registration changes. The tenth pick and roster lock are one save. The tenth win saves qualification and all ten [owned cards](CARD_COLLECTION.md) together. Timestamps are integer UTC milliseconds. The exact current offer is restored without drawing replacement cards.

Corrupt series records require explicit replacement. An incompatible version is kept for a compatible build. Draft picks can still be kept in memory if storage is unavailable. Arena transitions require a successful write before advancement. A failed write pauses the transition with **Retry save** and **Main Menu** controls. The adapter checks for a changed save before writing and reloads the newer record on conflict. The single local slot is for one Coach on one browser profile. It does not synchronise across devices or provide atomic multi-tab locking.

## Arena hand-off and recovery

**Next Match** prepares and saves a fresh battle using the locked roster and the opponent drafted for the current victory band. The pre-match graphic shows the match number and current record. **Enter Arena** opens the battle immediately. **Resume Match** bypasses the graphic and reuses the same opponent and [validated battle checkpoint](../src/engine/seriesBattle.ts), including if the Coach left during the graphic. Versions 1–6 migrate on the next write, with version 2 and 3 checkpoints and results intact. A fixture prepared in version 1 starts once with its original opponent. A pending fixture saved with a missing, mismatched or invalid checkpoint shows a recovery notice and remains blocked. The Coach can leave it in place or voluntarily disband the series.

The arena checkpoints resolved human commands, whole AI turns and the opening reveal before playback starts. It keeps gestures, animation frames and unconfirmed tactical plans in memory. The engine selects the first Coach at reveal, and the checkpoint preserves that choice. Reloading during playback opens the committed board. An AI turn runs again only if the restored checkpoint still requires one. Each write checks the series and match IDs and the expected prior board. New matches use 7×7. Existing 8×12 checkpoints keep their original geometry until the match ends.

Completion atomically records the outcome, clears the arena checkpoint and saves the result's history ID. **Qualifying Result** leaves the live arena for the same receipt view that a reload opens. That view highlights the latest victory or defeat lamp and keeps the receipt until **Continue** or successful professional registration. Draws have their own tally. **Qualified!** offers a special, skippable studio segment and **Register Team**. The elimination result precedes the option to start a new draft. Studio segments and entrance animations are temporary presentation state.

## Professional teams

[The professional team model](../src/engine/professionalTeam.ts) validates the qualified series and copies the locked roster, founding record and full match history into immutable founding data. The [active roster can be edited](PROFESSIONAL_TEAMS.md). Each record has a unique ID, founding series ID, registration timestamp, name, two palette colours and an emblem ID. Names are 2–24 characters after trimming. Colours must be distinct. Emblems are original monochrome SVG insignia recoloured by the selected palette. Team names can repeat across independently qualified franchises.

Registration progress belongs to one qualifying series and saves as the Coach edits their identity. A failed write keeps the form available to retry. Final confirmation appends the team and retires the qualifying series, receipt and registration draft in one local write. Stale writes check the stored envelope, and a founding series can establish only one team. The main menu gallery reads the saved teams. Starting or disbanding a later Draft Series preserves them.
