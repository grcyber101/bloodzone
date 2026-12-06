import { effectiveAttribute, fighterTraits } from "./auras";
import { movementDistance, same } from "./config";
import { isFrozen } from "./statuses";
import { solidTiles } from "./terrain";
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

function hasClearShot(battle: Battle, attacker: Unit, position: Position, range: number, target?: Unit): boolean {
  if (same(attacker, position) || movementDistance(attacker, position) > range) return false;
  // Forecasts can supply future positions. Exclude both endpoints by identity.
  const interveningUnits = battle.units.filter((unit) => unit.id !== attacker.id && unit.id !== target?.id);
  return hasLineOfSight([...solidTiles(battle), ...interveningUnits], attacker, position);
}

export function canAttack(battle: Battle, attacker: Unit, target: Unit): boolean {
  return !isFrozen(attacker) && targetable(battle, attacker, target, effectiveAttribute(battle, attacker, "range"));
}

function targetable(battle: Battle, attacker: Unit, target: Unit, range: number) {
  return attacker.player !== target.player && hasClearShot(battle, attacker, target, range, target) &&
    !fighterTraits(battle, target).protectedBy;
}

export function attackTargets(battle: Battle, attacker: Unit): Unit[] {
  if (isFrozen(attacker)) return [];
  const range = effectiveAttribute(battle, attacker, "range");
  return battle.units.filter((target) => targetable(battle, attacker, target, range));
}

export function attackVision(battle: Battle, attacker: Unit): Position[] {
  const tiles: Position[] = [];
  if (isFrozen(attacker)) return tiles;
  const range = effectiveAttribute(battle, attacker, "range");
  for (let y = Math.max(0, attacker.y - range); y <= Math.min(battle.height - 1, attacker.y + range); y++) {
    for (let x = Math.max(0, attacker.x - range); x <= Math.min(battle.width - 1, attacker.x + range); x++) {
      const p = { x, y };
      const unit = battle.units.find((candidate) => same(candidate, p));
      if (unit ? targetable(battle, attacker, unit, range) : hasClearShot(battle, attacker, p, range)) tiles.push(p);
    }
  }
  return tiles;
}
