import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { validClub } from "../../engine/teamProgress";
import { TeamGallery } from "./TeamGallery";
import { createDraftNightSession } from "../draft/draftNightSession";
import { buildProgressionFixture, buildRewardExhibitionFixture } from "../playtest/progressionFixtures";
import { franchiseSlots } from "../menuContext";
import { RecordLine } from "./Showcase";

describe("Franchise showcase", () => {
  it("preserves permanent slots across gaps and storage order", () => {
    const save = buildProgressionFixture("showcaseGap");
    expect(save.clubs.map(c => c.slot)).toEqual([3, 1]);
    const entries = franchiseSlots(save);
    expect(entries.map(e => e.team?.name)).toEqual(["Void Reapers", undefined, "Iron Vipers"]);
    expect(entries[2].club?.teamId).toBe(entries[2].team?.id);
  });

  it.each(["showcaseDraft", "showcaseQualifying", "showcaseRegistration"] as const)(
    "keeps one reserved path and one vacant slot for %s", id => {
      const entries = franchiseSlots(buildProgressionFixture(id));
      expect(entries.map(e => e.reserved)).toEqual([false, true, false]);
      expect(entries.map(e => !!e.team)).toEqual([true, false, false]);
    });

  it("uses professional results and separates remaining inventory from open offers", () => {
    const entries = franchiseSlots(buildProgressionFixture("showcase"));
    const html = entries.map(e => renderToStaticMarkup(<RecordLine club={e.club!} />));
    expect(html[0]).toContain("2 Trade Packs");
    for (const view of html) expect(view.match(/class="pack-icon"/g)).toHaveLength(1);
    expect(html[1]).toContain("1 Trade Pack<");
    expect(html[1]).toContain("Offer pending");
    expect(html[1]).toContain("Victories</dt><dd>6");
    expect(html[1]).toContain("Defeats</dt><dd>3");
    expect(html[1]).toContain("Draws</dt><dd>1");
    expect(html[2]).toContain("0 Trade Packs");
    const { club, team } = entries[0];
    expect(validClub({ ...club!, record: { ...club!.record!, defeats: -1 } }, team!.roster)).toBe(false);
  });

  it("does not invent legacy results", () => {
    const [club] = buildProgressionFixture("showcaseLegacy").clubs;
    expect(renderToStaticMarkup(<RecordLine club={club} />)).toContain("Defeats</dt><dd>—");
  });
});

describe("Personalised locker room", () => {
  it.each(["showcase", "showcaseLocker", "showcaseSuspended", "showcaseLegacy"] as const)(
    "uses the selected team's current roster, record and match lock for %s", id => {
      const save = buildProgressionFixture(id);
      const match = buildRewardExhibitionFixture(id, save);
      const draft = createDraftNightSession(() => 0);
      const session = { ...draft, getSnapshot: () => ({ ...draft.getSnapshot(), ...save }) };
      for (const team of save.teams) {
        const club = save.clubs.find(c => c.teamId === team.id)!;
        const html = renderToStaticMarkup(<TeamGallery session={session} preferredTeamId={team.id}
          matchTeam={match?.teamId} onMenu={() => {}} onExhibition={() => {}} />);
        expect(html).toContain(team.name);
        expect(html.match(/class="pack-icon"/g)).toHaveLength(1);
        expect(html).toContain('class="professional-record"');
        expect(html).toContain("Victories</dt><dd>" + club.rewards.processed.length);
        expect(html).toContain("Trade Packs <b>" + (club.unopened["core-pack"] ?? 0));
        expect(html.includes("Resume trade")).toBe(!!club.offer);
        expect(html).toContain("Compete");
        if (id === "showcaseLocker") expect(html.match(/<dd>0<\/dd>/g)).toHaveLength(3);
        expect(html.match(/data-hand-index=/g)).toHaveLength(10);
        expect(/class="disband-team [^"]*bz-danger"[^>]*disabled/.test(html)).toBe(id === "showcaseSuspended");
      }
    });
});
