import { assertValidBattle, inBounds } from "./battle";
import { activeAbilities, effectiveAttribute } from "./auras";
import { commitSetup, playCard, startTurn, undoSetup } from "./cards";
import { attackTargets, canAttack } from "./combat";
import { coordinate, key, otherTeam, UNIT_DEFINITIONS } from "./config";
import { resolveEffects } from "./effects";
import { isReinforcing, movementPaths, retreatPaths } from "./movement";
import { expireTemporaryStatuses, isFrozen } from "./statuses";
import { entryHazard } from "./terrain";
import type { Action, Activation, Battle, Command, Player, Resolution, ResolutionEvent, Unit } from "./types";

export function chargeReady(battle: Battle, unit: Unit): boolean {
  return battle.phase === "combat" && unit.player === battle.activeTeam && isReinforcing(battle, unit) && !isFrozen(unit) &&
    !battle.completed.includes(unit.id) && activeAbilities(battle, unit).some((ability) => ability.kind === "charge");
}

export function isAvailable(battle: Battle, unitId: string): boolean {
  return (
    battle.phase === "combat" &&
    battle.units.some((unit) => unit.id === unitId && unit.player === battle.activeTeam && !isFrozen(unit) &&
      (!isReinforcing(battle, unit) || chargeReady(battle, unit))) &&
    !battle.completed.includes(unitId)
  );
}

function finishActivation(battle: Battle, unitId: string): Battle {
  return { ...battle, activation: null, completed: [...battle.completed, unitId] };
}

function finishAttacks(battle: Battle, unit: Unit, retreatUnlocked: boolean): Battle {
  return retreatUnlocked && retreatPaths(battle, unit).size
    ? { ...battle, activation: { unitId: unit.id, stage: "retreat" } }
    : finishActivation(battle, unit.id);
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
  const unit = initial.units.find(({ id }) => id === activation?.unitId);
  const committed = activation !== null && activation.stage !== "move" && !!unit && !isFrozen(unit);
  if (command.type === "select") {
    if (committed || !isAvailable(initial, command.unitId)) return unchanged;
    const unit = initial.units.find(({ id }) => id === command.unitId)!;
    const stage = chargeReady(initial, unit) ? "attack" : "move";
    return { state: { ...initial, activation: { unitId: command.unitId, stage } }, events };
  }
  if (command.type === "end-turn") {
    if (committed) return unchanged;
    const activeTeam = otherTeam(initial.activeTeam);
    const expired = expireTemporaryStatuses(initial);
    return {
      state: startTurn(expired.state, activeTeam, initial.turn + Number(activeTeam === initial.firstTeam)),
      events: expired.events,
    };
  }
  if (!activation) return unchanged;
  if (command.type === "cancel") {
    if (committed) return unchanged;
    return { state: { ...initial, activation: null }, events };
  }

  if (!unit || !isAvailable(initial, unit.id)) return unchanged;
  const name = UNIT_DEFINITIONS[unit.kind].name;
  let state = initial;
  const emit = (kind: ResolutionEvent["kind"], message: string, action: Action, movement?: "retreat") => {
    assertValidBattle(state);
    events.push({ kind, message, actions: [action], state, ...(movement && { movement }) });
  };

  if (command.type === "move" || command.type === "hold" || command.type === "retreat") {
    const retreating = command.type === "retreat";
    if (activation.stage !== (retreating ? "retreat" : "move")) return unchanged;
    const attackStage: Activation = { unitId: unit.id, stage: "attack" };
    if (command.type === "hold")
      return { state: { ...initial, activation: attackStage }, events };
    if (!inBounds(initial, command.target)) return unchanged;
    const path = (retreating ? retreatPaths(initial, unit) : movementPaths(initial, unit)).get(key(command.target));
    if (!path) return unchanged;

    let from = { x: unit.x, y: unit.y };
    for (const to of path) {
      state = {
        ...state,
        activation: retreating ? activation : attackStage,
        units: state.units.map((u) => u.id === unit.id ? { ...u, ...to } : u),
      };
      if (retreating && to === path.at(-1)) state = finishActivation(state, unit.id);
      emit("move", `${name} ${retreating ? "retreats" : "moves"} to ${coordinate(to)}.`,
        { unitId: unit.id, from, to }, retreating ? "retreat" : undefined);
      const hazard = entryHazard(state, to);
      if (hazard) {
        const result = resolveEffects(state, [{
          kind: "environment", source: { ...to, id: hazard.id, name: hazard.name }, targetId: unit.id, amount: hazard.amount,
        }]);
        if (result.error) return { ...unchanged, error: result.error };
        state = result.state;
        events.push(...result.events);
        if (state.winner || !state.units.some(({ id }) => id === unit.id)) break;
      }
      from = to;
    }
    return { state, events };
  }

  if (!committed) return unchanged;
  if (command.type === "pass")
    return { state: activation.stage === "momentum"
      ? finishAttacks(initial, unit, !!activation.retreatUnlocked)
      : finishActivation(initial, unit.id), events };
  if (command.type !== "attack" || activation.stage === "retreat") return unchanged;

  const target = initial.units.find((u) => u.id === command.unitId);
  if (!target || !canAttack(initial, unit, target)) return unchanged;
  const action = {
    unitId: unit.id,
    from: { x: unit.x, y: unit.y },
    to: { x: target.x, y: target.y },
    amount: effectiveAttribute(initial, unit, "attack"),
  };
  const resolved = resolveEffects(initial, [
    { kind: "direct-attack", source: unit, targetId: target.id, amount: action.amount },
  ]);
  if (resolved.error) return { ...unchanged, error: resolved.error };
  emit("shot", `${name} attacks ${coordinate(target)}.`, action);
  events[0].shot = {
    style: effectiveAttribute(initial, unit, "range") === 1 ? "melee" : "ranged",
    charge: activation.stage !== "momentum" && chargeReady(initial, unit),
  };

  const survivor = resolved.state.units.find(({ id }) => id === unit.id);
  if (!survivor || !isAvailable(resolved.state, unit.id)) state = finishActivation(resolved.state, unit.id);
  else {
    const retreatUnlocked = action.amount > 0 || !!activation.retreatUnlocked;
    const directKnockout = resolved.waves[0].damage.some((hit) =>
      hit.kind === "direct-attack" && hit.source.id === unit.id && hit.knockout);
    const momentum = directKnockout && activeAbilities(resolved.state, survivor).some((ability) => ability.kind === "momentum") &&
      attackTargets(resolved.state, survivor).length > 0;
    state = momentum
      ? { ...resolved.state, activation: { unitId: unit.id, stage: "momentum", ...(retreatUnlocked && { retreatUnlocked: true }) } }
      : finishAttacks(resolved.state, survivor, retreatUnlocked);
  }
  const frames = [...events, ...resolved.events];
  frames[frames.length - 1] = {
    ...frames[frames.length - 1], state,
    ...(state.activation?.stage === "momentum" && survivor && { momentum: { x: survivor.x, y: survivor.y } }),
  };
  return { state, events: frames };
}
