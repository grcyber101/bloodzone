import { isDraftSeries, type DraftSeries } from "../../engine/draftSeries";

const key = "bloodzone.draft-series";
const version = 1;
type StorageAccess = Pick<Storage, "getItem" | "setItem" | "removeItem">;

type StoredSeries =
  | { kind: "ready"; raw: string | null; series: DraftSeries | null }
  | { kind: "corrupt" | "incompatible"; raw: string }
  | { kind: "unavailable" };

export function createDraftSeriesStorage(access: () => StorageAccess) {
  return {
    read(): StoredSeries {
      let raw: string | null;
      try { raw = access().getItem(key); } catch { return { kind: "unavailable" }; }
      if (raw === null) return { kind: "ready", raw, series: null };
      try {
        const value: unknown = JSON.parse(raw);
        if (value && typeof value === "object" && "version" in value && Number.isInteger(value.version)) {
          if (value.version !== version) return { kind: "incompatible", raw };
          if ("series" in value && isDraftSeries(value.series)) {
            if (value.series.roster) Object.freeze(value.series.roster);
            return { kind: "ready", raw, series: value.series };
          }
        }
      } catch { /* Keep the original unreadable data until confirmed replacement. */ }
      return { kind: "corrupt", raw };
    },
    write(series: DraftSeries | null, expected: string | null) {
      try {
        const storage = access();
        if (storage.getItem(key) !== expected) return { kind: "conflict" } as const;
        const raw = series ? JSON.stringify({ version, series }) : null;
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
