import { hasShield } from "./abilities";
import { aiTuning, directThreat, exchangeValue, type CoachEvaluation } from "./aiEvaluation";
import { effectiveAttribute, fighterTraits } from "./auras";
import { ACTIONS, cardAllowedInPhase, cardDefinition } from "./cardDefinitions";
import { cardTargets, openingView, planCard } from "./cards";
import { attackTargets, canAttack } from "./combat";
import { movementDistance, same } from "./config";
import { movementPaths } from "./movement";
import { isAvailable } from "./resolve";
import { isFrozen } from "./statuses";
import { footprintTiles } from "./terrain";
import type { Battle, CardInstance, Command, Position, Unit } from "./types";

type CardCommand = Extract<Command, { type: "play-card" }>;
type CardEffect = ReturnType<typeof cardDefinition>["effect"];
type Recruit = { instance: CardInstance; cost: number; value: number; cover: boolean };

function recruits(hand: CardInstance[], coach: CoachEvaluation): Recruit[] {
  return hand.flatMap((instance) => {
    const { effect, cost } = cardDefinition(instance);
    if (effect.type !== "deploy") return [];
    const { attack, defence, range, movement } = effect.attributes;
    const value = attack * 0.6 * coach.offence + defence * 0.16 * coach.protection +
      range * 0.4 * coach.position + movement * 0.15 +
      (effect.abilities?.length ?? 0) * 0.4;
    return [{ instance, cost, value, cover: !!effect.abilities?.some(a => a.kind === "cover") }];
  });
}

function reserveForRecruitment(battle: Battle, options: Recruit[], coach: CoachEvaluation) {
  const { activeTeam } = battle;
  const { actions, hand } = battle.resources[activeTeam];
  const tuning = aiTuning.economy;
  const budget = Math.min(ACTIONS.cap, actions + Math.ceil(coach.skill * tuning.reserveHorizon) * ACTIONS.income);
  // Extra Actions are only a forecast to ask whether a home tile would be legal
  // at the saved budget. No projected economy is sent to the resolver.
  const funded = { ...battle, resources: { ...battle.resources, [activeTeam]: { actions: budget, hand } } };
  const candidates = options.filter(({ cost, value }) => cost >= tuning.reserveMinCost && cost <= budget && value > cost);
  candidates.sort((a, b) => (b.value - b.cost) - (a.value - a.cost));
  return candidates.find(({ instance }) => cardTargets(funded, instance.id).length > 0);
}

function pressure(battle: Battle, unit: Unit, allies: Unit[]) {
  const { threatOfKO, approachDiscount } = aiTuning.cards.freeze;
  const power = effectiveAttribute(battle, unit, "attack");
  if (isFrozen(unit) || !power) return 0;
  const exposed = allies.filter((ally) => canAttack(battle, unit, ally));
  if (exposed.length) return power + Math.max(...exposed.map((ally) =>
    !hasShield(ally) && ally.defence <= power ? threatOfKO : 0));
  const distance = (tile: Position) => Math.min(...allies.map((ally) => movementDistance(tile, ally)));
  const reachable = [...movementPaths(battle, unit).values()].map((path) => path.at(-1)!);
  reachable.sort((a, b) => distance(a) - distance(b));
  return reachable.slice(0, aiTuning.replyPositions).some((tile) =>
    allies.some((ally) => canAttack(battle, { ...unit, ...tile }, ally))) ? power * approachDiscount : 0;
}

function firingValue(battle: Battle, team: Battle["activeTeam"]) {
  let friendly = 0;
  let hostile = 0;
  for (const actor of battle.units) {
    const power = effectiveAttribute(battle, actor, "attack");
    if (!power) continue;
    const potential = Math.max(0, ...attackTargets(battle, actor).map((target) => hasShield(target) ? 0.5
      : Math.min(power, target.defence) + Number(power >= target.defence) * 4));
    if (actor.player === team) friendly += potential;
    else hostile += potential;
  }
  return { friendly, hostile };
}

