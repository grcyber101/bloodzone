import { describe, expect, it } from "vitest";
import { assertValidBattle, createBattle } from "./battle";
import { RULES, UNIT_DEFINITIONS as D } from "./config";
import { findPath, legalOrder } from "./movement";
import { resolveAction, resolveTurn } from "./resolve";
import { playerView } from "./playerView";
import { planAI } from "./ai";
import type { Battle, Order, Orders, Player, Unit, UnitKind } from "./types";

const u = (
  id: string,
  player: Player,
  x: number,
  y: number,
  kind: UnitKind = "brawler",
  defence = D[kind].defence,
): Unit => ({ id, player, x, y, kind, defence });
const field = (...units: Unit[]): Battle => ({
  width: 8,
  height: 8,
  units,
  obstacles: [],
  turn: 1,
  contacts: [],
  winner: null,
});
const move = (x: number, y: number): Order => ({
  type: "move",
  target: { x, y },
});
const attack = (x: number, y: number): Order => ({
  type: "attack",
  target: { x, y },
});
const resolve = (b: Battle, orders: Orders = {}) => resolveTurn(b, orders);
const get = (b: Battle, id: string) => b.units.find((v) => v.id === id)!;

describe("orders and paths", () => {
  it("creates symmetric deployments and configurable dimensions", () => {
    const b = createBattle();
    expect(b.units).toHaveLength(8);
    expect(b.obstacles).toEqual([{ x: 2, y: 3 }, { x: 5, y: 4 }]);
    assertValidBattle(b);
    expect(createBattle(10, 6)).toMatchObject({ width: 10, height: 6 });
    expect(() => createBattle(3, 8)).toThrow();
    const blue = b.units.filter((unit) => unit.player === "blue");
    const red = b.units.filter((unit) => unit.player === "red");
    expect(
      blue.map(({ x, y, kind }) => ({
        x: b.width - 1 - x,
        y: b.height - 1 - y,
        kind,
      })),
    ).toEqual(red.map(({ x, y, kind }) => ({ x, y, kind })));
  });
  it("allows all eight adjacent moves and rejects distant, self, fractional and off-board destinations", () => {
    const a = u("a", "blue", 2, 2);
    const b = field(a);
    expect(legalOrder(b, a, move(2, 3))).toBe(true);
    for (const [x, y] of [
      [1, 1],
      [2, 1],
      [3, 1],
      [1, 2],
      [3, 2],
      [1, 3],
      [2, 3],
      [3, 3],
    ])
      expect(legalOrder(b, a, move(x, y))).toBe(true);
    for (const p of [
      [4, 4],
      [2, 2],
      [-1, 2],
      [8, 2],
      [2.5, 2],
    ])
      expect(legalOrder(b, a, move(p[0], p[1]))).toBe(false);
  });
  it("limits runner to three eight-way steps and uses deterministic BFS", () => {
    const a = u("a", "blue", 3, 3, "runner");
    const b = field(a);
    expect(findPath(b, a, { x: 5, y: 2 })).toEqual([
      { x: 4, y: 3 },
      { x: 5, y: 2 },
    ]);
    expect(findPath(b, a, { x: 7, y: 3 })).toBeNull();
    expect(findPath(b, a, { x: 6, y: 6 })).toHaveLength(3);
    expect(findPath(b, a, { x: 7, y: 7 })).toBeNull();
  });
  it("rejects illegal engine orders without mutating its input", () => {
    const b = field(u("a", "blue", 1, 1), u("z", "red", 7, 7));
    const original = structuredClone(b);
    expect(get(resolve(b, { a: move(6, 6) }).state, "a")).toMatchObject({
      x: 1,
      y: 1,
    });
    expect(b).toEqual(original);
  });
  it("does not route through enemy characters", () => {
    const a = u("a", "blue", 1, 1, "runner");
    const b = field(a, u("z", "red", 2, 1));
    const detour = findPath(b, a, { x: 4, y: 1 });
    expect(detour).toHaveLength(3);
    expect(detour).not.toContainEqual({ x: 2, y: 1 });
    expect(findPath(b, a, { x: 2, y: 1 })).toEqual([{ x: 2, y: 1 }]);
  });
});

