import { describe, expect, it, vi } from "vitest";
import { draftRoster, chooseAIDraftCard, qualifyingProfile, createAICoachProfile, draftAICoach, type AICoachProfile } from "./aiCoach";
import { CORE_DECK_SIZE, coreCardDefinition, validateCoreDeck } from "./coreSet";
import { createTeamDraft, selectDraftCard, type TeamDraftState } from "./teamDraft";

function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

const styles = ["Aggressive", "Defensive", "Tactical", "Balanced"] as const;
const coach = (draftingIntelligence: number, playingStyle: AICoachProfile["playingStyle"] = "Balanced") =>
  ({ draftingIntelligence, tacticalIntelligence: 50, playingStyle });

function runDraft(profile: AICoachProfile, seed: number, selectionRandom = seededRandom(41)) {
  const random = seededRandom(seed);
  let state = createTeamDraft(random);
  const offers = [];
  while (state.offer) {
    offers.push(state.offer);
    const choice = chooseAIDraftCard(state, profile, selectionRandom);
    const result = selectDraftCard(state, choice, random);
    if (!result.accepted) throw new Error(result.reason);
    state = result.state;
  }
  return { offers, roster: state.picks };
}

describe("AI Coach profile", () => {
  it.each([[0, 3, 10, 24], [4, 6, 20, 40], [7, 9, 35, 62]])(
    "separates Foundations First qualifying at %i–%i from professional tiers",
    (start, end, min, max) => {
      for (let wins = start; wins <= end; wins++) {
        const random = vi.fn().mockReturnValueOnce(0).mockReturnValueOnce(.9999).mockReturnValue(.6);
        expect(qualifyingProfile(wins, random)).toEqual({
          draftingIntelligence: min, tacticalIntelligence: max, playingStyle: "Tactical",
        });
        expect(createAICoachProfile(wins, () => .9999).tacticalIntelligence).toBeGreaterThan(max);
      }
    },
  );
  it.each([[0, 3, 10, 40], [4, 6, 30, 70], [7, 9, 60, 100]])(
    "uses inclusive bands at %i–%i victories",
    (start, end, min, max) => {
      for (let victories = start; victories <= end; victories++) {
        const random = vi.fn().mockReturnValueOnce(0).mockReturnValueOnce(0.9999).mockReturnValue(0.6);
        const generated = createAICoachProfile(victories, random);
        expect(generated).toEqual({ draftingIntelligence: min, tacticalIntelligence: max, playingStyle: "Tactical" });
        expect(Object.isFrozen(generated)).toBe(true);
        expect(random).toHaveBeenCalledTimes(3);
      }
    },
  );

  it("maps equal style intervals independently of both intelligence draws", () => {
    for (const [index, playingStyle] of styles.entries()) {
      for (const [draftRoll, tacticalRoll] of [[0.9999, 0], [0, 0.9999]]) {
        const random = vi.fn().mockReturnValueOnce(draftRoll).mockReturnValueOnce(tacticalRoll)
          .mockReturnValue((index + 0.5) / styles.length);
        expect(createAICoachProfile(4, random)).toEqual({
          draftingIntelligence: draftRoll ? 70 : 30,
          tacticalIntelligence: tacticalRoll ? 70 : 30,
          playingStyle,
        });
      }
    }
  });

  it("rejects unsupported victory counts and invalid random draws", () => {
    for (const victories of [-1, 2.5, 10, NaN]) expect(() => createAICoachProfile(victories, () => 0)).toThrow(RangeError);
    expect(() => createAICoachProfile(0, () => 1)).toThrow(RangeError);
  });
});