function terrainValue(before: Battle, after: Battle, tiles: Position[], effect: CardEffect,
  allies: Unit[], enemies: Unit[], coach: CoachEvaluation, lanes: ReturnType<typeof firingValue>) {
  const terrain = effect.type === "terrain" ? effect.definition.effect : undefined;
  const { screen, blockThreat, expertBlockThreat } = aiTuning.cards.terrain;
  if (terrain?.type === "entry-damage") {
    const near = (unit: Unit) => tiles.some((tile) => movementDistance(unit, tile) <= 1);
    return (enemies.filter(near).length - allies.filter(near).length) * terrain.amount * coach.position;
  }
  if (terrain?.type === "occupancy-bonus" || terrain?.type === "movement-start-bonus") {
    return Math.max(0, ...allies.map((ally) => {
      const reachable = movementPaths(after, ally);
      return [...reachable.values()].some((path) => tiles.some((tile) => same(tile, path.at(-1)!)))
        ? terrain.amount * coach.position : 0;
    }));
  }
  if (before.phase === "setup") {
    // The other formation is private. Consider only open lanes in front of our own formation.
    const home = before.activeTeam === "blue" ? before.height - 1 : 0;
    if (tiles.some((tile) => tile.y === home) || allies.length < 2) return 0;
    const screened = allies.filter((ally) => tiles.some((tile) => tile.x === ally.x)).length;
    return screened * coach.protection * screen;
  }
  const next = firingValue(after, before.activeTeam);
  return (lanes.hostile - next.hostile) * coach.protection * (blockThreat + coach.skill * expertBlockThreat) +
    (next.friendly - lanes.friendly) * coach.offence;
}

