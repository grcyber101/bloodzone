# Card Collection

> Historical reference. [Team-centric Progression](TEAM_PROGRESSION.md) supersedes the global inventory, ownership, editing and reward rules below. Use My Teams for permanent trades and team-specific progress.

**My Collection** is available from the main menu. The browser shows the active Core Set, owned quantities, and total and unique counts. Card type and ownership filters can be combined. The full-card inspection is shared with the professional team gallery.

A new Coach owns zero cards. Draft picks are temporary until the tenth Draft Series victory. That victory commits the qualification, result receipt and all ten card copies in the same save. Losses and voluntary disbandment award nothing. Registration and acknowledging a result preserve the existing balance.

## Ownership rules

Each Foundations First qualification also earns one [Elite signing](DRAFT_SERIES.md#foundations-first-and-first-professional-signing). The selected card enters My Collection on confirmation, including another copy if already owned. Add it to a roster through Edit Team.

Ownership is shared across every professional team. A team uses copies without consuming or reserving them. Each roster must independently pass the existing Core Set deck validator and have enough copies. The collection retains duplicate Elites. The deck validator still limits each unique Elite to one copy in a roster.

The engine's `acquireCards` adds one or more active Core Set IDs to a copy of the collection. Counts remain positive safe integers. The same module provides quantity and total queries and the `ownsLegalRoster` check used by [team editing](PROFESSIONAL_TEAMS.md).

## Storage and migration

The Coach's `bloodzone.draft-series` save stores `collection` from version 4 onward. Version 5 adds [Card Packs](CARD_PACKS.md). In versions 1–3 the adapter derives ownership from each registered team's founding roster and any currently qualified but unregistered series. It derives the same counts on every legacy read, then persists them in the current format on the next successful save. Version 4 and later read the stored balances directly. Invalid card IDs and quantities trigger existing corruption recovery.

The existing checkpoint identity and result guards reject repeated or stale qualification callbacks. Storage failures keep the original checkpoint and ownership so the outcome can be retried. The collection stays browser-local and uses the same separate progression playtest namespace. The Exhibition slot and schema are independent of this migration.
