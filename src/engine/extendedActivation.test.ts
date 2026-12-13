import { describe, expect, it } from "vitest";
import { advanceActivation } from "./activationPlan";
import type { AbilityDefinition } from "./abilities";
import { playAITurn } from "./ai";
import { createBattle } from "./battle";
import { attackTargets } from "./combat";
import { key } from "./config";
import { retreatPaths } from "./movement";
import { chargeReady, isAvailable, resolveAction } from "./resolve";
import type { Battle, Command, Unit } from "./types";

const charge: AbilityDefinition = { kind: "charge", activation: "deployment-turn-attack" };
const momentum: AbilityDefinition = { kind: "momentum", activation: "extra-attack-on-direct-knockout" };
const retreat: AbilityDefinition = { kind: "retreat", activation: "post-attack-move", movement: 2 };
const enrage: AbilityDefinition = { kind: "enrage", condition: "below-maximum-defence", modifier: { type: "attribute", attribute: "attack", amount: 2 } };
const counter: AbilityDefinition = { kind: "counter", trigger: "survived-positive-attack", damage: 2 };
const splash: AbilityDefinition = {
  kind: "aftershock", trigger: "knocked-out", targeting: { mode: "automatic", eligible: "enemy", condition: "adjacent", all: true },
  effect: { type: "damage", amount: 3 },
};
const fighter = (id: string, x: number, y: number, abilities: AbilityDefinition[] = []): Unit => ({
  id, x, y, player: id === "a" ? "blue" : "red", kind: "runner",
  movement: 1, range: 4, attack: 3, defence: 3, maxDefence: 3,
  abilities: abilities.map((definition) => ({ origin: "innate", definition })),
});
const field = (...units: Unit[]): Battle => ({ ...createBattle(8, 12), phase: "combat", obstacles: [], units });
const select = { type: "select", unitId: "a" } as const;
const hold = { type: "hold" } as const;
const pass = { type: "pass" } as const;
const end = { type: "end-turn" } as const;
const attack = (unitId: string) => ({ type: "attack", unitId }) as const;
const move = (x: number, y: number) => ({ type: "move", target: { x, y } }) as const;
const fallBack = (x: number, y: number) => ({ type: "retreat", target: { x, y } }) as const;
const act = (state: Battle, ...commands: Command[]) => commands.reduce((current, command) => resolveAction(current, command, () => "blue").state, state);
const current = (state: Battle) => state.units.find(({ id }) => id === "a")!;
const healthy = (unit: Unit, defence = 8) => ({ ...unit, defence, maxDefence: defence });

describe("Charge", () => {
  it("lets an Enforcer wait until later in its deployment turn, attack without moving, then activate normally next round", () => {
    const first = createBattle(8, 12, "mechanics");
    const battle = { ...first, phase: "combat" as const, units: [fighter("r", 2, 10), healthy(fighter("z", 7, 0))] };
    const enforcer = first.resources.blue.hand.find(({ definitionId }) => definitionId === "enforcer")!;
    const deployment = resolveAction(battle, { type: "play-card", cardId: enforcer.id, target: { x: 2, y: 11 } });
    const unit = deployment.state.units.find(({ id }) => id === enforcer.id)!;
    expect(deployment.events.map(({ kind }) => kind)).toEqual(["card"]);
    expect(deployment.state.activation).toBeNull();
    expect(chargeReady(deployment.state, unit)).toBe(true);
    const barricade = deployment.state.resources.blue.hand.find(({ definitionId }) => definitionId === "barricade")!;
    const later = act(deployment.state, { type: "play-card", cardId: barricade.id, target: { x: 0, y: 0 } });
    const pick = { type: "select", unitId: unit.id } as const;
    const preview = advanceActivation(later, null, pick);
    expect(preview?.state.activation?.stage).toBe("attack");
    const selected = act(later, pick);
    expect(act(selected, move(2, 10), hold, end)).toBe(selected);
    const fired = act(selected, attack("r"));
    expect(fired.completed).toEqual([unit.id]);
    expect(chargeReady(fired, unit)).toBe(false);
    expect(act(fired, pick)).toBe(fired);
    const next = act(fired, end, end, pick);
    expect(next.activation).toMatchObject({ unitId: unit.id, stage: "move" });
  });

  it("treats an opening Enforcer as a normal first-turn fighter", () => {
    let state = createBattle(8, 12, "mechanics");
    const enforcer = state.resources.blue.hand.find(({ definitionId }) => definitionId === "enforcer")!;
    const runner = state.resources.red.hand[0];
    state = act(state, { type: "play-card", cardId: enforcer.id, target: { x: 0, y: 11 } }, { type: "commit-setup" },
      { type: "play-card", cardId: runner.id, target: { x: 7, y: 0 } }, { type: "commit-setup" });
    expect(act(state, { type: "select", unitId: enforcer.id }).activation?.stage).toBe("move");
  });

  it("combines Charge with Momentum but denies Retreat for the entire deployment turn", () => {
    const newlyDeployed = { ...fighter("a", 1, 1, [charge, momentum, retreat]), readyRound: 2 };
    const state = field(newlyDeployed, fighter("b", 2, 1), healthy(fighter("c", 3, 1)));
    const charged = act(state, select);
    expect(act(charged, move(1, 2))).toBe(charged);
    const chain = act(charged, attack("b"));
    expect(chain.activation?.stage).toBe("momentum");
    const ended = act(chain, attack("c"));
    expect(ended.activation).toBeNull();
    expect(retreatPaths(ended, current(ended)).size).toBe(0);
    expect(act(ended, fallBack(0, 1))).toBe(ended);
  });
});

