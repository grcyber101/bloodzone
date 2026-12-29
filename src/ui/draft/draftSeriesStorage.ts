import { validContest, type Contest } from "../../engine/competition";
import { acquireCards, collectionTotals, emptyCollection, isCardCollection, type CardCollection } from "../../engine/cardCollection";
import { emptyPacks, immutablePacks, isPackState, type PackState } from "../../engine/cardPacks";
import { isDraftSeries, type DraftSeries } from "../../engine/draftSeries";
import { emptyExhibitionRewards, immutableExhibitionRewards, isExhibitionRewards, type ExhibitionRewards } from "../../engine/exhibitionRewards";
import { isRegistrationDraft, restoreProfessionalTeam, type ProfessionalTeam, type RegistrationDraft } from "../../engine/professionalTeam";
import { isSeriesBattle, type SeriesArena } from "../../engine/seriesBattle";
import { foundingRules, isEliteOffer, type TeamDraftState } from "../../engine/teamDraft";
import { progressionStorageKey } from "../progressionStorageKey";
import { isCoreRoster } from "../../engine/coreSet";
import { newClub, professionalRoster, reserved, slots, validClub, validOffer, type Club, type SigningStage } from "../../engine/teamProgress";
import { createExhibitionSession } from "../exhibition/exhibitionSession";

const version = 10;
export type Signing = Readonly<{ teamId: string; offer: TeamDraftState["picks"] }>;
type StorageAccess = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type SeriesSave = {
  competition?: Contest;
  series: DraftSeries | null;
  pendingReview?: true;
  pendingCelebration?: true;
  pendingElimination?: true;
  arena: SeriesArena | null;
  resultId: string | null;
  teams: readonly ProfessionalTeam[];
  clubs: readonly Club[];
  campaignSlot?: number;
  signing?: SigningStage;
  registrationStep?: "broadcast" | "review";
  // Read-only pre-TP.1 resources. Never used to authorise a trade.
  archive?: string;
  signings: readonly Signing[];
  registration: RegistrationDraft | null;
  collection: CardCollection;
  packs: PackState;
  rewards: ExhibitionRewards;
};
export const emptySeriesSave: SeriesSave = { series: null, arena: null, resultId: null, teams: [], clubs: [], signings: [], registration: null, collection: emptyCollection, packs: emptyPacks, rewards: emptyExhibitionRewards };
export const draftSeriesStorageKey = "bloodzone.draft-series";

type StoredSeries =
  | { kind: "ready"; raw: string | null; save: SeriesSave; arenaIssue?: true; }
  | { kind: "corrupt" | "incompatible"; raw: string }
  | { kind: "unavailable" };

export function hasArchive(save: SeriesSave) {
  return !!save.archive || !!save.signings.length || !!collectionTotals(save.collection).total ||
    !!Object.keys(save.packs.unopened).length || !!save.packs.receipt || !!save.rewards.processed.length;
}

function validProgress(save: SeriesSave) {
  const { teams, series, clubs, campaignSlot, signing } = save;
  if (!Array.isArray(clubs) || teams.length !== clubs.length || clubs.length > slots.length ||
      new Set(clubs.map(c => c.slot)).size !== clubs.length ||
      !teams.every(team => isCoreRoster(team.roster) && clubs.some(c => c.teamId === team.id && validClub(c, team.roster)))) return false;
  if (new Set(teams.map(team => team.id)).size !== teams.length ||
      new Set(teams.map(team => team.foundingSeriesId)).size !== teams.length ||
      teams.some(team => team.foundingSeriesId === series?.id)) return false;
  if (save.competition !== undefined && !validContest(save.competition, teams, clubs)) return false;
  const receipts = clubs.flatMap((c: Club) => c.rewards.processed.map(r => r.matchId));
  if (new Set(receipts).size !== receipts.length || save.rewards.processed.some(r => receipts.includes(r.matchId))) return false;
  if (reserved(series)) {
    if (!slots.some(n => n === campaignSlot) || clubs.some(c => c.slot === campaignSlot)) return false;
  } else if (campaignSlot !== undefined) return false;
  if (save.registrationStep !== undefined) {
    if (!signing || typeof signing !== "object") return false;
    if (save.registrationStep !== ("cards" in signing ? "broadcast" : "review")) return false;
  }
  if (series?.status !== "qualified") return signing === undefined;
  if (series.draft.rules !== "foundations") return signing === "legacy";
  return signing === "pending" || !!signing && typeof signing === "object" &&
    ("cards" in signing ? validOffer(signing, series.id, series.roster, "elite") : !!professionalRoster(series, signing));
}

