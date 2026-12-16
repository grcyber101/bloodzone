import { acquireCards, collectionTotals, emptyCollection, isCardCollection, type CardCollection } from "../../engine/cardCollection";
import { emptyPacks, immutablePacks, isPackState, type PackState } from "../../engine/cardPacks";
import { isDraftSeries, type DraftSeries } from "../../engine/draftSeries";
import { emptyExhibitionRewards, immutableExhibitionRewards, isExhibitionRewards, type ExhibitionRewards } from "../../engine/exhibitionRewards";
import { isRegistrationDraft, restoreProfessionalTeam, unownedProfessionalRosters, type ProfessionalTeam, type RegistrationDraft } from "../../engine/professionalTeam";
import { isSeriesBattle, type SeriesArena } from "../../engine/seriesBattle";
import { foundingRules, isEliteOffer, type TeamDraftState } from "../../engine/teamDraft";
import { progressionStorageKey } from "../progressionStorageKey";

const version = 8;
export type Signing = Readonly<{ teamId: string; offer: TeamDraftState["picks"] }>;
type StorageAccess = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type SeriesSave = {
  series: DraftSeries | null;
  pendingReview?: true;
  pendingCelebration?: true;
  arena: SeriesArena | null;
  resultId: string | null;
  teams: readonly ProfessionalTeam[];
  signings: readonly Signing[];
  registration: RegistrationDraft | null;
  collection: CardCollection;
  packs: PackState;
  rewards: ExhibitionRewards;
};
export const emptySeriesSave: SeriesSave = { series: null, arena: null, resultId: null, teams: [], signings: [], registration: null, collection: emptyCollection, packs: emptyPacks, rewards: emptyExhibitionRewards };
export const draftSeriesStorageKey = "bloodzone.draft-series";

type StoredSeries =
  | { kind: "ready"; raw: string | null; save: SeriesSave; arenaIssue?: true; rosterIssues?: readonly string[] }
  | { kind: "corrupt" | "incompatible"; raw: string }
  | { kind: "unavailable" };

export function createDraftSeriesStorage(access: () => StorageAccess, playtest = false) {
  const key = progressionStorageKey(draftSeriesStorageKey, playtest);
  return {
    read(): StoredSeries {
      let raw: string | null;
      try { raw = access().getItem(key); } catch { return { kind: "unavailable" }; }
      if (raw === null) return { kind: "ready", raw, save: emptySeriesSave };
      try {
        const value: unknown = JSON.parse(raw);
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
                if (!team || foundingRules(team.foundingRoster) !== "foundations" ||
                    !isEliteOffer(item.offer) || pending.some(entry => entry.teamId === team.id)) return { kind: "corrupt", raw };
                pending.push(Object.freeze({ teamId: team.id, offer: Object.freeze(item.offer) }));
              }
              save.signings = Object.freeze(pending);
            }
            if (value.version >= 7) {
              if (!("rewards" in value) || !isExhibitionRewards(value.rewards)) return { kind: "corrupt", raw };
              save.rewards = immutableExhibitionRewards(value.rewards);
            }
            const unowned = unownedProfessionalRosters(save.teams, save.collection);
            const rosterIssues = unowned.length ? unowned : undefined;
            // Version 1 could save a prepared opponent but could never start the arena.
            if (value.version === 1 || !series) return { kind: "ready", raw, save, rosterIssues };
            if (series.currentMatch) {
              const arena = "arena" in value && value.arena;
              if (arena && typeof arena === "object" && "seriesId" in arena && "matchId" in arena &&
                  "battle" in arena && arena.seriesId === series.id && arena.matchId === series.currentMatch.id &&
                  isSeriesBattle(series, { seriesId: series.id, matchId: series.currentMatch.id }, arena.battle) &&
                  arena.battle.phase !== "complete") {
                save.arena = { seriesId: series.id, matchId: series.currentMatch.id, battle: arena.battle };
              } else return { kind: "ready", raw, save, arenaIssue: true, rosterIssues };
            } else if ("resultId" in value && typeof value.resultId === "string" && series.history.at(-1)?.id === value.resultId) {
              save.resultId = value.resultId;
              if (series.status === "qualified" && !save.registration &&
                  "pendingCelebration" in value && value.pendingCelebration === true) save.pendingCelebration = true;
            }
            return { kind: "ready", raw, save, rosterIssues };
          }
        }
      } catch { /* Keep the original unreadable data until confirmed replacement. */ }
      return { kind: "corrupt", raw };
    },
    write(save: SeriesSave, expected: string | null) {
      try {
        const storage = access();
        if (storage.getItem(key) !== expected) return { kind: "conflict" } as const;
        const hasProgress = save.series || save.teams.length || collectionTotals(save.collection).total ||
          Object.keys(save.packs.unopened).length || save.packs.receipt || save.rewards.processed.length;
        const raw = hasProgress ? JSON.stringify({ version, ...save }) : null;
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
