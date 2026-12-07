import { playAIMatchTurn, playAISetup } from "../engine/ai";
import type { AICoachProfile } from "../engine/aiCoach";
import { assertValidBattle, createBattle } from "../engine/battle";
import type { CoreCard } from "../engine/coreSet";
import type { Battle, MatchWinner, Player, ResolutionEvent } from "../engine/types";

type CardId = CoreCard["id"];
export type DraftPick = { offer: readonly CardId[]; choice: CardId };
export type ProfiledRoster = {
  profile: AICoachProfile;
  roster: readonly string[];
  draft?: { id: string; profile: AICoachProfile; picks: DraftPick[]; milliseconds: number };
};
export type CoachSlot = "a" | "b";
export type MatchSetup = {
  group: string;
  block: number;
  blue: CoachSlot;
  first: Player;
  coaches: Record<CoachSlot, ProfiledRoster>;
};
export type MatchPlan = MatchSetup & { maxTurns: number };
type Timing = { stage: "setup" | "turn"; team: Player; milliseconds: number };
type TeamRecord = {
  used: string[];
  openingUsed: string[];
  unused: string[];
  finalActions: number;
  unspentActions: number[];
};
export type MatchRecord = MatchPlan & {
  result: MatchWinner | "timeout";
  turns: number;
  moves: number;
  shots: number;
  lastDamageTurn: number | null;
  lastChangeTurn: number | null;
  longestQuietStreak: number;
  cyclePeriod: number | null;
  remaining: Record<Player, { fighters: number; defence: number }>;
  teams: Record<Player, TeamRecord>;
  decisions: Timing[];
};

export const seats = ["blue", "red"] as const;
export const otherSlot = (slot: CoachSlot): CoachSlot => slot === "a" ? "b" : "a";

function consumedCards(before: Battle, after: Battle, team: Player) {
  const remaining = new Set(after.resources[team].hand.map(({ id }) => id));
  return before.resources[team].hand.filter(({ id }) => !remaining.has(id)).map(({ definitionId }) => definitionId);
}

// Ignore clocks and spent activations when diagnosing repeated board states.
function boardSignature(state: Battle) {
  return JSON.stringify({
    team: state.activeTeam,
    units: state.units.map(({ id, x, y, defence, attack, statuses, readyRound }) =>
      [id, x, y, defence, attack, statuses, readyRound]),
    terrain: state.terrain, obstacles: state.obstacles, resources: state.resources,
  });
}

export function simulateMatch(plan: MatchPlan, clock = () => performance.now()): MatchRecord {
  const { coaches, blue, first, maxTurns } = plan;
  if (!Number.isSafeInteger(maxTurns) || maxTurns < 0) throw new RangeError("Invalid match turn limit.");
  const entrants = { blue: coaches[blue], red: coaches[otherSlot(blue)] };
  const start = createBattle(8, 12, { core: { blue: entrants.blue.roster, red: entrants.red.roster } });
  const decisions: Timing[] = [];
  let state = start;
  const step = (stage: Timing["stage"]) => {
    const team = state.activeTeam;
    const begin = clock();
    const result = stage === "setup" ? playAISetup(state, () => first, entrants[team].profile)
      : playAIMatchTurn(state, entrants[team].profile);
    decisions.push({ stage, team, milliseconds: clock() - begin });
    if (result.error || result.state === state || (stage === "turn" && !result.state.winner &&
      (result.state.activation || result.state.activeTeam === team))) {
      throw new Error(`${plan.group}/${plan.block} ${team} ${stage}: ${result.error ?? "AI did not advance the match"}`);
    }
    assertValidBattle(result.state);
    return result;
  };
  for (const team of seats) {
    if (state.activeTeam !== team) throw new Error("Unexpected opening handover order.");
    state = step("setup").state;
  }
  if (state.phase === "setup") throw new Error("Both Coaches must finish opening setup.");

  const openingUsed = { blue: consumedCards(start, state, "blue"), red: consumedCards(start, state, "red") };
  const unspent = { blue: [] as number[], red: [] as number[] };
  let turns = 0;
  let moves = 0;
  let shots = 0;
  let lastDamageTurn: number | null = null;
  let lastChangeTurn: number | null = null;
  let longestQuietStreak = 0;
  let cyclePeriod: number | null = null;
  const signatures = new Map([[boardSignature(state), 0]]);
  while (!state.winner && turns < maxTurns) {
    const team = state.activeTeam;
    const result = step("turn");
    state = result.state;
    unspent[team].push(state.resources[team].actions);
    turns++;
    let changed = false;
    for (const event of result.events) {
      if (event.kind === "move") moves++;
      if (event.kind === "shot") shots++;
      if (event.damage?.actual) lastDamageTurn = turns;
      if (affectsProgress(event)) changed = true;
    }
    if (changed) lastChangeTurn = turns;
    else longestQuietStreak = Math.max(longestQuietStreak, turns - (lastChangeTurn ?? 0));
    const signature = boardSignature(state);
    const previous = signatures.get(signature);
    cyclePeriod = previous === undefined ? null : turns - previous;
    signatures.set(signature, turns);
  }

  const teamRecord = (team: Player): TeamRecord => ({
    used: consumedCards(start, state, team),
    openingUsed: openingUsed[team],
    unused: state.resources[team].hand.map(({ definitionId }) => definitionId),
    finalActions: state.resources[team].actions,
    unspentActions: unspent[team],
  });
  const remaining = (team: Player) => {
    const units = state.units.filter((unit) => unit.player === team);
    return { fighters: units.length, defence: units.reduce((total, unit) => total + unit.defence, 0) };
  };
  return { ...plan, result: state.winner ?? "timeout", turns, moves, shots, lastDamageTurn, lastChangeTurn, longestQuietStreak, cyclePeriod,
    remaining: { blue: remaining("blue"), red: remaining("red") },
    teams: { blue: teamRecord("blue"), red: teamRecord("red") }, decisions };
}

function affectsProgress(event: ResolutionEvent) {
  return event.kind === "card" || event.kind === "knockout" || !!event.damage?.actual || !!event.damage?.absorbed;
}
