import { describe, expect, it } from "vitest";
import { playAISetup, playAITurn } from "./ai";
import { assertValidBattle, createBattle } from "./battle";
import { attackTargets, attackVision, hasLineOfSight } from "./combat";
import { key } from "./config";
import { movementPaths } from "./movement";
import { previewActivation, targetsAfterMove } from "./preview";
import { isAvailable, resolveAction } from "./resolve";
import type { Battle, Command, Player, Position, Unit } from "./types";

const unit = (id: string, player: Player, x: number, y: number, stats: Partial<Unit> = {}): Unit => ({
  id, player, x, y, kind: "brawler", movement: 2, range: 1, attack: 5, defence: 12,
  maxDefence: Math.max(12, stats.defence ?? 0), ...stats,
});
const field = (...units: Unit[]): Battle => ({ ...createBattle(8, 8), phase: "combat", units, obstacles: [] });
const act = (battle: Battle, ...commands: Command[]) =>
  commands.reduce((state, command) => resolveAction(state, command).state, battle);
const select = (unitId: string): Command => ({ type: "select", unitId });
const move = (x: number, y: number): Command => ({ type: "move", target: { x, y } });
const attack = (unitId: string): Command => ({ type: "attack", unitId });
const hold: Command = { type: "hold" };
const pass: Command = { type: "pass" };
const end: Command = { type: "end-turn" };
const cancel: Command = { type: "cancel" };

function scenario() {
  return field(unit("a", "blue", 1, 1), unit("b", "blue", 1, 2), unit("z", "red", 4, 4));
}

it("shows clear firing tiles within range and stops vision at fighters and obstacles", () => {
  const shooter = unit("shooter", "blue", 1, 1, { range: 3 });
  const enemy = unit("enemy", "red", 1, 3);
  const friendly = unit("friendly", "blue", 2, 1);
  const battle = { ...field(shooter, enemy, friendly), obstacles: [{ x: 1, y: 0 }] };
  const vision = attackVision(battle, shooter);
  expect(vision).toContainEqual({ x: 0, y: 2 });
  expect(vision).toContainEqual({ x: 1, y: 2 });
  expect(vision).toContainEqual({ x: 1, y: 3 });
  for (const blocked of [shooter, friendly, { x: 3, y: 1 }, { x: 1, y: 4 }, { x: 1, y: 0 }, { x: 0, y: 5 }]) {
    expect(vision).not.toContainEqual({ x: blocked.x, y: blocked.y });
  }
});

describe("deployment and round transitions", () => {
  it.each(["blue", "red"] as const)("advances the round after both teams act when %s starts", (first) => {
    const starting = { ...scenario(), firstTeam: first, activeTeam: first };
    const second = act(starting, end);
    expect(second.activeTeam).not.toBe(first);
    expect(second.turn).toBe(1);
    expect(act(second, end)).toMatchObject({ activeTeam: first, firstTeam: first, turn: 2, activation: null });
  });

  it("resets availability on the next turn and allows unused characters", () => {
    const spent = act(scenario(), select("a"), hold, pass);
    expect(isAvailable(spent, "a")).toBe(false);
    expect(isAvailable(spent, "b")).toBe(true);
    const opponent = act(spent, select("b"), end);
    expect(opponent).toMatchObject({ activeTeam: "red", activation: null, completed: [] });
    expect(isAvailable(opponent, "z")).toBe(true);
    expect(isAvailable(act(opponent, end), "a")).toBe(true);
  });

  it("rejects duplicate occupants and characters placed on obstacles", () => {
    const battle = scenario();
    expect(() => assertValidBattle({ ...battle, obstacles: [{ x: 1, y: 1 }] })).toThrow(/Invalid character/);
    expect(() => assertValidBattle(field(unit("a", "blue", 0, 0), unit("z", "red", 0, 0)))).toThrow(/Multiple characters/);
  });
});

