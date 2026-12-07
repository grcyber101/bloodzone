import { CORE_DECK_SIZE, CORE_SET, coreCardDefinition, validateCoreDeck, type CoreCard } from "./coreSet";

type DraftCardId = CoreCard["id"];
type DraftRandom = () => number;
type Pool = "elite" | "standard" | "arena" | "special";

export type TeamDraftState = {
  readonly picks: readonly DraftCardId[];
  readonly offer: readonly DraftCardId[] | null;
};

type DraftSelection =
  | { accepted: true; state: TeamDraftState }
  | { accepted: false; reason: "invalid-state" | "complete" | "not-offered"; state: TeamDraftState };

function poolOf(card: CoreCard): Pool {
  if (card.category === "Player") return card.classification === "Elite" ? "elite" : "standard";
  return card.category === "Arena" ? "arena" : "special";
}

const pools: Record<Pool, DraftCardId[]> = { elite: [], standard: [], arena: [], special: [] };
for (const card of CORE_SET) pools[poolOf(card)].push(card.id);

function poolOfId(id: unknown): Pool | undefined {
  const card = typeof id === "string" ? coreCardDefinition(id) : undefined;
  return card && poolOf(card);
}

function sample(ids: readonly DraftCardId[], count: number, random: DraftRandom): DraftCardId[] {
  if (ids.length < count) throw new Error("The Core Set has too few cards to generate a Team Draft offer.");
  const remaining = [...ids];
  return Array.from({ length: count }, () => {
    const roll = random();
    if (!Number.isFinite(roll) || roll < 0 || roll >= 1) {
      throw new RangeError("Team Draft randomness must return a number in [0, 1).");
    }
    return remaining.splice(Math.floor(roll * remaining.length), 1)[0];
  });
}

function offerFor(picks: readonly DraftCardId[], random: DraftRandom): DraftCardId[] {
  if (picks.length < 2) return sample(pools.elite.filter((id) => id !== picks[0]), 4, random);
  return [...sample(pools.standard, 2, random), ...sample(pools.arena, 1, random), ...sample(pools.special, 1, random)];
}

/** Validate a restored state without drawing a replacement offer. */
export function isTeamDraftState(value: unknown): value is TeamDraftState {
  if (!value || typeof value !== "object" || !("picks" in value) || !("offer" in value)) return false;
  const { picks, offer } = value;
  if (!Array.isArray(picks) || picks.length > CORE_DECK_SIZE) return false;
  const pickedPools = Array.from(picks, poolOfId);
  if (!pickedPools.every((pool, index) => pool !== undefined && (index < 2 ? pool === "elite" : pool !== "elite"))) return false;
  if (picks.length >= 2 && picks[0] === picks[1]) return false;
  if (picks.length === CORE_DECK_SIZE) return offer === null && validateCoreDeck(picks).valid;
  if (!Array.isArray(offer) || offer.length !== 4 || new Set(offer).size !== 4) return false;
  const offeredPools = Array.from(offer, poolOfId);
  if (picks.length < 2) return offeredPools.every((pool) => pool === "elite") && !offer.includes(picks[0]);
  return offeredPools.filter((pool) => pool === "standard").length === 2 &&
    offeredPools.includes("arena") && offeredPools.includes("special");
}

export function createTeamDraft(random: DraftRandom): TeamDraftState {
  return { picks: [], offer: offerFor([], random) };
}

export function selectDraftCard(state: TeamDraftState, cardId: string, random: DraftRandom): DraftSelection {
  if (!isTeamDraftState(state)) return { accepted: false, reason: "invalid-state", state };
  if (!state.offer) return { accepted: false, reason: "complete", state };
  const choice = state.offer.find((id) => id === cardId);
  if (!choice) return { accepted: false, reason: "not-offered", state };
  const picks = [...state.picks, choice];
  if (picks.length === CORE_DECK_SIZE && !validateCoreDeck(picks).valid) {
    return { accepted: false, reason: "invalid-state", state };
  }
  return { accepted: true, state: { picks, offer: picks.length === CORE_DECK_SIZE ? null : offerFor(picks, random) } };
}
