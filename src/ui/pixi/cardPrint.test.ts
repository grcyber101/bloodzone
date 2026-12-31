import { Assets, Texture } from "pixi.js";
import { describe, expect, it, vi } from "vitest";
import { CORE_SET } from "../../engine/coreSet";
import { loadCardTextures } from "./cardArt";
import { draftCardPresentation } from "./cardPresentation";
import { effectCaption } from "./cardPrint";

describe("official card print", () => {
  it("defaults to the single ink plate for all 25 cards without comparison assets or unapproved art", async () => {
    vi.stubGlobal("document", {});
    const loader: { load(url: string): Promise<Texture> } = Assets;
    const load = vi.spyOn(loader, "load").mockResolvedValue(Texture.WHITE);
    try {
      const textures = await loadCardTextures(CORE_SET.map(card => card.id));
      expect(textures.print).toBeTypeOf("function");
      const urls = load.mock.calls.map(([url]) => url);
      expect(urls.filter(url => url.endsWith(".svg"))).toEqual([import.meta.env.BASE_URL + "assets/ca7/card-ink.svg"]);
      expect(urls.some(url => url.includes("/studies/"))).toBe(false);
      for (const card of CORE_SET.filter(c => c.category !== "Player")) {
        const folder = card.id === "core-028" ? "cards" : "cards/effects";
        expect(urls).toContain(import.meta.env.BASE_URL + "assets/" + folder + "/" + card.id + ".webp");
      }
    } finally {
      load.mockRestore();
      vi.unstubAllGlobals();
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
