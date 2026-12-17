import { CORE_SET, coreCardDefinition, type CoreCard } from "./coreSet";

type PackDefinition = Readonly<{
  id: string;
  name: string;
  size: number;
  pool: readonly CoreCard["id"][];
}>;

export const CARD_PACKS = [
  { id: "core-pack", name: "Core Trade Pack", size: 4, pool: CORE_SET.map(({ id }) => id) },
] as const satisfies readonly PackDefinition[];

export type PackId = typeof CARD_PACKS[number]["id"];
export type PackInventory = Readonly<Partial<Record<PackId, number>>>;
export type PackReceipt = Readonly<{ packId: PackId; cards: readonly CoreCard["id"][] }>;
export type PackState = Readonly<{ unopened: PackInventory; receipt: PackReceipt | null }>;
export const emptyPacks: PackState = Object.freeze({ unopened: Object.freeze({}), receipt: null });

export function packDefinition(id: string) {
  return CARD_PACKS.find((pack) => pack.id === id);
}

export function unopenedQuantity(inventory: PackInventory, id: PackId): number {
  return inventory[id] ?? 0;
}

export function awardUnopenedPacks(inventory: PackInventory, id: string, quantity = 1): PackInventory | undefined {
  const pack = packDefinition(id);
  if (!pack || !positiveInteger(quantity)) return;
  const total = unopenedQuantity(inventory, pack.id) + quantity;
  if (!positiveInteger(total)) return;
  return Object.freeze({ ...inventory, [pack.id]: total });
}

// Five-card receipts only exist in pre-TP.1 Coach archives.
const positiveInteger = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isReceipt(value: unknown): value is PackReceipt {
  if (!isRecord(value) || typeof value.packId !== "string") return false;
  const pack = packDefinition(value.packId);
  return !!pack && Array.isArray(value.cards) && value.cards.length === 5 &&
    Array.from(value.cards).every((id) => typeof id === "string" && !!coreCardDefinition(id) && pack.pool.includes(id as CoreCard["id"]));
}

export function isPackState(value: unknown): value is PackState {
  return isRecord(value) && isRecord(value.unopened) &&
    Object.entries(value.unopened).every(([id, count]) => !!packDefinition(id) && positiveInteger(count)) &&
    (value.receipt === null || isReceipt(value.receipt));
}

export function immutablePacks({ unopened, receipt }: PackState): PackState {
  return Object.freeze({
    unopened: Object.freeze({ ...unopened }),
    receipt: receipt && Object.freeze({ packId: receipt.packId, cards: Object.freeze([...receipt.cards]) }),
  });
}
