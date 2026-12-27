import { describe, expect, it, vi } from "vitest";
import { playAISetup } from "../../engine/ai";
import { isDraftSeries } from "../../engine/draftSeries";
import { finishCombat } from "../../engine/effects";
import { isProfessionalTeam, isRegistrationDraft } from "../../engine/professionalTeam";
import { resolveAction } from "../../engine/resolve";
import { createDraftNightSession } from "../draft/draftNightSession";
import { createDraftSeriesStorage, emptySeriesSave } from "../draft/draftSeriesStorage";
import { audioPreference } from "../pixi/matchAudio";
import { hapticPreference } from "../pixi/matchFeedback";
import { progressionStorageKey } from "../progressionStorageKey";
import { buildProgressionFixture, type ProgressionFixture } from "./progressionFixtures";

const zero = () => 0;
const random = { offers: zero, selections: zero, profile: zero };

function stores() {
  const data = new Map<string, string>();
  const access = {
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => { data.set(key, value); }),
    removeItem: vi.fn((key: string) => { data.delete(key); }),
  };
  const dev = createDraftSeriesStorage(() => access, true);
  const production = createDraftSeriesStorage(() => access);
  let nextId = 0;
  const session = () => createDraftNightSession(zero, dev, () => Date.UTC(2026, 11, 8), () => `test-${++nextId}`);
  function seed(id: ProgressionFixture) {
    const current = dev.read();
    if (current.kind !== "ready") throw new Error("Expected a readable playtest save");
    expect(dev.write(buildProgressionFixture(id), current.raw).kind).toBe("saved");
  }
  return { dev, production, data, access, session, seed };
}

