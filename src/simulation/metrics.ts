import { CORE_SET, coreCardDefinition } from "../engine/coreSet";
import type { Player } from "../engine/types";
import type { SeriesRecord } from "./experiments";
import { otherSlot, seats, type MatchRecord } from "./match";

type Outcome = "wins" | "losses" | "draws" | "timeouts";
type Counts = Record<Outcome, number>;
const counts = (): Counts => ({ wins: 0, losses: 0, draws: 0, timeouts: 0 });
const increment = (data: Record<string, number>, key: string) => { data[key] = (data[key] ?? 0) + 1; };
const ratio = (successes: number, total: number) => total ? successes / total : null;

export function teamOutcome(result: MatchRecord["result"], team: Player): Outcome {
  return result === "timeout" ? "timeouts" : result === "draw" ? "draws" : result === team ? "wins" : "losses";
}

function results(value: Counts) {
  const entries = value.wins + value.losses + value.draws + value.timeouts;
  return { ...value, entries, winRate: ratio(value.wins, entries), decisiveWinRate: ratio(value.wins, value.wins + value.losses) };
}

function distribution(values: number[]) {
  const ordered = [...values].sort((a, b) => a - b);
  const n = values.length;
  return { n, mean: ratio(values.reduce((sum, value) => sum + value, 0), n),
    median: n ? (ordered[Math.floor((n - 1) / 2)] + ordered[Math.floor(n / 2)]) / 2 : null,
    p95: ordered[Math.ceil(n * 0.95) - 1] ?? null, max: ordered.at(-1) ?? null };
}

function qualification(series: SeriesRecord[]) {
  const qualified = series.filter(({ status }) => status === "qualified").length;
  const eliminated = series.filter(({ status }) => status === "eliminated").length;
  const completed = qualified + eliminated;
  const rate = ratio(qualified, completed);
  // Wilson interval over independent completed series, conditional on completion.
  const z = 1.96;
  let interval: [number, number] | null = null;
  if (rate !== null) {
    const centre = (rate + z ** 2 / (2 * completed)) / (1 + z ** 2 / completed);
    const half = z * Math.sqrt(rate * (1 - rate) / completed + z ** 2 / (4 * completed ** 2)) / (1 + z ** 2 / completed);
    interval = [Math.max(0, centre - half), Math.min(1, centre + half)];
  }
  return { started: series.length, completed, qualified, eliminated, incomplete: series.length - completed,
    qualificationRate: rate, conditionalWilson95: interval };
}

