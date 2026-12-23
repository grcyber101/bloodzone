import { CORE_SET, isCoreRoster, type CoreCard } from "./coreSet";
import { CARD_PACKS, isPackState, type PackInventory } from "./cardPacks";
import { emptyExhibitionRewards, isExhibitionRewards, type ExhibitionRewards } from "./exhibitionRewards";
import type { DraftSeries } from "./draftSeries";

type Id = CoreCard["id"];
export const slots = [1, 2, 3] as const;
export type Opportunity = Readonly<{ owner: string; source: "elite" | "core-pack"; cards: readonly Id[] }>;
export type Trade = Readonly<{ incoming: Id; position: number }>;
export type SigningStage = "pending" | "legacy" | Opportunity | Trade;
export type Club = Readonly<{
  sponsorDay?: number; teamId: string; slot: number; unopened: PackInventory;
  // Older saves retained victory receipts only. Never infer the missing outcomes.
  record?: Readonly<{ defeats: number; draws: number; last: string | null; partial: boolean }>;
  rewards: ExhibitionRewards; offer: Opportunity | null;
}>;

export function newClub(teamId: string, slot: number): Club {
  return Object.freeze({ teamId, slot, unopened: Object.freeze({}), rewards: emptyExhibitionRewards, offer: null });
}

export function reserved(series: DraftSeries | null) {
  return !!series && series.status !== "disbanded";
}

export function vacant(clubs: readonly Club[]) {
  return slots.find(slot => !clubs.some(team => team.slot === slot));
}

const elites = new Set<Id>(CORE_SET.filter(c => c.category === "Player" && c.classification === "Elite").map(c => c.id));

function pool(roster: readonly Id[], source: Opportunity["source"]) {
  const ids = source === "elite" ? [...elites] : CARD_PACKS.find(p => p.id === source)?.pool ?? [];
  return [...new Set(ids)].filter(id => !elites.has(id) || !roster.includes(id));
}

export function recruit(owner: string, roster: readonly Id[], source: Opportunity["source"], random: () => number): Opportunity | undefined {
  if (!owner || !isCoreRoster(roster)) return;
  const eligible = pool(roster, source);
  if (eligible.length < 4) return;
  const cards: Id[] = [];
  while (cards.length < 4) {
    const roll = random();
    if (!(roll >= 0 && roll < 1)) return;
    cards.push(eligible.splice(Math.floor(roll * eligible.length), 1)[0]);
  }
  return Object.freeze({ owner, source, cards: Object.freeze(cards) });
}

export function validOffer(offer: Opportunity, owner: string, roster: readonly Id[], source: Opportunity["source"]) {
  const allowed = pool(roster, source);
  return offer?.owner === owner && offer.source === source && Array.isArray(offer.cards) &&
    offer.cards.length === 4 && new Set(offer.cards).size === 4 && offer.cards.every(id => allowed.includes(id));
}

function replace(roster: readonly Id[], { position, incoming }: Trade) {
  if (!Number.isInteger(position) || position < 0 || position >= roster.length || !isCoreRoster(roster)) return;
  const next = roster.map((card, index) => index === position ? incoming : card);
  if (isCoreRoster(next)) return Object.freeze(next);
}

export function trade(owner: string, roster: readonly Id[], offer: Opportunity, choice: Trade) {
  if (!validOffer(offer, owner, roster, offer.source) || !offer.cards.includes(choice.incoming)) return;
  return replace(roster, choice);
}

export function professionalRoster(series: DraftSeries, stage?: SigningStage) {
  if (series.status !== "qualified") return;
  // Pre-Foundations drafts already recruited two Elites and cannot receive four distinct offers.
  if (stage === "legacy" && series.draft.rules !== "foundations") return series.roster;
  if (stage && typeof stage === "object" && "position" in stage && elites.has(stage.incoming) &&
      !series.roster.includes(stage.incoming)) return replace(series.roster, stage);
}

export function validClub(club: Club, roster: readonly Id[]) {
  if (club.sponsorDay !== undefined && !Number.isSafeInteger(club.sponsorDay)) return false;
  const r = club.record;
  if (r !== undefined && (!r || typeof r.partial !== "boolean" ||
    !(r.last === null || typeof r.last === "string" && r.last.trim()) ||
    ![r.defeats, r.draws].every(n => Number.isSafeInteger(n) && n >= 0))) return false;
  return slots.some(n => n === club.slot) && isPackState({ unopened: club.unopened, receipt: null }) &&
    isExhibitionRewards(club.rewards) && (club.offer === null || validOffer(club.offer, club.teamId, roster, "core-pack"));
}
