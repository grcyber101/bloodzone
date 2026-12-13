import { describe, expect, it } from "vitest";
import { advanceActivation } from "./activationPlan";
import { validAbilityDefinition, type AbilityDefinition, type AuraAbility, type NumericAttribute } from "./abilities";
import { activeAbilities, auraArea, effectiveAttribute, fighterTraits } from "./auras";
import { playAITurn } from "./ai";
import { createBattle } from "./battle";
import * as definitions from "./cardDefinitions";
import { attackTargets, attackVision, canAttack, hasLineOfSight } from "./combat";
import { key } from "./config";
import { resolveEffects } from "./effects";
import { movementPaths, retreatPaths } from "./movement";
import { resolveAction } from "./resolve";
import { isFrozen } from "./statuses";
import type { Battle, Command, Player, Unit } from "./types";

const inspire = (attribute: NumericAttribute, amount: number): AuraAbility => ({ kind: "inspire", aura: { type: "attribute", attribute, amount } });
const fear = (attribute: NumericAttribute, amount: number): AuraAbility => ({ kind: "fear", aura: { type: "attribute", attribute, amount } });
const cover: AuraAbility = { kind: "cover", aura: "protect-adjacent-allies-from-direct-attacks" };
const counter = (damage: number) => ({ kind: "counter", trigger: "survived-positive-attack", damage } as const);
const momentum = { kind: "momentum", activation: "extra-attack-on-direct-knockout" } as const;
const retreat = { kind: "retreat", activation: "post-attack-move", movement: 2 } as const;
const charge = { kind: "charge", activation: "deployment-turn-attack" } as const;
const enrage = { kind: "enrage", condition: "below-maximum-defence", modifier: { type: "attribute", attribute: "attack", amount: 2 } } as const;
const aftershock: AbilityDefinition = {
  kind: "aftershock", trigger: "knocked-out", targeting: { mode: "automatic", eligible: "enemy", condition: "adjacent", all: true },
  effect: { type: "damage", amount: 3 },
};
const rally: AbilityDefinition = {
  kind: "rally", trigger: "played-from-hand", targeting: { mode: "automatic", eligible: "friendly", condition: "damaged", excludeSelf: true },
  effect: { type: "heal", amount: 1 },
};
const grant = (ability: Extract<AuraAbility, { kind: "inspire" }>["aura"] & { type: "grant" }): AuraAbility =>
  ({ kind: "inspire", aura: ability });
const suppress = (ability: Extract<Extract<AuraAbility, { kind: "fear" }>["aura"], { type: "suppress" }>["ability"]): AuraAbility =>
  ({ kind: "fear", aura: { type: "suppress", ability } });

const fighter = (id: string, player: Player, x: number, y: number, ...abilities: AbilityDefinition[]): Unit => ({
  id, player, x, y, kind: "runner", movement: 2, range: 4, attack: 4, defence: 8, maxDefence: 8,
  abilities: abilities.map((definition) => ({ origin: "innate", definition })),
});
const board = (...units: Unit[]): Battle => ({
  ...createBattle(8, 12), phase: "combat", teamTurns: { blue: 1, red: 0 }, obstacles: [], units,
});
const act = (state: Battle, ...commands: Command[]) => commands.reduce((battle, command) => resolveAction(battle, command).state, state);
const select = (unit: Unit) => ({ type: "select", unitId: unit.id }) as const;
const attack = (unit: Unit) => ({ type: "attack", unitId: unit.id }) as const;
const move = (x: number, y: number) => ({ type: "move", target: { x, y } }) as const;
const hold = { type: "hold" } as const;
const now = (battle: Battle, unit: Unit) => battle.units.find(({ id }) => id === unit.id)!;
const abilityDamage = (source: Unit, target: Unit, amount: number) => ({
  kind: "ability", source, targetId: target.id, amount,
} as const);

