import { describe, expect, it } from "vitest";
import { hasShield } from "./abilities";
import { effectiveAttribute, fighterTraits } from "./auras";
import { createBattle } from "./battle";
import { cardTargets, openingView, planCard, startTurn } from "./cards";
import { canAttack, hasLineOfSight } from "./combat";
import { UNIT_DEFINITIONS } from "./config";
import { arenaCardDefinition, type CorePlayerId } from "./coreSet";
import { resolveEffects } from "./effects";
import { movementPaths } from "./movement";
import { isAvailable, resolveAction } from "./resolve";
import { isFrozen } from "./statuses";
import { footprintTiles, solidTiles } from "./terrain";
import type { Battle, CardDefinitionId, Player, Position, Unit } from "./types";

const tile = (x: number, y: number) => ({ x, y });
const player = (id: string, kind: CorePlayerId, team: Player, at: Position, change?: Partial<Unit>): Unit => ({
  id, kind, player: team, ...at, ...UNIT_DEFINITIONS[kind], maxDefence: UNIT_DEFINITIONS[kind].defence, ...change,
});
const deck = (...ids: CardDefinitionId[]) => [...ids, ...Array<string>(10 - ids.length).fill("core-001")];
const opening = (...cards: CardDefinitionId[]) => createBattle(8, 12, { core: { blue: deck(...cards), red: deck(...cards) } });
const combat = (cards: CardDefinitionId[], units: Unit[], first: Player = "blue") =>
  startTurn({ ...opening(...cards), firstTeam: first, phase: "combat", units, obstacles: [] }, first, 1);
const inHand = (state: Battle, id: CardDefinitionId) => state.resources[state.activeTeam].hand.find((card) => card.definitionId === id)!.id;
const play = (state: Battle, id: CardDefinitionId, target: Position) =>
  ({ type: "play-card", cardId: inHand(state, id), target: tile(target.x, target.y) } as const);
const unitIn = (state: Battle, unit: Unit) => state.units.find(({ id }) => id === unit.id)!;
const commit = { type: "commit-setup" } as const;
const end = { type: "end-turn" } as const;

