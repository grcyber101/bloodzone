import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { validateCoreDeck } from "../../engine/coreSet";
import { createDialogueController } from "../broadcast/dialogue";
import { DraftNight } from "./DraftNight";
import { draftedRoster, createDraftNightSession, type DraftCardId } from "./draftNightSession";
import { draftNightScript } from "./draftNightScript";
import { handPlacement, skimCardIndex } from "../pixi/layout";
import type { TeamDraftState } from "../../engine/teamDraft";

describe("Draft Night integration", () => {
  it("starts the engine once when the studio intro is skipped", () => {
    const random = vi.fn(() => 0);
    const session = createDraftNightSession(random);
    const dialogue = createDialogueController();
    dialogue.start(draftNightScript.intro, { onComplete: session.start });
    expect(session.getDraft()).toBeNull();
    expect(random).not.toHaveBeenCalled();
    const frame = dialogue.getState();
    if (frame.status !== "playing") throw new Error("Expected intro dialogue");
    dialogue.skip(frame);
    const firstOffer = session.getDraft();
    expect(firstOffer?.offer).toHaveLength(4);
    dialogue.skip(frame);
    session.start();
    expect(session.getDraft()).toBe(firstOffer);
    expect(random).toHaveBeenCalledTimes(4);
    const markup = renderToStaticMarkup(<DraftNight session={session} onExit={() => {}} />);
    expect(markup).toContain('<h1 class="sr-only">Qualifying</h1>');
    expect(markup).toContain('aria-label="Main menu"');
    expect(markup).toContain('aria-label="Cards drafted"');
    expect(markup).not.toContain("Team draft");
    expect(markup.match(/Hold or press I/g)).toHaveLength(4);
    expect(markup).toContain('aria-label="Team roster"');
    expect(markup).toContain('data-cue="offer"');
    expect(markup.match(/class="bay-tower"/g)).toHaveLength(2);
    expect(markup).not.toMatch(/bay-drone|bay-head/);
    expect(markup).not.toMatch(/ca7\/logo.webp|draft-mast|bay-lift|bay-marquee|bay-prompt/);
    expect(markup).toContain("Pick 1 of 10");
    expect(markup.match(/class="draft-offer"/g)).toHaveLength(4);
    expect(markup).not.toContain("<dialog");
    expect(markup).not.toContain("Confirm pick");
  });

  it("moves to mixed picks without presenter heads or another desk break", () => {
    const session = createDraftNightSession(() => 0);
    session.start();
    for (let index = 0; index < 4; index++) {
      const markup = renderToStaticMarkup(<DraftNight session={session} onExit={() => {}} />);
      expect(markup).not.toMatch(/Max Sterling|Nikki Vice|bay-feed/);
      expect(markup).not.toMatch(/Standard Players|Mixed picks/i);
      expect(markup.match(/class="draft-offer"/g)).toHaveLength(4);
      expect(markup).toContain(`Pick ${index + 1} of 10`);
      expect(markup).not.toContain("Elite");
      const draft = session.getDraft()!;
      session.pick(draft, draft.offer![0]);
    }
  });

  it("commits in one pick and rejects an unoffered, stale or repeated selection", () => {
    const random = vi.fn(() => 0);
    const session = createDraftNightSession(random);
    session.start();
    const first = session.getDraft()!;
    const card = first.offer![0];
    const other = first.offer![1];
    expect(session.pick(first, "core-028")).toBeUndefined();
    expect(session.getDraft()).toBe(first);
    expect(first.picks).toEqual([]);
    expect(random).toHaveBeenCalledTimes(4);
    const committed = session.pick(first, other)!;
    expect(committed.picks).toEqual([other]);
    expect(committed.offer).toContain(other);
    expect(session.pick(first, other)).toBeUndefined();
    expect(session.pick(first, card)).toBeUndefined();
    expect(session.getDraft()).toBe(committed);
    expect(random).toHaveBeenCalledTimes(8);
  });

  it("retains the same offer when the view unsubscribes and reopens", () => {
    const random = vi.fn(() => 0.3);
    const session = createDraftNightSession(random);
    const leave = session.subscribe(vi.fn());
    session.start();
    const initial = session.getDraft()!;
    const next = session.pick(initial, initial.offer![0])!;
    leave();
    renderToStaticMarkup(<DraftNight session={session} onExit={() => {}} />);
    const cancel = session.subscribe(vi.fn());
    expect(session.getDraft()).toBe(next);
    expect(session.getDraft()?.offer).toBe(next.offer);
    expect(random).toHaveBeenCalledTimes(8);
    cancel();
  });

  it("locks ten picks, preserves duplicate copies, and renders every pick for inspection in order", () => {
    const session = createDraftNightSession(() => 0);
    session.start();
    let last: [TeamDraftState, DraftCardId] | undefined;
    for (let index = 0; index < 10; index++) {
      const draft = session.getDraft()!;
      last = [draft, draft.offer![0]];
      expect(session.pick(...last)?.picks).toHaveLength(index + 1);
    }
    expect(session.pick(...last!)).toBeUndefined();
    const complete = session.getDraft()!;
    expect(complete.offer).toBeNull();
    expect(validateCoreDeck(complete.picks).valid).toBe(true);
    const roster = draftedRoster(complete);
    expect(roster.map(({ position }) => position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(roster.map(({ card }) => card.id)).toEqual(complete.picks);
    expect(roster[2].card).toBe(roster[9].card);
    const review = renderToStaticMarkup(<DraftNight session={session} onExit={() => {}} />);
    expect(review).toContain('data-draft="ready"');
    expect(review).toContain("<span>Draft</span> <strong>Complete!</strong>");
    expect(review).toContain("draft-channel");
    expect(review).toContain('class="draft-hand"');
    expect(review).not.toContain("<progress");
    expect(review).not.toContain("draft-dock");
    expect(review).toContain('class="draft-victory-logo"');
    expect(review).toContain("Begin Qualifying");
    expect(review.match(/data-hand-index=/g)).toHaveLength(10);
    expect(review).not.toContain("Next Match");
    expect(session.enterRoad(session.getSnapshot().series!)).toBe(true);
    const markup = renderToStaticMarkup(<DraftNight session={session} onExit={() => {}} onNextMatch={() => {}} />);
    expect(markup).toContain("<span>Qualifying</span>");
    expect(markup).not.toMatch(/Qualifying matches|Road to Prime Time|<h3>Team roster/i);
    expect(markup).toContain('class="recruitment-bar road-mast bz-masthead"');
    expect(markup).toContain('Disband team');
    expect(markup).toContain('class="arcade primary complete-enter bz-control"');
    const fan = /<div class="draft-hand-zone"><ol[^]*?<\/ol>/;
    expect(review).toMatch(fan);
    expect(markup.match(fan)?.[0]).toEqual(review.match(fan)?.[0]);
    expect(markup).toContain("road-mast");
    expect(markup).toContain("arena-gate");
    expect(markup).toContain('aria-label="Qualifying"');
    expect(markup).toContain('class="draft-hand" aria-label="Team roster"');
    expect(markup.match(/data-hand-index=/g)).toHaveLength(10);
    expect(markup).not.toContain("bay-lift");
    expect(markup).toContain('>Next Match</span>');
    expect(markup.match(/data-lit="false"/g)).toHaveLength(13);
    expect(markup.match(/Inspect drafted pick \d+,/g)).toHaveLength(10);
    expect(markup).not.toContain("Elite Player");
    expect(markup).not.toContain("Confirm pick");
  });

  it("supports skimming every card across a full ten-card fan", () => {
    const start = handPlacement(0, 10).x - 28;
    const end = handPlacement(9, 10).x + 28;
    const reached = new Set<number>();
    for (let x = start; x <= end; x++) reached.add(skimCardIndex(x, 10));
    expect([...reached]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});
