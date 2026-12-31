import { describe, expect, it } from "vitest";
import { hasShield, type AbilityDefinition } from "./abilities";
import { playAIMatchTurn, playAISetup, playAITurn } from "./ai";
import { createAICoachProfile, type AICoachProfile } from "./aiCoach";
import { fighterTraits } from "./auras";
import { assertValidBattle, createBattle } from "./battle";
import { openingView } from "./cards";
import { canAttack } from "./combat";
import { CORE_SET, arenaCardDefinition } from "./coreSet";
import { resolveAction } from "./resolve";
import { isFrozen } from "./statuses";
import { footprintTiles } from "./terrain";
import type { Battle, CardDefinitionId, Unit } from "./types";

const coach = (tacticalIntelligence: number, playingStyle: AICoachProfile["playingStyle"] = "Balanced") =>
  ({ tacticalIntelligence, playingStyle, draftingIntelligence: 50 });
const expert = coach(100);
const styles = ["Aggressive", "Defensive", "Tactical", "Balanced"] as const;

function fighter(id: string, player: Unit["player"], x: number, y: number, changes?: Partial<Unit>): Unit {
  return { id, player, x, y, kind: "gunner", attack: 5, movement: 0, range: 1, defence: 12, maxDefence: 12, ...changes };
}

function withAbility(definition: AbilityDefinition) {
  return [{ definition, origin: "innate" as const }];
}

function field(units: Unit[], cards: CardDefinitionId[] = [], actions = 3): Battle {
  const battle = createBattle(8, 12);
  return { ...battle, phase: "combat", units, obstacles: [], teamTurns: { blue: 1, red: 1 },
    resources: { ...battle.resources, blue: { actions, hand: cards.map((definitionId, index) => ({ id: `card-${index}`, definitionId })) } } };
}

const firstShot = (result: ReturnType<typeof playAITurn>) =>
  result.events.find(({ kind }) => kind === "shot")?.actions[0];

