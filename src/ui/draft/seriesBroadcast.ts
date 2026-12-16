import type { DraftSeries } from "../../engine/draftSeries";
import type { DialogueSequence } from "../broadcast/dialogue";

export type LockedSeries = Exclude<DraftSeries, { status: "drafting" }>;

export const seriesScripts = {
  eliminated: [
    { speaker: "max", text: "That's a wrap, Coach. Our sponsors thank you for keeping the cameras busy." },
    { speaker: "nikki", text: "Three defeats. Back to the draft desk when you're ready. Your seat's still warm." },
  ],
  qualified: [
    { speaker: "max", text: "Ten wins, Coach! Hold that shot. You're looking at the birth of a professional franchise." },
    { speaker: "nikki", text: "Cards get collected. Teams get earned. You earned this one in the arena." },
    { speaker: "max", text: "Give them a name, give them colours, and for heaven's sake give the merchandise desk a head start." },
  ],
} satisfies Record<string, DialogueSequence>;

export function resultBroadcast(series: LockedSeries, resultId: string | null) {
  const latest = series.history.at(-1);
  return latest && latest.id === resultId ? latest.result : undefined;
}

export function seriesCommentary(series: LockedSeries): DialogueSequence | undefined {
  if (series.status === "qualified") return seriesScripts.qualified;
  if (series.status === "disbanded" && series.reason === "defeats") return seriesScripts.eliminated;
}
