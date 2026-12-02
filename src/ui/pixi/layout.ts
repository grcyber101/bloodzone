import type { Position } from "../../engine/types";

export const sceneWidth = 420;
export const sceneHeight = 808;
export const arena = { x: 26, y: 72, tile: 46 };
export const turnArea = { x: 270, y: 741, width: 140, height: 64 };
export const cardFace = { x: -39, y: -59, width: 78, height: 111 };
export const inspectionArea = { x: 82, y: 185, width: 256, height: 342 };

export function fitScene(width: number, height: number) {
  const scale = Math.min(width / sceneWidth, height / sceneHeight);
  return { scale, x: (width - sceneWidth * scale) / 2, y: (height - sceneHeight * scale) / 2 };
}

export function scenePoint(pointer: Position, bounds: { width: number; height: number; left: number; top: number }): Position {
  const fit = fitScene(bounds.width, bounds.height);
  return { x: (pointer.x - bounds.left - fit.x) / fit.scale, y: (pointer.y - bounds.top - fit.y) / fit.scale };
}

export function arenaTile(point: Position, cols: number, rows: number): Position | undefined {
  const x = Math.floor((point.x - arena.x) / arena.tile);
  const y = Math.floor((point.y - arena.y) / arena.tile);
  if (x >= 0 && x < cols && y >= 0 && y < rows) return { x, y };
}

export function tileCentre(tile: Position): Position {
  return { x: arena.x + (tile.x + 0.5) * arena.tile, y: arena.y + (tile.y + 0.5) * arena.tile };
}

export type Bounds = Position & { width: number; height: number };

export function contains({ x, y, width, height }: Bounds, p: Position) {
  return p.x >= x && p.y >= y && p.x < x + width && p.y < y + height;
}

export function handPlacement(index: number, count: number) {
  const offset = index - (count - 1) / 2;
  return {
    x: sceneWidth / 2 + offset * Math.min(52, 324 / Math.max(count - 1, 1)),
    y: 700 + offset * offset * 0.3,
    rotation: offset * 0.035,
    scale: 0.83,
  };
}

export function cardContains(p: Position, { x, y, rotation, scale }: Position & { rotation: number; scale: number }) {
  const dx = p.x - x;
  const dy = p.y - y;
  const sin = Math.sin(rotation);
  const cos = Math.cos(rotation);
  return contains(cardFace, { x: (dx * cos + dy * sin) / scale, y: (-dx * sin + dy * cos) / scale });
}

export function actionPosition(unit: Position, targets: readonly Position[], width: number, height: number): Position {
  const centre = tileCentre(unit);
  const protectedTiles = [unit, ...targets].map(tileCentre);
  let best = { x: sceneWidth - width - 10, y: 4 };
  let distance = Infinity;
  const arenaBottom = arena.y + 12 * arena.tile;
  for (let row = 0; row <= 24; row++) {
    for (let col = 0; col <= 16; col++) {
      const x = Math.max(9, Math.min(sceneWidth - width - 9, arena.x + col * arena.tile / 2 - width / 2));
      const y = Math.max(arena.y, Math.min(arenaBottom - height, arena.y + row * arena.tile / 2 - height / 2));
      if (protectedTiles.some((p) =>
        Math.abs(x + width / 2 - p.x) < (width + arena.tile) / 2 &&
        Math.abs(y + height / 2 - p.y) < (height + arena.tile) / 2)) continue;
      const offset = Math.hypot(x + width / 2 - centre.x, y + height / 2 - centre.y);
      if (offset < distance) {
        best = { x, y };
        distance = offset;
      }
    }
  }
  return best;
}