describe("profiled tactical AI", () => {
  it("uses a teammate's available shot to focus fire at higher intelligence", () => {
    const actor = fighter("active", "blue", 3, 5, { range: 3, attack: 4 });
    const ally = fighter("ally", "blue", 6, 7, { range: 2, attack: 3 });
    const weak = fighter("left", "red", 1, 5, { defence: 7 });
    const exposed = fighter("right", "red", 5, 5, { defence: 7 });
    const battle = { ...field([actor, ally, weak, exposed]), activation: { unitId: actor.id, stage: "attack" as const } };
    const local = playAITurn(battle, coach(0));
    const coordinated = playAITurn(battle, expert);
    expect(firstShot(local)?.to).toEqual({ x: 1, y: 5 });
    expect(firstShot(coordinated)?.to).toEqual({ x: 5, y: 5 });
    expect(coordinated.state.units.some(({ id }) => id === exposed.id)).toBe(false);
    expect(local.state.units.some(({ id }) => id === exposed.id)).toBe(true);
  });

  it("trades an Inspire bonus for a safer firing tile when the enemy can move to retaliate", () => {
    const actor = fighter("actor", "blue", 3, 5, { movement: 1, range: 2, defence: 4 });
    const ally = fighter("ally", "blue", 5, 5, { abilities: withAbility({
      kind: "inspire", aura: { type: "attribute", attribute: "attack", amount: 2 },
    }) });
    const target = fighter("target", "red", 3, 2, { attack: 0 });
    const sniper = fighter("sniper", "red", 7, 4, { movement: 2, range: 2, attack: 9 });
    const battle = { ...field([actor, ally, target, sniper]), completed: [ally.id] };
    const local = playAITurn(battle, coach(0));
    const cautious = playAITurn(battle, expert);
    expect(firstShot(local)).toMatchObject({ from: { x: 4, y: 4 }, amount: 7 });
    expect(firstShot(cautious)).toMatchObject({ from: { x: 2, y: 4 }, amount: 5 });
  });

  it("makes progress without rushing through a threatened firing lane when no shot is available", () => {
    const actor = fighter("actor", "blue", 3, 9, { movement: 3, defence: 4 });
    const sniper = fighter("sniper", "red", 3, 3, { movement: 1, range: 3, attack: 8 });
    const battle = field([actor, sniper]);
    const local = playAITurn(battle, coach(0));
    const cautious = playAITurn(battle, expert);
    const low = local.state.units.find(({ id }) => id === actor.id)!;
    const high = cautious.state.units.find(({ id }) => id === actor.id)!;
    expect(low.y).toBe(6);
    expect(high.y).toBeGreaterThan(low.y);
    expect(high.y).toBeLessThan(actor.y);
    expect(firstShot(cautious)).toBeUndefined();
  });

  it("lets Aggressive accept a modest Counter trade that Defensive avoids", () => {
    const actor = fighter("actor", "blue", 3, 5, { range: 3 });
    const counter = fighter("counter", "red", 1, 5, {
      attack: 0, abilities: withAbility({ kind: "counter", trigger: "survived-positive-attack", damage: 3 }),
    });
    const shield = fighter("shield", "red", 5, 5, { attack: 0, statuses: [{ kind: "shield" }] });
    const battle = field([actor, counter, shield]);
    expect(firstShot(playAITurn(battle, coach(80, "Aggressive")))?.to).toEqual({ x: 1, y: 5 });
    expect(firstShot(playAITurn(battle, coach(80, "Defensive")))?.to).toEqual({ x: 5, y: 5 });
  });

  it("takes a decisive attack for every style, even with terrain and reinforcements in hand", () => {
    const actor = fighter("actor", "blue", 3, 5, { range: 3 });
    const enemy = fighter("enemy", "red", 3, 2, { defence: 5, attack: 9, range: 6 });
    const battle = field([actor, enemy], ["core-016", "core-025", "core-001"], 5);
    for (const style of styles) {
      const result = playAIMatchTurn(battle, coach(95, style));
      expect(result.state.winner).toBe("blue");
      expect(result.events[0].kind).toBe("shot");
      expect(result.state.resources.blue).toEqual(battle.resources.blue);
    }
  });

  it("saves a scarce Action instead of shielding an unthreatened Player at high intelligence", () => {
    const ally = fighter("ally", "blue", 3, 9);
    const others = [fighter("ally2", "blue", 2, 9), fighter("ally3", "blue", 4, 9)];
    const enemy = fighter("enemy", "red", 0, 0);
    const shield = field([ally, ...others, enemy], ["core-001", "core-023"], 1);
    expect(playAIMatchTurn(shield, coach(0)).state.resources.blue.actions).toBe(0);
    expect(playAIMatchTurn(shield, expert).state.resources.blue.actions).toBe(1);
  });

  it("replays the same opening and combat sequence for an identical seeded profile", () => {
    const profile = () => {
      let seed = 79;
      return createAICoachProfile(5, () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32));
    };
    const deck = ["core-001", "core-004", "core-007", "core-008", "core-011", "core-012", "core-016", "core-024", "core-025", "core-028"];
    const run = () => {
      const ai = profile();
      let state = createBattle(8, 12, { core: { blue: deck, red: deck } });
      state = playAISetup(state, () => "red", ai).state;
      state = playAISetup(state, () => "red", ai).state;
      for (let index = 0; index < 8 && !state.winner; index++) {
        const turn = playAIMatchTurn(state, ai);
        expect(turn.error).toBeUndefined();
        expect(turn.state.activation).toBeNull();
        for (const event of turn.events) assertValidBattle(event.state);
        if (!turn.state.winner) expect(turn.state.activeTeam).not.toBe(state.activeTeam);
        expect(state.resources[state.activeTeam].hand.length - turn.state.resources[state.activeTeam].hand.length)
          .toBeLessThanOrEqual(4);
        state = turn.state;
      }
      return state;
    };
    expect(run()).toEqual(run());
  });

  it("hands off a crowded expert turn with bounded card plays and no repeated normal attacks", () => {
    const line = (player: Unit["player"], y: number) => Array.from({ length: 8 }, (_, x) =>
      fighter(`${player}-${x}`, player, x, y + (x % 2), { defence: 24, maxDefence: 24, movement: 4, range: 4 }));
    const battle = field([...line("blue", 6), ...line("red", 2)], [
      "core-016", "core-017", "core-028", "core-021", "core-022", "core-023", "core-024", "core-025", "core-026", "core-010",
    ], 10);
    const turn = playAIMatchTurn(battle, expert);
    assertValidBattle(turn.state);
    expect(turn.state).toMatchObject({ activeTeam: "red", activation: null });
    expect(turn.state.resources.blue.hand.length).toBeGreaterThanOrEqual(6);
    expect(turn.state.resources.blue.actions).toBeGreaterThanOrEqual(0);
    const shots = turn.events.filter(({ kind }) => kind === "shot").map(({ actions }) => actions[0].unitId);
    expect(shots.length).toBeGreaterThan(0);
    expect(new Set(shots).size).toBe(shots.length);
  });
});

