import { eligibleFighters, hasShield, isAura, validAbilityDefinition, type AbilityDefinition, type EffectPayload, type Targeting } from "./abilities";
import { activeAbilities, fighterTraits } from "./auras";
import { coordinate, UNIT_DEFINITIONS } from "./config";
import { applyTemporaryStatus, statusName, type StatusChange } from "./statuses";
import type { Battle, MatchWinner, Position, ResolutionEvent, Unit } from "./types";

type TriggerName = NonNullable<ResolutionEvent["trigger"]>;
type EffectTarget = { targetId: string; trigger?: TriggerName };
type DamageCause =
  | { kind: "direct-attack" | "ability"; source: Readonly<Unit> }
  | { kind: "environment"; source: Readonly<Position & { id: string; name: string }> };
export type DamageEffect = EffectTarget & DamageCause & { amount: number };
type AppliedEffect = DamageEffect | (EffectTarget & {
  kind: "effect";
  source: Readonly<Pick<Unit, "id" | "player" | "x" | "y">>;
  payload: Exclude<EffectPayload, { type: "damage" }>;
});
export type Trigger = {
  source: Readonly<Unit>;
  trigger: TriggerName;
  targeting: Targeting;
  effect: EffectPayload;
  selectedId?: string;
  attackerId?: string;
  attackTargetId?: string;
};

export type DamageResult = DamageCause & {
  targetId: string;
  attempted: number;
  actual: number;
  absorbed: number;
  knockout: boolean;
  targetBefore: Readonly<Unit>;
  sourceAbilities: readonly AbilityDefinition[];
  targetAbilities: readonly AbilityDefinition[];
};

type Wave = { snapshot: Battle; damage: DamageResult[]; state: Battle; events: ResolutionEvent[]; next: Trigger[] };
export type EffectRequest = AppliedEffect | Trigger;
const waveLimit = 64;
const effectLimit = 4096;
const triggerName = { rally: "Rally", aftershock: "Aftershock", counter: "Counter", ensnare: "Ensnare" };

function targets(battle: Battle, request: Trigger): string[] {
  const { targeting, source } = request;
  if ("target" in targeting) {
    const id = targeting.target === "self" ? source.id
      : targeting.target === "attacker" ? request.attackerId : request.attackTargetId;
    return id ? [id] : [];
  }
  const eligible = eligibleFighters(battle.units, source, targeting);
  if (targeting.mode === "manual") return eligible.filter((unit) => unit.id === request.selectedId).map((unit) => unit.id);
  return (targeting.all ? eligible : eligible.slice(0, 1)).map((unit) => unit.id);
}

function bindTargets(snapshot: Battle, request: EffectRequest): AppliedEffect[] {
  if ("kind" in request) return [request];
  return targets(snapshot, request).map((targetId) => {
    const { source, trigger, effect } = request;
    return effect.type === "damage"
      ? { kind: "ability", amount: effect.amount, source, trigger, targetId }
      : { kind: "effect", payload: effect, source, trigger, targetId };
  });
}

function validAmount(amount: number) {
  return Number.isSafeInteger(amount) && amount >= 0;
}

