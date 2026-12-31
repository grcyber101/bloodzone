import type { AbilityDefinition, EffectPayload } from "./abilities";
import type { Attributes } from "./types";

type ArenaEffect =
  | { type: "solid" }
  | { type: "entry-damage"; amount: number }
  | { type: "occupancy-bonus"; attribute: "attack"; amount: number }
  | { type: "movement-start-bonus"; attribute: "movement"; amount: number };

type SpecialEffect =
  | { type: "boost"; attribute: "defence"; scope: "current-and-maximum"; amount: number }
  | Extract<EffectPayload, { type: "heal" | "boost" }>
  | { type: "status"; status: "shield" }
  | { type: "status"; status: "freeze"; teamTurns: 1 };

function card<N extends string>(number: N, name: string, cost: number) {
  return { id: `core-${number}` as const, number, name, cost };
}

function player<N extends string>(number: N, name: string, cost: number, classification: "Standard" | "Elite",
  [attack, movement, range, defence]: [number, number, number, number], ability?: AbilityDefinition) {
  const definition = card(number, name, cost);
  const attributes: Attributes = { attack, movement, range, defence };
  return {
    ...definition, category: "Player", classification, availability: "playable",
    description: "Deploy on your home row. Combat reinforcements wait until your next turn.",
    effect: { type: "deploy", kind: definition.id, attributes, abilities: ability ? [ability] : [] },
  } as const;
}

function arena<N extends string>(number: N, name: string, cost: number, width: number, height: number, effect: ArenaEffect) {
  return { ...card(number, name, cost), category: "Arena", availability: "playable", footprint: { width, height }, effect } as const;
}

function special<N extends string>(number: N, name: string, cost: number, effect: SpecialEffect, target?: "enemy") {
  return { ...card(number, name, cost), category: "Special", availability: "playable", target, effect } as const;
}

const cover = { kind: "cover", aura: "protect-adjacent-allies-from-direct-attacks" } as const;
const shield = { kind: "shield", status: "shield" } as const;
const enrage = (amount: number): AbilityDefinition => ({
  kind: "enrage", condition: "below-maximum-defence", modifier: { type: "attribute", attribute: "attack", amount },
});

export const CORE_SET = [
  // Player attribute order is Attack, Movement, Range, Defence.
  player("001", "Jett Skarr", 1, "Standard", [2, 4, 2, 6]),
  player("002", "Kip Ransom", 1, "Standard", [4, 2, 1, 8]),
  player("003", "Gill Brass", 2, "Standard", [4, 2, 4, 8], { kind: "ensnare", trigger: "positive-attack" }),
  player("004", "Bront", 2, "Standard", [4, 3, 1, 12], { kind: "counter", trigger: "survived-positive-attack", damage: 2 }),
  player("005", "Iris Vane", 3, "Standard", [6, 1, 6, 8]),
  player("006", "Ma Shale", 4, "Standard", [8, 2, 2, 24]),
  player("007", "Mr Velvet", 2, "Standard", [2, 2, 1, 12], cover),
  player("008", "Rook Raye", 2, "Standard", [2, 3, 2, 10], { kind: "inspire", aura: { type: "attribute", attribute: "attack", amount: 1 } }),
  player("009", "Feedback", 3, "Standard", [5, 3, 1, 16], enrage(3)),
  player("010", "Bell-9", 4, "Standard", [6, 2, 3, 18], shield),
  player("011", "VIPER", 1, "Elite", [3, 5, 2, 5], shield),
  player("012", "SHOWTIME", 2, "Elite", [5, 3, 3, 10], {
    kind: "rally", trigger: "played-from-hand", targeting: { mode: "manual", eligible: "friendly", excludeSelf: true },
    effect: { type: "boost", attribute: "attack", amount: 1 },
  }),
  player("013", "WIDOWMAKER", 3, "Elite", [7, 2, 6, 7]),
  player("014", "DEADLOCK", 4, "Elite", [5, 3, 3, 20], cover),
  player("015", "OVERKILL", 5, "Elite", [8, 2, 3, 20], enrage(2)),
  arena("016", "Blast Wall", 2, 3, 1, { type: "solid" }),
  arena("017", "Gambit", 2, 1, 3, { type: "solid" }),
  special("021", "Armour", 1, { type: "boost", attribute: "defence", scope: "current-and-maximum", amount: 4 }),
  special("022", "Firepower", 1, { type: "boost", attribute: "attack", amount: 1 }),
  special("023", "Energy Shield", 1, { type: "status", status: "shield" }),
  special("024", "Medkit", 1, { type: "heal", amount: 6 }),
  special("025", "Cryo Blast", 2, { type: "status", status: "freeze", teamTurns: 1 }, "enemy"),
  player("026", "Luma Lag", 2, "Standard", [3, 4, 3, 7], { kind: "retreat", activation: "post-attack-move", movement: 2 }),
  player("027", "Doc Bliss", 2, "Standard", [2, 3, 2, 10], {
    kind: "rally", trigger: "played-from-hand",
    targeting: { mode: "manual", eligible: "friendly", condition: "damaged", excludeSelf: true },
    effect: { type: "heal", amount: 4 },
  }),
  arena("028", "Bunker", 2, 2, 2, { type: "solid" }),
] as const;

