import type { Contest } from "../../engine/competition";

// Only show awards from a closed transaction. A draw returns the wager without a win receipt.
type Receipt = Pick<Contest,"settlement"|"stake"|"battle">;

export function contestEffect({settlement,stake,battle}: Receipt) {
  if (settlement!=="settled" || !battle.winner) return;
  if (!stake) return "No record or pack changes";
  const payout = battle.winner==="draw" ? stake : battle.winner==="blue" ? stake*2 : 0;
  return "Stake "+stake+"   /   Paid "+payout+"   /   Net "+(payout>stake?"+":"")+(payout-stake)+(Math.abs(payout-stake)===1?" pack":" packs");
}

export function contestLine(contest: Receipt) {
  const effect = contestEffect(contest);
  return effect && (contest.stake ? "Skirmish" : "Scrim") + "   •   " + effect;
}
