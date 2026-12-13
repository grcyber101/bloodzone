import type { Position } from "../../engine/types";
import { RULES } from "../../engine/config";
import { cardSize } from "./cardPresentation";

// The shared horizontal artwork coordinate system. Arena height is fluid.
export const sceneWidth = 420;
const handOrigin = 724;
const stripHeight = 30;

export type Bounds = Position & { width: number; height: number };
export type ArenaGeometry = Bounds & { tile: number };

export function fitScene(width: number, height: number, cols: number = RULES.width, rows: number = RULES.height) {
  // Only very short viewports compress the horizontal HUD scale. Otherwise
  // tile height absorbs the vertical constraint and controls keep their size.
  const scale = Math.min(width / sceneWidth, height / 410);
  const available = height / scale;
  const dockHeight = Math.max(44 / scale, 44);
  const widthFitHeight = sceneWidth / cols * rows;
  // Compact the two fans before giving up tile area. The dock stays touch-sized.
  const shortage = widthFitHeight + 82 + stripHeight + dockHeight + 156 - available;
  const compact = height < 540 ? 1 : Math.min(1, Math.max(0, shortage / 67));
  const opponentHeight = 82 - 31 * compact;
  const handHeight = 156 - 36 * compact;
  const handScale = 1 - .24 * compact;
  const chrome = opponentHeight + stripHeight + dockHeight + handHeight;
  const tile = Math.min(sceneWidth / cols, (available - chrome) / rows);
  const arena: ArenaGeometry = {
    x: (sceneWidth - cols * tile) / 2, y: opponentHeight,
    width: cols * tile, height: rows * tile, tile,
  };
  const strip = { x: 8, width: sceneWidth - 16, height: stripHeight };
  const opponentPlate = { ...strip, y: arena.y - stripHeight };
  const ownPlate = { ...strip, y: arena.y + arena.height };
  const dockRail = { ...strip, y: ownPlate.y + stripHeight, height: dockHeight };
  const promptRow = { x: strip.x + 8, y: dockRail.y, height: dockHeight };
  const turnArea = { ...promptRow, x: strip.x + strip.width - 120, width: 112 };
  const handY = dockRail.y + dockHeight + 71 - 17 * compact;
  const spare = Math.max(0, available - chrome - arena.height);
  return { scale, x: (width - sceneWidth * scale) / 2, y: spare * scale / 2,
    arena, opponentPlate, ownPlate, dockRail, promptRow, turnArea,
    cycleArea: { ...ownPlate, width: ownPlate.width - 64 },
    handGap: handY - handOrigin, handScale, opponentScale: 1 - .34 * compact };
}
export type MatchLayout = ReturnType<typeof fitScene>;
export const cardHandScale = 78 / cardSize.width;
export const cardFace = { x: -39, y: -59, width: 78, height: cardSize.height * cardHandScale };
export const cardPreviewSize = cardSize;

export function fighterCardPlacement(origin: Position, layout: MatchLayout) {
  const scale = Math.min(1.05, (layout.ownPlate.y - 78 / layout.scale - 16) / cardSize.height);
  const x = Math.max(142, Math.min(sceneWidth - 142, sceneWidth - origin.x));
  return { x, y: 12 + cardSize.height * scale, scale };
}

export function fighterPreviewPlacement(origin: Position, viewport: { width: number; height: number }, layout: MatchLayout) {
  const card = fighterCardPlacement(origin, layout);
  const width = Math.min(viewport.width - 16, 420, 370 * layout.scale);
  const top = layout.y + (card.y + 8) * layout.scale;
  const dockY = layout.y + layout.ownPlate.y * layout.scale;
  const left = Math.max(8, Math.min(viewport.width - width - 8, layout.x + card.x * layout.scale - width / 2));
  return { left, width, top, maxHeight: Math.max(0, dockY - top - 3) };
}

export function cardPreviewPlacement(origin: Position, layout?: MatchLayout) {
  const scale = layout ? Math.min(1.12, (layout.dockRail.y - 20) / cardSize.height) : 1.12;
  const halfWidth = cardPreviewSize.width * scale / 2;
  return {
    x: Math.max(halfWidth + 8, Math.min(sceneWidth - halfWidth - 8, origin.x)),
    y: Math.max(cardPreviewSize.height * scale + 8, origin.y - 72),
    scale,
  };
}

export type CanvasBounds = { width: number; height: number; left: number; top: number };

export function sameCanvasBounds(a: CanvasBounds, b: CanvasBounds) {
  return a.width === b.width && a.height === b.height && a.left === b.left && a.top === b.top;
}

export function scenePoint(pointer: Position, bounds: CanvasBounds, fit: MatchLayout): Position {
  return { x: (pointer.x - bounds.left - fit.x) / fit.scale, y: (pointer.y - bounds.top - fit.y) / fit.scale };
}

