import { describe, expect, it } from "vitest";
import { advanceActivation } from "./activationPlan";
import { hasShield, type AbilityDefinition } from "./abilities";
import { effectiveAttribute, fighterTraits } from "./auras";
import { createBattle } from "./battle";
import { cardTargets, openingView, planCard } from "./cards";
import { canAttack } from "./combat";
import { arenaCardDefinition, RESERVED_ARENA_CARDS, type ArenaCardId } from "./coreSet";
import { movementPaths, retreatPaths } from "./movement";
import { resolveAction } from "./resolve";
import { arenaConnected, footprintTiles, solidTiles } from "./terrain";
import type { Battle, CardDefinitionId, Command, Player, Position, Unit } from "./types";

const at = (x: number, y: number) => ({ x, y });
const player = (id: string, team: Player, p: Position, change: Partial<Unit> = {}): Unit =>
  ({ id, kind: "runner", player: team, ...p, attack: 3, movement: 3, range: 5, defence: 8, maxDefence: 8, ...change });
const feature = (definitionId: ArenaCardId, anchor: Position, id: string = definitionId) =>
  ({ id, definitionId, anchor, tiles: footprintTiles(arenaCardDefinition(definitionId).footprint, anchor) });
const innate = (definition: AbilityDefinition) => ({ definition, origin: "innate" as const });
const deck = (...cards: CardDefinitionId[]): CardDefinitionId[] => [...cards, ...Array<CardDefinitionId>(10 - cards.length).fill("core-001")];
const opening = (blue = deck("core-016", "core-017", "core-018", "core-019", "core-020", "core-028"),
  red = blue, width = 8, height = 12) => {
  // Reserved cards remain usable in engine fixtures even though Core Set deck construction rejects them.
  const activeDeck = (ids: CardDefinitionId[]) => ids.map((id) =>
    RESERVED_ARENA_CARDS.some((card) => card.id === id) ? "core-001" : id);
  const state = createBattle(width, height, { core: { blue: activeDeck(blue), red: activeDeck(red) } });
  const withCards = (team: Player, ids: CardDefinitionId[]) => ({
    ...state.resources[team], hand: state.resources[team].hand.map((card, index) => ({ ...card, definitionId: ids[index] })),
  });
  return { ...state, resources: { blue: withCards("blue", blue), red: withCards("red", red) } };
};
const combat = (blue: Unit, red: Unit, terrain: Battle["terrain"] = [], obstacles: Position[] = []): Battle =>
  ({ ...opening(), phase: "combat", units: [blue, red], terrain, obstacles });
const play = (state: Battle, definitionId: CardDefinitionId, target: Position) => ({
  type: "play-card", cardId: state.resources[state.activeTeam].hand.find((card) => card.definitionId === definitionId)!.id, target,
} as const);
const make = (state: Battle, command: Command) => resolveAction(state, command, () => "blue");
const commit = { type: "commit-setup" } as const;
const selected = (state: Battle, id = "blue") => make(state, { type: "select", unitId: id }).state;
const move = (x: number, y: number) => ({ type: "move", target: at(x, y) } as const);

