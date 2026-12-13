import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { acquireCards } from "../../engine/cardCollection";
import { cardDefinition } from "../../engine/cardDefinitions";
import { commitSetup, playCard } from "../../engine/cards";
import { isExhibitionMatch, isExhibitionTeam } from "../../engine/exhibition";
import { restoreProfessionalTeam } from "../../engine/professionalTeam";
import { createDraftNightSession } from "../draft/draftNightSession";
import { createDraftSeriesStorage } from "../draft/draftSeriesStorage";
import { createExhibitionSession } from "../exhibition/exhibitionSession";
import { buildProgressionFixture } from "../playtest/progressionFixtures";
import { TeamEditor } from "./TeamEditor";

const key = "bloodzone.draft-series";
const exhibitionKey = "bloodzone.exhibition";
const rng = () => .35;
const fixture = buildProgressionFixture("teamEditing");
const replacements = Array<"core-001">(10).fill("core-001");

function harness() {
  const raw = new Map<string, string>();
  let blocked = false;
  let match = 0;
  const access = () => ({
    getItem: (key: string) => raw.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (blocked) throw new Error("storage unavailable");
      raw.set(key, value);
    },
    removeItem: (key: string) => { raw.delete(key); },
  });
  const storage = createDraftSeriesStorage(access);
  const initial = buildProgressionFixture("teamsAndSeries");
  const packs = buildProgressionFixture("pendingPackReceipt");
  const collection = acquireCards(fixture.collection, [...replacements, ...packs.packs.receipt!.cards]);
  expect(storage.write({ ...initial, collection, packs: packs.packs }, null).kind).toBe("saved");
  const session = () => createDraftNightSession(rng, storage);
  const exhibition = () => {
    const rewardCoach = session();
    return createExhibitionSession(access, false, { profile: rng, offers: rng, selections: rng }, () => `match-${++match}`,
      { record: rewardCoach.recordExhibitionReward, recorded: (id) => !!rewardCoach.durableExhibitionReward(id) });
  }

  return { raw, session, exhibition, block: (value: boolean) => { blocked = value; } };
}

