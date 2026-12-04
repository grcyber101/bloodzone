import { activeAbilities, effectiveAttribute } from "./abilities";
import { inBounds } from "./battle";
import { key, movementNeighbors } from "./config";
import type { Battle, Position, Unit } from "./types";

export const isReinforcing = (battle: Battle, unit: Unit) => (unit.readyRound ?? 1) > battle.turn;

export function retreatPaths(battle: Battle, unit: Unit): Map<string, Position[]> {
  const retreat = activeAbilities(unit).find((ability) => ability.kind === "retreat");
  // Future movement restrictions on Retreat belong at this allowance boundary.
  return retreat && !isReinforcing(battle, unit)
    ? movementPaths(battle, unit, retreat.movement)
    : new Map();
}

// Eight-way BFS. Only empty floor tiles can be entered.
export function movementPaths(battle: Battle, unit: Unit, allowance = effectiveAttribute(unit, "movement")): Map<string, Position[]> {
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