describe("Arena Card placement", () => {
  it.each([
    ["core-016", [at(3, 5), at(4, 5), at(5, 5)]],
    ["core-017", [at(3, 5), at(3, 6), at(3, 7)]],
    ["core-018", [at(3, 5), at(4, 5), at(3, 6), at(4, 6)]],
    ["core-019", [at(3, 5), at(4, 5)]],
    ["core-020", [at(3, 5), at(3, 6)]],
    ["core-028", [at(3, 5), at(4, 5), at(3, 6), at(4, 6)]],
  ] as const)("commits the fixed north-west anchored footprint for %s", (id, expected) => {
    const state = combat(player("blue", "blue", at(0, 11)), player("red", "red", at(0, 0)));
    const command = play(state, id, at(3, 5));
    const planned = planCard(state, command);
    const result = make(state, command);
    expect(planned?.state).toEqual(result.state);
    expect(result.state.terrain).toEqual([{ id: command.cardId, definitionId: id, anchor: at(3, 5), tiles: expected }]);
    expect(result.events[0].state.terrain).toEqual(result.state.terrain);
    expect(result.state.resources.blue.actions).toBe(state.resources.blue.actions - arenaCardDefinition(id).cost);
    expect(state.terrain).toEqual([]);
  });

  it("blocks movement and shots through all four Bunker tiles and rejects a disconnected placement", () => {
    const bunker = feature("core-028", at(3, 4));
    for (const tile of bunker.tiles) {
      const blue = player("blue", "blue", at(2, tile.y));
      const red = player("red", "red", at(5, tile.y));
      const board = combat(blue, red, [bunker]);
      expect(movementPaths(board, blue).has(`${tile.x},${tile.y}`)).toBe(false);
      expect(canAttack(board, blue, red)).toBe(false);
    }
    const openingBoard = { ...opening(deck("core-028"), undefined, 4, 4), obstacles: [at(0, 1), at(3, 1)] };
    const command = play(openingBoard, "core-028", at(1, 1));
    expect(cardTargets(openingBoard, command.cardId)).not.toContainEqual(command.target);
    expect(make(openingBoard, command).state).toBe(openingBoard);
  });

  it("rejects invalid anchors, occupied footprint tiles, walls and non-solid terrain without spending the card", () => {
    const state = combat(player("blue", "blue", at(3, 3)), player("red", "red", at(0, 0)),
      [feature("core-020", at(5, 4))], [at(3, 6)]);
    for (const anchor of [at(7, 4), at(2, 2), at(2, 5), at(4, 4), at(-1, 5), at(2.5, 3)]) {
      const command = play(state, "core-018", anchor);
      expect(cardTargets(state, command.cardId)).not.toContainEqual(anchor);
      expect(planCard(state, command)).toBeUndefined();
      expect(make(state, command).state).toBe(state);
    }
  });

  it("keeps cumulative private plans editable and reveals both with distinct terrain identities", () => {
    const state = opening(deck("core-020", "core-020"));
    expect(cardTargets(state, state.resources.blue.hand[0].id)).toContainEqual(at(2, 9));
    expect(cardTargets(state, state.resources.blue.hand[0].id)).not.toContainEqual(at(2, 8));
    const first = make(state, play(state, "core-020", at(2, 9))).state;
    expect(first.terrain).toBeUndefined();
    expect(openingView(first, "red").terrain).toBeUndefined();
    expect(openingView(first, "blue").terrain).toHaveLength(1);
    const undone = make(first, { type: "undo-setup" }).state;
    expect(openingView(undone, "blue").terrain).toBeUndefined();
    expect(openingView(undone, "blue").resources.blue.actions).toBe(state.resources.blue.actions);
    let projected = make(first, { type: "play-card", cardId: state.resources.blue.hand[1].id, target: at(3, 10) }).state;
    const copyIds = openingView(projected, "blue").terrain!.map(({ id }) => id);
    expect(new Set(copyIds).size).toBe(2);
    // A Player may deploy onto traversable terrain on the home row.
    projected = make(projected, play(projected, "core-001", at(3, 11))).state;
    expect(make(projected, play(projected, "core-001", at(4, 10))).state).toBe(projected);
    projected = make(projected, commit).state;
    expect(openingView(projected, "red").terrain).toBeUndefined();
    expect(cardTargets(projected, projected.resources.red.hand[0].id)).not.toContainEqual(at(0, 2));
    projected = make(projected, play(projected, "core-020", at(3, 0))).state;
    projected = make(projected, play(projected, "core-001", at(6, 0))).state;
    const result = make(projected, commit);
    expect(result.state.phase).toBe("combat");
    expect(result.state.terrain?.map(({ id }) => id)).toEqual([...copyIds, state.resources.red.hand[0].id]);
  });

  it("rejects enclosing an occupied tile and rejects the last solid card in a cumulative barrier", () => {
    const state = { ...opening(deck("core-016", "core-016"), undefined, 6, 6), obstacles: [at(1, 5)] };
    const withPlayer = make(state, play(state, "core-001", at(0, 5))).state;
    expect(make(withPlayer, play(withPlayer, "core-016", at(0, 4))).state).toBe(withPlayer);
    const otherSide = make(state, play(state, "core-016", at(3, 3))).state;
    const last = { type: "play-card", cardId: state.resources.blue.hand[1].id, target: at(0, 3) } as const;
    expect(cardTargets(otherSide, last.cardId)).not.toContainEqual(last.target);
    expect(make(otherSide, last).state).toBe(otherSide);
  });

  it("returns the later conflicting wall with its Action cost unspent after simultaneous reveal", () => {
    let state = opening(deck("core-016"), undefined, 6, 4);
    const retained = state.resources.red.hand[0];
    state = make(state, play(state, "core-016", at(0, 1))).state;
    state = make(state, play(state, "core-001", at(0, 3))).state;
    state = make(state, commit).state;
    expect(cardTargets(state, retained.id)).toContainEqual(at(3, 1));
    state = make(state, play(state, "core-016", at(3, 1))).state;
    state = make(state, play(state, "core-001", at(5, 0))).state;
    const result = make(state, commit);
    expect(result.state.terrain?.map(({ anchor }) => anchor)).toEqual([at(0, 1)]);
    expect(result.state.resources.red.hand).toContainEqual(retained);
    expect(result.state.resources.red.actions).toBe(4);
    expect(result.events[0].openingTerrainReturns?.[0]).toContain("Magenta’s Blast Wall");
    expect(arenaConnected(result.state, solidTiles(result.state))).toBe(true);
  });

  it("blocks movement and shots on every solid tile and keeps diagonal connectivity", () => {
    const walls = feature("core-017", at(3, 2));
    for (const { y } of walls.tiles) {
      const blue = player("blue", "blue", at(1, y));
      const red = player("red", "red", at(5, y));
      const board = combat(blue, red, [walls]);
      expect(movementPaths(board, blue).has(`3,${y}`)).toBe(false);
      expect(canAttack(board, blue, red)).toBe(false);
      expect(canAttack(combat(blue, red, [feature("core-019", at(3, y))]), blue, red)).toBe(true);
    }
    expect(arenaConnected({ width: 2, height: 2 }, [at(0, 1), at(1, 0)])).toBe(true);
  });
});

