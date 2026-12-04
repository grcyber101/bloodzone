import { UNIT_DEFINITIONS } from "./config";
import type { AbilityDefinition } from "./abilities";
import type { Attributes, CardDefinitionId, Player, Resources, UnitKind } from "./types";

export const ACTIONS = {
  starting: 5,
  cap: 10,
  income: 1,
  secondTeamFirstTurn: 2,
} as const;

type CardEffect =
  | { type: "deploy"; kind: UnitKind; attributes: Attributes; abilities?: readonly AbilityDefinition[] }
  | { type: "barricade" }
  | { type: "boost"; attribute: "defence" | "attack"; amount: number };

type CardDefinition = {
  id: CardDefinitionId;
  name: string;
  category: "Character" | "Arena" | "Special";
  cost: number;
  description: string;
  effect: CardEffect;
};

function character(id: UnitKind, cost: number): CardDefinition {
  const { name, ...attributes } = UNIT_DEFINITIONS[id];
  return {
    id, name, cost, category: "Character",
    description: "Deploy on your home row. Combat reinforcements wait until your next turn.",
    effect: { type: "deploy", kind: id, attributes },
  };
}

export const CARDS: Record<CardDefinitionId, CardDefinition> = {
  runner: character("runner", 1),
  brawler: character("brawler", 2),
  gunner: character("gunner", 2),
  enforcer: character("enforcer", 4),
  barricade: {
    id: "barricade", name: "Barricade", category: "Arena", cost: 1,
    description: "Place permanent cover on an empty tile. During setup, use one of your two end rows.",
    effect: { type: "barricade" },
  },
  armour: {
    id: "armour", name: "Armour", category: "Special", cost: 1,
    description: "Permanently add 4 to a friendly character's current Defence.",
    effect: { type: "boost", attribute: "defence", amount: 4 },
  },
  firepower: {
    id: "firepower", name: "Firepower", category: "Special", cost: 1,
    description: "Permanently add 1 to a friendly character's Attack.",
    effect: { type: "boost", attribute: "attack", amount: 1 },
  },
};

const startingDeck: CardDefinitionId[] = [
  "runner", "runner", "brawler", "brawler", "gunner", "gunner",
  "enforcer", "barricade", "armour", "firepower",
];

export function createResources(team: Player): Resources {
  return {
    actions: ACTIONS.starting,
    hand: startingDeck.map((definitionId, i) => ({ id: `${team}-card-${i}`, definitionId })),
  };
}
