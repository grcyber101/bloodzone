# Professional Team Management

> Historical reference. [Team-centric Progression](TEAM_PROGRESSION.md) supersedes the global inventory, ownership, editing and reward rules below. Use My Teams for permanent trades and team-specific progress.

A registered team keeps its identity, professional status and founding Draft Series record. The ten cards it qualified with are stored as `foundingRoster`. The editable `roster` is the team's active deck. Replacing the active cards is free and does not affect qualification.

Open **My Teams → Edit Team**. Remove cards to make room and add owned cards from the filtered list. The editor shows available and used quantities and opens the shared card inspector. A saved roster needs ten cards, at least one Player, sufficient owned copies and at most one copy of each Elite. Multiple teams can use the same owned copies. Cancel or Menu prompts before discarding an edited roster. Unsaved edits stay in the open editor.

## Save and migration

The Coach's progression save is version 6. Earlier teams used one field for the founding and active roster. The adapter reads it into both fields and persists the split on the next successful save. Legacy collection reconstruction uses founding rosters. Current collection counts, pack inventory and receipts, Draft Series and registration state are retained.

Saving checks the full deck against current ownership and verifies the captured team and the stored progression before writing. A failed write keeps the current roster. A concurrent change requires reopening the editor. If a restored roster exceeds the available collection, the gallery retains and flags it for repair. Starting a new Exhibition with that roster is blocked until it passes validation. Invalid save structure and unreadable arena checkpoints follow the existing recovery paths.

## Play Match

A new Exhibition takes a snapshot of the current active roster. A suspended Exhibition keeps its saved roster, opponent and battle. Resuming checks the existing team identity and validates the checkpoint against its saved roster. Play Again fetches the latest committed roster for the same team and starts a fresh match with a newly drafted opponent. Roster editing leaves the Exhibition save untouched.

## Playtesting

In `?dev=progression`, load **Professional team editing** to get two teams and extra owned copies, including duplicate Standard and Elite cards. Choose **Play Match** and start a match and return to the main menu to suspend it. Edit the selected team and resume through **Play Match** to see the previous roster. Abandon that match or finish it and play again to see the edited roster.

Verification covers migration, deck and ownership rules, failed and stale saves, shared ownership, and new and resumed Exhibition matches. A 360 × 800 browser check covers discard confirmation, filters, inspection, save and reload. Progression remains browser-local.