const grid = feature("core-018", at(2, 2));
const forced = [at(2, 1), at(3, 1)];
const distant = player("red", "red", at(7, 10));

describe("Electro Grid", () => {
  it("uses the safest equally short route and pays per intermediate entry when the hazard cannot be avoided", () => {
    const blue = player("blue", "blue", at(1, 2));
    const safe = combat(blue, distant, [grid]);
    expect(movementPaths(safe, blue).get("4,2")).toEqual([at(2, 1), at(3, 1), at(4, 2)]);
    const state = combat(blue, distant, [grid], forced);
    const command = move(4, 2);
    const committed = make(selected(state), command);
    expect(committed.events.map(({ kind }) => kind)).toEqual(["move", "damage", "move", "damage", "move"]);
    expect(committed.events.filter(({ damage }) => damage).map(({ damage }) => damage?.kind)).toEqual(["environment", "environment"]);
    expect(committed.state.units[0]).toMatchObject({ ...command.target, defence: 4, maxDefence: 8 });
    const draft = advanceActivation(state, advanceActivation(state, null, { type: "select", unitId: blue.id }), command);
    expect(draft?.movement).toEqual(committed.events);
    expect(draft?.state.units).toEqual(committed.state.units);
    expect(state.units[0].defence).toBe(8);
  });

  it("uses Shield once, enters Enrage immediately on the next hit, and treats leaving and holding as safe", () => {
    const blue = player("blue", "blue", at(1, 2), {
      statuses: [{ kind: "shield" }],
      abilities: [
        innate({ kind: "enrage", condition: "below-maximum-defence", modifier: { type: "attribute", attribute: "attack", amount: 2 } }),
        innate({ kind: "counter", trigger: "survived-positive-attack", damage: 3 }),
      ],
    });
    const state = combat(blue, distant, [grid], forced);
    const result = make(selected(state), move(4, 2));
    const hits = result.events.filter(({ damage }) => damage);
    expect(hits.map(({ damage }) => [damage?.absorbed, damage?.actual])).toEqual([[2, 0], [0, 2]]);
    expect(hits[1].feedback).toContain("ENRAGE ON");
    expect(effectiveAttribute(result.state, result.state.units[0], "attack")).toBe(5);
    expect(hasShield(result.state.units[0])).toBe(false);
    expect(result.events.some(({ trigger }) => trigger === "counter")).toBe(false);
    const red = player("red", "red", at(2, 2));
    const occupied = { ...combat(blue, red, [grid]), activeTeam: "red" as const };
    expect(make(selected(occupied, "red"), { type: "hold" }).events).toEqual([]);
    expect(make(selected(occupied, "red"), move(2, 1)).state.units[1].defence).toBe(8);
    const redEntering = { ...occupied, units: [blue, { ...red, ...at(2, 1) }] };
    expect(make(selected(redEntering, "red"), move(2, 2)).state.units[1].defence).toBe(6);
  });

  it("stops at the lethal intermediate tile, supports revising the draft, and resolves Aftershock and victory", () => {
    const blue = player("blue", "blue", at(1, 2), { defence: 2 });
    const state = combat(blue, distant, [grid], forced);
    const intended = move(4, 2);
    const result = make(selected(state), intended);
    expect(result.events.map(({ kind }) => kind)).toEqual(["move", "damage", "knockout"]);
    expect(result.events.at(-1)?.knockouts?.[0]).toMatchObject(at(2, 2));
    expect(result.state).toMatchObject({ winner: "red", activation: null, units: [distant] });
    const planned = advanceActivation(state, advanceActivation(state, null, { type: "select", unitId: blue.id }), intended)!;
    expect(planned.confirmation).toEqual(result);
    expect(advanceActivation(state, planned, move(1, 1))?.confirmation?.state.winner).toBeNull();
    const explosive = { ...blue, abilities: [innate({
      kind: "aftershock", trigger: "knocked-out", targeting: { mode: "automatic", eligible: "enemy", condition: "adjacent", all: true },
      effect: { type: "damage", amount: 3 },
    })] };
    const draw = combat(explosive, { ...distant, ...at(1, 3), defence: 3 }, [grid], forced);
    const wave = make(selected(draw), intended);
    expect(wave.events.filter(({ trigger }) => trigger === "aftershock")).toHaveLength(1);
    expect(wave.state).toMatchObject({ winner: "draw", activation: null });
  });
});