describe("simultaneous movement and occupancy", () => {
  it("stops all friendly contenders for an empty destination", () => {
    const b = field(
      u("a", "blue", 1, 2),
      u("c", "blue", 3, 2),
      u("z", "red", 7, 7),
    );
    const result = resolve(b, { a: move(2, 2), c: move(2, 2) });
    expect(get(result.state, "a").x).toBe(1);
    expect(get(result.state, "c").x).toBe(3);
    expect(result.events.some((e) => e.kind === "blocked")).toBe(true);
  });
  it("permits friendly vacating chains", () => {
    const b = field(
      u("a", "blue", 1, 1),
      u("c", "blue", 2, 1),
      u("z", "red", 7, 7),
    );
    const { state } = resolve(b, { a: move(2, 1), c: move(3, 1) });
    expect(get(state, "a").x).toBe(2);
    expect(get(state, "c").x).toBe(3);
  });
  it("blocks an entire friendly chain ending at a holding formation", () => {
    const b = field(
      u("a", "blue", 1, 1),
      u("c", "blue", 2, 1),
      u("d", "blue", 3, 1),
      u("z", "red", 7, 7),
    );
    const { state } = resolve(b, { a: move(2, 1), c: move(3, 1) });
    expect(get(state, "a").x).toBe(1);
    expect(get(state, "c").x).toBe(2);
  });
  it("allows friendly swaps without transient double occupancy", () => {
    const b = field(
      u("a", "blue", 1, 1),
      u("c", "blue", 2, 1),
      u("z", "red", 7, 7),
    );
    const result = resolve(b, { a: move(2, 1), c: move(1, 1) });
    expect(get(result.state, "a").x).toBe(2);
    expect(get(result.state, "c").x).toBe(1);
    result.events.forEach((e) => assertValidBattle(e.state));
  });
  it("engages opponents converging on an empty tile and leaves it empty when both survive", () => {
    const { state } = resolve(
      field(u("a", "blue", 1, 2), u("z", "red", 3, 2)),
      { a: move(2, 2), z: move(2, 2) },
    );
    expect(state.units.map((v) => [v.x, v.defence])).toEqual([
      [1, 5],
      [3, 5],
    ]);
  });
  it("admits only the survivor into a contested empty tile", () => {
    const { state } = resolve(
      field(u("a", "blue", 1, 2), u("z", "red", 3, 2, "brawler", 3)),
      { a: move(2, 2), z: move(2, 2) },
    );
    expect(state.units).toHaveLength(1);
    expect(get(state, "a")).toMatchObject({ x: 2, defence: 5 });
  });
  it("leaves a contested tile empty when both combatants die", () => {
    const { state } = resolve(
      field(
        u("a", "blue", 1, 2, "brawler", 3),
        u("z", "red", 3, 2, "brawler", 3),
      ),
      { a: move(2, 2), z: move(2, 2) },
    );
    expect(state.units).toHaveLength(0);
    expect(state.winner).toBe("draw");
  });
  it("prevents opposing swaps and exchanges damage simultaneously", () => {
    const { state } = resolve(
      field(u("a", "blue", 1, 1), u("z", "red", 2, 1)),
      { a: move(2, 1), z: move(1, 1) },
    );
    expect(get(state, "a")).toMatchObject({ x: 1, defence: 5 });
    expect(get(state, "z")).toMatchObject({ x: 2, defence: 5 });
  });
  it("catches an opposing occupant even when it tries to vacate that step", () => {
    const { state } = resolve(
      field(u("a", "blue", 1, 1), u("z", "red", 2, 1)),
      { a: move(2, 1), z: move(3, 1) },
    );
    expect(get(state, "z")).toMatchObject({ x: 2, defence: 5 });
  });
  it("resolves mixed three-way destination conflicts without overlap", () => {
    const b = field(
      u("a", "blue", 1, 2),
      u("c", "blue", 3, 2),
      u("z", "red", 2, 1),
    );
    const result = resolve(b, { a: move(2, 2), c: move(2, 2), z: move(2, 2) });
    expect(get(result.state, "z")).toMatchObject({ x: 2, y: 2, defence: 8 });
    result.events.forEach((e) => assertValidBattle(e.state));
  });
  it("rejects an already-overlapping battlefield", () => {
    expect(() =>
      resolve(field(u("a", "blue", 1, 1), u("z", "red", 1, 1))),
    ).toThrow(/Multiple/);
  });
});

