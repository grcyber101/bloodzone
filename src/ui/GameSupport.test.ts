import { describe, expect, it } from "vitest";
import { fighterTraits } from "../engine/auras";
import { canCommitSetup, openingView } from "../engine/cards";
import { CORE_SET, validateCoreDeck } from "../engine/coreSet";
import { resolveAction } from "../engine/resolve";
import { profiles } from "./coreProfiles";
import { trainingMatch } from "./GameSupport";

describe("Coaching", () => {
  it("has unique name strips and a play for each recruit", () => {
    const players = CORE_SET.filter(c => c.category === "Player");
    const codes = new Set(players.map(c => profiles[c.id].code));
    expect(codes.size).toBe(players.length);
    for (const card of players) {
      expect(profiles[card.id].code.length).toBeLessThanOrEqual(4);
      expect(profiles[card.id].play).toBeTruthy();
    }
  });

  it.each(["core-007", "core-008"])("can open beside Iris with %s and restart with a fresh hand", partner => {
    const initial = trainingMatch();
    for (const side of Object.values(initial.resources)) {
      expect(validateCoreDeck(side.hand.map(c => c.definitionId)).valid).toBe(true);
    }
    let state = initial;
    for (const [index, id] of ["core-005", partner].entries()) {
      const cardId = state.resources.blue.hand.find(c => c.definitionId === id)!.id;
      state = resolveAction(state, { type: "play-card", cardId, target: { x: index + 2, y: state.height - 1 } }).state;
    }
    expect(canCommitSetup(state)).toBe(true);
    const board = openingView(state, "blue");
    expect(board.resources.blue.actions).toBe(0);
    const iris = fighterTraits(board, board.units.find(u => u.kind === "core-005")!);
    expect(iris.attributes.attack).toBe(partner === "core-008" ? 7 : 6);
    expect(iris.protectedBy?.kind).toBe(partner === "core-007" ? partner : undefined);
    expect(trainingMatch().resources).toEqual(initial.resources);
    expect(trainingMatch().setup.blue.plays).toEqual([]);
  });
});
