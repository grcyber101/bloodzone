# FC.7 functional audit

## Navigation and onboarding

Reviewed the main menu, Draft Night, Draft Series, Live Arena, match results, qualification, registration, gallery, editor, Exhibition, Collection, Packs, help, settings and save recovery.

- Help and Settings were reachable only through a match. Both now have main-menu entries. The shared rules guide covers the arena, controls, Core Set abilities and progression. Settings use the same audio, haptic and playback preferences in both places.
- The main menu now identifies the starting route and shows relevant draft, series, match, result, pack and team state. Its controls remain reachable by scrolling on short screens. Draft Night's existing skippable introduction explains the temporary roster, qualification award and Exhibition unlock.
- Collection links to Professional Teams, and the gallery opens Exhibition with the chosen team. Existing match and result slots take priority. Registration still opens the new team, pack results still link to Collection, and roster editing retains its discard confirmation.
- An unreadable or missing Coach save could hide an existing Exhibition result behind the unlock. The saved Exhibition remains accessible, with explicit recovery and its existing reward receipt checks intact. An unrecoverable Draft Series arena now explains the consequences of voluntary disbandment.
- The broadcast cut completes if an animation event is missed. A held Draft Night card clears on interrupted gestures, and arena AI and playback timers pause while the document is hidden. Leaving the arena unmounts its renderer and audio.

## Persistence and recovery

The Coach and Exhibition saves retain their existing versions and storage keys. Gameplay checkpoints and receipts remain authoritative. A pending Exhibition reward can be retried, and a failed pack write leaves the original inventory intact. Draft Series, Exhibition and pack receipts retain their existing acknowledgement paths. The screen header can return to the menu while retaining an unresolved receipt.

Production and progression fixtures use separate storage keys. Main-menu context refreshes on relevant storage events and on return to the visible tab. Saves remain browser- and origin-local. Storage restrictions, browser data deletion and private-mode eviction can make them unavailable. Stale writes are checked, but browser storage offers no cross-tab transaction or locking guarantee. Use one active gameplay tab. A corrupt arena checkpoint cannot be reconstructed. An incompatible Coach save requires a compatible build.

## Verification

- Automated tests cover navigation context, current guide content, save migration and conflicts, qualification and elimination, exactly-once receipts and awards, checkpoint restoration, ownership and roster validation.
- Chromium touch emulation at 360 × 800 and 390 × 844 exercised empty-save onboarding, all ten draft picks, reload mid-draft, arena entry and resume, qualified-fixture registration and Exhibition unlock, pending reward retry, pack write failure and retry, pack receipt reload, Collection inspection, roster changes and Exhibition with the edited roster. Fixtures were used for late-series states and Exhibition rewards.
- Browser checks also exercised unreadable-save cancellation and explicit Exhibition recovery, a second tab updating main-menu status, and the Draft Night cut with CSS animation disabled. Menu support controls were checked at 360 × 640 and 812 × 375.

Qualification thresholds and migration are covered by automated tests. The browser run used fixtures to avoid playing ten complete series matches. Physical handsets, mobile Safari and native background suspension were outside the verification environment.
