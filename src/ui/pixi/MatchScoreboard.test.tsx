import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Battle, MatchWinner } from "../../engine/types";
import { MatchHeader, MatchScoreboard } from "./MatchScoreboard";

function render(cyan: number, magenta: number, phase: Battle["phase"], winner: MatchWinner | null = null) {
  return renderToStaticMarkup(<MatchScoreboard cyan={cyan} magenta={magenta} phase={phase} winner={winner} />);
}

describe("LED scoreboard", () => {
  it("renders one digit per team with no warning during deployment", () => {
    const markup = render(1, 0, "setup");
    expect(markup.match(/class="led-on">\d</g)).toHaveLength(2);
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

describe("reusable match header", () => {
  it("takes editable identities, colours and scores without a battle", () => {
    const name = "W".repeat(24);
    const markup = renderToStaticMarkup(<MatchHeader competition="Qualifying #11"
      left={{ name, count: 10, coach: "Captain Sunshine", primary: "jade", secondary: "brass", emblemId: "hammer" }}
      right={{ name: "Iron Vipers", count: 2, coach: "Jupiter", emblemId: "crown" }} />);
    for (const value of [name, "Captain Sunshine", "Iron Vipers", "Jupiter", "Qualifying #11", "#72d3a0", "#efbe60", ">10<"])
      expect(markup).toContain(value);
    expect(markup).not.toMatch(/viper.webp|reaper.webp|LIVE|<button/);
  });

  it("keeps unnamed sides transient and accepts an abbreviation when supplied", () => {
    const markup = renderToStaticMarkup(<MatchHeader competition="Pro Match"
      left={{ count: 3, abbreviation: "OCT" }} right={{ count: 1 }} />);
    expect(markup).toContain("OCT 3, Magenta 1.");
    expect(markup).toContain("viper.webp");
    expect(markup).toContain("reaper.webp");
    expect(markup).not.toContain("coached by");
  });
});