describe("spatial aura evaluation", () => {
  it("reaches all eight tiles, works through blocked sight and excludes the source and wrong team", () => {
    const source = fighter("gunner", "blue", 3, 4, inspire("attack", 1));
    const map = board(source);
    const positions = auraArea(map, source);
    expect(positions).toHaveLength(8);
    for (const { x, y } of positions) {
      const ally = fighter("ally", "blue", x, y);
      const enemy = { ...ally, player: "red" } as const;
      expect(effectiveAttribute(board(source, ally), ally, "attack")).toBe(5);
      expect(effectiveAttribute(board(source, enemy), enemy, "attack")).toBe(4);
    }
    const ally = fighter("ally", "blue", 4, 5);
    const away = fighter("away", "blue", 5, 4);
    const blocked = { ...board(source, ally, away), obstacles: [{ x: 4, y: 4 }] };
    expect(hasLineOfSight(blocked.obstacles, source, ally)).toBe(false);
    expect(effectiveAttribute(blocked, ally, "attack")).toBe(5);
    expect(effectiveAttribute(blocked, away, "attack")).toBe(4);
    expect(effectiveAttribute(blocked, source, "attack")).toBe(4);
  });

  it("uses strongest modifiers, preserves upgrades and Enrage, and applies floors and the Ensnare cap last", () => {
    const recipient = { ...fighter("a", "blue", 3, 3, enrage), defence: 7 };
    const strong = fighter("strong", "blue", 3, 2, inspire("attack", 2), inspire("movement", 2), inspire("range", 1));
    const weak = fighter("weak", "blue", 2, 2, inspire("attack", 1), inspire("movement", 1));
    const hostile = fighter("hostile", "red", 3, 4, fear("attack", -2), fear("movement", -1), fear("range", -8));
    const second = fighter("second", "red", 2, 4, fear("attack", -1), fear("movement", -1));
    const battle = board(recipient, strong, weak, hostile, second);
    expect(fighterTraits(battle, recipient).attributes).toEqual({ attack: 6, movement: 3, range: 1 });
    const firepower = battle.resources.blue.hand.find(({ definitionId }) => definitionId === "firepower")!;
    const upgraded = act(battle, { type: "play-card", cardId: firepower.id, target: recipient });
    expect(now(upgraded, recipient).attack).toBe(5);
    expect(effectiveAttribute(upgraded, now(upgraded, recipient), "attack")).toBe(7);
    const snared = resolveEffects(upgraded, [{
      kind: "effect", source: hostile, targetId: recipient.id, payload: { type: "status", status: "ensnared" },
    }]).state;
    expect(effectiveAttribute(snared, now(snared, recipient), "movement")).toBe(1);
    const extreme = fighter("extra", "red", 4, 3, fear("attack", -99), fear("movement", -99));
    expect(fighterTraits(board(recipient, strong, hostile, extreme), recipient).attributes).toEqual({ attack: 0, movement: 0, range: 1 });
    expect(recipient.attack).toBe(4);
  });

  it("keeps Frozen, spent and reinforcing sources active and updates adjacency on movement and knockout", () => {
    const ally = fighter("ally", "blue", 2, 2);
    const source: Unit = {
      ...fighter("source", "blue", 2, 3, inspire("attack", 1)), readyRound: 2,
      statuses: [{ kind: "freeze", expiresAfter: { team: "blue", teamTurn: 1 } }],
    };
    const enemy = fighter("enemy", "red", 5, 1);
    const battle = { ...board(ally, source, enemy), completed: [source.id] };
    expect(effectiveAttribute(battle, ally, "attack")).toBe(5);
    const moved = act(battle, select(ally), move(2, 1));
    expect(effectiveAttribute(moved, now(moved, ally), "attack")).toBe(4);
    const result = resolveEffects(battle, [abilityDamage(enemy, source, 9)]);
    expect(effectiveAttribute(result.state, ally, "attack")).toBe(4);
  });
});

