import { awardUnopenedPacks, type PackInventory } from "./cardPacks";
import type { Battle } from "./types";

// Historical v2 receipts only. No new match earns progress.
export const EXHIBITION_REWARD = { victoriesPerPack: 3, packId: "core-pack" } as const;

export type VictoryReward = Readonly<{ matchId: string; remaining: number; packsEarned: number }>;
export type ExhibitionRewards = Readonly<{ progress: number; processed: readonly VictoryReward[] }>;
export const emptyExhibitionRewards: ExhibitionRewards = Object.freeze({ progress: 0, processed: Object.freeze([]) });

export function rewardForMatch(rewards: ExhibitionRewards, matchId: string) {
  return rewards.processed.find((receipt) => receipt.matchId === matchId);
}

export function applyExhibitionOutcome(rewards: ExhibitionRewards, unopened: PackInventory, matchId: string,
  outcome: Pick<Battle, "phase" | "winner">, historical = false) {
  if (!matchId.trim() || outcome.phase !== "complete" || outcome.winner !== "blue") return;
  const existing = rewardForMatch(rewards, matchId);
  if (existing) return { rewards, unopened, receipt: existing };
  const total = rewards.progress + Number(historical);
  if (!Number.isSafeInteger(total)) return;
  const packsEarned = historical ? Math.floor(total / EXHIBITION_REWARD.victoriesPerPack) : 0;
  const remaining = historical ? total % EXHIBITION_REWARD.victoriesPerPack : rewards.progress;
  const nextInventory = packsEarned ? awardUnopenedPacks(unopened, EXHIBITION_REWARD.packId, packsEarned) : unopened;
  if (!nextInventory) return;
  const receipt = Object.freeze({ matchId, remaining, packsEarned });
  return {
    rewards: Object.freeze({ progress: remaining, processed: Object.freeze([...rewards.processed, receipt]) }),
    unopened: nextInventory, receipt,
  };
}

const isCount = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;

export function isExhibitionRewards(value: unknown): value is ExhibitionRewards {
  if (!value || typeof value !== "object" || !("progress" in value) || !isCount(value.progress) ||
      !("processed" in value) || !Array.isArray(value.processed)) return false;
  const ids = new Set<string>();
  for (const receipt of value.processed as unknown[]) {
    if (!receipt || typeof receipt !== "object" || !("matchId" in receipt) ||
        typeof receipt.matchId !== "string" || !receipt.matchId.trim() || ids.has(receipt.matchId) ||
        !("remaining" in receipt) || !isCount(receipt.remaining) ||
        !("packsEarned" in receipt) || !isCount(receipt.packsEarned)) return false;
    ids.add(receipt.matchId);
  }
  return value.progress === (value.processed.at(-1)?.remaining ?? 0);
}

export function immutableExhibitionRewards({ progress, processed }: ExhibitionRewards): ExhibitionRewards {
  return Object.freeze({ progress, processed: Object.freeze(processed.map((receipt) => Object.freeze({ ...receipt }))) });
}
