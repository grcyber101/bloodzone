import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { playAIMatchTurn, playAISetup } from "../../engine/ai";
import { prepareSeriesMatch } from "../../engine/draftSeries";
import { finishCombat } from "../../engine/effects";
import { resolveAction } from "../../engine/resolve";
import type { MatchWinner, Player } from "../../engine/types";
import { DraftNight } from "./DraftNight";
import { createDraftNightSession } from "./draftNightSession";
import { createDraftSeriesStorage } from "./draftSeriesStorage";
import { seriesCommentary, seriesScripts } from "./seriesBroadcast";

const zero = () => 0;
const random = { profile: zero, offers: zero, selections: zero };

function fixture() {
  let raw: string | null = null;
  let fails = false;
  let counter = 0;
  const adapter = createDraftSeriesStorage(() => ({
    getItem: () => raw,
    setItem: (_key, value) => {
      if (fails) throw new Error("quota");
      raw = value;
    },
    removeItem: () => { raw = null; },
  }));
  return {
    adapter,
    raw: () => raw,
    replace: (value: string) => { raw = value; },
    fail: (value: boolean) => { fails = value; },
    session: (random = zero) => createDraftNightSession(random, adapter, () => 42, () => `series-${++counter}`),
  };
}

type Session = ReturnType<typeof createDraftNightSession>;
function draftRoster(session: Session) {
  session.start();
  for (let pick = 0; pick < 10; pick++) {
    const shown = session.getDraft()!;
    session.pick(shown, shown.offer![0]);
  }
}

function planOpening(session: Session, first: Player = "blue") {
  const { arena, profile } = session.openMatch(random)!;
  const initial = arena.battle;
  const placed = resolveAction(initial, { type: "play-card", cardId: initial.resources.blue.hand[0].id,
    target: { x: 3, y: 11 } }).state;
  expect(session.commitBattle(arena, initial, placed)).toBe(true);
  const locked = resolveAction(placed, { type: "commit-setup" }).state;
  expect(session.commitBattle(arena, placed, locked)).toBe(true);
  const revealed = playAISetup(locked, () => first, profile).state;
  expect(session.commitBattle(arena, locked, revealed)).toBe(true);
  return { arena, revealed };
}

function finish(session: Session, winner: MatchWinner) {
  const { arena, revealed } = planOpening(session);
  const result = finishCombat({ ...revealed, units: revealed.units.filter((unit) => unit.player === winner) });
  expect(session.commitBattle(arena, revealed, result)).toBe(true);
  expect(session.commitBattle(arena, revealed, result)).toBe(false);
  return arena.matchId;
}

