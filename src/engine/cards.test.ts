import { describe, expect, it, vi } from "vitest";
import { playAIMatchTurn, playAISetup } from "./ai";
import { createBattle } from "./battle";
import { ACTIONS, CARDS } from "./cardDefinitions";
import { canCommitSetup, cardTargets, openingView, previewCard } from "./cards";
import { hasLineOfSight } from "./combat";
import { isAvailable, resolveAction } from "./resolve";
import type { Battle, CardDefinitionId, CardPlay, Command, OpeningActionBonus, Player } from "./types";

const commit: Command = { type: "commit-setup" };
const end: Command = { type: "end-turn" };
const act = (battle: Battle, command: Command) => resolveAction(battle, command).state;

function card(battle: Battle, id: CardDefinitionId, copy = 0) {
  return openingView(battle, battle.activeTeam).resources[battle.activeTeam].hand
    .filter((entry) => entry.definitionId === id)[copy];
}
function play(battle: Battle, id: CardDefinitionId, x: number, y: number): CardPlay {
  return { cardId: card(battle, id).id, target: { x, y } };
}
function useCard(battle: Battle, id: CardDefinitionId, x: number, y: number) {
  return act(battle, { type: "play-card", ...play(battle, id, x, y) });
}
function begin(first: Player = "blue", bonus?: OpeningActionBonus) {
  const blue = act(useCard(createBattle(8, 12, "prototype", bonus), "runner", 0, 11), commit);
  const red = useCard(blue, "runner", 7, 0);
  return resolveAction(red, commit, () => first).state;
}

it.each(["blue", "red"] as const)("only allows %s characters on their home row in setup and combat", (team) => {
  const empty = createBattle(8, 12);
  const setup = team === "blue" ? empty : act(useCard(empty, "runner", 0, 11), commit);
  const home = team === "blue" ? 11 : 0;
  const nextRow = team === "blue" ? 10 : 1;
  for (const battle of [setup, begin(team)]) {
    const legal = cardTargets(battle, card(battle, "runner").id);
    expect(legal).toContainEqual({ x: 3, y: home });
    expect(new Set(legal.map((tile) => tile.y))).toEqual(new Set([home]));
    expect(useCard(battle, "runner", 3, nextRow)).toBe(battle);
  }
  expect(cardTargets(setup, card(setup, "barricade").id)).toContainEqual({ x: 3, y: nextRow });
});

