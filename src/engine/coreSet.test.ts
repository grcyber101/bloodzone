import { isCoreBattleCheckpoint } from "./seriesBattle";
import { describe, expect, it } from "vitest";
import { hasShield, validAbilityDefinition } from "./abilities";
import { effectiveAttribute } from "./auras";
import { createBattle } from "./battle";
import { cardDefinition, runtimeCardDefinition } from "./cardDefinitions";
import { cardTargets, openingView, planCard } from "./cards";
import { CORE_SET, RESERVED_ARENA_CARDS, arenaCardDefinition, coreCardDefinition, validateCoreDeck } from "./coreSet";
import { resolveEffects } from "./effects";
import { resolveAction } from "./resolve";

const copies = (id: string, count = 10) => Array<string>(count).fill(id);
const allRunners = copies("core-001");
const coreBattle = (blue: readonly string[], red = allRunners) => createBattle(8, 12, { core: { blue, red } });
const players = CORE_SET.filter((card) => card.category === "Player");

describe("Core Set catalogue", () => {
  it("registers 25 distinct IDs and collection numbers in the approved categories", () => {
    expect(CORE_SET).toHaveLength(25);
    expect(new Set(CORE_SET.map(({ id }) => id)).size).toBe(25);
    const numbers = CORE_SET.map(({ number }) => number);
    expect(numbers).toEqual(Array.from({ length: 28 }, (_, index) => String(index + 1).padStart(3, "0"))
      .filter((number) => !["018", "019", "020"].includes(number)));
    expect(players.filter(({ classification }) => classification === "Standard")).toHaveLength(12);
    expect(players.filter(({ classification }) => classification === "Elite")).toHaveLength(5);
    expect(CORE_SET.filter(({ category }) => category === "Arena")).toHaveLength(3);
    expect(CORE_SET.filter(({ category }) => category === "Special")).toHaveLength(5);
  });

  it("uses the approved costs, base attributes and innate abilities for all Players", () => {
    expect(players.map(({ name, cost, effect: { attributes: { attack, movement, range, defence }, abilities } }) =>
      [name, cost, attack, movement, range, defence, abilities[0]?.kind ?? null])).toEqual([
      ["Jett Skarr", 1, 2, 4, 2, 6, null],
      ["Kip Ransom", 1, 4, 2, 1, 8, null],
      ["Gill Brass", 2, 4, 2, 4, 8, "ensnare"],
      ["Bront", 2, 4, 3, 1, 12, "counter"],
      ["Iris Vane", 3, 6, 1, 6, 8, null],
      ["Ma Shale", 4, 8, 2, 2, 24, null],
      ["Mr Velvet", 2, 2, 2, 1, 12, "cover"],
      ["Rook Raye", 2, 2, 3, 2, 10, "inspire"],
      ["Feedback", 3, 5, 3, 1, 16, "enrage"],
      ["Bell-9", 4, 6, 2, 3, 18, "shield"],
      ["VIPER", 1, 3, 5, 2, 5, "shield"],
      ["SHOWTIME", 2, 5, 3, 3, 10, "rally"],
      ["WIDOWMAKER", 3, 7, 2, 6, 7, null],
      ["DEADLOCK", 4, 5, 3, 3, 20, "cover"],
      ["OVERKILL", 5, 8, 2, 3, 20, "enrage"],
      ["Luma Lag", 2, 3, 4, 3, 7, "retreat"],
      ["Doc Bliss", 2, 2, 3, 2, 10, "rally"],
    ]);
    for (const { effect: { abilities } } of players) {
      expect(abilities.length).toBeLessThanOrEqual(1);
      expect(abilities.every(validAbilityDefinition)).toBe(true);
    }
    expect(coreCardDefinition("core-008")).toMatchObject({ effect: { abilities: [
      { kind: "inspire", aura: { type: "attribute", attribute: "attack", amount: 1 } },
    ] } });
    for (const [id, amount] of [["core-009", 3], ["core-015", 2]] as const) {
      expect(coreCardDefinition(id)).toMatchObject({ effect: { abilities: [
        { kind: "enrage", modifier: { type: "attribute", attribute: "attack", amount } },
      ] } });
    }
  });

  it("registers the approved Arena and Special definitions and makes all 25 Core cards playable", () => {
    const arena = CORE_SET.filter((card) => card.category === "Arena");
    expect(arena.map(({ name, cost, footprint: { width, height }, effect }) => [name, cost, width, height, effect])).toEqual([
      ["Blast Wall", 2, 3, 1, { type: "solid" }],
      ["Gambit", 2, 1, 3, { type: "solid" }],
      ["Bunker", 2, 2, 2, { type: "solid" }],
    ]);
    const special = CORE_SET.filter((card) => card.category === "Special");
    expect(special.map(({ name, cost, effect }) => [name, cost, effect])).toEqual([
      ["Armour", 1, { type: "boost", attribute: "defence", scope: "current-and-maximum", amount: 4 }],
      ["Firepower", 1, { type: "boost", attribute: "attack", amount: 1 }],
      ["Energy Shield", 1, { type: "status", status: "shield" }],
      ["Medkit", 1, { type: "heal", amount: 6 }],
      ["Cryo Blast", 2, { type: "status", status: "freeze", teamTurns: 1 }],
    ]);
    expect(special.at(-1)?.target).toBe("enemy");
    for (const card of arena) {
      expect(card.availability).toBe("playable");
      expect(runtimeCardDefinition(card.id)).toMatchObject({ cost: card.cost, effect: { type: "terrain", definition: card } });
    }
    for (const card of CORE_SET) {
      expect(card.availability).toBe("playable");
      expect(runtimeCardDefinition(card.id)).toMatchObject({ name: card.name, cost: card.cost, category: card.category });
    }
  });

  it.each(RESERVED_ARENA_CARDS)("keeps $name in runtime terrain but outside Core Set deck construction", (card) => {
    expect(coreCardDefinition(card.id)).toBeUndefined();
    expect(arenaCardDefinition(card.id)).toBe(card);
    expect(runtimeCardDefinition(card.id)?.effect).toEqual({ type: "terrain", definition: card });
    const deck = [card.id, ...copies("core-001", 9)];
    expect(validateCoreDeck(deck)).toEqual({ valid: false, issues: [{ kind: "unknown-card", id: card.id, index: 0 }] });
    expect(() => coreBattle(deck)).toThrow("Invalid Core Set deck");
  });
});