describe("Core Set tactical support", () => {
  function opening(ids: string[], style: AICoachProfile["playingStyle"]) {
    const deck = [...ids, ...Array<string>(10 - ids.length).fill("core-024")];
    const start = createBattle(7, 7, { core: { blue: deck, red: deck } });
    return openingView(playAISetup(start, () => "blue", coach(55, style)).state, "blue");
  }

  it("can open with a durable guard then put the second Player in Cover", () => {
    const pair = opening(["core-014", "core-010", "core-002"], "Defensive");
    expect(pair.resources.blue.actions).toBe(0);
    expect(pair.units.map(u => u.kind)).toEqual(["core-014", "core-002"]);
    expect(fighterTraits(pair, pair.units[1]).protectedBy?.id).toBe(pair.units[0].id);
    // A second guard costs too much and cannot benefit from Cover.
    const guards = opening(["core-014", "core-010", "core-007"], "Defensive");
    expect(guards.units.map(u => u.kind)).toEqual(["core-010"]);
  });

  it("weighs Enrage against a shielded pair without treating a future bonus as active", () => {
    const options = ["core-015", "core-010", "core-002"];
    const star = opening(options, "Aggressive");
    expect(star.resources.blue.actions).toBe(0);
    expect(star.units).toMatchObject([{ kind: "core-015", attack: 8 }]);
    expect(fighterTraits(star, star.units[0]).enraged).toBe(false);
    expect(opening(options, "Defensive").units.map(u => u.kind)).toEqual(["core-010", "core-002"]);
  });

  it("saves toward a named expensive reinforcement, then deploys it once the earned Action arrives", () => {
    const ally = fighter("ally", "blue", 3, 9);
    const enemy = fighter("enemy", "red", 0, 0);
    const battle = field([ally, enemy], ["core-006", "core-022"], 3);
    const saving = playAIMatchTurn(battle, expert);
    expect(saving.state.resources.blue).toEqual(battle.resources.blue);
    const funded = resolveAction(saving.state, { type: "end-turn" }).state;
    expect(funded.resources.blue.actions).toBe(4);
    const reinforced = playAIMatchTurn(funded, expert);
    expect(reinforced.state.units).toContainEqual(expect.objectContaining({ kind: "core-006", player: "blue", readyRound: 3 }));
    expect(reinforced.state.resources.blue.actions).toBe(0);
  });

  it("spends a reserved Action to protect a threatened last Player", () => {
    const ally = fighter("ally", "blue", 3, 8, { defence: 4 });
    const enemy = fighter("enemy", "red", 3, 6, { attack: 8, range: 3 });
    const battle = field([ally, enemy], ["core-010", "core-023"], 3);
    const result = playAIMatchTurn(battle, expert);
    expect(hasShield(result.state.units.find(({ id }) => id === ally.id)!)).toBe(true);
    expect(result.state.resources.blue).toMatchObject({ actions: 2, hand: [{ definitionId: "core-010" }] });
  });

  it.each(["core-006", "core-010", "core-014", "core-015"] as const)(
    "considers a funded %s instead of spending Actions on a minor upgrade",
    (id) => {
      const battle = field([fighter("ally", "blue", 3, 9), fighter("foe", "red", 0, 0)], [id, "core-022"], 5);
      const result = playAIMatchTurn(battle, expert);
      expect(result.events.find(({ kind }) => kind === "card")?.state.units).toContainEqual(expect.objectContaining({ kind: id }));
    },
  );

  it("can open with an expensive Player even when cheaper Players could fill two slots", () => {
    const ids = ["core-015", "core-026", "core-001", ...Array(7).fill("core-024")];
    const start = createBattle(8, 12, { core: { blue: ids, red: ids } });
    const plan = playAISetup(start, () => "blue", expert).state;
    expect(openingView(plan, "blue").units).toMatchObject([{ kind: "core-015" }]);
  });

  it.each([false, true])("plays a newly legal Medkit %s without reusing an activation", (secondActor) => {
    const actor = fighter("actor", "blue", 3, 5);
    const enemy = fighter("counter", "red", 3, 4, {
      abilities: withAbility({ kind: "counter", trigger: "survived-positive-attack", damage: 3 }),
    });
    const extra = secondActor ? [fighter("other", "blue", 6, 5), fighter("foe", "red", 6, 4)] : [];
    const battle = field([actor, enemy, ...extra], ["core-024"], 1);
    const turn = playAIMatchTurn(battle, expert);
    expect(turn).toEqual(playAIMatchTurn(battle, expert));
    expect(turn.events.filter(({ kind }) => kind === "shot" || kind === "card").map(({ kind }) => kind))
      .toEqual(secondActor ? ["shot", "card", "shot"] : ["shot", "card"]);
    expect(turn.state).toMatchObject({ activeTeam: "red", activation: null });
    expect(turn.state.units.find(({ id }) => id === actor.id)?.defence).toBe(actor.defence);
  });

  it("can deploy two funded reinforcements and still hand off the turn", () => {
    const battle = field([fighter("ally", "blue", 3, 9), fighter("foe", "red", 0, 0)], ["core-001", "core-003"], 3);
    const result = playAIMatchTurn(battle, expert);
    const deployed = result.state.units.filter(({ readyRound }) => readyRound === 2);
    expect(deployed.map(({ kind }) => kind).sort()).toEqual(["core-001", "core-003"]);
    expect(result.state).toMatchObject({ activeTeam: "red", activation: null });
    assertValidBattle(result.state);
  });

  it("can deploy every Core Set Player as its only opening option", () => {
    for (const card of CORE_SET.filter(({ category }) => category === "Player")) {
      const ids = [card.id, ...Array(9).fill("core-024")];
      const start = createBattle(8, 12, { core: { blue: ids, red: ids } });
      const plan = playAISetup(start, () => "red", expert).state;
      const projected = openingView(plan, "blue");
      expect(projected.units).toMatchObject([{ kind: card.id, y: 11 }]);
      expect(projected.resources.blue.actions).toBe(5 - card.cost);
      expect(playAISetup(plan, () => "red", expert).state).toMatchObject({ phase: "combat", activeTeam: "red" });
    }
  });

  it("plans the same private opening regardless of the other Coach's unrevealed placement", () => {
    const deck = ["core-001", "core-012", ...Array(8).fill("core-024")];
    const start = createBattle(8, 12, { core: { blue: deck, red: deck } });
    for (const x of [0, 7]) {
      const hidden = resolveAction(start, { type: "play-card", cardId: "blue-card-0", target: { x, y: 11 } }).state;
      const committed = resolveAction(hidden, { type: "commit-setup" }).state;
      const revealed = playAISetup(committed, () => "red", expert).state;
      expect(revealed.units.filter(({ player }) => player === "red"))
        .toMatchObject([{ kind: "core-001", x: 3, attack: 3 }, { kind: "core-012", x: 4 }]);
    }
  });

  it.each(["core-016", "core-017", "core-028"] as const)("uses %s to break an exposed firing lane", (id) => {
    const ally = fighter("ally", "blue", 3, 7);
    const enemy = fighter("enemy", "red", 3, 3, { attack: 9, range: 6 });
    const battle = field([ally, enemy], [id], 2);
    expect(canAttack(battle, enemy, ally)).toBe(true);
    const result = playAIMatchTurn(battle, coach(100, "Defensive"));
    expect(result.state.terrain).toMatchObject([{ definitionId: id }]);
    expect(canAttack(result.state, enemy, ally)).toBe(false);
    expect(result.state.resources.blue.actions).toBe(0);
  });

  it.each(["core-021", "core-022", "core-023", "core-024", "core-025"] as const)(
    "plays %s when it has a valuable legal target",
    (id) => {
      const ally = fighter("ally", "blue", 3, 7, { defence: 4 });
      const enemy = fighter("enemy", "red", 3, 3, { attack: 8, range: 6, statuses: [{ kind: "shield" }] });
      const result = playAIMatchTurn(field([ally, enemy], [id]), expert);
      const target = result.state.units.find(({ id }) => id === "ally")!;
      expect(result.state.resources.blue.hand).toHaveLength(0);
      if (id === "core-021") expect(target).toMatchObject({ defence: 8, maxDefence: 16 });
      if (id === "core-022") expect(target.attack).toBe(6);
      if (id === "core-023") expect(hasShield(target)).toBe(true);
      if (id === "core-024") expect(target).toMatchObject({ defence: 10, maxDefence: 12 });
      if (id === "core-025") {
        const frozen = result.state.units.find(({ id }) => id === "enemy")!;
        expect(isFrozen(frozen)).toBe(true);
        expect(hasShield(frozen)).toBe(true);
      }
    },
  );

  it("chooses a wounded Rally ally and keeps the reinforcement out of that turn's activation", () => {
    const ally = fighter("wounded", "blue", 3, 8, { defence: 4 });
    const healthy = fighter("healthy", "blue", 4, 8);
    const foe = fighter("foe", "red", 0, 0);
    const result = playAIMatchTurn(field([healthy, ally, foe], ["core-027"]), expert);
    expect(result.state.units.find(({ id }) => id === ally.id)?.defence).toBe(8);
    expect(result.events.some(({ trigger }) => trigger === "rally")).toBe(true);
    expect(result.events.some(({ kind, actions }) => kind === "move" && actions[0].unitId === "card-0")).toBe(false);
  });

  it("uses authoritative hazard outcomes instead of forecasting a shot from a lethal route", () => {
    const ally = fighter("ally", "blue", 3, 6, { movement: 1, defence: 1 });
    const foe = fighter("foe", "red", 3, 4);
    const anchor = { x: 2, y: 4 };
    const battle = { ...field([ally, foe]), terrain: [
      { id: "grid", definitionId: "core-018" as const, anchor, tiles: footprintTiles(arenaCardDefinition("core-018").footprint, anchor) },
    ] };
    const turn = playAITurn(battle, expert);
    expect(turn.state.units.find(({ id }) => id === ally.id)).toMatchObject({ x: 4, y: 5, defence: 1 });
    expect(firstShot(turn)?.to).toEqual({ x: 3, y: 4 });
  });
});
