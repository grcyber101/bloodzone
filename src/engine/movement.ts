import { effectiveAttribute } from "./abilities";
import { inBounds } from "./battle";
import { key, movementNeighbors } from "./config";
import type { Battle, Position, Unit } from "./types";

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
