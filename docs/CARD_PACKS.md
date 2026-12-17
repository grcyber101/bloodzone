# Card Packs

> Historical reference. [Team-centric Progression](TEAM_PROGRESSION.md) supersedes the global inventory, ownership, editing and reward rules below. Use My Teams for permanent trades and team-specific progress.

Open **Card Packs** from the main menu. The Core Pack draws five cards independently and uniformly from the active Core Set, with replacement. Duplicate copies, including Elites, add to the shared collection. Pack size and distribution are provisional.

New Coaches and older saves start with no unopened packs. [Wins with registered teams](EXHIBITION_REWARDS.md) award Core Packs. In `?dev=progression`, choose Fresh Coach for empty inventory, One unopened Core Pack, Multiple unopened Core Packs, Professional teams with unopened Core Packs, or Unacknowledged Core Pack. **Add Test Pack** on the empty or inventory screen awards one pack within the isolated playtest save.

## Opening and recovery

Opening checks the displayed inventory against the current Coach session. The save adapter also checks the stored record before writing. One write consumes a pack, adds all five cards through `acquireCards`, and stores the exact receipt. A failed write leaves ownership and inventory intact and displays no cards. The running session retains the attempted draw for retry. A reload before a successful write restores the last durable inventory. A reload after a successful write restores the exact receipt.

The receipt blocks ordinary opening until acknowledged. **Open Another Pack** acknowledges the receipt and writes the next opening together. **My Collection** and **Main Menu** acknowledge the receipt and navigate. The header **Menu** keeps the receipt available. Acknowledgement changes only the receipt. The inspected card uses the shared card viewer.

## Storage

Coach progression stores packs from version 5 onward. Its `packs` field stores unopened quantities and one nullable receipt. Versions 1–4 restore with empty inventory and no receipt, keeping their existing collection migration, qualification, registration, draft and arena data. The next successful progression write stores the current envelope version. The Exhibition slot remains separate. Stored pack IDs, positive integer quantities and receipt counts and contents are validated. The receipt copies must appear in the collection.

Pack mutations use the existing save conflict and recovery policies. Opening and developer awards wait if a Draft Series checkpoint needs recovery, so pack activity cannot replace an unreadable arena. Saves remain local to the browser.

## Verification

Automated tests cover sampling, migration, retry, restored receipts, stale callbacks, ownership and save isolation. A 360 × 800 browser check covers inventory, injected write failure, reload, card inspection and result navigation.