describe("beneficial terrain", () => {
  it("adds Power Station Attack immediately, combines modifiers, and removes the bonus on exit", () => {
    const captain = player("captain", "blue", at(3, 1), { abilities: [
      innate({ kind: "inspire", aura: { type: "attribute", attribute: "attack", amount: 1 } }),
    ] });
    const blue = player("blue", "blue", at(1, 2), { attack: 4, defence: 6, abilities: [
      innate({ kind: "enrage", condition: "below-maximum-defence", modifier: { type: "attribute", attribute: "attack", amount: 2 } }),
    ] });
    const red = player("red", "red", at(4, 2));
    const state = { ...combat(blue, red, [feature("core-019", at(2, 2))]), units: [blue, captain, red] };
    const entered = make(selected(state), move(2, 2)).state;
    const fighter = entered.units[0];
    expect(fighter.attack).toBe(4);
    expect(fighterTraits(entered, fighter)).toMatchObject({
      attributes: { attack: 9 }, breakdown: { terrain: { name: "Power Station", attack: 2 } },
    });
    expect(make(entered, { type: "attack", unitId: red.id }).events[0].actions[0].amount).toBe(9);
    expect(effectiveAttribute(entered, { ...fighter, ...at(1, 2) }, "attack")).toBe(6);
    expect(effectiveAttribute(state, { ...red, ...at(3, 2) }, "attack")).toBe(5);
  });

  it("samples Launch Pad at the start of normal and Retreat movement, then applies Freeze and Ensnare", () => {
    const blue = player("blue", "blue", at(0, 1), { movement: 2, abilities: [
      innate({ kind: "retreat", activation: "post-attack-move", movement: 1 }),
    ] });
    const launch = feature("core-020", at(1, 1));
    const state = combat(blue, distant, [launch]);
    expect(movementPaths(state, blue).has("3,1")).toBe(false);
    const entered = make(selected(state), move(1, 1)).state;
    const fighter = entered.units[0];
    expect(fighter.movement).toBe(2);
    expect(movementPaths(entered, fighter).get("5,1")).toHaveLength(4);
    expect(retreatPaths(entered, fighter).get("4,1")).toHaveLength(3);
    expect(retreatPaths(entered, fighter).has("5,1")).toBe(false);
    const expiresAfter = { team: "blue", teamTurn: 1 } as const;
    const ensnared = { ...fighter, statuses: [{ kind: "ensnared", expiresAfter }] } as const;
    expect(movementPaths(entered, ensnared).has("3,1")).toBe(false);
    expect(retreatPaths(entered, ensnared).has("3,1")).toBe(false);
    const frozen: Unit = { ...fighter, statuses: [{ kind: "freeze", expiresAfter }] };
    expect(movementPaths(entered, frozen).size).toBe(0);
    expect(retreatPaths(entered, frozen).size).toBe(0);
  });
});
