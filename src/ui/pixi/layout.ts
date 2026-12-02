import type { Position } from "../../engine/types";

export const sceneWidth = 420;
export const sceneHeight = 840;
export const arena = { x: 35, y: 102, tile: 43.75 };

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

export function actionPosition(unit: Position, targets: readonly Position[], width: number, height: number): Position {
  const centre = tileCentre(unit);
  const protectedTiles = [unit, ...targets].map(tileCentre);
  let best = { x: 10, y: 645 };
  let distance = Infinity;
  for (let row = 0; row <= 12; row++) {
    for (let col = 0; col <= 8; col++) {
      const x = Math.max(9, Math.min(sceneWidth - width - 9, arena.x + col * arena.tile - width / 2));
      const y = arena.y + row * arena.tile - height / 2;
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
