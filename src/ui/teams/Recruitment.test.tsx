import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { professionalRoster } from "../../engine/teamProgress";
import { createDraftNightSession } from "../draft/draftNightSession";
import { buildProgressionFixture } from "../playtest/progressionFixtures";
import { Recruitment } from "./Recruitment";

describe("universal Trade Offers", () => {
  it.each(["pendingSigning", "pendingPackReceipt"] as const)("renders four inspectable offers and a provisional table for %s", id => {
    const save = buildProgressionFixture(id);
    const offer = save.signing ?? save.clubs[0].offer;
    if (!offer || typeof offer !== "object" || !("cards" in offer)) throw Error();
    const roster = save.series?.roster ?? save.teams[0].roster;
    const initial = [...roster];
    const render = (initialTable = false) => renderToStaticMarkup(<Recruitment
      session={createDraftNightSession(Math.random)} offer={offer} roster={roster} initialTable={initialTable}
      onDone={() => true} onBack={() => {}} onMenu={() => {}} />);
    const offers = render();
    expect(offers.match(/aria-label="Inspect /g)).toHaveLength(4);
    expect(offers.includes("Refuse Trade")).toBe(offer.source === "core-pack");
    const table = render(true);
    expect(table.match(/data-hand-index=/g)).toHaveLength(10);
    expect(table).toMatch(/disabled="">\s*<span>Confirm Trade/);
    expect(table).toContain("Inspect incoming card");
    expect(roster).toEqual(initial);
  });

  it("resumes a completed Elite exchange directly in review", () => {
    const save = buildProgressionFixture("signed");
    const roster = professionalRoster(save.series!, save.signing)!;
    const markup = renderToStaticMarkup(<Recruitment roster={roster} session={createDraftNightSession(Math.random)}
      onDone={() => true} onBack={() => {}} onMenu={() => {}} />);
    expect(markup).toContain('data-phase="review"');
    expect(markup).toContain("Create Team Identity!");
    expect(markup.match(/data-hand-index=/g)).toHaveLength(10);
    expect(markup).not.toContain("Confirm Trade");
  });
});
