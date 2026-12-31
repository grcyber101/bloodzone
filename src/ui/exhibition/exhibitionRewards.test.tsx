import { validOffer } from "../../engine/teamProgress";
import { matchEntry } from "./matchEntry";
import { franchises } from "../../engine/franchises";
import { franchiseRosters } from "../../engine/franchiseRosters";
import { aiIntelligenceBands, createAICoachProfile } from "../../engine/aiCoach";
import { isCoreRoster } from "../../engine/coreSet";
import { commitContest, tiers } from "../../engine/competition";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { cardDefinition } from "../../engine/cardDefinitions";
import { commitSetup, playCard } from "../../engine/cards";
import { finishCombat } from "../../engine/effects";
import { createExhibitionMatch, exhibitionDifficulties, isExhibitionMatch, type ExhibitionMatch } from "../../engine/exhibition";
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

function harness(initial = contest) {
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
  expect(adapter.write(initial, null).kind).toBe("saved");
  let serial = 0;
  function open(playtest = false) {
    const coach = createDraftNightSession(rng, createDraftSeriesStorage(access, playtest), undefined, undefined, () => 0);
    const exhibition = createExhibitionSession(access, playtest, randomness, () => `match-${++serial}`, {
      record: coach.recordExhibitionReward, recorded: (id) => !!coach.durableExhibitionReward(id),
    });
    return { coach, exhibition };
  }
  return { data, blocked, adapter, open, access };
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
  function orphanFixture() {
    const env = harness();
    const original = env.data.get(coachKey)!;
    const legacy = env.open().exhibition.start(contest.teams[0], "Normal")!;
    const raw = JSON.stringify({ version: 2, rewardEligible: true, match: { ...legacy, battle: outcome(legacy, "blue") } });
    env.data.set(exhibitionStorageKey, raw);
    env.data.delete(coachKey);
    function open(access = env.access) {
      const coach = createDraftNightSession(rng, createDraftSeriesStorage(access));
      const session = createExhibitionSession(access, false, randomness, undefined, {
        record: coach.recordExhibitionReward, recorded: id => !!coach.durableExhibitionReward(id),
      }, coach);
      session.open();
      return { coach, session, shown: session.getSnapshot().match! };
    }
    return { ...env, original, raw, open };
  }

  it("requires explicit archival before an ownerless legacy win releases the competition slot", () => {
    const env = orphanFixture();
    const { coach, session, shown } = env.open();
    expect(session.processReward()).toBe(false);
    expect(coach.getSnapshot().teams).toEqual([]);
    expect(session.canArchiveResult(shown)).toBe(true);
    const page = renderToStaticMarkup(<Exhibition session={session} match={shown} rewardEligible teams={[]}
      getPlayableTeam={() => undefined} onEnter={() => {}} onMenu={() => {}} notice={undefined} />);
    expect(page).toContain("Archive result");
    expect(page).not.toContain("Retry Reward");
    expect(session.archiveResult({ ...shown })).toBe(false);
    expect(env.data.get(exhibitionStorageKey)).toBe(env.raw);
    expect(session.archiveResult(shown)).toBe(true);
    expect(session.archiveResult(shown)).toBe(false);
    expect(env.data.has(exhibitionStorageKey)).toBe(false);
    expect(env.data.has(coachKey)).toBe(false);
    expect([...env.data]).toEqual([[expect.stringMatching(/^bloodzone\.exhibition\.recovery\.\d+$/), env.raw]]);
    expect(env.open().session.getSnapshot().match).toBeNull();
  });

  it("never offers archival for a real owner's pending victory even when crediting it fails", () => {
    const env = orphanFixture();
    env.data.set(coachKey, env.original);
    env.blocked.add(coachKey);
    const { session, shown } = env.open();
    expect(session.canArchiveResult(shown)).toBe(false);
    expect(session.archiveResult(shown)).toBe(false);
    expect(env.data.get(exhibitionStorageKey)).toBe(env.raw);
    env.blocked.clear();
    expect(session.processReward()).toBe(true);
    expect(session.close(shown.id, true)).toBe(true);
  });

  it.each(["corrupt", "future", "restored", "read failure", "changed during backup", "backup failure", "new match"])(
    "preserves a legacy victory when archival becomes unsafe (%s)", scenario => {
      const env = orphanFixture();
      let confirm = false;
      const { session, shown } = env.open(() => ({
        ...env.access(),
        getItem(key) {
          if (confirm && key === coachKey && scenario === "read failure") throw new Error("unavailable");
          return env.data.get(key) ?? null;
        },
        setItem(key, value) {
          if (scenario === "backup failure") throw new Error("quota");
          if (scenario === "changed during backup") env.data.set(coachKey, env.original);
          env.data.set(key, value);
        },
      }));
      expect(session.canArchiveResult(shown)).toBe(true);
      confirm = true;
      if (scenario === "corrupt") env.data.set(coachKey, "damaged");
      if (scenario === "future") env.data.set(coachKey, JSON.stringify({ version: 999 }));
      if (scenario === "restored") env.data.set(coachKey, env.original);
      if (scenario === "new match") env.data.set(exhibitionStorageKey, "new checkpoint");
      expect(session.archiveResult(shown)).toBe(false);
      expect(env.data.get(exhibitionStorageKey)).toBe(scenario === "new match" ? "new checkpoint" : env.raw);
      if (scenario === "corrupt" || scenario === "future") {
        const pending = env.open();
        expect(pending.session.canArchiveResult(pending.shown)).toBe(false);
      }
      if (scenario === "restored" || scenario === "changed during backup") {
        const recovered = env.open();
        expect(recovered.session.canArchiveResult(recovered.shown)).toBe(false);
        expect(recovered.coach.getSnapshot().clubs[0].rewards.processed).toHaveLength(1);
        expect(recovered.session.close(shown.id, true)).toBe(true);
      }
    });

  it("keeps validated receipts and makes repeated outcomes idempotent", () => {
    const win = { phase: "complete", winner: "blue" } as const;
    const first = applyExhibitionOutcome(emptyExhibitionRewards, {}, "first", win)!;
    expect(first.receipt).toEqual({ matchId: "first", remaining: 0, packsEarned: 0 });
    expect(applyExhibitionOutcome(first.rewards, first.unopened, "first", win)).toEqual(first);
    expect(isExhibitionRewards(first.rewards)).toBe(true);
    expect(isExhibitionRewards({ ...first.rewards, processed: [first.receipt, first.receipt] })).toBe(false);
    expect(isExhibitionRewards({ ...first.rewards, progress: -1 })).toBe(false);
    expect(applyExhibitionOutcome(first.rewards, first.unopened, "loss", { ...win, winner: "red" })).toBeUndefined();
    expect(applyExhibitionOutcome(first.rewards, first.unopened, "started", { phase: "combat", winner: null })).toBeUndefined();
  });

  it("records legacy wins without a three-win payout, then trades the daily pack", () => {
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
      expect(coach.getSnapshot().clubs[0].rewards.progress).toBe(0);
      expect(exhibition.close(match.id, true)).toBe(true);
    }

    const restored = open();
    const earned = restored.coach.getSnapshot();
    expect(earned.clubs[0].rewards.progress).toBe(0);
    expect(earned.clubs[0].rewards.processed).toHaveLength(EXHIBITION_REWARD.victoriesPerPack);
    expect(earned.clubs[0].unopened).toEqual({});
    expect(restored.coach.sponsor()).toBe(true);
    expect(earned.series).toEqual(contest.series);
    expect(earned.clubs[1].rewards.progress).toBe(0);
    expect(restored.coach.openPack(restored.coach.getSnapshot().clubs[0])).toBe(true);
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
    expect(coach.getSnapshot().clubs.map(c => c.rewards.processed.length)).toEqual([0,1]);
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
    expect(coach.getSnapshot().clubs[0].rewards.processed).toHaveLength(1);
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
    expect(pending.coach.getSnapshot().clubs[0].rewards.processed).toHaveLength(1);
    expect(exhibition.processReward()).toBe(true);
    const restored = env.open();
    restored.exhibition.open();
    expect(restored.coach.getSnapshot().clubs[0].rewards.processed.map(({ matchId }) => matchId)).toEqual([match.id]);
    expect(restored.exhibition.close(match.id, true)).toBe(true);
    expect(exhibition.processReward()).toBe(false);
  });

  it("leaves historical victories unrewarded but lets a migrated unfinished match record a win", () => {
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
    expect(active.coach.getSnapshot().clubs[0].rewards.processed).toHaveLength(1);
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
        onMenu={() => {}} onBack={() => {}} notice={undefined} />);
      expect(page).toContain("Core Trade Pack earned");
      expect(page).toContain("Legacy match · No stake");
      expect(page).toContain("Return to Locker Room");
      expect(page).not.toContain("View Trade Packs");
    }
  });

  it("migrates v6 progression without changing any other area", () => {
    const env = harness();
    const { rewards: _rewards, ...old } = buildProgressionFixture("oneTeam");
    env.data.set(coachKey, JSON.stringify({ version: 6, ...old }));
    expect(env.open().coach.getSnapshot()).toMatchObject({ ...old, rewards: emptyExhibitionRewards });
  });
});