function updateFighter(battle: Battle, unit: Unit, effect: AppliedEffect): {
  unit: Unit; feedback?: string; damage?: DamageResult; status?: StatusChange;
} {
  if (effect.kind !== "effect") {
    if (!validAmount(effect.amount)) throw new ResolutionFailure("Invalid damage amount.");
    const absorbed = effect.amount > 0 && hasShield(unit) ? effect.amount : 0;
    const actual = Math.min(effect.amount - absorbed, unit.defence);
    const updated = { ...unit, defence: unit.defence - actual };
    if (absorbed) updated.statuses = unit.statuses?.filter((status) => status.kind !== "shield");
    const cause: DamageCause = effect.kind === "environment"
      ? { kind: effect.kind, source: { ...effect.source } }
      : { kind: effect.kind, source: { ...effect.source } };
    return {
      unit: updated, feedback: absorbed ? "SHIELD USED" : undefined,
      damage: {
        ...cause, targetId: unit.id, targetBefore: { ...unit },
        attempted: effect.amount, actual, absorbed, knockout: updated.defence === 0,
        sourceAbilities: effect.kind === "environment" ? [] : activeAbilities(battle, effect.source),
        targetAbilities: activeAbilities(battle, unit),
      },
    };
  }
  const payload = effect.payload;
  if (payload.type === "heal") {
    if (!validAmount(payload.amount)) throw new ResolutionFailure("Invalid healing amount.");
    const defence = Math.min(unit.maxDefence, unit.defence + payload.amount);
    return { unit: { ...unit, defence }, feedback: "+" + (defence - unit.defence) + " DEF" };
  }
  if (payload.type === "boost") {
    const attack = unit.attack + payload.amount;
    if (!validAmount(payload.amount) || !validAmount(attack)) throw new ResolutionFailure("Invalid Attack increase.");
    return { unit: { ...unit, attack }, feedback: "+" + payload.amount + " ATK" };
  }
  if (payload.type === "status" && payload.status !== "shield") {
    if (payload.status !== "freeze" && payload.status !== "ensnared") throw new ResolutionFailure("Unsupported status.");
    const applied = applyTemporaryStatus(battle, unit, payload.status);
    const refresh = applied.status.change === "refreshed" ? " REFRESHED" : "";
    return { ...applied, feedback: statusName[payload.status].toUpperCase() + refresh };
  }
  if (payload.type === "status" || (payload.type === "grant" && payload.ability.kind === "shield")) {
    return { unit: hasShield(unit) ? unit : { ...unit, statuses: [...unit.statuses ?? [], { kind: "shield" }] }, feedback: "SHIELD" };
  }
  if (payload.type !== "grant" || (!isAura(payload.ability) &&
      !["rally", "aftershock", "enrage", "counter", "charge", "momentum", "retreat", "ensnare"].includes(payload.ability.kind)))
    throw new ResolutionFailure("Unsupported ability grant.");
  if (!validAbilityDefinition(payload.ability)) throw new ResolutionFailure("Invalid ability definition.");
  return {
    unit: { ...unit, abilities: [...unit.abilities ?? [], { origin: "granted", sourceId: effect.source.id, definition: payload.ability }] },
    feedback: payload.ability.kind.toUpperCase(),
  };
}