describe("melee", () => {
  it("advances into the tile of a destroyed enemy and stops further movement", () => {
    const { state } = resolve(
      field(
        u("a", "blue", 1, 1, "runner"),
        u("z", "red", 2, 1, "brawler", 4),
      ),
      { a: move(2, 1) },
    );
    expect(get(state, "a")).toMatchObject({ x: 2, defence: 3 });
    expect(state.winner).toBe("blue");
  });
  it("sustains established adjacent engagements on later holding turns", () => {
    const first = resolve(field(u("a", "blue", 1, 1), u("z", "red", 2, 1)), {
      a: move(2, 1),
    }).state;
    expect(first.contacts).toHaveLength(1);
    const second = resolve(first).state;
    expect(second.units.map((v) => v.defence)).toEqual([2, 2]);
    expect(resolve(second).state.winner).toBe("draw");
  });
  it("allows disengagement by moving away before a sustained exchange", () => {
    const first = resolve(field(u("a", "blue", 1, 1), u("z", "red", 2, 1)), {
      a: move(2, 1),
    }).state;
    const second = resolve(first, { a: move(0, 1) }).state;
    expect(get(second, "a").defence).toBe(5);
    expect(second.contacts).toEqual([]);
  });
  it("limits a surrounded defender and its opponents to one exchange", () => {
    const { state } = resolve(
      field(u("a", "blue", 1, 2), u("c", "blue", 2, 1), u("z", "red", 2, 2)),
      { a: move(2, 2), c: move(2, 2) },
    );
    // Friendly contention stops both before engagement, with no damage.
    expect(get(state, "z").defence).toBe(8);
    const b = field(
      u("a", "blue", 1, 2),
      u("c", "blue", 2, 1),
      u("z", "red", 2, 2),
    );
    b.contacts = [
      ["a", "z"],
      ["c", "z"],
    ];
    expect(get(resolve(b).state, "z").defence).toBe(5);
  });
  it("does not automatically attack previously unengaged adjacent enemies", () => {
    expect(
      resolve(field(u("a", "blue", 1, 1), u("z", "red", 2, 1))).state.units.map(
        (v) => v.defence,
      ),
    ).toEqual([8, 8]);
  });
  it("never decreases Attack with Defence", () => {
    const { state } = resolve(
      field(u("a", "blue", 1, 1, "brawler", 1), u("z", "red", 2, 1)),
      { a: move(2, 1) },
    );
    expect(get(state, "z").defence).toBe(5);
  });
});