export function arenaTile(point: Position, grid: ArenaGeometry, cols: number, rows: number): Position | undefined {
  if (point.x < grid.x || point.x >= grid.x + grid.width ||
      point.y < grid.y || point.y >= grid.y + grid.height) return;
  const x = Math.floor((point.x - grid.x) / grid.tile);
  const y = Math.floor((point.y - grid.y) / grid.tile);
  if (x >= 0 && x < cols && y >= 0 && y < rows) return { x, y };
}

export function boardTileCentre(tile: Position, grid: ArenaGeometry) {
  return { x: grid.x + (tile.x + 0.5) * grid.tile, y: grid.y + (tile.y + 0.5) * grid.tile };
}

export function attackBadgePosition(target: Position, width: number, occupied: readonly Position[], grid: ArenaGeometry): Position {
  const half = width / 2;
  const top = grid.y + 11;
  const bottom = grid.y + grid.height - 11;
  const clampX = (x: number) => Math.max(half + 6, Math.min(sceneWidth - half - 6, x));
  const x = clampX(target.x);
  const vertical = Math.max(34, grid.tile * .72);
  const side = half + Math.max(22, grid.tile * .48);
  const candidates = [
    { x, y: target.y - vertical },
    { x: clampX(target.x + side), y: target.y },
    { x: clampX(target.x - side), y: target.y },
    { x, y: target.y + vertical },
  ];
  const clear = (p: Position) => occupied.every((unit) =>
    Math.abs(unit.x - p.x) >= half + Math.max(19, grid.tile * .44) ||
    Math.abs(unit.y - p.y) >= Math.max(29, grid.tile * .65));
  const farEdge = target.y < (top + bottom) / 2 ? bottom : top;
  const edgePositions = [x, clampX(0), clampX(sceneWidth)].map((edgeX) => ({ x: edgeX, y: farEdge }));
  return candidates.find((p) => p.y >= top && p.y <= bottom && clear(p))
    ?? edgePositions.find(clear) ?? edgePositions[0];
}

export function dockHitArea(area: Bounds, scale: number, dockTop: number): Bounds {
  const height = Math.max(area.height, 44 / scale);
  const y = Math.max(dockTop, area.y + (area.height - height) / 2);
  return { ...area, y, height };
}

export function contains({ x, y, width, height }: Bounds, p: Position) {
  return p.x >= x && p.y >= y && p.x < x + width && p.y < y + height;
}

export function tapWithinSlop(origin: Position, cursor: Position) {
  return Math.hypot(cursor.x - origin.x, cursor.y - origin.y) < 9;
}

export function isTap(mode: string, cancelled: boolean, origin: Position, cursor: Position) {
  return mode === "pending" && !cancelled && tapWithinSlop(origin, cursor);
}

export function handPlacement(index: number, count: number, handGap = 0, handScale = 1) {
  const offset = index - (count - 1) / 2;
  const spread = offset * Math.min(56, 300 / Math.max(count - 1, 1));
  const edge = spread / 150;
  return {
    x: sceneWidth / 2 + spread,
    y: handOrigin + edge * edge * 18 * handScale + handGap,
    rotation: edge * 0.32,
    scale: 1.04 * handScale,
  };
}

export function liftedCardY(card: ReturnType<typeof handPlacement>, lift: number, dockBottom: number) {
  const top = card.scale * (cardFace.y * Math.cos(card.rotation) - cardFace.width / 2 * Math.abs(Math.sin(card.rotation)));
  const clearance = card.y + top - dockBottom - 4;
  return card.y - Math.min(lift, Math.max(0, clearance));
}

export function opponentCardPlacement(index: number, count: number, layout: MatchLayout) {
  const offset = index - (count - 1) / 2;
  const spread = offset * Math.min(32, 145 / Math.max(count - 1, 1));
  const edge = spread / 73;
  return { x: sceneWidth / 2 + spread, y: Math.max(layout.opponentPlate.y - 5, 41 * layout.opponentScale) + edge * edge * 3,
    rotation: edge * 0.21, scale: layout.opponentScale };
}

export function cardContains(p: Position, { x, y, rotation, scale }: Position & { rotation: number; scale: number }) {
  const dx = p.x - x;
  const dy = p.y - y;
  const sin = Math.sin(rotation);
  const cos = Math.cos(rotation);
  return contains(cardFace, { x: (dx * cos + dy * sin) / scale, y: (-dx * sin + dy * cos) / scale });
}

export function skimCardIndex(x: number, count: number, handScale = 1) {
  // Use the resting fan so that lifting a card cannot steal the next card's hit area.
  for (let index = count - 1; index >= 0; index--) {
    const card = handPlacement(index, count, 0, handScale);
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