describe("character activation", () => {
  it("allows selection changes and cancellation before movement is committed", () => {
    const battle = scenario();
    expect(act(battle, select("z"))).toBe(battle);
    expect(act(battle, select("a"), select("b")).activation).toEqual({ unitId: "b", stage: "move" });
    expect(act(battle, select("a"), cancel)).toEqual(battle);
    const selected = act(battle, select("a"));
    expect(act(selected, pass, attack("z"))).toBe(selected);
  });

  it.each([hold, move(2, 2)])("locks the activation after $type and completes it once", (choice) => {
    const committed = act(scenario(), select("a"), choice);
    expect(committed.activation).toEqual({ unitId: "a", stage: "attack" });
    expect(act(committed, select("b"), cancel, hold, move(2, 3), end)).toBe(committed);
    const completed = act(committed, pass);
    expect(completed).toMatchObject({ activation: null, completed: ["a"] });
    expect(act(completed, select("a"), move(0, 0), attack("z"), pass)).toBe(completed);
    expect(act(completed, select("b")).activation?.unitId).toBe("b");
  });

  it("provides Hold and Pass with no legal destinations or targets", () => {
    const battle = field(unit("a", "blue", 0, 0, { movement: 0 }), unit("z", "red", 7, 7));
    expect(movementPaths(battle, battle.units[0]).size).toBe(0);
    expect(attackTargets(battle, battle.units[0])).toEqual([]);
    expect(act(battle, select("a"), hold, pass).completed).toEqual(["a"]);
  });
});

describe("movement", () => {
  it("uses each character's movement and resolves diagonal steps immediately", () => {
    const battle = field(unit("a", "blue", 0, 0, { movement: 3 }), unit("z", "red", 7, 7));
    const selected = act(battle, select("a"));
    const result = resolveAction(selected, move(3, 3));
    expect(result.events.map((event) => event.actions[0].to)).toEqual([
      { x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 },
    ]);
    expect(result.state.units[0]).toMatchObject({ x: 3, y: 3, defence: 12 });
    expect(result.state.activation?.stage).toBe("attack");
    expect(act(selected, move(4, 4), move(-1, 0), move(0, 0))).toBe(selected);
    expect(battle.units[0]).toMatchObject({ x: 0, y: 0 });
  });

  it("cannot enter obstacles or move onto or through either team's characters", () => {
    const battle = field(unit("a", "blue", 0, 0, { movement: 7 }), unit("b", "blue", 1, 1), unit("z", "red", 1, 0));
    battle.obstacles = [{ x: 0, y: 1 }];
    const selected = act(battle, select("a"));
    expect(movementPaths(battle, battle.units[0]).size).toBe(0);
    expect(act(selected, move(1, 1), move(1, 0), move(0, 1), move(2, 2))).toBe(selected);
  });

  it("routes around a blocked shortcut without initiating melee", () => {
    const battle = field(unit("a", "blue", 0, 0, { movement: 3 }), unit("z", "red", 1, 1));
    const result = resolveAction(act(battle, select("a")), move(2, 2));
    expect(result.events).toHaveLength(3);
    expect(result.events.every((e) => e.kind === "move" && e.state.units.every((u) => u.defence === 12))).toBe(true);
    expect(result.events.map((e) => key(e.actions[0].to))).not.toContain("1,1");
  });
});

