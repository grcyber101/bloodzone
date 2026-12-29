import { qualifyingProfile, createAICoachProfile, draftRoster, type AICoachProfile, type AIPlayingStyle } from "../engine/aiCoach";
import { validateCoreDeck } from "../engine/coreSet";
import { otherTeam } from "../engine/config";
import type { OpeningActionBonus, Player } from "../engine/types";
import { otherSlot, simulateMatch, type MatchRecord, type MatchSetup, type ProfiledRoster, type SimulationControllers } from "./match";
import { summarize } from "./metrics";

export const experiments = ["baseline", "drafting", "tactical", "styles", "core", "series"] as const;
export type Experiment = typeof experiments[number];
export const styles = ["Aggressive", "Defensive", "Tactical", "Balanced"] as const satisfies readonly AIPlayingStyle[];
type RosterChoice = "draft" | "reference" | readonly string[];
export type SimulationConfig = {
  seed: number;
  matches: number;
  maxTurns: number;
  experiment: Experiment;
  mirrored: boolean;
  first: Player | "random";
  openingActionBonus?: OpeningActionBonus;
  traceResources?: boolean;
  profileA?: Partial<AICoachProfile>;
  profileB?: Partial<AICoachProfile>;
  rosterA?: RosterChoice;
  rosterB?: RosterChoice;
};
export type SeriesRecord = {
  group: string;
  block: number;
  wins: number;
  losses: number;
  draws: number;
  timeouts: number;
  status: "qualified" | "eliminated" | "incomplete";
};

const reference = ["core-011", "core-012", "core-001", "core-003", "core-004", "core-007",
  "core-008", "core-016", "core-021", "core-025"] as const;
const middle: AICoachProfile = { draftingIntelligence: 55, tacticalIntelligence: 55, playingStyle: "Balanced" };
const intelligencePairs = [[25, 55], [55, 85], [25, 85]] as const;
const stylePairs = styles.flatMap((a, index) => styles.slice(index + 1).map((b) => [a, b] as const));
const seriesRules = { wins: 10, losses: 3, attemptCap: 24 };

// Named streams keep profile, offers, selection and seating independent.
function stream(seed: number, path: string) {
  let state = 2166136261 ^ seed;
  for (const letter of path) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let bits = Math.imul(state ^ (state >>> 15), state | 1);
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61);
    return ((bits ^ (bits >>> 14)) >>> 0) / 2 ** 32;
  };
}

function entrant(config: SimulationConfig, profile: AICoachProfile, choice: RosterChoice, id: string, clock: () => number): ProfiledRoster {
  if (choice !== "draft") return { profile, roster: choice === "reference" ? reference : choice };
  const picks: NonNullable<ProfiledRoster["draft"]>["picks"] = [];
  const begin = clock();
  const roster = draftRoster(profile, {
    offers: stream(config.seed, `${id}/offers`), selections: stream(config.seed, `${id}/selections`),
  }, (offer, selected) => picks.push({ offer, choice: selected }));
  return { profile, roster, draft: { id, profile, picks, milliseconds: clock() - begin } };
}

function matchups(config: SimulationConfig, block: number, clock: () => number) {
  const id = `${config.experiment}/${block}`;
  let group: string = config.experiment;
  let a = middle;
  let b = middle;
  let shared = false;
  switch (config.experiment) {
    case "baseline":
      shared = true;
      break;
    case "drafting":
    case "tactical": {
      const [low, high] = intelligencePairs[block % intelligencePairs.length];
      group = `${config.experiment}/${low}-${high}`;
      const attribute = config.experiment === "drafting" ? "draftingIntelligence" : "tacticalIntelligence";
      a = { ...middle, [attribute]: low };
      b = { ...middle, [attribute]: high };
      shared = config.experiment === "tactical";
      break;
    }
    case "styles": {
      const drafting = Math.floor(block / stylePairs.length) % 2 === 1;
      const [styleA, styleB] = stylePairs[block % stylePairs.length];
      group = `styles/${drafting ? "drafting" : "tactical"}/${styleA}-${styleB}`;
      a = { ...middle, playingStyle: styleA };
      b = { ...middle, playingStyle: styleB };
      shared = !drafting;
      break;
    }
    case "core": {
      const roll = (slot: string) => createAICoachProfile(Math.floor(stream(config.seed, `${id}/${slot}/band`)() * 10),
        stream(config.seed, `${id}/${slot}/profile`));
      a = roll("a");
      b = roll("b");
      break;
    }
  }
  a = { ...a, ...config.profileA };
  b = { ...b, ...config.profileB };
  if (config.experiment === "baseline") b = a;
  if (config.experiment === "drafting") b = { ...b, tacticalIntelligence: a.tacticalIntelligence, playingStyle: a.playingStyle };
  if (config.experiment === "tactical") b = { ...b, draftingIntelligence: a.draftingIntelligence, playingStyle: a.playingStyle };
  if (config.experiment === "styles") {
    b = { ...b, draftingIntelligence: a.draftingIntelligence, tacticalIntelligence: a.tacticalIntelligence };
  }
  const coachA = entrant(config, a, config.rosterA ?? (config.experiment === "baseline" ? "reference" : "draft"), `${id}/a`, clock);
  const coachB = shared
    ? { ...coachA, profile: b }
    : entrant(config, b, config.rosterB ?? "draft", `${id}/b`, clock);
  if (config.experiment === "styles" && !shared) {
    coachA.profile = { ...a, playingStyle: "Balanced" };
    coachB.profile = { ...b, playingStyle: "Balanced" };
  }
  return { block, group, coaches: { a: coachA, b: coachB } };
}

