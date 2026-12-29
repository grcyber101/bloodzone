import { hasShield } from "./abilities";
import type { AICoachProfile } from "./aiCoach";
import { chooseCardPlay } from "./aiCards";
import { aiTuning, coachEvaluation, exchangeValue, exposure, followUpValue, initiativeValue, type CoachEvaluation } from "./aiEvaluation";
import { effectiveAttribute, fighterTraits } from "./auras";
import { attackTargets } from "./combat";
import { key, movementDistance } from "./config";
import { movementPaths, retreatPaths, tracePaths } from "./movement";
import { isAvailable, resolveAction } from "./resolve";
import { entryHazard } from "./terrain";
import type { Battle, Command, Player, Position, Resolution, ResolutionEvent, Unit } from "./types";

function forecastShot(battle: Battle, unit: Unit, coach: CoachEvaluation, movementPreview = false) {
  let best: { target: Unit; state: Battle; value: number } | undefined;
  const targets = attackTargets(battle, unit);
  if (!targets.length) return;
  if (movementPreview) {
    const power = effectiveAttribute(battle, unit, "attack");
    const priority = (target: Unit) => hasShield(target) ? aiTuning.shield
      : Math.min(power, target.defence) + Number(target.defence <= power) * aiTuning.knockout;
    targets.sort((a, b) => priority(b) - priority(a));
  }
  const limit = movementPreview ? aiTuning.movementShots.base + Math.round(coach.skill * aiTuning.movementShots.extra) : targets.length;
  const beforeExposure = movementPreview ? 0 : exposure(battle, unit, coach, false);
  const existingFollowUp = movementPreview ? 0 : followUpValue(battle, unit, coach);
  for (const target of targets.slice(0, limit)) {
    const result = resolveAction(battle, { type: "attack", unitId: target.id });
    if (result.state === battle) continue;
    const after = result.state;
    const exchange = exchangeValue(battle, after, unit.player, coach);
    const actor = after.units.find(({ id }) => id === unit.id);
    const value = after.winner || movementPreview ? exchange : exchange +
      (actor ? beforeExposure - exposure(after, actor, coach, false) : 0) +
      followUpValue(after, unit, coach, target.id) - existingFollowUp;
    if (value > 0 && (!best || value > best.value || (value === best.value && target.defence < best.target.defence))) {
      best = { target, state: after, value };
    }
  }
  return best;
}

function positionValue(battle: Battle, unit: Unit, coach: CoachEvaluation) {
  const { attributes, protectedBy } = fighterTraits(battle, unit);
  const { attackBonus, rangeBonus, cover } = aiTuning.position;
  return coach.position * (attackBonus * (attributes.attack - unit.attack) +
    coach.skill * (rangeBonus * (attributes.range - unit.range) + Number(!!protectedBy) * cover));
}

function approach(battle: Battle, unit: Unit, paths: ReturnType<typeof movementPaths>, coach: CoachEvaluation): Command {
  // Use the existing grid search to find firing positions beyond this turn's allowance.
  const skilled = coach.skill >= aiTuning.thresholds.projection;
  const tuning = aiTuning.approach;
  const candidates = new Map<string, { target: Position; score: number }>();
  let shortest = Infinity;
  for (const path of tracePaths(battle, unit, battle.width * battle.height).values()) {
    if (path.length > shortest + (skilled ? tuning.detour : 0)) break;
    const tile = path.at(-1)!;
    if (!attackTargets(battle, { ...unit, ...tile }).length) continue;
    const reachable = path.filter((position) => paths.has(key(position)));
    if (!reachable.length) continue;
    shortest = Math.min(shortest, path.length);
    for (const step of skilled ? reachable : reachable.slice(-1)) {
      const route = paths.get(key(step))!;
      const hazard = route.reduce((amount, point) => amount + (entryHazard(battle, point)?.amount ?? 0), 0);
      const progress = path.indexOf(step) + 1 - (path.length - shortest);
      const score = progress * tuning.progress - hazard * tuning.hazard;
      const prior = candidates.get(key(step));
      if (!prior || score > prior.score) candidates.set(key(step), { target: step, score });
    }
  }
  const shortlist = [...candidates.values()].sort((a, b) => b.score - a.score).slice(0, tuning.alternatives);
  let best: { target: Position; score: number } | undefined;
  for (const candidate of shortlist) {
    const moved = { ...unit, ...candidate.target };
    const projected = { ...battle, units: battle.units.map((fighter) => fighter === unit ? moved : fighter) };
    const score = candidate.score + positionValue(projected, moved, coach) -
      exposure(projected, moved, coach, skilled) * tuning.replyRisk;
    if (!best || score > best.score) best = { target: candidate.target, score };
  }
  return best ? { type: "move", target: best.target } : { type: "hold" };
}

