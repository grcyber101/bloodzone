import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { beginSeriesDraft, disbandSeries, prepareSeriesMatch, recordSeriesResult, selectSeriesCard, type DraftSeries } from "../../engine/draftSeries";
import type { TeamDraftState } from "../../engine/teamDraft";
import type { DraftSeriesStorage } from "./draftSeriesStorage";

export type DraftCardId = CoreCard["id"];

export function draftedRoster(draft: TeamDraftState) {
  return draft.picks.map((id, index) => ({ card: coreCardDefinition(id)!, position: index + 1 }));
}

type Notice = "unavailable" | "corrupt" | "incompatible" | "changed";
type Snapshot = { series: DraftSeries | null; notice?: Notice };

function seriesId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16).padStart(8, "0")).join("");
}

export function createDraftNightSession(random: () => number, storage?: DraftSeriesStorage, now = Date.now, id = seriesId) {
  let snapshot: Snapshot = { series: null };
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
    if (loaded.kind === "ready") publish({ series: loaded.series, notice: changed ? "changed" : undefined });
    else publish({ series: null, notice: loaded.kind });
  }

  function save(series: DraftSeries | null) {
    const result = storage?.write(series, saved);
    if (result?.kind === "conflict") {
      restore(true);
      return false;
    }
    if (result?.kind === "saved") saved = result.raw;
    unsaved = result?.kind === "unavailable";
    publish({ series, notice: unsaved ? "unavailable" : undefined });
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
      if (unsaved) save(snapshot.series);
      else restore();
    },
    start() {
      if (snapshot.notice === "corrupt" || snapshot.notice === "incompatible" ||
          (snapshot.series && snapshot.series.status !== "disbanded")) return;
      const series = beginSeriesDraft(snapshot.series, id(), now(), random);
      if (series) save(series);
    },
    pick(shown: TeamDraftState, cardId: DraftCardId) {
      const { series } = snapshot;
      if (!series || series.draft !== shown) return;
      const next = selectSeriesCard(series, cardId, now(), random);
      if (next && save(next)) return next.draft;
    },
    disband(shown: DraftSeries) {
      if (shown !== snapshot.series) return false;
      const next = disbandSeries(shown, now());
      return !!next && save(next);
    },
    prepareMatch(random: Parameters<typeof prepareSeriesMatch>[3]) {
      const { series } = snapshot;
      if (series?.status !== "active" || series.currentMatch) return;
      const next = prepareSeriesMatch(series, id(), now(), random);
      if (next?.status === "active" && save(next)) return next.currentMatch;
    },
    recordResult(matchId: string, battle: Parameters<typeof recordSeriesResult>[2]) {
      const { series } = snapshot;
      const next = series && recordSeriesResult(series, matchId, battle, now());
      return !!next && save(next);
    },
    resetCorruptSave() {
      return snapshot.notice === "corrupt" && save(null);
    },
  };
}

export type DraftNightSession = ReturnType<typeof createDraftNightSession>;
