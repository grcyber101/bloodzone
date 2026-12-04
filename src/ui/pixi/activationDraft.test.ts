import { describe, expect, it } from "vitest";
import { createBattle } from "../../engine/battle";
import { previewActivation } from "../../engine/preview";
import type { Battle, Unit } from "../../engine/types";
import { advanceActivation } from "../../engine/activationPlan";

describe("advancing a fighter activation", () => {
  const fighter: Unit = { id: "cyan", player: "blue", kind: "brawler", x: 1, y: 1, movement: 2, range: 1, attack: 5, defence: 12, maxDefence: 12 };
  const opponent: Unit = { ...fighter, id: "magenta", player: "red", x: 3 };
  const battle: Battle = { ...createBattle(), phase: "combat", obstacles: [], units: [fighter, opponent] };
  const selected = previewActivation(battle, null, { type: "select", unitId: fighter.id });

  it("previews a clear diagonal shot from the current square with or without Hold", () => {
    const target = { ...opponent, x: 2, y: 2 };
    const field = { ...battle, units: [fighter, target] };
    const active = advanceActivation(field, null, { type: "select", unitId: fighter.id });
    const held = advanceActivation(field, active, { type: "hold" });
    expect(held?.state.activation?.stage).toBe("attack");
    const attack = { type: "attack", unitId: target.id } as const;
    const shot = advanceActivation(field, active, attack);
    expect(shot).toEqual(advanceActivation(field, held, attack));
    expect(shot?.confirmation?.events.map((event) => event.kind)).toEqual(["shot", "damage"]);
    expect(shot?.confirmation?.state.units).toEqual([fighter, { ...target, defence: 7 }]);
  });

  it("keeps the move preview open for blocked shots until the fighter has a clear line", () => {
    const target = { ...opponent, x: 2, y: 2 };
    const field = { ...battle, units: [fighter, target], obstacles: [{ x: 2, y: 1 }] };
    const active = advanceActivation(field, null, { type: "select", unitId: fighter.id });
    const attack = { type: "attack", unitId: target.id } as const;
    expect(advanceActivation(field, active, attack)).toBe(active);
    const moved = advanceActivation(field, active, { type: "move", target: { x: 1, y: 2 } });
    expect(advanceActivation(field, moved, attack)?.confirmation?.events.map((event) => event.kind))
      .toEqual(["move", "shot", "damage"]);
  });

  it("prepares a movement-only confirmation even when a move opens a shot", () => {
    const moved = advanceActivation(battle, selected, { type: "move", target: { x: 2, y: 1 } });
    expect(moved?.state.activation?.stage).toBe("attack");
    expect(moved?.confirmation?.events.map((event) => event.kind)).toEqual(["move"]);
    const review = advanceActivation(battle, moved, { type: "attack", unitId: opponent.id });
    expect(review?.confirmation).toBeDefined();
    expect(review?.confirmation?.events.map((event) => event.kind)).toEqual(["move", "shot", "damage"]);
  });

  it("toggles the planned target off and restores the movement-only confirmation", () => {
    const destination = { x: 2, y: 1 };
    const move = advanceActivation(battle, selected, { type: "move", target: destination });
    const attack = { type: "attack", unitId: opponent.id } as const;
    const shot = advanceActivation(battle, move, attack);
    expect(shot?.attacks?.[0]?.targetId).toBe(opponent.id);
    expect(shot?.confirmation?.state.units[1].defence).toBe(7);

    const cleared = advanceActivation(battle, shot, attack);
    expect(cleared).toEqual(move);
    expect(cleared?.confirmation?.state.units[1]).toEqual(opponent);
    expect(advanceActivation(battle, cleared, attack)).toEqual(shot);
    expect(battle.units).toEqual([fighter, opponent]);
    expect(battle.completed).toEqual([]);
  });

  it("can deselect a stationary shot and confirm holding position", () => {
    const adjacent = { ...opponent, x: 2 };
    const field = { ...battle, units: [fighter, adjacent] };
    const active = advanceActivation(field, null, { type: "select", unitId: fighter.id });
    const attack = { type: "attack", unitId: opponent.id } as const;
    const shot = advanceActivation(field, active, attack);
    const cleared = advanceActivation(field, shot, attack);
    expect(cleared).toEqual(advanceActivation(field, active, { type: "hold" }));
    expect(cleared?.confirmation?.events).toEqual([]);
  });

  it("rebuilds each revised destination from the starting square and can return there", () => {
    const first = advanceActivation(battle, selected, { type: "move", target: { x: 0, y: 1 } });
    const revised = advanceActivation(battle, first, { type: "move", target: { x: 2, y: 1 } });
    expect(revised?.state.units[0]).toMatchObject({ x: 2, y: 1 });
    expect(revised?.movement.map((event) => event.actions[0].from)).toEqual([{ x: 1, y: 1 }]);
    const returned = advanceActivation(battle, revised, { type: "move", target: { x: 1, y: 1 } });
    expect(returned?.state.units[0]).toEqual(fighter);
    expect(returned?.confirmation?.events).toEqual([]);
    expect(battle.units[0]).toEqual(fighter);
    expect(battle.completed).toEqual([]);
  });

  it("keeps a legal shot after a move, accepts a new target, and clears a shot that goes out of range", () => {
    const second = { ...opponent, id: "second", x: 2, y: 3 };
    const field = { ...battle, units: [fighter, opponent, second] };
    const active = advanceActivation(field, null, { type: "select", unitId: fighter.id });
    const moved = advanceActivation(field, active, { type: "move", target: { x: 2, y: 1 } });
    const shot = advanceActivation(field, moved, { type: "attack", unitId: opponent.id });
    const revised = advanceActivation(field, shot, { type: "move", target: { x: 2, y: 2 } });
    expect(revised?.attacks?.[0]?.targetId).toBe(opponent.id);
    const retargeted = advanceActivation(field, revised, { type: "attack", unitId: second.id });
    expect(retargeted?.attacks?.[0]?.targetId).toBe(second.id);
    expect(retargeted?.confirmation?.state.units.map((unit) => unit.defence)).toEqual([12, 12, 7]);
    const cleared = advanceActivation(field, retargeted, { type: "move", target: { x: 1, y: 1 } });
    expect(cleared?.attacks?.[0]?.targetId).toBeUndefined();
    expect(cleared?.confirmation?.events).toEqual([]);
    // Cancelling drops the draft and leaves the input battle intact.
    expect(field.units).toEqual([fighter, opponent, second]);
    expect(field.completed).toEqual([]);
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
