import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createDraftSeriesStorage } from "../draft/draftSeriesStorage";
import { createDraftNightSession } from "../draft/draftNightSession";
import { createBattle } from "../../engine/battle";
import { cardDefinition } from "../../engine/cardDefinitions";
import { commitSetup, playCard } from "../../engine/cards";
import { exhibitionResult, isExhibitionMatch, type ExhibitionMatch } from "../../engine/exhibition";
import type { MatchWinner } from "../../engine/types";
import { buildProgressionFixture } from "../playtest/progressionFixtures";
import { Exhibition } from "./Exhibition";
import { createExhibitionSession, exhibitionStorageKey } from "./exhibitionSession";

const teams = buildProgressionFixture("severalTeams").teams;
function harness() {
  const raw = new Map<string, string>([["bloodzone.draft-series", "untouched"]]);
  const access = () => ({
    getItem: (key: string) => raw.get(key) ?? null,
    setItem: (key: string, value: string) => { raw.set(key, value); },
    removeItem: (key: string) => { raw.delete(key); },
  });
  let id = 0;
  let roll = 0;
  const values = [0, .999, .72];
  const processed = new Set<string>();
  const session = (playtest = false) => createExhibitionSession(access, playtest, {
    profile: () => values[roll++ % values.length], offers: () => .35, selections: () => .63,
  }, () => `match-${++id}`, { record: (id) => { processed.add(id); return true; }, recorded: (id) => processed.has(id) });
  return { raw, access, session };
}

function combat(match: ExhibitionMatch) {
  let battle = match.battle;
  for (const player of ["blue", "red"] as const) {
    const card = battle.resources[player].hand.find((card) => cardDefinition(card).effect.type === "deploy")!;
    battle = playCard(battle, { cardId: card.id, target: { x: 0, y: player === "blue" ? battle.height - 1 : 0 } }).state;
    battle = commitSetup(battle, () => "blue").state;
  }
  expect(battle.phase).toBe("combat");
  return battle;
}