describe("Core Special targeting and effects", () => {
  it("previews friendly Specials in private setup, supports undo, and reveals the remaining upgrades", () => {
    const openingBoard = opening("core-021", "core-022", "core-023", "core-024", "core-025", "core-011");
    const ally = tile(2, 11);
    for (const id of ["core-021", "core-022", "core-023", "core-024", "core-025"] as const)
      expect(cardTargets(openingBoard, inHand(openingBoard, id))).toEqual([]);
    let state = resolveAction(openingBoard, play(openingBoard, "core-001", ally)).state;
    for (const id of ["core-024", "core-025"] as const) {
      expect(cardTargets(state, inHand(state, id))).toEqual([]);
      expect(resolveAction(state, play(state, id, ally)).state).toBe(state);
    }
    for (const id of ["core-021", "core-022", "core-023"] as const) {
      const command = play(state, id, ally);
      expect(cardTargets(state, command.cardId)).toEqual([ally]);
      const preview = planCard(state, command)?.state;
      const spent = resolveAction(state, command).state;
      expect(openingView(spent, "blue").units).toEqual(preview?.units);
      expect(openingView(spent, "blue").resources.blue).toEqual(preview?.resources.blue);
      expect(openingView(spent, "red").units).toEqual([]);
      expect(openingView(spent, "red").setup.blue.plays).toEqual([]);
      state = spent;
    }
    const beforeUndo = openingView(state, "blue");
    expect(beforeUndo.units[0]).toMatchObject({ attack: 3, defence: 10, maxDefence: 10, statuses: [{ kind: "shield" }] });
    const undone = resolveAction(state, { type: "undo-setup" }).state;
    expect(openingView(undone, "blue").units[0].statuses).toBeUndefined();
    expect(openingView(undone, "blue").resources.blue.actions).toBe(beforeUndo.resources.blue.actions + 1);
    state = resolveAction(undone, commit).state;
    state = resolveAction(state, play(state, "core-011", tile(1, 0))).state;
    expect(cardTargets(state, inHand(state, "core-023"))).toEqual([]);
    expect(resolveAction(state, play(state, "core-023", tile(1, 0))).state).toBe(state);
    const revealed = resolveAction(state, commit, () => "blue").state;
    expect(revealed.units[0]).toMatchObject({ attack: 3, defence: 10, maxDefence: 10 });
    expect(revealed.units[0].statuses).toBeUndefined();
  });

  it("stacks Armour and Firepower, preserves wounds and combines Rally, Inspire and Enrage", () => {
    const berserker = player("ally", "core-009", "blue", tile(2, 11), {
      defence: 11, abilities: [{ origin: "innate", definition: {
        kind: "enrage", condition: "below-maximum-defence", modifier: { type: "attribute", attribute: "attack", amount: 3 },
      } }],
    });
    const captain = player("captain", "core-008", "blue", tile(1, 11), { abilities: [{ origin: "innate", definition: {
      kind: "inspire", aura: { type: "attribute", attribute: "attack", amount: 1 },
    } }] });
    const enemy = player("enemy", "core-001", "red", tile(2, 3));
    let state = combat(["core-021", "core-021", "core-022", "core-022", "core-012"], [berserker, captain, enemy]);
    state = resolveAction(state, { ...play(state, "core-012", tile(3, 11)), rallyTargetId: berserker.id }).state;
    for (const id of ["core-021", "core-021", "core-022", "core-022"] as const) {
      const command = play(state, id, berserker);
      expect(cardTargets(state, command.cardId)).not.toContainEqual(tile(enemy.x, enemy.y));
      const next = resolveAction(state, command).state;
      expect(planCard(state, command)?.state).toEqual(next);
      expect(next.resources.blue.actions).toBe(state.resources.blue.actions - 1);
      state = next;
    }
    const updated = unitIn(state, berserker);
    expect(updated).toMatchObject({ defence: 19, maxDefence: 24, attack: 7 });
    expect(effectiveAttribute(state, updated, "attack")).toBe(11);
  });

  it("grants Shield once, absorbs an entire hit, and can replenish the consumed Shield", () => {
    const ally = player("ally", "core-001", "blue", tile(0, 5));
    const enemy = player("enemy", "core-001", "red", tile(1, 5));
    const state = combat(["core-023", "core-023"], [ally, enemy]);
    const command = play(state, "core-023", ally);
    expect(cardTargets(state, command.cardId)).toEqual([tile(0, 5)]);
    const granted = resolveAction(state, command);
    expect(granted.events.map(({ kind }) => kind)).toEqual(["card", "ability"]);
    expect(granted.events[1].feedback).toBe("SHIELD");
    expect(resolveAction(granted.state, play(granted.state, "core-023", ally)).state).toBe(granted.state);
    const hit = resolveEffects(granted.state, [{ kind: "direct-attack", source: enemy, targetId: ally.id, amount: 99 }]);
    expect(hit.events[0].damage).toMatchObject({ actual: 0, absorbed: 99 });
    expect(unitIn(hit.state, ally).defence).toBe(ally.defence);
    expect(hasShield(unitIn(hit.state, ally))).toBe(false);
    const replenished = resolveAction(hit.state, play(hit.state, "core-023", ally)).state;
    expect(unitIn(replenished, ally).statuses).toEqual([{ kind: "shield" }]);
  });

  it("heals at most six and only targets wounded living allies, with Enrage ending at full Defence", () => {
    const ally = player("ally", "core-009", "blue", tile(1, 5), {
      defence: 8, abilities: [{ origin: "innate", definition: {
        kind: "enrage", condition: "below-maximum-defence", modifier: { type: "attribute", attribute: "attack", amount: 3 },
      } }],
    });
    const healthy = player("healthy", "core-001", "blue", tile(2, 5));
    const enemy = player("enemy", "core-001", "red", tile(3, 5), { defence: 1 });
    const lost = player("lost", "core-001", "blue", tile(4, 5), { defence: 1 });
    const state = resolveEffects(combat(["core-024", "core-024"], [ally, healthy, enemy, lost]),
      [{ kind: "direct-attack", source: enemy, targetId: lost.id, amount: 1 }]).state;
    expect(state.units.some(({ id }) => id === lost.id)).toBe(false);
    const command = play(state, "core-024", ally);
    expect(cardTargets(state, command.cardId)).toEqual([tile(1, 5)]);
    for (const target of [healthy, enemy, lost, tile(-1, 5)]) {
      expect(planCard(state, { ...command, target })).toBeUndefined();
      expect(resolveAction(state, { ...command, target }).state).toBe(state);
    }
    const healed = resolveAction(state, command);
    expect(healed.state).toEqual(planCard(state, command)?.state);
    expect(unitIn(healed.state, ally)).toMatchObject({ defence: 14, maxDefence: 16 });
    expect(fighterTraits(healed.state, unitIn(healed.state, ally)).enraged).toBe(true);
    const full = resolveAction(healed.state, play(healed.state, "core-024", ally));
    expect(unitIn(full.state, ally)).toMatchObject({ defence: 16, maxDefence: 16 });
    expect(full.events.at(-1)?.feedback).toBe("+2 DEF · ENRAGE OFF");
    expect(effectiveAttribute(full.state, unitIn(full.state, ally), "attack")).toBe(4);
  });

  it("freezes through obstacles and Cover without spending Shield or extending a same-turn expiry", () => {
    const caster = player("caster", "core-001", "blue", tile(0, 4));
    const shielded = player("shielded", "core-010", "red", tile(5, 4), { statuses: [{ kind: "shield" }] });
    const guard = player("guard", "core-007", "red", tile(5, 5), { abilities: [{ origin: "innate", definition: {
      kind: "cover", aura: "protect-adjacent-allies-from-direct-attacks",
    } }] });
    const anchor = tile(2, 4);
    const started = combat(["core-025", "core-025", "core-025"], [caster, shielded, guard], "red");
    let state: Battle = { ...resolveAction(started, end).state, terrain: [{
      id: "wall", definitionId: "core-028", anchor, tiles: footprintTiles(arenaCardDefinition("core-028").footprint, anchor),
    }], resources: { ...started.resources, blue: { ...started.resources.blue, actions: 6 } } };
    expect(hasLineOfSight(solidTiles(state), caster, shielded)).toBe(false);
    expect(fighterTraits(state, shielded).protectedBy?.id).toBe(guard.id);
    const command = play(state, "core-025", shielded);
    expect(cardTargets(state, command.cardId)).toEqual([tile(5, 4), tile(5, 5)]);
    expect(resolveAction(state, { ...command, target: caster }).state).toBe(state);
    const unaffordable = { ...state, resources: { ...state.resources, blue: { ...state.resources.blue, actions: 1 } } };
    expect(resolveAction(unaffordable, command).state).toBe(unaffordable);
    const first = resolveAction(state, command);
    expect(first.state).toEqual(planCard(state, command)?.state);
    expect(first.state.resources.blue.actions).toBe(4);
    const status = { kind: "freeze", expiresAfter: { team: "red", teamTurn: 2 } };
    expect(unitIn(first.state, shielded).statuses).toEqual([{ kind: "shield" }, status]);
    state = resolveAction(first.state, play(first.state, "core-025", shielded)).state;
    expect(unitIn(state, shielded).statuses).toEqual([{ kind: "shield" }, status]);
    state = resolveAction(state, play(state, "core-025", guard)).state;
    expect(fighterTraits(state, unitIn(state, shielded)).protectedBy?.id).toBe(guard.id);
    const enemyTurn = resolveAction(state, end).state;
    expect(isAvailable(enemyTurn, guard.id)).toBe(false);
    expect(movementPaths(enemyTurn, unitIn(enemyTurn, shielded)).size).toBe(0);
    expect(canAttack(enemyTurn, unitIn(enemyTurn, shielded), caster)).toBe(false);
    const thawed = resolveAction(enemyTurn, end);
    expect(thawed.events[0].status).toMatchObject({ kind: "freeze", change: "expired" });
    expect(thawed.state.units.filter(isFrozen)).toEqual([]);
    expect(hasShield(unitIn(thawed.state, shielded))).toBe(true);
  });
});