export function chooseCardPlay(battle: Battle, coach: CoachEvaluation): CardCommand | undefined {
  const team = battle.activeTeam;
  const visible = openingView(battle, team);
  const { hand, actions } = visible.resources[team];
  const opening = visible.phase === "setup";
  const allies = visible.units.filter((unit) => unit.player === team);
  const enemies = visible.units.filter((unit) => unit.player !== team);
  const mustDeploy = opening && !allies.length;
  const { economy, cards, thresholds } = aiTuning;
  const investments = recruits(hand, coach);
  const reserve = !opening && coach.skill >= economy.planningSkill &&
    allies.length <= Math.max(economy.sizeTarget, enemies.length) ? reserveForRecruitment(visible, investments, coach) : undefined;
  const threatCache = new Map<string, number>();
  const directThreats = new Map<string, number>();
  const incoming = (unit: Unit) => {
    if (!directThreats.has(unit.id)) directThreats.set(unit.id, directThreat(visible, unit));
    return directThreats.get(unit.id)!;
  };
  const lastAllyThreatened = !opening && allies.length === 1 && !hasShield(allies[0]) && incoming(allies[0]) >= allies[0].defence;
  const seen = new Set<string>();
  let lanes: ReturnType<typeof firingValue> | undefined;
  let best: { command: CardCommand; score: number } | undefined;

  for (const instance of hand) {
    const definition = cardDefinition(instance);
    if (definition.cost > actions || !cardAllowedInPhase(definition, visible.phase) || seen.has(definition.id)) continue;
    // Novices compare a short list of affordable opening plays. Once a
    // choice is made the next pass considers the remaining hand afresh.
    if (opening && best &&
        seen.size >= 1 + Math.floor(coach.skill * 6) && coach.skill < .5) break;
    const { effect, cost } = definition;
    const isDeploy = effect.type === "deploy";
    if (mustDeploy && !isDeploy) continue;
    seen.add(definition.id);
    // An opening guard can shelter an affordable second recruit. Two guards
    // cannot shelter each other. Subsequent plays use the actual formation.
    const futureCover = mustDeploy && isDeploy && effect.abilities?.some(a => a.kind === "cover") &&
      investments.some(other => !other.cover && other.cost + cost <= actions);
    const isTerrain = effect.type === "barricade" || effect.type === "terrain";
    const targets = cardTargets(battle, instance.id);
    const tilesAt = (target: Position) => effect.type === "terrain" ? footprintTiles(effect.definition.footprint, target) : [target];
    if (isTerrain) {
      // Rank footprints near the active formation or a contested firing lane first.
      const focus = enemies.length ? [...allies, ...enemies] : allies;
      const score = (target: Position) => tilesAt(target).reduce((value, tile) => {
        const nearest = Math.min(...focus.map((unit) => movementDistance(unit, tile)));
        const next = Math.min(...allies.map((unit) => movementDistance(unit, tile)));
        const foe = Math.min(...enemies.map((unit) => movementDistance(unit, tile)));
        return value + (Number(next > 0 && foe > 0) / (1 + nearest)) +
          (enemies.length ? 1 / (1 + Math.abs(next - foe) + nearest) : 0);
      }, 0);
      const ranks = targets.map((target) => ({ target, score: score(target) }));
      ranks.sort((a, b) => b.score - a.score);
      targets.splice(0, targets.length, ...ranks.slice(0, aiTuning.terrainCandidates.base +
        Math.round(coach.skill * aiTuning.terrainCandidates.extra)).map(({ target }) => target));
    }
    const price = cost * (opening ? economy.openingCost : economy.combatCost +
      coach.skill * economy.reserve * Number(actions - cost < economy.reserveBelow));
    const delay = reserve && reserve.instance.id !== instance.id ? Math.max(0, reserve.cost - actions + cost) -
      Math.max(0, reserve.cost - actions) : 0;
    for (const target of targets) {
      const occupant = visible.units.find((unit) => same(unit, target));
      const command: CardCommand = { type: "play-card", cardId: instance.id, target };
      const plan = planCard(battle, command);
      if (!plan || (!plan.ready && !plan.rallyTargets.length)) continue;
      const alternatives = plan.ready ? [{ command, plan }] : plan.rallyTargets.flatMap((ally) => {
        const aimed = { ...command, rallyTargetId: ally.id };
        const preview = planCard(battle, aimed);
        return preview?.ready ? [{ command: aimed, plan: preview }] : [];
      });
      for (const play of alternatives) {
        const after = play.plan.state;
        if (after.winner === team) return play.command;
        if (after.winner) continue;
        let value = exchangeValue(visible, after, team, coach);
        let urgent = false;
        if (isDeploy && play.plan.unit) {
          const unit = after.units.find(({ id }) => id === play.plan.unit!.id) ?? play.plan.unit;
          const { attributes: { attack, range, movement }, protectedBy } = fighterTraits(after, unit);
          const centre = Math.abs(unit.x - (visible.width - 1) / 2);
          const protectedAllies = allies.filter((ally) => fighterTraits(after, ally).protectedBy?.id === unit.id).length;
          const proximity = Math.min(visible.height, ...enemies.map((enemy) => movementDistance(unit, enemy)));
          const abilities = effect.abilities ?? [];
          const readiness = !opening && isAvailable(after, unit.id) ? attackTargets(after, unit).length : 0;
          const repeats = opening ? allies.filter((ally) => ally.kind === unit.kind).length : 0;
          const saveRally = mustDeploy && abilities.some((ability) => ability.kind === "rally" &&
            ability.targeting.mode === "manual" && ability.targeting.condition !== "damaged") &&
            hand.some((other) => other.id !== instance.id && cardDefinition(other).effect.type === "deploy" &&
              cost + cardDefinition(other).cost <= actions);
          const inspiredAttack = allies.reduce((gain, ally) => gain +
            effectiveAttribute(after, after.units.find(({ id }) => id === ally.id) ?? ally, "attack") -
            effectiveAttribute(visible, ally, "attack"), 0);
          const weights = cards.deployment;
          const cover = protectedAllies + Number(!!futureCover) + Number(!!protectedBy);
          // Value durability once for a working screen and discount potential
          // Enrage damage because the recruit must survive a hit to earn it.
          const enrage = abilities.find(a => a.kind === "enrage");
          const bonus = enrage?.modifier.type === "attribute" && enrage.modifier.attribute === "attack"
            ? enrage.modifier.amount : 0;
          value += weights.base + attack * weights.attack * coach.offence + unit.defence * weights.defence * coach.protection +
            range * weights.range * coach.position + movement * weights.movement + (hasShield(unit) ? weights.shield : 0) -
            centre * weights.centre + cover * coach.skill * coach.protection +
            (protectedAllies || futureCover ? unit.defence * weights.defence * coach.skill * coach.protection : 0) +
            bonus * weights.enrageAttack * coach.skill * coach.offence +
            Number(abilities.some(({ kind }) => kind === "counter")) * weights.counter +
            readiness * coach.offence + inspiredAttack * coach.skill * weights.inspire -
            repeats * economy.openingDuplicate - Number(saveRally) * (weights.rallyDelay + coach.skill) -
            (opening ? 0 : proximity * weights.distance);
          if (opening && definition.category === "Player") {
            // Reward a durable anchor, protection and the full five-Action
            // Elite investment. Do not consult the unrevealed opponent plan.
            if (unit.defence >= 16) value += .4;
            if (coach.skill >= .7 && range >= 4) value += .45;
            // Split vulnerable shooters across lanes rather than stacking the
            // entire opening on a single unobstructed centre line.
            if (visible.height === 7 && unit.defence <= 10 && !hasShield(unit) && coach.skill >= .5)
              value += Math.min(2, centre) * .42;
            if (hasShield(unit)) value += .6;
            if (cost === ACTIONS.starting) value += 1.35;
            if (abilities.some(a => a.kind === "inspire")) value += .55;
          }
          if (!opening) value -= directThreat(after, unit) * coach.skill * coach.protection * weights.risk;
          value += Number(!opening && allies.length === 1) * weights.lastAlly;
          if (opening && coach.skill >= thresholds.initiative) {
            const investment = investments.find(({ instance: copy }) => copy.id === instance.id);
            const companion = Math.max(0, ...investments.filter((other) =>
              other.instance.id !== instance.id && other.cost + cost <= actions).map((other) => other.value));
            value += coach.skill * ((investment?.value ?? 0) * economy.openingInvestment + companion * economy.openingFollowUp);
          } else if (!opening) {
            const crowded = Math.max(0, allies.length - economy.sizeTarget + 1);
            value -= crowded * economy.rosterPressure + Number(crowded > 0 && allies.length > enemies.length) *
              economy.aheadPressure * coach.skill;
            if (reserve?.instance.id === instance.id) value += coach.skill;
            urgent = lastAllyThreatened;
          }
        } else if (isTerrain) {
          lanes ??= opening ? { friendly: 0, hostile: 0 } : firingValue(visible, team);
          value += terrainValue(visible, after, tilesAt(target), effect, allies, enemies, coach, lanes);
          urgent = lastAllyThreatened && directThreat(after, allies[0]) < allies[0].defence;
        } else if (effect.type === "hostile-status" && occupant) {
          if (isFrozen(occupant)) continue;
          if (!threatCache.has(occupant.id)) threatCache.set(occupant.id, pressure(visible, occupant, allies));
          const danger = threatCache.get(occupant.id)!;
          if (!danger) continue;
          value += danger * (cards.freeze.base + coach.skill * cards.freeze.extra) * coach.protection;
          urgent = lastAllyThreatened && directThreat(after, allies[0]) < allies[0].defence;
          // Freezing is less useful when the team already has an obvious finishing shot.
          if (coach.skill >= thresholds.initiative && !hasShield(occupant) && allies.some((ally) => isAvailable(visible, ally.id) &&
            canAttack(visible, ally, occupant) && effectiveAttribute(visible, ally, "attack") >= occupant.defence)) value -= cards.freeze.redundant;
        } else if (occupant) {
          const upgraded = after.units.find(({ id }) => id === occupant.id)!;
          const power = effectiveAttribute(after, upgraded, "attack");
          const attackGain = power - effectiveAttribute(visible, occupant, "attack");
          const finishingShot = !opening && attackGain > 0 && isAvailable(after, upgraded.id) &&
            attackTargets(after, upgraded).some((enemy) => !hasShield(enemy) && enemy.defence <= power && enemy.defence > power - attackGain);
          const threatened = !opening && !hasShield(occupant) && incoming(occupant) >= occupant.defence;
          const safer = threatened && (upgraded.defence > incoming(occupant) || hasShield(upgraded));
          urgent = finishingShot || safer;
          value += attackGain * coach.offence * (opening ? 1 : cards.boost.attack) +
            Number(finishingShot) * (cards.boost.finisher + coach.skill * cards.boost.expertFinisher) +
            Number(safer) * economy.survival * coach.protection;
          if (effect.type === "friendly-effect" && effect.payload.type === "status" &&
            !opening && !incoming(occupant)) value -= cards.boost.idleShield;
          if (!opening && upgraded.defence > occupant.defence && isAvailable(after, upgraded.id)) value += cards.boost.readyHealth;
          if (opening) value *= cards.boost.setupFactor;
        }
        const score = value - price - (urgent ? 0 : delay * economy.reserveDelay * coach.skill);
        if ((mustDeploy || score > 0) && (!best || score > best.score)) best = { command: play.command, score };
      }
    }
  }
  return best?.command;
}
