import { abilityDescription } from "../../engine/abilities";
import { cardDefinition } from "../../engine/cardDefinitions";
import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import type { Attributes, CardDefinitionId, CardInstance, Player, Unit } from "../../engine/types";
import type { FighterReadout } from "./fighterReadout";
import type { Mechanic } from "./mechanicIcons";

export const statOrder = ["attack", "movement", "range", "defence"] as const;
export type Crest = "cost" | typeof statOrder[number];
export const cardSize = { width: 240, height: 342 };
export const portraitBounds = { x: 16, y: 32, width: 208, height: 160 };

export type CardPresentation = {
  id: CardDefinitionId;
  name: string;
  category: ReturnType<typeof cardDefinition>["category"];
  playerClass?: "Elite" | "Standard";
  team: Player;
  cost: number;
  description: string;
  abilities: { kind: Mechanic; name: string; detail?: string; suppressed?: boolean }[];
  attributes?: Attributes;
  adjustments?: Partial<Attributes>;
};

export function cardTreatment(card: Pick<CardPresentation, "category" | "playerClass">) {
  if (card.category === "Arena") return "arena";
  if (card.category === "Special") return "special";
  return card.playerClass === "Elite" ? "elite" : "standard";
}

function playerClass(id: CardDefinitionId) {
  const card = coreCardDefinition(id);
  return card?.category === "Player" ? card.classification : undefined;
}

export function handPresentation(instance: CardInstance, team: Player): CardPresentation {
  const { id, name, category, cost, description, effect } = cardDefinition(instance);
  return {
    id, name, category, team, cost, description, playerClass: playerClass(id),
    abilities: effect.type === "deploy" ? (effect.abilities ?? []).map((ability) => {
      const [name, detail] = abilityDescription(ability).split(" · ");
      return { kind: ability.kind, name, detail };
    }) : [],
    attributes: effect.type === "deploy" ? effect.attributes : undefined,
  };
}

export function deployedPresentation(unit: Unit, readout: FighterReadout): CardPresentation {
  const { cost, category } = cardDefinition({ id: unit.id, definitionId: unit.kind });
  const attributes: Attributes = { attack: readout.attack, movement: unit.movement, range: unit.range, defence: readout.defence };
  const adjustments: Partial<Attributes> = {};
  for (const { field, value, permanent } of readout.attributes) {
    attributes[field] = value;
    adjustments[field] = Math.sign(value - permanent);
  }
  return {
    id: unit.kind, name: readout.name, team: unit.player, category, cost, playerClass: playerClass(unit.kind),
    description: category === "Player" ? "Deployed Player" : "Deployed fighter",
    attributes, adjustments,
    abilities: readout.abilities.map(({ kind, name, detail, status }) => ({ kind, name, detail, suppressed: status?.startsWith("Suppressed") })),
  };
}

export function draftCardPresentation(card: CoreCard): CardPresentation {
  return handPresentation({ id: card.id, definitionId: card.id }, "blue");
}

export function battlefieldEffects(readout?: FighterReadout, previews: readonly ("freeze" | "ensnared")[] = []) {
  const effects = readout?.effects ?? [];
  return {
    shield: effects.some(({ kind }) => kind === "shield"),
    freeze: effects.some(({ kind }) => kind === "freeze"),
    ensnare: effects.some(({ kind }) => kind === "ensnare"),
    enrage: effects.some(({ kind }) => kind === "enrage"),
    cover: effects.some(({ kind }) => kind === "cover"),
    inspire: effects.some(({ kind }) => kind === "inspire"),
    fear: effects.some(({ kind }) => kind === "fear"),
    previewFreeze: previews.includes("freeze"),
    previewEnsnare: previews.includes("ensnared"),
  };
}
