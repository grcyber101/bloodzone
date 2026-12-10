import { coreCardDefinition, validateCoreDeck, type CoreCard } from "./coreSet";

export type CardCollection = Readonly<Partial<Record<CoreCard["id"], number>>>;
export const emptyCollection: CardCollection = Object.freeze({});

export function ownedQuantity(collection: CardCollection, id: CoreCard["id"]): number {
  return collection[id] ?? 0;
}

export function collectionTotals(collection: CardCollection) {
  const quantities = Object.values(collection);
  return { total: quantities.reduce((sum, count) => sum + count, 0), unique: quantities.length };
}

export function isCardCollection(value: unknown): value is CardCollection {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  let total = 0;
  for (const [id, count] of Object.entries(value)) {
    if (!coreCardDefinition(id) || typeof count !== "number" || !Number.isSafeInteger(count) || count <= 0) return false;
    total += count;
    if (!Number.isSafeInteger(total)) return false;
  }
  return true;
}

/** Add a batch without mutating ownership or reserving copies for a team. */
export function acquireCards(collection: CardCollection, ids: readonly string[]): CardCollection {
  if (!Number.isSafeInteger(collectionTotals(collection).total + ids.length)) throw new RangeError("Collection quantity limit exceeded.");
  const next = { ...collection };
  for (const id of ids) {
    const card = coreCardDefinition(id);
    if (!card) throw new RangeError(`Unknown collection card ${id}`);
    next[card.id] = (next[card.id] ?? 0) + 1;
  }
  return Object.freeze(next);
}

export function ownsLegalRoster(collection: CardCollection, ids: readonly string[]): ids is readonly CoreCard["id"][] {
  const roster = validateCoreDeck(ids);
  if (!roster.valid) return false;
  const copies = acquireCards(emptyCollection, roster.cards.map(({ id }) => id));
  return roster.cards.every(({ id }) => ownedQuantity(collection, id) >= ownedQuantity(copies, id));
}