function chooseMovement(battle: Battle, unit: Unit, coach: CoachEvaluation): Command {
  const paths = movementPaths(battle, unit);
  const candidates = [[], ...paths.values()].map((path) => {
    const tile = path.at(-1) ?? unit;
    const moved = { ...unit, x: tile.x, y: tile.y };
    const power = effectiveAttribute(battle, moved, "attack");
    const targets = attackTargets(battle, moved);
    const knockoutCount = targets.filter((target) => !hasShield(target) && target.defence <= power).length;
    const hazard = path.reduce((total, step) => total + (entryHazard(battle, step)?.amount ?? 0), 0);
    return { path, tile, priority: Number(knockoutCount > 0) * 100 + Number(targets.length > 0) * 20 +
      positionValue(battle, moved, coach) - hazard, hasShot: targets.length > 0 };
  });
  candidates.sort((a, b) => b.priority - a.priority || a.path.length - b.path.length);
  const limit = coach.skill < .35 ? 3 : aiTuning.movementCandidates.base + Math.round(coach.skill * aiTuning.movementCandidates.extra);
  const shots: { command: Command; score: number; survivor?: Unit; state: Battle }[] = [];
  for (const candidate of candidates.slice(0, limit)) {
    const { path, tile } = candidate;
    // A route can still produce a knockout via terrain and its automatic effects.
    if (!candidate.hasShot && !path.some((step) => entryHazard(battle, step))) continue;
    const command: Command = path.length ? { type: "move", target: tile } : { type: "hold" };
    const moved = resolveAction(battle, command).state;
    if (moved === battle) continue;
    if (moved.winner === unit.player) return command;
    const actor = moved.units.find(({ id }) => id === unit.id);
    if (!actor || moved.winner || moved.activation?.stage !== "attack") continue;
    const shot = forecastShot(moved, actor, coach, true);
    if (!shot) continue;
    if (shot.state.winner === unit.player) return command;
    const survivor = shot.state.units.find(({ id }) => id === unit.id);
    const spacing = coach.skill < aiTuning.thresholds.initiative ? 0 :
      movementDistance(actor, shot.target) / effectiveAttribute(moved, actor, "range");
    const score = exchangeValue(battle, moved, unit.player, coach) + shot.value +
      (survivor ? positionValue(shot.state, survivor, coach) - exposure(shot.state, survivor, coach, false) : 0) -
      path.length * aiTuning.position.movementCost + spacing * coach.skill * coach.position * aiTuning.position.spacing;
    shots.push({ command, score, survivor, state: shot.state });
  }
  if (shots.length) {
    shots.sort((a, b) => b.score - a.score);
    const finalists = shots.slice(0, aiTuning.replyFinalists);
    if (coach.skill < aiTuning.thresholds.projection) return finalists[0].command;
    for (const shot of finalists) {
      if (!shot.survivor) continue;
      shot.score += exposure(shot.state, shot.survivor, coach, false) - exposure(shot.state, shot.survivor, coach, true) +
        followUpValue(shot.state, unit, coach);
    }
    finalists.sort((a, b) => b.score - a.score);
    return finalists[0].command;
  }
  if (!paths.size || candidates.some(({ hasShot }) => hasShot)) return { type: "hold" };

  // Avoid walking into a known hazardous route without previewing the real movement.
  const command = approach(battle, unit, paths, coach);
  const projected = resolveAction(battle, command).state;
  return projected.winner === unit.player || projected.units.some(({ id }) => id === unit.id)
    ? command : { type: "hold" };
}

function chooseRetreat(battle: Battle, unit: Unit, coach: CoachEvaluation): Command {
  let best = positionValue(battle, unit, coach) - exposure(battle, unit, coach, true);
  let command: Command = { type: "pass" };
  for (const path of [...retreatPaths(battle, unit).values()].slice(0, aiTuning.movementCandidates.base)) {
    const to = path.at(-1)!;
    const retreat: Command = { type: "retreat", target: to };
    const projected = resolveAction(battle, retreat).state;
    if (projected.winner === unit.player) return retreat;
    const moved = projected.units.find((fighter) => fighter.id === unit.id);
    if (!moved || projected.winner) continue;
    const value = exchangeValue(battle, projected, unit.player, coach) +
      positionValue(projected, moved, coach) - exposure(projected, moved, coach, true);
    if (value > best) {
      best = value;
      command = retreat;
    }
  }
  return command;
}

