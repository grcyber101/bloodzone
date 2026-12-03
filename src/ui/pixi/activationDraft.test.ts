import { describe, expect, it } from "vitest";
import { createBattle } from "../../engine/battle";
import { previewActivation } from "../../engine/preview";
import type { Battle, Unit } from "../../engine/types";
import { advanceActivation } from "./activationDraft";

describe("advancing a fighter activation", () => {
  const fighter: Unit = { id: "cyan", player: "blue", kind: "brawler", x: 1, y: 1, movement: 2, range: 1, attack: 5, defence: 12 };
  const opponent: Unit = { ...fighter, id: "magenta", player: "red", x: 3 };
  const battle: Battle = { ...createBattle(), phase: "combat", obstacles: [], units: [fighter, opponent] };
  const selected = previewActivation(battle, null, { type: "select", unitId: fighter.id });

  it("waits for the player's target when a move opens a shot", () => {
    const moved = advanceActivation(battle, selected, { type: "move", target: { x: 2, y: 1 } });
    expect(moved?.state.activation?.stage).toBe("attack");
    expect(moved?.confirmation).toBeUndefined();
    const review = advanceActivation(battle, moved, { type: "attack", unitId: opponent.id });
    expect(review?.confirmation).toBeDefined();
    expect(review?.confirmation?.events.map((event) => event.kind)).toEqual(["move", "shot", "damage"]);
  });

  it("goes straight to confirmation after moving or holding without a legal shot", () => {
    const moved = advanceActivation(battle, selected, { type: "move", target: { x: 0, y: 1 } });
    const held = advanceActivation(battle, selected, { type: "hold" });
    expect(moved?.confirmation?.events.map((event) => event.kind)).toEqual(["move"]);
    expect(held?.confirmation?.events).toEqual([]);
    expect(moved?.confirmation?.state.completed).toEqual([fighter.id]);
    expect(battle.units).toEqual([fighter, opponent]);
    expect(battle.completed).toEqual([]);
  });
});
