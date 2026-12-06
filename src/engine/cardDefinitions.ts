import { UNIT_DEFINITIONS } from "./config";
import type { AbilityDefinition, EffectPayload } from "./abilities";
import type { TemporaryStatusKind } from "./statuses";
import { coreCardDefinition, findArenaCardDefinition, validateCoreDeck, type ArenaCard, type CoreSpecialCard } from "./coreSet";
import type { Attributes, Battle, CardDefinitionId, CardInstance, Deck, Player, PrototypeCardId, PrototypeUnitKind, Resources, UnitKind } from "./types";

export const ACTIONS = {
  starting: 5,
  cap: 10,
  income: 1,
  secondTeamFirstTurn: 2,
} as const;

type CardEffect =
  | { type: "deploy"; kind: UnitKind; attributes: Attributes; abilities?: readonly AbilityDefinition[] }
  | { type: "barricade" }
  | { type: "terrain"; definition: ArenaCard }
  | { type: "hostile-status"; status: TemporaryStatusKind }
  | { type: "friendly-effect"; payload: Extract<EffectPayload, { type: "heal" }> | { type: "status"; status: "shield" } }
  | { type: "boost"; attribute: "defence" | "attack"; amount: number };

type CardDefinition = {
  id: CardDefinitionId;
  name: string;
  category: "Character" | "Player" | "Arena" | "Special";
  cost: number;
  description: string;
  effect: CardEffect;
  combatOnly?: true;
  confirmOnDrop?: true;
};

function character(id: PrototypeUnitKind, cost: number, abilities?: readonly AbilityDefinition[]): CardDefinition {
  const { name, ...attributes } = UNIT_DEFINITIONS[id];
  return {
    id, name, cost, category: "Character",
    description: "Deploy on your home row. Combat reinforcements wait until your next turn.",
    effect: { type: "deploy", kind: id, attributes, ...(abilities && { abilities }) },
  };
}

export const CARDS: Record<PrototypeCardId, CardDefinition> = {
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
    description: "Permanently add 4 to a friendly fighter's current and maximum Defence.",
    effect: { type: "boost", attribute: "defence", amount: 4 },
  },
  firepower: {
    id: "firepower", name: "Firepower", category: "Special", cost: 1,
    description: "Permanently add 1 to a friendly character's Attack.",
    effect: { type: "boost", attribute: "attack", amount: 1 },
  },
  "cryo-blast": {
    id: "cryo-blast", name: "Cryo Blast", category: "Special", cost: 1,
    description: "Freeze an opposing fighter through its next turn. Combat only.",
    effect: { type: "hostile-status", status: "freeze" }, confirmOnDrop: true,
  },
};

const mechanicsCards = {
  ...CARDS,
  runner: character("runner", 1, [
    { kind: "shield", status: "shield" }, { kind: "retreat", activation: "post-attack-move", movement: 2 },
    { kind: "ensnare", trigger: "positive-attack" },
  ]),
  brawler: character("brawler", 2, [{
    kind: "enrage", condition: "below-maximum-defence", modifier: { type: "attribute", attribute: "attack", amount: 2 },
  }, { kind: "momentum", activation: "extra-attack-on-direct-knockout" },
  { kind: "fear", aura: { type: "attribute", attribute: "attack", amount: -1 } }]),
  gunner: character("gunner", 2, [{
    kind: "aftershock", trigger: "knocked-out", targeting: { mode: "automatic", eligible: "enemy", condition: "adjacent", all: true },
    effect: { type: "damage", amount: 3 },
  }, { kind: "inspire", aura: { type: "attribute", attribute: "attack", amount: 1 } }]),
  enforcer: character("enforcer", 4, [
    { kind: "counter", trigger: "survived-positive-attack", damage: 2 },
    { kind: "rally", trigger: "played-from-hand", targeting: { mode: "manual", eligible: "friendly", excludeSelf: true },
      effect: { type: "status", status: "shield" } },
    { kind: "charge", activation: "deployment-turn-attack" },
    { kind: "cover", aura: "protect-adjacent-allies-from-direct-attacks" },
  ]),
};

function coreSpecial({ id, name, category, cost, effect }: CoreSpecialCard): CardDefinition {
  const card = { id, name, category, cost, confirmOnDrop: true } as const;
  if (effect.type === "boost") return {
    ...card, effect,
    description: effect.attribute === "attack"
      ? `Give a friendly Player +${effect.amount} permanent Attack. Stacks.`
      : `Give a friendly Player +${effect.amount} current and maximum Defence. Stacks and preserves wounds.`,
  };
  if (effect.type === "heal") return {
    ...card, effect: { type: "friendly-effect", payload: effect }, combatOnly: true,
    description: `Restore up to ${effect.amount} lost Defence to a wounded friendly Player. Combat only.`,
  };
  if (effect.status === "shield") return {
    ...card, effect: { type: "friendly-effect", payload: effect },
    description: "Give an unshielded friendly Player Shield. Absorbs the next damaging hit.",
  };
  return {
    ...card, effect: { type: "hostile-status", status: effect.status },
    description: "Freeze any enemy Player through their next team turn. Combat only.",
  };
}

export function runtimeCardDefinition(id: string, deck?: Deck): CardDefinition | undefined {
  const core = coreCardDefinition(id);
  if (core?.category === "Player") return core;
  if (core?.category === "Special") return coreSpecial(core);
  const arena = findArenaCardDefinition(id);
  if (arena) {
    const { footprint, effect } = arena;
    const rules = effect.type === "solid" ? "Blocks movement and line of sight."
      : effect.type === "entry-damage" ? `${effect.amount} damage per tile entered during movement.`
      : effect.type === "occupancy-bonus" ? `+${effect.amount} Attack while occupying a tile.`
      : `+${effect.amount} Movement when beginning movement on a tile.`;
    return { ...arena, description: `${footprint.width}×${footprint.height} · ${rules}`, effect: { type: "terrain", definition: arena } };
  }
  if (Object.hasOwn(CARDS, id)) return (deck === "mechanics" ? mechanicsCards : CARDS)[id as PrototypeCardId];
}

export function cardDefinition(card: CardInstance): CardDefinition {
  const definition = runtimeCardDefinition(card.definitionId, card.deck);
  if (!definition) throw new Error(`Unavailable card definition: ${card.definitionId}.`);
  return definition;
}

export const cardAllowedInPhase = (card: CardDefinition, phase: Battle["phase"]) =>
  phase === "combat" || (phase === "setup" && !card.combatOnly && card.effect.type !== "hostile-status");

const startingDeck: PrototypeCardId[] = [
  "runner", "runner", "brawler", "brawler", "gunner", "gunner",
  "enforcer", "barricade", "armour", "firepower",
];
const mechanicsDeck = startingDeck.map((id) => id === "firepower" ? "cryo-blast" : id);

export function createResources(team: Player, deck: Deck): Resources {
  return {
    actions: ACTIONS.starting,
    hand: (deck === "mechanics" ? mechanicsDeck : startingDeck)
      .map((definitionId, i) => ({ id: `${team}-card-${i}`, definitionId, ...(deck === "mechanics" && { deck }) })),
  };
}

export function createCoreResources(team: Player, ids: readonly string[]): Resources {
  const deck = validateCoreDeck(ids);
  if (!deck.valid) throw new Error(`Invalid Core Set deck: ${deck.issues.map(({ kind }) => kind).join(", ")}.`);
  return {
    actions: ACTIONS.starting,
    hand: deck.cards.map((card, i) => ({ id: `${team}-card-${i}`, definitionId: card.id })),
  };
}