describe("line of sight and attacks", () => {
  it("blocks straight, sloped and exact-corner lines through solid obstacles", () => {
    expect(hasLineOfSight([{ x: 2, y: 0 }], { x: 0, y: 0 }, { x: 4, y: 0 })).toBe(false);
    expect(hasLineOfSight([{ x: 0, y: 2 }], { x: 0, y: 0 }, { x: 0, y: 4 })).toBe(false);
    expect(hasLineOfSight([{ x: 2, y: 1 }], { x: 0, y: 0 }, { x: 4, y: 2 })).toBe(false);
    expect(hasLineOfSight([{ x: 1, y: 0 }], { x: 0, y: 0 }, { x: 1, y: 1 })).toBe(false);
    expect(hasLineOfSight([{ x: 0, y: 2 }], { x: 0, y: 0 }, { x: 4, y: 2 })).toBe(true);
  });

  it("is symmetric for every pair of floor tiles on the arena", () => {
    const arena = createBattle();
    const blocked = new Set(arena.obstacles.map(key));
    const tiles: Position[] = Array.from({ length: arena.width * arena.height }, (_, i) => ({ x: i % arena.width, y: Math.floor(i / arena.width) }))
      .filter((tile) => !blocked.has(key(tile)));
    for (const from of tiles)
      for (const to of tiles)
        expect(hasLineOfSight(arena.obstacles, from, to)).toBe(hasLineOfSight(arena.obstacles, to, from));
  });

  it("shares legal enemy targets between validation and resolution", () => {
    const a = unit("a", "blue", 1, 1, { range: 2 });
    const b = unit("b", "blue", 0, 2);
    const z = unit("z", "red", 3, 3);
    const far = unit("far", "red", 4, 0);
    const battle = field(a, b, z, far);
    const committed = act(battle, select("a"), hold);
    expect(attackTargets(committed, a).map((u) => u.id)).toEqual(["z"]);
    expect(act(committed, attack("far"), attack("b"), attack("missing"))).toBe(committed);
    const blocked = { ...committed, obstacles: [{ x: 2, y: 2 }] };
    expect(attackTargets(blocked, a)).toEqual([]);
    expect(act(blocked, attack("z"))).toBe(blocked);
  });

  it.each(["blue", "red"] as const)("blocks shots through an intervening %s character", (team) => {
    const a = unit("a", "blue", 0, 0, { range: 4, movement: 0 });
    const front = unit("front", team, 2, 0, { movement: 0 });
    const rear = unit("rear", "red", 4, 0, { defence: 1 });
    const battle = act(field(a, front, rear), select("a"), hold);
    expect(attackTargets(battle, a).map((target) => target.id)).toEqual(team === "red" ? ["front"] : []);
    expect(resolveAction(battle, attack("rear"))).toEqual({ state: battle, events: [] });

    const shots = playAITurn(battle).events.filter((event) => event.kind === "shot");
    expect(shots.map(({ actions }) => actions[0].to)).toEqual(team === "red" ? [{ x: 2, y: 0 }] : []);
  });

  it("checks occupied corners when tracing a diagonal shot", () => {
    const a = unit("a", "blue", 1, 1);
    const target = unit("target", "red", 2, 2);
    const battle = field(a, target, unit("screen", "blue", 2, 1));
    expect(attackTargets(battle, a)).toEqual([]);
    expect(attackTargets(battle, target).map((enemy) => enemy.id)).toEqual(["screen"]);
  });

  it("allows diagonal range-one attacks and applies current Attack without retaliation", () => {
    const a = unit("a", "blue", 1, 1, { attack: 7, defence: 1 });
    const z = unit("z", "red", 2, 2);
    const battle = act(field(a, z), select("a"), hold);
    const result = resolveAction(battle, attack("z"));
    expect(result.state.units).toEqual([a, { ...z, defence: 5 }]);
    expect(result.state.completed).toEqual(["a"]);
    expect(result.events.map((e) => e.kind)).toEqual(["shot", "damage"]);
    expect(result.events[1].damage).toMatchObject({
      kind: "direct-attack", source: a, targetId: z.id,
      attempted: 7, actual: 7, absorbed: 0, knockout: false,
    });
    expect(result.state.units[1].maxDefence).toBe(z.maxDefence);
    expect(act(result.state, attack("z"))).toBe(result.state);
    expect(battle.units[1].defence).toBe(12);
  });

  it.each([5, 4])("immediately removes a knockout at Defence %i and wins on the final attack", (defence) => {
    const battle = act(field(unit("a", "blue", 1, 1), unit("z", "red", 2, 2, { defence })), select("a"), hold);
    const result = resolveAction(battle, attack("z"));
    expect(result.events.map((e) => e.kind)).toEqual(["shot", "damage", "knockout"]);
    expect(result.events[1].state.units.map((u) => u.id)).toEqual(["a"]);
    expect(result.events[1].state.winner).toBeNull();
    expect(result.events[2].damage).toMatchObject({ attempted: 5, actual: defence, absorbed: 0, knockout: true });
    expect(result.state.winner).toBe("blue");
    expect(act(result.state, end)).toBe(result.state);
  });
});