describe("Core Set deck validation", () => {
  it("allows ten identical Standard Players, and one Player with any nine Arena or Special Cards", () => {
    expect(validateCoreDeck(allRunners)).toMatchObject({ valid: true });
    for (const card of CORE_SET.filter(({ category }) => category !== "Player")) {
      const deck = ["core-001", ...copies(card.id, 9)];
      expect(validateCoreDeck(deck)).toMatchObject({ valid: true });
      expect(coreBattle(deck).resources.blue.hand).toHaveLength(10);
    }
  });

  it("accepts all five Elites together and rejects repeated copies of an individual Elite", () => {
    const elites = players.filter(({ classification }) => classification === "Elite");
    expect(validateCoreDeck([...elites.map(({ id }) => id), ...copies("core-001", 5)])).toMatchObject({ valid: true });
    for (const elite of elites) {
      expect(validateCoreDeck([...copies(elite.id, 2), ...copies("core-001", 8)])).toEqual({
        valid: false, issues: [{ kind: "duplicate-elite", id: elite.id, index: 1 }],
      });
    }
  });

  it("rejects decks without Players, decks with the wrong size and cards outside the Core Set", () => {
    expect(validateCoreDeck(copies("core-016"))).toEqual({ valid: false, issues: [{ kind: "no-player" }] });
    for (const count of [9, 11]) {
      expect(validateCoreDeck(copies("core-001", count))).toEqual({ valid: false, issues: [{ kind: "wrong-size", count }] });
    }
    expect(validateCoreDeck(["runner", "core-029", ...copies("core-001", 8)])).toEqual({
      valid: false, issues: [
        { kind: "unknown-card", id: "runner", index: 0 },
        { kind: "unknown-card", id: "core-029", index: 1 },
      ],
    });
  });
});

