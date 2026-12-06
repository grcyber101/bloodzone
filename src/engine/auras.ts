import { isAura, validAbilityDefinition, type AbilityDefinition, type AuraAbility, type NumericAttribute } from "./abilities";
import { movementDistance, movementNeighbors } from "./config";
import { limitMovement } from "./statuses";
import { terrainBonuses } from "./terrain";
import type { Battle, Unit } from "./types";

export type AuraInfluence = { source: Readonly<Unit>; ability: AuraAbility };
export type FighterTraits = ReturnType<typeof fighterTraits>;
type AbilityEntry = {
  definition: AbilityDefinition;
  origin: "innate" | "granted" | "conditional" | "aura";
  sourceId?: string;
};
type Board = Pick<Battle, "units" | "terrain">;

export function auraSources(unit: Readonly<Unit>): AuraAbility[] {
  return unit.defence > 0 ? unit.abilities?.map(({ definition }) => definition).filter(isAura).filter(validAbilityDefinition) ?? [] : [];
}

export function auraArea(battle: Pick<Battle, "width" | "height">, source: Readonly<Unit>) {
  return movementNeighbors(source).filter(({ x, y }) => x >= 0 && x < battle.width && y >= 0 && y < battle.height);
}

function influences(battle: Board, unit: Readonly<Unit>): AuraInfluence[] {
  return battle.units
    .filter((source) => source.id !== unit.id && movementDistance(source, unit) === 1)
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .flatMap((source) => auraSources(source).filter(({ kind }) =>
      kind === "fear" ? source.player !== unit.player : source.player === unit.player,
    ).map((ability) => ({ source, ability })));
}

export function fighterTraits(battle: Board, unit: Readonly<Unit>) {
  const incoming = influences(battle, unit);
  const stored: AbilityEntry[] = unit.abilities?.slice() ?? [];
  const suppressed = new Map<AbilityDefinition["kind"], AuraInfluence>();
  const grants = new Map<AbilityDefinition["kind"], AbilityEntry>();
  const positive = { movement: 0, range: 0, attack: 0 };
  const negative = { ...positive };
  const inspireSources: Partial<Record<NumericAttribute, Readonly<Unit>>> = {};
  const fearSources: typeof inspireSources = {};
  for (const influence of incoming) {
    const { source, ability } = influence;
    if (ability.kind === "cover") continue;
    const modifier = ability.aura;
    if (modifier.type === "attribute") {
      const { amount, attribute } = modifier;
      if (amount > positive[attribute]) {
        positive[attribute] = amount;
        inspireSources[attribute] = source;
      } else if (amount < negative[attribute]) {
        negative[attribute] = amount;
        fearSources[attribute] = source;
      }
    } else if (modifier.type === "suppress") {
      if (!suppressed.has(modifier.ability)) suppressed.set(modifier.ability, influence);
    } else if (!grants.has(modifier.ability.kind)) {
      grants.set(modifier.ability.kind, { definition: modifier.ability, origin: "aura", sourceId: source.id });
    }
  }

  const usable = (entry: AbilityEntry) => !suppressed.has(entry.definition.kind);
  const base = stored.filter(usable);
  const auraEnrage = grants.get("enrage");
  const enrageSources = base.filter(({ definition }) => definition.kind === "enrage");
  if (auraEnrage && !enrageSources.length && usable(auraEnrage)) enrageSources.push(auraEnrage);
  const enraged = unit.defence > 0 && unit.defence < unit.maxDefence && enrageSources.length > 0;
  const conditional: AbilityEntry[] = [];
  if (enraged) for (const { definition, sourceId } of enrageSources) {
    if (definition.kind === "enrage" && definition.modifier.type === "grant")
      conditional.push({ definition: definition.modifier.ability, origin: "conditional", sourceId });
  }
  const existing = [...base, ...conditional.filter(usable)];
  const occupiedKinds = new Set(existing.map(({ definition }) => definition.kind));
  const abilities = [...existing, ...Array.from(grants.values()).filter((entry) =>
    usable(entry) && !occupiedKinds.has(entry.definition.kind),
  )];
  const suppressedAbilities = [...stored, ...conditional, ...grants.values()].filter((entry) => !usable(entry));
  const modifiers = {
    movement: positive.movement + negative.movement,
    range: positive.range + negative.range,
    attack: positive.attack + negative.attack,
  };
  const attributes = { movement: unit.movement, range: unit.range, attack: unit.attack };
  const enrage = { movement: 0, range: 0, attack: 0 };
  if (enraged) for (const { definition } of enrageSources) {
    if (definition.kind === "enrage" && definition.modifier.type === "attribute")
      enrage[definition.modifier.attribute] += definition.modifier.amount;
  }
  const floor = { movement: 0, range: 0, attack: 0 };
  const terrain = terrainBonuses(battle, unit);
  for (const attribute of ["movement", "range", "attack"] as const) {
    const adjusted = attributes[attribute] + enrage[attribute] + modifiers[attribute] +
      (attribute === "attack" ? terrain.attack : 0);
    attributes[attribute] = Math.max(attribute === "range" ? 1 : 0, adjusted);
    floor[attribute] = attributes[attribute] - adjusted;
  }
  attributes.movement += terrain.movement;
  const uncappedMovement = attributes.movement;
  attributes.movement = limitMovement(unit, attributes.movement);
  const protectedBy = !auraSources(unit).some(({ kind }) => kind === "cover")
    ? incoming.find(({ ability }) => ability.kind === "cover")?.source : undefined;
  return {
    attributes, abilities, enraged, incoming, modifiers, protectedBy, suppressedAbilities, suppressed,
    breakdown: { enrage, positive, negative, inspireSources, fearSources, floor, terrain, ensnare: attributes.movement - uncappedMovement },
  };
}

export const activeAbilities = (battle: Board, unit: Readonly<Unit>) =>
  fighterTraits(battle, unit).abilities.map(({ definition }) => definition);

export const effectiveAttribute = (battle: Board, unit: Readonly<Unit>, attribute: NumericAttribute) =>
  fighterTraits(battle, unit).attributes[attribute];
