import { describe, expect, it } from "vitest";
import { createBattle } from "../../engine/battle";
import { resolveAction } from "../../engine/resolve";
import { expireTemporaryStatuses } from "../../engine/statuses";
import type { AbilityDefinition } from "../../engine/abilities";
import type { Battle, Resolution, Unit } from "../../engine/types";
import { combatCues } from "./combatCues";
import { playbackFrame } from "./matchFeedback";

const cyan: Unit = { id: "c", player: "blue", kind: "brawler", x: 1, y: 1, movement: 2, range: 1, attack: 5, defence: 12, maxDefence: 12 };
const magenta: Unit = { ...cyan, id: "m", player: "red", x: 2, defence: 5 };
const field = (...units: Unit[]): Battle => ({
  ...createBattle(), phase: "combat", obstacles: [], units, activation: { unitId: "c", stage: "attack" },
});
const withAbility = (unit: Unit, definition: AbilityDefinition): Unit => ({
  ...unit, abilities: [...unit.abilities ?? [], { origin: "innate", definition }],
});
const frames = (result: Resolution, initial: Battle) => result.events.map((event, index) =>
  combatCues(event, playbackFrame(result.events, index - 1) ?? initial, result.events[index - 1], result.events.slice(index + 1)));

describe("committed combat cues", () => {
  it("shows a Shield break without a loss number, then a retaliatory effect from the defender", () => {
    const enemy = withAbility({ ...magenta, statuses: [{ kind: "shield" }] }, {
      kind: "counter", trigger: "survived-positive-attack", damage: 2,
    });
    const battle = field(cyan, enemy);
    const mapped = frames(resolveAction(battle, { type: "attack", unitId: enemy.id }), battle);
    expect(mapped.map((frame) => frame.map(({ kind }) => kind))).toEqual([
      ["melee"], ["shield-break"], ["counter", "damage"],
    ]);
    expect(mapped[2][0]).toMatchObject({ from: { id: enemy.id }, at: { id: cyan.id } });
    expect(mapped[1][0].value).toBe(5);
  });

  it("queues Momentum on the last frame of a qualifying effect chain and only plays Charge on the deployment attack", () => {
    const attacker = withAbility(withAbility({ ...cyan, range: 4, readyRound: 2 },
      { kind: "momentum", activation: "extra-attack-on-direct-knockout" }),
    { kind: "charge", activation: "deployment-turn-attack" });
    const battle = field(attacker, magenta, { ...magenta, id: "m2", x: 3 });
    const first = resolveAction(battle, { type: "attack", unitId: magenta.id });
    expect(frames(first, battle).map((frame) => frame.map(({ kind }) => kind))).toEqual([
      ["charge", "ranged"], ["damage"], ["knockout", "momentum"],
    ]);
    const second = frames(resolveAction(first.state, { type: "attack", unitId: "m2" }), first.state);
    expect(second.flat().map(({ kind }) => kind)).toEqual(["ranged", "damage", "knockout"]);
  });

  it("marks all targets once per Aftershock source and retains the joint knockout frame", () => {
    const enemy = withAbility(magenta, {
      kind: "aftershock", trigger: "knocked-out", targeting: { mode: "automatic", eligible: "enemy", condition: "adjacent", all: true },
      effect: { type: "damage", amount: 3 },
    });
    const battle = field({ ...cyan, defence: 3 }, enemy, { ...cyan, id: "c2", x: 3, defence: 3 });
    const result = resolveAction(battle, { type: "attack", unitId: enemy.id });
    const mapped = frames(result, battle);
    expect(mapped.flat().filter(({ kind }) => kind === "aftershock")).toEqual([
      expect.objectContaining({ at: expect.objectContaining({ id: enemy.id }), points: [expect.objectContaining({ id: "c" }), expect.objectContaining({ id: "c2" })] }),
    ]);
    expect(mapped.at(-1)?.map(({ kind }) => kind)).toEqual(["knockout", "knockout"]);
    expect(mapped.at(-1)?.map(cue => [cue.from?.x, cue.at.x])).toEqual([[2, 1], [2, 3]]);
    expect(result.state.winner).toBe("draw");
  });

  it("reads separate expiry events as thawing and release without treating either as a hit", () => {
    const expiresAfter = { team: "blue", teamTurn: 1 } as const;
    const battle = { ...field({ ...cyan, statuses: [{ kind: "freeze", expiresAfter }, { kind: "ensnared", expiresAfter }] }, magenta),
      teamTurns: { blue: 1, red: 0 } };
    expect(frames(expireTemporaryStatuses(battle), battle).map((frame) => frame[0].kind)).toEqual(["thaw", "unbind"]);
  });

  it("only pulses Cover when an ally first moves into its area", () => {
    const defender = withAbility({ ...cyan, id: "cover", x: 0, y: 2 }, { kind: "cover", aura: "protect-adjacent-allies-from-direct-attacks" });
    const start = { ...field({ ...cyan, x: 2, y: 2 }, defender, { ...magenta, x: 6 }), activation: { unitId: "c", stage: "move" } } as const;
    const moved = resolveAction(start, { type: "move", target: { x: 1, y: 2 } });
    expect(frames(moved, start)[0].map(({ kind }) => kind)).toEqual(["move", "cover"]);
    const wait = { ...moved.events[0], state: moved.state };
    expect(combatCues(wait, moved.state).map(({ kind }) => kind)).toEqual(["move"]);
  });

  it("keeps private Rally placements silent and reports the resolved friendly Rally at reveal", () => {
    const setup = createBattle(8, 12, "mechanics");
    const runner = setup.resources.blue.hand.find(({ definitionId }) => definitionId === "runner")!;
    const enforcer = setup.resources.blue.hand.find(({ definitionId }) => definitionId === "enforcer")!;
    const opponent = setup.resources.red.hand.find(({ definitionId }) => definitionId === "runner")!;
    const own = resolveAction(setup, { type: "play-card", cardId: runner.id, target: { x: 2, y: 11 } });
    const rally = resolveAction(own.state, { type: "play-card", cardId: enforcer.id, target: { x: 3, y: 11 }, rallyTargetId: runner.id });
    expect(rally.events).toEqual([]);
    const first = resolveAction(rally.state, { type: "commit-setup" });
    const second = resolveAction(first.state, { type: "play-card", cardId: opponent.id, target: { x: 2, y: 0 } });
    const reveal = resolveAction(second.state, { type: "commit-setup" }, () => "blue");
    expect(frames(reveal, second.state)[0]).toEqual([
      expect.objectContaining({ kind: "rally", at: expect.objectContaining({ x: 2, y: 11 }), from: expect.objectContaining({ x: 3, y: 11 }) }),
    ]);
  });
});

it("distinguishes physical placement from resolving Specials", () => {
  for (const [definitionId,kind] of [["core-024","restore"],["core-022","boost"],["core-021","restore"],["core-016","terrain"],["core-002","deploy"]] as const) {
    const state=field({...cyan,defence:6},magenta);
    state.activation=null;
    state.resources.blue={actions:5,hand:[{definitionId,id:"test"}]};
    const result=resolveAction(state,{type:"play-card",cardId:"test",target:
      kind==="terrain" || kind==="deploy" ? {x:1,y:6}:cyan});
    expect(result.error).toBeUndefined();
    const cues=frames(result,state).flat();
    expect(cues.map(c=>c.kind)).toContain(kind);
    if(kind!=="deploy") expect(cues.map(c=>c.kind)).not.toContain("deploy");
    if(kind==="terrain") expect(cues[0].points).toHaveLength(3);
  }
});
