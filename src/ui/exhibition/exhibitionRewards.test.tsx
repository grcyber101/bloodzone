import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cardDefinition } from "../../engine/cardDefinitions";
import { commitSetup, playCard } from "../../engine/cards";
import { finishCombat } from "../../engine/effects";
import { isExhibitionMatch, type ExhibitionMatch } from "../../engine/exhibition";
import { applyExhibitionOutcome, emptyExhibitionRewards, EXHIBITION_REWARD, isExhibitionRewards, rewardForMatch } from "../../engine/exhibitionRewards";
import type { MatchWinner } from "../../engine/types";
import { createDraftNightSession } from "../draft/draftNightSession";
import { createDraftSeriesStorage } from "../draft/draftSeriesStorage";
import { buildProgressionFixture, buildRewardExhibitionFixture, rewardFixtureMatchId } from "../playtest/progressionFixtures";
import { Exhibition } from "./Exhibition";
import { createExhibitionSession, exhibitionSaveVersion, exhibitionStorageKey } from "./exhibitionSession";

const coachKey = "bloodzone.draft-series";
const contest = buildProgressionFixture("teamsAndSeries");
const rng = () => .3;
const randomness = { profile: rng, offers: rng, selections: rng };

function harness() {
  const data = new Map<string, string>();
  const blocked = new Set<string>();
  const access = () => ({
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (blocked.has(key)) throw new Error("quota");
      data.set(key, value);
    },
    removeItem: (key: string) => { data.delete(key); },
  });
  const adapter = createDraftSeriesStorage(access);
  expect(adapter.write(contest, null).kind).toBe("saved");
  let serial = 0;
  function open(playtest = false) {
    const coach = createDraftNightSession(rng, createDraftSeriesStorage(access, playtest), undefined, undefined, () => 0);
    const exhibition = createExhibitionSession(access, playtest, randomness, () => `match-${++serial}`, {
      record: coach.recordExhibitionReward, recorded: (id) => !!coach.durableExhibitionReward(id),
    });
    return { coach, exhibition };
  }
  return { data, blocked, adapter, open };
}

function outcome(match: ExhibitionMatch, winner: MatchWinner) {
  let battle = match.battle;
  for (const player of ["blue", "red"] as const) {
    const card = battle.resources[player].hand.find((slot) => cardDefinition(slot).effect.type === "deploy")!;
    battle = playCard(battle, { cardId: card.id, target: { x: 0, y: player === "blue" ? battle.height - 1 : 0 } }).state;
    battle = commitSetup(battle, () => "blue").state;
  }
  expect(battle.phase).toBe("combat");
  return finishCombat({ ...battle, units: battle.units.filter((unit) => unit.player === winner) });
}

