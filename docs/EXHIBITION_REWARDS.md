# Play Match rewards

> Historical reference. [Team-centric Progression](TEAM_PROGRESSION.md) supersedes the global inventory, ownership, editing and reward rules below. Use My Teams for permanent trades and team-specific progress.

A completed Exhibition victory adds one point to the Coach's shared Core Pack progress. Each three points automatically award one Core Pack and leave any remaining progress in place. Wins can come from any professional team or difficulty. Defeats, draws and abandoned matches leave progress unchanged. The threshold is provisional and configured in `src/engine/exhibitionRewards.ts`.

## Save recovery

Exhibition and Coach progression retain separate browser-local saves. Exhibition first commits the validated battle outcome under the existing match ID. Its version 2 save explicitly marks the victory eligible. Version 1 completed results remain ineligible. A legacy suspended match can qualify when it is completed under version 2.

After the Exhibition win is durable, the Coach write adds the pack through the existing inventory operation and stores the progress and processed match ID together. Each processed entry also stores the pack count and progress after that win. Retrying a recorded match returns the same award without changing balances. Reloading or reopening Play Match retries an eligible pending result. **Retry Reward** is available if the Coach record could not be written. The result's acknowledgement and rematch actions require a durable processed entry. The header **Menu** can leave the result pending.

Coach save version 7 adds reward progress and the processed match IDs. Earlier versions start with zero progress. The existing pack, collection, roster, Draft Series and registration fields are preserved. Exhibition and Coach writes use their existing stale-save checks. These browser-local checks do not lock simultaneous writes across tabs. A blocked or unreadable save must be recovered before its reward can be finalised.

## Playtesting and verification

Use `?dev=progression` and choose a match reward fixture. The zero and one-away fixtures clear the development Exhibition slot. The pending and applied fixtures include a saved eligible victory. Enable **Simulate reward save failure** before loading the pending fixture to exercise the recovery screen. Leave through the header **Menu**, reopen **Progression Fixtures**, disable the simulation and select **Continue playtest**. Select Exhibition to retry without replacing the saves.

Automated checks cover nonconsecutive wins across teams and difficulties, defeat, draw, abandonment, legacy saves, stale callbacks, interrupted writes and acquisition through the shared collection. The portrait browser check exercises pending recovery, reload, pack opening, team editing and starting Exhibition with the edited roster.
