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
    expect(offers.match(/class="draft-offer"/g)).toHaveLength(4);
    expect(offers.includes("Decline Transfer")).toBe(offer.source === "core-pack");
    expect(offers).not.toContain("CHOOSE AN ELITE");
    expect(offers.includes("draft-dock")).toBe(offer.source === "core-pack");
    expect(offers.includes("SIGN AN ELITE")).toBe(offer.source === "elite");
    expect(offers.match(/data-hand-index=/g)).toHaveLength(10);
    const table = render(true);
    expect(table.match(/data-hand-index=/g)).toHaveLength(10);
    expect(table).not.toContain("<span>Trade</span>");
    expect(table).not.toContain("Inspect incoming card");
    expect(roster).toEqual(initial);
  });

  it("resumes a completed Elite exchange directly at permanent identity creation", () => {
    const save = buildProgressionFixture("signed");
    const roster = professionalRoster(save.series!, save.signing)!;
    const markup = renderToStaticMarkup(<Recruitment roster={roster} session={createDraftNightSession(Math.random)}
      registration={{seriesId: save.series!.id, saved: null, onRegistered: () => {}}} onBack={() => {}} onMenu={() => {}} />);
    expect(markup).toContain('data-phase="review"');
    expect(markup).not.toContain("Create Team Identity!");
    expect(markup).toContain("TEAM BRAND");
    expect(markup).toContain("Randomise Logo");
    expect(markup).toContain('placeholder="Team name"');
    expect(markup).not.toContain("Name, colours and logo are permanent");
    expect(markup).toContain("Register Team");
    expect(markup.match(/data-hand-index=/g)).toHaveLength(10);
    expect(markup).not.toContain("<span>Trade</span>");
  });
});