describe("ranged combat", () => {
  it("uses Manhattan range and disallows melee attack orders", () => {
    const a = u("a", "blue", 1, 1, "gunner");
    const b = field(a);
    expect(legalOrder(b, a, attack(3, 2))).toBe(true);
    expect(legalOrder(b, a, attack(3, 3))).toBe(false);
    expect(
      legalOrder(
        field(u("i", "blue", 1, 1)),
        u("i", "blue", 1, 1),
        attack(2, 1),
      ),
    ).toBe(false);
  });
  it("misses a moving target because attacks target tiles", () => {
    const { state } = resolve(
      field(u("a", "blue", 1, 1, "gunner"), u("z", "red", 3, 1)),
      { a: attack(3, 1), z: move(4, 1) },
    );
    expect(get(state, "z").defence).toBe(8);
  });
  it("hits an enemy arriving on the targeted tile after movement", () => {
    const { state } = resolve(
      field(u("a", "blue", 1, 1, "gunner"), u("z", "red", 4, 1)),
      { a: attack(3, 1), z: move(3, 1) },
    );
    expect(get(state, "z").defence).toBe(5);
  });
  it("does not retaliate when caught in melee", () => {
    const { state } = resolve(
      field(u("a", "blue", 1, 1), u("z", "red", 2, 1, "gunner")),
      { a: move(2, 1) },
    );
    expect(get(state, "a").defence).toBe(8);
    expect(get(state, "z").defence).toBe(1);
  });
  it("allows only one tagged order: moving gunner never fire", () => {
    const result = resolve(
      field(u("a", "blue", 1, 1, "gunner"), u("z", "red", 3, 1)),
      { a: move(1, 2) },
    );
    expect(result.events.some((e) => e.kind === "shot")).toBe(false);
    expect(get(result.state, "z").defence).toBe(8);
  });
  it("does not let gunner destroyed during movement fire", () => {
    const result = resolve(
      field(u("a", "blue", 1, 1, "runner"), u("z", "red", 2, 1, "gunner")),
      { a: move(2, 1), z: attack(1, 1) },
    );
    expect(result.events.some((e) => e.kind === "shot")).toBe(false);
    expect(get(result.state, "a").defence).toBe(6);
  });
  it("applies ranged damage simultaneously, including mutual destruction", () => {
    const { state } = resolve(
      field(
        u("a", "blue", 1, 1, "gunner", 3),
        u("z", "red", 3, 1, "gunner", 3),
      ),
      { a: attack(3, 1), z: attack(1, 1) },
    );
    expect(state.winner).toBe("draw");
    expect(state.units).toEqual([]);
  });
  it("damages friendly-occupied tiles but ignores empty tiles", () => {
    const b = field(
      u("a", "blue", 1, 1, "gunner"),
      u("c", "blue", 2, 1),
      u("z", "red", 7, 7),
    );
    expect(get(resolve(b, { a: attack(2, 1) }).state, "c").defence).toBe(5);
    expect(
      resolve(b, { a: attack(1, 2) }).events.some((e) => e.kind === "damage"),
    ).toBe(false);
  });
});