describe("Core Set runtime", () => {
  it("keeps hand copies, deployed Players, Shield and Defence independent", () => {
    const opening = coreBattle(copies("core-010"));
    const [first, second] = opening.resources.blue.hand;
    const red = opening.resources.red.hand[0];
    expect(new Set([...opening.resources.blue.hand, ...opening.resources.red.hand].map(({ id }) => id)).size).toBe(20);
    expect(first.definitionId).toBe(second.definitionId);
    // Use separate combat deployments to exercise two independent runtime copies.
    const combat = { ...opening, phase: "combat" as const, resources: { ...opening.resources,
      blue: { ...opening.resources.blue, actions: 10 } } };
    const a = resolveAction(combat, { type: "play-card", cardId: first.id, target: { x: 0, y: 11 } }).state;
    expect(a.resources.blue.hand.some(({ id }) => id === second.id)).toBe(true);
    const b = resolveAction(a, { type: "play-card", cardId: second.id, target: { x: 1, y: 11 } }).state;
    const [one, two] = b.units;
    expect(one).toMatchObject({ id: first.id, attack: 6, movement: 2, range: 3, defence: 18, maxDefence: 18 });
    expect(two.id).toBe(second.id);
    const source = { ...one, id: red.id, player: "red" as const };
    const damaged = resolveEffects(b, [3, 4].map((amount) => ({ kind: "ability", source, targetId: one.id, amount }))).state;
    expect(damaged.units.map((unit) => [unit.defence, unit.maxDefence, hasShield(unit)])).toEqual([[14, 18, false], [18, 18, true]]);
    expect(b.units.every(hasShield)).toBe(true);
    expect(coreCardDefinition("core-010")).toMatchObject({ effect: { attributes: { defence: 18 } } });
  });

  it("requires another friendly Player for SHOWTIME's Rally and commits the permanent bonus through opening reveal", () => {
    const state = coreBattle(["core-012", ...copies("core-001", 9)]);
    const [showtime, runner] = state.resources.blue.hand;
    const enemy = state.resources.red.hand[0];
    const place = (cardId: string, x: number, y: number, rallyTargetId?: string) =>
      ({ type: "play-card", cardId, target: { x, y }, rallyTargetId } as const);
    const withAlly = resolveAction(state, place(runner.id, 2, 11)).state;
    const deployment = place(showtime.id, 3, 11);
    expect(planCard(state, deployment)?.ready).toBe(true);
    expect(planCard(withAlly, deployment)).toMatchObject({ ready: false, rallyTargets: [{ id: runner.id }] });
    expect(resolveAction(withAlly, deployment).state).toBe(withAlly);
    expect(resolveAction(withAlly, { ...deployment, rallyTargetId: showtime.id }).state).toBe(withAlly);
    const planned = resolveAction(withAlly, { ...deployment, rallyTargetId: runner.id }).state;
    const preview = openingView(planned, "blue");
    expect(preview.units.find(({ id }) => id === runner.id)?.attack).toBe(3);
    expect(planned.units).toEqual([]);
    const first = resolveAction(planned, { type: "commit-setup" }).state;
    expect(openingView(first, "red").units).toEqual([]);
    const opponent = resolveAction(first, place(enemy.id, 1, 0)).state;
    const revealed = resolveAction(opponent, { type: "commit-setup" }, () => "blue");
    const boosted = revealed.state.units.find(({ id }) => id === runner.id)!;
    expect(boosted.attack).toBe(3);
    expect(effectiveAttribute(revealed.state, boosted, "attack")).toBe(3);
    expect(revealed.events[0].openingRallies).toHaveLength(1);
  });

  it("keeps the original definitions and deck contents separate", () => {
    const prototype = createBattle();
    const mechanics = createBattle(8, 12, "mechanics");
    const ids = (battle: typeof prototype) => battle.resources.blue.hand.map(({ definitionId }) => definitionId);
    expect(ids(prototype)).toEqual(["runner", "runner", "brawler", "brawler", "gunner", "gunner", "enforcer", "barricade", "armour", "firepower"]);
    expect(ids(mechanics)).toEqual([...ids(prototype).slice(0, 9), "cryo-blast"]);
    expect(cardDefinition(prototype.resources.blue.hand[0])).toMatchObject({ effect: { attributes: { attack: 3, movement: 3, defence: 8 } } });
    expect(cardDefinition(mechanics.resources.blue.hand[0])).toMatchObject({ effect: { abilities: [
      { kind: "shield" }, { kind: "retreat" }, { kind: "ensnare" },
    ] } });
    expect(cardDefinition(mechanics.resources.blue.hand[9]).cost).toBe(1);
    expect(coreCardDefinition("core-025")?.cost).toBe(2);
    expect(cardTargets(mechanics, mechanics.resources.blue.hand[9].id)).toEqual([]);
  });

  it("lets Medic deploy without a Rally target when the private formation has only full-health allies", () => {
    const opening = coreBattle(["core-027", ...copies("core-001", 9)]);
    const [medic, runner] = opening.resources.blue.hand;
    const withRunner = resolveAction(opening, { type: "play-card", cardId: runner.id, target: { x: 2, y: 11 } }).state;
    const deploy = { type: "play-card", cardId: medic.id, target: { x: 3, y: 11 } } as const;
    expect(planCard(withRunner, deploy)).toMatchObject({ ready: true, rallyTargets: [] });
    const result = resolveAction(withRunner, deploy);
    expect(openingView(result.state, "blue").units).toMatchObject([{ id: runner.id, defence: 6 }, { id: medic.id, defence: 10 }]);
    expect(openingView(result.state, "red").units).toEqual([]);
  });

  it.each([[2, 16, 5], [6, 14, 8]])(
    "heals a wounded friendly Berserker missing %i DEF by up to four and recalculates Enrage",
    (missing, defence, attack) => {
      let battle = coreBattle(["core-027", "core-009", ...copies("core-001", 8)]);
      const [medic, berserker, runner] = battle.resources.blue.hand;
      const [enemy] = battle.resources.red.hand;
      for (const [id, x, y] of [[berserker.id, 1, 11], [runner.id, 2, 11]] as const)
        battle = resolveAction(battle, { type: "play-card", cardId: id, target: { x, y } }).state;
      battle = resolveAction(battle, { type: "commit-setup" }).state;
      battle = resolveAction(battle, { type: "play-card", cardId: enemy.id, target: { x: 1, y: 0 } }).state;
      battle = resolveAction(battle, { type: "commit-setup" }, () => "blue").state;
      const enemyUnit = battle.units.find(({ id }) => id === enemy.id)!;
      battle = resolveEffects(battle, [
        { kind: "ability", source: enemyUnit, targetId: berserker.id, amount: missing },
        { kind: "ability", source: battle.units[0], targetId: enemy.id, amount: 1 },
      ]).state;
      const deploy = { type: "play-card", cardId: medic.id, target: { x: 3, y: 11 } } as const;
      expect(planCard(battle, deploy)).toMatchObject({ ready: false, rallyTargets: [{ id: berserker.id }] });
      expect(resolveAction(battle, deploy).state).toBe(battle);
      for (const rallyTargetId of [medic.id, runner.id, enemy.id])
        expect(resolveAction(battle, { ...deploy, rallyTargetId }).state).toBe(battle);
      const command = { ...deploy, rallyTargetId: berserker.id };
      const result = resolveAction(battle, command);
      expect(planCard(battle, command)?.state).toEqual(result.state);
      expect(result.events.map(({ kind, trigger }) => [kind, trigger])).toEqual([["card", undefined], ["ability", "rally"]]);
      const healed = result.state.units.find(({ id }) => id === berserker.id)!;
      expect(healed).toMatchObject({ defence, maxDefence: 16 });
      expect(effectiveAttribute(result.state, healed, "attack")).toBe(attack);
      expect(battle.units.find(({ id }) => id === berserker.id)?.defence).toBe(16 - missing);
    },
  );

  it("resolves SHOWTIME's targeted bonus on its combat deployment frame sequence", () => {
    let battle = coreBattle(["core-012", ...copies("core-001", 9)]);
    const [showtime, runner] = battle.resources.blue.hand;
    const [enemy] = battle.resources.red.hand;
    for (const id of [runner.id, enemy.id]) {
      const y = battle.activeTeam === "blue" ? 11 : 0;
      battle = resolveAction(battle, { type: "play-card", cardId: id, target: { x: 2, y } }).state;
      battle = resolveAction(battle, { type: "commit-setup" }, () => "blue").state;
    }
    const deploy = { type: "play-card", cardId: showtime.id, target: { x: 3, y: 11 } } as const;
    expect(resolveAction(battle, { ...deploy, rallyTargetId: enemy.id }).state).toBe(battle);
    const result = resolveAction(battle, { ...deploy, rallyTargetId: runner.id });
    expect(result.events.map(({ kind, trigger }) => [kind, trigger])).toEqual([["card", undefined], ["ability", "rally"]]);
    expect(result.events[1]).toMatchObject({ feedback: "+1 ATK", actions: [{ unitId: showtime.id, to: { id: runner.id } }] });
    expect(result.state.units.find(({ id }) => id === runner.id)?.attack).toBe(3);
    expect(battle.units.find(({ id }) => id === runner.id)?.attack).toBe(2);
  });
});

it("retains already deployed RC1 attributes on a saved board", () => {
  const core = { blue: ["core-015", ...allRunners.slice(1)], red: allRunners };
  let state = createBattle(7, 7, { core });
  for (const team of ["blue", "red"] as const) {
    state = resolveAction(state, {
      type: "play-card", cardId: state.resources[team].hand[0].id,
      target: { x: 3, y: team === "blue" ? 6 : 0 },
    }).state;
    state = resolveAction(state, { type: "commit-setup" }, () => "blue").state;
  }
  expect(state.units.find(u => u.kind === "core-015")?.maxDefence).toBe(20);
  const saved = JSON.parse(JSON.stringify(state));
  const original = saved.units.find((u: {kind:string}) => u.kind === "core-015");
  original.maxDefence = 24;
  original.defence = 23;
  expect(isCoreBattleCheckpoint(core, saved)).toBe(true);
  expect(original.defence).toBe(23);
});
