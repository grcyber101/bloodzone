import { attackTargets, canAttack } from "./combat";
import { movementDistance } from "./config";
import { movementPaths } from "./movement";
import { isAvailable, resolveAction } from "./resolve";
import type { Battle, Command, Position, Resolution, ResolutionEvent, Unit } from "./types";

function chooseTarget(battle: Battle, unit: Unit): Unit | undefined {
  return attackTargets(battle, unit).sort((a, b) =>
    a.defence - b.defence ||
    movementDistance(unit, a) - movementDistance(unit, b) ||
    a.y - b.y || a.x - b.x
  )[0];
}

function chooseMovement(battle: Battle, unit: Unit): Command {
  const paths = [...movementPaths(battle, unit).values()];
  const enemies = battle.units.filter((target) => target.player !== unit.player);
  const exposure = (p: Position, defeated?: Unit) =>
    enemies.reduce((total, enemy) =>
      total + (enemy !== defeated && canAttack(battle, enemy, { ...unit, ...p }) ? enemy.attack : 0), 0);

  const shots = [[], ...paths].flatMap((path) => {
    const position = path.at(-1) ?? unit;
    const target = chooseTarget(battle, { ...unit, x: position.x, y: position.y });
    if (!target) return [];
    const knockout = target.defence <= unit.attack;
    return [{ path, target, knockout, danger: exposure(position, knockout ? target : undefined) }];
  });
  shots.sort((a, b) =>
    Number(b.knockout) - Number(a.knockout) ||
    a.danger - b.danger ||
    a.target.defence - b.target.defence ||
    a.path.length - b.path.length
  );

  let destination = shots[0]?.path.at(-1);
  if (!shots.length && paths.length) {
    // Find a shortest route to a firing tile using the same bounded grid BFS.
    // Only this turn's movement allowance is committed.
    let bestLength = Infinity;
    let bestDanger = Infinity;
    for (const path of movementPaths(battle, { ...unit, movement: battle.width * battle.height }).values()) {
      if (path.length > bestLength) break;
      const position = path[path.length - 1];
      if (!chooseTarget(battle, { ...unit, ...position })) continue;
      const step = path[Math.min(unit.movement, path.length) - 1];
      const danger = exposure(step);
      if (path.length === bestLength && danger >= bestDanger) continue;
      bestLength = path.length;
      bestDanger = danger;
      destination = step;
    }
  }
  return destination ? { type: "move", target: { x: destination.x, y: destination.y } } : { type: "hold" };
}

export function playAITurn(initial: Battle): Resolution {
  let state = initial;
  const events: ResolutionEvent[] = [];
  const apply = (command: Command) => {
    const result = resolveAction(state, command);
    state = result.state;
    events.push(...result.events);
  };

  const committed = initial.activation?.stage === "attack" ? initial.activation.unitId : null;
  const roster = initial.units
    .filter((unit) => unit.player === initial.activeTeam)
    .sort((a, b) => Number(b.id === committed) - Number(a.id === committed) || a.y - b.y || a.x - b.x);

  for (const unit of roster) {
    if (state.winner) break;
    if (!isAvailable(state, unit.id)) continue;
    if (state.activation?.stage !== "attack") {
      apply({ type: "select", unitId: unit.id });
      apply(chooseMovement(state, unit));
    }
    const moved = state.units.find((u) => u.id === unit.id)!;
    const target = chooseTarget(state, moved);
    apply(target ? { type: "attack", unitId: target.id } : { type: "pass" });
  }

  apply({ type: "end-turn" });
  return { state, events };
}
