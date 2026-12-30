import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { emptySeriesSave } from "./draft/draftSeriesStorage";
import { buildProgressionFixture, buildRewardExhibitionFixture } from "./playtest/progressionFixtures";
import { homeContext } from "./menuContext";
import { HowToPlay } from "./HowToPlay";

const noExhibition = { match: null, rewardEligible: false };

describe("main menu context", () => {
  it("guides a new Coach and identifies draft, qualification and slot limits", () => {
    expect(homeContext(emptySeriesSave, noExhibition)).toMatchObject({
      draftLabel: "Draft New Team", draft: "Start here · Draft ten cards", exhibitionAvailable: false,
    });
    expect(homeContext(buildProgressionFixture("partial"), noExhibition).draftLabel).toBe("Continue Draft");
    expect(homeContext({ ...buildProgressionFixture("opening"), pendingReview: true }, noExhibition).draftLabel).toBe("Continue Draft");
    for (const fixture of ["opening", "midway"] as const) {
      expect(homeContext(buildProgressionFixture(fixture), noExhibition).draftLabel).toBe("Continue Qualifying");
    }
    expect(homeContext(buildProgressionFixture("severalTeams"), noExhibition).draftLabel).toBe("Draft New Team");
    expect(homeContext(buildProgressionFixture("partial"), noExhibition).draft).toMatch(/\d+\/10 drafted/);
    expect(homeContext(buildProgressionFixture("qualified"), noExhibition).draft).toBe("Register your team");
    for (const id of ["qualified", "pendingSigning", "registration"] as const)
      expect(homeContext(buildProgressionFixture(id), noExhibition).draftLabel).toBe("Continue Registration");
    expect(homeContext(buildProgressionFixture("full"), noExhibition).full).toBe(true);
  });

  it("shows registered franchises in permanent order, skipping vacancies and active campaigns", () => {
    const gap = buildProgressionFixture("showcaseGap");
    const menu = homeContext({ ...gap, teams: [...gap.teams].reverse() }, noExhibition);
    expect(menu.registered.map(({ slot, team }) => [slot, team.name])).toEqual([[1, "Void Reapers"], [3, "Iron Vipers"]]);
    expect(menu.full).toBe(false);
    expect(menu.recovery).toBe(false);
    expect(homeContext(emptySeriesSave, noExhibition).registered).toEqual([]);
    for (const id of ["showcaseDraft", "showcaseQualifying", "showcaseRegistration"] as const) {
      const context = homeContext(buildProgressionFixture(id), noExhibition);
      expect(context.registered.map(({ slot }) => slot)).toEqual([1]);
      expect(context.draftLabel).toMatch(/^Continue /);
    }
    const full = homeContext(buildProgressionFixture("proReview"), noExhibition);
    expect(full.registered).toHaveLength(3);
    expect(full.full).toBe(true);
  });

  it("keeps an Exhibition result or unreadable save reachable without a registered team", () => {
    const coach = buildProgressionFixture("rewardPending");
    const match = buildRewardExhibitionFixture("rewardPending", coach)!;
    expect(homeContext(coach, { match, rewardEligible: true }).recovery).toBe(false);
    expect(homeContext(emptySeriesSave, { ...noExhibition, notice: "corrupt" })).toMatchObject({
      recovery: true, exhibition: "Save needs attention",
    });
    expect(homeContext(emptySeriesSave, { match, rewardEligible: true })).toMatchObject({
      recovery: true, exhibition: "Reward pending",
    });
  });
});

it("describes the Core Set and production progression in the shared rules guide", () => {
  const page = renderToStaticMarkup(<HowToPlay />);
  for (const label of ["Player Cards", "Arena Cards", "Special Cards", "Shield", "Cover", "Inspire", "Enrage", "Rally",
    "Cryo Blast", "Continue Draft", "registered team on the Main Menu", "Locker Room", "Compete", "resume a match", "if broadcasts are off", "Continue Registration",
    "permanent trade", "three team slots", "Win 10 matches before 3 defeats", "Daily Sponsorship"]) {
    expect(page).toContain(label);
  }
});