function resolveWave(snapshot: Battle, effects: readonly AppliedEffect[]): Wave {
  const working = new Map(snapshot.units.map((unit) => [unit.id, unit]));
  const damage: DamageResult[] = [];
  const events: ResolutionEvent[] = [];
  const defeated: Unit[] = [];
  const board = (): Battle => ({
    ...snapshot, units: snapshot.units.map((unit) => working.get(unit.id)!).filter((unit) => unit.defence > 0),
    activation: snapshot.activation && !working.get(snapshot.activation.unitId)?.defence ? null : snapshot.activation,
  });

  for (const effect of effects) {
    const target = working.get(effect.targetId);
    if (!target?.defence) continue;
    const changed = updateFighter(snapshot, target, effect);
    working.set(target.id, changed.unit);
    const hit = changed.damage;
    if (hit) damage.push(hit);
    if (hit?.knockout) defeated.push(changed.unit);
    const label = effect.trigger ? triggerName[effect.trigger] + " · " : effect.kind === "environment" ? effect.source.name + " · " : "";
    const enraged = fighterTraits(snapshot, changed.unit).enraged;
    const enrage = changed.unit.defence > 0 && fighterTraits(snapshot, target).enraged !== enraged
      ? (enraged ? "ENRAGE ON" : "ENRAGE OFF") : undefined;
    const feedback = [changed.feedback, enrage].filter(Boolean).join(" · ") || undefined;
    const impact = hit ? (hit.absorbed ? " absorbs " + hit.absorbed + " damage with Shield." : " takes " + hit.attempted + " damage.")
      : " · " + changed.feedback;
    events.push({
      kind: hit ? "damage" : "ability", message: label + coordinate(target) + impact + (enrage ? " " + enrage + "." : ""),
      state: board(), trigger: effect.trigger, feedback, damage: hit,
      ...(changed.status && { status: changed.status }),
      pendingKnockouts: defeated.slice(),
      actions: [{ unitId: effect.source.id, from: effect.source, to: target, amount: hit?.actual }],
    });
  }

  const state = board();
  const next: Trigger[] = [];
  for (const hit of damage) {
    const survivor = working.get(hit.targetId);
    if (hit.knockout) {
      for (const ability of hit.targetAbilities) {
        if (ability.kind === "aftershock") next.push({
          source: hit.targetBefore, trigger: "aftershock", targeting: ability.targeting,
          effect: ability.effect, attackerId: hit.source.id, attackTargetId: hit.targetId,
        });
      }
    } else if (hit.kind === "direct-attack" && hit.attempted > 0 && survivor?.defence) {
      if (hit.sourceAbilities.some((ability) => ability.kind === "ensnare")) next.push({
        source: hit.source, trigger: "ensnare", targeting: { mode: "automatic", target: "attack-target" },
        effect: { type: "status", status: "ensnared" }, attackTargetId: hit.targetId,
      });
      for (const ability of activeAbilities(snapshot, survivor)) {
        if (ability.kind === "counter") next.push({
          source: survivor, trigger: "counter", targeting: { mode: "automatic", target: "attacker" },
          effect: { type: "damage", amount: ability.damage }, attackerId: hit.source.id,
        });
      }
    }
  }
  const lethal = damage.filter((hit) => hit.knockout);
  if (lethal.length) events.push({
    kind: "knockout", state, damage: lethal[0], knockouts: defeated,
    message: lethal.map(({ targetBefore }) => UNIT_DEFINITIONS[targetBefore.kind].name + " knocked out.").join(" "),
    actions: lethal.map(({ source, targetBefore }) => ({ unitId: source.id, from: source, to: targetBefore })),
  });
  return { snapshot, state, damage, events, next };
}

export function finishCombat(battle: Battle): Battle {
  const cyan = battle.units.some((unit) => unit.player === "blue");
  const magenta = battle.units.some((unit) => unit.player === "red");
  if (cyan && magenta) return battle;
  const winner: MatchWinner = cyan ? "blue" : magenta ? "red" : "draw";
  return { ...battle, phase: "complete", winner, activation: null };
}

class ResolutionFailure extends Error {}

export function resolveEffects(
  initial: Battle,
  initiatingEffects: readonly EffectRequest[],
  nextWave?: (resolved: Wave) => readonly EffectRequest[],
): { state: Battle; waves: Wave[]; events: ResolutionEvent[]; error?: string } {
  const waves: Wave[] = [];
  const events: ResolutionEvent[] = [];
  if (initial.phase === "complete" || !initiatingEffects.length) return { state: initial, waves, events };
  let state = initial;
  let queued = initiatingEffects;
  let effectCount = 0;

  try {
    while (queued.length) {
      if (waves.length >= waveLimit || queued.length > effectLimit)
        throw new ResolutionFailure("Effect resolution exceeded its safety limit.");
      const effects = queued.flatMap((request) => bindTargets(state, request));
      effectCount += effects.length;
      if (effectCount > effectLimit) throw new ResolutionFailure("Effect resolution exceeded its safety limit.");
      const wave = resolveWave(state, effects);
      waves.push(wave);
      events.push(...wave.events);
      state = wave.state;
      queued = [...wave.next, ...nextWave?.(wave) ?? []];
    }
    if (state.phase === "combat") state = finishCombat(state);
    if (events.length) events[events.length - 1] = { ...events[events.length - 1], state };
    return { state, waves, events };
  } catch (error) {
    if (!(error instanceof ResolutionFailure)) throw error;
    return { state: initial, waves: [], events: [], error: error.message };
  }
}