export function summarize(matches: MatchRecord[], series: SeriesRecord[]) {
  const groups = new Map<string, { a: Counts; b: Counts; blocks: Set<number> }>();
  const attributes = new Map<string, Counts>();
  const cards = Object.fromEntries(CORE_SET.map(({ id, name, category }) => [id, {
    name, category, offers: 0, selected: 0, draftedRosters: 0, copies: 0, plays: 0, openingPlays: 0, included: counts(), used: counts(),
  }]));
  const seenDrafts = new Set<string>();
  const draftTimes: number[] = [];
  const rosterTypes: Record<string, number> = {};
  const actionCosts: Record<string, number> = {};
  const playersPerRoster: number[] = [];
  const unspent: number[] = [];
  const finalActions: number[] = [];
  const unused: number[] = [];
  const totals = { blueWins: 0, redWins: 0, draws: 0, timeouts: 0 };
  for (const match of matches) {
    if (match.result === "blue") totals.blueWins++;
    else if (match.result === "red") totals.redWins++;
    else if (match.result === "draw") totals.draws++;
    else totals.timeouts++;
    const group = groups.get(match.group) ?? { a: counts(), b: counts(), blocks: new Set<number>() };
    groups.set(match.group, group);
    group.blocks.add(match.block);
    for (const team of seats) {
      const slot = team === "blue" ? match.blue : otherSlot(match.blue);
      const coach = match.coaches[slot];
      const teamRecord = match.teams[team];
      const outcome = teamOutcome(match.result, team);
      group[slot][outcome]++;
      for (const key of [`seat/${team}`, `initiative/${team === match.first ? "first" : "second"}`,
        `drafting/${coach.profile.draftingIntelligence}`, `tactical/${coach.profile.tacticalIntelligence}`,
        `style/${coach.profile.playingStyle}`,
        ...(coach.draft ? [`draft-style/${coach.draft.profile.playingStyle}`] : [])]) {
        const bucket = attributes.get(key) ?? counts();
        bucket[outcome]++;
        attributes.set(key, bucket);
      }
      if (coach.draft && !seenDrafts.has(coach.draft.id)) {
        seenDrafts.add(coach.draft.id);
        draftTimes.push(coach.draft.milliseconds);
        for (const id of new Set(coach.draft.picks.map(({ choice }) => choice))) cards[id].draftedRosters++;
        for (const { offer, choice } of coach.draft.picks) {
          for (const id of offer) cards[id].offers++;
          cards[choice].selected++;
        }
      }
      playersPerRoster.push(coach.roster.filter((id) => coreCardDefinition(id)?.category === "Player").length);
      for (const id of coach.roster) {
        const card = coreCardDefinition(id)!;
        cards[card.id].copies++;
        increment(rosterTypes, card.category === "Player" ? card.classification : card.category);
        increment(actionCosts, String(card.cost));
      }
      for (const id of new Set(coach.roster)) cards[id as keyof typeof cards].included[outcome]++;
      for (const id of new Set(teamRecord.used)) cards[id as keyof typeof cards].used[outcome]++;
      for (const id of teamRecord.used) cards[id as keyof typeof cards].plays++;
      for (const id of teamRecord.openingUsed) cards[id as keyof typeof cards].openingPlays++;
      unspent.push(...teamRecord.unspentActions);
      finalActions.push(teamRecord.finalActions);
      unused.push(teamRecord.unused.length);
    }
  }

  const timeouts = matches.filter(({ result }) => result === "timeout");
  const teamEntries = matches.length * 2;
  const decisions = matches.flatMap(({ decisions }) => decisions);
  return {
    matches: matches.length,
    totals,
    groups: Object.fromEntries(Array.from(groups, ([key, data]) => [key, {
      independentBlocks: data.blocks.size, a: results(data.a), b: results(data.b),
    }])),
    by: Object.fromEntries(Array.from(attributes, ([key, value]) => [key, results(value)])),
    drafts: seenDrafts.size,
    cards: Object.fromEntries(Object.entries(cards).map(([id, value]) => {
      const { included, used, ...card } = value;
      return [id, { ...card, included: results(included), used: results(used),
        inclusionRate: ratio(results(included).entries, teamEntries), usagePerCopy: ratio(card.plays, card.copies),
        deploymentPerCopy: card.category === "Player" ? ratio(card.plays, card.copies) : null,
        selectedPerOffer: ratio(card.selected, card.offers), draftInclusionRate: ratio(card.draftedRosters, seenDrafts.size),
        picksPerDraft: ratio(card.selected, seenDrafts.size) }];
    })),
    rosters: { composition: rosterTypes, actionCosts, playersPerRoster: distribution(playersPerRoster) },
    resources: { unspentActionsPerTeamTurn: distribution(unspent), finalActions: distribution(finalActions), unused: distribution(unused) },
    duration: distribution(matches.map(({ turns }) => turns)),
    resolvedDuration: distribution(matches.filter(({ result }) => result !== "timeout").map(({ turns }) => turns)),
    longestQuietStreak: distribution(matches.map(({ longestQuietStreak }) => longestQuietStreak)),
    timeouts: { noDamage: timeouts.filter(({ lastDamageTurn }) => lastDamageTurn === null).length,
      repeatedFinalState: timeouts.filter(({ cyclePeriod }) => cyclePeriod !== null).length,
      turnsWithoutProgress: distribution(timeouts.map(({ turns, lastChangeTurn }) => turns - (lastChangeTurn ?? 0))) },
    decisionMs: {
      draft: distribution(draftTimes),
      setup: distribution(decisions.filter(({ stage }) => stage === "setup").map(({ milliseconds }) => milliseconds)),
      turn: distribution(decisions.filter(({ stage }) => stage === "turn").map(({ milliseconds }) => milliseconds)),
    },
    qualification: Object.fromEntries(Array.from(new Set(series.map(({ group }) => group)), (group) =>
      [group, qualification(series.filter((entry) => entry.group === group))])),
  };
}