describe("Momentum", () => {
  it("recomputes legal shots beyond removed blockers and chains each direct knockout until victory", () => {
    const state = field(fighter("a", 1, 1, [momentum]), fighter("b", 2, 1), fighter("c", 3, 1), fighter("d", 4, 1));
    let currentState = act(state, select, hold);
    expect(attackTargets(currentState, current(currentState)).map(({ id }) => id)).toEqual(["b"]);
    for (const [id, next] of [["b", "c"], ["c", "d"]]) {
      currentState = act(currentState, attack(id));
      expect(currentState.activation?.stage).toBe("momentum");
      expect(currentState.completed).toEqual([]);
      expect(attackTargets(currentState, current(currentState)).map(({ id }) => id)).toEqual([next]);
    }
    const won = act(currentState, attack("d"));
    expect(won).toMatchObject({ activation: null, completed: ["a"], winner: "blue" });
    expect(act(won, pass, move(0, 1))).toBe(won);
  });

  it("closes the attack chain after a nonlethal hit or when the remaining enemies are out of range", () => {
    const a = fighter("a", 1, 1, [momentum]);
    const state = field(a, healthy(fighter("b", 2, 1)), fighter("c", 7, 8));
    expect(act(state, select, hold, attack("b")).activation).toBeNull();
    const lethal = field(a, fighter("b", 2, 1), fighter("c", 7, 8));
    const ended = act(lethal, select, hold, attack("b"));
    expect(ended).toMatchObject({ activation: null, winner: null });
  });

  it("does not treat an indirect KO as a direct attack KO", () => {
    // A granted automatic follow-up (simulated by Aftershock from a KOed attacker)
    // can eliminate an enemy without making the initiating shot lethal.
    const a = fighter("a", 1, 1, [momentum, splash]);
    const b = healthy(fighter("b", 2, 1, [{ ...counter, damage: 3 }]), 6);
    const result = resolveAction(act(field(a, b, fighter("c", 7, 8)), select, hold), attack("b"));
    expect(result.events.find(({ damage }) => damage?.kind === "direct-attack")?.damage?.knockout).toBe(false);
    expect(result.events.some(({ damage }) => damage?.kind === "ability" && damage.targetId === "b" && damage.knockout)).toBe(true);
    expect(result.state).toMatchObject({ activation: null, completed: ["a"] });
  });

  it("uses Enrage from a resolved Aftershock in the next attack and stops if the attacker is KOed", () => {
    const a = healthy(fighter("a", 1, 1, [momentum, retreat, enrage]));
    const b = fighter("b", 2, 1, [splash]);
    const c = healthy(fighter("c", 3, 1), 5);
    const d = fighter("d", 7, 8);
    const chain = act(field(a, b, c, d), select, hold, attack("b"));
    expect(chain.activation?.stage).toBe("momentum");
    expect(current(chain).defence).toBe(5);
    const result = resolveAction(chain, attack("c"));
    expect(result.events[0].actions[0].amount).toBe(5);
    expect(result.state.activation?.stage).toBe("retreat");
    const dead = act(field({ ...a, defence: 3 }, b, c, d), select, hold, attack("b"));
    expect(dead).toMatchObject({ activation: null, winner: "red" });
    expect(act(dead, fallBack(0, 0))).toBe(dead);
  });
});

describe("Retreat", () => {
  it("uses its own two-tile allowance after Shield absorbs the shot and applies normal tile legality", () => {
    const a = fighter("a", 2, 2, [retreat]);
    const enemy: Unit = { ...healthy(fighter("b", 3, 2)), statuses: [{ kind: "shield" }] };
    const state = { ...field(a, enemy), obstacles: [{ x: 2, y: 3 }] };
    const shot = act(state, select, hold, attack("b"));
    expect(shot.activation?.stage).toBe("retreat");
    expect(shot.units[1].defence).toBe(8);
    expect(retreatPaths(shot, current(shot)).has(key({ x: 0, y: 2 }))).toBe(true);
    expect(act(shot, move(1, 2), fallBack(3, 2), fallBack(2, 3), fallBack(5, 2), attack("b"), end)).toBe(shot);
    const result = resolveAction(shot, fallBack(0, 2));
    expect(result.events.map(({ movement }) => movement)).toEqual(["retreat", "retreat"]);
    expect(current(result.state)).toMatchObject({ x: 0, y: 2 });
    expect(result.state.completed).toEqual(["a"]);
    expect(act(result.state, select, attack("b"), fallBack(1, 2))).toBe(result.state);
  });

  it("does not open after passing or zero power, and can be declined after a positive attack", () => {
    const a = fighter("a", 1, 1, [retreat]);
    const b = healthy(fighter("b", 2, 1));
    expect(act(field(a, b), select, hold, pass).activation).toBeNull();
    expect(act(field({ ...a, attack: 0 }, b), select, hold, attack("b")).activation).toBeNull();
    const optedOut = act(field(a, b), select, hold, attack("b"), pass);
    expect(current(optedOut)).toEqual(a);
    expect(optedOut.completed).toEqual(["a"]);
  });

  it("waits for Momentum to end and supports stopping the chain before Retreat", () => {
    const a = fighter("a", 1, 1, [momentum, retreat]);
    const state = field(a, fighter("b", 2, 1), fighter("c", 3, 1), healthy(fighter("d", 4, 1)));
    const chain = act(state, select, hold, attack("b"), attack("c"));
    expect(chain.activation?.stage).toBe("momentum");
    expect(act(chain, fallBack(0, 1))).toBe(chain);
    const retreated = act(chain, pass, fallBack(0, 1));
    expect(retreated.completed).toEqual(["a"]);
    expect(current(retreated).x).toBe(0);
    expect(retreated.units.some(({ id }) => id === "d")).toBe(true);
  });
});