describe("Progression fixtures", () => {
  it.each([
    ["fresh", null, 0, 0, 0, 0],
    ["legacyDraft", "drafting", 1, 0, 0, 0],
    ["legacyQualified", "qualified", 10, 10, 0, 0],
    ["pendingSigning", "qualified", 10, 10, 0, 0],
    ["proReview", null, 0, 0, 0, 3],
    ["full", null, 0, 0, 0, 3],
    ["partial", "drafting", 4, 0, 0, 0],
    ["opening", "active", 10, 0, 0, 0],
    ["lastChance", "active", 10, 0, 2, 0],
    ["midway", "active", 10, 5, 1, 0],
    ["matchPoint", "active", 10, 9, 2, 0],
    ["thirdDefeat", "disbanded", 10, 0, 3, 0],
    ["eliminated", "disbanded", 10, 6, 3, 0],
    ["eliminatedWithTeams", "disbanded", 10, 4, 3, 2],
    ["interruptedElimination", "disbanded", 10, 8, 3, 0],
    ["farewell", null, 0, 0, 0, 0],
    ["qualified", "qualified", 10, 10, 2, 0],
    ["registration", "qualified", 10, 10, 0, 0],
    ["oneTeam", null, 0, 0, 0, 1],
    ["severalTeams", null, 0, 0, 0, 2],
    ["teamsAndSeries", "active", 10, 0, 2, 2],
  ] as const)("round-trips the deterministic %s fixture through the existing validators",
    (id, status, picks, wins, losses, teams) => {
      const { seed, session } = stores();
      const expected = buildProgressionFixture(id);
      expect(buildProgressionFixture(id)).toEqual(expected);
      seed(id);
      const restored = session().getSnapshot();
      expect(restored).toMatchObject(expected);
      expect(restored.series?.status ?? null).toBe(status);
      expect(restored.series?.draft.picks.length ?? 0).toBe(picks);
      expect(restored.series?.victories ?? 0).toBe(wins);
      expect(restored.series?.defeats ?? 0).toBe(losses);
      expect(restored.teams).toHaveLength(teams);
      if (restored.series) expect(isDraftSeries(restored.series)).toBe(true);
      if (restored.registration) expect(isRegistrationDraft(restored.registration, restored.series)).toBe(true);
      expect(!!restored.registration).toBe(id === "registration");
      expect(restored.teams.every(isProfessionalTeam)).toBe(true);
    },
  );

  it("requires a durable one-shot sting claim and protects other teams from stale dismissal", () => {
    const { seed, session, access } = stores();
    seed("eliminatedWithTeams");
    const first = session(), stale = session();
    const { series, resultId, teams, clubs } = first.getSnapshot();
    access.setItem.mockImplementationOnce(() => { throw Error("storage full"); });
    expect(first.presentElimination(series!)).toBe(false);
    expect(first.getSnapshot().pendingElimination).toBe(true);
    expect(first.presentElimination(series!)).toBe(true);
    expect(stale.presentElimination(stale.getSnapshot().series!)).toBe(false);
    expect(first.acknowledgeResult(resultId!)).toBe(true);
    first.start();
    expect(stale.acknowledgeResult(resultId!)).toBe(false);
    expect(session().getSnapshot()).toMatchObject({ teams, clubs, campaignSlot: 3, series: { status: "drafting" } });
  });

  it("locks the custom identity, original slot and signed position only after a durable registration", () => {
    const { seed, session, access } = stores();
    seed("pendingSigning");
    const initial = session();
    const { series, signing, campaignSlot } = initial.getSnapshot();
    if (!series?.roster || typeof signing !== "object" || !("cards" in signing)) throw Error("Missing signing");
    const identity = buildProgressionFixture("registrationReady").registration!.identity;
    expect(initial.registerTeam(series.id, identity)).toBeUndefined();
    const choice = { position: 7, incoming: signing.cards[2] };
    expect(initial.confirmTrade(series.id, signing, choice)).toBe(true);
    expect(initial.saveRegistration({seriesId: series.id, identity})).toBe(true);
    const resumed = session(), stale = session();
    expect(resumed.getSnapshot().registration?.identity).toEqual(identity);
    expect(resumed.confirmTrade(series.id, signing, choice)).toBe(false);
    access.setItem.mockImplementationOnce(() => { throw Error("quota"); });
    expect(resumed.registerTeam(series.id, identity)).toBeUndefined();
    expect(session().getSnapshot().signing).toEqual(choice);
    const team = resumed.registerTeam(series.id, identity)!;
    expect(Object.isFrozen(team)).toBe(true);
    const expected = [...series.roster];
    expected[7] = choice.incoming;
    expect(team).toMatchObject({ ...identity, id: series.id, foundingRoster: series.roster, roster: expected });
    expect(stale.registerTeam(series.id, identity)).toBeUndefined();
    expect(resumed.saveRegistration({seriesId:series.id, identity})).toBe(false);
    expect(session().getSnapshot()).toMatchObject({ teams:[team], series:null, clubs:[{slot:campaignSlot, teamId:series.id}] });
  });

  it("validates international names and all emblem identifiers at registration", () => {
    const { seed, session } = stores();
    seed("partialIdentity");
    const current = session();
    const { seriesId, identity } = current.getSnapshot().registration!;
    if (identity.emblemId !== "custom") throw Error("Missing emblem");
    for (const changes of [{name:"   "}, {name:"W".repeat(21)}, {name:"a\u202eb"}, {foundation:"none"},
      {insignia:"unknown"}, {background:"bogus"}, {decoration:"bad"}, {primary:identity.secondary}]) {
      expect(current.registerTeam(seriesId, {...identity, ...changes} as typeof identity)).toBeUndefined();
    }
    const name = "星! " + "W".repeat(17);
    expect(current.registerTeam(seriesId, {...identity, name:"  " + name + " ", decoration:"none", background:"none"})?.name).toBe(name);
    expect(session().getSnapshot().teams[0].name).toBe(name);
  });

  it("does not read or modify production progression or preferences when replacing or resetting playtest fixtures", () => {
    const { dev, production, access, data, session, seed } = stores();
    expect(production.write(buildProgressionFixture("partial"), null).kind).toBe("saved");
    const saved = data.get("bloodzone.draft-series");
    access.getItem.mockClear();
    access.setItem.mockClear();

    expect(session().getSnapshot().series).toBeNull();
    seed("oneTeam");
    expect(session().getSnapshot().teams).toHaveLength(1);
    const stale = dev.read();
    if (stale.kind !== "ready") throw new Error("Expected the loaded fixture");
    seed("matchPoint");
    expect(dev.write(emptySeriesSave, stale.raw).kind).toBe("conflict");
    seed("fresh");
    expect(session().getSnapshot()).toMatchObject(emptySeriesSave);

    const devKey = "bloodzone.dev.progression.draft-series";
    for (const { mock } of [access.getItem, access.setItem, access.removeItem]) {
      expect(mock.calls.length).toBeGreaterThan(0);
      expect(mock.calls.every(([key]) => key === devKey)).toBe(true);
    }
    expect(data.get("bloodzone.draft-series")).toBe(saved);
    expect(production.read()).toMatchObject({ kind: "ready", save: { teams: [], series: { status: "drafting" } } });
    expect(progressionStorageKey(audioPreference, true)).toBe("bloodzone.dev.progression.audio.v1");
    expect(progressionStorageKey(hapticPreference, true)).toBe("bloodzone.dev.progression.haptics");
    expect(progressionStorageKey(audioPreference)).toBe(audioPreference);
    expect(progressionStorageKey(hapticPreference)).toBe(hapticPreference);
  });

  it.each([
    ["matchPoint", "blue", "qualified", 0],
    ["teamsAndSeries", "red", "disbanded", 2],
  ] as const)("runs the real arena and result receipt from %s", (id, winner, status, teams) => {
    const { seed, session } = stores();
    seed(id);
    const start = session();
    const { arena, profile } = start.openMatch(random)!;
    const initial = arena.battle;
    const placed = resolveAction(initial, {
      type: "play-card", cardId: initial.resources.blue.hand[0].id, target: { x: 3, y: initial.height - 1 },
    }).state;
    expect(start.commitBattle(arena, initial, placed)).toBe(true);

    const resumed = session();
    const match = resumed.openMatch(random)!;
    expect(match.resumed).toBe(true);
    expect(match.arena.battle).toEqual(placed);
    const locked = resolveAction(match.arena.battle, { type: "commit-setup" }).state;
    expect(resumed.commitBattle(match.arena, match.arena.battle, locked)).toBe(true);
    const revealed = playAISetup(locked, () => "blue", profile).state;
    expect(resumed.commitBattle(match.arena, locked, revealed)).toBe(true);
    const outcome = finishCombat({ ...revealed, units: revealed.units.filter((unit) => unit.player === winner) });
    expect(resumed.commitBattle(match.arena, revealed, outcome)).toBe(true);
    expect(resumed.commitBattle(match.arena, revealed, outcome)).toBe(false);

    const after = session();
    expect(after.getSnapshot()).toMatchObject({ arena: null, resultId: arena.matchId, series: { status } });
    expect(after.getSnapshot().teams).toHaveLength(teams);
    expect(after.openMatch(random)).toBeUndefined();
    if (status === "disbanded") {
      expect(after.getSnapshot().campaignSlot).toBeUndefined();
      expect(after.presentElimination(after.getSnapshot().series!)).toBe(true);
      const reopened = session();
      expect(reopened.presentElimination(reopened.getSnapshot().series!)).toBe(false);
      expect(reopened.getSnapshot().series?.roster).toEqual(start.getSnapshot().series?.roster);
      expect(reopened.getSnapshot().clubs).toEqual(buildProgressionFixture(id).clubs);
    }
    expect(after.acknowledgeResult(arena.matchId)).toBe(true);
    expect(after.acknowledgeResult(arena.matchId)).toBe(false);
    if (status === "disbanded") {
      expect(after.getSnapshot().campaignSlot).toBeUndefined();
      after.start();
      expect(session().getSnapshot()).toMatchObject({ series: { status: "drafting" }, teams: buildProgressionFixture(id).teams });
    }
  });

  it("persists registration edits and registers a test team once even when another tab still has the old fixture", () => {
    const { seed, session, production } = stores();
    seed("partialIdentity");
    const first = session();
    const draft = first.getSnapshot().registration!;
    expect(first.saveRegistration({ ...draft, identity: { ...draft.identity, name: "Night Terrors" } })).toBe(true);
    const reopened = session();
    const stale = session();
    const { identity, seriesId } = reopened.getSnapshot().registration!;
    expect(identity.name).toBe("Night Terrors");
    expect(reopened.registerTeam(seriesId, identity)?.name).toBe("Night Terrors");
    expect(reopened.registerTeam(seriesId, identity)).toBeUndefined();
    expect(stale.registerTeam(seriesId, identity)).toBeUndefined();
    expect(session().getSnapshot()).toMatchObject({ series: null, registration: null, resultId: null });
    expect(session().getSnapshot().teams).toHaveLength(1);
    expect(production.read()).toMatchObject({ kind: "ready", raw: null, save: emptySeriesSave });
  });
});
