import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Battle, MatchWinner } from "../../engine/types";
import { MatchScoreboard } from "./MatchScoreboard";

function render(cyan: number, magenta: number, phase: Battle["phase"], winner: MatchWinner | null = null) {
  return renderToStaticMarkup(<MatchScoreboard cyan={cyan} magenta={magenta} phase={phase} winner={winner} />);
}

describe("LED scoreboard", () => {
  it("renders one digit per team with no warning during deployment", () => {
    const markup = render(1, 0, "setup");
    expect(markup.match(/viewBox="0 0 16 26"/g)).toHaveLength(2);
    expect(markup).toContain("Fighters on the board. Cyan 1, Magenta 0.");
    expect(markup.match(/data-led-state="normal"/g)).toHaveLength(2);
    expect(markup).not.toContain("score-sparks");
  });

  it("warns the last fighter and waits for the outcome before darkening a side", () => {
    const markup = render(0, 1, "combat");
    expect(markup).toContain('score-team blue" data-led-state="normal"');
    expect(markup).toContain('score-team red" data-led-state="danger"');
    expect(markup).not.toContain("score-sparks");
  });

  it("keeps the opening scoreboard steady until the first player accepts the handover", () => {
    const handover = renderToStaticMarkup(
      <MatchScoreboard cyan={1} magenta={1} phase="combat" winner={null} openingHandover />,
    );
    expect(handover.match(/data-led-state="normal"/g)).toHaveLength(2);
    expect(handover).not.toContain('data-led-state="danger"');
    expect(render(1, 1, "combat").match(/data-led-state="danger"/g)).toHaveLength(2);
  });

  it("sparks only on the eliminated side after a declared win", () => {
    for (const [cyan, magenta, winner, loser] of [[1, 0, "blue", "red"], [0, 1, "red", "blue"]] as const) {
      const markup = render(cyan, magenta, "complete", winner);
      expect(markup).toContain(`score-team ${loser}" data-led-state="eliminated"`);
      expect(markup).toContain(`score-team ${winner}" data-led-state="normal"`);
      expect(markup.match(/class="score-sparks"/g)).toHaveLength(1);
    }
  });

  it("powers down both sides quietly on a draw", () => {
    const markup = render(0, 0, "complete", "draw");
    expect(markup.match(/data-led-state="draw"/g)).toHaveLength(2);
    expect(markup).not.toContain("score-sparks");
  });
});

it("marks only the affected scoreboard window on a knockout playback frame", () => {
  const markup = renderToStaticMarkup(
    <MatchScoreboard cyan={2} magenta={1} phase="combat" winner={null} knockoutTeams={["red"]} />,
  );
  expect(markup.match(/data-knockout="true"/g)).toHaveLength(1);
  expect(markup.indexOf('data-knockout="true"')).toBeGreaterThan(markup.indexOf('class="score-team red"'));
  expect(markup).toContain("Fighters on the board. Cyan 2, Magenta 1.");
  expect(render(2, 1, "combat")).not.toContain("data-knockout");
});