describe("AI Coach drafting", () => {
  it("reproduces profiles and legal ten-card rosters across 96 seeds in all three bands", () => {
    for (let seed = 1; seed <= 96; seed++) {
      const run = () => draftAICoach(seed % 10, {
        profile: seededRandom(seed), offers: seededRandom(seed + 100), selections: seededRandom(seed + 200),
      });
      const result = run();
      expect(run()).toEqual(result);
      expect(result.roster).toHaveLength(CORE_DECK_SIZE);
      expect(validateCoreDeck(result.roster).valid).toBe(true);
      expect(result.roster.slice(0, 3).map(coreCardDefinition)).toMatchObject([
        ...Array(3).fill({ category: "Player", classification: "Standard" }),
      ]);
      expect(result.roster.map(coreCardDefinition)).not.toContainEqual(expect.objectContaining({ classification: "Elite" }));
    }
  });

  it("uses the same Foundations First offers for AI and human Coaches", () => {
    const offers = seededRandom(13);
    let human = createTeamDraft(offers);
    const roster = draftRoster(coach(80), { offers: seededRandom(13), selections: seededRandom(7) },
      (offer, choice) => {
        expect(offer).toEqual(human.offer);
        const result = selectDraftCard(human, choice, offers);
        if (!result.accepted) throw new Error(result.reason);
        human = result.state;
      });
    expect(roster).toEqual(human.picks);
  });

  it("leaves offers independent of AI choices across all ten picks", () => {
    const expert = runDraft(coach(100, "Tactical"), 45);
    const alternative = expert.offers[0].findIndex((id) => id !== expert.roster[0]);
    const novice = runDraft(coach(0), 45, () => (alternative + 0.5) / expert.offers[0].length);
    expect(novice.offers[0]).toEqual(expert.offers[0]);
    expect(novice.roster[0]).not.toBe(expert.roster[0]);
    expect(novice.offers).toEqual(expert.offers);
    expect(novice.roster).not.toEqual(expert.roster);
    expect(novice.offers.slice(2)).toEqual(expert.offers.slice(2));
    const random = seededRandom(45);
    let state = createTeamDraft(random);
    for (const [index, card] of expert.roster.entries()) {
      expect(expert.offers[index]).toEqual(state.offer);
      expect(new Set(state.offer).size).toBe(4);
      if (index < 3) {
        expect(state.offer!.map((id) => coreCardDefinition(id)?.category)).toEqual(Array(4).fill("Player"));
      }
      const result = selectDraftCard(state, card, random);
      if (!result.accepted) throw new Error(result.reason);
      state = result.state;
    }
    expect(state.offer).toBeNull();
  });

  it("allows duplicate non-Elite selections and protects Player coverage on considered picks", () => {
    const repeated = draftAICoach(0, { profile: () => 0, offers: () => 0, selections: () => 0.85 });
    expect(repeated.roster.slice(3)).toEqual(Array(7).fill("core-021"));

    const state: TeamDraftState = {
      picks: ["core-014", "core-015", "core-002", "core-016", "core-016", "core-016", "core-021", "core-021", "core-021"],
      offer: ["core-006", "core-007", "core-028", "core-025"],
    };
    for (const style of styles) expect(chooseAIDraftCard(state, coach(100, style), () => 0.99)).toBe("core-007");
  });

  it("makes intelligence affect how often it values cards, with uniform random picks at zero", () => {
    const state = createTeamDraft(() => 0);
    expect([0.125, 0.375, 0.625, 0.875].map((roll) => chooseAIDraftCard(state, coach(0), () => roll))).toEqual(state.offer);
    const best = chooseAIDraftCard(state, coach(100), () => 0);
    const rolls = Array.from({ length: 100 }, (_, index) => (index + 0.5) / 100);
    const bestCounts = [0, 50, 100].map((intelligence) =>
      rolls.filter((roll) => chooseAIDraftCard(state, coach(intelligence), () => roll) === best).length);
    expect(bestCounts[0]).toBe(25);
    expect(bestCounts[1]).toBeGreaterThan(bestCounts[0]);
    expect(bestCounts[1]).toBeLessThan(bestCounts[2]);
    expect(bestCounts[2]).toBe(100);
  });

  it("lets style resolve a close choice without overruling a much stronger option", () => {
    const state: TeamDraftState = {
      rules: "foundations",
      // With all roles covered, the duplicate penalty puts a second Gill Brass close to Bront.
      picks: ["core-001", "core-003", "core-006"],
      offer: ["core-004", "core-003", "core-016", "core-025"],
    };
    expect(chooseAIDraftCard(state, coach(100, "Aggressive"), () => 0)).toBe("core-004");
    expect(chooseAIDraftCard(state, coach(100, "Tactical"), () => 0)).toBe("core-003");
    const strongerOption: TeamDraftState = { ...state, offer: ["core-003", "core-027", "core-016", "core-025"] };
    for (const style of styles) {
      expect(chooseAIDraftCard(strongerOption, coach(100, style), () => 0)).toBe("core-003");
    }
  });

  it.each([
    ["Ensnare", "core-004", "core-009", "core-003"],
    ["Counter", "core-010", "core-002", "core-004"],
    ["Retreat", "core-004", "core-002", "core-026"],
  ] as const)("values %s in a close considered pick and preserves a random Coach's choice",
    (_, anchor, alternative, candidate) => {
      const state: TeamDraftState = {
        rules: "foundations", picks: ["core-001", anchor, "core-027"],
        offer: [alternative, candidate, "core-016", "core-024"],
      };
      expect(chooseAIDraftCard(state, coach(100), () => 0)).toBe(candidate);
      expect(chooseAIDraftCard(state, coach(0), () => 0)).toBe(alternative);
    });
});
