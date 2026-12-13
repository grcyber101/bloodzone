import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GameShell } from "./GameShell";
import { ChannelWipe } from "./broadcast/Channel";

describe("game entry", () => {
  it.each(["", "?dev=0", "?renderer=html", "?arena=preview"])(
    "starts at the main menu with search %j",
    (search) => {
      const page = renderToStaticMarkup(<GameShell search={search} />);
      expect(page).toContain('aria-label="BLOODZONE main menu"');
      expect(page).toContain('<span>Draft New Team</span>');
      expect(page).not.toContain("Exhibition");
      expect(page).toContain("<span>My Collection</span>");
      expect(page).toContain("<span>Card Packs</span>");
      expect(page).toContain('disabled="" aria-describedby="teams-context"><span>My Teams</span>');
      expect(page).toContain(">How to Play</button>");
      expect(page).toContain(">Settings</button>");
      expect(page).toContain('id="draft-context" hidden=""');
      expect(page).toContain('id="teams-context" hidden=""');
      expect(page).toContain("ca7/logo.webp");
      for (const layer of ["sky", "freighter", "stadium", "assassin"]) {
        expect(page).toContain(`ca7/menu/${layer}.webp`);
      }
      expect(page).not.toContain("branding/cast.webp");
      expect(page).toContain('aria-label="BLOODZONE LIVE"');
      expect(page).not.toContain("design/references");
      expect(page).not.toContain("Match lab");
      expect(page).not.toContain("Draft Night");
      expect(page).not.toContain("Progression Fixtures");
    },
  );

  it.each([true, false])("uses the master wordmark on both sides of the cut (%s)", (opening) => {
    expect(renderToStaticMarkup(<ChannelWipe opening={opening} onDone={() => {}} />))
      .toContain("ca7/logo.webp");
  });

  it("reserves the arena entry for the explicit developer link", () => {
    const page = renderToStaticMarkup(<GameShell search="?dev=1&renderer=html" />);
    expect(page).toContain('role="status"');
    expect(page).not.toContain('aria-label="BLOODZONE main menu"');
  });

  it("loads the explicit progression development entry outside the production menu", () => {
    const page = renderToStaticMarkup(<GameShell search="?dev=progression" />);
    expect(page).toContain('role="status"');
    expect(page).not.toContain('aria-label="BLOODZONE main menu"');
  });
});
