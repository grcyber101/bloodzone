import { activeAbilities, effectiveAttribute } from "./auras";
import { inBounds } from "./battle";
import { key, movementNeighbors } from "./config";
import { isFrozen, limitMovement } from "./statuses";
import { entryHazard, solidTiles, terrainBonuses } from "./terrain";
import type { Battle, Position, Unit } from "./types";

export const isReinforcing = (battle: Battle, unit: Unit) => (unit.readyRound ?? 1) > battle.turn;

export function retreatPaths(battle: Battle, unit: Unit): Map<string, Position[]> {
  const retreat = activeAbilities(battle, unit).find((ability) => ability.kind === "retreat");
  return retreat && !isReinforcing(battle, unit)
    ? movementPaths(battle, unit, retreat.movement)
    : new Map();
}

export function movementPaths(battle: Battle, unit: Unit, allowance?: number): Map<string, Position[]> {
  if (isFrozen(unit)) return new Map();
  const budget = allowance === undefined ? effectiveAttribute(battle, unit, "movement")
    : allowance + terrainBonuses(battle, unit).movement;
  return tracePaths(battle, unit, limitMovement(unit, budget));
}

// Eight-way BFS. Equal-length paths can improve their hazard score before their layer is expanded.
export function tracePaths(battle: Battle, unit: Unit, allowance: number): Map<string, Position[]> {
  const blocked = new Set([...battle.units, ...solidTiles(battle)].map(key));
  blocked.add(key(unit));
  const paths = new Map<string, Position[]>();
  const hazards = new Map<string, number>();
  const queue: Position[] = [unit];

  for (const position of queue) {
    const id = key(position);
    const path = paths.get(id) ?? [];
    const hazard = hazards.get(id) ?? 0;
    if (path.length >= allowance) continue;
    for (const next of movementNeighbors(position)) {
      const id = key(next);
      if (!inBounds(battle, next) || blocked.has(id)) continue;
      const risk = hazard + (entryHazard(battle, next)?.amount ?? 0);
      const known = paths.get(id);
      if (known && (known.length !== path.length + 1 || risk >= hazards.get(id)!)) continue;
      paths.set(id, [...path, next]);
      hazards.set(id, risk);
      if (!known) queue.push(next);
    }
  }
  return paths;
}
