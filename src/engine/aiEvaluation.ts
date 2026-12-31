import { hasShield } from "./abilities";
import type { AICoachProfile } from "./aiCoach";
import { effectiveAttribute, fighterTraits } from "./auras";
import { attackTargets, canAttack } from "./combat";
import { movementDistance } from "./config";
import { movementPaths } from "./movement";
import { isAvailable } from "./resolve";
import { isEnsnared, isFrozen } from "./statuses";
import type { Battle, Player, Unit } from "./types";

export const aiTuning = {
  defaultIntelligence: 55,
  movementCandidates: { base: 12, extra: 12 },
  movementShots: { base: 2, extra: 2 },
  replyFinalists: 4,
  replyEnemies: 3,
  replyPositions: 6,
  followUpAllies: 2,
  cardPlaysPerTurn: 4,
  terrainCandidates: { base: 6, extra: 6 },
  win: 100_000,
  knockout: 26,
  shield: 2.5,
  freeze: 3,
  ensnare: 1,
  exposedTarget: 2,
  economy: {
    openingCost: 1.4, combatCost: 0.8, reserve: 0.45, reserveBelow: 2, openingDuplicate: 1.5,
    planningSkill: 0.5, reserveMinCost: 4, reserveDelay: 2.8, reserveHorizon: 3,
    rosterPressure: 2.5, aheadPressure: 2, sizeTarget: 3, survival: 6, openingInvestment: 0.6, openingFollowUp: 0.38,
  },
  thresholds: { projection: 0.5, initiative: 0.7 },
  position: { attackBonus: 0.4, rangeBonus: 0.25, cover: 1, spacing: 0.45, movementCost: 0.05 },
  risk: { replyDiscount: 0.55, low: 0.1, extra: 0.65 },
  followUp: { finish: 5, focus: 1.5, shot: 0.5, movingCandidates: 4, movingDiscount: 0.7 },
  initiative: { knockout: 8, threat: 0.5, excess: 0.14, shieldAssist: 4, shield: 0.5 },
  approach: { alternatives: 10, detour: 2, progress: 1.4, replyRisk: 1.0, hazard: 2 },
  cards: {
    deployment: { base: 2, attack: 0.55, defence: 0.08, range: 0.46, movement: 0.1, shield: 0.75,
      centre: 0.25, counter: 0.7, inspire: 0.6, enrageAttack: 0.2, distance: 0.08, risk: 0.35, lastAlly: 2, rallyDelay: 0.8 },
    boost: { setupFactor: 0.6, attack: 2, finisher: 2, expertFinisher: 3, readyHealth: 0.2, idleShield: 1.4 },
    freeze: { base: 0.45, extra: 0.45, redundant: 5, threatOfKO: 4, approachDiscount: 0.75 },
    terrain: { screen: 0.8, blockThreat: 0.65, expertBlockThreat: 0.4 },
  },
  style: {
    Aggressive: { offence: 1.12, protection: 0.87, position: 1 },
    Defensive: { offence: 0.91, protection: 1.18, position: 1 },
    Tactical: { offence: 1, protection: 1.04, position: 1.18 },
    Balanced: { offence: 1, protection: 1, position: 1 },
  },
} as const;

export function coachEvaluation(profile?: AICoachProfile) {
  return {
    skill: (profile?.tacticalIntelligence ?? aiTuning.defaultIntelligence) / 100,
    ...aiTuning.style[profile?.playingStyle ?? "Balanced"],
  };
}

export type CoachEvaluation = ReturnType<typeof coachEvaluation>;

export function exchangeValue(before: Battle, after: Battle, team: Player, coach: CoachEvaluation) {
  if (after.winner) return after.winner === team ? aiTuning.win : after.winner === "draw" ? -20 : -aiTuning.win;
  const survivors = new Map(after.units.map((fighter) => [fighter.id, fighter]));
  const hadCover = before.units.some((unit) => unit.abilities?.some(({ definition }) => definition.kind === "cover"));
  return before.units.reduce((score, fighter) => {
    const next = survivors.get(fighter.id);
    const loss = next ? fighter.defence - next.defence +
      (Number(hasShield(fighter)) - Number(hasShield(next))) * aiTuning.shield +
      (Number(isFrozen(next)) - Number(isFrozen(fighter))) * aiTuning.freeze +
      (Number(isEnsnared(next)) - Number(isEnsnared(fighter))) * aiTuning.ensnare +
      (!hadCover || !fighterTraits(before, fighter).protectedBy ? 0 :
        Number(!fighterTraits(after, next).protectedBy) * aiTuning.exposedTarget * coach.skill)
      : fighter.defence + aiTuning.knockout;
    return score + (fighter.player === team ? -coach.protection : coach.offence) * loss;
  }, 0);
}

export function directThreat(battle: Battle, unit: Unit) {
  return battle.units.reduce((total, enemy) => total + (canAttack(battle, enemy, unit)
    ? effectiveAttribute(battle, enemy, "attack") : 0), 0);
}

