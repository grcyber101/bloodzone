import { draftAICoach } from "./aiCoach";
import { createBattle } from "./battle";
import { RULES } from "./config";
import { createTeamDraft, isTeamDraftState, selectDraftCard, type DraftRules, type TeamDraftState } from "./teamDraft";
import type { Battle } from "./types";

export const DRAFT_SERIES_TARGET = { victories: 10, defeats: 3 } as const;
type Roster = TeamDraftState["picks"];
type Opponent = Readonly<ReturnType<typeof draftAICoach>>;
export type SeriesMatch = Readonly<{ id: string; opponent: Opponent; preparedAt: number }>;
type Result = "victory" | "defeat" | "draw";
type SeriesResult = SeriesMatch & Readonly<{ result: Result; finishedAt: number }>;
type Common = Readonly<{
  id: string;
  createdAt: number;
  updatedAt: number;
  draft: TeamDraftState;
  victories: number;
  defeats: number;
  draws: number;
  history: readonly SeriesResult[];
}>;

export type DraftSeries =
  | (Common & Readonly<{ status: "drafting"; roster: null; currentMatch: null }>)
  | (Common & Readonly<{ status: "active"; roster: Roster; currentMatch: SeriesMatch | null }>)
  | (Common & Readonly<{ status: "qualified"; roster: Roster; currentMatch: null }>)
  | (Common & Readonly<{ status: "disbanded"; roster: Roster; currentMatch: null; reason: "voluntary" | "defeats" }>);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const isId = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;
const isTime = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const isIntelligence = (value: unknown): value is number => isTime(value) && value <= 100;
const isResult = (value: unknown): value is Result => value === "victory" || value === "defeat" || value === "draw";

function isOpponent(opponent: unknown, rules: DraftRules): opponent is Opponent {
  if (!isRecord(opponent) || !isRecord(opponent.profile) ||
      !isTeamDraftState({ rules, picks: opponent.roster, offer: null })) return false;
  const { draftingIntelligence, tacticalIntelligence, playingStyle } = opponent.profile;
  return isIntelligence(draftingIntelligence) && isIntelligence(tacticalIntelligence) &&
    (playingStyle === "Aggressive" || playingStyle === "Defensive" || playingStyle === "Tactical" || playingStyle === "Balanced");
}

function isMatch(match: unknown, rules: DraftRules): match is SeriesMatch {
  return isRecord(match) && isId(match.id) && isTime(match.preparedAt) && isOpponent(match.opponent, rules);
}

function isMatchResult(match: unknown, rules: DraftRules): match is SeriesResult {
  return isMatch(match, rules) && "result" in match && isResult(match.result) && "finishedAt" in match && isTime(match.finishedAt);
}

/** Validate the ordered history as well as the current snapshot. */
export function isDraftSeries(value: unknown): value is DraftSeries {
  if (!isRecord(value)) return false;
  const { id, status, roster, draft, createdAt, updatedAt, history, currentMatch } = value;
  if (!isId(id) || !isTime(createdAt) || !isTime(updatedAt) || updatedAt < createdAt ||
      !isTeamDraftState(draft) || !Array.isArray(history)) return false;
  let victories = 0;
  let defeats = 0;
  let draws = 0;
  let previous = createdAt;
  const ids = new Set<string>();
  for (const match of history) {
    if (victories === DRAFT_SERIES_TARGET.victories || defeats === DRAFT_SERIES_TARGET.defeats ||
        !isMatchResult(match, draft.rules ?? "legacy") || ids.has(match.id) || match.preparedAt < previous ||
        match.finishedAt < match.preparedAt || match.finishedAt > updatedAt) return false;
    ids.add(match.id);
    previous = match.finishedAt;
    if (match.result === "victory") victories++;
    else if (match.result === "defeat") defeats++;
    else draws++;
  }
  if (value.victories !== victories || value.defeats !== defeats || value.draws !== draws) return false;
  if (status === "drafting") return roster === null && currentMatch === null && !!draft.offer && !history.length;
  if (draft.offer || !Array.isArray(roster) || roster.length !== draft.picks.length ||
      !draft.picks.every((card, index) => roster[index] === card)) return false;
  const qualified = victories === DRAFT_SERIES_TARGET.victories;
  const eliminated = defeats === DRAFT_SERIES_TARGET.defeats;
  if (status === "qualified") return qualified && currentMatch === null;
  if (status === "disbanded") return !qualified && currentMatch === null &&
    value.reason === (eliminated ? "defeats" : "voluntary");
  return status === "active" && !qualified && !eliminated && (currentMatch === null ||
    (isMatch(currentMatch, draft.rules ?? "legacy") && !ids.has(currentMatch.id) && currentMatch.preparedAt >= previous && currentMatch.preparedAt <= updatedAt));
}