describe("private opening setup", () => {
  it("starts empty with the permanent cover and two identical ten-card decks", () => {
    const battle = createBattle();
    expect(battle).toMatchObject({
      phase: "setup", width: 7, height: 7, units: [], obstacles: [{ x: 1, y: 2 }, { x: 5, y: 4 }],
    });
    const { blue, red } = battle.resources;
    expect(blue.actions).toBe(5);
    expect(red.actions).toBe(5);
    const definitions = blue.hand.map((entry) => entry.definitionId);
    expect(definitions).toEqual(red.hand.map((entry) => entry.definitionId));
    expect(definitions).toEqual(["runner", "runner", "brawler", "brawler", "gunner", "gunner",
      "enforcer", "barricade", "armour", "firepower"]);
    expect(new Set([...blue.hand, ...red.hand].map((entry) => entry.id)).size).toBe(20);
  });

  it("requires both players to deploy and reveals only after both commit", () => {
    const empty = createBattle(8, 12);
    const choose = vi.fn(() => "red" as const);
    expect(resolveAction(empty, commit, choose).state).toBe(empty);
    const planned = useCard(empty, "enforcer", 1, 11);
    expect(planned.units).toEqual([]);
    expect(planned.resources.blue.actions).toBe(5);
    expect(openingView(planned, "blue").resources.blue.actions).toBe(1);
    expect(canCommitSetup(planned)).toBe(true);
    const locked = resolveAction(planned, commit, choose);
    expect(locked.events).toEqual([]);
    expect(locked.state.activeTeam).toBe("red");
    expect(choose).not.toHaveBeenCalled();
    const redView = openingView(locked.state, "red");
    expect(redView.units).toEqual([]);
    expect(redView.setup.blue).toEqual({ committed: true, plays: [] });
    expect(redView.resources.blue.hand).toHaveLength(10);
    expect(act(locked.state, commit)).toBe(locked.state);
    expect(act(locked.state, { type: "undo-setup" })).toBe(locked.state);
    const both = resolveAction(useCard(locked.state, "runner", 6, 0), commit, choose);
    expect(both.events.map((event) => event.kind)).toEqual(["setup"]);
    expect(choose).toHaveBeenCalledTimes(1);
    expect(both.state).toMatchObject({ phase: "combat", firstTeam: "red", activeTeam: "red" });
    expect(both.state.units).toHaveLength(2);
    expect(isAvailable(both.state, both.state.units[1].id)).toBe(true);
    expect(both.state.units[0]).toMatchObject(CARDS.enforcer.effect.type === "deploy" ? CARDS.enforcer.effect.attributes : {});
    expect(both.state.resources.blue.hand).toHaveLength(9);
    expect(both.state.resources.red.actions).toBe(5);
  });

  it("randomizes the first combat team at reveal", () => {
    const rolled = vi.spyOn(Math, "random").mockReturnValueOnce(0.1).mockReturnValueOnce(0.9);
    try {
      for (const first of ["blue", "red"]) {
        const red = act(useCard(createBattle(8, 12), "runner", 0, 11), commit);
        expect(act(useCard(red, "runner", 0, 0), commit).firstTeam).toBe(first);
      }
    } finally {
      rolled.mockRestore();
    }
  });

  it("restricts planned placement, accepts boosts on planned allies, and undoes plans", () => {
    const empty = createBattle(8, 12);
    expect(act(empty, { type: "play-card", ...play(empty, "barricade", 0, 9) })).toBe(empty);
    expect(act(empty, { type: "play-card", ...play(empty, "runner", 0, 9) })).toBe(empty);
    expect(act(empty, { type: "play-card", ...play(empty, "armour", 0, 11) })).toBe(empty);
    const placed = useCard(empty, "runner", 0, 11);
    expect(act(placed, { type: "select", unitId: placed.setup.blue.plays[0].cardId })).toBe(placed);
    expect(act(placed, { type: "play-card", ...play(placed, "barricade", 0, 11) })).toBe(placed);
    const wall = useCard(placed, "barricade", 1, 10);
    expect(openingView(wall, "blue").obstacles).toContainEqual({ x: 1, y: 10 });
    const boosted = useCard(useCard(wall, "armour", 0, 11), "firepower", 0, 11);
    expect(openingView(boosted, "blue").units[0]).toMatchObject({ defence: 12, maxDefence: 12, attack: 4 });
    const undone = act(boosted, { type: "undo-setup" });
    expect(openingView(undone, "blue").units[0].attack).toBe(3);
    expect(openingView(undone, "blue").resources.blue.actions).toBe(2);
    expect(openingView(undone, "blue").resources.blue.hand.map((entry) => entry.definitionId)).toContain("firepower");
  });

  it("keeps duplicate instances independent and refuses an unaffordable plan", () => {
    const opening = createBattle(8, 12);
    const first = play(opening, "runner", 0, 11);
    const planned = act(opening, { type: "play-card", ...first });
    expect(act(planned, { type: "play-card", ...first, target: { x: 1, y: 11 } })).toBe(planned);
    const bothRunners = useCard(planned, "runner", 1, 11);
    expect(openingView(bothRunners, "blue").units).toHaveLength(2);
    expect(cardTargets(bothRunners, card(bothRunners, "enforcer").id)).toEqual([]);
    expect(act(bothRunners, { type: "play-card", ...play(bothRunners, "enforcer", 2, 11) })).toBe(bothRunners);
  });
});

