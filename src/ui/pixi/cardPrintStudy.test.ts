import { describe, expect, it } from "vitest";
import { CORE_SET } from "../../engine/coreSet";
import { previewPrint } from "./cardArt";
import { draftCardPresentation } from "./cardPresentation";
import { effectCaption } from "./cardPrintStudy";

describe("card print review", () => {
  it("does not enable the proposed renderer in normal play or by default", () => {
    for (const search of ["", "?print=proof", "?dev=unrelated&print=proof", "?dev=cards"]) {
      expect(previewPrint(search)).toBe(false);
    }
    for (const dev of ["arena", "progression", "players", "1"]) {
      expect(previewPrint("?dev=" + dev)).toBe(false);
      expect(previewPrint("?dev=" + dev + "&print=proof")).toBe(true);
    }
  });

  it("uses the actual Arena footprint in the correct orientation and retains the rules", () => {
    const terrain = CORE_SET.filter(c => c.category === "Arena");
    expect(terrain).toHaveLength(3);
    for (const card of terrain) {
      const face = draftCardPresentation(card);
      const { footprint, title, text } = effectCaption(face);
      expect(footprint).toEqual(card.footprint);
      expect(title).toBe(card.footprint.width + "×" + card.footprint.height);
      expect(title + " · " + text).toBe(face.description);
    }
  });

  it("preserves qualifiers and targeting in all five Special descriptions", () => {
    const captions = CORE_SET.filter(c => c.category === "Special").map(card => {
      const face = draftCardPresentation(card);
      const result = effectCaption(face);
      expect(result.text).toBe(face.description);
      expect(result.footprint).toBeUndefined();
      return result.title.toUpperCase();
    });
    expect(captions).toEqual(["+4 DEFENCE", "+1 ATTACK", "SHIELD", "HEAL UP TO 6", "FREEZE"]);
  });
});
