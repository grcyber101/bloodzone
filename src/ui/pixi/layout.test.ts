import { describe, expect, it } from "vitest";
import { actionPosition, arena, arenaTile, cardContains, fitScene, handPlacement, scenePoint, tileCentre } from "./layout";

describe("Pixi match coordinates", () => {
  it.each([[360, 800], [393, 873], [412, 915], [320, 568]])("maps every tile centre at %i × %i", (width, height) => {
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

  it("exposes a separate grab point for every card in every hand size", () => {
    for (let count = 1; count <= 10; count++) {
      const cards = Array.from({ length: count }, (_, index) => handPlacement(index, count));
      cards.forEach((card, index) => {
        const grab = { x: card.x - 23, y: card.y - 12 };
        const frontmost = cards.map((candidate, i) => cardContains(grab, candidate) ? i : -1).reverse().find((i) => i >= 0);
        expect(frontmost).toBe(index);
      });
    }
  });

  it("keeps both unit controls away from legal tiles at every arena boundary", () => {
    for (const unit of [{x:0,y:0}, {x:7,y:0}, {x:0,y:11}, {x:7,y:11}]) {
      const targets = Array.from({ length: 96 }, (_, i) => ({ x: i % 8, y: Math.floor(i / 8) }))
        .filter((tile) => Math.max(Math.abs(tile.x - unit.x), Math.abs(tile.y - unit.y)) <= 3);
      const box = actionPosition(unit, targets, 187, 68);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y + 68).toBeLessThanOrEqual(arena.y + 12 * arena.tile);
      for (const target of targets) {
        const p = tileCentre(target);
        expect(Math.abs(box.x + 187/2 - p.x) >= (187+arena.tile)/2 ||
          Math.abs(box.y + 68/2 - p.y) >= (68+arena.tile)/2).toBe(true);
      }
    }
  });
});
