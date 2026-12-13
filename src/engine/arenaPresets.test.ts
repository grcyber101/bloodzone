import { expect, it } from "vitest";
import { playAIMatchTurn, playAISetup } from "./ai";
import { arenaPresets, createLabBattle, type ArenaPreset } from "./arenaPresets";
import { assertValidBattle, createBattle } from "./battle";
import { cardTargets, playCard } from "./cards";
import { attackTargets } from "./combat";
import { same } from "./config";
import { arenaConnected } from "./terrain";

const presets = Object.keys(arenaPresets) as ArenaPreset[];
const chooseFirst = () => "blue" as const;

it("uses the approved 7×7 arena for new matches and preserves the legacy obstacle layout", () => {
  expect(createLabBattle("7x7", "prototype")).toEqual(createBattle());
  expect(createBattle()).toMatchObject({ width: 7, height: 7, obstacles: [{ x: 1, y: 2 }, { x: 5, y: 4 }] });
  expect(createBattle(8, 12).obstacles).toEqual([{ x: 2, y: 5 }, { x: 5, y: 6 }]);
});

it.each(presets)("uses legal home rows and symmetric connected obstacles on %s", (preset) => {
  const roster = ["core-028", ...Array(9).fill("core-001")];
  const battle = createLabBattle(preset, { core: { blue: roster, red: roster } });
  expect(battle.obstacles).toHaveLength(2);
  const [first, second] = battle.obstacles;
  expect(second).toEqual({ x: battle.width - 1 - first.x, y: battle.height - 1 - first.y });
  expect(arenaConnected(battle, battle.obstacles)).toBe(true);
  const [bunker, player] = battle.resources.blue.hand;
  const row = battle.height - 1;
  expect(cardTargets(battle, player.id)).toHaveLength(battle.width);
  expect(cardTargets(battle, player.id).every(({ y }) => y === row)).toBe(true);
  const target = { x: battle.width - 2, y: row - 1 };
  expect(cardTargets(battle, bunker.id)).toContainEqual(target);
  expect(cardTargets(battle, bunker.id)).not.toContainEqual({ x: battle.width - 1, y: row - 1 });
  const placed = playCard(battle, { cardId: bunker.id, target }).state;
  expect(placed.setup.blue.plays).toHaveLength(1);
  expect(cardTargets(placed, player.id)).toHaveLength(battle.width - 2);
});

it.each(presets)("completes a deterministic AI match on %s with legal shots", (preset) => {
  let state = createLabBattle(preset, "prototype");
  state = playAISetup(state, chooseFirst).state;
  state = playAISetup(state, chooseFirst).state;
  expect(state.phase).toBe("combat");
  let shots = 0;
  for (let turn = 0; turn < 80 && !state.winner; turn++) {
    const result = playAIMatchTurn(state);
    expect(result.error).toBeUndefined();
    expect(result.state.activation).toBeNull();
    for (const event of result.events) {
      assertValidBattle(event.state);
      if (event.kind !== "shot") continue;
      const shot = event.actions[0];
      const attacker = event.state.units.find(({ id }) => id === shot.unitId)!;
      expect(attackTargets(event.state, attacker).some((unit) => same(unit, shot.to))).toBe(true);
      shots++;
    }
    state = result.state;
  }
  expect(shots).toBeGreaterThan(0);
  expect(state.phase).toBe("complete");
  expect(state.winner).toBeTruthy();
}, 15_000);
