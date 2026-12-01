import { CARDS } from "./cardDefinitions";
import { cardTargets, openingView } from "./cards";
import { attackTargets, canAttack } from "./combat";
import { movementDistance } from "./config";
import { movementPaths } from "./movement";
import { isAvailable, resolveAction } from "./resolve";
import type { Battle, CardDefinitionId, Command, Player, Position, Resolution, ResolutionEvent, Unit } from "./types";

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
  const exposure = (p: Position, defeated?: Unit) => {
    const projected = defeated
      ? { ...battle, units: battle.units.filter((candidate) => candidate.id !== defeated.id) }
      : battle;
    return enemies.reduce((total, enemy) =>
      total + (enemy !== defeated && canAttack(projected, enemy, { ...unit, ...p }) ? enemy.attack : 0), 0);
  };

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


function playFirstLegal(battle: Battle, definition: CardDefinitionId, centreDeployment = false): Resolution {
  const team = battle.activeTeam;
  const visible = openingView(battle, team);
  const card = visible.resources[team].hand.find((entry) => entry.definitionId === definition);
  if (!card) return { state: battle, events: [] };
  const targets = cardTargets(battle, card.id);
  if (centreDeployment) {
    const edge = team === "red" ? 1 : battle.height - 2;
    targets.sort((a, b) =>
      Math.abs(a.y - edge) - Math.abs(b.y - edge) ||
      Math.abs(a.x - (battle.width - 1) / 2) - Math.abs(b.x - (battle.width - 1) / 2)
    );
  } else if (CARDS[definition].effect.type === "boost") {
    const defenceAt = (tile: Position) => battle.units.find((u) => u.x === tile.x && u.y === tile.y)?.defence ?? 0;
    targets.sort((a, b) => defenceAt(a) - defenceAt(b));
  }
  return targets.length
    ? resolveAction(battle, { type: "play-card", cardId: card.id, target: targets[0] })
    : { state: battle, events: [] };
}

export function playAISetup(initial: Battle, chooseFirst?: () => Player): Resolution {
  if (initial.phase !== "setup") return { state: initial, events: [] };
  let state = initial;
  for (const id of ["gunner", "brawler", "runner"] as const)
    state = playFirstLegal(state, id, true).state;
  return resolveAction(state, { type: "commit-setup" }, chooseFirst);
}

export function playAIMatchTurn(initial: Battle): Resolution {
  if (initial.phase !== "combat") return { state: initial, events: [] };
  let state = initial;
  const events: ResolutionEvent[] = [];
  if (state.units.filter((unit) => unit.player === state.activeTeam).length < 3) {
    for (const id of ["enforcer", "gunner", "brawler", "runner"] as const) {
      const result = playFirstLegal(state, id, true);
      if (result.state === state) continue;
      state = result.state;
      events.push(...result.events);
      break;
    }
  }
  for (const id of ["firepower", "armour"] as const) {
    const result = playFirstLegal(state, id);
    state = result.state;
    events.push(...result.events);
  }
  const combat = playAITurn(state);
  return { state: combat.state, events: [...events, ...combat.events] };
}
