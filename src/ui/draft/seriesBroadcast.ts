import { DRAFT_SERIES_TARGET, type DraftSeries } from "../../engine/draftSeries";
import type { DialogueSequence } from "../broadcast/dialogue";

export type LockedSeries = Exclude<DraftSeries, { status: "drafting" }>;

export const seriesScripts = {
  premiere: [
    { speaker: "max", text: "Your first fixture, Coach! The lights are hot and the insurance is strictly ornamental." },
    { speaker: "nikki", text: "The cameras love a bold opening. I prefer one that leaves you enough Players for the second turn." },
  ],
  firstWin: [
    { speaker: "max", text: "One win in the can. Shall I have wardrobe start fitting you for a champion's jacket?" },
    { speaker: "nikki", text: "Put the tape measure down, Max. They've got nine more matches to win." },
  ],
  firstLoss: [
    { speaker: "nikki", text: "That's one defeat. The roster gets a clean start next match. The record is less forgiving." },
    { speaker: "max", text: "We call that a comeback story. The sponsors already bought the ad break." },
  ],
  matchPoint: [
    { speaker: "max", text: "One more win and it's prime time, Coach. I've already told the network to clear the schedule." },
    { speaker: "nikki", text: "Good. They can use the extra airtime to replay the part where you forgot they still have to win." },
  ],
  lastChance: [
    { speaker: "nikki", text: "Two defeats. A draw buys time, but another loss ends the run." },
    { speaker: "max", text: "A cliffhanger! Finally, something the network can't cut to keep us on schedule." },
  ],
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

export function seriesCommentary(series: LockedSeries, preMatch: boolean, resultId: string | null): DialogueSequence | undefined {
  if (preMatch) return series.history.length === 0 ? seriesScripts.premiere : undefined;
  if (series.status === "qualified") return seriesScripts.qualified;
  if (series.status === "disbanded") return series.reason === "defeats" ? seriesScripts.eliminated : undefined;
  const result = resultBroadcast(series, resultId);
  if (result === "victory") {
    if (series.victories === DRAFT_SERIES_TARGET.victories - 1) return seriesScripts.matchPoint;
    if (series.victories === 1) return seriesScripts.firstWin;
  }
  if (result === "defeat") {
    if (series.defeats === DRAFT_SERIES_TARGET.defeats - 1) return seriesScripts.lastChance;
    if (series.defeats === 1) return seriesScripts.firstLoss;
  }
}
