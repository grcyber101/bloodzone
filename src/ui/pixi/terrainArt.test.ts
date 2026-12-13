import { describe, expect, it } from "vitest";
import { arenaCardDefinition } from "../../engine/coreSet";
import { footprintTiles } from "../../engine/terrain";
import { boardTileCentre, fitScene } from "./layout";
import { footprintLayout } from "./terrainArt";

const board = { width: 8, height: 12 };
const grid = fitScene(390, 789, board.width, board.height).arena;

describe("Arena placement preview", () => {
  it.each(["core-016", "core-017", "core-018", "core-019", "core-020", "core-028"] as const)(
    "uses the engine's exact footprint and anchor for %s", (id) => {
      const anchor = { x: 2, y: 8 };
      const tiles = footprintTiles(arenaCardDefinition(id).footprint, anchor);
      expect(footprintLayout({ anchor, tiles, valid: true }, board, grid)).toEqual({
        visible: tiles, overflow: [], origin: boardTileCentre(anchor, grid),
      });
    },
  );

  it("clips a footprint at the board edge without moving its anchor or losing overflow information", () => {
    const anchor = { x: 7, y: 11 };
    const tiles = footprintTiles(arenaCardDefinition("core-018").footprint, anchor);
    expect(footprintLayout({ anchor, tiles, valid: false }, board, grid)).toEqual({
      visible: [anchor], overflow: [{ x: 8, y: 11 }, { x: 7, y: 12 }, { x: 8, y: 12 }],
      origin: boardTileCentre(anchor, grid),
    });
  });
});
