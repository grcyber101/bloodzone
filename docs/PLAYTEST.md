# BLOODZONE Progression Playtesting

- [Progression playtest](https://grcyber101.github.io/bloodzone/?dev=progression) or [local progression playtest](http://localhost:5173/?dev=progression)
- [Arena and Match Lab](https://grcyber101.github.io/bloodzone/?dev=1) or [local arena](http://localhost:5173/?dev=1)
- [Regular game](https://grcyber101.github.io/bloodzone/)

On first entry, choose a starting point, select **Load fixture**, and confirm. Later visits resume at the playtest main menu. Open **Progression Fixtures** there to replace the test save or choose **Reset development save** and confirm. **Continue playtest** keeps the existing state. The **DEV PLAYTEST** label stays visible throughout the game. Test progression, audio and haptic preferences use the browser-local `bloodzone.dev.progression.*` namespace. Reset removes the test progression save and retains the test presentation preferences.

## Fixtures

| Starting point | What to verify |
| --- | --- |
| Fresh Coach | Intro, ten-pick draft, and first entry into the series |
| Legacy draft · one pick | Resume the old second Elite offer and old mixed rounds |
| Legacy qualification · original rewards | Register without a bonus signing |
| Unclaimed Elite signing | Open My Teams, claim later, reload and confirm the same four choices |
| Partial draft | Exact fifth offer, prior picks, roster inspection and reload |
| Qualifying, 0 wins and 0 losses | First fixture introduction, setup and arena resume |
| Qualifying, 0 wins and 2 losses | One-loss-left display and elimination after defeat |
| Qualifying, 5 wins and 1 loss | Standings, ordinary result flow and next fixture |
| Qualifying, 9 wins and 2 losses | A win qualifies, a loss eliminates, a draw preserves both standings |
| Qualified! · celebration preview | One stadium show, final receipt and registration eligibility |
| Qualified, registration in progress | Restore name, colours, emblem and final victory receipt |
| One professional team | Main-menu access, founding record and roster inspection |
| Multiple professional teams | Team switching and separate founding records |
| My Teams + Qualifying, 0 wins and 2 losses | Existing teams survive elimination and a new draft |

## Manual checklist

1. Load **Partial draft**. Review the hand, draft one card, and reload. Open **Continue Draft** and check that both the roster and current offer persisted.
2. Load **Qualifying, 0 wins and 0 losses**. Open **Next Match**, enter the arena, and deploy a Player. Reload before committing setup. Resume and check the deployment. Commit setup, play a turn, leave for the main menu, and resume again. The first Coach and committed board should stay the same.
3. Use **9 wins and 2 losses** to play a deciding match. Reload from the result and verify one result was recorded. Check the corresponding terminal screen. In `?dev=progression`, load **Qualified! · celebration preview**, then **Continue Qualifying**. Exit during the fanfare, reload and resume. Check the settled record, inspect the fan and open registration. Explicitly reload the fixture to replay the show. Reduced motion skips the show.
4. Load **Qualified, registration in progress**. Change the name and colours, return to the menu, then reload and resume registration. Confirm once, inspect the four Elites and reload. Return through My Teams → Claim Elite, sign one and check My Collection. Verify the roster is unchanged, then swap in the signed Player through Edit Team. Reload and verify only one team was added.
5. Load **My Teams + Qualifying**. Let Cyan lose, acknowledge elimination, and start a new draft. Return to **My Teams**, switch teams, and verify both founding records and rosters.
6. Cancel a fixture replacement, then reset the development save explicitly. Reload the [regular game](https://grcyber101.github.io/bloodzone/) in the same browser to verify its save is independent. Check that **Pro Leagues** stays disabled and `?dev=1` still opens the arena.

## Known limits

Fixtures seed validated starting records and offers. Subsequent fixtures use the normal live opponent generation and arena rules. Historical outcomes in fixtures are synthetic. A seeded active series starts between matches, so create any interrupted arena checkpoint through normal play. The namespace is browser-local and shared by progression playtest tabs on the same origin. Replacing it affects those tabs. Ordinary navigation and refresh preserve committed state, while unconfirmed tactical plans are transient.

No unresolved lifecycle defect was identified in the checks for this phase.
