import { describe, expect, it, vi } from "vitest";
import {
  beginSeriesDraft, createSeriesBattle, disbandSeries, isDraftSeries, prepareSeriesMatch, recordSeriesResult,
  selectSeriesCard, type DraftSeries,
} from "./draftSeries";
import type { MatchWinner } from "./types";

const zero = () => 0;
const random = { profile: zero, offers: zero, selections: zero };
const complete = (winner: MatchWinner) => ({ phase: "complete" as const, winner });

function lockRoster() {
  let series = beginSeriesDraft(null, "series-1", 10, zero)!;
  for (let pick = 0; pick < 10; pick++) {
    expect(series.status).toBe("drafting");
    series = selectSeriesCard(series, series.draft.offer![pick % 2], 11 + pick, zero)!;
  }
  return series;
}

function play(series: DraftSeries, i: number, winner: MatchWinner) {
  const id = `match-${i}`;
  const next = prepareSeriesMatch(series, id, 30 + i * 2, random)!;
  const recorded = recordSeriesResult(next, id, complete(winner), 31 + i * 2)!;
  expect(isDraftSeries(recorded)).toBe(true);
  return recorded;
}

describe("Draft Series lifecycle", () => {
  it("starts a series on the tenth pick and locks the exact original roster in order", () => {
    const series = lockRoster();
    expect(series).toMatchObject({ status: "active", createdAt: 10, updatedAt: 20, currentMatch: null, history: [] });
    expect(series.roster).toEqual(series.draft.picks);
    expect(Object.isFrozen(series.roster)).toBe(true);
    expect(selectSeriesCard(series, "core-001", 23, zero)).toBeUndefined();
    expect(beginSeriesDraft(series, "new", 23, zero)).toBeUndefined();
    expect(isDraftSeries({ ...series, roster: [...series.roster!].reverse() })).toBe(false);
  });

  it("prepares a fresh PvE battle from both complete original rosters", () => {
    const series = lockRoster();
    const next = prepareSeriesMatch(series, "one", 30, random)!;
    expect(next.currentMatch?.opponent.profile).toMatchObject({ draftingIntelligence: 10, tacticalIntelligence: 10 });
    const match = createSeriesBattle(next, "one")!;
    expect(match).toMatchObject({ phase: "setup", units: [], winner: null });
    expect(match.resources.blue.hand.map(({ definitionId }) => definitionId)).toEqual(series.roster);
    expect(match.resources.red.hand.map(({ definitionId }) => definitionId)).toEqual(next.currentMatch?.opponent.roster);
    match.resources.blue.hand.pop();
    const recorded = recordSeriesResult(next, "one", complete("blue"), 31)!;
    const prepared = prepareSeriesMatch(recorded, "two", 32, random)!;
    expect(createSeriesBattle(prepared, "two")?.resources.blue.hand).toHaveLength(10);
    expect(createSeriesBattle(prepared, "one")).toBeUndefined();
  });

  it("qualifies on ten victories, records draws neutrally and keeps the qualified roster", () => {
    let series = lockRoster();
    series = play(series, 0, "draw");
    series = play(series, 1, "red");
    for (let i = 2; i <= 10; i++) series = play(series, i, "blue");
    expect(series).toMatchObject({ status: "active", victories: 9, defeats: 1, draws: 1 });
    const prepared = prepareSeriesMatch(series, "qualifier", 62, random)!;
    expect(prepared.currentMatch?.opponent.profile.tacticalIntelligence).toBe(60);
    const qualified = recordSeriesResult(prepared, "qualifier", complete("blue"), 63)!;
    expect(qualified).toMatchObject({ status: "qualified", victories: 10, defeats: 1, draws: 1, currentMatch: null });
    expect(qualified.roster).toBe(series.roster);
    expect(qualified.history).toHaveLength(12);
    expect(prepareSeriesMatch(qualified, "extra", 64, random)).toBeUndefined();
    expect(disbandSeries(qualified, 64)).toBeUndefined();
    expect(beginSeriesDraft(qualified, "new", 64, zero)).toBeUndefined();
  });

  it("disbands on the third defeat and permits another free draft", () => {
    const active = lockRoster();
    const eliminated = play(play(play(active, 0, "red"), 1, "red"), 2, "red");
    expect(eliminated).toMatchObject({ status: "disbanded", reason: "defeats", defeats: 3, currentMatch: null });
    expect(beginSeriesDraft(eliminated, eliminated.id, 52, zero)).toBeUndefined();
    expect(beginSeriesDraft(eliminated, "next-series", 52, zero)).toMatchObject({
      id: "next-series", status: "drafting", victories: 0, defeats: 0, draws: 0, history: [],
    });
  });

  it("rejects mismatched, unfinished and duplicate results and match IDs", () => {
    const draft = beginSeriesDraft(null, "series", 1, zero)!;
    const profile = vi.fn(zero);
    expect(prepareSeriesMatch(draft, "one", 2, { ...random, profile })).toBeUndefined();
    expect(profile).not.toHaveBeenCalled();
    const pending = prepareSeriesMatch(lockRoster(), "one", 30, random)!;
    expect(prepareSeriesMatch(pending, "two", 31, random)).toBeUndefined();
    expect(recordSeriesResult(pending, "two", complete("blue"), 31)).toBeUndefined();
    expect(recordSeriesResult(pending, "one", { phase: "combat", winner: null }, 31)).toBeUndefined();
    const recorded = recordSeriesResult(pending, "one", complete("blue"), 31)!;
    expect(recordSeriesResult(recorded, "one", complete("blue"), 32)).toBeUndefined();
    expect(prepareSeriesMatch(recorded, "one", 32, random)).toBeUndefined();
    expect(isDraftSeries({ ...recorded, victories: 2 })).toBe(false);
    expect(isDraftSeries({ ...recorded, history: [...recorded.history, ...recorded.history], victories: 2 })).toBe(false);
  });

  it("disbands voluntarily with history intact, no pending match and no recorded defeat", () => {
    const ready = play(lockRoster(), 1, "draw");
    const pending = prepareSeriesMatch(ready, "one", 52, random)!;
    const disbanded = disbandSeries(pending, 53)!;
    expect(disbanded).toMatchObject({ status: "disbanded", reason: "voluntary", defeats: 0, draws: 1, currentMatch: null });
    expect(disbanded.history).toBe(pending.history);
    expect(recordSeriesResult(disbanded, "one", complete("blue"), 54)).toBeUndefined();
    expect(isDraftSeries(disbanded)).toBe(true);
  });
});
