import type { Player } from "./types";

type NumericAttribute = "movement" | "range" | "attack";
type AbilityKind =
  | "rally" | "aftershock" | "shield" | "enrage" | "counter" | "charge"
  | "momentum" | "retreat" | "freeze" | "ensnare" | "inspire" | "fear" | "cover";

export type FighterStatus =
  | { kind: "shield" }
  | { kind: "freeze" | "ensnared"; expiresAfter: { team: Player; teamTurn: number } };

type AutomaticTargeting =
  | { mode: "automatic"; target: "self" | "attacker" | "attack-target" }
  | { mode: "automatic"; eligible: "friendly" | "enemy"; condition?: "adjacent" | "damaged" };
type ManualTargeting = { mode: "manual"; eligible: "friendly" | "enemy" };

type AuraModifier =
  | { type: "attribute"; attribute: NumericAttribute; amount: number }
  | { type: "grant"; ability: NonAuraAbility }
  | { type: "suppress"; ability: Exclude<AbilityKind, "inspire" | "fear" | "cover"> };

type ConditionalBonus =
  | { type: "attribute"; attribute: NumericAttribute | "defence"; amount: number }
  | { type: "grant"; ability: AbilityDefinition };

type EffectPayload =
  | { type: "damage" | "heal"; amount: number }
  | { type: "status"; status: FighterStatus["kind"] }
  | { type: "grant"; ability: AbilityDefinition };

type TriggeredEffect<Targeting> = { targeting: Targeting; effect: EffectPayload };

type NonAuraAbility =
  | ({ kind: "rally"; trigger: "played-from-hand" } & TriggeredEffect<AutomaticTargeting | ManualTargeting>)
  | ({ kind: "aftershock"; trigger: "knocked-out" } & TriggeredEffect<AutomaticTargeting>)
  | { kind: "counter"; trigger: "survived-positive-attack"; damage: number }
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
