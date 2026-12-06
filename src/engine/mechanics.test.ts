import { afterEach, describe, expect, it, vi } from "vitest";
import { hasShield, type AbilityDefinition } from "./abilities";
import { activeAbilities, effectiveAttribute } from "./auras";
import { playAIMatchTurn, playAISetup, playAITurn } from "./ai";
import { createBattle } from "./battle";
import * as definitions from "./cardDefinitions";
import { openingView, planCard, previewCard } from "./cards";
import { resolveEffects, type DamageEffect } from "./effects";
import { previewActivation } from "./preview";
import { resolveAction } from "./resolve";
import type { Battle, CardDefinitionId, Command, Unit } from "./types";

const counter: AbilityDefinition = { kind: "counter", trigger: "survived-positive-attack", damage: 2 };
const aftershock: AbilityDefinition = {
  kind: "aftershock", trigger: "knocked-out", targeting: { mode: "automatic", eligible: "enemy", condition: "adjacent", all: true },
  effect: { type: "damage", amount: 3 },
};
const enrage: AbilityDefinition = {
  kind: "enrage", condition: "below-maximum-defence", modifier: { type: "attribute", attribute: "attack", amount: 2 },
};
const fighter = (id: string, player: Unit["player"], x: number, abilities: AbilityDefinition[] = []): Unit => ({
  id, player, x, y: 0, kind: "runner", movement: 3, range: 4, attack: 3, defence: 8, maxDefence: 8,
  abilities: abilities.map((definition) => ({ origin: "innate", definition })),
});
const blue = fighter("b", "blue", 0);
const red = fighter("r", "red", 1);
const board = (...units: Unit[]): Battle => ({ ...createBattle(8, 12, "mechanics"), phase: "combat", units });
const hit = (source: Unit, to: Unit, amount: number, kind: Exclude<DamageEffect["kind"], "environment"> = "direct-attack"): DamageEffect =>
  ({ kind, source, targetId: to.id, amount });
const aimed = (state: Battle, id = blue.id): Battle => ({ ...state, activation: { unitId: id, stage: "attack" } });
const commit = { type: "commit-setup" } as const;
const play = (state: Battle, definition: CardDefinitionId, x: number, y: number, rallyTargetId?: string) =>
  ({ type: "play-card", cardId: openingView(state, state.activeTeam).resources[state.activeTeam].hand
    .find((card) => card.definitionId === definition)!.id, target: { x, y }, rallyTargetId }) as const;
const submit = (state: Battle, command: Command) => resolveAction(state, command, () => "blue").state;
const find = (state: Battle, id: string) => state.units.find((fighter) => fighter.id === id)!;

afterEach(() => vi.restoreAllMocks());

