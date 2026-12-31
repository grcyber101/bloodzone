import type { DraftNightSession } from "../draft/draftNightSession";
import { eligibleFranchises, type Contest, type Stake } from "../../engine/competition";
import { createExhibitionMatch, isExhibitionMatch, isExhibitionTeam, type ExhibitionDifficulty, type ExhibitionMatch } from "../../engine/exhibition";
import type { ProfessionalTeam } from "../../engine/professionalTeam";
import { isCoreBattleCheckpoint } from "../../engine/seriesBattle";
import type { Battle } from "../../engine/types";
import { archiveSave, progressionStorageKey } from "../progressionStorageKey";

export const exhibitionStorageKey = "bloodzone.exhibition";
export const exhibitionSaveVersion = 2;
type Access = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Notice = "corrupt" | "incompatible" | "unavailable" | "changed";
type Snapshot = Readonly<{ match: ExhibitionMatch | null; contest?: Contest; historical?: boolean; rewardEligible: boolean; notice?: Notice }>;
type RewardPort = {
  record(matchId: string, outcome: Pick<Battle, "phase" | "winner">): boolean;
  nonVictory?(id: string): boolean;
  recorded(matchId: string): boolean;
};
const empty: Snapshot = { match: null, rewardEligible: false };

export function createExhibitionSession(access: () => Access, playtest = false,
  random: Parameters<typeof createExhibitionMatch>[3] = { profile: Math.random, offers: Math.random, selections: Math.random },
  makeId = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), (value) => value.toString(16).padStart(8, "0")).join(""), rewards?: RewardPort, coach?: DraftNightSession, previewId?: string) {
  const key = progressionStorageKey(exhibitionStorageKey, playtest);
  let snapshot = empty;
  let expected: string | null = null;
  const listeners = new Set<() => void>();

  function publish(next: Snapshot) {
    snapshot = next;
    listeners.forEach((listener) => listener());
  }

  function restore() {
    const contest = coach?.getSnapshot().competition;
    if (contest) {
      publish({ match: contest, contest, rewardEligible: false });
      return;
    }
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
      if (saved && typeof saved === "object" && "version" in saved && saved.version !== 1 && saved.version !== exhibitionSaveVersion) {
        publish({ ...empty, notice: "incompatible" });
        return;
      }
      if (saved && typeof saved === "object" && "version" in saved && (saved.version === 1 || saved.version === exhibitionSaveVersion) &&
          "match" in saved && isExhibitionMatch(saved.match) && !("stake" in saved.match)) {
        const victory = saved.match.battle.phase === "complete" && saved.match.battle.winner === "blue";
        // Version 1 has no durable eligibility marker, even for a completed win.
        if (saved.version === exhibitionSaveVersion &&
            (!("rewardEligible" in saved) || saved.rewardEligible !== victory)) {
          publish({ ...empty, notice: "corrupt" });
          return;
        }
        publish({ historical: victory && !("recordOnly" in saved), match: { ...saved.match, roster: Object.freeze([...saved.match.roster]) },
          rewardEligible: saved.version === exhibitionSaveVersion && victory });
        return;
      }
    } catch { /* Leave the underlying save intact for explicit recovery. */ }
    publish({ ...empty, notice: "corrupt" });
  }

  function save(match: ExhibitionMatch | null, rewardEligible = false) {
    try {
      const storage = access();
      if (storage.getItem(key) !== expected) {
        // Keep a mounted arena's checkpoint identity until the Coach exits.
        publish({ ...snapshot, notice: "changed" });
        return false;
      }
      const raw = match ? JSON.stringify({ version: exhibitionSaveVersion, match, rewardEligible, recordOnly: true }) : null;
      if (raw === null) storage.removeItem(key);
      else storage.setItem(key, raw);
      expected = raw;
      publish({ match, rewardEligible });
      return true;
    } catch {
      publish({ ...snapshot, notice: "unavailable" });
      return false;
    }
  }

  function processReward() {
    if (snapshot.contest) return true;
    const { match, rewardEligible } = snapshot;
    if (match?.battle.phase === "complete" && match.battle.winner !== "blue")
      return rewards?.nonVictory?.(match.id) ?? true;
    if (!match || !rewardEligible) return true;
    try {
      if (access().getItem(key) !== expected) {
        publish({ ...snapshot, notice: "changed" });
        return false;
      }
    } catch {
      publish({ ...snapshot, notice: "unavailable" });
      return false;
    }
    return rewards?.record(match.id, match.battle) ?? false;
  }

  function canDismissResult(match: ExhibitionMatch) {
    if (snapshot.rewardEligible ? rewards?.recorded(match.id) : processReward()) return true;
    publish({ ...snapshot, notice: "unavailable" });
    return false;
  }

  function canArchiveResult(shown: ExhibitionMatch) {
    return shown === snapshot.match && !!expected && !snapshot.contest && !snapshot.notice &&
      snapshot.rewardEligible && shown.battle.phase === "complete" && shown.battle.winner === "blue" &&
      !!coach?.missingRewardOwner(shown.teamId, shown.id);
  }

  function sync(success: boolean) {
    if (success) restore();
    else publish({ ...snapshot, notice: coach?.getSnapshot().notice === "changed" ? "changed" : "unavailable" });
    return success;
  }

  function compete(team: ProfessionalTeam, stake: Stake, replay?: string) {
    if (!coach || snapshot.notice || (snapshot.match && snapshot.match.id !== replay)) return;
    const pool = eligibleFranchises(stake);
    const index = playtest && previewId ? pool.findIndex(f => f.id === previewId) : -1;
    const entry = coach.startContest(team.id, stake, replay, index < 0 ? undefined : (index + .5) / pool.length);
    sync(!!entry);
    return entry;
  }

  restore();
  return {
    compete,
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    refresh: restore,
    canArchiveResult,
    archiveResult(shown: ExhibitionMatch) {
      if (!coach || !expected || !canArchiveResult(shown)) return false;
      if (!archiveSave(access, key, expected, () => coach.missingRewardOwner(shown.teamId, shown.id, true))) return false;
      restore();
      return true;
    },
    open() {
      coach?.open();
      restore();
      processReward();
    },
    processReward,
    start(team: ProfessionalTeam, difficulty: ExhibitionDifficulty) {
      if (snapshot.match || snapshot.notice === "corrupt" || snapshot.notice === "incompatible") return;
      if (coach) return compete(team, 0);
      const next = createExhibitionMatch(makeId(), team, difficulty, random);
      return save(next) ? next : undefined;
    },
    replay(id: string, team: ProfessionalTeam | undefined) {
      const { match } = snapshot;
      if (match?.id !== id || match.battle.phase !== "complete" || !isExhibitionTeam(match, team) || !canDismissResult(match)) return;
      if (coach) {
        if (snapshot.contest) return compete(team, 0, id);
        if (!save(null)) return;
        return compete(team, 0);
      }
      const next = createExhibitionMatch(makeId(), team, match.difficulty, random);
      return next.id !== id && save(next) ? next : undefined;
    },
    checkpoint(id: string, previous: Battle, battle: Battle) {
      const { match } = snapshot;
      if (match?.id !== id || match.battle !== previous || previous.phase === "complete") return false;
      if (snapshot.contest && coach) return sync(coach.checkpointContest(id, previous, battle));
      const eligible = battle.phase === "complete" && battle.winner === "blue";
      if (!isCoreBattleCheckpoint({ blue: match.roster, red: match.opponent.roster }, battle, previous) ||
          !save({ ...match, battle }, eligible)) return false;
      if (battle.phase === "complete") processReward();
      return true;
    },
    close(id: string, completed: boolean) {
      const { match } = snapshot;
      if (snapshot.contest && coach) {
        if (!match || match.id !== id || completed !== (match.battle.phase === "complete")) return false;
        return sync(completed ? coach.dismissContest(id) : coach.checkpointContest(id, match.battle, "abandon"));
      }
      return match?.id === id && (match.battle.phase === "complete") === completed && (!completed || canDismissResult(match)) && save(null);
    },
    resetUnreadable() {
      return (snapshot.notice === "corrupt" || snapshot.notice === "incompatible") && save(null);
    },
  };
}

export type ExhibitionSession = ReturnType<typeof createExhibitionSession>;