describe("diagonal combat and friendly fire regressions", () => {
  it("sustains diagonal melee contact across holding turns", () => {
    const first = resolve(field(u("a", "blue", 1, 1), u("z", "red", 2, 2)), {
      a: move(2, 2),
    }).state;
    expect(first.units.map((v) => v.defence)).toEqual([5, 5]);
    expect(resolve(first).state.units.map((v) => v.defence)).toEqual([2, 2]);
  });
  it("blocks opposing diagonal swaps", () => {
    const result = resolve(field(u("a", "blue", 1, 1), u("z", "red", 2, 2)), {
      a: move(2, 2),
      z: move(1, 1),
    });
    expect(get(result.state, "a")).toMatchObject({ x: 1, y: 1, defence: 5 });
    expect(get(result.state, "z")).toMatchObject({ x: 2, y: 2, defence: 5 });
  });
  it("engages opposing diagonal paths crossing in the middle of a square", () => {
    const b = field(u("a", "blue", 1, 1), u("z", "red", 2, 1));
    const orders = { a: move(2, 2), z: move(1, 2) };
    const result = resolve(b, orders);
    expect(get(result.state, "a")).toMatchObject({ x: 1, y: 1, defence: 5 });
    expect(get(result.state, "z")).toMatchObject({ x: 2, y: 1, defence: 5 });
    expect(result).toEqual(
      resolve({ ...b, units: [...b.units].reverse() }, orders),
    );
    const swapped = {
      ...b,
      units: b.units.map((v) => ({
        ...v,
        player: (v.player === "blue" ? "red" : "blue") as Player,
      })),
    };
    expect(
      resolve(swapped, orders).state.units.map((v) => [
        v.id,
        v.x,
        v.y,
        v.defence,
      ]),
    ).toEqual(result.state.units.map((v) => [v.id, v.x, v.y, v.defence]));
  });
  it("allows the sole survivor of crossing diagonal paths to complete its step", () => {
    const { state } = resolve(
      field(u("a", "blue", 1, 1), u("z", "red", 2, 1, "brawler", 3)),
      { a: move(2, 2), z: move(1, 2) },
    );
    expect(get(state, "a")).toMatchObject({ x: 2, y: 2, defence: 5 });
    assertValidBattle(state);
  });
  it("stops friendly diagonal destination conflicts but permits friendly crossing paths", () => {
    const b = field(
      u("a", "blue", 1, 1),
      u("c", "blue", 3, 1),
      u("z", "red", 7, 7),
    );
    const result = resolve(b, { a: move(2, 2), c: move(2, 2) });
    expect(get(result.state, "a").x).toBe(1);
    expect(get(result.state, "c").x).toBe(3);
    const crossing = resolve(
      field(u("a", "blue", 1, 1), u("c", "blue", 2, 1), u("z", "red", 7, 7)),
      { a: move(2, 2), c: move(1, 2) },
    );
    expect(get(crossing.state, "a")).toMatchObject({ x: 2, y: 2 });
    expect(get(crossing.state, "c")).toMatchObject({ x: 1, y: 2 });
    crossing.events.forEach((e) => assertValidBattle(e.state));
  });
  it("hits an ally arriving diagonally at the volley tile", () => {
    const { state } = resolve(
      field(
        u("a", "blue", 1, 1, "gunner"),
        u("c", "blue", 3, 2),
        u("z", "red", 7, 7),
      ),
      { a: attack(2, 1), c: move(2, 1) },
    );
    expect(get(state, "c")).toMatchObject({ x: 2, y: 1, defence: 5 });
  });
  it("misses an ally that vacates the targeted tile", () => {
    const { state } = resolve(
      field(
        u("a", "blue", 1, 1, "gunner"),
        u("c", "blue", 2, 1),
        u("z", "red", 7, 7),
      ),
      { a: attack(2, 1), c: move(3, 2) },
    );
    expect(get(state, "c").defence).toBe(8);
  });
  it("resolves lethal friendly volleys simultaneously without cancelling a victim's shot", () => {
    const result = resolve(
      field(
        u("a", "blue", 1, 1, "gunner", 3),
        u("c", "blue", 2, 1, "gunner", 3),
        u("z", "red", 7, 7),
      ),
      { a: attack(2, 1), c: attack(1, 1) },
    );
    expect(result.state.units.map((v) => v.id)).toEqual(["z"]);
    expect(result.state.winner).toBe("red");
    expect(result.events.find((e) => e.kind === "shot")?.actions).toHaveLength(
      2,
    );
  });
  it("adds friendly and hostile volley damage on the same formation", () => {
    const { state } = resolve(
      field(
        u("a", "blue", 1, 1, "gunner"),
        u("c", "blue", 2, 1),
        u("z", "red", 3, 1, "gunner"),
      ),
      { a: attack(2, 1), z: attack(2, 1) },
    );
    expect(get(state, "c").defence).toBe(2);
  });
});