describe("Exhibition reward accounting", () => {
  it("keeps validated receipts and makes repeated outcomes idempotent", () => {
    const win = { phase: "complete", winner: "blue" } as const;
    const first = applyExhibitionOutcome(emptyExhibitionRewards, {}, "first", win)!;
    expect(first.receipt).toEqual({ matchId: "first", remaining: 1, packsEarned: 0 });
    expect(applyExhibitionOutcome(first.rewards, first.unopened, "first", win)).toEqual(first);
    expect(isExhibitionRewards(first.rewards)).toBe(true);
    expect(isExhibitionRewards({ ...first.rewards, processed: [first.receipt, first.receipt] })).toBe(false);
    expect(isExhibitionRewards({ ...first.rewards, progress: -1 })).toBe(false);
    expect(applyExhibitionOutcome(first.rewards, first.unopened, "loss", { ...win, winner: "red" })).toBeUndefined();
    expect(applyExhibitionOutcome(first.rewards, first.unopened, "started", { phase: "combat", winner: null })).toBeUndefined();
  });

  it("counts nonconsecutive wins across teams and difficulty, then opens and uses the earned pack", () => {
    const { open } = harness();
    const { coach, exhibition } = open();
    const abandoned = exhibition.start(contest.teams[0], "Easy")!;
    expect(exhibition.close(abandoned.id, false)).toBe(true);
    expect(coach.getSnapshot().clubs[0].rewards).toEqual(emptyExhibitionRewards);

    const results = ["blue", "red", "blue", "draw", "blue"] as const;
    for (const [index, winner] of results.entries()) {
      const match = exhibition.start(contest.teams[index % 2], index % 2 ? "Hard" : "Easy")!;
      const battle = outcome(match, winner);
      expect(exhibition.checkpoint(match.id, match.battle, battle)).toBe(true);
      expect(exhibition.checkpoint(match.id, match.battle, battle)).toBe(false);
      expect(exhibition.processReward()).toBe(true);
      expect(coach.getSnapshot().clubs[0].rewards.progress).toBe(results.slice(0, index + 1).filter((win) => win === "blue").length % 3);
      expect(exhibition.close(match.id, true)).toBe(true);
    }

    const restored = open();
    const earned = restored.coach.getSnapshot();
    expect(earned.clubs[0].rewards.progress).toBe(0);
    expect(earned.clubs[0].rewards.processed).toHaveLength(EXHIBITION_REWARD.victoriesPerPack);
    expect(earned.clubs[0].unopened).toEqual({ "core-pack": 1 });
    expect(earned.series).toEqual(contest.series);
    expect(earned.clubs[1].rewards.progress).toBe(0);
    expect(restored.coach.openPack(earned.clubs[0])).toBe(true);
    const offer = restored.coach.getSnapshot().clubs[0].offer!;
    expect(restored.coach.confirmTrade(offer.owner, offer, { incoming: offer.cards[0], position: 0 })).toBe(true);
    const roster = [offer.cards[0], ...earned.teams[0].roster.slice(1)];
    const edited = restored.coach.getSnapshot().teams[0];
    expect(restored.exhibition.start(edited, "Normal")?.roster).toEqual(roster);
  });

  it("credits the saved team only and protects a pending reward against disbandment", () => {
    const env = harness();
    const { coach, exhibition } = env.open();
    const match = exhibition.start(contest.teams[1], "Normal")!;
    const win = outcome(match, "blue");
    expect(coach.recordExhibitionReward(match.id, win)).toBe(false);
    env.blocked.add(coachKey);
    expect(exhibition.checkpoint(match.id, match.battle, win)).toBe(true);
    env.blocked.clear();
    expect(coach.disbandTeam(coach.getSnapshot().teams[1])).toBe(false);
    expect(exhibition.processReward()).toBe(true);
    expect(coach.getSnapshot().clubs.map(c => c.rewards.progress)).toEqual([0,1]);
    expect(exhibition.close(match.id,true)).toBe(true);
    expect(coach.disbandTeam(coach.getSnapshot().teams[1])).toBe(true);
    expect(coach.recordExhibitionReward(match.id, win)).toBe(false);
    expect(env.open().coach.getSnapshot().clubs.map(c => c.rewards.progress)).toEqual([0]);
  });

  it("only starts an award after the Exhibition victory is committed", () => {
    const env = harness();
    const { coach, exhibition } = env.open();
    const match = exhibition.start(contest.teams[0], "Easy")!;
    const won = outcome(match, "blue");
    env.blocked.add(exhibitionStorageKey);
    expect(exhibition.checkpoint(match.id, match.battle, won)).toBe(false);
    expect(coach.getSnapshot().clubs[0].rewards).toEqual(emptyExhibitionRewards);
    expect(env.open().exhibition.getSnapshot().match?.battle.phase).toBe("setup");
    env.blocked.clear();
    expect(exhibition.checkpoint(match.id, match.battle, won)).toBe(true);
    expect(coach.getSnapshot().clubs[0].rewards.progress).toBe(1);
  });

  it("retains pending wins on Coach write failure and recovers exactly once after reload", () => {
    const env = harness();
    const { coach, exhibition } = env.open();
    const match = exhibition.start(contest.teams[0], "Hard")!;
    env.blocked.add(coachKey);
    expect(exhibition.checkpoint(match.id, match.battle, outcome(match, "blue"))).toBe(true);
    expect(coach.getSnapshot().clubs[0].rewards.progress).toBe(0);
    expect(exhibition.close(match.id, true)).toBe(false);
    expect(exhibition.replay(match.id, contest.teams[0])).toBeUndefined();
    expect(exhibition.start(contest.teams[1], "Easy")).toBeUndefined();
    const pending = env.open();
    pending.exhibition.open();
    expect(pending.exhibition.getSnapshot()).toMatchObject({ rewardEligible: true, match: { id: match.id, battle: { winner: "blue" } } });
    expect(pending.exhibition.processReward()).toBe(false);
    env.blocked.clear();
    pending.exhibition.open();
    expect(pending.coach.getSnapshot().clubs[0].rewards.progress).toBe(1);
    expect(exhibition.processReward()).toBe(true);
    const restored = env.open();
    restored.exhibition.open();
    expect(restored.coach.getSnapshot().clubs[0].rewards.processed.map(({ matchId }) => matchId)).toEqual([match.id]);
    expect(restored.exhibition.close(match.id, true)).toBe(true);
    expect(exhibition.processReward()).toBe(false);
  });

  it("leaves historical victories unrewarded but lets a migrated unfinished match earn a reward", () => {
    const env = harness();
    const seed = env.open();
    const legacy = seed.exhibition.start(contest.teams[0], "Normal")!;
    env.data.set(exhibitionStorageKey, JSON.stringify({ version: 1, match: { ...legacy, battle: outcome(legacy, "blue") } }));
    const restored = env.open();
    restored.exhibition.open();
    expect(restored.exhibition.getSnapshot().rewardEligible).toBe(false);
    expect(restored.coach.getSnapshot().clubs[0].rewards.progress).toBe(0);
    expect(restored.exhibition.close(legacy.id, true)).toBe(true);
    env.data.set(exhibitionStorageKey, JSON.stringify({ version: 1, match: legacy }));
    const active = env.open();
    const pending = active.exhibition.getSnapshot().match!;
    expect(active.exhibition.checkpoint(pending.id, pending.battle, outcome(pending, "blue"))).toBe(true);
    expect(active.coach.getSnapshot().clubs[0].rewards.progress).toBe(1);
    expect(JSON.parse(env.data.get(exhibitionStorageKey)!).version).toBe(exhibitionSaveVersion);
  });

  it("isolates eligible and rewarded fixtures and displays the earned pack action", () => {
    const env = harness();
    const devKey = "bloodzone.dev.progression.draft-series";
    const devExhibition = "bloodzone.dev.progression.exhibition";
    for (const id of ["rewardPending", "rewardProcessed"] as const) {
      const save = buildProgressionFixture(id);
      const match = buildRewardExhibitionFixture(id, save)!;
      expect(isExhibitionMatch(match)).toBe(true);
      env.data.set(devKey, JSON.stringify({ version: 9, ...save, legacy: { collection: {}, rewards: emptyExhibitionRewards, signings: [], packs: save.packs } }));
      env.data.set(devExhibition, JSON.stringify({ version: exhibitionSaveVersion, match, rewardEligible: true }));
      const dev = env.open(true);
      expect(dev.exhibition.processReward()).toBe(true);
      const state = dev.coach.getSnapshot();
      expect(state.clubs[0].unopened).toEqual({ "core-pack": 1 });
      expect(rewardForMatch(state.clubs[0].rewards, rewardFixtureMatchId)?.packsEarned).toBe(1);
      expect(env.open().coach.getSnapshot().clubs[0].rewards).toEqual(emptyExhibitionRewards);
      expect(env.data.get(exhibitionStorageKey)).toBeUndefined();
      const page = renderToStaticMarkup(<Exhibition session={dev.exhibition} match={match} rewards={state.clubs[0].rewards}
        rewardEligible teams={save.teams} getPlayableTeam={() => save.teams[0]} onEnter={() => {}}
        onMenu={() => {}} onPacks={() => {}} notice={undefined} />);
      expect(page).toContain("Core Trade Pack earned");
      expect(page).toContain("View Trade Packs");
    }
  });

  it("migrates v6 progression without changing any other area", () => {
    const env = harness();
    const { rewards: _rewards, ...old } = buildProgressionFixture("oneTeam");
    env.data.set(coachKey, JSON.stringify({ version: 6, ...old }));
    expect(env.open().coach.getSnapshot()).toMatchObject({ ...old, rewards: emptyExhibitionRewards });
  });
});
