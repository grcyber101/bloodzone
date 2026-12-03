import { describe, expect, it } from "vitest";
import { createBattle } from "../../engine/battle";
import { previewActivation } from "../../engine/preview";
import type { Battle, Unit } from "../../engine/types";
import { backOneStep } from "./activationDraft";

describe("revising a fighter activation", () => {
  const fighter: Unit = { id: "cyan", player: "blue", kind: "brawler", x: 1, y: 1, movement: 2, range: 1, attack: 5, defence: 12 };
  const opponent: Unit = { ...fighter, id: "magenta", player: "red", x: 3 };
  const battle: Battle = { ...createBattle(), phase: "combat", obstacles: [], units: [fighter, opponent] };
  const selected = previewActivation(battle, null, { type: "select", unitId: fighter.id });

  it("returns from shot review to targeting and keeps the planned movement", () => {
    const moved = previewActivation(battle, selected, { type: "move", target: { x: 2, y: 1 } });
    const review = previewActivation(battle, moved, { type: "attack", unitId: opponent.id });
    expect(review?.confirmation).toBeDefined();
    const targeting = backOneStep(battle, review);
    expect(targeting).toEqual(moved);
    const revised = previewActivation(battle, targeting, { type: "pass" });
    expect(revised?.confirmation?.events.map((event) => event.kind)).toEqual(["move"]);
    expect(battle.units).toEqual([fighter, opponent]);
    expect(battle.completed).toEqual([]);
  });

  it("returns to the original tile to revise a move or hold", () => {
    const moved = previewActivation(battle, selected, { type: "move", target: { x: 2, y: 1 } });
    const held = previewActivation(battle, selected, { type: "hold" });
    expect(moved?.state.activation?.stage).toBe("attack");
    expect(held?.state.activation?.stage).toBe("attack");
    expect(backOneStep(battle, moved)).toEqual(selected);
    expect(backOneStep(battle, held)).toEqual(selected);
    expect(backOneStep(battle, selected)).toBe(selected);
  });
});
