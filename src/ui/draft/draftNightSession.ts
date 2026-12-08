import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { beginSeriesDraft, createSeriesBattle, disbandSeries, prepareSeriesMatch, recordSeriesResult, selectSeriesCard, type DraftSeries } from "../../engine/draftSeries";
import { isCurrentFixture, isSeriesBattle, type SeriesFixture } from "../../engine/seriesBattle";
import type { TeamDraftState } from "../../engine/teamDraft";
import type { Battle } from "../../engine/types";
import { emptySeriesSave, type DraftSeriesStorage, type SeriesSave } from "./draftSeriesStorage";

export type DraftCardId = CoreCard["id"];

export function draftedRoster(draft: TeamDraftState) {
  return draft.picks.map((id, index) => ({ card: coreCardDefinition(id)!, position: index + 1 }));
}

type Notice = "unavailable" | "corrupt" | "incompatible" | "changed";
type Snapshot = SeriesSave & { notice?: Notice; arenaIssue?: true };

function seriesId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16).padStart(8, "0")).join("");
}

export function createDraftNightSession(random: () => number, storage?: DraftSeriesStorage, now = Date.now, id = seriesId) {
  let snapshot: Snapshot = emptySeriesSave;
  let saved: string | null = null;
  let unsaved = false;
  const listeners = new Set<() => void>();

  function publish(next: Snapshot) {
    snapshot = next;
    listeners.forEach((listener) => listener());
  }

  function restore(changed = false) {
    const loaded = storage?.read();
    if (!loaded) return;
    if (loaded.kind === "unavailable") {
      if (snapshot.notice !== "corrupt" && snapshot.notice !== "incompatible")
        publish({ ...snapshot, notice: "unavailable" });
      return;
    }
    saved = loaded.raw;
    unsaved = false;
    if (loaded.kind === "ready") publish({ ...loaded.save, arenaIssue: loaded.arenaIssue, notice: changed ? "changed" : undefined });
    else publish({ ...emptySeriesSave, notice: loaded.kind });
  }

  function save({ series, arena, resultId }: SeriesSave, requireDurability = false) {
    const result = storage?.write({ series, arena, resultId }, saved);
    if (result?.kind === "conflict") {
      restore(true);
      return false;
    }
    if (requireDurability && result?.kind === "unavailable") {
      publish({ ...snapshot, notice: "unavailable" });
      return false;
    }
    if (result?.kind === "saved") saved = result.raw;
    unsaved = result?.kind === "unavailable";
    publish({ series, arena, resultId, notice: unsaved ? "unavailable" : undefined });
    return true;
  }

  restore();

  return {
    getSnapshot: () => snapshot,
    getDraft: () => snapshot.series?.status === "disbanded" ? null : snapshot.series?.draft ?? null,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    open() {
      if (unsaved) save(snapshot);
      else restore();
    },
    start() {
      if (snapshot.notice === "corrupt" || snapshot.notice === "incompatible" ||
          (snapshot.series && snapshot.series.status !== "disbanded")) return;
      const series = beginSeriesDraft(snapshot.series, id(), now(), random);
      if (series) save({ ...emptySeriesSave, series });
    },
    pick(shown: TeamDraftState, cardId: DraftCardId) {
      const { series } = snapshot;
      if (!series || series.draft !== shown) return;
      const next = selectSeriesCard(series, cardId, now(), random);
      if (next && save({ ...emptySeriesSave, series: next })) return next.draft;
    },
    disband(shown: DraftSeries) {
      if (shown !== snapshot.series) return false;
      const next = disbandSeries(shown, now());
      return !!next && save({ ...emptySeriesSave, series: next }, !!snapshot.arena || !!snapshot.arenaIssue);
    },
    openMatch(random: Parameters<typeof prepareSeriesMatch>[3]) {
      const { series, arena, arenaIssue, resultId } = snapshot;
      if (series?.status !== "active" || arenaIssue || resultId) return;
      if (arena && series.currentMatch) return { arena, profile: series.currentMatch.opponent.profile, resumed: true };
      const prepared = series.currentMatch ? series : prepareSeriesMatch(series, id(), now(), random);
      if (prepared?.status !== "active" || !prepared.currentMatch) return;
      const { id: matchId, opponent } = prepared.currentMatch;
      const fresh = createSeriesBattle(prepared, matchId)!;
      const checkpoint = { seriesId: prepared.id, matchId, battle: fresh };
      if (save({ ...emptySeriesSave, series: prepared, arena: checkpoint }, true))
        return { arena: checkpoint, profile: opponent.profile, resumed: !!series.currentMatch };
    },
    commitBattle(fixture: SeriesFixture, previous: Battle, battle: Battle) {
      const { series, arena } = snapshot;
      if (!series || !arena || arena.battle !== previous || !isCurrentFixture(series, fixture) ||
          !isSeriesBattle(series, fixture, battle)) return false;
      if (battle.phase !== "complete") return save({
        ...snapshot, series: { ...series, updatedAt: Math.max(now(), series.updatedAt) }, arena: { ...fixture, battle },
      }, true);
      const next = recordSeriesResult(series, fixture.matchId, battle, now());
      return !!next && save({ ...emptySeriesSave, series: next, resultId: fixture.matchId }, true);
    },
    acknowledgeResult(resultId: string) {
      return snapshot.resultId === resultId && save({ ...snapshot, resultId: null }, true);
    },
    resetCorruptSave() {
      return snapshot.notice === "corrupt" && save(emptySeriesSave);
    },
  };
}

export type DraftNightSession = ReturnType<typeof createDraftNightSession>;