describe("combat cards and Actions", () => {
  it.each(["blue", "red"] as const)("applies opening turn income, carry-over, and the cap when %s starts", (first) => {
    const started = begin(first);
    const second = act(started, end);
    expect(started.resources[first].actions).toBe(5);
    expect(second.resources[second.activeTeam].actions).toBe(6);
    expect(act(second, end).resources[first].actions).toBe(started.resources[first].actions + 1);
    let state = second;
    for (let i = 0; i < 20; i++) state = act(state, end);
    expect(Object.values(state.resources).map((resource) => resource.actions)).toEqual([10, 10]);
  });

  it.each([
    ["blue", 0, 2], ["red", 0, 2], ["blue", 0, 1], ["red", 0, 1],
    ["blue", 0, 0], ["red", 0, 0], ["blue", 1, 0], ["red", 1, 0], ["red", 10, 10],
  ] as const)("applies the bonus once when %s starts with bonuses %i/%i", (first, firstBonus, secondBonus) => {
    const bonus = { first: firstBonus, second: secondBonus };
    const initial = createBattle(8, 12, "prototype", bonus);
    expect(initial.resources).toEqual(createBattle(8, 12).resources);
    const started = begin(first, bonus);
    const second = act(started, end);
    expect(started.resources[second.activeTeam].actions).toBe(4);
    expect(started.resources[first].actions).toBe(Math.min(ACTIONS.cap, 5 + firstBonus));
    expect(second.resources[second.activeTeam].actions).toBe(Math.min(ACTIONS.cap, 5 + secondBonus));
    const nextFirst = act(second, end);
    const nextSecond = act(nextFirst, end);
    expect(nextFirst.resources[first].actions).toBe(Math.min(ACTIONS.cap, 6 + firstBonus));
    expect(nextSecond.resources[second.activeTeam].actions).toBe(Math.min(ACTIONS.cap, 6 + secondBonus));
  });

  it("rejects negative and fractional opening Action bonuses", () => {
    expect(() => begin("blue", { first: -1, second: 0 })).toThrow(RangeError);
    expect(() => begin("red", { first: 0, second: 0.5 })).toThrow(RangeError);
  });

  it("previews without spending, consumes a confirmed instance once, and delays reinforcement", () => {
    const started = begin();
    const deploy = play(started, "brawler", 2, 11);
    expect(started.units).toMatchObject([{ defence: 8, maxDefence: 8 }, { defence: 8, maxDefence: 8 }]);
    const tentative = previewCard(started, deploy);
    expect(tentative?.unit).toMatchObject({ defence: 12, maxDefence: 12 });
    expect(tentative?.state.resources.blue.actions).toBe(3);
    expect(started.units).toHaveLength(2);
    expect(started.resources.blue.actions).toBe(5);
    expect(started.resources.blue.hand).toContainEqual(card(started, "brawler"));
    const result = resolveAction(started, { type: "play-card", ...deploy });
    expect(result.events.map((event) => event.kind)).toEqual(["card"]);
    expect(result.state.units.find((unit) => unit.id === deploy.cardId)).toEqual(tentative?.unit);
    expect(result.state.resources.blue.actions).toBe(3);
    expect(result.state.resources.blue.hand.some((entry) => entry.id === deploy.cardId)).toBe(false);
    expect(act(result.state, { type: "play-card", ...deploy, target: { x: 3, y: 11 } })).toBe(result.state);
    expect(isAvailable(result.state, deploy.cardId)).toBe(false);
    const enemy = act(result.state, end);
    expect(enemy.units.find((u) => u.id === deploy.cardId)?.readyRound).toBe(2);
    expect(isAvailable(act(enemy, end), deploy.cardId)).toBe(true);
  });

  it("validates combat barricades, boosts, ownership, and activation locks", () => {
    const started = begin();
    expect(act(started, { type: "play-card", ...play(started, "armour", 7, 0) })).toBe(started);
    expect(act(started, { type: "play-card", ...play(started, "barricade", 2, 5) })).toBe(started);
    const wall = useCard(started, "barricade", 0, 5);
    expect(hasLineOfSight(wall.obstacles, { x: 0, y: 4 }, { x: 0, y: 6 })).toBe(false);
    const armoured = useCard(wall, "armour", 0, 11);
    const boosted = useCard(armoured, "firepower", 0, 11);
    expect(boosted.units[0]).toMatchObject({ defence: 12, maxDefence: 12, attack: 4 });
    const selected = act(boosted, { type: "select", unitId: boosted.units[0].id });
    const placement = play(selected, "runner", 2, 11);
    expect(previewCard(selected, placement)).toBeUndefined();
    expect(act(selected, { type: "play-card", ...placement })).toBe(selected);
    const otherCard = selected.resources.red.hand[0];
    expect(act(boosted, { type: "play-card", cardId: otherCard.id, target: { x: 2, y: 11 } })).toBe(boosted);
    expect(boosted.resources.blue.actions).toBe(2);
  });

  it("preserves missing Defence when Armour is previewed and played on a damaged fighter", () => {
    const started = begin();
    const [fighter, opponent] = started.units;
    const damaged = { ...started, units: [{ ...fighter, defence: 3 }, opponent] };
    const armour = play(damaged, "armour", fighter.x, fighter.y);
    const preview = previewCard(damaged, armour);
    expect(preview?.unit).toMatchObject({ defence: 7, maxDefence: 12 });
    expect(damaged.units[0]).toMatchObject({ defence: 3, maxDefence: 8 });
    expect(act(damaged, { type: "play-card", ...armour })).toEqual(preview?.state);
  });

  it("wins immediately on elimination with cards and Actions still available", () => {
    const started = begin();
    const close = {
      ...started,
      units: started.units.map((u) => u.player === "red" ? { ...u, x: 1, y: 11, defence: 1 } : u),
    };
    const selected = act(close, { type: "select", unitId: close.units[0].id });
    const aimed = act(selected, { type: "hold" });
    const won = act(aimed, { type: "attack", unitId: close.units[1].id });
    expect(won).toMatchObject({ phase: "complete", winner: "blue" });
    expect(won.resources.red.hand).toHaveLength(9);
    expect(won.resources.red.actions).toBeGreaterThan(0);
    expect(act(won, end)).toBe(won);
    expect(act(won, { type: "play-card", ...play(won, "runner", 2, 11) })).toBe(won);
  });

  it("lets AI open independently, spend Actions on legal cards, and hand off a normal turn", () => {
    const blue = act(useCard(createBattle(8, 12), "runner", 0, 11), commit);
    const revealed = playAISetup(blue, () => "blue").state;
    expect(revealed.units.filter((unit) => unit.player === "red")).toHaveLength(3);
    expect(revealed.resources.red.actions).toBe(0);
    const ai = playAIMatchTurn(revealed);
    const deployed = ai.state.units.filter((u) => u.player === "blue" && u.readyRound === 2);
    expect(ai.state.activeTeam).toBe("red");
    expect(deployed.length).toBeGreaterThan(0);
    expect(ai.state.resources.blue.actions).toBeGreaterThanOrEqual(0);
    expect(ai.events.some((event) => event.kind === "move" && deployed.some(({ id }) => id === event.actions[0].unitId))).toBe(false);
  });
});
