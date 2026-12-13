import { expect, it } from "vitest";
import type { AbilityDefinition } from "../../engine/abilities";
import { auraArea, fighterTraits } from "../../engine/auras";
import type { Unit } from "../../engine/types";
import { battlefieldAuraFields } from "./battlefieldAuras";

const cover: AbilityDefinition = { kind: "cover", aura: "protect-adjacent-allies-from-direct-attacks" };
const inspire: AbilityDefinition = { kind: "inspire", aura: { type: "attribute", attribute: "attack", amount: 1 } };
const fighter = (id: string, x: number, y: number, player: Unit["player"], abilities: AbilityDefinition[] = []): Unit => ({
  id, x, y, player, kind: "gunner", movement: 2, range: 4, attack: 4, defence: 9, maxDefence: 9,
  abilities: abilities.map((definition) => ({ definition, origin: "innate" })),
});

it("uses the authoritative clipped neighbourhood and updates on movement or elimination", () => {
  const guard = fighter("guard", 0, 0, "blue", [cover]);
  const ally = fighter("ally", 1, 0, "blue");
  const board = { width: 6, height: 9, units: [guard, ally] };
  expect(battlefieldAuraFields(board)).toEqual([{ team: "blue", kind: "cover", tiles: auraArea(board, guard) }]);
  expect(fighterTraits(board, ally).protectedBy?.id).toBe(guard.id);
  const moved = { ...board, units: [{ ...guard, y: 3 }, ally] };
  expect(battlefieldAuraFields(moved)[0].tiles).not.toContainEqual({ x: ally.x, y: ally.y });
  expect(fighterTraits(moved, ally).protectedBy).toBeUndefined();
  expect(battlefieldAuraFields({ ...board, units: [ally] })).toEqual([]);
});

it("deduplicates overlapping fields from allies and keeps opposing fields separate", () => {
  const a = fighter("a", 1, 1, "blue", [inspire]);
  const b = fighter("b", 3, 1, "blue", [inspire, cover]);
  const c = fighter("c", 2, 2, "red", [inspire]);
  const fields = battlefieldAuraFields({ width: 7, height: 10, units: [a, b, c] });
  expect(fields).toHaveLength(3);
  expect(fields.find(({ team, kind }) => team === "blue" && kind === "inspire")?.tiles
    .filter(({ x, y }) => x === 2 && y === 1)).toHaveLength(1);
  expect(fields.find(({ team }) => team === "red")?.tiles).toContainEqual({ x: 2, y: 1 });
});
