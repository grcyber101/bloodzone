import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { DraftNight } from "./DraftNight";
import { createDraftNightSession } from "./draftNightSession";
import { createDraftSeriesStorage } from "./draftSeriesStorage";

const zero = () => 0;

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
    expect(JSON.parse(saved.raw()!).version).toBe(1);
  });

  it("resumes the overview from the locked save, including a prepared opponent and recorded results", () => {
    const saved = fixture();
    const first = saved.session();
    draftRoster(first);
    const prepared = first.prepareMatch({ profile: zero, offers: zero, selections: zero })!;
    const resumed = saved.session();
    expect(resumed.getSnapshot().series?.currentMatch).toEqual(prepared);
    expect(resumed.recordResult(prepared.id, { phase: "complete", winner: "draw" })).toBe(true);
    expect(resumed.recordResult(prepared.id, { phase: "complete", winner: "draw" })).toBe(false);
    first.open();
    const markup = renderToStaticMarkup(<DraftNight session={first} onExit={() => {}} />);
    expect(markup).toContain('aria-label="Draft Series"');
    expect(markup).toContain("<dt>Draws</dt><dd>1</dd>");
    expect(markup).toContain('aria-label="Main menu"');
    expect(markup.match(/Inspect drafted pick \d+,/g)).toHaveLength(10);
  });

  it("blocks silent replacement of corrupt and newer saves", () => {
    const saved = fixture();
    saved.replace("{");
    const corrupt = saved.session();
    corrupt.start();
    expect(corrupt.getSnapshot()).toEqual({ series: null, notice: "corrupt" });
    expect(saved.raw()).toBe("{");
    expect(corrupt.resetCorruptSave()).toBe(true);
    corrupt.start();
    expect(corrupt.getSnapshot().series?.status).toBe("drafting");
    const future = '{"version":2,"series":{}}';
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
      const fixture = session.prepareMatch({ profile: zero, offers: zero, selections: zero })!;
      expect(session.recordResult(fixture.id, { phase: "complete", winner: "blue" })).toBe(true);
    }
    const resumed = saved.session();
    resumed.open();
    resumed.start();
    expect(resumed.getSnapshot().series).toMatchObject({ status: "qualified", victories: 10 });
    const markup = renderToStaticMarkup(<DraftNight session={resumed} onExit={() => {}} />);
    expect(markup).toContain("Registration pending.");
    expect(markup).not.toContain("Disband team");
    expect(markup).not.toContain("Next Match");
  });
});