export const RESERVED_ARENA_CARDS = [
  arena("018", "Electro Grid", 2, 2, 2, { type: "entry-damage", amount: 2 }),
  arena("019", "Power Station", 2, 2, 1, { type: "occupancy-bonus", attribute: "attack", amount: 2 }),
  arena("020", "Launch Pad", 1, 1, 2, { type: "movement-start-bonus", attribute: "movement", amount: 2 }),
] as const;

export type CoreCard = typeof CORE_SET[number];
export type CorePlayerCard = Extract<CoreCard, { category: "Player" }>;
export type CorePlayerId = CorePlayerCard["id"];
export type CoreSpecialCard = Extract<CoreCard, { category: "Special" }>;
export type ArenaCard = Extract<CoreCard, { category: "Arena" }> | typeof RESERVED_ARENA_CARDS[number];
export type ArenaCardId = ArenaCard["id"];

const catalogue = new Map<string, CoreCard>(CORE_SET.map((definition) => [definition.id, definition]));
const reservedArena = new Map<string, ArenaCard>(RESERVED_ARENA_CARDS.map((definition) => [definition.id, definition]));
export const coreCardDefinition = (id: string) => catalogue.get(id);
export function findArenaCardDefinition(id: string): ArenaCard | undefined {
  const card = coreCardDefinition(id);
  return card?.category === "Arena" ? card : reservedArena.get(id);
}

export function arenaCardDefinition(id: ArenaCardId): ArenaCard {
  const card = findArenaCardDefinition(id);
  if (!card) throw new Error(`Unknown Arena Card: ${id}`);
  return card;
}

export const CORE_DECK_SIZE = 10;
export type CoreDeckIssue =
  | { kind: "wrong-size"; count: number }
  | { kind: "unknown-card"; id: string; index: number }
  | { kind: "duplicate-elite"; id: CorePlayerId; index: number }
  | { kind: "no-player" };

export function validateCoreDeck(ids: readonly string[]): { valid: true; cards: CoreCard[] } | { valid: false; issues: CoreDeckIssue[] } {
  const issues: CoreDeckIssue[] = [];
  const cards: CoreCard[] = [];
  const elites = new Set<CorePlayerId>();
  let hasPlayer = false;
  if (ids.length !== CORE_DECK_SIZE) issues.push({ kind: "wrong-size", count: ids.length });
  for (const [index, id] of ids.entries()) {
    const definition = coreCardDefinition(id);
    if (!definition) {
      issues.push({ kind: "unknown-card", id, index });
      continue;
    }
    cards.push(definition);
    if (definition.category !== "Player") continue;
    hasPlayer = true;
    if (definition.classification !== "Elite") continue;
    if (elites.has(definition.id)) issues.push({ kind: "duplicate-elite", id: definition.id, index });
    elites.add(definition.id);
  }
  if (!hasPlayer) issues.push({ kind: "no-player" });
  return issues.length ? { valid: false, issues } : { valid: true, cards };
}

export function isCoreRoster(value: unknown): value is readonly CoreCard["id"][] {
  return Array.isArray(value) && value.length === CORE_DECK_SIZE &&
    Array.from(value).every((id) => typeof id === "string") && validateCoreDeck(value).valid;
}
