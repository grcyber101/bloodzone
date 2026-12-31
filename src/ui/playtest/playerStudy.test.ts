import { describe, expect, it } from "vitest";
import { fighterTraits } from "../../engine/auras";
import { createBattle } from "../../engine/battle";
import { openingView } from "../../engine/cards";
import { CORE_SET } from "../../engine/coreSet";
import { resolveAction } from "../../engine/resolve";
import { draftCardPresentation, statOrder } from "../pixi/cardPresentation";
import { profiles } from "../coreProfiles";
import { studyPrint } from "./playerStudy";

describe("individual Player review", () => {
  it("prints all 17 identities without changing the live rules, prices or art keys", () => {
    const before = structuredClone(CORE_SET);
    const players = CORE_SET.filter(card => card.category === "Player");
    expect(new Set(players.map(p => p.name)).size).toBe(17);
    expect(new Set(Object.values(profiles).map(p => p.code)).size).toBe(17);
    const trials = [];
    for (const card of players) {
      const live = draftCardPresentation(card);
      const study = studyPrint(live);
      expect(study.name).toBe(card.classification === "Elite" ? live.name : profiles[card.id].role);
      expect(study.id).toBe(card.id);
      expect(study.abilities).toEqual(live.abilities);
      if (study.cost !== live.cost || statOrder.some(field => study.attributes![field] !== live.attributes![field]))
        trials.push(card.number);
      expect(live.name).toBe(card.name);
      expect(live.cost).toBe(card.cost);
      expect(live.attributes).toEqual(card.effect.attributes);
    }
    expect(trials).toEqual(["008", "009", "011", "013"]);
    expect(CORE_SET).toEqual(before);
  });

  it("checks the two expensive Elite openings the AI seldom uses", () => {
    const fill = (...cards: string[]) => [...cards, ...Array<string>(10 - cards.length).fill("core-001")];
    let state = createBattle(7, 7, { core: {
      blue: fill("core-014", "core-002"), red: fill("core-015"),
    } });
    for (const team of ["blue", "red"] as const) {
      const opening = state.resources[team].hand.slice(0, team === "blue" ? 2 : 1);
      for (const [i, card] of opening.entries()) {
        state = resolveAction(state, { type: "play-card", cardId: card.id, target: {
          x: 3 + i, y: team === "blue" ? 6 : 0,
        } }).state;
      }
      expect(openingView(state, team).resources[team].actions).toBe(0);
      state = resolveAction(state, { type: "commit-setup" }, () => "red").state;
    }
    const kip = state.units.find(u => u.kind === "core-002")!;
    expect(fighterTraits(state, kip).protectedBy?.kind).toBe("core-014");
    const star = state.units.find(u => u.kind === "core-015")!;
    expect(fighterTraits(state, star).attributes.attack).toBe(8);
    expect(fighterTraits(state, { ...star, defence: 19 }).attributes.attack).toBe(10);
  });
});