describe("Rally card planning", () => {
  it("deploys with both Enforcer abilities and previews manual Shield before spending", () => {
    const state = board(blue, red);
    const command = play(state, "enforcer", 2, 11);
    const draft = planCard(state, command);
    expect(draft?.rallyTargets.map(({ id }) => id)).toEqual([blue.id]);
    expect(draft?.ready).toBe(false);
    expect(submit(state, command)).toBe(state);
    expect(submit(state, { ...command, rallyTargetId: red.id })).toBe(state);
    expect(submit(state, { type: "cancel" })).toBe(state);
    const confirmed = { ...command, rallyTargetId: blue.id };
    const preview = previewCard(state, confirmed)!;
    const result = resolveAction(state, confirmed);
    expect(result.state).toEqual(preview.state);
    expect(result.events.map(({ kind, trigger }) => [kind, trigger])).toEqual([["card", undefined], ["ability", "rally"]]);
    expect(hasShield(find(result.state, blue.id))).toBe(true);
    expect(activeAbilities(result.state, find(result.state, command.cardId)).map(({ kind }) => kind)).toEqual(["counter", "rally", "charge", "cover"]);
    expect(state.resources.blue.actions).toBe(5);
    expect(result.state.resources.blue.actions).toBe(1);
    expect(result.state.resources.blue.hand).toHaveLength(9);
  });

  it("allows manual Rally deployment without a target when no other ally exists", () => {
    const state = createBattle(8, 12, "mechanics");
    const command = play(state, "enforcer", 2, 11);
    expect(planCard(state, command)).toMatchObject({ ready: true, rallyTargets: [] });
    const planned = submit(state, command);
    expect(openingView(planned, "blue").units.map(({ id }) => id)).toEqual([command.cardId]);
    expect(hasShield(openingView(planned, "blue").units[0])).toBe(false);
    expect(openingView(planned, "red").units).toEqual([]);
  });

  it("rebuilds friendly opening Rally and undoes the effect with its deployment", () => {
    const empty = createBattle(8, 12, "mechanics");
    const state = { ...empty, resources: { ...empty.resources, blue: { ...empty.resources.blue, actions: 6 } } };
    const brawler = play(state, "brawler", 0, 11);
    const deployed = submit(state, brawler);
    const enforcer = play(deployed, "enforcer", 1, 11, brawler.cardId);
    const planned = submit(deployed, enforcer);
    expect(planned.units).toHaveLength(0);
    expect(hasShield(find(openingView(planned, "blue"), brawler.cardId))).toBe(true);
    expect(openingView(planned, "blue")).toEqual(openingView(planned, "blue"));
    const undone = submit(planned, { type: "undo-setup" });
    expect(openingView(undone, "blue")).toEqual(openingView(deployed, "blue"));
    expect(openingView(planned, "red").setup.blue.plays).toEqual([]);
  });

  it("defers hostile opening Rally until both teams reveal and targets the revealed formation", () => {
    const realDefinition = definitions.cardDefinition;
    vi.spyOn(definitions, "cardDefinition").mockImplementation((card) => {
      const definition = realDefinition(card);
      if (!card.id.startsWith("blue") || card.definitionId !== "runner" || definition.effect.type !== "deploy") return definition;
      return { ...definition, effect: { ...definition.effect, abilities: [{
        kind: "rally", trigger: "played-from-hand", targeting: { mode: "automatic", eligible: "enemy" },
        effect: { type: "damage", amount: 3 },
      }] } };
    });
    const empty = createBattle(8, 12, "mechanics");
    const bluePlanned = submit(empty, play(empty, "runner", 0, 11));
    const privateRed = submit(bluePlanned, commit);
    const brawler = play(privateRed, "brawler", 7, 0);
    const redPlanned = submit(privateRed, brawler);
    expect(openingView(redPlanned, "red").units).toMatchObject([{ id: brawler.cardId, defence: 12 }]);
    const reveal = resolveAction(redPlanned, commit, () => "blue");
    expect(reveal.events.map(({ kind, trigger }) => [kind, trigger])).toEqual([["setup", undefined], ["damage", "rally"]]);
    expect(find(reveal.events[0].state, brawler.cardId).defence).toBe(12);
    expect(find(reveal.state, brawler.cardId).defence).toBe(9);
    expect(reveal.state.phase).toBe("combat");
  });

  it("uses conditional automatic Rally to heal a damaged ally without targeting a full-health fighter", () => {
    const realDefinition = definitions.cardDefinition;
    vi.spyOn(definitions, "cardDefinition").mockImplementation((card) => {
      const definition = realDefinition(card);
      if (definition.effect.type !== "deploy") return definition;
      return { ...definition, effect: { ...definition.effect, abilities: [{
        kind: "rally", trigger: "played-from-hand", targeting: { mode: "automatic", eligible: "friendly", condition: "damaged" },
        effect: { type: "heal", amount: 2 },
      }] } };
    });
    const hurt = { ...blue, id: "hurt", x: 2, defence: 4 };
    const state = board(blue, red, hurt);
    const result = resolveAction(state, play(state, "runner", 1, 11));
    expect(find(result.state, hurt.id).defence).toBe(6);
    expect(find(result.state, blue.id).defence).toBe(8);
    expect(result.events[1]).toMatchObject({ trigger: "rally", feedback: "+2 DEF" });
  });
});

