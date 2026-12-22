import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GameShell } from "./GameShell";
import { HowToPlay } from "./HowToPlay";
import { Standby } from "./SceneReady";

describe("game entry", () => {
  it.each(["", "?dev=0", "?renderer=html", "?arena=preview"])(
    "starts at the main menu with search %j",
    (search) => {
      const page = renderToStaticMarkup(<GameShell search={search} />);
      expect(page).toContain('aria-label="BLOODZONE main menu"');
      expect(page).toContain('<span>Draft New Team</span>');
      expect(page).not.toContain("Exhibition");
      expect(page).not.toContain("<span>My Collection</span>");
      expect(page).not.toContain("<span>Card Packs</span>");
      expect(page).toContain('aria-describedby="teams-context"><span>My Teams</span>');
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

  it("leaves normal loading to the shared signal without an extra overlay or controls", () => {
    const page = renderToStaticMarkup(<Standby onExit={() => {}} />);
    expect(page).toContain("Standby...");
    expect(page).not.toMatch(/channel-wipe|<button|<img/);
  });

  it("exposes retry and back when a scene fails", () => {
    const page = renderToStaticMarkup(<Standby retry={() => {}} onExit={() => {}} />);
    expect(page).toContain('class="arcade primary bz-control"');
    expect(page).toContain("<span>Retry</span></button>");
    expect(page).toContain(">Back</button>");
  });

  it("exposes the five rules topics independently and keeps the fallback guide expanded", () => {
    const guide = renderToStaticMarkup(<HowToPlay />);
    expect(guide.match(/<summary>/g)).toHaveLength(5);
    expect(guide).toContain('<details open=""><summary>Arena and cards</summary>');
    expect(guide).toContain("<details><summary>Core Set abilities</summary>");
    const fallback = renderToStaticMarkup(<HowToPlay pixi={false} />);
    expect(fallback).not.toContain("<details");
    expect(fallback.match(/<section>/g)).toHaveLength(5);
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