export function exposure(battle: Battle, unit: Unit, coach: CoachEvaluation, approach: boolean) {
  const enemies = battle.units.filter((enemy) => enemy.player !== unit.player && !isFrozen(enemy));
  const hits: number[] = [];
  for (const [index, enemy] of enemies.sort((a, b) => movementDistance(a, unit) - movementDistance(b, unit)).entries()) {
    if (canAttack(battle, enemy, unit)) {
      hits.push(effectiveAttribute(battle, enemy, "attack"));
      continue;
    }
    if (!approach || coach.skill < aiTuning.thresholds.projection || index >= aiTuning.replyEnemies) continue;
    const { attack, range, movement } = fighterTraits(battle, enemy).attributes;
    if (!attack || movementDistance(enemy, unit) > range + movement) continue;
    const closer = [...movementPaths(battle, enemy).values()].map((path) => path.at(-1)!)
      .filter((tile) => movementDistance(tile, unit) <= range)
      .sort((a, b) => movementDistance(a, unit) - movementDistance(b, unit));
    for (const tile of closer.slice(0, aiTuning.replyPositions)) {
      const moved = { ...enemy, ...tile };
      if (!canAttack(battle, moved, unit)) continue;
      hits.push(effectiveAttribute(battle, moved, "attack") * aiTuning.risk.replyDiscount);
      break;
    }
  }
  const { low, extra } = aiTuning.risk;
  const meaningful = hits.filter((power) => power > 0);
  const projected = meaningful.reduce((sum, power) => sum + power, 0);
  // Reply order is unknown. Discount the smallest plausible positive hit for Shield.
  const damage = hasShield(unit) && meaningful.length ? projected - Math.min(...meaningful) : projected;
  return damage * (1 + Number(damage >= unit.defence) * coach.skill) * coach.protection * (low + coach.skill * extra);
}

export function followUpValue(battle: Battle, actor: Unit, coach: CoachEvaluation, targetId?: string) {
  if (coach.skill < aiTuning.thresholds.projection || battle.winner) return 0;
  const focusTarget = targetId && battle.units.find(({ id }) => id === targetId);
  const anchor = focusTarget || actor;
  const allies = battle.units.filter((ally) => ally.id !== actor.id && isAvailable(battle, ally.id))
    .sort((a, b) => movementDistance(a, anchor) - movementDistance(b, anchor));
  let opportunity = 0;
  let focused = 0;
  let shieldHit = Infinity;
  const tuning = aiTuning.followUp;
  const focusing = focusTarget && focusTarget.player !== actor.player;
  for (const ally of allies.slice(0, aiTuning.followUpAllies)) {
    const attack = effectiveAttribute(battle, ally, "attack");
    const targets = attackTargets(battle, ally);
    for (const target of targets) {
      if (!attack || hasShield(target)) continue;
      opportunity = Math.max(opportunity, target.defence <= attack ? tuning.finish : tuning.shot);
    }
    if (!focusing || !attack) continue;
    let hit = targets.some(({ id }) => id === targetId) ? attack : 0;
    if (!hit && coach.skill >= aiTuning.thresholds.initiative) {
      const range = effectiveAttribute(battle, ally, "range");
      const routes = [...movementPaths(battle, ally).values()]
        .filter((path) => movementDistance(path.at(-1)!, focusTarget) <= range);
      for (const path of routes.slice(0, tuning.movingCandidates)) {
        const moved = { ...ally, ...path.at(-1)! };
        if (!canAttack(battle, moved, focusTarget)) continue;
        hit = effectiveAttribute(battle, moved, "attack") * tuning.movingDiscount;
        break;
      }
    }
    if (!hit) continue;
    focused += hit;
    shieldHit = Math.min(shieldHit, hit);
  }
  if (focusing && focused > 0) {
    const damage = focused - (hasShield(focusTarget) ? shieldHit : 0);
    if (damage > 0) opportunity = Math.max(opportunity, damage >= focusTarget.defence ? tuning.finish : tuning.focus);
  }
  return opportunity * coach.skill;
}

export function initiativeValue(battle: Battle, actor: Unit, coach: CoachEvaluation) {
  if (coach.skill < aiTuning.thresholds.initiative) return 0;
  const targets = attackTargets(battle, actor);
  const power = effectiveAttribute(battle, actor, "attack");
  const tuning = aiTuning.initiative;
  return Math.max(0, ...targets.map((target) => {
    if (!power) return 0;
    if (hasShield(target)) {
      const follow = battle.units.some((ally) => ally.id !== actor.id && isAvailable(battle, ally.id) &&
        canAttack(battle, ally, target) && effectiveAttribute(battle, ally, "attack") > power);
      return tuning.shield + Number(follow) * tuning.shieldAssist;
    }
    if (power < target.defence) return Math.min(power, target.defence);
    return target.defence + tuning.knockout + effectiveAttribute(battle, target, "attack") * tuning.threat -
      (power - target.defence) * tuning.excess;
  }));
}