describe("aura grants and suppression", () => {
  it("executes overlapping grants once, prefers stored definitions and uses board order for conflicting external grants", () => {
    const ally = fighter("ally", "blue", 3, 3);
    const first = fighter("first", "blue", 2, 2, grant({ type: "grant", ability: counter(2) }));
    const later = fighter("later", "blue", 3, 2, grant({ type: "grant", ability: counter(5) }));
    const duplicate = fighter("duplicate", "blue", 4, 2, grant({ type: "grant", ability: counter(2) }));
    const enemy = fighter("enemy", "red", 3, 4);
    const battle = board(ally, later, duplicate, first, enemy);
    expect(fighterTraits(battle, ally).abilities).toEqual([{ definition: counter(2), origin: "aura", sourceId: first.id }]);
    const attacks = resolveEffects(battle, [{ kind: "direct-attack", source: enemy, targetId: ally.id, amount: 2 }]);
    expect(attacks.events.filter(({ trigger }) => trigger === "counter")).toHaveLength(1);
    expect(now(attacks.state, enemy).defence).toBe(6);
    const innate = fighter("ally", "blue", 3, 3, counter(1));
    expect(activeAbilities(board(innate, later, first), innate)).toEqual([counter(1)]);
    expect(ally.abilities).toEqual([]);
  });

  it("suppresses stored and aura-granted abilities temporarily, including derived Enrage bonuses", () => {
    const ally = { ...fighter("ally", "blue", 3, 3, enrage, momentum), defence: 6 };
    const supporter = fighter("support", "blue", 2, 2, grant({ type: "grant", ability: counter(2) }));
    const opponent = fighter("enemy", "red", 4, 3, suppress("enrage"), suppress("momentum"), suppress("counter"));
    const battle = board(ally, supporter, opponent);
    const suppressed = fighterTraits(battle, ally);
    expect(suppressed.abilities).toEqual([]);
    expect(suppressed.suppressedAbilities.map(({ definition }) => definition.kind)).toEqual(["enrage", "momentum", "counter"]);
    expect(suppressed.attributes.attack).toBe(4);
    const separated = { ...battle, units: [ally, supporter, { ...opponent, x: 6 }] };
    expect(activeAbilities(separated, ally).map(({ kind }) => kind)).toEqual(["enrage", "momentum", "counter"]);
    expect(fighterTraits(separated, ally).attributes.attack).toBe(6);
    expect(ally.abilities?.map(({ definition }) => definition.kind)).toEqual(["enrage", "momentum"]);
  });

  it("rejects nested aura manipulation and Shield grants, but allows discrete grants of valid auras", () => {
    const malformed = (value: unknown) => value as AbilityDefinition;
    const nestedCover = { ...rally, effect: { type: "grant", ability: cover } };
    const nestedShield = { ...rally, effect: { type: "status", status: "shield" } };
    const recursive: { kind: "rally"; trigger: "played-from-hand"; targeting: { mode: "automatic"; target: "self" }; effect: unknown } =
      { kind: "rally", trigger: "played-from-hand", targeting: { mode: "automatic", target: "self" }, effect: null };
    recursive.effect = { type: "grant", ability: recursive };
    for (const ability of [
      { kind: "inspire", aura: { type: "grant", ability: cover } },
      { kind: "inspire", aura: { type: "grant", ability: { kind: "shield", status: "shield" } } },
      { kind: "inspire", aura: { type: "grant", ability: nestedCover } },
      { kind: "inspire", aura: { type: "grant", ability: nestedShield } },
      { kind: "inspire", aura: { type: "grant", ability: recursive } },
      { kind: "fear", aura: { type: "suppress", ability: "inspire" } },
      { kind: "inspire", aura: { type: "attribute", attribute: "defence", amount: 2 } },
      fear("attack", 2),
    ]) expect(validAbilityDefinition(malformed(ability))).toBe(false);
    expect(validAbilityDefinition(malformed(nestedCover))).toBe(true);
    const ally = fighter("ally", "blue", 3, 3);
    const enemy = fighter("enemy", "red", 2, 3);
    const battle = board(ally, enemy);
    const request = { kind: "effect", source: ally, targetId: ally.id, payload: { type: "grant", ability: cover } } as const;
    const granted = resolveEffects(battle, [request]).state;
    expect(activeAbilities(granted, now(granted, ally))).toContainEqual(cover);
    const illegal = malformed({ kind: "inspire", aura: { type: "grant", ability: nestedShield } });
    expect(resolveEffects(battle, [{ ...request, payload: { type: "grant", ability: illegal } }]))
      .toMatchObject({ state: battle, events: [], error: "Invalid ability definition." });
  });

  it("can grant Rally to a newly deployed fighter but never triggers it merely by entering an aura", () => {
    const source = { ...fighter("source", "blue", 3, 10, grant({ type: "grant", ability: rally })), defence: 6 };
    const recipient = fighter("ally", "blue", 3, 7);
    const enemy = fighter("enemy", "red", 0, 0);
    const battle = board(source, recipient, enemy);
    const moved = act(battle, select(recipient), move(3, 9));
    expect(activeAbilities(moved, now(moved, recipient))).toContainEqual(rally);
    expect(now(moved, source).defence).toBe(6);
    const deployed = battle.resources.blue.hand[0];
    const result = resolveAction(battle, { type: "play-card", cardId: deployed.id, target: { x: 3, y: 11 } });
    expect(result.events.some(({ trigger }) => trigger === "rally")).toBe(true);
    expect(now(result.state, source).defence).toBe(7);
  });
});

