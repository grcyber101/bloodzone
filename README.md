# BLOODZONE

**PRIME TIME. NO MERCY.**

In the far future, rival species fight for prime time in the bloodiest sport on interstellar television. Draft a team, qualify for the professional circuit and lead your Players in turn-based tactical card battles on a 7×7 arena. BLOODZONE pairs retro sci-fi comic illustration with a portrait-first interface built with PixiJS, React, TypeScript and Vite.

The [BLOODZONE repository](https://github.com/grcyber101/bloodzone) is the source of truth. Play the latest successful [public development build](https://grcyber101.github.io/bloodzone/).

## Run locally

Use Node.js 24 LTS and npm.

```powershell
npm ci
npm run dev
```

Open `http://localhost:5173` on the development computer. For a phone on the same local network, use the Network URL printed by Vite. You can find the computer's Wi-Fi or Ethernet IPv4 address using `ipconfig`. If Windows Firewall blocks the connection, allow Node.js on the private network. Vite dev and preview both bind to `0.0.0.0:5173` with a strict port.

See the [release record](docs/RELEASE_CANDIDATE.md) for the single-player verification, balance sample and hardware caveats.

## Game modes

For a first match, choose **How to Play → Train now**. Try Iris Vane beside Mr Velvet or Rook Raye. The loan team lasts one match. **Card guide** shows every print and a play to try. See the [single-player notes](docs/SINGLE_PLAYER_FINISH.md).

Choose **Draft New Team**. Take ten cards, then win ten Qualifying matches before three defeats. Exchange a card for an Elite, name your franchise and register it. Select a team on the main menu to enter its Locker Room, open Trade Packs or **Compete**. Scrims are free practice. Skirmishes risk one to three packs, pay double on victory and refund draws. Progress stays in this browser. See [Draft Series](docs/DRAFT_SERIES.md) and [Game Structure](docs/GAME_STRUCTURE.md).

## Arena development

Open [Match Lab](https://grcyber101.github.io/bloodzone/?dev=1) or add `?dev=1` to the local URL to access matches and Match Lab.

- Both teams start with ten cards and five Actions. You control Cyan against Magenta AI by default.
- Drag a card onto a highlighted tile or character and release to play it. You can also select the card and target, then choose **Confirm**. During private opening setup, deploy at least one character on your home row. Use **Undo** to remove the latest planned card or **Commit setup** to lock your plan. Both plans are revealed together, then the game randomly chooses who takes the first combat turn.
- Actions carry forward up to ten. Teams gain one at the start of their turn. The team going second gains three on its first combat turn.
- Play cards between character activations. Combat reinforcements wait until their team's next turn. Cyan brackets mark readiness. Yellow marks your plan. Check the highlighted predicted stats before using the fixed Confirm control.
- Segmented red boundaries show threats. Red brackets mark targets. Obstacles and intervening characters block shots. Eliminate the opposing team to win.
- Open **Game menu** for **How to play** and **Match lab**. Match lab offers manual play with private handover, animation speed, rematch, and a resolution journal. Under **Match deck**, choose **Arena Test Deck** for solid terrain or **Special Test Deck** for all five Core Set Specials. Both presets use two-Coach hot-seat play.

Match Lab resets on refresh. Career matches resume from saved checkpoints including legacy 8×12 boards. See [RULES.md](RULES.md) for the full combat rules and provisional stats.

The [Mechanics Library](docs/MECHANICS.md) records approved design. [Mechanics Implementation](docs/MECHANICS_IMPLEMENTATION.md) tracks engine support and open decisions.

### Match renderers

The arena prototype opens in PixiJS, where new arena interface and interaction features are developed. The HTML renderer is a maintenance-only fallback. To switch during a match, turn off **Use PixiJS renderer** in **Game menu → Match lab**. Switching there preserves the current match. To start directly in HTML, use the [HTML fallback link](https://grcyber101.github.io/bloodzone/?dev=1&renderer=html).

PixiJS prefers WebGL and falls back to Canvas 2D when unavailable. See the [RC2 report](docs/RC2.md). Hold a card to preview it above your finger, then slide left or right to browse the hand. Release to dismiss the preview, or pull the previewed card towards the arena and release it onto a highlighted target to play. You can also drag a card directly from the hand. For tap play, tap the card, tap a highlighted target, and confirm. **Accessible match controls** provides keyboard and screen-reader controls and shows stats for the selected or inspected fighter. If the canvas fails to initialise, choose **Use HTML renderer**.

The TypeScript engine lives in `src/engine/` and drives both renderers. `src/ui/App.tsx` owns the shared match state, commands and previews. The default PixiJS scene and its React lifecycle wrapper live in `src/ui/pixi/`.

## Checks

```powershell
npm test
npm run build
npm run preview
```

The build type-checks and writes `dist/`. Stop the dev server before running preview.

## Deployment and build identity

Push validated changes to `main`. The **Deploy BLOODZONE development site** workflow installs dependencies with `npm ci`, runs the tests and builds the game. GitHub Pages receives the build only after validation succeeds. The live site keeps its last successful deployment if a later test or build fails.

Open **Game menu** to find **BLOODZONE — Development Build**, the short commit SHA, source branch, and UTC build timestamp. The public build links its SHA to the exact source commit. Local runs are marked **Local**.

Check the [Pages workflow runs](https://github.com/grcyber101/bloodzone/actions/workflows/pages.yml) for validation and deployment status. To redeploy manually, open that workflow, choose **Run workflow**, select `main`, and run it. For a transient failure, reopen the failed run and choose **Re-run failed jobs**. For a code failure, fix or revert the faulty commit and push the validated correction to `main`.

If Pages needs to be configured again, open [Settings → Pages](https://github.com/grcyber101/bloodzone/settings/pages), set **Build and deployment → Source** to **GitHub Actions**, and run the workflow from `main`.