export function beginSeriesDraft(previous: DraftSeries | null, id: string, now: number, random: () => number, rules: DraftRules = "foundations"): DraftSeries | undefined {
  if ((previous && (previous.status !== "disbanded" || previous.id === id)) || !isId(id) || !isTime(now)) return;
  return {
    status: "drafting", id, draft: createTeamDraft(random, rules), roster: null, currentMatch: null, history: [],
    victories: 0, defeats: 0, draws: 0, createdAt: now, updatedAt: now,
  };
}

export function selectSeriesCard(series: DraftSeries, cardId: string, now: number, random: () => number): DraftSeries | undefined {
  if (series.status !== "drafting" || !isTime(now)) return;
  const selection = selectDraftCard(series.draft, cardId, random);
  if (!selection.accepted) return;
  const draft = selection.state;
  const updated = { ...series, draft, updatedAt: Math.max(now, series.updatedAt) };
  // The tenth pick and the start of the series form one transition.
  return draft.offer ? updated : { ...updated, status: "active", roster: Object.freeze([...draft.picks]) };
}

export function prepareSeriesMatch(series: DraftSeries, id: string, now: number,
  random: Parameters<typeof draftAICoach>[1]): DraftSeries | undefined {
  if (series.status !== "active" || series.currentMatch || !isId(id) || !isTime(now) ||
      series.history.some((match) => match.id === id)) return;
  const preparedAt = Math.max(now, series.updatedAt);
  return { ...series, updatedAt: preparedAt, currentMatch: { id, preparedAt, opponent: draftAICoach(series.victories, random, series.draft.rules ?? "legacy") } };
}

/** Build a fresh match at preparation. Resuming a started match will need its saved arena snapshot. */
export function createSeriesBattle(series: DraftSeries, matchId: string) {
  if (series.status !== "active" || series.currentMatch?.id !== matchId) return;
  return createBattle(RULES.width, RULES.height, { core: { blue: series.roster, red: series.currentMatch.opponent.roster } });
}

export function recordSeriesResult(series: DraftSeries, matchId: string, battle: Pick<Battle, "phase" | "winner">, now: number): DraftSeries | undefined {
  const { winner } = battle;
  if (series.status !== "active" || series.currentMatch?.id !== matchId || !isTime(now) ||
      battle.phase !== "complete" || (winner !== "blue" && winner !== "red" && winner !== "draw")) return;
  const result: Result = winner === "blue" ? "victory" : winner === "red" ? "defeat" : "draw";
  const finishedAt = Math.max(now, series.updatedAt);
  const updated = {
    ...series, currentMatch: null, updatedAt: finishedAt,
    history: [...series.history, { ...series.currentMatch, result, finishedAt }],
    victories: series.victories + Number(result === "victory"),
    defeats: series.defeats + Number(result === "defeat"),
    draws: series.draws + Number(result === "draw"),
  };
  if (updated.victories === DRAFT_SERIES_TARGET.victories) return { ...updated, status: "qualified" };
  if (updated.defeats === DRAFT_SERIES_TARGET.defeats) return { ...updated, status: "disbanded", reason: "defeats" };
  return updated;
}

export function disbandSeries(series: DraftSeries, now: number): DraftSeries | undefined {
  if (series.status !== "active" || !isTime(now)) return;
  return { ...series, status: "disbanded", reason: "voluntary", currentMatch: null, updatedAt: Math.max(now, series.updatedAt) };
}
