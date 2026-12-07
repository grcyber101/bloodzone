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
  supportPlays: 3,
  terrainCandidates: { base: 6, extra: 6 },
  win: 100_000,
  knockout: 26,
  shield: 2.5,
  freeze: 3,
  ensnare: 1,
  exposedTarget: 2,
  economy: { openingCost: 1.4, combatCost: 0.8, reserve: 0.45, reserveBelow: 2, deployTarget: 3, openingDuplicate: 1.5 },
  thresholds: { projection: 0.5, initiative: 0.7 },
  position: { attackBonus: 0.4, rangeBonus: 0.25, cover: 1, spacing: 0.45, movementCost: 0.05 },
  risk: { replyDiscount: 0.55, shieldDiscount: 4, low: 0.1, extra: 0.65 },
  followUp: { finish: 4, focus: 1.5, shot: 0.5 },
  cards: {
    deployment: { base: 2, attack: 0.55, defence: 0.08, range: 0.46, movement: 0.1, shield: 0.75,
      centre: 0.25, counter: 0.7, inspire: 0.6, distance: 0.08, risk: 0.35, lastAlly: 2, rallyDelay: 0.8 },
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
  let projected = 0;
  for (const [index, enemy] of enemies.sort((a, b) => movementDistance(a, unit) - movementDistance(b, unit)).entries()) {
    if (canAttack(battle, enemy, unit)) {
      projected += effectiveAttribute(battle, enemy, "attack");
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
      projected += effectiveAttribute(battle, moved, "attack") * aiTuning.risk.replyDiscount;
      break;
    }
  }
  const { shieldDiscount, low, extra } = aiTuning.risk;
  const damage = hasShield(unit) && projected > 0 ? Math.max(1, projected - shieldDiscount) : projected;
  return damage * (1 + Number(damage >= unit.defence) * coach.skill) * coach.protection * (low + coach.skill * extra);
}

export function followUpValue(battle: Battle, actor: Unit, coach: CoachEvaluation, targetId?: string) {
  if (coach.skill < aiTuning.thresholds.projection || battle.winner) return 0;
  const allies = battle.units.filter((ally) => ally.id !== actor.id && isAvailable(battle, ally.id))
    .sort((a, b) => movementDistance(a, actor) - movementDistance(b, actor));
  let opportunity = 0;
  for (const ally of allies.slice(0, aiTuning.followUpAllies)) {
    const attack = effectiveAttribute(battle, ally, "attack");
    for (const target of attackTargets(battle, ally)) {
      if (!attack || hasShield(target)) continue;
      const { finish, focus, shot } = aiTuning.followUp;
      const value = target.defence <= attack ? finish : target.id === targetId ? focus : shot;
      opportunity = Math.max(opportunity, value * coach.skill);
    }
  }
  return opportunity;
}
