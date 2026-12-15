import { describe, expect, it } from "vitest";
import { boardPoint, arenaTile, boardTileCentre, attackBadgePosition, cardContains, cardFace, cardGestureDirection, cardPreviewPlacement, cardPreviewSize, fitScene, handPlacement, opponentCardPlacement,
  dockHitArea, fighterCardPlacement, fighterPreviewPlacement, isTap, liftedCardY, sameCanvasBounds, scenePoint, sceneWidth, skimCardIndex } from "./layout";
import { arenaPresets } from "../../engine/arenaPresets";

const baseline = fitScene(390, 789, 8, 12);
const { arena, ownPlate, opponentPlate, dockRail, turnArea, promptRow } = baseline;
const tileCentre = (point: { x: number; y: number }) => boardTileCentre(point, arena);

describe("Pixi match coordinates", () => {
  it("moves an attack forecast away from crowded portraits", () => {
    const target = tileCentre({ x: 3, y: 4 });
    const neighbors = [{ x: 3, y: 3 }, { x: 3, y: 5 }, { x: 1, y: 4 }, { x: 5, y: 4 }].map(tileCentre);
    const open = attackBadgePosition(target, 120, [target], arena);
    expect(open.x).toBe(target.x);
    expect(target.y - open.y).toBeGreaterThanOrEqual(34);
    expect(attackBadgePosition(target, 120, [target, ...neighbors], arena)).toEqual({ x: target.x, y: ownPlate.y - 11 });
  });
  it("rejects a captured gesture when the canvas is resized or shifts before release", () => {
    const bounds = { width: 320, height: 534, left: 4, top: 34 };
    expect(sameCanvasBounds(bounds, { ...bounds })).toBe(true);
    expect(sameCanvasBounds(bounds, { ...bounds, width: 321 })).toBe(false);
    expect(sameCanvasBounds(bounds, { ...bounds, top: 43 })).toBe(false);
  });
  it.each([[320, 534], [360, 766], [393, 839], [412, 881]])("keeps fighter inspection inside a %i×%i game viewport and above the dock", (width, height) => {
    const fit = fitScene(width, height, 8, 12);
    for (const tile of [{ x: 0, y: 0 }, { x: 7, y: 11 }, { x: 3, y: 5 }]) {
      const origin = boardTileCentre(tile, fit.arena);
      const card = fighterCardPlacement(origin, fit);
      const panel = fighterPreviewPlacement(origin, { width, height }, fit);
      expect(panel.left).toBeGreaterThanOrEqual(8);
      expect(panel.left + panel.width).toBeLessThanOrEqual(width - 8);
      expect(panel.top).toBeGreaterThan(fit.y + card.y * fit.scale);
      expect(panel.top + panel.maxHeight).toBeLessThan(fit.y + fit.ownPlate.y * fit.scale);
      expect(panel.maxHeight).toBeGreaterThan(44);
    }
  });
  it("suppresses the release tap after inspection or cancellation", () => {
    const origin = tileCentre({ x: 0, y: 0 });
    expect(isTap("preview", false, origin, origin)).toBe(false);
    expect(isTap("moved", false, origin, origin)).toBe(false);
    expect(isTap("pending", true, origin, origin)).toBe(false);
    expect(isTap("pending", false, origin, origin)).toBe(true);
  });
  it.each([[360, 800], [393, 873], [412, 915], [320, 568]])("maps every tile centre at %i × %i", (width, height) => {
    const fit = fitScene(width, height, 8, 12);
    const bounds = { width, height, left: 17, top: 48 };
    for (let y = 0; y < 12; y++)
      for (let x = 0; x < 8; x++) {
        const centre = boardTileCentre({ x, y }, fit.arena);
        expect(arenaTile(scenePoint({
          x: bounds.left + fit.x + centre.x * fit.scale,
          y: bounds.top + fit.y + centre.y * fit.scale,
        }, bounds, fit), fit.arena, 8, 12)).toEqual({ x, y });
      }
  });

  it("excludes the frame and selects the tile on the inside of a shared edge", () => {
    expect(arenaTile({ x: arena.x - 0.01, y: arena.y }, arena, 8, 12)).toBeUndefined();
    expect(arenaTile({ x: arena.x, y: arena.y + 12 * arena.tile }, arena, 8, 12)).toBeUndefined();
    expect(arenaTile(boardPoint(arena, 1, 0), arena, 8, 12)).toEqual({ x: 1, y: 0 });
  });

  it.each(Object.values(arenaPresets))("fits and hit-tests $width × $height", ({ width: cols, height: rows }) => {
    const fit = fitScene(390, 789, cols, rows);
    const grid = fit.arena;
    expect(grid.x * 2 + grid.width).toBeCloseTo(sceneWidth);
    expect(grid.y).toBe(fit.opponentPlate.y + fit.opponentPlate.height);
    expect(grid.y + grid.height).toBeCloseTo(fit.ownPlate.y);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      expect(arenaTile(boardTileCentre({ x, y }, grid), grid, cols, rows)).toEqual({ x, y });
    }
    expect(arenaTile({ x: grid.x + grid.width, y: grid.y }, grid, cols, rows)).toBeUndefined();
    expect(arenaTile({ x: grid.x, y: fit.ownPlate.y }, grid, cols, rows)).toBeUndefined();
  });

  it.each([[360, 745], [390, 789], [430, 877]])("fills %i CSS pixels with the 7 × 7 arena", (width, height) => {
    const fit = fitScene(width, height, 7, 7);
    expect(fit.arena.tile * fit.scale).toBeCloseTo(width / 7);
    expect(fit.arena.height * fit.scale).toBeCloseTo(width);
    const standard = fitScene(width, height, 8, 12);
    expect(standard.scale).toBe(fit.scale);
    expect(standard.dockRail.y).toBeGreaterThan(fit.dockRail.y);
  });

  it.each(Object.values(arenaPresets))("projects symmetric rails and both sides of every internal seam on $width × $height", ({width, height}) => {
    const grid = fitScene(390, 790, width, height).arena;
    expect(boardPoint(grid, 0, 0).x).toBeGreaterThan(boardPoint(grid, 0, height).x);
    for (let y = 0; y < height; y++) {
      const row = y + .8;
      const left = boardPoint(grid, 0, row), right = boardPoint(grid, width, row);
      expect(left.x + right.x).toBeCloseTo(sceneWidth);
      expect(arenaTile({ ...left, x: left.x - .1 }, grid, width, height)).toBeUndefined();
      expect(arenaTile(right, grid, width, height)).toBeUndefined();
      for (let x = 1; x < width; x++) {
        const p = boardPoint(grid, x, row);
        expect(arenaTile(p, grid, width, height)).toEqual({x, y});
        expect(arenaTile({...p, x: p.x - .1}, grid, width, height)).toEqual({x: x - 1, y});
      }
    }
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

  it("skims across the exposed portions of every fan size in either direction", () => {
    for (let count = 1; count <= 10; count++) {
      const positions = Array.from({ length: count }, (_, index) => handPlacement(index, count).x - 23);
      const scanned = Array.from(new Set(Array.from({ length: sceneWidth }, (_, x) => skimCardIndex(x, count))));
      expect(positions.map((x) => skimCardIndex(x, count))).toEqual(scanned);
      expect(scanned).toEqual(positions.map((_, index) => index));
      expect(positions.reverse().map((x) => skimCardIndex(x, count))).toEqual(scanned.reverse());
    }
  });

  it("distinguishes direct drags from sideways skims and upward pulls after skimming", () => {
    const origin = { x: 120, y: 675 };
    expect(cardGestureDirection(origin, { x: 117, y: 674 }, false)).toBe("pending");
    expect(cardGestureDirection(origin, { x: 110, y: 675 }, false)).toBe("skim");
    expect(cardGestureDirection(origin, { x: 135, y: 665 }, false)).toBe("drag");
    expect(cardGestureDirection(origin, { x: 240, y: 662 }, true)).toBe("skim");
    expect(cardGestureDirection(origin, { x: 240, y: 644 }, true)).toBe("drag");
  });

  it("anchors the held preview above the finger and inside either screen edge", () => {
    for (const x of [23, sceneWidth / 2, sceneWidth - 23]) {
      const placement = cardPreviewPlacement({ x, y: 672 });
      const halfWidth = cardPreviewSize.width * placement.scale / 2;
      expect(placement.x - halfWidth).toBeGreaterThanOrEqual(8);
      expect(placement.x + halfWidth).toBeLessThanOrEqual(sceneWidth - 8);
      expect(placement.y).toBe(600);
      expect(placement.y - cardPreviewSize.height * placement.scale).toBeGreaterThan(0);
    }
    expect(cardPreviewPlacement({ x: 196, y: 672 }).x).toBe(196);
  });

  it("joins the control rail to the nameplate and aligns both buttons within it", () => {
    expect(ownPlate.y).toBeGreaterThan(opponentPlate.y);
    expect(ownPlate.y).toBe(arena.y + 12 * arena.tile);
    expect(dockRail).toEqual(ownPlate);
    expect(turnArea.x + turnArea.width).toBeLessThan(dockRail.x + dockRail.width);
    expect(turnArea.y).toBe(promptRow.y);
    expect(turnArea.height).toBe(promptRow.height);
    expect(turnArea.y + turnArea.height).toBe(dockRail.y + dockRail.height);
  });

  it.each([baseline, fitScene(320, 514), fitScene(390, 790)])("shows the opponent backs above the strip without clipping the fan", (fit) => {
    for (let count = 1; count <= 10; count++) {
      const first = opponentCardPlacement(0, count, fit);
      const last = opponentCardPlacement(count - 1, count, fit);
      expect(first.x + last.x).toBeCloseTo(sceneWidth);
      expect(first.rotation + last.rotation).toBeCloseTo(0);
      for (let i = 0; i < count; i++) {
        const { y, scale, rotation } = opponentCardPlacement(i, count, fit);
        const halfHeight = (35.625 * Math.cos(rotation) + 25 * Math.abs(Math.sin(rotation))) * scale;
        expect(y - halfHeight).toBeGreaterThan(0);
        expect(fit.opponentPlate.y - y).toBeGreaterThan(20 * scale);
        expect(y + halfHeight).toBeGreaterThan(fit.opponentPlate.y);
      }
    }
  });

  it.each([[320, 534], [360, 766], [393, 839], [412, 881]])("fits the wide hand within the %i × %i arena host", (width, height) => {
    const fit = fitScene(width, height, 8, 12);
    for (const index of [0, 9]) {
      const card = handPlacement(index, 10, fit.handGap, fit.handScale);
      for (const x of [cardFace.x, cardFace.x + cardFace.width]) {
        for (const y of [cardFace.y, cardFace.y + cardFace.height]) {
          const px = fit.x + fit.scale * (card.x + card.scale * (x * Math.cos(card.rotation) - y * Math.sin(card.rotation)));
          const py = fit.y + fit.scale * (card.y + card.scale * (x * Math.sin(card.rotation) + y * Math.cos(card.rotation)));
          expect(px).toBeGreaterThanOrEqual(0);
          expect(px).toBeLessThanOrEqual(width);
          expect(py).toBeLessThanOrEqual(height);
        }
      }
    }
  });

  it.each([[320, 534], [360, 766], [393, 839], [412, 881]])("fits larger tiles and a full size turn hit area in a %i × %i host", (width, height) => {
    const fit = fitScene(width, height, 8, 12);
    const { arena, ownPlate, turnArea, promptRow, dockRail } = fit;
    expect(arena.tile).toBeGreaterThan(0);
    expect(fit.x + (arena.x + 8 * arena.tile) * fit.scale).toBeLessThanOrEqual(width + 0.01);
    expect(fit.y + (arena.y + 12 * arena.tile) * fit.scale).toBeLessThan(height);
    const turnHit = dockHitArea(turnArea, fit.scale, dockRail.y);
    expect(turnHit.y).toBeGreaterThanOrEqual(ownPlate.y);
    expect(turnHit.y).toBeLessThanOrEqual(turnArea.y);
    expect(turnHit.y + turnHit.height).toBeGreaterThanOrEqual(turnArea.y + turnArea.height);
    expect(turnHit.height * fit.scale).toBeGreaterThanOrEqual(43.99);
    for (let index = 0; index < 10; index++) {
      const card = handPlacement(index, 10, fit.handGap, fit.handScale);
      expect(card.y - 12).toBeGreaterThan(promptRow.y + promptRow.height);
      expect(card.y - 12).toBeGreaterThan(turnHit.y + turnHit.height);
    }
  });

  it("keeps the entire card fan below the rail, including lifted cards in the shortest layout", () => {
    const fit = fitScene(320, 534);
    for (let count = 1; count <= 10; count++) {
      for (let i = 0; i < count; i++) {
        const card = handPlacement(i, count, fit.handGap, fit.handScale);
        for (const x of [cardFace.x, cardFace.x + cardFace.width]) {
          const cornerY = liftedCardY(card, 17, fit.dockRail.y + fit.dockRail.height) + card.scale *
            (x * Math.sin(card.rotation) + cardFace.y * Math.cos(card.rotation));
          expect(cornerY).toBeGreaterThanOrEqual(fit.dockRail.y + fit.dockRail.height + 3.9);
        }
      }
    }
  });
});