describe("editable extended activations", () => {
  it("retains valid attacks and Retreat after edits, drops invalidated steps, and exactly matches command playback", () => {
    const a = fighter("a", 2, 2, [momentum, retreat]);
    const b = fighter("b", 3, 2);
    const c = healthy(fighter("c", 4, 2));
    const alternate = fighter("d", 2, 4);
    const state = field(a, b, c, alternate);
    const active = advanceActivation(state, null, select);
    const first = advanceActivation(state, active, attack("b"));
    const second = advanceActivation(state, first, attack("c"));
    expect(second?.state.activation?.stage).toBe("retreat");
    expect(second?.confirmation).toBeUndefined();
    const planned = advanceActivation(state, second, fallBack(1, 3));
    const revised = advanceActivation(state, planned, fallBack(0, 2));
    expect(revised?.choices?.retreat).toEqual({ x: 0, y: 2 });
    const replacement = advanceActivation(state, revised, { type: "edit-attack", index: 0, unitId: "d" });
    // The fighter on the intervening tile now blocks the second attack.
    expect(replacement?.choices?.targets).toEqual(["d"]);
    expect(replacement?.state.activation?.stage).toBe("momentum");
    expect(replacement?.choices?.retreat).toBeUndefined();
    const movedWithShots = advanceActivation(state, revised, move(2, 1));
    expect(movedWithShots?.choices?.targets).toEqual(["b", "c"]);
    const stayed = advanceActivation(state, revised, pass);
    expect(stayed?.confirmation?.events.some((event) => event.movement === "retreat")).toBe(false);

    const live = act(state, select, hold, attack("b"), attack("c"), fallBack(0, 2));
    expect(revised?.confirmation?.state).toEqual(live);
    expect(revised?.confirmation?.events.map((event) => event.movement ?? event.kind))
      .toEqual(["shot", "damage", "knockout", "shot", "damage", "retreat", "retreat"]);
    expect(state.units).toEqual([a, b, c, alternate]);
    expect(isAvailable(state, "a")).toBe(true);
    expect(isAvailable(live, "a")).toBe(false);
  });

  it("retains a later legal attack and Retreat when replacing an earlier target", () => {
    const state = field(fighter("a", 2, 2, [momentum, retreat]), fighter("b", 2, 4), fighter("c", 4, 2), fighter("d", 0, 2), healthy(fighter("e", 7, 8)));
    let draft = advanceActivation(state, null, select);
    for (const command of [attack("b"), attack("c"), pass, fallBack(1, 1)]) draft = advanceActivation(state, draft, command);
    const edited = advanceActivation(state, draft, { type: "edit-attack", index: 0, unitId: "d" });
    expect(edited?.choices?.targets).toEqual(["d", "c"]);
    expect(edited?.choices?.retreat).toEqual({ x: 1, y: 1 });
    expect(edited?.confirmation?.state.completed).toEqual(["a"]);
  });
});

it("AI uses Charge and Momentum with no movement and can choose a Retreat that reduces exposure", () => {
  const charger = { ...healthy(fighter("a", 1, 1, [charge, momentum])), readyRound: 2 };
  const chargeTurn = playAITurn(field(charger, fighter("b", 2, 1), fighter("c", 3, 1)));
  expect(chargeTurn.events.map(({ kind }) => kind)).toEqual(["shot", "damage", "knockout", "shot", "damage", "knockout"]);
  expect(chargeTurn.state.winner).toBe("blue");
  const runner = { ...healthy(fighter("a", 3, 3, [retreat])), movement: 0 };
  const opponent = { ...healthy(fighter("b", 4, 3)), range: 1 };
  const retreatTurn = playAITurn(field(runner, opponent));
  expect(retreatTurn.events.some(({ movement }) => movement === "retreat")).toBe(true);
  expect(retreatTurn.state).toMatchObject({ activation: null, activeTeam: "red" });
});
