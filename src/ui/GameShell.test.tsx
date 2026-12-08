import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GameShell } from "./GameShell";

describe("game entry", () => {
  it.each(["", "?dev=0", "?renderer=html", "?arena=preview"])(
    "starts at the main menu with search %j",
    (search) => {
      const page = renderToStaticMarkup(<GameShell search={search} />);
      expect(page).toContain('aria-label="BLOODZONE main menu"');
      expect(page).toContain('>Team Draft</button>');
      expect(page).toContain('disabled="">Pro Leagues</button>');
      expect(page).not.toContain("Match lab");
      expect(page).not.toContain("Draft Night");
      expect(page).not.toContain("Progression Fixtures");
    },
  );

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
