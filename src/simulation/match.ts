import { playAIMatchTurn, playAISetup } from "../engine/ai";
import type { AICoachProfile } from "../engine/aiCoach";
import { assertValidBattle, createBattle } from "../engine/battle";
import { cardDefinition } from "../engine/cardDefinitions";
import { cardTargets } from "../engine/cards";
import type { CoreCard } from "../engine/coreSet";
import type { Battle, MatchWinner, OpeningActionBonus, Player, ResolutionEvent } from "../engine/types";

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
export type MatchPlan = MatchSetup & { maxTurns: number; openingActionBonus?: OpeningActionBonus; traceResources?: boolean };
export type SimulationAI = { playAISetup: typeof playAISetup; playAIMatchTurn: typeof playAIMatchTurn };
export type SimulationControllers = Partial<Record<CoachSlot, SimulationAI>>;
const currentAI = { playAISetup, playAIMatchTurn };
type Timing = { stage: "setup" | "turn"; team: Player; milliseconds: number };
type CombatMilestone = {
  turn: number;
  activeTeam: Player;
  sourceTeam: Player | null;
  sourceId: string;
  targetId: string;
  actual: number;
  trigger?: ResolutionEvent["trigger"];
};
type RoundTurn = {
  team: Player;
  available: number;
  spent: number;
  reinforcements: string[];
  damageInflicted: Record<Player, number>;
  damageTaken: Record<Player, number>;
  events: ReturnType<typeof traceEvent>[];
};
type TeamRecord = {
  used: string[];
  openingUsed: string[];
  openingSpent: number;
  unused: string[];
  finalActions: number;
  unspentActions: number[];
};
type RecruitmentRecord = {
  definitionId: string;
  cost: number;
  affordableTurns: number;
  legalTurns: number;
  deploymentTurn?: number;
  firstLegalTurn?: number;
  spentBelowCost?: { turn: number; from: number; to: number; plays: string[] };
};
export type MatchRecord = MatchPlan & {
  result: MatchWinner | "timeout";
  turns: number;
  moves: number;
  shots: number;
  lastDamageTurn: number | null;
  firstDamage: CombatMilestone | null;
  firstElimination: CombatMilestone | null;
  openingFormation: ReturnType<typeof openingFormation>;
  firstRound: RoundTurn[];
  lastChangeTurn: number | null;
  longestQuietStreak: number;
  cyclePeriod: number | null;
  remaining: Record<Player, { fighters: number; defence: number }>;
  teams: Record<Player, TeamRecord>;
  decisions: Timing[];
  recruitment?: Record<Player, Record<string, RecruitmentRecord>>;
};

export const seats = ["blue", "red"] as const;
export const otherSlot = (slot: CoachSlot): CoachSlot => slot === "a" ? "b" : "a";

function consumedCards(before: Battle, after: Battle, team: Player) {
  const remaining = new Set(after.resources[team].hand.map(({ id }) => id));
  return before.resources[team].hand.filter(({ id }) => !remaining.has(id));
}

function openingFormation(state: Battle) {
  return {
    units: state.units.map(({ id, player, kind, x, y, defence, attack }) => ({ id, player, kind, x, y, defence, attack })),
    terrain: state.terrain ?? [],
  };
}

