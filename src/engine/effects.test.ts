import { describe, expect, it } from "vitest";
import { createBattle } from "./battle";
import { resolveEffects, type DamageEffect } from "./effects";
import { resolveAction } from "./resolve";
import type { Battle, Unit } from "./types";

const cyan: Unit = {
  id: "cyan", player: "blue", kind: "runner", x: 0, y: 0,
  movement: 3, range: 2, attack: 3, defence: 3, maxDefence: 8,
};
const magenta: Unit = { ...cyan, id: "magenta", player: "red", x: 1 };
const combat: Battle = { ...createBattle(), phase: "combat", units: [cyan, magenta] };
const attack: DamageEffect = { kind: "direct-attack", source: cyan, targetId: magenta.id, amount: 3 };
const recoil: DamageEffect = { kind: "ability", source: magenta, targetId: cyan.id, amount: 3 };

describe("damage transactions", () => {
  it("preserves a positive Defence pool on zero damage and reports the attempt", () => {
    const result = resolveEffects(combat, [{ ...attack, amount: 0 }]);
    expect(result.state.units).toEqual(combat.units);
    expect(result.waves[0].damage[0]).toMatchObject({ attempted: 0, actual: 0, absorbed: 0, knockout: false });
  });

  it("applies queued effects deterministically and removes simultaneous knockouts together", () => {
    const queue = [{ ...attack, amount: 2 }, recoil, { ...attack, kind: "ability" as const, amount: 2 }];
    const result = resolveEffects(combat, queue);
    expect(resolveEffects(combat, queue)).toEqual(result);
    const [wave] = result.waves;
    expect(wave.snapshot.units).toEqual([cyan, magenta]);
    expect(wave.damage.map(({ kind, source, targetId, actual, knockout }) => [kind, source.id, targetId, actual, knockout]))
      .toEqual([
        ["direct-attack", cyan.id, magenta.id, 2, false],
        ["ability", magenta.id, cyan.id, 3, true],
        ["ability", cyan.id, magenta.id, 1, true],
      ]);
    expect(wave.state).toMatchObject({ phase: "combat", winner: null, units: [] });
    expect(result.state).toMatchObject({ phase: "complete", winner: "draw", units: [] });
    expect(resolveAction(result.state, { type: "end-turn" }).state).toBe(result.state);
  });

  it("keeps resolving after apparent victory and captures the defeated fighter as an effect source", () => {
    const victim: Unit = { ...magenta, abilities: [{
      origin: "innate",
      definition: {
        kind: "aftershock", trigger: "knocked-out",
        targeting: { mode: "automatic", target: "attacker" },
        effect: { type: "damage", amount: 3 },
      },
    }] };
    const battle = { ...combat, units: [cyan, victim] };
    const result = resolveEffects(battle, [attack]);
    expect(result.waves[0].state).toMatchObject({ phase: "combat", winner: null, units: [cyan] });

    expect(result.waves[1].snapshot).toBe(result.waves[0].state);
    expect(result.waves[1].damage[0]).toMatchObject({
      kind: "ability", source: victim, targetBefore: cyan, attempted: 3, actual: 3, absorbed: 0, knockout: true,
    });
    expect(result.state).toMatchObject({ phase: "complete", winner: "draw" });
    expect(battle.units).toEqual([cyan, victim]);
  });

  it("does not resolve combat damage or evaluate an empty setup as a draw", () => {
    const setup = createBattle();
    const result = resolveEffects(setup, [attack]);
    expect(result.state).toMatchObject({ phase: "setup", winner: null });
    expect(setup).toMatchObject({ phase: "setup", winner: null, units: [] });
  });
});
