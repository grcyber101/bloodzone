import { Assets, Texture, TextureSource } from "pixi.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CORE_SET } from "../../engine/coreSet";
import { fighterArtwork, loadCardTextures } from "./cardArt";
import { playerStudies, playerStudyEnabled, playerStudyUrl } from "./playerStudies";

describe("provisional Player artwork", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("covers exactly the nine Standard and four Elite Players outside the approved benchmarks", () => {
    const approved = ["core-001", "core-004", "core-010", "core-011"];
    const remaining = CORE_SET.filter(card => card.category === "Player" && !approved.includes(card.id));
    expect(playerStudies).toHaveLength(13);
    expect(playerStudies.map(study => study.id).sort()).toEqual(remaining.map(card => card.id).sort());
    for (const { x, y, size } of playerStudies) {
      expect(x >= 0 && y >= 0 && size > 0 && x + size <= 780 && y + size <= 600).toBe(true);
    }
  });

  it("requires the review route or an explicit studio cast in supported labs", () => {
    expect(playerStudyEnabled("?dev=players")).toBe(true);
    for (const dev of ["1", "arena", "progression", "cards"]) {
      expect(playerStudyEnabled("?dev=" + dev + "&cast=studio")).toBe(true);
      expect(playerStudyEnabled("?dev=" + dev)).toBe(false);
    }
    for (const search of ["", "?cast=studio", "?dev=matchup&cast=studio", "?dev=1&cast=interstellar"]) {
      expect(playerStudyEnabled(search)).toBe(false);
    }
  });

  it("keeps official and provisional Pixi textures separate and reuses Gunner's source for both crops", async () => {
    vi.stubGlobal("document", {});
    const singleAsset: { load(url: string): Promise<Texture> } = Assets;
    const load = vi.spyOn(singleAsset, "load").mockImplementation(async () =>
      new Texture({ source: new TextureSource({ width: 780, height: 600 }) }));
    vi.stubGlobal("location", { search: "?cast=studio" });
    const official = await loadCardTextures(["core-003"]);
    expect(load.mock.calls.some(([url]) => String(url).includes("/studies/"))).toBe(false);

    vi.stubGlobal("location", { search: "?dev=players" });
    const review = await loadCardTextures(playerStudies.map(study => study.id));
    for (const { id, x, y, size } of playerStudies) {
      expect(load).toHaveBeenCalledWith(playerStudyUrl(id));
      const art = fighterArtwork(review, id)!;
      expect(art.compact.source).toBe(art.full.source);
      expect(art.compact.frame).toMatchObject({ x, y, width: size, height: size });
    }
    const candidate = fighterArtwork(review, "core-003");
    expect(candidate).not.toBe(fighterArtwork(official, "gunner"));
    expect(fighterArtwork(await loadCardTextures(["gunner"]), "gunner")).toBe(candidate);
    vi.stubGlobal("location", { search: "" });
    expect(fighterArtwork(await loadCardTextures(["core-003"]), "gunner")).toBe(fighterArtwork(official, "core-003"));
  });
});
