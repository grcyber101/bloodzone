import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { emptySeriesSave } from "./draft/draftSeriesStorage";
import { buildProgressionFixture, buildRewardExhibitionFixture } from "./playtest/progressionFixtures";
import { homeContext } from "./menuContext";
import { HowToPlay } from "./HowToPlay";

const noExhibition = { match: null, rewardEligible: false };

describe("main menu context", () => {
  it("guides a new Coach and identifies draft, qualification and pack receipts", () => {
    expect(homeContext(emptySeriesSave, noExhibition)).toMatchObject({
      draftLabel: "Draft New Team", draft: "Start here · Draft ten cards", exhibitionAvailable: false,
    });
    expect(homeContext(buildProgressionFixture("partial"), noExhibition).draftLabel).toBe("Continue Draft");
    expect(homeContext({ ...buildProgressionFixture("opening"), pendingReview: true }, noExhibition).draftLabel).toBe("Continue Draft");
    for (const fixture of ["opening", "midway", "qualified", "registration"] as const) {
      expect(homeContext(buildProgressionFixture(fixture), noExhibition).draftLabel).toBe("Continue Qualifying");
    }
    expect(homeContext(buildProgressionFixture("severalTeams"), noExhibition).draftLabel).toBe("Draft New Team");
    expect(homeContext(buildProgressionFixture("partial"), noExhibition).draft).toMatch(/\d+\/10 drafted/);
    expect(homeContext(buildProgressionFixture("qualified"), noExhibition).draft).toBe("Register your team");
    expect(homeContext(buildProgressionFixture("pendingPackReceipt"), noExhibition).packs).toBe("Opening result ready");
  });

  it("keeps an Exhibition result or unreadable save reachable without a registered team", () => {
    const coach = buildProgressionFixture("rewardPending");
    const match = buildRewardExhibitionFixture("rewardPending", coach)!;
    expect(homeContext(emptySeriesSave, { ...noExhibition, notice: "corrupt" })).toMatchObject({
      exhibitionAvailable: true, exhibition: "Save needs attention",
    });
    expect(homeContext(emptySeriesSave, { match, rewardEligible: true })).toMatchObject({
      exhibitionAvailable: true, exhibition: "Reward pending",
    });
  });
});

it("describes the Core Set and production progression in the shared rules guide", () => {
  const page = renderToStaticMarkup(<HowToPlay />);
  for (const label of ["Player Cards", "Arena Cards", "Special Cards", "Shield", "Cover", "Inspire", "Enrage", "Rally",
    "Cryo Blast", "Continue Draft", "My Teams", "Play Match", "resume a saved match", "My Collection",
    "Edit Team", "Card Packs", "Win 10 matches before 3 defeats", "Every 3 wins with registered teams earn a Core Pack"]) {
    expect(page).toContain(label);
  }
});
