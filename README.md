# GRIDLOCK

A portrait-first tactical arena sport built with React, TypeScript and Vite. Cyan and Magenta plan private orders on a shared 8×8 arena, then act simultaneously.

## Run locally

Use Node.js 22.12+ and npm.

```powershell
npm install
npm run dev
```

Open `http://localhost:5173` on the development computer. To play on a phone on the same local network, open the Network URL printed by Vite, for example `http://192.168.1.100:5173`. Use the computer's active Wi-Fi or Ethernet IPv4 address, which you can find with `ipconfig`. If Windows Firewall blocks the connection, allow Node.js on the private network. Both Vite dev and preview bind to `0.0.0.0:5173` with a strict port.

## Play

- Select a character on the arena or roster, then tap a highlighted destination. All eight directions cost one movement point per tile. Striped obstacles block movement.
- Brawlers and Runners engage by moving into opposing characters. Gunners can move or use **Volley** to target a tile. Shots land after movement and can hit friendly characters.
- Tap **Resolve turn** to commit. Unassigned characters hold. During playback, use **1× / 3×** or **Skip to end**.
- Defence is remaining combat endurance. The team left standing wins. A double knockout is a draw.
- Open **Match lab** to assign orders for both teams, try alternating turns, inspect the resolution journal, or start a **Rematch**. In simultaneous manual mode, switch team tabs to plan each side. The active tab displays that team's pending orders.

Matches run locally in memory and reset on refresh. See [RULES.md](RULES.md) for the simulation rules.

## Checks

```powershell
npm test
npm run build
npm run preview
```

The test suite covers deterministic resolution, collision and occupancy invariants, obstacles, AI and complete matches. The build type-checks and writes `dist/`. Stop the dev server before running preview.