describe("Shield and Counter", () => {
  it("absorbs one positive event per wave including otherwise lethal ability damage", () => {
    const shielded: Unit = { ...red, statuses: [{ kind: "shield" }] };
    const state = board(blue, shielded);
    const result = resolveEffects(state, [hit(blue, red, 0), hit(blue, red, 100, "ability"), hit(blue, red, 2)]);
    expect(result.waves[0].damage.map(({ actual, absorbed }) => [actual, absorbed])).toEqual([[0, 0], [0, 100], [2, 0]]);
    expect(hasShield(find(result.state, red.id))).toBe(false);
    expect(find(result.state, red.id).defence).toBe(6);
    const shield = { source: blue, targetId: red.id, kind: "effect", payload: { type: "status", status: "shield" } } as const;
    const reapplied = resolveEffects(result.state, [shield, shield]).state;
    expect(find(reapplied, red.id).statuses).toEqual([{ kind: "shield" }]);
    expect(resolveEffects(reapplied, [hit(blue, red, 50)]).waves[0].damage[0].absorbed).toBe(50);
  });

  it.each([false, true])("returns 2 ability damage after a surviving attack (incoming shield: %s)", (shield) => {
    const attacker: Unit = { ...fighter("b", "blue", 0, [counter]), statuses: [{ kind: "shield" }] };
    const defender: Unit = { ...fighter("r", "red", 1, [counter]), attack: 7, statuses: shield ? [{ kind: "shield" }] : [] };
    const result = resolveAction(aimed(board(attacker, defender)), { type: "attack", unitId: red.id });
    expect(result.events.filter(({ kind }) => kind === "damage").map(({ damage, trigger }) =>
      [damage?.kind, damage?.attempted, damage?.absorbed, trigger]))
      .toEqual([["direct-attack", 3, shield ? 3 : 0, undefined], ["ability", 2, 2, "counter"]]);
    expect(hasShield(find(result.state, blue.id))).toBe(false);
    expect(find(result.state, blue.id).defence).toBe(8);
  });

  it.each([0, 8])("does not return damage after attack %i when power is zero or defender is knocked out", (attack) => {
    const battle = aimed(board({ ...blue, attack }, fighter("r", "red", 1, [counter])));
    expect(resolveAction(battle, { type: "attack", unitId: red.id }).events.some(({ trigger }) => trigger === "counter")).toBe(false);
  });
});