describe("AI turns", () => {
  it("resolves each activation once, takes viable attacks and hands control back", () => {
    const battle = field(
      unit("a", "blue", 1, 1, { movement: 2, range: 2 }),
      unit("b", "blue", 2, 1, { movement: 2, range: 2 }),
      unit("z", "red", 3, 3, { defence: 40 }),
    );
    const result = playAITurn(battle);
    expect(playAITurn(battle)).toEqual(result);
    expect(result.state).toMatchObject({ activeTeam: "red", activation: null, completed: [] });
    const shots = result.events.filter((event) => event.kind === "shot");
    expect(shots.map((event) => event.actions[0].unitId)).toEqual(["a", "b"]);
    for (const event of result.events) assertValidBattle(event.state);
    expect(result.state.units.find((u) => u.id === "z")?.defence).toBe(30);
    expect(battle.units.find((u) => u.id === "z")?.defence).toBe(40);
  });

  it("ends its turn when a unit has nowhere to move or attack", () => {
    const battle = field(unit("a", "blue", 0, 0, { movement: 0 }), unit("z", "red", 7, 7));
    const result = playAITurn(battle);
    expect(result.events).toEqual([]);
    expect(result.state).toMatchObject({ activeTeam: "red", activation: null, completed: [] });
  });

  it.each(["blue", "red"] as const)("plays a complete default match when %s starts", (first) => {
    let battle = playAISetup(playAISetup(createBattle()).state, () => first).state;
    for (let turns = 0; turns < 60 && !battle.winner; turns++)
      battle = playAITurn(battle).state;
    expect(battle.winner).toBeTruthy();
    expect(battle.units.every((u) => u.player === battle.winner)).toBe(true);
  });
});

describe("activation previews", () => {
  it("previews movement and a lethal attack without mutating the match", () => {
    const battle = field(unit("a", "blue", 0, 0), unit("z", "red", 3, 3, { defence: 4 }));
    const picking = previewActivation(battle, null, { type: "select", unitId: "a" });
    const moved = previewActivation(battle, picking, { type: "move", target: { x: 2, y: 2 } });
    const review = previewActivation(battle, moved, { type: "attack", unitId: "z" });
    expect(review?.state.units).toMatchObject([{ x: 2, y: 2 }, { defence: 4 }]);
    expect(review?.state.winner).toBeNull();
    expect(battle.units).toMatchObject([{ x: 0, y: 0 }, { defence: 4 }]);
    expect(battle.completed).toEqual([]);
    expect(review?.confirmation).toMatchObject({ state: { completed: ["a"], winner: "blue" } });
    expect(review?.confirmation?.events.map((e) => e.kind)).toEqual(["move", "move", "shot", "damage", "knockout"]);
    expect(review?.confirmation?.state).toEqual(act(battle, select("a"), move(2, 2), attack("z")));
  });

  it("can discard a Hold and Pass draft without spending the character", () => {
    const battle = scenario();
    const picking = previewActivation(battle, null, { type: "select", unitId: "a" });
    const held = previewActivation(battle, picking, { type: "hold" });
    const review = previewActivation(battle, held, { type: "pass" });
    expect(review?.confirmation).toMatchObject({ state: { completed: ["a"] }, events: [] });
    expect(isAvailable(battle, "a")).toBe(true);
    expect(previewActivation(battle, null, { type: "select", unitId: "a" })?.state.activation?.stage).toBe("move");
  });

  it("lets a projected shot cross the attacker's vacated starting tile", () => {
    const attacker = unit("a", "blue", 2, 0, { range: 3 });
    const enemy = unit("z", "red", 4, 0);
    const battle = field(attacker, enemy);
    const path = movementPaths(battle, attacker).get("1,0")!;
    expect([...targetsAfterMove(battle, attacker, [path])]).toEqual(["z"]);
  });

  it("forecasts only opponents reachable by a legal shot from a movement destination", () => {
    const attacker = unit("a", "blue", 0, 0);
    const enemy = unit("z", "red", 3, 3);
    const battle = field(attacker, enemy, unit("far", "red", 7, 7));
    const forecast = () => targetsAfterMove(battle, attacker, movementPaths(battle, attacker).values());
    expect(attackTargets(battle, attacker)).toEqual([]);
    expect([...forecast()]).toEqual(["z"]);
    battle.obstacles.push({ x: 3, y: 2 });
    expect(forecast().size).toBe(0);
  });
});