describe("Cover targeting", () => {
  it("blocks direct targeting and firing vision without changing physical line of sight or protecting its source", () => {
    const attacker = fighter("attacker", "blue", 0, 0);
    const source = fighter("source", "red", 0, 2, cover);
    const covered = fighter("covered", "red", 1, 1);
    const behind = fighter("behind", "red", 2, 2);
    const battle = board(attacker, source, covered, behind);
    expect(fighterTraits(battle, covered).protectedBy).toBe(source);
    expect(fighterTraits(battle, source).protectedBy).toBeUndefined();
    expect(hasLineOfSight([], attacker, covered)).toBe(true);
    expect(canAttack(battle, attacker, covered)).toBe(false);
    expect(canAttack(battle, attacker, source)).toBe(true);
    expect(canAttack(battle, attacker, behind)).toBe(false);
    expect(attackVision(battle, attacker).map(key)).not.toContain(key(covered));
    const mutual = { ...covered, abilities: [{ origin: "innate" as const, definition: cover }] };
    expect(fighterTraits(board(attacker, source, mutual), mutual).protectedBy).toBeUndefined();
    expect(fighterTraits(board(attacker, source, mutual), source).protectedBy).toBeUndefined();
    expect(canAttack(board(attacker, source, mutual), attacker, mutual)).toBe(true);
  });

  it("respects Cover during Charge and exposes the next legal target after a Momentum knockout", () => {
    const attacker = { ...fighter("attacker", "blue", 1, 1, charge, momentum), readyRound: 2 };
    const source = { ...fighter("source", "red", 1, 3, cover), defence: 4 };
    const covered = fighter("covered", "red", 2, 2);
    const battle = board(attacker, source, covered);
    const charged = act(battle, select(attacker));
    expect(act(charged, attack(covered))).toBe(charged);
    expect(attackTargets(charged, attacker)).toEqual([source]);
    const chain = act(charged, attack(source));
    expect(chain.activation?.stage).toBe("momentum");
    expect(attackTargets(chain, attacker)).toEqual([covered]);
    expect(now(act(chain, attack(covered)), covered).defence).toBe(4);
    const walk = { ...battle, activeTeam: "red" as const };
    const moved = act(walk, select(source), move(1, 5));
    expect(fighterTraits(moved, covered).protectedBy).toBeUndefined();
  });

  it("drops a queued attack if editing the earlier knockout leaves its Cover source alive", () => {
    const attacker = fighter("attacker", "blue", 1, 1, momentum);
    const source = { ...fighter("source", "red", 1, 3, cover), defence: 4 };
    const covered = fighter("covered", "red", 2, 2);
    const other = { ...fighter("other", "red", 3, 1), defence: 4 };
    const battle = board(attacker, source, covered, other);
    let draft = advanceActivation(battle, null, select(attacker));
    draft = advanceActivation(battle, draft, attack(source));
    draft = advanceActivation(battle, draft, attack(covered));
    expect(draft?.choices?.targets).toEqual([source.id, covered.id]);
    const revised = advanceActivation(battle, draft, { type: "edit-attack", index: 0, unitId: other.id });
    expect(revised?.state.activation?.stage).toBe("momentum");
    expect(revised?.choices?.targets).toEqual([other.id]);
    expect(revised?.notice).toMatch(/covered from B4/);
    expect(now(battle, covered).defence).toBe(8);
  });

  it("allows hostile Specials, Counter and Aftershock against covered fighters", () => {
    const attacker = { ...fighter("a", "blue", 1, 1), attack: 3 };
    const guard = fighter("guard", "blue", 1, 2, cover);
    const target = fighter("target", "red", 2, 1, counter(2), aftershock);
    const coverRed = fighter("guard2", "red", 2, 2, cover);
    const battle = {
      ...board(attacker, guard, target, coverRed),
      resources: createBattle(8, 12, "mechanics").resources,
    };
    expect(fighterTraits(battle, target).protectedBy).toBe(coverRed);
    const cryo = battle.resources.blue.hand.find(({ definitionId }) => definitionId === "cryo-blast")!;
    expect(isFrozen(now(act(battle, { type: "play-card", cardId: cryo.id, target }), target))).toBe(true);
    const exposed = board(attacker, guard, target);
    const retaliation = act(exposed, select(attacker), hold, attack(target));
    expect(now(retaliation, attacker).defence).toBe(6);
    const chain = resolveEffects(exposed, [abilityDamage(attacker, target, 9)]);
    expect(chain.events.some(({ trigger, damage }) => trigger === "aftershock" && damage?.targetId === attacker.id)).toBe(true);
    expect(now(chain.state, attacker).defence).toBe(5);
  });
});