describe("Enrage and resolution chains", () => {
  it("derives a single Enrage bonus through damage, Armour and healing and uses it in confirmation", () => {
    const brawler = fighter("b", "blue", 0, [enrage]);
    const fresh = board(brawler, red);
    expect(effectiveAttribute(fresh, brawler, "attack")).toBe(3);
    const hurt = resolveEffects(fresh, [hit(red, blue, 1), hit(red, blue, 2)]).state;
    const armour = submit(hurt, play(hurt, "armour", 0, 0));
    expect(find(armour, blue.id)).toMatchObject({ attack: 3, defence: 9, maxDefence: 12 });
    expect(effectiveAttribute(armour, find(armour, blue.id), "attack")).toBe(5);
    const activation = aimed(armour);
    const command = { type: "attack", unitId: red.id } as const;
    const result = resolveAction(activation, command);
    const preview = previewActivation(activation, null, command)?.confirmation;
    expect(preview).toEqual(result);
    expect(result.events.find(({ kind }) => kind === "damage")?.damage?.actual).toBe(5);
    const healed = resolveEffects(armour, [{ kind: "effect", source: red, targetId: blue.id, payload: { type: "heal", amount: 20 } }]);
    expect(healed.events[0].feedback).toBe("+3 DEF · ENRAGE OFF");
    expect(find(healed.state, blue.id).defence).toBe(12);
    expect(effectiveAttribute(healed.state, find(healed.state, blue.id), "attack")).toBe(3);
  });

  it("grants an active ability through Enrage and a separate ability through a discrete effect", () => {
    const granted: AbilityDefinition = { kind: "enrage", condition: "below-maximum-defence", modifier: { type: "grant", ability: counter } };
    const target = fighter("r", "red", 1, [granted]);
    const result = resolveEffects(board(blue, target), [hit(blue, target, 1)]);
    expect(result.events.some(({ trigger }) => trigger === "counter")).toBe(true);
    const boost = resolveEffects(result.state, [{ kind: "effect", source: target, targetId: blue.id, payload: { type: "grant", ability: aftershock } }]);
    expect(find(boost.state, blue.id).abilities).toContainEqual({ definition: aftershock, origin: "granted", sourceId: target.id });
  });

  it("queues Counter and repeated Aftershock waves once each until mutual elimination", () => {
    const b = { ...fighter("b", "blue", 0, [aftershock]), defence: 2 };
    const r = { ...fighter("r", "red", 1, [counter, aftershock]), defence: 6 };
    const b2 = { ...fighter("b2", "blue", 2, [aftershock]), defence: 3 };
    const result = resolveAction(aimed(board(b, r, b2)), { type: "attack", unitId: r.id });
    expect(result.state).toMatchObject({ winner: "draw", units: [] });
    expect(result.events.filter(({ kind }) => kind === "damage").map(({ trigger }) => trigger))
      .toEqual([undefined, "counter", "aftershock", "aftershock"]);
    expect(result.events.filter(({ kind }) => kind === "knockout").flatMap(({ knockouts }) => knockouts?.map(({ id }) => id)))
      .toEqual([b.id, r.id, b2.id]);
    expect(result.events.at(-2)?.state.winner).toBeNull();
  });

  it("selects each wave's targets before applying effects and never retargets defeated fighters", () => {
    const second = fighter("r2", "red", 2);
    const event = { source: blue, trigger: "rally", targeting: { mode: "automatic", eligible: "enemy" },
      effect: { type: "damage", amount: 8 } } as const;
    const result = resolveEffects(board(blue, second, red), [event, event]);
    expect(result.state.units.map(({ id }) => id)).toEqual([blue.id, second.id]);
    expect(result.waves[0].damage).toHaveLength(1);
  });

  it("rolls back invalid attacks and runaway resolution without exposing partial events", () => {
    const state = board(blue, red);
    const zero = hit(blue, red, 0);
    expect(resolveEffects(state, [hit(blue, red, 1)], () => [zero])).toMatchObject({ state, events: [], waves: [], error: expect.stringContaining("safety") });
    const invalid = { ...counter, damage: -1 };
    const activation = aimed(board(blue, fighter("r", "red", 1, [invalid])));
    const command = { type: "attack", unitId: red.id } as const;
    expect(resolveAction(activation, command)).toMatchObject({ state: activation, events: [], error: "Invalid damage amount." });
    expect(previewActivation(activation, null, command)).toBeNull();
    expect(previewActivation(activation, { state: activation, movement: [] }, command))
      .toMatchObject({ state: activation, error: "Invalid damage amount." });
  });
});

it("avoids an attack that would sacrifice its only fighter to Counter", () => {
  const b = { ...blue, movement: 0, defence: 2 };
  const r = fighter("r", "red", 1, [counter]);
  const turn = playAITurn(board(b, r));
  expect(turn.events.some(({ kind }) => kind === "shot")).toBe(false);
  expect(turn.state).toMatchObject({ activeTeam: "red", winner: null });
});

it("plays legal experimental AI setups and completes a turn with a manual Rally reinforcement", () => {
  const setup = createBattle(8, 12, "mechanics");
  const first = playAISetup(setup, () => "blue").state;
  const started = playAISetup(first, () => "blue").state;
  expect(started.phase).toBe("combat");
  expect(started.units.filter(hasShield)).toHaveLength(2);
  const combat = board({ ...blue, movement: 0 }, { ...red, x: 7, y: 0 });
  const turn = playAIMatchTurn(combat);
  expect(turn.state.activeTeam).toBe("red");
  expect(turn.state.units.some(({ kind }) => kind === "enforcer")).toBe(true);
  expect(turn.events.some(({ trigger }) => trigger === "rally")).toBe(true);
  expect(hasShield(find(turn.state, blue.id))).toBe(true);
});
