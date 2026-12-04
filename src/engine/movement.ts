import { activeAbilities, effectiveAttribute } from "./auras";
import { inBounds } from "./battle";
import { key, movementNeighbors } from "./config";
import { isFrozen, limitMovement } from "./statuses";
import type { Battle, Position, Unit } from "./types";

export const isReinforcing = (battle: Battle, unit: Unit) => (unit.readyRound ?? 1) > battle.turn;

export function retreatPaths(battle: Battle, unit: Unit): Map<string, Position[]> {
  const retreat = activeAbilities(battle, unit).find((ability) => ability.kind === "retreat");
  return retreat && !isReinforcing(battle, unit)
    ? movementPaths(battle, unit, retreat.movement)
    : new Map();
}

export function movementPaths(battle: Battle, unit: Unit, allowance = effectiveAttribute(battle, unit, "movement")): Map<string, Position[]> {
  return isFrozen(unit) ? new Map() : tracePaths(battle, unit, limitMovement(unit, allowance));
}

// Eight-way BFS over empty floor. AI can explore future routes before choosing a legal step.
export function tracePaths(battle: Battle, unit: Unit, allowance: number): Map<string, Position[]> {
  const blocked = new Set([...battle.units, ...battle.obstacles].map(key));
  blocked.add(key(unit));
  const paths = new Map<string, Position[]>();
  const queue: { position: Position; path: Position[] }[] = [
    { position: unit, path: [] },
  ];

  for (const { position, path } of queue) {
    if (path.length >= allowance) continue;
    for (const next of movementNeighbors(position)) {
      const id = key(next);
      if (!inBounds(battle, next) || blocked.has(id) || paths.has(id)) continue;
      const route = [...path, next];
      paths.set(id, route);
      queue.push({ position: next, path: route });
    }
  }
  return paths;
}