export function createDraftSeriesStorage(access: () => StorageAccess, playtest = false) {
  const key = progressionStorageKey(draftSeriesStorageKey, playtest);
  return {
    match: () => createExhibitionSession(access, playtest).getSnapshot(),
    read(): StoredSeries {
      let raw: string | null;
      try { raw = access().getItem(key); } catch { return { kind: "unavailable" }; }
      if (raw === null) return { kind: "ready", raw, save: emptySeriesSave };
      try {
        const record = JSON.parse(raw);
        const value: unknown = record?.version >= 9 ? { ...record,
          packs: record.legacy?.packs, rewards: record.legacy?.rewards,
          signings: record.legacy?.signings, collection: record.legacy?.collection } : record;
        if (value && typeof value === "object" && "version" in value && Number.isInteger(value.version)) {
          if (typeof value.version !== "number" || value.version < 1 || value.version > version) return { kind: "incompatible", raw };
          if ("series" in value && (isDraftSeries(value.series) || (value.version >= 3 && value.series === null))) {
            const { series } = value;
            if (series?.roster) Object.freeze(series.roster);
            const save: SeriesSave = { ...emptySeriesSave, series };
            // Absent in older saves, including teams already on Road with zero matches.
            if ("pendingReview" in value && value.pendingReview === true &&
                series?.status === "active" && !series.currentMatch && !series.history.length)
              save.pendingReview = true;
            if (value.version >= 3) {
              if (!("teams" in value) || !Array.isArray(value.teams) ||
                  !("registration" in value) || (value.registration !== null && !isRegistrationDraft(value.registration, series)))
                return { kind: "corrupt", raw };
              const teams = value.teams.map((team) => restoreProfessionalTeam(team, Number(value.version) < 6));
              if (!teams.every((team) => team !== undefined) ||
                  new Set(teams.map((team) => team.id)).size !== teams.length ||
                  new Set(teams.map((team) => team.foundingSeriesId)).size !== teams.length ||
                  teams.some((team) => team.foundingSeriesId === series?.id)) return { kind: "corrupt", raw };
              save.teams = Object.freeze(teams);
              save.registration = value.registration;
            }
            if (value.version >= 4) {
              if (!("collection" in value) || !isCardCollection(value.collection)) return { kind: "corrupt", raw };
              save.collection = Object.freeze(value.collection);
            } else {
              // Older saves have disjoint registered founders and at most one unregistered qualification.
              const earned = save.teams.flatMap(({ foundingRoster }) => foundingRoster);
              if (series?.status === "qualified") earned.push(...series.roster);
              save.collection = acquireCards(emptyCollection, earned);
            }
            if (value.version >= 5) {
              if (!("packs" in value) || !isPackState(value.packs)) return { kind: "corrupt", raw };
              const { receipt } = value.packs;
              if (receipt) {
                const received = acquireCards(emptyCollection, receipt.cards);
                if (receipt.cards.some((id) => (save.collection[id] ?? 0) < received[id]!)) return { kind: "corrupt", raw };
              }
              save.packs = immutablePacks(value.packs);
            }
            if (value.version >= 8) {
              if (!("signings" in value) || !Array.isArray(value.signings)) return { kind: "corrupt", raw };
              const pending: Signing[] = [];
              for (const item of value.signings) {
                const team = save.teams.find(team => team.id === item?.teamId);
                if ((value.version < 9 && (!team || foundingRules(team.foundingRoster) !== "foundations")) || typeof item?.teamId !== "string" ||
                    !isEliteOffer(item.offer) || pending.some(entry => entry.teamId === item.teamId)) return { kind: "corrupt", raw };
                pending.push(Object.freeze({ teamId: item.teamId, offer: Object.freeze(item.offer) }));
              }
              save.signings = Object.freeze(pending);
            }
            if (value.version >= 7) {
              if (!("rewards" in value) || !isExhibitionRewards(value.rewards)) return { kind: "corrupt", raw };
              save.rewards = immutableExhibitionRewards(value.rewards);
            }
            if (value.version >= 9) {
              if (value.version === version) save.competition = record.competition;
              save.clubs = record.clubs;
              save.campaignSlot = record.campaignSlot;
              save.signing = record.signing;
              save.registrationStep = record.registrationStep;
              save.archive = record.archive;
              if (!validProgress(save) || (save.archive !== undefined && typeof save.archive !== "string"))
                return { kind: "corrupt", raw };
              save.clubs.forEach(c => {
                if (c.record) Object.freeze(c.record);
                Object.freeze(c.unopened);
                if (c.offer) { Object.freeze(c.offer.cards); Object.freeze(c.offer); }
                c.rewards.processed.forEach(Object.freeze);
                Object.freeze(c.rewards.processed);
                Object.freeze(c.rewards);
                Object.freeze(c);
              });
              Object.freeze(save.clubs);
              if (save.signing && typeof save.signing === "object") {
                if ("cards" in save.signing) Object.freeze(save.signing.cards);
                Object.freeze(save.signing);
              }
            } else {
              save.clubs = save.teams.map((team, i) => newClub(team.id, i + 1));
              if (reserved(series)) save.campaignSlot = save.teams.length + 1;
              if (series?.status === "qualified") save.signing = series.draft.rules === "foundations" ? "pending" : "legacy";
            }
            // Version 1 could save a prepared opponent but could never start the arena.
            if (value.version === 1 || !series) return { kind: "ready", raw, save };
            if (series.currentMatch) {
              const arena = "arena" in value && value.arena;
              if (arena && typeof arena === "object" && "seriesId" in arena && "matchId" in arena &&
                  "battle" in arena && arena.seriesId === series.id && arena.matchId === series.currentMatch.id &&
                  isSeriesBattle(series, { seriesId: series.id, matchId: series.currentMatch.id }, arena.battle) &&
                  arena.battle.phase !== "complete") {
                save.arena = { seriesId: series.id, matchId: series.currentMatch.id, battle: arena.battle };
              } else return { kind: "ready", raw, save, arenaIssue: true };
            } else if ("resultId" in value && typeof value.resultId === "string" && series.history.at(-1)?.id === value.resultId) {
              save.resultId = value.resultId;
              if (series.status === "disbanded" && series.reason === "defeats" &&
                  "pendingElimination" in value && value.pendingElimination === true) save.pendingElimination = true;
              // A TP.1 receipt still awaiting acknowledgement has never entered signing.
              if (typeof save.signing === "object" && "cards" in save.signing && !save.registration)
                save.registrationStep = "broadcast";
              if (series.status === "qualified" && !save.registration &&
                  "pendingCelebration" in value && value.pendingCelebration === true) save.pendingCelebration = true;
            }
            return { kind: "ready", raw, save };
          }
        }
      } catch { /* Keep the original unreadable data until confirmed replacement. */ }
      return { kind: "corrupt", raw };
    },
    replaceCorrupt(expected: string): boolean {
      // Keep the exact unreadable value outside the live save and its migrations.
      // A requested download alone cannot guarantee that the file was saved.
      try {
        const storage = access();
        const backup = `${key}.recovery.${Date.now()}`;
        if (storage.getItem(key) !== expected || storage.getItem(backup) !== null) return false;
        storage.setItem(backup, expected);
        if (storage.getItem(backup) !== expected || storage.getItem(key) !== expected) return false;
        storage.removeItem(key);
        return storage.getItem(key) === null;
      } catch {
        return false;
      }
    },
    write(save: SeriesSave, expected: string | null) {
      try {
        const storage = access();
        if (storage.getItem(key) !== expected) return { kind: "conflict" } as const;
        if (!validProgress(save)) return { kind: "invalid" } as const;
        const { collection, packs, rewards, signings, ...active } = save;
        const hasProgress = save.series || save.teams.length || hasArchive(save);
        const raw = hasProgress ? JSON.stringify({ version, ...active, legacy: { collection, packs, rewards, signings } }) : null;
        if (raw === null) storage.removeItem(key);
        else storage.setItem(key, raw);
        return { kind: "saved", raw } as const;
      } catch {
        return { kind: "unavailable" } as const;
      }
    },
  };
}

export type DraftSeriesStorage = ReturnType<typeof createDraftSeriesStorage>;
