# GRIDLOCK

A portrait-first tactical arena sport built with React, TypeScript and Vite. Cyan and Magenta take alternating team turns on an 8×12 arena. On portrait phones, the arena scales to fit alongside the unit panels, hands, and controls in one screen.

## Run locally

Use Node.js 22.12+ and npm.

```powershell
npm install
npm run dev
```

Open `http://localhost:5173` on the development computer. For a phone on the same local network, use the Network URL printed by Vite. You can find the computer's Wi-Fi or Ethernet IPv4 address using `ipconfig`. If Windows Firewall blocks the connection, allow Node.js on the private network. Vite dev and preview both bind to `0.0.0.0:5173` with a strict port.

## Play

- The starting team is chosen randomly. You control Cyan against Magenta AI by default.
- Yellow highlights mark ready characters. Select one on the arena, then choose a destination or **Hold**, followed by an opponent or **Skip attack**.
- Solid pink marks a target in range with a clear shot. A dashed pink mark means a shot is possible after moving. The preview shows the proposed route, starting-tile ghost, and any forecast damage. **Confirm** commits both choices. **Cancel** discards the preview.
- Each character can activate once per team turn. **End Turn** is available between activations and leaves any unused characters where they are.
- Solid obstacles block movement and shots. Range includes diagonals. Attacks reduce Defence, and characters are knocked out at zero. Eliminate the opposing team to win.
- The face-up and face-down hands are visual placeholders.
- Open **Game menu** from the top bar for **How to play** and **Match lab**. Match lab offers manual control of both teams, animation speed, rematch, and a resolution journal. Playback can be sped up or skipped in the turn dock.

Matches run locally in memory and reset on refresh. See [RULES.md](RULES.md) for the full combat rules and provisional stats.

## Checks

```powershell
npm test
npm run build
npm run preview
```

The build type-checks and writes `dist/`. Stop the dev server before running preview.