function immediateWinner(battle: Battle, coach: CoachEvaluation) {
  if (battle.units.filter((unit) => unit.player !== battle.activeTeam).length !== 1) return undefined;
  return battle.units.find((unit) => {
    if (!isAvailable(battle, unit.id) || !attackTargets(battle, unit).length) return false;
    const selected = resolveAction(battle, { type: "select", unitId: unit.id }).state;
    const ready = selected.activation?.stage === "move" ? resolveAction(selected, { type: "hold" }).state : selected;
    return forecastShot(ready, unit, coach)?.state.winner === battle.activeTeam;
  });
}

export function playAITurn(initial: Battle, profile?: AICoachProfile): Resolution {
  return playTurn(initial, coachEvaluation(profile), false);
}

function playTurn(initial: Battle, coach: CoachEvaluation, playCards: boolean): Resolution {
  if (initial.phase !== "combat" || initial.winner) return { state: initial, events: [] };
  let state = initial;
  const events: ResolutionEvent[] = [];
  const apply = (command: Command) => {
    const before = state;
    const result = resolveAction(state, command);
    state = result.state;
    events.push(...result.events);
    return state !== before;
  };

  let cardsLeft = playCards ? aiTuning.cardPlaysPerTurn : 0;
  const activationBudget = initial.units.length + cardsLeft;
  for (let remaining = activationBudget; remaining >= 0 && !state.winner; remaining--) {
    const active = state.activation?.unitId;
    let finisher = active ? undefined : immediateWinner(state, coach)?.id;
    while (cardsLeft && !state.winner && !state.activation && !finisher && state.resources[state.activeTeam].actions) {
      const card = chooseCardPlay(state, coach);
      if (!card || !apply(card)) break;
      cardsLeft--;
      finisher = immediateWinner(state, coach)?.id;
    }
    if (state.winner || remaining === 0) break;
    const roster = state.units.filter((unit) => isAvailable(state, unit.id));
    const priorities = new Map(roster.map((unit) => [unit.id, initiativeValue(state, unit, coach)]));
    roster.sort((a, b) => Number(b.id === active) - Number(a.id === active) ||
      Number(b.id === finisher) - Number(a.id === finisher) ||
      priorities.get(b.id)! - priorities.get(a.id)! || a.y - b.y || a.x - b.x);
    const unit = roster[0];
    if (!unit) break;
    if (active !== unit.id && !apply({ type: "select", unitId: unit.id })) break;
    if (state.activation?.stage === "move" && !apply(chooseMovement(state, unit, coach))) apply({ type: "hold" });

    // Momentum can add at most one attack per direct KO. Pass closes a remaining
    // attack stage, then the optional Retreat can be played or passed separately.
    const stageLimit = state.units.length + 2;
    for (let step = 0; state.activation?.unitId === unit.id && !state.winner && step < stageLimit; step++) {
      const moved = state.units.find((fighter) => fighter.id === unit.id);
      if (!moved) break;
      const shot = state.activation.stage === "retreat" ? undefined : forecastShot(state, moved, coach);
      const command = state.activation.stage === "retreat" ? chooseRetreat(state, moved, coach)
        : shot ? { type: "attack", unitId: shot.target.id } as const : { type: "pass" } as const;
      if (!apply(command) && !apply({ type: "pass" })) break;
    }
    if (state.activation?.unitId === unit.id) {
      apply({ type: "pass" });
      if (state.activation) apply({ type: "pass" });
      if (state.activation && isAvailable(state, unit.id)) break;
    }
  }

  apply({ type: "end-turn" });
  return { state, events };
}

export function playAISetup(initial: Battle, chooseFirst?: () => Player, profile?: AICoachProfile): Resolution {
  if (initial.phase !== "setup") return { state: initial, events: [] };
  const coach = coachEvaluation(profile);
  let state = initial;
  for (let remaining = initial.resources[initial.activeTeam].hand.length; remaining > 0; remaining--) {
    const command = chooseCardPlay(state, coach);
    if (!command) break;
    const result = resolveAction(state, command);
    if (result.state === state) break;
    state = result.state;
  }
  return resolveAction(state, { type: "commit-setup" }, chooseFirst);
}

export function playAIMatchTurn(initial: Battle, profile?: AICoachProfile): Resolution {
  return playTurn(initial, coachEvaluation(profile), true);
}
