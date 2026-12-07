import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { validateCoreDeck } from "../../engine/coreSet";
import { createDialogueController } from "../broadcast/dialogue";
import { DraftNight } from "./DraftNight";
import { draftedRoster, createDraftNightSession, proposePick } from "./draftNightSession";
import { draftNightScript } from "./draftNightScript";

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
    const markup = renderToStaticMarkup(<DraftNight session={session} />);
    expect(markup).toContain("Elite round");
    expect(markup).toContain("Pick 1 of 10");
    expect(markup.match(/class="draft-offer"/g)).toHaveLength(4);
  });

  it("leaves an inspection provisional until confirmation and rejects a stale or repeated confirmation", () => {
    const random = vi.fn(() => 0);
    const session = createDraftNightSession(random);
    session.start();
    const first = session.getDraft()!;
    const preview = proposePick(first, first.offer![0])!;
    const other = proposePick(first, first.offer![1])!;
    expect(proposePick(first, "core-028")).toBeUndefined();
    expect(session.getDraft()).toBe(first);
    expect(first.picks).toEqual([]);
    expect(random).toHaveBeenCalledTimes(4);
    const committed = session.confirm(other)!;
    expect(committed.picks).toEqual([other.cardId]);
    expect(committed.offer).not.toContain(other.cardId);
    expect(session.confirm(other)).toBeUndefined();
    expect(session.confirm(preview)).toBeUndefined();
    expect(session.getDraft()).toBe(committed);
    expect(random).toHaveBeenCalledTimes(8);
  });

  it("retains the same offer when the view unsubscribes and reopens", () => {
    const random = vi.fn(() => 0.3);
    const session = createDraftNightSession(random);
    const leave = session.subscribe(vi.fn());
    session.start();
    const initial = session.getDraft()!;
    const next = session.confirm(proposePick(initial, initial.offer![0])!)!;
    leave();
    renderToStaticMarkup(<DraftNight session={session} />);
    const cancel = session.subscribe(vi.fn());
    expect(session.getDraft()).toBe(next);
    expect(session.getDraft()?.offer).toBe(next.offer);
    expect(random).toHaveBeenCalledTimes(8);
    cancel();
  });

  it("locks ten picks, preserves duplicate copies, and renders every pick for inspection in order", () => {
    const session = createDraftNightSession(() => 0);
    session.start();
    let last;
    for (let index = 0; index < 10; index++) {
      const draft = session.getDraft()!;
      last = proposePick(draft, draft.offer![0])!;
      expect(session.confirm(last)?.picks).toHaveLength(index + 1);
    }
    expect(session.confirm(last!)).toBeUndefined();
    const complete = session.getDraft()!;
    expect(complete.offer).toBeNull();
    expect(validateCoreDeck(complete.picks).valid).toBe(true);
    const roster = draftedRoster(complete);
    expect(roster.map(({ position }) => position)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(roster.map(({ card }) => card.id)).toEqual(complete.picks);
    expect(roster[2].card).toBe(roster[9].card);
    const markup = renderToStaticMarkup(<DraftNight session={session} />);
    expect(markup).toContain("Draft complete");
    expect(markup).toContain("awaiting its Draft Series");
    expect(markup.match(/Inspect drafted pick \d+,/g)).toHaveLength(10);
    expect(markup.match(/Elite Player<\/small>/g)).toHaveLength(2);
    expect(markup).not.toContain("Confirm pick");
  });
});
