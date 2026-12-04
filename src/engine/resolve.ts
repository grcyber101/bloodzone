import { assertValidBattle, inBounds } from "./battle";
import { effectiveAttribute } from "./abilities";
import { commitSetup, playCard, startTurn, undoSetup } from "./cards";
import { canAttack } from "./combat";
import { coordinate, key, otherTeam, UNIT_DEFINITIONS } from "./config";
import { resolveEffects } from "./effects";
import { movementPaths } from "./movement";
import type { Action, Battle, Command, Player, Resolution, ResolutionEvent } from "./types";

export function isAvailable(battle: Battle, unitId: string): boolean {
  return (
    battle.phase === "combat" &&
    battle.units.some((unit) => unit.id === unitId && unit.player === battle.activeTeam &&
      (unit.readyRound ?? 1) <= battle.turn) &&
    !battle.completed.includes(unitId)
  );
}

export function resolveAction(
  initial: Battle,
  command: Command,
  chooseFirst: () => Player = () => Math.random() < 0.5 ? "blue" : "red",
): Resolution {
  assertValidBattle(initial);
  const events: ResolutionEvent[] = [];
  const unchanged = { state: initial, events };
  if (initial.winner || initial.phase === "complete") return unchanged;
  if (command.type === "play-card") return playCard(initial, command);
  if (command.type === "undo-setup") return { state: undoSetup(initial), events };
  if (command.type === "commit-setup") return commitSetup(initial, chooseFirst);
  if (initial.phase !== "combat") return unchanged;

  const activation = initial.activation;
  const committed = activation?.stage === "attack";
  if (command.type === "select") {
    if (committed || !isAvailable(initial, command.unitId)) return unchanged;
    return { state: { ...initial, activation: { unitId: command.unitId, stage: "move" } }, events };
  }
  if (command.type === "end-turn") {
    if (committed) return unchanged;
    const activeTeam = otherTeam(initial.activeTeam);
    return {
      state: startTurn(initial, activeTeam, initial.turn + Number(activeTeam === initial.firstTeam)),
      events,
    };
  }
  if (!activation) return unchanged;
  if (command.type === "cancel") {
    if (committed) return unchanged;
    return { state: { ...initial, activation: null }, events };
  }

  const unit = initial.units.find((u) => u.id === activation.unitId);
  if (!unit || !isAvailable(initial, unit.id)) return unchanged;
  const name = UNIT_DEFINITIONS[unit.kind].name;
  let state = initial;
  const emit = (kind: ResolutionEvent["kind"], message: string, action: Action) => {
    assertValidBattle(state);
    events.push({ kind, message, actions: [action], state });
  };

  if (command.type === "move" || command.type === "hold") {
    if (committed) return unchanged;
    const attackStage = { ...activation, stage: "attack" as const };
    if (command.type === "hold")
      return { state: { ...initial, activation: attackStage }, events };
    if (!inBounds(initial, command.target)) return unchanged;
    const path = movementPaths(initial, unit).get(key(command.target));
    if (!path) return unchanged;

    let from = { x: unit.x, y: unit.y };
    for (const to of path) {
      state = {
        ...state,
        activation: attackStage,
        units: state.units.map((u) => u.id === unit.id ? { ...u, ...to } : u),
      };
      emit("move", `${name} moves to ${coordinate(to)}.`, { unitId: unit.id, from, to });
      from = to;
    }
    return { state, events };
  }

  if (!committed) return unchanged;
  const completed = [...initial.completed, unit.id];
  if (command.type === "pass")
    return { state: { ...initial, activation: null, completed }, events };
  if (command.type !== "attack") return unchanged;

  const target = initial.units.find((u) => u.id === command.unitId);
  if (!target || !canAttack(initial, unit, target)) return unchanged;
  const action = {
    unitId: unit.id,
    from: { x: unit.x, y: unit.y },
    to: { x: target.x, y: target.y },
    amount: effectiveAttribute(unit, "attack"),
  };
  const resolved = resolveEffects({ ...initial, activation: null, completed }, [
    { kind: "direct-attack", source: unit, targetId: target.id, amount: action.amount },
  ]);
  if (resolved.error) return { ...unchanged, error: resolved.error };
  emit("shot", `${name} attacks ${coordinate(target)}.`, action);
  return { state: resolved.state, events: [...events, ...resolved.events] };
}
