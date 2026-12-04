import { movementDistance } from "./config";
import { limitMovement, statusName, type FighterStatus } from "./statuses";
import type { Unit } from "./types";

type NumericAttribute = "movement" | "range" | "attack";
type AbilityKind =
  | "rally" | "aftershock" | "shield" | "enrage" | "counter" | "charge"
  | "momentum" | "retreat" | "freeze" | "ensnare" | "inspire" | "fear" | "cover";

export type AutomaticTargeting =
  | { mode: "automatic"; target: "self" | "attacker" | "attack-target" }
  | { mode: "automatic"; eligible: "friendly" | "enemy"; condition?: "adjacent" | "damaged"; all?: true; excludeSelf?: true };
type ManualTargeting = { mode: "manual"; eligible: "friendly"; condition?: "adjacent" | "damaged"; excludeSelf?: true };
export type Targeting = AutomaticTargeting | ManualTargeting;

type AuraModifier =
  | { type: "attribute"; attribute: NumericAttribute; amount: number }
  | { type: "grant"; ability: NonAuraAbility }
  | { type: "suppress"; ability: Exclude<AbilityKind, "inspire" | "fear" | "cover"> };

type ConditionalBonus =
  | { type: "attribute"; attribute: NumericAttribute; amount: number }
  | { type: "grant"; ability: CounterAbility | AftershockAbility | RallyAbility };

export type EffectPayload =
  | { type: "damage"; amount: number }
  | { type: "heal"; amount: number }
  | { type: "status"; status: FighterStatus["kind"] }
  | { type: "grant"; ability: AbilityDefinition };

type TriggeredEffect<Targeting> = { targeting: Targeting; effect: EffectPayload };
type RallyAbility = { kind: "rally"; trigger: "played-from-hand" } & TriggeredEffect<AutomaticTargeting | ManualTargeting>;
type AftershockAbility = { kind: "aftershock"; trigger: "knocked-out" } & TriggeredEffect<AutomaticTargeting>;
type CounterAbility = { kind: "counter"; trigger: "survived-positive-attack"; damage: number };

type NonAuraAbility =
  | RallyAbility
  | AftershockAbility
  | CounterAbility
  | { kind: "ensnare"; trigger: "positive-attack" }
  | { kind: "enrage"; condition: "below-maximum-defence"; modifier: ConditionalBonus }
  | { kind: "charge"; activation: "deployment-turn-attack" }
  | { kind: "momentum"; activation: "extra-attack-on-direct-knockout" }
  | { kind: "retreat"; activation: "post-attack-move"; movement: number };

export type AbilityDefinition =
  | NonAuraAbility
  | { kind: "inspire" | "fear"; aura: AuraModifier }
  | { kind: "cover"; aura: "protect-adjacent-allies-from-direct-attacks" }
  | { kind: "shield"; status: "shield" }
  | { kind: "freeze"; status: "freeze" };

export type FighterAbility = { definition: AbilityDefinition } & (
  | { origin: "innate" }
  | { origin: "granted"; sourceId: string }
);

export function hasShield(unit: Readonly<Unit>): boolean {
  return unit.statuses?.some((status) => status.kind === "shield") ?? false;
}

export function isEnraged(unit: Readonly<Unit>): boolean {
  return unit.defence > 0 && unit.defence < unit.maxDefence &&
    (unit.abilities?.some(({ definition }) => definition.kind === "enrage") ?? false);
}

export function activeAbilities(unit: Readonly<Unit>): AbilityDefinition[] {
  const definitions = unit.abilities?.map(({ definition }) => definition) ?? [];
  if (isEnraged(unit)) {
    return definitions.flatMap((definition) => definition.kind === "enrage" && definition.modifier.type === "grant"
      ? [definition, definition.modifier.ability] : [definition]);
  }
  return definitions;
}

export function effectiveAttribute(unit: Readonly<Unit>, attribute: NumericAttribute): number {
  let value = unit[attribute];
  if (isEnraged(unit)) {
    for (const { definition } of unit.abilities ?? []) {
      if (definition.kind === "enrage" && definition.modifier.type === "attribute" && definition.modifier.attribute === attribute)
        value += definition.modifier.amount;
    }
  }
  return Math.max(attribute === "range" ? 1 : 0, attribute === "movement" ? limitMovement(unit, value) : value);
}

export function eligibleFighters(units: readonly Unit[], source: Readonly<Unit>, targeting: Extract<Targeting, { eligible: string }>) {
  return units.filter((unit) =>
    (unit.player === source.player) === (targeting.eligible === "friendly") &&
    (!targeting.excludeSelf || unit.id !== source.id) &&
    (targeting.condition !== "adjacent" || movementDistance(unit, source) === 1) &&
    (targeting.condition !== "damaged" || unit.defence < unit.maxDefence),
  ).sort((a, b) => a.y - b.y || a.x - b.x);
}

export function abilityDescription(ability: AbilityDefinition): string {
  switch (ability.kind) {
    case "shield": return "Shield · Absorbs one hit";
    case "charge": return "Charge · May attack on deployment";
    case "momentum": return "Momentum · Attack again after a direct KO";
    case "retreat": return `Retreat ${ability.movement} · May move after attacking`;
    case "ensnare": return "Ensnare · Hits cap enemy movement at 1";
    case "counter": return `Counter ${ability.damage} · On surviving a hit`;
    case "enrage": return ability.modifier.type === "attribute"
      ? `Enrage · ${ability.modifier.attribute.toUpperCase()} +${ability.modifier.amount} while hurt`
      : `Enrage · Grants ${ability.modifier.ability.kind} while hurt`;
    case "rally":
    case "aftershock": {
      const name = ability.kind === "rally" ? "Rally" : "Aftershock";
      const effect = ability.effect;
      const targeting = ability.targeting;
      const many = "all" in targeting && !!targeting.all;
      const whom = "eligible" in targeting && targeting.eligible === "friendly" ? (many ? "allies" : "an ally") : (many ? "enemies" : "an enemy");
      const target = "eligible" in targeting
        ? (targeting.condition === "adjacent" ? ` adjacent ${many ? whom : whom.replace("an ", "")}`
          : targeting.excludeSelf && targeting.eligible === "friendly" && !many ? " another ally" : ` ${whom}`) : "";
      if (effect.type === "damage") return `${name} · ${effect.amount} damage to${target || " target"}`;
      if (effect.type === "heal") return `${name} · Heal${target} +${effect.amount}`;
      if (effect.type === "status") return `${name} · ${effect.status === "shield" ? "Shield" : statusName[effect.status]}${target}`;
      return `${name} · Grant ${effect.ability.kind}${target}`;
    }
    default: return ability.kind;
  }
}