describe("Exhibition", () => {
  it.each([["Easy", 10, 40], ["Normal", 30, 70], ["Hard", 60, 100]] as const)(
    "uses the registered roster and independent %s rolls",
    (difficulty, min, max) => {
      const match = harness().session().start(teams[1], difficulty)!;
      expect(match).toMatchObject({
        teamId: teams[1].id, difficulty, roster: teams[1].roster,
        opponent: { profile: { draftingIntelligence: min, tacticalIntelligence: max, playingStyle: "Tactical" } },
      });
      expect(match.roster).not.toBe(teams[1].roster);
      expect(match.battle.resources.blue.hand.map((card) => card.definitionId)).toEqual(teams[1].roster);
      expect(match.battle.resources.red.hand.map((card) => card.definitionId)).toEqual(match.opponent.roster);
      expect(isExhibitionMatch(JSON.parse(JSON.stringify(match)))).toBe(true);
    },
  );

  it("uses the selected Locker Room unless a suspended match already owns the slot", () => {
    const session = harness().session();
    const render = () => renderToStaticMarkup(<Exhibition session={session} match={session.getSnapshot().match}
      teams={teams} preferredTeamId={teams[0].id} notice={undefined} getPlayableTeam={() => teams[0]}
      onEnter={() => {}} onMenu={() => {}} />);
    const setup = render();
    expect(setup).toContain(teams[0].name);
    expect(setup).toContain("Compete");
    expect(setup).toContain("Practice Match");
    expect(setup).not.toContain("Play Skirmish");
    expect(setup).toContain("Next competition");
    expect(setup).not.toContain("Difficulty");
    expect(setup).toContain("Play Scrim");
    expect(setup).not.toContain("Exhibition");
    session.start(teams[1], "Hard");
    const suspended = render();
    expect(suspended).toContain(teams[1].name);
    expect(suspended).toContain("Resume Match");
    expect(suspended).not.toContain("Play Scrim");
  });

  it("restores private setup and locks a match until explicitly abandoned", () => {
    const { session, raw } = harness();
    const play = session();
    const match = play.start(teams[0], "Normal")!;
    const card = match.battle.resources.blue.hand[0];
    const planned = playCard(match.battle, { cardId: card.id, target: { x: 0, y: match.battle.height - 1 } }).state;
    expect(planned.setup.blue.plays).toHaveLength(1);
    expect(play.checkpoint(match.id, match.battle, planned)).toBe(true);
    expect(play.checkpoint(match.id, match.battle, planned)).toBe(false);
    const restored = session();
    expect(restored.getSnapshot().match).toEqual({ ...match, battle: planned });
    expect(restored.start(teams[1], "Hard")).toBeUndefined();
    expect(restored.replay(match.id, teams[0])).toBeUndefined();
    expect(restored.close(match.id, true)).toBe(false);
    expect(restored.close(match.id, false)).toBe(true);
    expect(session().getSnapshot().match).toBeNull();
    expect(raw.get("bloodzone.draft-series")).toBe("untouched");
  });

  it("counts professional losses and draws once across checkpoints, reloads and acknowledgement", () => {
    const { access } = harness();
    const store = createDraftSeriesStorage(access, true);
    const original = buildProgressionFixture("showcase");
    expect(store.write(original, null).kind).toBe("saved");
    const team = original.teams[1];
    for (const winner of ["red", "draw"] as const) {
      const session = () => {
        const coach = createDraftNightSession(Math.random, store);
        return createExhibitionSession(access, true, undefined, () => winner, {
          record: () => false, recorded: () => false, nonVictory: coach.recordNonVictory,
        });
      };
      const game = session();
      const match = game.start(team, "Easy")!;
      const board = combat(match);
      const result = { ...board, phase: "complete" as const, winner,
        units: board.units.filter(unit => unit.player === winner) };
      expect(game.checkpoint(match.id, match.battle, result)).toBe(true);
      const reopened = session();
      reopened.open();
      expect(reopened.close(match.id, true)).toBe(true);
    }
    const coach = createDraftNightSession(Math.random, store);
    expect(coach.recordNonVictory("red")).toBe(false);
    const { clubs } = coach.getSnapshot();
    expect(clubs).toEqual(original.clubs.map(club => club.teamId === team.id
      ? { ...club, record: { defeats: 4, draws: 2, last: "draw", partial: false } } : club));
  });

  it("resumes an 8×12 checkpoint and starts the rematch on 7×7", () => {
    const { raw, session } = harness();
    const match = session().start(teams[0], "Normal")!;
    expect(match.battle).toMatchObject({ width: 7, height: 7 });
    const legacy = createBattle(8, 12, { core: { blue: match.roster, red: match.opponent.roster } });
    const combatBoard = combat({ ...match, battle: legacy });
    const save = JSON.parse(raw.get(exhibitionStorageKey)!);
    save.match.battle = combatBoard;
    raw.set(exhibitionStorageKey, JSON.stringify(save));
    const restored = session();
    const resumed = restored.getSnapshot().match!.battle;
    expect(resumed).toEqual(combatBoard);
    expect(restored.checkpoint(match.id, resumed, match.battle)).toBe(false);
    const outcome = { ...resumed, phase: "complete" as const, winner: "blue" as const,
      units: resumed.units.filter(({ player }) => player === "blue") };
    expect(restored.checkpoint(match.id, resumed, outcome)).toBe(true);
    expect(restored.replay(match.id, teams[0])?.battle).toMatchObject({ width: 7, height: 7 });
  });

  it.each(["blue", "red", "draw"] as const)("keeps a %s result until acknowledged", (winner: MatchWinner) => {
    const { session } = harness();
    const active = session();
    const match = active.start(teams[0], "Easy")!;
    const board = combat(match);
    const outcome = { ...board, phase: "complete" as const, winner, units: board.units.filter(({ player }) => player === winner) };
    expect(active.checkpoint(match.id, match.battle, outcome)).toBe(true);
    const restored = session();
    expect(restored.getSnapshot().match?.battle).toEqual(outcome);
    expect(restored.close(match.id, false)).toBe(false);
    expect(restored.start(teams[1], "Hard")).toBeUndefined();
    const markup = renderToStaticMarkup(<Exhibition session={restored} match={restored.getSnapshot().match} teams={teams} getPlayableTeam={(id) => teams.find((team) => team.id === id)}
      notice={undefined} onEnter={() => {}} onMenu={() => {}} />);
    // The result heading receives focus on entry, so it carries tabIndex.
    expect(markup).toMatch(new RegExp(`<h2[^>]*>${exhibitionResult(winner)}</h2>`));
    expect(markup).toContain("Play Scrim");
    expect(markup).toContain("Main Menu");
    expect(markup).not.toContain("My Teams");
    expect(restored.replay(match.id, teams[1])).toBeUndefined();
    const rematch = restored.replay(match.id, teams[0])!;
    expect(rematch.id).not.toBe(match.id);
    expect(rematch.battle.phase).toBe("setup");
    expect(rematch).toMatchObject({ teamId: match.teamId, roster: match.roster, difficulty: match.difficulty });
    expect(restored.replay(match.id, teams[0])).toBeUndefined();
  });

  it("isolates playtest saves and rejects stale writes without replacing another tab's match", () => {
    const { session } = harness();
    const one = session();
    const two = session();
    const match = one.start(teams[0], "Easy")!;
    expect(two.start(teams[1], "Normal")).toBeUndefined();
    expect(two.getSnapshot().notice).toBe("changed");
    expect(session(true).getSnapshot().match).toBeNull();
    expect(session(true).start(teams[1], "Hard")).toBeDefined();
    expect(session().getSnapshot().match).toEqual(match);
  });

  it("preserves malformed saves and refuses checkpoints when storage is unavailable", () => {
    const { session, raw, access } = harness();
    raw.set(exhibitionStorageKey, "{bad");
    const broken = session();
    expect(broken.getSnapshot().notice).toBe("corrupt");
    expect(broken.start(teams[0], "Easy")).toBeUndefined();
    expect(raw.get(exhibitionStorageKey)).toBe("{bad");
    expect(broken.resetUnreadable()).toBe(true);
    let blocked = false;
    const safe = createExhibitionSession(() => {
      if (blocked) throw new Error("Storage blocked");
      return access();
    });
    const match = safe.start(teams[0], "Easy")!;
    blocked = true;
    expect(safe.checkpoint(match.id, match.battle, combat(match))).toBe(false);
    expect(safe.getSnapshot()).toEqual({ match, rewardEligible: false, notice: "unavailable" });
  });
});
