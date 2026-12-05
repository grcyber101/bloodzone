import { abilityDescription, hasShield } from "../../engine/abilities";
import { fighterTraits, type FighterTraits } from "../../engine/auras";
import { coordinate, teamName, UNIT_DEFINITIONS } from "../../engine/config";
import type { Battle, Unit } from "../../engine/types";
import { fighterAvailability, temporaryStatusReadout } from "./matchFeedback";
import { mechanicIcons, type Mechanic } from "./mechanicIcons";

export type Indicator = {
  kind: Mechanic;
  tone: "possessed" | "active" | "benefit" | "harm" | "status" | "suppressed" | "preview";
};
type Effect = Indicator & { name: string; detail: string; sourceId?: string };
const origins = { innate: "Innate", granted: "Permanently granted", conditional: "Conditionally granted", aura: "Aura-granted" };
export const attributeLabels = { movement: "Movement", range: "Range", attack: "Attack" };
const signed = (amount: number) => amount < 0 ? `−${Math.abs(amount)}` : `+${amount}`;
const sourceLabel = (unit: Readonly<Unit>) => `${UNIT_DEFINITIONS[unit.kind].name} ${coordinate(unit)}`;
const describe = (definition: FighterTraits["abilities"][number]["definition"]) =>
  definition.kind === "freeze" ? "Freeze · Prevents voluntary movement and attacks" : abilityDescription(definition);

export function fighterReadout(battle: Battle, unit: Unit, traits = fighterTraits(battle, unit)) {
  const { breakdown, protectedBy } = traits;
  const shield = hasShield(unit);
  const attributes = (["movement", "range", "attack"] as const).map((field) => {
    const adjustments = [
      { name: "Enrage", amount: breakdown.enrage[field] },
      { name: "Inspire", amount: breakdown.positive[field], source: breakdown.inspireSources[field] },
      { name: "Fear", amount: breakdown.negative[field], source: breakdown.fearSources[field] },
      { name: "Minimum", amount: breakdown.floor[field] },
      { name: "Ensnared", amount: field === "movement" ? breakdown.ensnare : 0 },
    ].filter(({ amount }) => amount !== 0);
    return {
      field, label: attributeLabels[field], permanent: unit[field], value: traits.attributes[field],
      modifiers: adjustments.map(({ name, amount, source }) => ({
        text: `${name} ${signed(amount)}`, source: source && sourceLabel(source),
      })),
    };
  });
  const abilities = [...traits.abilities, ...traits.suppressedAbilities].map((entry) => {
    const { definition, origin, sourceId } = entry;
    const kind = definition.kind;
    const [name, detail = ""] = describe(definition).split(" · ");
    const source = battle.units.find(({ id }) => id === sourceId);
    const suppressedBy = traits.suppressed.get(kind)?.source;
    const status = suppressedBy ? `Suppressed by ${sourceLabel(suppressedBy)}`
      : kind === "enrage" ? (traits.enraged ? "Active" : "Inactive")
      : kind === "shield" ? (shield ? "Active" : "No active Shield")
      : undefined;
    return { kind, name, detail, origin: origins[origin], source: source && sourceLabel(source), status };
  });

  const effects: Effect[] = temporaryStatusReadout(battle, unit).map(({ kind, name, detail }) =>
    ({ kind: kind === "ensnared" ? "ensnare" : kind, name, detail, tone: "status" }));
  if (shield) effects.push({ kind: "shield", tone: "benefit", name: "Shield active", detail: "Absorbs the next positive damage event." });
  if (traits.enraged) effects.push({ kind: "enrage", tone: "active", name: "Enraged", detail: "Defence is below maximum." });
  if (protectedBy) effects.push({
    kind: "cover", tone: "benefit", name: "Protected by Cover",
    detail: `${sourceLabel(protectedBy)} blocks direct attacks against this fighter.`, sourceId: protectedBy.id,
  });
  for (const field of ["attack", "movement", "range"] as const) {
    const inspire = breakdown.inspireSources[field];
    const fear = breakdown.fearSources[field];
    if (inspire) effects.push({
      kind: "inspire", tone: "benefit", name: `Inspire ${signed(breakdown.positive[field])} ${attributeLabels[field]}`,
      detail: sourceLabel(inspire), sourceId: inspire.id,
    });
    if (fear) effects.push({
      kind: "fear", tone: "harm", name: `Fear ${signed(breakdown.negative[field])} ${attributeLabels[field]}`,
      detail: sourceLabel(fear), sourceId: fear.id,
    });
  }
  for (const { definition, origin, sourceId } of traits.abilities) {
    if (origin !== "aura" && origin !== "conditional") continue;
    const source = battle.units.find(({ id }) => id === sourceId);
    const name = mechanicIcons[definition.kind].name;
    effects.push(origin === "aura"
      ? { kind: "inspire", tone: "benefit", name: `Inspire grants ${name}`, detail: source ? sourceLabel(source) : "", sourceId }
      : { kind: "enrage", tone: "active", name: `Enrage grants ${name}`, detail: source ? sourceLabel(source) : "", sourceId });
  }
  for (const kind of new Set(traits.suppressedAbilities.map(({ definition }) => definition.kind))) {
    const source = traits.suppressed.get(kind)?.source;
    effects.push({
      kind: "fear", tone: "suppressed", name: `Fear suppresses ${mechanicIcons[kind].name}`,
      detail: source ? sourceLabel(source) : "", sourceId: source?.id,
    });
  }
  const availability = fighterAvailability(battle, unit);
  const indicators: Indicator[] = [
    ...effects.map(({ kind, tone }) => ({ kind, tone })),
    ...(availability === "Charge ready" ? [{ kind: "charge", tone: "active" } as const] : []),
    ...traits.abilities.flatMap(({ definition }) => {
      if (definition.kind === "shield" || effects.some(({ kind }) => kind === definition.kind && !["fear", "inspire", "cover"].includes(kind))) return [];
      return [{ kind: definition.kind, tone: "possessed" } as const];
    }),
  ];
  return {
    name: UNIT_DEFINITIONS[unit.kind].name, team: teamName(unit.player), availability, attributes, abilities, effects, indicators,
    attack: traits.attributes.attack, attackChange: Math.sign(traits.attributes.attack - unit.attack),
    defence: unit.defence, maxDefence: unit.maxDefence,
  };
}

export type FighterReadout = ReturnType<typeof fighterReadout>;

export function compactIndicators(indicators: Indicator[]) {
  const unique = indicators.filter(({ kind, tone }, i) =>
    indicators.findIndex((entry) => entry.kind === kind && entry.tone === tone) === i);
  const visible = unique.slice(0, unique.length > 3 ? 2 : 3);
  return { visible, overflow: unique.length - visible.length };
}