export function scheduledMatches(config: SimulationConfig, clock = () => performance.now()): MatchSetup[] {
  if (config.experiment === "series") throw new Error("Series opponents depend on prior outcomes.");
  const size = config.mirrored ? 4 : 1;
  if (config.matches % size) throw new Error("Mirrored experiments require match counts divisible by four.");
  return Array.from({ length: config.matches / size }, (_, block): MatchSetup[] => {
    const base = matchups(config, block, clock);
    const roll = stream(config.seed, `${config.experiment}/${block}/seating`);
    const blue = roll() < 0.5 ? "a" : "b";
    const first = config.first !== "random" ? config.first : roll() < 0.5 ? "blue" : "red";
    return config.mirrored ? [
      { ...base, blue, first },
      { ...base, blue: otherSlot(blue), first: otherTeam(first) },
      { ...base, blue, first: otherTeam(first) },
      { ...base, blue: otherSlot(blue), first },
    ] : [{ ...base, blue, first }];
  }).flat();
}

function simulateSeries(config: SimulationConfig, records: MatchRecord[], clock: () => number, controllers: SimulationControllers) {
  const series: SeriesRecord[] = [];
  for (let block = 0; records.length < config.matches; block++) {
    const skill = config.profileA ? middle.tacticalIntelligence : [25, 55, 85][block % 3];
    const group = `series/${config.profileA ? "custom" : skill}`;
    const id = `series/${block}`;
    const subject = entrant(config, { ...middle, tacticalIntelligence: skill, draftingIntelligence: skill, ...config.profileA },
      config.rosterA ?? "draft", `${id}/a`, clock);
    const result: SeriesRecord = { group, block, wins: 0, losses: 0, draws: 0, timeouts: 0, status: "incomplete" };
    for (let attempt = 0; attempt < seriesRules.attemptCap && records.length < config.matches; attempt++) {
      const matchId = `${id}/${attempt}`;
      const profile = qualifyingProfile(result.wins, stream(config.seed, `${matchId}/b/profile`));
      const opponent = entrant(config, profile, config.rosterB ?? "draft", `${matchId}/b`, clock);
      const roll = stream(config.seed, `${matchId}/seating`);
      const blue = roll() < 0.5 ? "a" : "b";
      const first = config.first !== "random" ? config.first : roll() < 0.5 ? "blue" : "red";
      const match = simulateMatch({ maxTurns: config.maxTurns, openingActionBonus: config.openingActionBonus,
        traceResources: config.traceResources, block, group, blue, first, coaches: { a: subject, b: opponent } }, clock, controllers);
      records.push(match);
      if (match.result === "timeout") result.timeouts++;
      else if (match.result === "draw") result.draws++;
      else if ((match.result === "blue") === (blue === "a")) result.wins++;
      else result.losses++;
      if (result.wins === seriesRules.wins) result.status = "qualified";
      else if (result.losses === seriesRules.losses) result.status = "eliminated";
      if (result.status !== "incomplete") break;
    }
    series.push(result);
  }
  return series;
}

export function runExperiment(config: SimulationConfig, clock = () => performance.now(), controllers: SimulationControllers = {}) {
  if (!Number.isSafeInteger(config.seed) || config.seed < 0 || config.seed > 0xffffffff) throw new Error("Seed must be an unsigned 32-bit integer.");
  if (!Number.isSafeInteger(config.matches) || config.matches < 1) throw new Error("Match budget must be a positive integer.");
  if (!Number.isSafeInteger(config.maxTurns) || config.maxTurns < 0) throw new Error("Invalid match turn limit.");
  for (const profile of [config.profileA, config.profileB]) {
    for (const value of [profile?.draftingIntelligence, profile?.tacticalIntelligence]) {
      if (value !== undefined && (!Number.isInteger(value) || value < 0 || value > 100)) throw new Error("Invalid Coach intelligence.");
    }
    if (profile?.playingStyle !== undefined && !styles.includes(profile.playingStyle)) throw new Error("Invalid Coach style.");
  }
  if (config.experiment === "series" && config.mirrored) throw new Error("Series cannot be mirrored because each result changes the next opponent band.");
  if (config.experiment === "series" && config.profileB) throw new Error("Series opponent profiles always use the qualification bands.");
  for (const roster of [config.rosterA, config.rosterB]) {
    if (roster && typeof roster !== "string" && !validateCoreDeck(roster).valid) throw new Error("Invalid fixed Core Set roster.");
  }
  const records: MatchRecord[] = [];
  const series = config.experiment === "series" ? simulateSeries(config, records, clock, controllers) : [];
  if (config.experiment !== "series") {
    for (const match of scheduledMatches(config, clock)) records.push(simulateMatch({ ...match, maxTurns: config.maxTurns,
      openingActionBonus: config.openingActionBonus, traceResources: config.traceResources }, clock, controllers));
  }
  return { version: 1, config, records, series, summary: summarize(records, series) };
}
