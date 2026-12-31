import { CORE_DECK_SIZE, CORE_SET, coreCardDefinition, validateCoreDeck, type CoreCard } from "./coreSet";

type DraftCardId = CoreCard["id"];
type DraftRandom = () => number;
type Pool = "elite" | "standard" | "arena" | "special";

export type DraftRules = "foundations" | "legacy";
export const FOUNDATION_PICKS = 3;
export type TeamDraftState = {
  // Drafts saved before Foundations First have no marker.
  readonly rules?: DraftRules;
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

function roll(random: DraftRandom) {
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1)
    throw new RangeError("Team Draft randomness must return a number in [0, 1).");
  return value;
}

function sample(ids: readonly DraftCardId[], count: number, random: DraftRandom): DraftCardId[] {
  if (ids.length < count) throw new Error("The Core Set has too few cards to generate a Team Draft offer.");
  const remaining = [...ids];
  return Array.from({ length: count }, () => remaining.splice(Math.floor(roll(random) * remaining.length), 1)[0]);
}

// Cumulative cutoffs, shared with the restored-offer validator.
const mixed = [
  { below: .50, standard: 2, arena: 1, special: 1 },
  { below: .65, standard: 3, arena: 1, special: 0 },
  { below: .80, standard: 3, arena: 0, special: 1 },
  { below: 1, standard: 1, arena: 1, special: 2 },
  // Zero draw weight. A saved Foundations offer can still contain two Arenas.
  { below: 1, standard: 1, arena: 2, special: 1 },
];

export function eliteOffer(random: DraftRandom) {
  return Object.freeze(sample(pools.elite, 4, random));
}

export function isEliteOffer(ids: unknown): ids is readonly DraftCardId[] {
  return Array.isArray(ids) && ids.length === 4 && new Set(ids).size === 4 &&
    Array.from(ids, poolOfId).every(pool => pool === "elite");
}

// Registered teams store the founding roster, not a separate draft state.
export function foundingRules(roster: readonly unknown[]): DraftRules {
  return poolOfId(roster[0]) === "standard" ? "foundations" : "legacy";
}

function offerFor(picks: readonly DraftCardId[], random: DraftRandom, rules: DraftRules): DraftCardId[] {
  if (rules === "foundations") {
    if (picks.length < FOUNDATION_PICKS) return sample(pools.standard, 4, random);
    const draw = roll(random);
    const counts = mixed.find(option => draw < option.below)!;
    return [...sample(pools.standard, counts.standard, random), ...sample(pools.arena, counts.arena, random),
      ...sample(pools.special, counts.special, random)];
  }
  if (picks.length < 2) return sample(pools.elite.filter((id) => id !== picks[0]), 4, random);
  return [...sample(pools.standard, 2, random), ...sample(pools.arena, 1, random), ...sample(pools.special, 1, random)];
}

/** Validate a restored state without drawing a replacement offer. */
export function isTeamDraftState(value: unknown): value is TeamDraftState {
  if (!value || typeof value !== "object" || !("picks" in value) || !("offer" in value)) return false;
  const { picks, offer } = value;
  if (!Array.isArray(picks) || picks.length > CORE_DECK_SIZE) return false;
  const rules = "rules" in value ? value.rules : "legacy";
  if (rules !== "foundations" && rules !== "legacy") return false;
  const pickedPools = Array.from(picks, poolOfId);
  if (rules === "foundations") {
    if (!pickedPools.every((pool, i) => pool && pool !== "elite" && (i >= FOUNDATION_PICKS || pool === "standard"))) return false;
  } else {
    if (!pickedPools.every((pool, index) => pool !== undefined && (index < 2 ? pool === "elite" : pool !== "elite"))) return false;
    if (picks.length >= 2 && picks[0] === picks[1]) return false;
  }
  if (picks.length === CORE_DECK_SIZE) return offer === null && validateCoreDeck(picks).valid;
  if (!Array.isArray(offer) || offer.length !== 4 || new Set(offer).size !== 4) return false;
  const offeredPools = Array.from(offer, poolOfId);
  if (rules === "foundations") {
    const count = (kind: Pool) => offeredPools.filter(pool => pool === kind).length;
    if (picks.length < FOUNDATION_PICKS) return count("standard") === 4;
    return mixed.some(option => count("standard") === option.standard && count("arena") === option.arena &&
      count("special") === option.special);
  }
  if (picks.length < 2) return offeredPools.every((pool) => pool === "elite") && !offer.includes(picks[0]);
  return offeredPools.filter((pool) => pool === "standard").length === 2 &&
    offeredPools.includes("arena") && offeredPools.includes("special");
}

export function createTeamDraft(random: DraftRandom, rules: DraftRules = "foundations"): TeamDraftState {
  return { rules, picks: [], offer: offerFor([], random, rules) };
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
  return { accepted: true, state: { ...state, picks, offer: picks.length === CORE_DECK_SIZE ? null : offerFor(picks, random, state.rules ?? "legacy") } };
}
