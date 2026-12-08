# BLOODZONE Draft Series

Team Draft is free PvE with unlimited attempts and one active series per local Coach. The tenth pick starts the series and locks the ten cards in order. Teams remain unnamed. Ten victories qualify the roster for future professional registration. Three defeats disband the team. Draws are recorded without affecting either threshold. Voluntary disbandment records no defeat and awards nothing.

## Lifecycle

[Draft Series](../src/engine/draftSeries.ts) owns the lifecycle and validates the draft, locked roster, timestamps, counters, match identities and ordered history. Draft picks use the Team Draft engine. There is no roster-edit transition. A qualified roster remains in the overview, and a disbanded record remains until the Coach starts a new draft.

`prepareSeriesMatch` creates one pending fixture with its own ID and an AI opponent drafted using the Coach's current victory band. Coaches keep the same complete roster for every match. `createSeriesBattle` creates a fresh battle with the Coach as Cyan, the opponent as Magenta and no effects from a previous fixture. `recordSeriesResult` accepts a completed battle's result only for the matching pending fixture. It clears that fixture, appends exactly one history entry and checks the qualification and defeat thresholds. A replayed result cannot advance the record.

## Local persistence

[The storage adapter](../src/ui/draft/draftSeriesStorage.ts) uses one browser-local key, `bloodzone.draft-series`, with a version 1 envelope. [The Draft Night session](../src/ui/draft/draftNightSession.ts) writes the entire record after generating the initial offer, each card pick, fixture preparation, a recorded result or voluntary disbandment. The tenth pick and roster lock are one save. Timestamps are integer UTC milliseconds. The exact current offer is restored without drawing replacement cards.

Corrupt saves require explicit replacement. An incompatible version is kept for a compatible build. If storage is unavailable, the current tab keeps playing in memory, shows a notice and retries on re-entry. The adapter checks for a changed save before writing and reloads the newer record on conflict. The single local slot is for one Coach on one browser profile. It does not synchronise across devices or provide atomic multi-tab locking.

## Arena hand-off

Version 1 persists the series ID, pending match ID, opponent profile and roster. A pending fixture is prepared and has no arena snapshot. Phase 7.7D.2 must associate a versioned arena snapshot with both IDs, write progress at authoritative arena boundaries, and resolve the result and clear the snapshot with the same save. Resuming a started fixture must restore the snapshot instead of recreating either roster or restarting the fixture. When that schema is introduced, version 1 records can be migrated as drafts, overviews or prepared fixtures.

Team Draft on the main menu opens the existing Draft Night experience or the saved overview. The overview shows the record and inspectable roster. **Next Match** remains disabled while arena integration is pending. Pro Leagues remains disabled.