describe("professional roster management", () => {
  it("migrates versions without an active/founding split and keeps their identities", () => {
    const { raw, session } = harness();
    const save = JSON.parse(raw.get(key)!);
    save.version = 5;
    for (const team of save.teams) delete team.foundingRoster;
    raw.set(key, JSON.stringify(save));
    const loaded = session().getSnapshot();
    expect(loaded.teams).toEqual(fixture.teams);
    expect(loaded.teams[0].roster).toEqual(loaded.teams[0].foundingRoster);
    expect(loaded.packs).toEqual(save.packs);
    expect(loaded.collection).toEqual(save.collection);
  });

  it("preserves founding history after every active card changes, with shared quantities across teams", () => {
    const { session } = harness();
    const coach = session();
    const original = coach.getSnapshot();
    for (const team of original.teams) expect(coach.updateTeamRoster(team, replacements)).toBe(true);
    const restored = session().getSnapshot();
    expect(restored.teams.map(({ roster }) => roster)).toEqual([replacements, replacements]);
    expect(restored.teams.map(({ foundingRoster }) => foundingRoster)).toEqual(original.teams.map(({ foundingRoster }) => foundingRoster));
    expect(restored.teams.map(({ roster: _roster, ...data }) => data)).toEqual(original.teams.map(({ roster: _roster, ...data }) => data));
    expect(restored.collection).toEqual(original.collection);
    expect(restored.series).toEqual(original.series);
    expect(restored.packs).toEqual(original.packs);
  });

  it("rejects invalid, unowned, duplicate Elite and insufficient-card proposals", () => {
    const { session, raw } = harness();
    const save = JSON.parse(raw.get(key)!);
    delete save.collection["core-006"];
    raw.set(key, JSON.stringify(save));
    const coach = session();
    const [team] = coach.getSnapshot().teams;
    const before = raw.get(key);
    for (const ids of [
      replacements.slice(1), [...replacements, "core-001"], Array(10).fill("core-021"),
      [...replacements.slice(1), "missing"], [...replacements.slice(2), "core-011", "core-011"],
      [...replacements.slice(8), ...Array(8).fill("core-028")], [...replacements.slice(1), "core-006"],
    ]) expect(coach.updateTeamRoster(team, ids)).toBe(false);
    expect(raw.get(key)).toBe(before);
  });

  it("keeps the old roster on failed writes and rejects stale edits", () => {
    const env = harness();
    const coach = env.session();
    const stale = env.session();
    const [team] = coach.getSnapshot().teams;
    const raw = env.raw.get(key);
    env.block(true);
    expect(coach.updateTeamRoster(team, replacements)).toBe(false);
    expect(env.raw.get(key)).toBe(raw);
    expect(coach.getSnapshot().teams[0]).toBe(team);
    env.block(false);
    expect(coach.updateTeamRoster(team, replacements)).toBe(true);
    expect(stale.updateTeamRoster(stale.getSnapshot().teams[0], team.roster)).toBe(false);
    expect(stale.getSnapshot()).toMatchObject({ notice: "changed", teams: [{ roster: replacements }, coach.getSnapshot().teams[1]] });
    expect(coach.updateTeamRoster(team, team.roster)).toBe(false);
  });

  it("retains a roster with an ownership mismatch and allows a legal replacement", () => {
    const { raw, session } = harness();
    const save = JSON.parse(raw.get(key)!);
    save.teams[0].roster = Array(10).fill("core-006");
    raw.set(key, JSON.stringify(save));
    const coach = session();
    const [team] = coach.getSnapshot().teams;
    expect(coach.getSnapshot().rosterIssues).toEqual([team.id]);
    expect(team.roster).toEqual(Array(10).fill("core-006"));
    expect(coach.updateTeamRoster(team, replacements)).toBe(true);
    expect(session().getSnapshot().rosterIssues).toBeUndefined();
    expect(restoreProfessionalTeam({ ...team, foundingRoster: replacements }, false)).toBeUndefined();
  });

  it("resumes the original Exhibition checkpoint and starts a rematch with the edited roster", () => {
    const { raw, session, exhibition } = harness();
    const coach = session();
    const [team] = coach.getSnapshot().teams;
    const arena = exhibition();
    const match = arena.start(team, "Normal")!;
    const card = match.battle.resources.blue.hand[0];
    const planned = playCard(match.battle, { cardId: card.id, target: { x: 0, y: match.battle.height - 1 } }).state;
    expect(arena.checkpoint(match.id, match.battle, planned)).toBe(true);
    const untouched = raw.get(exhibitionKey);
    expect(coach.updateTeamRoster(team, replacements)).toBe(true);
    expect(raw.get(exhibitionKey)).toBe(untouched);
    const restored = exhibition();
    const suspended = restored.getSnapshot().match!;
    const [current] = session().getSnapshot().teams;
    expect(suspended).toEqual({ ...match, battle: planned });
    expect(isExhibitionTeam(suspended, current)).toBe(true);
    expect(isExhibitionTeam(suspended, fixture.teams[1])).toBe(false);
    let battle = commitSetup(suspended.battle, () => "blue").state;
    const enemy = battle.resources.red.hand.find((slot) => cardDefinition(slot).effect.type === "deploy")!;
    battle = playCard(battle, { cardId: enemy.id, target: { x: 0, y: 0 } }).state;
    battle = commitSetup(battle, () => "blue").state;
    const won = { ...battle, phase: "complete" as const, winner: "blue" as const,
      units: battle.units.filter(({ player }) => player === "blue") };
    expect(restored.checkpoint(match.id, suspended.battle, won)).toBe(true);
    const replay = restored.replay(match.id, current)!;
    expect(replay.roster).toEqual(replacements);
    expect(replay.id).not.toBe(match.id);
    expect(isExhibitionMatch(replay)).toBe(true);
    expect(exhibition().getSnapshot().match).toEqual(replay);
    expect(restored.close(replay.id, false)).toBe(true);
    expect(restored.start(current, "Easy")?.roster).toEqual(replacements);
  });

  it("renders a disabled save with the roster unchanged and shows owned counts", () => {
    const team = fixture.teams[0];
    const page = renderToStaticMarkup(<TeamEditor team={team} collection={fixture.collection}
      onSave={() => false} onCancel={() => {}} onMenu={() => {}} />);
    expect(page).toContain("10/10");
    expect(page).toContain("Available owned cards");
    expect(page).toContain('disabled="">Save Team');
    expect(page).toContain('aria-label="Inspect owned VIPER"');
  });
});
