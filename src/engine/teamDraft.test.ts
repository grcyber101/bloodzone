import { describe, expect, it, vi } from "vitest";
import { CORE_DECK_SIZE, coreCardDefinition, validateCoreDeck } from "./coreSet";
import { createTeamDraft, isTeamDraftState, selectDraftCard, type TeamDraftState } from "./teamDraft";

function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function pick(state: TeamDraftState, index: number, random: () => number) {
  const result = selectDraftCard(state, state.offer![index], random);
  if (!result.accepted) throw new Error(result.reason);
  return result.state;
}

describe("Team Draft", () => {
  it("partitions all 100 percentile boundaries into four mixed offers with at most one Arena", () => {
    const zero = () => 0;
    const third = pick(pick(createTeamDraft(zero), 0, zero), 0, zero);
    const counts: Record<string, number> = {};
    for (let percentile = 0; percentile < 100; percentile++) {
      const rng = vi.fn(zero).mockReturnValueOnce(percentile / 100);
      const offer = pick(third, 0, rng).offer!;
      expect(rng).toHaveBeenCalledTimes(5);
      expect(new Set(offer).size).toBe(4);
      const key = offer.map(id => coreCardDefinition(id)!.category[0]).join("");
      counts[key] = (counts[key] ?? 0) + 1;
    }
    expect(counts).toEqual({ PPAS: 50, PPPA: 15, PPPS: 15, PASS: 20 });
    expect(isTeamDraftState({ ...third, offer: ["core-001","core-002","core-003","core-011"] })).toBe(false);
    expect(isTeamDraftState({ ...third, picks: [...third.picks, "core-001"] })).toBe(false);
  });

  it("honours the second Arena in a saved offer and draws the new mix on the next pick", () => {
    const saved = {
      rules: "foundations", picks: ["core-001", "core-001", "core-003", "core-016"],
      offer: ["core-004", "core-016", "core-017", "core-021"],
    };
    const restored: unknown = JSON.parse(JSON.stringify(saved));
    if (!isTeamDraftState(restored)) throw new Error("Saved two-Arena offer rejected");
    const rng = vi.fn(() => 0).mockReturnValueOnce(0.99);
    const next = pick(restored, 2, rng);
    expect(restored).toEqual(saved);
    expect(next.picks).toEqual([...saved.picks, "core-017"]);
    expect(next.offer).toEqual(["core-001", "core-016", "core-021", "core-022"]);
    expect(rng).toHaveBeenCalledTimes(5);
  });

  it("preserves legacy Elite offers and excludes only the first selected Elite", () => {
    const low = () => 0;
    const high = () => 0.99;
    const initial = createTeamDraft(low, "legacy");
    expect(initial.offer).toEqual(["core-011", "core-012", "core-013", "core-014"]);
    expect(createTeamDraft(high, "legacy").offer).toEqual(["core-015", "core-014", "core-013", "core-012"]);
    expect(pick(initial, 1, high)).toEqual({
      rules: "legacy", picks: ["core-012"], offer: ["core-015", "core-014", "core-013", "core-011"],
    });
    expect(initial.picks).toEqual([]);
  });

  it("allows repeated Standard, Arena and Special picks and does not carry prior choices into mixed offers", () => {
    const random = () => 0;
    const initial = createTeamDraft(random);
    const second = pick(initial, 0, random);
    const third = pick(second, 0, random);
    const mixed = pick(third, 0, random);
    expect(pick(third, 1, random).offer).toEqual(mixed.offer);
    for (const index of [0, 2, 3]) {
      const next = pick(mixed, index, random);
      expect(next.offer).toEqual(mixed.offer);
      expect(pick(next, index, random).picks.slice(-2)).toEqual([mixed.offer![index], mixed.offer![index]]);
    }
  });

  it("rejects unknown, reserved and unoffered IDs without using randomness or changing the state", () => {
    const state = createTeamDraft(() => 0);
    const unused = vi.fn(() => 0.5);
    for (const id of ["", "core-015", "core-006", "core-018", "runner"]) {
      const result = selectDraftCard(state, id, unused);
      expect(result).toEqual({ accepted: false, reason: "not-offered", state });
      expect(result.state).toBe(state);
    }
    const second = pick(state, 0, unused);
    unused.mockClear();
    expect(selectDraftCard(second, "core-011", unused)).toEqual({ accepted: false, reason: "not-offered", state: second });
    expect(unused).not.toHaveBeenCalled();
  });

  it("can round-trip an open offer and validates restored state without replacing it", () => {
    const random = seededRandom(71);
    const start = createTeamDraft(random);
    const second = pick(start, 0, random);
    const saved = pick(second, 0, random);
    const restored: unknown = JSON.parse(JSON.stringify(saved));
    if (!isTeamDraftState(restored)) throw new Error("Saved draft failed validation");
    expect(restored).toEqual(saved);
    expect(pick(restored, 3, seededRandom(31))).toEqual(pick(saved, 3, seededRandom(31)));
    expect(restored.offer).toEqual(saved.offer);
    const invalid = [
      { ...saved, offer: null },
      { ...saved, offer: [saved.offer![0], ...saved.offer!.slice(0, 3)] },
      { ...saved, offer: [...saved.offer!.slice(0, 2), "core-018", saved.offer![3]] },
      { ...saved, picks: [saved.picks[0], "core-011"] },
      { ...second, offer: ["core-021", ...second.offer!.slice(0, 3)] },
      { ...saved, picks: [...saved.picks, "runner"] },
    ];
    for (const value of invalid) expect(isTeamDraftState(value)).toBe(false);
    const missingOffer = { ...saved, offer: null };
    const unused = vi.fn(random);
    expect(selectDraftCard(missingOffer, saved.offer![0], unused)).toEqual({
      accepted: false, reason: "invalid-state", state: missingOffer,
    });
    expect(unused).not.toHaveBeenCalled();
  });

  it("completes legal ten-card decks across 64 deterministic seeds and stops drawing after the ninth pick", () => {
    for (let seed = 1; seed <= 64; seed++) {
      const random = seededRandom(seed);
      const unused = vi.fn(random);
      let state = createTeamDraft(random);
      for (let index = 0; index < CORE_DECK_SIZE; index++) {
        const { offer, picks } = state;
        expect(picks).toHaveLength(index);
        expect(offer).toHaveLength(4);
        expect(new Set(offer).size).toBe(4);
        const categories = offer!.map((id) => {
          const card = coreCardDefinition(id);
          return card?.category === "Player" ? card.classification : card?.category;
        });
        expect(categories).not.toContain("Elite");
        if (index < 3) expect(categories).toEqual(Array(4).fill("Standard"));
        else expect(categories.filter(category => category === "Arena").length).toBeLessThanOrEqual(1);
        expect(isTeamDraftState(state)).toBe(true);
        state = pick(state, (index + seed) % 4, index === CORE_DECK_SIZE - 1 ? unused : random);
      }
      expect(state.picks).toHaveLength(10);
      expect(state.offer).toBeNull();
      expect(validateCoreDeck(state.picks).valid).toBe(true);
      expect(isTeamDraftState(JSON.parse(JSON.stringify(state)))).toBe(true);
      expect(selectDraftCard(state, state.picks[0], unused)).toEqual({ accepted: false, reason: "complete", state });
      expect(unused).not.toHaveBeenCalled();
    }
  });

  it.each([-0.1, 1, NaN, Infinity])("rejects an invalid random value of %s", (roll) => {
    expect(() => createTeamDraft(() => roll)).toThrow(RangeError);
  });
});