describe("planning and wave snapshots", () => {
  it("locks movement at phase start while updating effective attack and range at the destination", () => {
    const mover = { ...fighter("a", "blue", 1, 1), movement: 1, range: 2 };
    const ally = fighter("boost", "blue", 3, 1, inspire("movement", 2), inspire("attack", 2), inspire("range", 1));
    const enemy = fighter("enemy", "red", 2, 5);
    const fearSource = fighter("fear", "red", 3, 3, fear("attack", -1), fear("movement", -2));
    const battle = board(mover, ally, enemy, fearSource);
    expect(movementPaths(battle, mover).has("3,2")).toBe(false);
    const moved = act(battle, select(mover), move(2, 2));
    const staged = now(moved, mover);
    expect(fighterTraits(moved, staged).attributes).toEqual({ movement: 1, attack: 5, range: 3 });
    const proposed = advanceActivation(battle, advanceActivation(battle, null, select(mover)), move(2, 2));
    const aimed = advanceActivation(battle, proposed, attack(enemy));
    expect(aimed?.confirmation?.events.find(({ kind }) => kind === "shot")?.actions[0].amount).toBe(5);
    expect(aimed?.confirmation?.state).toEqual(act(moved, attack(enemy)));
    const revised = advanceActivation(battle, aimed, move(1, 2));
    expect(revised?.notice).toMatch(/outside Range 2/);
    expect(revised?.attacks).toEqual([]);
    expect(battle.units[0]).toEqual(mover);
    expect(battle.completed).toEqual([]);
  });

  it("keeps a movement allowance gained at the start when the path leaves that aura", () => {
    const mover = { ...fighter("a", "blue", 1, 1), movement: 1 };
    const ally = fighter("boost", "blue", 2, 1, inspire("movement", 2));
    const enemy = fighter("enemy", "red", 7, 8);
    const moved = act(board(mover, ally, enemy), select(mover), move(1, 4));
    expect(now(moved, mover)).toMatchObject({ x: 1, y: 4 });
    expect(effectiveAttribute(moved, now(moved, mover), "movement")).toBe(1);
    const retreating = fighter("retreat", "blue", 1, 1, retreat);
    expect(retreatPaths(board(retreating, ally, enemy), retreating).has("1,4")).toBe(false);
  });

  it("retains captured Aftershock in a shared knockout wave and resolves a draw", () => {
    const giver = { ...fighter("giver", "red", 3, 1, grant({ type: "grant", ability: aftershock })), defence: 3 };
    const victim = { ...fighter("victim", "red", 2, 1), defence: 3 };
    const enemy = { ...fighter("enemy", "blue", 1, 1), defence: 3 };
    const battle = board(giver, victim, enemy);
    const result = resolveEffects(battle, [abilityDamage(enemy, giver, 3), abilityDamage(enemy, victim, 3)]);
    expect(result.waves[0].damage[1].targetAbilities).toContainEqual(aftershock);
    expect(result.events.find(({ kind }) => kind === "knockout")?.knockouts?.map(({ id }) => id)).toEqual(["giver", "victim"]);
    expect(result.waves[0].state.winner).toBeNull();
    expect(result.waves[1].damage[0].source.id).toBe(victim.id);
    expect(result.state).toMatchObject({ phase: "complete", winner: "draw" });
  });

  it("re-evaluates Momentum after each effect chain when an aura source is removed", () => {
    const attacker = fighter("a", "blue", 2, 2);
    const giver = { ...fighter("giver", "blue", 2, 1, grant({ type: "grant", ability: momentum })), defence: 3 };
    const first = { ...fighter("first", "red", 3, 2, aftershock), defence: 4 };
    const next = fighter("next", "red", 4, 2);
    const battle = board(attacker, giver, first, next);
    expect(activeAbilities(battle, attacker)).toContainEqual(momentum);
    const lost = act(battle, select(attacker), hold, attack(first));
    expect(now(lost, giver)).toBeUndefined();
    expect(lost.activation).toBeNull();
    expect(now(lost, next).defence).toBe(8);
    const safe = { ...first, abilities: [] };
    expect(act(board(attacker, giver, safe, next), select(attacker), hold, attack(safe)).activation?.stage).toBe("momentum");
    const threat = { ...first, abilities: [{ origin: "innate" as const, definition: suppress("momentum") }] };
    expect(activeAbilities(board(attacker, giver, threat, next), attacker)).not.toContainEqual(momentum);
  });
});