describe("immediate actions", () => {
  it("updates the board before the next formation acts without advancing the round", () => {
    const b = field(
      u("a", "blue", 1, 1, "gunner"),
      u("c", "blue", 2, 2),
      u("z", "red", 7, 7),
    );
    const marched = resolveAction(b, "c", move(2, 1)).state;
    const volley = resolveAction(marched, "a", attack(2, 1));
    expect(get(volley.state, "c")).toMatchObject({ x: 2, y: 1, defence: 5 });
    expect(volley.state.turn).toBe(b.turn);
    expect(volley.events.map((event) => event.kind)).toEqual([
      "shot",
      "damage",
    ]);
  });
  it("keeps stationary friends out of immediate movement paths", () => {
    const a = u("a", "blue", 1, 1);
    const b = field(a, u("c", "blue", 2, 1), u("z", "red", 7, 7));
    expect(legalOrder(b, a, move(2, 1))).toBe(true);
    expect(legalOrder(b, a, move(2, 1), true)).toBe(false);
    expect(resolveAction(b, "a", move(2, 1)).events).toEqual([]);
  });
  it("exchanges melee on contact without replaying the exchange on an unrelated action", () => {
    const b = field(
      u("a", "blue", 1, 1),
      u("c", "blue", 5, 5),
      u("z", "red", 2, 1),
    );
    const engaged = resolveAction(b, "a", move(2, 1)).state;
    expect(get(engaged, "a").defence).toBe(5);
    expect(get(engaged, "z").defence).toBe(5);
    const marched = resolveAction(engaged, "c", move(5, 6)).state;
    expect(get(marched, "a").defence).toBe(5);
    expect(get(marched, "z").defence).toBe(5);
  });
});

describe("arena information and obstacles", () => {
  it("shows both teams the full arena and all active characters", () => {
    const b = createBattle();
    for (const player of ["blue", "red"] as const) {
      const view = playerView(b, player);
      expect(view.units).toEqual(b.units);
      expect(view.obstacles).toEqual(b.obstacles);
    }
  });
  it("plans AI movement toward a distant opponent's actual position", () => {
    const b = field(u("a", "red", 3, 1), u("z", "blue", 0, 4));
    expect(planAI(playerView(b, "red")).a).toEqual(move(2, 2));
    b.units[1].x = 7;
    expect(planAI(playerView(b, "red")).a).toEqual(move(4, 1));
  });
  it("blocks movement onto obstacles and routes around them", () => {
    const b = field(u("a", "blue", 1, 1, "runner"), u("z", "red", 7, 7));
    const obstacle = { x: 2, y: 2 };
    b.obstacles.push(obstacle);
    expect(findPath(b, b.units[0], obstacle)).toBeNull();
    const path = findPath(b, b.units[0], { x: 3, y: 3 });
    expect(path).toHaveLength(3);
    expect(path).not.toContainEqual(obstacle);
    expect(get(resolve(b, { a: move(2, 2) }).state, "a")).toMatchObject({ x: 1, y: 1 });
    expect(get(resolveAction(b, "a", move(2, 2)).state, "a")).toMatchObject({ x: 1, y: 1 });
    for (const event of resolve(b, { a: move(3, 3) }).events)
      expect(event.state.units.some(({ x, y }) => x === obstacle.x && y === obstacle.y)).toBe(false);
  });
  it("AI receives no order field and creates only legal orders", () => {
    const b = createBattle();
    const view = playerView(b, "red");
    expect(view).not.toHaveProperty("orders");
    for (const [id, o] of Object.entries(planAI(view)))
      expect(legalOrder(view, get(b, id), o)).toBe(true);
  });
  it("AI retreats gunner from adjacent melee when space is available", () => {
    const b = field(u("a", "red", 3, 3, "gunner"), u("z", "blue", 3, 4));
    const order = planAI(playerView(b, "red")).a;
    expect(order.type).toBe("move");
    expect(
      Math.abs(order.target.x - 3) + Math.abs(order.target.y - 4),
    ).toBeGreaterThan(1);
  });
});

