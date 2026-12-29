import type { Contest } from "../../engine/competition";

// Only show awards from a closed transaction. A draw returns the wager without a win receipt.
export function contestLine({settlement,stake,battle}: Pick<Contest,"settlement"|"stake"|"battle">) {
  if (settlement!=="settled" || !battle.winner) return;
  if (!stake) return "Scrim   •   No record or pack changes";
  const payout = battle.winner==="draw" ? stake : battle.winner==="blue" ? stake*2 : 0;
  return "Skirmish   •   Stake "+stake+"   /   Paid "+payout+"   /   Net "+(payout>stake?"+":"")+(payout-stake)+(Math.abs(payout-stake)===1?" pack":" packs");
}
