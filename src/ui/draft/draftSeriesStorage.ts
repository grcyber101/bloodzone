import { acquireCards, collectionTotals, emptyCollection, isCardCollection, type CardCollection } from "../../engine/cardCollection";
import { emptyPacks, immutablePacks, isPackState, type PackState } from "../../engine/cardPacks";
import { isDraftSeries, type DraftSeries } from "../../engine/draftSeries";
import { immutableProfessionalTeam, isProfessionalTeam, isRegistrationDraft, type ProfessionalTeam, type RegistrationDraft } from "../../engine/professionalTeam";
import { isSeriesBattle, type SeriesArena } from "../../engine/seriesBattle";
import { progressionStorageKey } from "../progressionStorageKey";

const version = 5;
type StorageAccess = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type SeriesSave = {
  series: DraftSeries | null;
  arena: SeriesArena | null;
  resultId: string | null;
  teams: readonly ProfessionalTeam[];
  registration: RegistrationDraft | null;
  collection: CardCollection;
  packs: PackState;
};
export const emptySeriesSave: SeriesSave = { series: null, arena: null, resultId: null, teams: [], registration: null, collection: emptyCollection, packs: emptyPacks };

type StoredSeries =
  | { kind: "ready"; raw: string | null; save: SeriesSave; arenaIssue?: true }
  | { kind: "corrupt" | "incompatible"; raw: string }
  | { kind: "unavailable" };

export function createDraftSeriesStorage(access: () => StorageAccess, playtest = false) {
  const key = progressionStorageKey("bloodzone.draft-series", playtest);
  return {
    read(): StoredSeries {
      let raw: string | null;
      try { raw = access().getItem(key); } catch { return { kind: "unavailable" }; }
      if (raw === null) return { kind: "ready", raw, save: emptySeriesSave };
      try {
        const value: unknown = JSON.parse(raw);
        if (value && typeof value === "object" && "version" in value && Number.isInteger(value.version)) {
          if (value.version !== 1 && value.version !== 2 && value.version !== 3 && value.version !== 4 && value.version !== version) return { kind: "incompatible", raw };
          if ("series" in value && (isDraftSeries(value.series) || (value.version >= 3 && value.series === null))) {
            const { series } = value;
            if (series?.roster) Object.freeze(series.roster);
            const save: SeriesSave = { ...emptySeriesSave, series };
            if (value.version >= 3) {
              if (!("teams" in value) || !Array.isArray(value.teams) || !value.teams.every(isProfessionalTeam) ||
                  new Set(value.teams.map((team) => team.id)).size !== value.teams.length ||
                  new Set(value.teams.map((team) => team.foundingSeriesId)).size !== value.teams.length ||
                  value.teams.some((team) => team.foundingSeriesId === series?.id) ||
                  !("registration" in value) || (value.registration !== null && !isRegistrationDraft(value.registration, series)))
                return { kind: "corrupt", raw };
              save.teams = Object.freeze(value.teams.map(immutableProfessionalTeam));
              save.registration = value.registration;
            }
            if (value.version >= 4) {
              if (!("collection" in value) || !isCardCollection(value.collection)) return { kind: "corrupt", raw };
              save.collection = Object.freeze(value.collection);
            } else {
              // Older saves have disjoint registered founders and at most one unregistered qualification.
              const earned = save.teams.flatMap(({ roster }) => roster);
              if (series?.status === "qualified") earned.push(...series.roster);
              save.collection = acquireCards(emptyCollection, earned);
            }
            if (value.version === version) {
              if (!("packs" in value) || !isPackState(value.packs)) return { kind: "corrupt", raw };
              const { receipt } = value.packs;
              if (receipt) {
                const received = acquireCards(emptyCollection, receipt.cards);
                if (receipt.cards.some((id) => (save.collection[id] ?? 0) < received[id]!)) return { kind: "corrupt", raw };
              }
              save.packs = immutablePacks(value.packs);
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
            }
            return { kind: "ready", raw, save };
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
          Object.keys(save.packs.unopened).length || save.packs.receipt;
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