describe("determinism and robustness", () => {
  it("returns identical events and final state for repeated calls", () => {
    const b = createBattle();
    const orders = {
      ...planAI(playerView(b, "blue")),
      ...planAI(playerView(b, "red")),
    };
    expect(resolveTurn(b, orders)).toEqual(resolveTurn(b, orders));
  });
  it("is independent of unit and order insertion order", () => {
    const b = field(
      u("z", "blue", 1, 2),
      u("b", "red", 3, 2),
      u("a", "red", 5, 5, "gunner"),
      u("c", "blue", 5, 7),
    );
    const orders = { z: move(2, 2), b: move(2, 2), a: attack(5, 7) };
    expect(resolve(b, orders)).toEqual(
      resolve(
        { ...b, units: [...b.units].reverse() },
        Object.fromEntries(Object.entries(orders).reverse()),
      ),
    );
  });
  it("does not privilege player IDs in melee arbitration", () => {
    const b = field(
      u("a", "blue", 2, 2),
      u("z", "red", 2, 3),
      u("c", "red", 3, 2),
    );
    b.contacts = [
      ["a", "z"],
      ["a", "c"],
    ];
    const switched = {
      ...b,
      units: b.units.map((v) => ({
        ...v,
        player: (v.player === "blue" ? "red" : "blue") as Player,
      })),
    };
    const strengths = (state: Battle) =>
      state.units.map((v) => [v.id, v.x, v.y, v.defence]);
    expect(strengths(resolve(b).state)).toEqual(
      strengths(resolve(switched).state),
    );
  });
  it("declares each winner, draw, and no premature victory", () => {
    expect(resolve(field(u("a", "blue", 1, 1))).state.winner).toBe("blue");
    expect(resolve(field(u("z", "red", 1, 1))).state.winner).toBe("red");
    expect(resolve(field()).state.winner).toBe("draw");
    expect(resolve(createBattle()).state.winner).toBeNull();
  });
  it("does not advance a completed battle", () => {
    const b = resolve(field(u("a", "blue", 1, 1))).state;
    expect(resolve(b)).toEqual({ state: b, events: [] });
  });
  it("preserves occupancy invariants across 300 seeded random battles and all event snapshots", () => {
    let seed = 417;
    const rand = (max: number) => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed % max;
    };
    for (let scenario = 0; scenario < 300; scenario++) {
      const cells = new Set<number>();
      const units: Unit[] = [];
      for (let i = 0; i < 10; i++) {
        let cell = rand(64);
        while (cells.has(cell)) cell = (cell + 1) % 64;
        cells.add(cell);
        units.push(
          u(
            `${i}`,
            i % 2 ? "red" : "blue",
            cell % 8,
            Math.floor(cell / 8),
            (["brawler", "runner", "gunner"] as UnitKind[])[rand(3)],
          ),
        );
      }
      const b = field(...units);
      const orders: Orders = {};
      for (const a of units) {
        const legal: Order[] = [];
        for (let y = 0; y < 8; y++)
          for (let x = 0; x < 8; x++)
            for (const order of [move(x, y), attack(x, y)])
              if (legalOrder(b, a, order)) legal.push(order);
        if (legal.length) orders[a.id] = legal[rand(legal.length)];
      }
      const result = resolve(b, orders);
      assertValidBattle(result.state);
      result.events.forEach((e) => assertValidBattle(e.state));
      expect(result).toEqual(
        resolve({ ...b, units: [...b.units].reverse() }, orders),
      );
    }
  }, 15000); // Generated scenarios also run reliably when the build competes for CPU.
  it("plays AI-versus-AI battles with legal states through completion", () => {
    for (const [width, height] of [
      [8, 8],
      [10, 6],
    ]) {
      let b = createBattle(width, height);
      for (let turn = 0; turn < 80 && !b.winner; turn++) {
        const result = resolveTurn(b, {
          ...planAI(playerView(b, "blue")),
          ...planAI(playerView(b, "red")),
        });
        b = result.state;
        result.events.forEach((e) => assertValidBattle(e.state));
      }
      expect(b.winner).not.toBeNull();
    }
    expect(RULES.maxMeleeExchanges).toBe(1);
  });
});
