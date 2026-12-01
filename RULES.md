# GRIDLOCK combat rules

## Teams and turns

- Each team starts with one Brawler, two Runners and one Gunner. The 8×12 arena is mirrored, with solid obstacles at C6 and F7.
- The first team is random at match start and rematch. A round advances after both teams have taken their turn.
- At the beginning of a team's turn, all its surviving characters become available. A player may activate characters in any order and may end the turn while some are unused.
- Select a character, then **Move** to a legal tile or **Hold**. Before choosing either, you may cancel or select another character.
- After Move or Hold, choose a legal **Attack** or **Skip attack**. The board previews both choices. **Confirm** commits them and starts playback. **Cancel** returns the character to its starting position and keeps it available.
- Finish or cancel the preview before switching characters or ending the turn. Controls lock during playback. Each character can confirm one activation per team turn. Ordinary commands are free.

## Movement and attack

- Movement uses the shortest valid path, with eight directions and one point per step. Characters can enter only empty floor tiles. Diagonal movement checks the destination of each step.
- All characters use Chebyshev range, so Range 1 reaches any of the eight adjacent tiles. A legal attack targets an enemy with clear line of sight.
- Line of sight traces from tile centre to tile centre and is identical in both directions. Solid obstacles block any ray touching their tile, including at a corner. Other characters do not block shots.
- A hit subtracts the attacker's current Attack from the target's Defence. Attack stays the same as Defence falls. There is no accuracy roll, retaliation, or contact damage.
- A character at zero or lower Defence is knocked out and removed immediately. The team that eliminates every opponent wins.

## Provisional deployment stats

| Character | Movement | Range | Attack | Defence |
| --- | ---: | ---: | ---: | ---: |
| Brawler | 2 | 1 | 5 | 12 |
| Runner | 3 | 2 | 3 | 8 |
| Gunner | 2 | 4 | 4 | 9 |

Starting values are configured in `src/engine/config.ts` and copied to each deployed character. Each character carries its own current values.
