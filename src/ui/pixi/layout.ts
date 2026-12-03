import type { Position } from "../../engine/types";

export const sceneWidth = 420;
export const sceneHeight = 762;
export const arena = { x: 74, y: 120, tile: 34 };
export const opponentPlate = { x: 46, y: 70, width: 328, height: 35 };
export const ownPlate = { x: 38, y: arena.y + 12 * arena.tile, width: 238, height: 40 };
export const turnArea = { x: 282, y: ownPlate.y, width: 103, height: ownPlate.height };
export const promptRow = { x: 37, y: ownPlate.y + ownPlate.height + 4, height: 48 };
export const cardFace = { x: -39, y: -59, width: 78, height: 111 };
export const cardPreviewSize = { width: 256, height: 342 };

export function cardPreviewPlacement(origin: Position) {
  const scale = 0.85;
  const halfWidth = cardPreviewSize.width * scale / 2;
  return {
    x: Math.max(halfWidth + 8, Math.min(sceneWidth - halfWidth - 8, origin.x)),
    y: Math.max(cardPreviewSize.height * scale + 8, origin.y - 72),
    scale,
  };
}

export function fitScene(width: number, height: number) {
  const scale = Math.min(width / sceneWidth, height / sceneHeight);
  const spare = Math.max(0, height - sceneHeight * scale);
  return { scale, x: (width - sceneWidth * scale) / 2, y: spare * 0.22,
    handGap: scale ? Math.min(115, spare * 0.56 / scale) : 0 };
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

export function draggedCardPlacement(pointer: Position) {
  const scale = 0.82;
  const margin = 8;
  const gap = 14;
  const right = (cardFace.x + cardFace.width + 3) * scale;
  const bottom = (cardFace.y + cardFace.height + 4) * scale;
  return {
    x: Math.max(margin - cardFace.x * scale, Math.min(sceneWidth - margin - right, pointer.x)),
    y: Math.max(margin - cardFace.y * scale, pointer.y - arena.tile - gap - bottom),
    scale,
  };
}

export type Bounds = Position & { width: number; height: number };

export function contains({ x, y, width, height }: Bounds, p: Position) {
  return p.x >= x && p.y >= y && p.x < x + width && p.y < y + height;
}

export function handPlacement(index: number, count: number, handGap = 0) {
  const offset = index - (count - 1) / 2;
  const spread = offset * Math.min(56, 300 / Math.max(count - 1, 1));
  const edge = spread / 150;
  return {
    x: sceneWidth / 2 + spread,
    y: 674 + edge * edge * 18 + handGap,
    rotation: edge * 0.32,
    scale: 1.04,
  };
}

export function opponentCardPlacement(index: number, count: number) {
  const offset = index - (count - 1) / 2;
  const spread = offset * Math.min(32, 145 / Math.max(count - 1, 1));
  const edge = spread / 73;
  return { x: sceneWidth / 2 + spread, y: 47 + edge * edge * 3, rotation: edge * 0.21 };
}

export function cardContains(p: Position, { x, y, rotation, scale }: Position & { rotation: number; scale: number }) {
  const dx = p.x - x;
  const dy = p.y - y;
  const sin = Math.sin(rotation);
  const cos = Math.cos(rotation);
  return contains(cardFace, { x: (dx * cos + dy * sin) / scale, y: (-dx * sin + dy * cos) / scale });
}

export function skimCardIndex(x: number, count: number) {
  // Use the resting fan so that lifting a card cannot steal the next card's hit area.
  for (let index = count - 1; index >= 0; index--) {
    const card = handPlacement(index, count);
    if (cardContains({ x, y: card.y }, card)) return index;
  }
  return x < sceneWidth / 2 ? 0 : count - 1;
}

export function cardGestureDirection(origin: Position, cursor: Position, skimming: boolean) {
  const horizontal = Math.abs(cursor.x - origin.x);
  const upward = origin.y - cursor.y;
  if (skimming) return upward >= 24 ? "drag" : "skim";
  if (upward >= 9 && (upward >= horizontal / 2 || upward >= 24)) return "drag";
  if (horizontal >= 9 && (upward < 4 || horizontal > upward * 2)) return "skim";
  return "pending";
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
