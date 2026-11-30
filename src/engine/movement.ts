import {
  distance,
  key,
  same,
  movementNeighbors,
  UNIT_DEFINITIONS,
} from "./config";
import { inBounds } from "./battle";
import type { Battle, Order, Position, Unit } from "./types";
type Field = Pick<Battle, "width" | "height" | "units" | "obstacles">;
// Fixed eight-way BFS. Every step costs one; enemies can only be an endpoint.
export function findPath(
  b: Field,
  u: Unit,
  target: Position,
  immediate = false,
): Position[] | null {
  if (!inBounds(b, target) || same(u, target)) return null;
  const queue: { p: Position; path: Position[] }[] = [
    { p: { x: u.x, y: u.y }, path: [] },
  ];
  const seen = new Set([key(u)]);
  for (let i = 0; i < queue.length; i++) {
    const { p, path } = queue[i];
    if (path.length >= UNIT_DEFINITIONS[u.kind].movement) continue;
    for (const next of movementNeighbors(p)) {
      if (
        !inBounds(b, next) ||
        seen.has(key(next)) ||
        b.obstacles.some((p) => same(p, next))
      )
        continue;
      seen.add(key(next));
      if (
        immediate &&
        b.units.some((v) => v.player === u.player && same(v, next))
      )
        continue;
      const enemy = b.units.find((v) => v.player !== u.player && same(v, next));
      const route = [...path, next];
      if (same(next, target)) return route;
      if (!enemy) queue.push({ p: next, path: route });
    }
  }
  return null;
}
export function legalOrder(
  b: Field,
  u: Unit,
  order: Order,
  immediate = false,
): boolean {
  if (!order || !order.target || !inBounds(b, order.target)) return false;
  if (order.type === "move")
    return findPath(b, u, order.target, immediate) !== null;
  return (
    order.type === "attack" &&
    UNIT_DEFINITIONS[u.kind].category === "ranged" &&
    distance(u, order.target) > 0 &&
    distance(u, order.target) <= UNIT_DEFINITIONS[u.kind].range
  );
}
