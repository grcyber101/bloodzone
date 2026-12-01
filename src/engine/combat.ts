import { movementDistance, same } from "./config";
import type { Battle, Position, Unit } from "./types";

// Trace the segment between tile centres. Compare boundary times using integers
// so that reversing a ray visits the same cells, including exact corner ties.
export function hasLineOfSight(
  blockers: readonly Position[],
  from: Position,
  to: Position,
): boolean {
  const dx = Math.abs(to.x - from.x);
  const dy = Math.abs(to.y - from.y);
  const stepX = Math.sign(to.x - from.x);
  const stepY = Math.sign(to.y - from.y);
  const blocked = (x: number, y: number) => blockers.some((p) => p.x === x && p.y === y);
  let x = from.x;
  let y = from.y;
  let columns = 0;
  let rows = 0;

  while (columns < dx || rows < dy) {
    const nextX = (2 * columns + 1) * dy;
    const nextY = (2 * rows + 1) * dx;
    if (nextX === nextY) {
      // An exact corner touches both side tiles as well as the diagonal tile.
      if (blocked(x + stepX, y) || blocked(x, y + stepY)) return false;
    }
    if (nextX <= nextY) {
      x += stepX;
      columns++;
    }
    if (nextY <= nextX) {
      y += stepY;
      rows++;
    }
    if (blocked(x, y)) return false;
  }
  return true;
}

export function canAttack(battle: Battle, attacker: Unit, target: Unit): boolean {
  if (
    attacker.player === target.player ||
    same(attacker, target) ||
    movementDistance(attacker, target) > attacker.range
  ) return false;

  // Forecasts can supply future positions. Exclude both endpoints by identity.
  const interveningUnits = battle.units.filter((unit) => unit.id !== attacker.id && unit.id !== target.id);
  return hasLineOfSight([...battle.obstacles, ...interveningUnits], attacker, target);
}

export function attackTargets(battle: Battle, attacker: Unit): Unit[] {
  return battle.units.filter((target) => canAttack(battle, attacker, target));
}
