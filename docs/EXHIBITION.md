# Play Match

> Historical reference. [Team-centric Progression](TEAM_PROGRESSION.md) supersedes the global inventory, ownership, editing and reward rules below. Use My Teams for permanent trades and team-specific progress.

Open **My Teams**, select a registered team, choose **Play Match** and select Easy, Normal or Hard. Exhibition remains the internal name for this match slot. The match snapshots the team’s current active ten-card roster. A suspended match keeps its original snapshot after the team is edited. The AI drafts an opponent through the existing Team Draft engine.

Easy samples drafting and tactical intelligence independently from 10–40, Normal from 30–70 and Hard from 60–100. Playing style still uses the shared random selection. Standard arena rules and resources apply.

Entry is free and matches are unlimited. Victories build toward [Core Pack rewards](EXHIBITION_REWARDS.md). Defeat carries no progression penalty. Draft Series progress and professional ownership are independent.

## Resuming and finishing

Return to the main menu from the arena and select **My Teams → Play Match → Resume Match** to continue. **Abandon Match** requires confirmation and clears the current Exhibition only.

**Match Result** opens the saved outcome. **Play Again** acknowledges it and saves a new match with the same team and difficulty, the latest committed roster, and a newly generated opponent. **My Teams** acknowledges it and returns to team selection. **Main Menu** acknowledges it and exits. Leaving directly from the arena or reloading before acknowledging the outcome preserves it.

## Persistence

The versioned `bloodzone.exhibition` key holds one match, including the team ID, a copy of its roster, difficulty, AI roster and profile, and the last committed battle. The battle contains the result when complete. Exhibition writes the checkpoint before playing its effects. The same validator checks Draft Series and Exhibition battle boundaries. Production and `?dev=progression` use separate keys.

A failed save blocks the pending move and allows retry. If another tab changes the slot, leave the arena and reopen Play Match to load the new checkpoint. Unsupported or unreadable saves can be cleared with confirmation. Exhibition state is local to this browser. Setup and combat checkpoints resume from the last committed action. Existing 8×12 matches keep that geometry. New matches and rematches use 7×7.