describe("Draft Series storage and navigation", () => {
  it("saves each selection and restores the exact offer without rolling again", () => {
    const saved = fixture();
    const session = saved.session();
    session.open();
    session.start();
    for (let pick = 0; pick < 10; pick++) {
      const shown = session.getDraft()!;
      session.pick(shown, shown.offer![0]);
      const nextRandom = vi.fn(() => 0.9);
      const restored = saved.session(nextRandom);
      restored.open();
      expect(restored.getSnapshot()).toEqual(session.getSnapshot());
      expect(nextRandom).not.toHaveBeenCalled();
    }
    expect(JSON.parse(saved.raw()!).version).toBe(2);
  });

  it("resumes the overview from the locked save, including a prepared opponent and recorded results", () => {
    const saved = fixture();
    const first = saved.session();
    draftRoster(first);
    const matchId = finish(first, "draw");
    const resumed = saved.session();
    expect(resumed.getSnapshot()).toMatchObject({ arena: null, resultId: matchId,
      series: { currentMatch: null, draws: 1, history: [{ id: matchId, result: "draw" }] } });
    expect(resumed.openMatch(random)).toBeUndefined();
    first.open();
    const markup = renderToStaticMarkup(<DraftNight session={first} onExit={() => {}} />);
    expect(markup).toContain('aria-label="Draft Series"');
    expect(markup).toContain("<dt>Draws</dt><dd>1</dd>");
    expect(markup).toContain('aria-label="Main menu"');
    expect(markup).toContain("Continue to Draft Series");
    expect(markup).not.toContain('data-latest="true"');
    expect(markup.match(/Inspect drafted pick \d+,/g)).toHaveLength(10);
    expect(resumed.acknowledgeResult(matchId)).toBe(true);
    expect(renderToStaticMarkup(<DraftNight session={resumed} onExit={() => {}} />)).not.toContain("Continue to Draft Series");
    expect(resumed.getSnapshot().series?.draws).toBe(1);
    const next = saved.session().openMatch(random)!;
    expect(next.arena.matchId).not.toBe(matchId);
    expect(next.arena.battle).toMatchObject({ phase: "setup", units: [], winner: null });
    expect(next.arena.battle.resources.blue.hand).toHaveLength(10);
    expect(next.arena.battle.resources.red.hand).toHaveLength(10);
  });

  it("shows a prelude only for a newly prepared fixture and resumes the same saved board", () => {
    const saves = fixture();
    const session = saves.session();
    draftRoster(session);
    const fresh = session.openMatch(random)!;
    expect(fresh.resumed).toBe(false);
    const prelude = renderToStaticMarkup(<DraftNight session={session} onExit={() => {}} onEnterArena={() => {}} />);
    expect(prelude).toContain("Match 1");
    expect(prelude).toContain("Enter Arena");
    expect(prelude).not.toContain("Resume Match");
    expect(prelude).not.toContain(JSON.stringify(fresh.profile));
    const restored = saves.session();
    const next = restored.openMatch(random)!;
    expect(next.resumed).toBe(true);
    expect(next.arena).toEqual(fresh.arena);
    const resume = renderToStaticMarkup(<DraftNight session={restored} onExit={() => {}} onNextMatch={() => {}} />);
    expect(resume).toContain("Resume Match");
    expect(resume).not.toContain("Enter Arena");
  });

  it("uses optional desk scripts for series milestones and highlights just the newest result lamp", () => {
    const session = fixture().session();
    draftRoster(session);
    const view = () => {
      const { series, resultId } = session.getSnapshot();
      if (!series || series.status === "drafting") throw new Error("Expected locked roster");
      return { series, resultId };
    };
    const readScript = (preMatch = false) => {
      const { series, resultId } = view();
      return seriesCommentary(series, preMatch, resultId);
    };
    const render = () => renderToStaticMarkup(<DraftNight session={session} onExit={() => {}} />);
    expect(readScript(true)).toBe(seriesScripts.premiere);
    const firstVictory = finish(session, "blue");
    expect(readScript()).toBe(seriesScripts.firstWin);
    expect(render()).toContain('data-tone="victory"');
    expect(render().match(/data-latest="true"/g)).toHaveLength(1);
    expect(session.acknowledgeResult(firstVictory)).toBe(true);
    expect(readScript(true)).toBeUndefined();
    expect(readScript()).toBeUndefined();
    for (const [index, script] of [seriesScripts.firstLoss, seriesScripts.lastChance, seriesScripts.eliminated].entries()) {
      const result = finish(session, "red");
      expect(readScript()).toBe(script);
      expect(render().match(/data-latest="true"/g)).toHaveLength(1);
      expect(render()).toContain('>Continue to Draft Series</button>');
      expect(render()).not.toContain('>New Draft</button>');
      if (index === 1) expect(render()).toContain("One loss left");
      expect(session.acknowledgeResult(result)).toBe(true);
    }
    expect(render()).toContain('data-tone="eliminated"');
    expect(render()).toContain('>New Draft</button>');
  });

  it("blocks silent replacement of corrupt and newer saves", () => {
    const saved = fixture();
    saved.replace("{");
    const corrupt = saved.session();
    corrupt.start();
    expect(corrupt.getSnapshot()).toMatchObject({ series: null, notice: "corrupt" });
    expect(saved.raw()).toBe("{");
    expect(corrupt.resetCorruptSave()).toBe(true);
    corrupt.start();
    expect(corrupt.getSnapshot().series?.status).toBe("drafting");
    const future = '{"version":3,"series":{}}';
    saved.replace(future);
    const newer = saved.session();
    newer.start();
    expect(newer.resetCorruptSave()).toBe(false);
    expect(newer.getSnapshot().notice).toBe("incompatible");
    expect(saved.raw()).toBe(future);
  });

  it("keeps progress available when saving fails and retries it on re-entry", () => {
    const saved = fixture();
    const session = saved.session();
    session.start();
    saved.fail(true);
    const first = session.getDraft()!;
    session.pick(first, first.offer![0]);
    expect(session.getSnapshot().notice).toBe("unavailable");
    expect(saved.session().getDraft()).toEqual(first);
    saved.fail(false);
    session.open();
    expect(saved.session().getDraft()).toEqual(session.getDraft());
    expect(session.getSnapshot().notice).toBeUndefined();
  });

  it("keeps the newer valid series when a stale tab attempts to save", () => {
    const saved = fixture();
    const first = saved.session();
    first.start();
    const stale = saved.session();
    const shown = first.getDraft()!;
    first.pick(shown, shown.offer![0]);
    const staleOffer = stale.getDraft()!;
    expect(stale.pick(staleOffer, staleOffer.offer![1])).toBeUndefined();
    expect(stale.getSnapshot().notice).toBe("changed");
    expect(stale.getDraft()).toEqual(first.getDraft());
    expect(saved.session().getDraft()).toEqual(first.getDraft());
  });

  it("stores voluntary disbandment until the Coach starts a new draft", () => {
    const saved = fixture();
    const session = saved.session();
    draftRoster(session);
    const active = session.getSnapshot().series!;
    expect(session.disband(active)).toBe(true);
    const resumed = saved.session();
    expect(resumed.getDraft()).toBeNull();
    expect(resumed.getSnapshot().series).toMatchObject({ status: "disbanded", reason: "voluntary", id: active.id });
    resumed.start();
    expect(resumed.getSnapshot().series?.id).not.toBe(active.id);
  });

  it("retains a qualified roster on re-entry with registration pending", () => {
    const saved = fixture();
    const session = saved.session();
    draftRoster(session);
    for (let match = 0; match < 10; match++) {
      const id = finish(session, "blue");
      if (match === 8) {
        const series = session.getSnapshot().series;
        if (series?.status !== "active") throw new Error("Expected an active series at match point");
        expect(seriesCommentary(series, false, id)).toBe(seriesScripts.matchPoint);
      }
      expect(session.acknowledgeResult(id)).toBe(true);
    }
    const resumed = saved.session();
    resumed.open();
    resumed.start();
    expect(resumed.getSnapshot().series).toMatchObject({ status: "qualified", victories: 10 });
    const markup = renderToStaticMarkup(<DraftNight session={resumed} onExit={() => {}} />);
    expect(markup).toContain("Pro registration pending");
    expect(markup).toContain('data-tone="qualified"');
    const qualified = resumed.getSnapshot().series;
    if (qualified?.status !== "qualified") throw new Error("Expected qualified roster");
    expect(seriesCommentary(qualified, false, null)).toBe(seriesScripts.qualified);
    expect(markup).not.toContain("Disband team");
    expect(markup).not.toContain("Next Match");
  });

  it("migrates a version 1 draft and prepared fixture without changing offers or rolling a new opponent", () => {
    const saved = fixture();
    const first = saved.session();
    first.start();
    const draft = first.getSnapshot().series!;
    saved.replace(JSON.stringify({ version: 1, series: draft }));
    const resumed = saved.session();
    expect(resumed.getSnapshot().series).toEqual(draft);
    for (let i = 0; i < 10; i++) {
      const shown = resumed.getDraft()!;
      resumed.pick(shown, shown.offer![0]);
    }
    expect(JSON.parse(saved.raw()!).version).toBe(2);
    const prepared = prepareSeriesMatch(resumed.getSnapshot().series!, "legacy-match", 43, random)!;
    saved.replace(JSON.stringify({ version: 1, series: prepared }));
    const neverRoll = vi.fn(zero);
    const next = saved.session().openMatch({ profile: neverRoll, offers: neverRoll, selections: neverRoll })!;
    expect(neverRoll).not.toHaveBeenCalled();
    expect(next.arena.matchId).toBe("legacy-match");
    expect(next.arena.battle.resources.red.hand.map(({ definitionId }) => definitionId)).toEqual(prepared.currentMatch?.opponent.roster);
  });

  it("restores exact setup and combat checkpoints and applies an AI turn only from its saved starting state", () => {
    const saved = fixture();
    const original = saved.session();
    draftRoster(original);
    const { arena, profile } = original.openMatch(random)!;
    const planned = resolveAction(arena.battle, { type: "play-card", cardId: arena.battle.resources.blue.hand[0].id,
      target: { x: 3, y: 11 } }).state;
    expect(original.commitBattle(arena, arena.battle, planned)).toBe(true);
    const resumed = saved.session();
    const opening = resumed.openMatch(random)!.arena;
    expect(opening.battle).toEqual(planned);
    const locked = resolveAction(opening.battle, { type: "commit-setup" }).state;
    expect(resumed.commitBattle(opening, opening.battle, locked)).toBe(true);
    const revealSession = saved.session();
    const aiSetup = revealSession.openMatch(random)!.arena;
    const revealed = playAISetup(aiSetup.battle, () => "red", profile).state;
    expect(revealSession.commitBattle(aiSetup, aiSetup.battle, revealed)).toBe(true);
    const combatSession = saved.session();
    const combat = combatSession.openMatch(random)!.arena;
    expect(combat.battle).toEqual(revealed);
    expect(combat.battle.firstTeam).toBe("red");
    const turn = playAIMatchTurn(combat.battle, profile).state;
    expect(combatSession.commitBattle({ ...combat, matchId: "wrong" }, combat.battle, turn)).toBe(false);
    expect(combatSession.commitBattle(combat, combat.battle, turn)).toBe(true);
    expect(combatSession.commitBattle(combat, combat.battle, turn)).toBe(false);
    expect(saved.session().openMatch(random)!.arena.battle).toEqual(JSON.parse(JSON.stringify(turn)));
  });

  it("keeps a damaged arena snapshot explicit and never replaces it with a fresh battle", () => {
    const saved = fixture();
    const session = saved.session();
    draftRoster(session);
    session.openMatch(random);
    const data = JSON.parse(saved.raw()!);
    data.arena.matchId = "different";
    saved.replace(JSON.stringify(data));
    const restored = saved.session();
    expect(restored.getSnapshot().arenaIssue).toBe(true);
    expect(restored.openMatch(random)).toBeUndefined();
    expect(JSON.parse(saved.raw()!).arena.matchId).toBe("different");
    const view = renderToStaticMarkup(<DraftNight session={restored} onExit={() => {}} onNextMatch={() => {}} />);
    expect(view).toContain("The saved arena cannot be restored.");
  });

  it("keeps the previous checkpoint when an arena write fails and commits a result on retry", () => {
    const saved = fixture();
    const session = saved.session();
    draftRoster(session);
    const { arena, revealed } = planOpening(session);
    const won = finishCombat({ ...revealed, units: revealed.units.filter(({ player }) => player === "blue") });
    saved.fail(true);
    expect(session.commitBattle(arena, revealed, won)).toBe(false);
    const restored = saved.session().getSnapshot();
    expect(restored.arena?.battle).toEqual(revealed);
    expect(restored.series?.victories).toBe(0);
    saved.fail(false);
    expect(session.commitBattle(arena, revealed, won)).toBe(true);
    expect(saved.session().getSnapshot()).toMatchObject({ arena: null, resultId: arena.matchId, series: { victories: 1 } });
  });
});
