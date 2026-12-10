import { createExhibitionMatch, isExhibitionMatch, isExhibitionTeam, type ExhibitionDifficulty, type ExhibitionMatch } from "../../engine/exhibition";
import type { ProfessionalTeam } from "../../engine/professionalTeam";
import { isBattleCheckpoint } from "../../engine/seriesBattle";
import { createBattle } from "../../engine/battle";
import type { Battle } from "../../engine/types";
import { progressionStorageKey } from "../progressionStorageKey";

export const exhibitionStorageKey = "bloodzone.exhibition";
const version = 1;
type Access = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Notice = "corrupt" | "incompatible" | "unavailable" | "changed";
type Snapshot = Readonly<{ match: ExhibitionMatch | null; notice?: Notice }>;
const empty: Snapshot = { match: null };

export function createExhibitionSession(access: () => Access, playtest = false,
  random: Parameters<typeof createExhibitionMatch>[3] = { profile: Math.random, offers: Math.random, selections: Math.random },
  makeId = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) => value.toString(16).padStart(8, "0")).join("")) {
  const key = progressionStorageKey(exhibitionStorageKey, playtest);
  let snapshot = empty;
  let expected: string | null = null;
  const listeners = new Set<() => void>();

  function publish(next: Snapshot) {
    snapshot = next;
    listeners.forEach((listener) => listener());
  }

  function restore() {
    try {
      expected = access().getItem(key);
    } catch {
      publish({ ...snapshot, notice: "unavailable" });
      return;
    }
    if (expected === null) {
      publish(empty);
      return;
    }
    try {
      const saved: unknown = JSON.parse(expected);
      if (saved && typeof saved === "object" && "version" in saved && saved.version !== version) {
        publish({ ...empty, notice: "incompatible" });
        return;
      }
      if (saved && typeof saved === "object" && "version" in saved && saved.version === version &&
          "match" in saved && isExhibitionMatch(saved.match)) {
        publish({ match: { ...saved.match, roster: Object.freeze([...saved.match.roster]) } });
        return;
      }
    } catch { /* Leave the underlying save intact for explicit recovery. */ }
    publish({ ...empty, notice: "corrupt" });
  }

  function save(match: ExhibitionMatch | null) {
    try {
      const storage = access();
      if (storage.getItem(key) !== expected) {
        // Keep a mounted arena's checkpoint identity until the Coach exits.
        publish({ ...snapshot, notice: "changed" });
        return false;
      }
      const raw = match ? JSON.stringify({ version, match }) : null;
      if (raw === null) storage.removeItem(key);
      else storage.setItem(key, raw);
      expected = raw;
      publish({ match });
      return true;
    } catch {
      publish({ ...snapshot, notice: "unavailable" });
      return false;
    }
  }

  restore();
  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    open: () => restore(),
    start(team: ProfessionalTeam, difficulty: ExhibitionDifficulty) {
      if (snapshot.match || snapshot.notice === "corrupt" || snapshot.notice === "incompatible") return;
      const next = createExhibitionMatch(makeId(), team, difficulty, random);
      return save(next) ? next : undefined;
    },
    replay(id: string, team: ProfessionalTeam | undefined) {
      const { match } = snapshot;
      if (match?.id !== id || match.battle.phase !== "complete" || !isExhibitionTeam(match, team)) return;
      const next = createExhibitionMatch(makeId(), team, match.difficulty, random);
      return next.id !== id && save(next) ? next : undefined;
    },
    checkpoint(id: string, previous: Battle, battle: Battle) {
      const { match } = snapshot;
      if (match?.id !== id || match.battle !== previous || previous.phase === "complete") return false;
      const fresh = createBattle(undefined, undefined, { core: { blue: match.roster, red: match.opponent.roster } });
      return isBattleCheckpoint(fresh, battle) && save({ ...match, battle });
    },
    close(id: string, completed: boolean) {
      const { match } = snapshot;
      return match?.id === id && (match.battle.phase === "complete") === completed && save(null);
    },
    resetUnreadable() {
      return (snapshot.notice === "corrupt" || snapshot.notice === "incompatible") && save(null);
    },
  };
}

export type ExhibitionSession = ReturnType<typeof createExhibitionSession>;
