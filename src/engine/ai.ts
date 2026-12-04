import { effectiveAttribute } from "./abilities";
import { cardDefinition } from "./cardDefinitions";
import { cardTargets, openingView, planCard } from "./cards";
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

function forecastShot(battle: Battle, unit: Unit, position: Position) {
  const moved = { ...unit, x: position.x, y: position.y };
  const positioned: Battle = {
    ...battle, units: battle.units.map((fighter) => fighter.id === unit.id ? moved : fighter),
    activation: { unitId: unit.id, stage: "attack" },
  };
  return attackTargets(positioned, moved).flatMap((target) => {
    const preview = resolveAction(positioned, { type: "attack", unitId: target.id });
    if (preview.state === positioned) return [];
    const remaining = new Map(preview.state.units.map((fighter) => [fighter.id, fighter]));
    const exchange = positioned.units.reduce((score, fighter) => {
      const after = remaining.get(fighter.id);
      const loss = fighter.defence - (after?.defence ?? 0) + (after ? 0 : 100);
      return score + (fighter.player === unit.player ? -loss : loss);
    }, 0);
    const advantage = (preview.state.winner === unit.player ? 1000 : preview.state.winner === "draw" ? -20
      : preview.state.winner ? -1000 : 0) +
      (remaining.has(unit.id) ? 0 : -100) + exchange;
    return [{ target, state: preview.state, advantage }];
  }).sort((a, b) => b.advantage - a.advantage || a.target.defence - b.target.defence ||
    movementDistance(moved, a.target) - movementDistance(moved, b.target) || a.target.y - b.target.y || a.target.x - b.target.x)[0];
}

function chooseMovement(battle: Battle, unit: Unit): Command {
  const paths = [...movementPaths(battle, unit).values()];
  const mechanics = battle.units.some((fighter) => fighter.abilities?.length || fighter.statuses?.length);
  const exposure = (p: Position, projected = battle) => projected.units.reduce((total, enemy) =>
    total + (enemy.player !== unit.player && canAttack(projected, enemy, { ...unit, ...p })
      ? effectiveAttribute(enemy, "attack") : 0), 0);

  const shots = [[], ...paths].flatMap((path) => {
    const position = path.at(-1) ?? unit;
    if (mechanics) {
      const shot = forecastShot(battle, unit, position);
      return shot && shot.advantage >= 0 ? [{ path, target: shot.target, priority: shot.advantage, danger: exposure(position, shot.state) }] : [];
    }
    const target = chooseTarget(battle, { ...unit, x: position.x, y: position.y });
    if (!target) return [];
    const knockout = target.defence <= unit.attack;
    const projected = knockout ? { ...battle, units: battle.units.filter(({ id }) => id !== target.id) } : battle;
    return [{ path, target, priority: Number(knockout), danger: exposure(position, projected) }];
  });
  shots.sort((a, b) =>
    b.priority - a.priority ||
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
    for (const path of movementPaths(battle, unit, battle.width * battle.height).values()) {
      if (path.length > bestLength) break;
      const position = path[path.length - 1];
      if (!chooseTarget(battle, { ...unit, ...position })) continue;
      const step = path[Math.min(effectiveAttribute(unit, "movement"), path.length) - 1];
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

  for (const entry of roster) {
    if (state.winner) break;
    if (!isAvailable(state, entry.id)) continue;
    const unit = state.units.find(({ id }) => id === entry.id)!;
    if (state.activation?.stage !== "attack") {
      apply({ type: "select", unitId: unit.id });
      apply(chooseMovement(state, unit));
    }
    const moved = state.units.find((u) => u.id === unit.id)!;
    const mechanics = state.units.some((fighter) => fighter.abilities?.length || fighter.statuses?.length);
    const forecast = mechanics ? forecastShot(state, moved, moved) : undefined;
    const target = mechanics ? (forecast && forecast.advantage >= 0 ? forecast.target : undefined) : chooseTarget(state, moved);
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
    const centre = (battle.width - 1) / 2;
    targets.sort((a, b) => Math.abs(a.x - centre) - Math.abs(b.x - centre));
  } else if (cardDefinition(card).effect.type === "boost") {
    const defenceAt = (tile: Position) => battle.units.find((u) => u.x === tile.x && u.y === tile.y)?.defence ?? 0;
    targets.sort((a, b) => defenceAt(a) - defenceAt(b));
  }
  for (const target of targets) {
    const play = { type: "play-card", cardId: card.id, target } as const;
    const plan = planCard(battle, play);
    const rallyTargetId = plan?.rallyTargets[0]?.id;
    const result = resolveAction(battle, { ...play, rallyTargetId });
    if (result.state !== battle) return result;
  }
  return { state: battle, events: [] };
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