function traceEvent({ kind, message, actions, trigger, damage }: ResolutionEvent) {
  return { kind, message, trigger, actions: actions.map(({ unitId, from, to }) => ({
    unitId, from: { x: from.x, y: from.y }, to: { x: to.x, y: to.y },
  })), ...(kind === "damage" && damage && { targetId: damage.targetId, actual: damage.actual, absorbed: damage.absorbed }) };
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

export function simulateMatch(plan: MatchPlan, clock = () => performance.now(), controllers: SimulationControllers = {}): MatchRecord {
  const { coaches, blue, first, maxTurns } = plan;
  if (!Number.isSafeInteger(maxTurns) || maxTurns < 0) throw new RangeError("Invalid match turn limit.");
  const entrants = { blue: coaches[blue], red: coaches[otherSlot(blue)] };
  const ai = { blue: controllers[blue] ?? currentAI, red: controllers[otherSlot(blue)] ?? currentAI };
  const start = createBattle(undefined, undefined, { core: { blue: entrants.blue.roster, red: entrants.red.roster } }, plan.openingActionBonus);
  const decisions: Timing[] = [];
  let state = start;
  const step = (stage: Timing["stage"]) => {
    const team = state.activeTeam;
    const begin = clock();
    const result = stage === "setup" ? ai[team].playAISetup(state, () => first, entrants[team].profile)
      : ai[team].playAIMatchTurn(state, entrants[team].profile);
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

  const opening = state;
  const recruitment = plan.traceResources ? recruitmentTrace(start, opening) : undefined;
  const firstRound: RoundTurn[] = [];
  const unspent = { blue: [] as number[], red: [] as number[] };
  let turns = 0;
  let moves = 0;
  let shots = 0;
  let lastDamageTurn: number | null = null;
  let firstDamage: CombatMilestone | null = null;
  let firstElimination: CombatMilestone | null = null;
  let lastChangeTurn: number | null = null;
  let longestQuietStreak = 0;
  let cyclePeriod: number | null = null;
  const signatures = new Map([[boardSignature(state), 0]]);
  while (!state.winner && turns < maxTurns) {
    const team = state.activeTeam;
    const preTurn = state;
    const available = preTurn.resources[team].actions;
    const result = step("turn");
    state = result.state;
    unspent[team].push(state.resources[team].actions);
    turns++;
    if (recruitment) recordRecruitmentTurn(recruitment[team], preTurn, state, team, turns, result.events);
    const roundTurn: RoundTurn | undefined = turns <= 2 ? {
      team, available, spent: available - state.resources[team].actions, reinforcements: [],
      damageInflicted: { blue: 0, red: 0 }, damageTaken: { blue: 0, red: 0 }, events: result.events.map(traceEvent),
    } : undefined;
    if (roundTurn) firstRound.push(roundTurn);
    let changed = false;
    for (const event of result.events) {
      if (event.kind === "move") moves++;
      if (event.kind === "shot") shots++;
      if (roundTurn && event.kind === "card") {
        const id = event.actions[0]?.unitId;
        if (id && event.state.units.some((unit) => unit.id === id)) roundTurn.reinforcements.push(id);
      }
      // The joint knockout frame repeats damage from the individual hit frames.
      const hit = event.kind === "damage" ? event.damage : undefined;
      if (hit?.actual) {
        const sourceTeam = hit.kind === "environment" ? null : hit.source.player;
        const targetTeam = hit.targetBefore.player;
        lastDamageTurn = turns;
        const milestone = { turn: turns, activeTeam: team, sourceTeam, sourceId: hit.source.id, targetId: hit.targetId,
          actual: hit.actual, trigger: event.trigger };
        firstDamage ??= milestone;
        if (hit.knockout) firstElimination ??= milestone;
        if (roundTurn) {
          roundTurn.damageTaken[targetTeam] += hit.actual;
          if (sourceTeam && sourceTeam !== targetTeam) roundTurn.damageInflicted[sourceTeam] += hit.actual;
        }
      }
      if (affectsProgress(event)) changed = true;
    }
    if (changed) lastChangeTurn = turns;
    else longestQuietStreak = Math.max(longestQuietStreak, turns - (lastChangeTurn ?? 0));
    const signature = boardSignature(state);
    const previous = signatures.get(signature);
    cyclePeriod = previous === undefined ? null : turns - previous;
    signatures.set(signature, turns);
  }

  const teamRecord = (team: Player): TeamRecord => {
    const openingCards = consumedCards(start, opening, team);
    return {
      used: consumedCards(start, state, team).map(({ definitionId }) => definitionId),
      openingUsed: openingCards.map(({ definitionId }) => definitionId),
      openingSpent: openingCards.reduce((spent, card) => spent + cardDefinition(card).cost, 0),
      unused: state.resources[team].hand.map(({ definitionId }) => definitionId),
      finalActions: state.resources[team].actions,
      unspentActions: unspent[team],
    };
  };
  const remaining = (team: Player) => {
    const units = state.units.filter((unit) => unit.player === team);
    return { fighters: units.length, defence: units.reduce((total, unit) => total + unit.defence, 0) };
  };
  return { ...plan, result: state.winner ?? "timeout", turns, moves, shots, lastDamageTurn, lastChangeTurn, longestQuietStreak, cyclePeriod,
    firstDamage, firstElimination, openingFormation: openingFormation(opening), firstRound,
    remaining: { blue: remaining("blue"), red: remaining("red") },
    teams: { blue: teamRecord("blue"), red: teamRecord("red") }, decisions, ...(recruitment && { recruitment }) };
}

function affectsProgress(event: ResolutionEvent) {
  return event.kind === "card" || event.kind === "knockout" || !!event.damage?.actual || !!event.damage?.absorbed;
}

function recruitmentTrace(start: Battle, revealed: Battle) {
  const traces = (team: Player): Record<string, RecruitmentRecord> => {
    const deployed = new Set(consumedCards(start, revealed, team).map(({ id }) => id));
    return Object.fromEntries(start.resources[team].hand.flatMap((card) => {
      const { cost, effect } = cardDefinition(card);
      return effect.type === "deploy" && cost >= 4 ? [[card.id, {
        definitionId: card.definitionId, cost, affordableTurns: 0, legalTurns: 0,
        ...(deployed.has(card.id) && { deploymentTurn: 0 }),
      }]] : [];
    }));
  };
  return { blue: traces("blue"), red: traces("red") };
}

function recordRecruitmentTurn(trace: Record<string, RecruitmentRecord>, before: Battle, after: Battle,
  team: Player, turn: number, events: ResolutionEvent[]) {
  const { actions, hand } = before.resources[team];
  const played = consumedCards(before, after, team);
  const meaningfulFrames = events.filter(({ state }) => state.phase === "combat" && state.activeTeam === team && !state.activation);
  for (const { id } of hand) {
    const entry = trace[id];
    if (!entry || actions < entry.cost) continue;
    entry.affordableTurns++;
    const deployed = played.some((card) => card.id === id);
    const legal = deployed || cardTargets(before, id).length > 0 ||
      meaningfulFrames.some(({ state }) => state.resources[team].actions >= entry.cost && cardTargets(state, id).length > 0);
    if (legal) {
      entry.legalTurns++;
      entry.firstLegalTurn ??= turn;
    }
    if (deployed) entry.deploymentTurn = turn;
    else if (legal && after.resources[team].actions < entry.cost && played.length) {
      entry.spentBelowCost ??= { turn, from: actions, to: after.resources[team].actions, plays: played.map(({ definitionId }) => definitionId) };
    }
  }
}