describe("team competition transactions", () => {
  function setup(fixture: "proReview" | "competition" | "pendingPackReceipt" | "showcase" = "competition") {
    const env = harness(buildProgressionFixture(fixture));
    let day = 23000, serial = 0;
    function boot() {
      const coach = createDraftNightSession(rng, env.adapter, () => day * 86400000, () => "contest-" + ++serial);
      const session = createExhibitionSession(env.access, false, randomness, undefined, undefined, coach);
      return { coach, session, team: coach.getSnapshot().teams[0] };
    }
    return { ...env, boot, later() { day += 40; } };
  }

  it.each([
    [0, "blue", "Victory", "No record or pack changes"],
    [1, "red", "Defeat", "Net -1 pack"],
    [2, "draw", "Draw", "Net 0 packs"],
    [3, "blue", "Victory", "Net +3 packs"],
  ] as const)("restores the closing broadcast with both committed teams and the correct settlement for stake %i", (stake, winner, result, effect) => {
    const env = setup("proReview");
    const { session, coach } = env.boot();
    const team = coach.getSnapshot().teams[1];
    const match = session.compete(team, stake)!;
    expect(session.checkpoint(match.id, match.battle, outcome(match, winner))).toBe(true);
    const resumed = env.boot();
    const { teams, clubs } = resumed.coach.getSnapshot();
    const settled = resumed.session.getSnapshot().contest!;
    const page = renderToStaticMarkup(<Exhibition session={resumed.session} match={settled}
      teams={teams} rewards={clubs.find(c => c.teamId === team.id)!.rewards} getPlayableTeam={() => team}
      onEnter={() => {}} onMenu={() => {}} onBack={() => {}} notice={undefined} />);
    for (const text of [team.name, settled.franchise!.name, settled.franchise!.coach, settled.mode, result, effect, "Return to Locker Room"])
      expect(page).toContain(text);
    expect(page).not.toContain("View Trade Packs");
    expect(resumed.session.getSnapshot().contest).toBe(settled);
  });

  it("keeps one Coach intact through three rounds of wagers, trades and repeated resumes", () => {
    const env = setup("proReview");
    const initial = env.boot().coach.getSnapshot();
    expect(new Set(initial.teams.map(t => t.roster.join())).size).toBe(3);
    const packs = [16, 14, 12];
    const counts = initial.clubs.map(c => [c.rewards.processed.length, c.record!.defeats, c.record!.draws]);
    const rosters = initial.teams.map(t => t.roster);
    const played = new Set<string>();
    for (const round of [0, 1, 2]) {
      for (const i of [0, 1, 2]) {
        const stake = tiers[(i + round) % 3];
        for (const result of ["blue","draw","red","abandon","practice"] as const) {
          const { coach } = env.boot();
          const before = coach.getSnapshot();
          const team = before.teams[i];
          const free = result === "practice";
          const amount = free ? 0 : stake;
          const opponent = free ? franchises[(round * 3 + i) % franchises.length]
            : franchises.filter(f => f.initialTier === stake)[(round + ["blue","draw","red","abandon"].indexOf(result)) % 4];
          const pool = free ? franchises : franchises.filter(f => f.initialTier === stake);
          const entry = coach.startContest(team.id, amount, undefined, (pool.indexOf(opponent) + .5) / pool.length)!;
          expect(entry, [round,i,result,amount,packs[i]].join("/")).toBeDefined();
          expect(entry.opponentId).toBe(opponent.id);
          played.add(entry.opponentId);
          expect(entry.roster).toEqual(rosters[i]);
          const { session, coach: restored } = env.boot();
          const match = session.getSnapshot().contest!;
          expect(match).toEqual(entry);
          expect(restored.getSnapshot().clubs[i].unopened["core-pack"] ?? 0).toBe(packs[i] - amount);
          expect(restored.openPack(restored.getSnapshot().clubs[i])).toBe(false);
          expect(restored.disbandTeam(restored.getSnapshot().teams[i])).toBe(false);
          const settle = result === "abandon" ? () => session.close(match.id, false)
            : () => session.checkpoint(match.id, match.battle, outcome(match, result === "practice" ? "blue" : result));
          expect(settle()).toBe(true);
          expect(settle()).toBe(false);
          if (result !== "abandon") expect(env.boot().session.close(match.id, true)).toBe(true);
          const after = env.boot().coach.getSnapshot();
          expect(after.competition).toBeUndefined();
          if (free) expect(after.clubs).toEqual(before.clubs);
          else {
            counts[i][result === "blue" ? 0 : result === "draw" ? 2 : 1]++;
            packs[i] += result === "blue" ? stake : result === "draw" ? 0 : -stake;
          }
          const club = after.clubs[i];
          expect(club.unopened["core-pack"] ?? 0).toBe(packs[i]);
          expect([club.rewards.processed.length,club.record!.defeats,club.record!.draws]).toEqual(counts[i]);
          expect(after.clubs.filter(c => c !== club)).toEqual(before.clubs.filter(c => c.teamId !== team.id));
          if (result !== "blue") continue;
          expect(club.rewards.processed.at(-1)?.packsEarned).toBe(stake * 2);
          for (const accept of [false,true]) {
            const opener = env.boot().coach;
            expect(opener.openPack(opener.getSnapshot().clubs[i])).toBe(true);
            packs[i]--;
            const offer = opener.getSnapshot().clubs[i].offer!;
            const dealer = env.boot().coach;
            const pending = dealer.getSnapshot().clubs[i].offer!;
            expect(pending).toEqual(offer);
            expect(validOffer(pending,team.id,rosters[i],"core-pack")).toBe(true);
            if (accept) {
              const incoming = pending.cards.find(id => id !== rosters[i][1])!;
              const choice = { incoming, position: 1 };
              expect(dealer.confirmTrade(team.id,pending,choice)).toBe(true);
              expect(dealer.confirmTrade(team.id,pending,choice)).toBe(false);
              rosters[i] = rosters[i].map((id,pos) => pos === 1 ? incoming : id);
              expect(isCoreRoster(rosters[i])).toBe(true);
            } else expect(dealer.rejectPack(team.id,pending)).toBe(true);
            const saved = env.boot().coach.getSnapshot();
            expect(saved.clubs[i].offer).toBeNull();
            expect(saved.clubs[i].unopened["core-pack"] ?? 0).toBe(packs[i]);
            expect(saved.teams).toEqual(initial.teams.map((t,j) => ({ ...t, roster:rosters[j] })));
          }
        }
      }
    }
    expect(played.size).toBe(12);
  });

  it("stamps each club across midnight UTC without rerolling any pending offer", () => {
    const env = harness(buildProgressionFixture("competition"));
    const midnight = Date.UTC(2027,0,1);
    const boot = (time: number) => createDraftNightSession(rng, env.adapter, () => time, () => "year-end");
    const first = boot(midnight - 1);
    expect(first.sponsor()).toBe(true);
    for (let i=0; i<3; i++) expect(first.openPack(first.getSnapshot().clubs[i])).toBe(true);
    const before = first.getSnapshot().clubs;
    const counts = () => boot(midnight).getSnapshot().clubs.map(c => c.unopened["core-pack"] ?? 0);
    expect(counts()).toEqual([2,0,2]);
    const owner = before[0].teamId;
    const match = first.startContest(owner,2)!;
    expect(boot(midnight - 1).sponsor()).toBe(true);
    expect(counts()).toEqual([0,0,2]);
    for (const time of [midnight,midnight,midnight+1,midnight-1]) {
      const coach = boot(time);
      expect(coach.sponsor()).toBe(true);
      expect(counts()).toEqual([0,1,2]);
      const save = coach.getSnapshot();
      expect(save.competition).toEqual(match);
      expect(save.clubs.map(c => c.offer)).toEqual(before.map(c => c.offer));
      expect(save.clubs.every(c => c.sponsorDay === midnight / 86400000)).toBe(true);
    }
    const coach = boot(midnight+2);
    const [a,b,c] = coach.getSnapshot().clubs;
    expect(coach.rejectPack(owner,a.offer!)).toBe(false);
    expect(coach.rejectPack(b.teamId,c.offer!)).toBe(false);
    expect(coach.rejectPack(b.teamId,b.offer!)).toBe(true);
    const saved = coach.getSnapshot().competition!;
    expect(coach.checkpointContest(match.id,saved.battle,"abandon")).toBe(true);
    expect(coach.sponsor()).toBe(true);
    expect(counts()).toEqual([0,1,2]);
    expect(boot(midnight+86400000).sponsor()).toBe(true);
    expect(counts()).toEqual([1,1,2]);
    expect(boot(midnight+86400000).getSnapshot().clubs.map(c => c.offer)).toEqual([a.offer,null,c.offer]);
  });

  it("maps all Scrim and Skirmish draws to the correct snapshot, roster and AI band", () => {
    const { teams, clubs } = buildProgressionFixture("competition");
    expect(Object.keys(franchiseRosters).sort()).toEqual(franchises.map(f => f.id).sort());
    for (const [i, f] of franchises.entries()) {
      const roster = franchiseRosters[f.id];
      expect(isCoreRoster(roster)).toBe(true);
      const band = aiIntelligenceBands[f.initialTier - 1];
      for (const stake of [0, f.initialTier] as const) {
        const roll = stake ? (i % 4 + .5) / 4 : (i + .5) / 12;
        const entry = commitContest(teams[0], clubs[0], "first", stake, roll, rng)!;
        const { match } = entry;
        expect(isExhibitionMatch(match)).toBe(true);
        expect(match).toMatchObject({ opponentId: f.id, franchise: f, tier: f.initialTier,
          difficulty: exhibitionDifficulties[f.initialTier - 1], battle: { width: 7, height: 7, phase: "setup" } });
        expect(match.franchise?.logo).not.toBe(f.logo);
        expect(match.opponent.profile).toEqual(createAICoachProfile(band.through, rng));
        expect([...match.opponent.roster].sort()).toEqual([...roster].sort());
        expect(match.battle.resources.red.hand.map(c => c.definitionId)).toEqual(match.opponent.roster);
        const other = commitContest(teams[0], clubs[0], "next", stake, roll, () => .93)!;
        expect(other.match.opponent.roster).not.toEqual(match.opponent.roster);
      }
    }
  });

  it("resumes an earlier edition without consulting today's team details or tier", () => {
    const env = setup();
    const { session, team } = env.boot();
    const entry = session.compete(team, 2)!;
    // Model a saved edition of a now Tier 1 institution from a different season.
    const raw = JSON.parse(env.data.get(coachKey)!);
    const prior = { ...entry, opponentId: franchises[0].id, franchise: { ...entry.franchise!,
      id: franchises[0].id, name: "Former name", coach: "Former Coach" } };
    env.data.set(coachKey, JSON.stringify({ ...raw, competition: prior }));
    const resumed = env.boot();
    expect(resumed.session.getSnapshot().contest).toEqual(prior);
    const presentation = matchEntry(prior, resumed.session.getSnapshot().contest, [team], "resume");
    expect(presentation.away).toMatchObject({ name: "Former name", coach: "Former Coach" });
    expect(presentation.intro).toBeUndefined();
    expect(resumed.coach.getSnapshot().clubs[0].unopened["core-pack"]).toBe(1);
  });

  it.each(tiers)("resumes and pays a G.4A tier %i fixture unchanged", stake => {
    const env = setup();
    const { team } = env.boot();
    const raw = JSON.parse(env.data.get(coachKey)!);
    const legacy = { ...createExhibitionMatch("earlier", team, exhibitionDifficulties[stake - 1], randomness),
      mode: "Skirmish", tier: stake, stake, opponentId: "fixture-" + stake + "-2", settlement: "committed" };
    raw.clubs[0].unopened = stake === 3 ? {} : { "core-pack": 3 - stake };
    env.data.set(coachKey, JSON.stringify({ ...raw, competition: legacy }));
    const { session } = env.boot();
    const restored = session.getSnapshot().contest!;
    expect(restored).toEqual(legacy);
    expect(session.checkpoint(restored.id, restored.battle, outcome(restored, "blue"))).toBe(true);
    expect(env.boot().coach.getSnapshot().clubs[0].unopened["core-pack"]).toBe(3+stake);
    expect(env.boot().session.getSnapshot().contest?.opponentId).toBe(legacy.opponentId);
  });

  it("rejects invalid persisted stakes, owners, tiers and settlement states without rewriting the save", () => {
    const env = setup();
    const { session, team } = env.boot();
    const match = session.compete(team, 2)!;
    const stored = JSON.parse(env.data.get(coachKey)!);
    for (const change of [{stake: -2}, {teamId: "absent"}, {tier: 3}, {franchise: undefined}, {opponentId: "fixture-2-1"}, {franchise: {...match.franchise, logo: {}}}, {settlement: "settled"}]) {
      const raw = JSON.stringify({ ...stored, competition: { ...match, ...change } });
      env.data.set(coachKey, raw);
      const restored = env.boot();
      expect(restored.coach.getSnapshot().notice).toBe("corrupt");
      expect(restored.coach.sponsor()).toBe(false);
      expect(env.data.get(coachKey)).toBe(raw);
    }
  });

  it("evaluates each team once per UTC day, including nonempty clubs and missed days", () => {
    const env = setup();
    const { coach } = env.boot();
    expect(coach.sponsor()).toBe(true);
    const clubs = coach.getSnapshot().clubs;
    expect(clubs.map(c => c.unopened["core-pack"])).toEqual([3,1,3]);
    expect(clubs.map(c => c.sponsorDay)).toEqual([23000,23000,23000]);
    expect(coach.openPack(clubs[1])).toBe(true);
    const restored = env.boot().coach;
    expect(restored.sponsor()).toBe(true);
    const pending = restored.getSnapshot().clubs[1];
    expect(pending.offer).toBeTruthy();
    expect(pending.unopened).toEqual({});
    env.later();
    expect(restored.sponsor()).toBe(true);
    expect(restored.getSnapshot().clubs[1]).toMatchObject({ unopened: { "core-pack": 1 }, offer: pending.offer });
  });

  for (const stake of [0,1,2,3] as const) {
    it("shares committed identities with Collision only on fresh entry at stake " + stake, () => {
      const { session, coach, team } = setup().boot();
      const match = session.compete(team, stake)!;
      const saved = coach.getSnapshot();
      const live = matchEntry(match, saved.competition!, saved.teams, "new");
      expect(live.intro?.upper).toBe(live.home);
      expect(live.home).toEqual(team);
      expect(live.intro?.lower).toBe(live.away);
      expect(live.away).toMatchObject({ ...match.franchise!.logo, coach: match.franchise!.coach, name: match.franchise!.name });
      expect(live.intro?.stake).toBe(stake);
      expect(live.competition).toBe(match.mode);
      expect(matchEntry(match, match, saved.teams, "resume").intro).toBeUndefined();
      expect(matchEntry(match, undefined, saved.teams, "new").intro).toBeUndefined();
      expect(matchEntry(match, { ...match, settlement: "settled" }, saved.teams, "new").intro).toBeUndefined();
    });

    it.each(["blue", "red", "draw", "abandon"] as const)(`stake ${stake} · %s survives reload and duplicate callbacks`, winner => {
      const env = setup();
      const { session, coach, team } = env.boot();
      const initial = coach.getSnapshot().clubs;
      const match = session.compete(team, stake)!;
      expect(match.stake).toBe(stake);
      if (stake) expect(match.tier).toBe(stake);
      expect(session.compete(team, stake)).toBeUndefined();
      const restored = env.boot();
      expect(restored.session.getSnapshot().match).toEqual(match);
      const committed = restored.coach.getSnapshot();
      expect(committed.clubs[0].unopened["core-pack"] ?? 0).toBe(3-stake);
      expect(restored.coach.openPack(committed.clubs[0])).toBe(false);
      expect(restored.coach.disbandTeam(committed.teams[0])).toBe(false);
      const saved = committed.competition!;
      const settle = winner === "abandon" ? () => restored.session.close(saved.id, false)
        : () => restored.session.checkpoint(saved.id, saved.battle, outcome(saved, winner));
      expect(settle()).toBe(true);
      expect(settle()).toBe(false);
      const result = env.boot();
      expect(result.session.processReward()).toBe(true);
      const [club,...others] = result.coach.getSnapshot().clubs;
      expect(others).toEqual(initial.slice(1));
      if (!stake) expect(club).toEqual(initial[0]);
      else {
        expect(club.unopened["core-pack"] ?? 0).toBe(3 + (winner === "blue" ? stake : winner === "draw" ? 0 : -stake));
        expect(club.rewards.processed.length).toBe(Number(winner === "blue"));
        expect(club.record?.defeats ?? 0).toBe(Number(winner === "red" || winner === "abandon"));
        expect(club.record?.draws ?? 0).toBe(Number(winner === "draw"));
      }
      if (winner !== "abandon") expect(result.session.close(saved.id, true)).toBe(true);
      expect(env.boot().coach.getSnapshot().competition).toBeUndefined();
      expect(env.data.has(exhibitionStorageKey)).toBe(false);
    });
  }

  it("cannot sponsor a committed stake, overdraft or replace a stale match", () => {
    const env = setup();
    const { session, team, coach } = env.boot();
    expect(coach.startContest(coach.getSnapshot().teams[1].id, 1)).toBeUndefined();
    const stale = env.boot();
    const match = session.compete(team,3)!;
    expect(stale.session.compete(team,1)).toBeUndefined();
    env.later();
    expect(coach.sponsor()).toBe(true);
    expect(coach.getSnapshot().clubs[0].unopened).toEqual({});
    expect(session.close(match.id,false)).toBe(true);
    expect(coach.sponsor()).toBe(true);
    expect(coach.getSnapshot().clubs[0].unopened).toEqual({});
  });

  it("recovers before and after each indivisible entry, payout and dismissal", () => {
    const env = setup();
    const { session, team } = env.boot();
    env.blocked.add(coachKey);
    expect(session.compete(team,3)).toBeUndefined();
    expect(env.boot().coach.getSnapshot().clubs[0].unopened["core-pack"]).toBe(3);
    env.blocked.clear();
    session.open();
    const match = session.compete(team,3)!;
    env.blocked.add(coachKey);
    const win = outcome(match,"blue");
    expect(session.checkpoint(match.id,match.battle,win)).toBe(false);
    const restored = env.boot();
    expect(restored.coach.getSnapshot().competition).toEqual(match);
    env.blocked.clear();
    expect(restored.session.checkpoint(match.id,restored.session.getSnapshot().match!.battle,win)).toBe(true);
    env.blocked.add(coachKey);
    expect(restored.session.close(match.id,true)).toBe(false);
    env.blocked.clear();
    expect(env.boot().session.close(match.id,true)).toBe(true);
    expect(env.boot().coach.getSnapshot().clubs[0].unopened["core-pack"]).toBe(6);
  });

  it("keeps unresolved offers intact and untradeable until the owner finishes", () => {
    const env = setup("pendingPackReceipt");
    const { coach, session, team } = env.boot();
    const pending = coach.getSnapshot().clubs[0].offer!;
    expect(pending).toBeTruthy();
    const match = session.compete(team, 0)!;
    expect(coach.rejectPack(team.id, pending)).toBe(false);
    expect(coach.confirmTrade(team.id, pending, { incoming: pending.cards[0], position: 0 })).toBe(false);
    expect(session.close(match.id, false)).toBe(true);
    expect(env.boot().coach.getSnapshot().clubs[0].offer).toEqual(pending);
  });

  it("resumes a separate legacy checkpoint without a wager or replacement", () => {
    const env = setup();
    const legacy = env.open().exhibition;
    const match = legacy.start(env.boot().team,"Normal")!;
    const { session, coach, team } = env.boot();
    expect(session.getSnapshot().match).toEqual(match);
    expect(session.compete(team,1)).toBeUndefined();
    expect(coach.startContest(team.id,2)).toBeUndefined();
    expect(coach.getSnapshot().clubs[0].unopened["core-pack"]).toBe(3);
    expect(session.close(match.id,false)).toBe(true);
    expect(session.compete(team,1)?.stake).toBe(1);
  });

  it("migrates v9 clubs, historical records and offers without reassignment", () => {
    const env = setup("showcase");
    const old = JSON.parse(env.data.get(coachKey)!);
    env.data.set(coachKey, JSON.stringify({ ...old, version:9 }));
    const { coach } = env.boot();
    expect(coach.getSnapshot().clubs).toEqual(old.clubs);
    expect(coach.sponsor()).toBe(true);
    expect(env.boot().coach.getSnapshot().teams).toEqual(old.teams);
    for (const [i,c] of env.boot().coach.getSnapshot().clubs.entries()) {
      expect(c.offer).toEqual(old.clubs[i].offer);
      expect(c.rewards).toEqual(old.clubs[i].rewards);
      expect(c.record).toEqual(old.clubs[i].record);
    }
  });
});
