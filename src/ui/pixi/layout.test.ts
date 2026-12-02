import { describe, expect, it } from "vitest";
import { actionPosition, arena, arenaTile, fitScene, scenePoint, tileCentre } from "./layout";

describe("Pixi match coordinates", () => {
  it.each([[360, 800], [412, 915], [320, 568]])("maps every tile centre at %i × %i", (width, height) => {
    const fit = fitScene(width, height);
    const bounds = { width, height, left: 17, top: 48 };
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 8; x++) {
        const centre = tileCentre({ x, y });
        expect(arenaTile(scenePoint({
          x: bounds.left + fit.x + centre.x * fit.scale,
          y: bounds.top + fit.y + centre.y * fit.scale,
        }, bounds), 8, 12)).toEqual({ x, y });
      }
  });

  it("excludes the frame and selects the tile on the inside of a shared edge", () => {
    expect(arenaTile({ x: arena.x - 0.01, y: arena.y }, 8, 12)).toBeUndefined();
    expect(arenaTile({ x: arena.x, y: arena.y + 12 * arena.tile }, 8, 12)).toBeUndefined();
    expect(arenaTile({ x: arena.x + arena.tile, y: arena.y }, 8, 12)).toEqual({ x: 1, y: 0 });
  });

  it("places unit controls clear of densely packed destinations", () => {
    const unit = { x: 3, y: 6 };
    const targets = Array.from({ length: 56 }, (_, i) => ({ x: i % 8, y: 3 + Math.floor(i / 8) }));
    const box = actionPosition(unit, targets, 176, 52);
    expect(box.y + 52 <= arena.y + 3 * arena.tile || box.y >= arena.y + 10 * arena.tile).toBe(true);
  });
});
