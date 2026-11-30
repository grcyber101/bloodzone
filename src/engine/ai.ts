import {
  distance,
  key,
  movementDistance,
  movementNeighbors,
  UNIT_DEFINITIONS as D,
} from "./config";
import { findPath } from "./movement";
import type { Orders, PlayerView, Position } from "./types";
// The planner receives current arena state before orders are committed.
export function planAI(
  view: PlayerView,
  immediate = false,
  acted: ReadonlySet<string> = new Set(),
): Orders {
  const orders: Orders = {};
  const reserved = new Set<string>();
  const enemies = view.units.filter((u) => u.player !== view.player);
  const allies = view.units
    .filter((u) => u.player === view.player)
    .sort((a, b) => a.y - b.y || a.x - b.x);
  if (enemies.length === 0) return orders;
  for (const u of allies) {
    if (acted.has(u.id)) continue;
    const nearest = [...enemies].sort(
      (a, b) =>
        distance(u, a) - distance(u, b) ||
        a.defence - b.defence ||
        a.y - b.y ||
        a.x - b.x,
    )[0];
    if (u.kind === "gunner") {
      const targets = enemies
        .filter((e) => distance(u, e) <= D[u.kind].range)
        .sort(
          (a, b) =>
            a.defence - b.defence ||
            distance(u, a) - distance(u, b) ||
            a.y - b.y ||
            a.x - b.x,
        );
      const caught = enemies.some(
        (e) => D[e.kind].category === "melee" && movementDistance(u, e) <= 1,
      );
      const canRetreat = movementNeighbors(u).some(
        (p) =>
          findPath(view, u, p, immediate) &&
          !view.units.some((v) => v.x === p.x && v.y === p.y) &&
          !reserved.has(key(p)) &&
          enemies.every(
            (e) => D[e.kind].category !== "melee" || movementDistance(p, e) > 1,
          ),
      );
      if (targets.length && !(caught && canRetreat)) {
        orders[u.id] = {
          type: "attack",
          target: { x: targets[0].x, y: targets[0].y },
        };
        continue;
      }
    }
    const score = (p: Position) => {
      if (u.kind === "gunner")
        return (
          Math.abs(distance(p, nearest) - D.gunner.range) * 10 +
          (movementDistance(p, nearest) <= 1 ? 40 : 0)
        );
      return movementDistance(p, nearest) * 10;
    };
    const candidates: { p: Position; score: number }[] = [
      { p: { x: u.x, y: u.y }, score: score(u) },
    ];
    for (let y = 0; y < view.height; y++)
      for (let x = 0; x < view.width; x++) {
        const p = { x, y };
        if (
          reserved.has(key(p)) ||
          view.units.some(
            (v) => v.player === u.player && v.x === x && v.y === y,
          )
        )
          continue;
        const path = findPath(view, u, p, immediate);
        if (path) candidates.push({ p, score: score(p) + path.length * 0.1 });
      }
    candidates.sort(
      (a, b) => a.score - b.score || a.p.y - b.p.y || a.p.x - b.p.x,
    );
    const best = candidates[0].p;
    if (distance(u, best)) {
      orders[u.id] = { type: "move", target: best };
      reserved.add(key(best));
    }
  }
  return orders;
}