it("gives all thirteen abilities to the test deck and preserves the prototype card definitions", () => {
  const experimental = createBattle(8, 12, "mechanics");
  const prototype = createBattle(8, 12);
  const kinds = new Set(experimental.resources.blue.hand.flatMap((card) => {
    const { effect } = definitions.cardDefinition(card);
    return effect.type === "deploy" ? effect.abilities?.map(({ kind }) => kind) ?? []
      : effect.type === "hostile-status" ? [effect.status] : [];
  }));
  expect(kinds).toEqual(new Set(["rally", "aftershock", "shield", "enrage", "counter", "charge", "momentum", "retreat", "freeze", "ensnare", "inspire", "fear", "cover"]));
  expect(experimental.resources.blue.hand).toHaveLength(10);
  expect(prototype.resources.blue.hand.map(({ definitionId }) => definitionId)).toEqual([
    "runner", "runner", "brawler", "brawler", "gunner", "gunner", "enforcer", "barricade", "armour", "firepower",
  ]);
  expect(prototype.resources.blue.hand.every((card) => {
    const { effect } = definitions.cardDefinition(card);
    return effect.type !== "deploy" || !effect.abilities;
  })).toBe(true);
});

it("AI can eliminate a Frozen Cover source and attack its ally in the same turn", () => {
  const attacker = { ...fighter("a", "blue", 1, 1, momentum), movement: 0 };
  const guard: Unit = { ...fighter("guard", "red", 1, 3, cover), defence: 4,
    statuses: [{ kind: "freeze", expiresAfter: { team: "red", teamTurn: 1 } }] };
  const protectedEnemy = { ...fighter("target", "red", 2, 2), defence: 4 };
  const result = playAITurn(board(attacker, guard, protectedEnemy));
  expect(result.events.filter(({ kind }) => kind === "shot").map(({ actions }) => key(actions[0].to)))
    .toEqual([key(guard), key(protectedEnemy)]);
  expect(result.state).toMatchObject({ winner: "blue", activation: null });
});

it("AI considers moving into Inspire and avoids a weaker shot while under Fear", () => {
  const attacker = { ...fighter("a", "blue", 2, 2), movement: 1 };
  const ally = fighter("ally", "blue", 1, 4, inspire("attack", 2));
  const opponent = fighter("opponent", "red", 4, 2, fear("attack", -1));
  const battle = { ...board(attacker, ally, opponent), completed: [ally.id] };
  const turn = playAITurn(battle);
  const shot = turn.events.find(({ kind }) => kind === "shot")!;
  expect(shot.actions[0]).toMatchObject({ from: { x: 2, y: 3 }, amount: 6 });
  expect(turn.state.activation).toBeNull();
});
