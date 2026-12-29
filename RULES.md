# BLOODZONE combat rules

## Opening setup

- Standard play uses a 7×7 pit with obstacles at B3 and F5. Home rows are 7 for Cyan and 1 for Magenta. Older 8×12 checkpoints retain their saved geometry and obstacles.
- Each player starts with five Actions and ten distinct card instances. The entire deck is available from the start and each instance can be used once.
- Setup plans are private. Confirmed planned cards reserve Actions. Players can undo the last planned card while the plan is open. Each player must deploy at least one character to commit. Specials may target friendly characters already deployed in the same plan.
- After both commits, the plans resolve and the first combat team is chosen at random. Opening characters are immediately eligible on their first team turn. Unspent Actions and cards carry forward.

## Combat turns

- At the start of a combat turn, gain one Action up to a maximum of ten. The second team gains three on its first combat turn. A round advances after both teams have acted.
- Spend Actions only on confirmed cards. Cards can be played before, between or after character activations on the owning Coach's turn. Character cards deploy on empty floor in the owning team's home row during setup and combat. Combat reinforcements can activate starting on their team's next turn.
- Barricades need empty floor. During setup they can use either of the owning team's two end rows. Specials target friendly characters. Their effects last for the match.
- Select a ready character, then choose a legal move or **Hold**. Target a legal enemy or **Skip attack**. **Confirm** resolves the activation and starts playback. **Cancel** discards the draft. Each character activates once per team turn.
- Finish or cancel the preview before switching interactions. End Turn can leave some characters unused. Movement and attacks are free.

## Movement and attack

- Movement uses the shortest valid path, with eight directions and one point per step. Characters can enter only empty floor tiles. Diagonal movement checks the destination of each step.
- All characters use Chebyshev range, so Range 1 reaches any of the eight adjacent tiles. A legal attack targets an enemy with clear line of sight.
- Line of sight traces from tile centre to tile centre and is identical in both directions. Solid obstacles and intervening characters from either team block any ray touching their tile, including at a corner.
- An unblocked hit uses current Attack against current Defence without an accuracy roll. Shield absorbs a damaging hit. Cover can prevent direct targeting. Enrage can increase Attack while wounded. See [Mechanics](docs/MECHANICS.md) for modifiers and triggered effects, including test-only abilities.
- A character at zero Defence is knocked out. After the full resolution, the only surviving team wins. If neither team has a fighter left, the match ends in a draw. Undeployed cards do not prevent elimination.

## Prototype decks

Only Match Lab uses this fixed prototype deck. Career matches use the [25-card Core Set](docs/CORE_SET.md) and team-specific rosters. Definitions and costs are provisional.

| Card | Copies | Cost | Movement | Range | Attack | Defence or effect |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Runner | 2 | 1 | 3 | 2 | 3 | 8 |
| Brawler | 2 | 2 | 2 | 1 | 5 | 12 |
| Gunner | 2 | 2 | 2 | 4 | 4 | 9 |
| Enforcer | 1 | 4 | 3 | 3 | 6 | 18 |
| Barricade | 1 | 1 | | | | One permanent solid obstacle |
| Armour | 1 | 1 | | | | +4 current and maximum Defence |
| Firepower | 1 | 1 | | | | +1 Attack |

Card and economy configuration lives in `src/engine/cardDefinitions.ts`, and character stats are in `src/engine/config.ts`.
