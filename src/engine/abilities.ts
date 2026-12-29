import { movementDistance } from "./config";
import { statusName, type FighterStatus } from "./statuses";
import type { Unit } from "./types";

export type NumericAttribute = "movement" | "range" | "attack";
export type AuraKind = "inspire" | "fear" | "cover";

export type AutomaticTargeting =
  | { mode: "automatic"; target: "self" | "attacker" | "attack-target" }
  | { mode: "automatic"; eligible: "friendly" | "enemy"; condition?: "adjacent" | "damaged"; all?: true; excludeSelf?: true };
type ManualTargeting = { mode: "manual"; eligible: "friendly"; condition?: "adjacent" | "damaged"; excludeSelf?: true };
export type Targeting = AutomaticTargeting | ManualTargeting;

type AuraAttribute = { type: "attribute"; attribute: NumericAttribute; amount: number };

type ConditionalBonus =
  | { type: "attribute"; attribute: NumericAttribute; amount: number }
  | { type: "grant"; ability: CounterAbility | AftershockAbility | RallyAbility };

export type EffectPayload =
  | { type: "damage"; amount: number }
  | { type: "heal"; amount: number }
  | { type: "boost"; attribute: "attack"; amount: number }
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

export type AuraAbility =
  | { kind: "inspire"; aura: AuraAttribute | { type: "grant"; ability: NonAuraAbility } }
  | { kind: "fear"; aura: AuraAttribute | { type: "suppress"; ability: NonAuraAbility["kind"] } }
  | { kind: "cover"; aura: "protect-adjacent-allies-from-direct-attacks" };

export type AbilityDefinition =
  | NonAuraAbility | AuraAbility
  | { kind: "shield"; status: "shield" }
  | { kind: "freeze"; status: "freeze" };

export type FighterAbility = { definition: AbilityDefinition } & (
  | { origin: "innate" }
  | { origin: "granted"; sourceId: string }
);

export function hasShield(unit: Readonly<Unit>): boolean {
  return unit.statuses?.some((status) => status.kind === "shield") ?? false;
}

export function isAura(ability: AbilityDefinition): ability is AuraAbility {
  return ability.kind === "inspire" || ability.kind === "fear" || ability.kind === "cover";
}

export function validAbilityDefinition(definition: AbilityDefinition): boolean {
  const path = new Set<AbilityDefinition>();
  const visits = (ability: AbilityDefinition, throughAura: boolean): boolean => {
    if (path.has(ability) || (throughAura && (isAura(ability) || ability.kind === "shield" || ability.kind === "freeze"))) return false;
    path.add(ability);
    let valid = true;
    if (ability.kind === "inspire" || ability.kind === "fear") {
      const modifier = ability.aura;
      if (modifier.type === "attribute") valid = (["movement", "range", "attack"] as const).includes(modifier.attribute) &&
        Number.isSafeInteger(modifier.amount) && (ability.kind === "inspire" ? modifier.amount > 0 : modifier.amount < 0);
      else if (modifier.type === "grant") valid = ability.kind === "inspire" && visits(modifier.ability, true);
      else valid = ability.kind === "fear" && !["inspire", "fear", "cover", "shield", "freeze"].includes(modifier.ability);
    } else if (ability.kind === "enrage" && ability.modifier.type === "grant") {
      valid = visits(ability.modifier.ability, throughAura);
    } else if (ability.kind === "rally" || ability.kind === "aftershock") {
      if (ability.effect.type === "grant") valid = visits(ability.effect.ability, throughAura);
      else if (ability.effect.type === "boost") valid = Number.isSafeInteger(ability.effect.amount) && ability.effect.amount > 0;
      else if (throughAura && ability.effect.type === "status" && ability.effect.status === "shield") valid = false;
    }
    path.delete(ability);
    return valid;
  };
  return visits(definition, false);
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
    case "cover": return "Cover · Blocks direct attacks on adjacent allies without Cover";
    case "inspire":
    case "fear": {
      const { aura } = ability;
      const name = ability.kind === "inspire" ? "Inspire" : "Fear";
      if (aura.type === "grant") return `${name} · Grants ${aura.ability.kind} to nearby allies`;
      if (aura.type === "suppress") return `${name} · Suppresses ${aura.ability} on nearby enemies`;
      return `${name} · ${aura.attribute.toUpperCase()} ${aura.amount > 0 ? "+" : ""}${aura.amount} to adjacent ${ability.kind === "inspire" ? "allies" : "enemies"}`;
    }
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
      if (effect.type === "heal") {
        const recipient = "eligible" in targeting && targeting.condition === "damaged" && targeting.excludeSelf &&
          targeting.eligible === "friendly" && !many ? " another wounded ally" : target || " target";
        return `${name} · Restore up to ${effect.amount} DEF to${recipient}`;
      }
      if (effect.type === "boost") return `${name} · +${effect.amount} permanent ATK to${target || " target"}`;
      if (effect.type === "status") return `${name} · ${effect.status === "shield" ? "Shield" : statusName[effect.status]}${target}`;
      return `${name} · Grant ${effect.ability.kind}${target}`;
    }
    default: return ability.kind;
  }
}
