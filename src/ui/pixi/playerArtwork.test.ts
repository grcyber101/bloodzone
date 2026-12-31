import { Assets, Texture, TextureSource } from "pixi.js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CORE_SET } from "../../engine/coreSet";
import { fighterArtwork, loadCardTextures } from "./cardArt";
import { interstellarCrops, playerArtUrl, playerCrops } from "./playerArtwork";

const players = CORE_SET.filter(card => card.category === "Player");
const benchmarks = {
  "core-001": "cards/runner-league.webp",
  "core-004": "cards/brawler-league.webp",
  "core-010": "cards/enforcer-league.webp",
  "core-011": "branding/core-011.webp",
};

describe("official Player artwork", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses the thirteen approved paintings by default and retains the four benchmarks", () => {
    expect(Object.keys(interstellarCrops)).toHaveLength(13);
    expect(Object.keys(playerCrops).sort()).toEqual(players.map(card => card.id).sort());
    for (const { id } of players) {
      const file = id in benchmarks ? benchmarks[id as keyof typeof benchmarks] : "cards/players/" + id + ".webp";
      expect(playerArtUrl(id)).toBe(import.meta.env.BASE_URL + "assets/" + file);
    }
  });

  it("keeps every battlefield crop inside its painting", () => {
    for (const { id } of players) {
      const { x, y, size } = playerCrops[id];
      const [width, height] = id === "core-011" ? [1040, 800] : [780, 600];
      expect(x >= 0 && y >= 0 && size > 0 && x + size <= width && y + size <= height, id).toBe(true);
    }
  });

  it("shares the approved painting between full and compact views and legacy Player IDs", async () => {
    vi.stubGlobal("document", {});
    const singleAsset: { load(url: string): Promise<Texture> } = Assets;
    const load = vi.spyOn(singleAsset, "load").mockImplementation(async () =>
      new Texture({ source: new TextureSource({ width: 780, height: 600 }) }));
    const legacy = await loadCardTextures(["gunner", "runner", "brawler", "enforcer"]);
    const official = await loadCardTextures(players.map(card => card.id));
    for (const { id } of players) {
      expect(load).toHaveBeenCalledWith(playerArtUrl(id));
      const art = fighterArtwork(official, id)!;
      const { x, y, size } = playerCrops[id];
      expect(art.compact.source).toBe(art.full.source);
      expect(art.compact.source.autoGenerateMipmaps).toBe(true);
      expect(art.compact.source.mipmapFilter).toBe("linear");
      expect(art.compact.frame).toMatchObject({ x, y, width: size, height: size });
    }
    for (const [alias, id] of [["gunner", "core-003"], ["runner", "core-001"],
      ["brawler", "core-004"], ["enforcer", "core-010"]] as const) {
      expect(fighterArtwork(legacy, alias)).toBe(fighterArtwork(official, id));
      expect(load.mock.calls.filter(([url]) => url === playerArtUrl(id))).toHaveLength(1);
    }
  });
});
