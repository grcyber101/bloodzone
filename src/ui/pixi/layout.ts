import type { Position } from "../../engine/types";
import { RULES } from "../../engine/config";
import { cardSize } from "./cardPresentation";

export const sceneWidth = 420;
export const sceneHeight = 848;
export const arenaHandOffset = sceneHeight - 812;
export const opponentPlate = { x: 22, y: 52, width: 376, height: 30 };
export const ownPlate = { ...opponentPlate, y: 625 };
export function arenaGeometry(cols: number, rows: number) {
  const top = opponentPlate.y + opponentPlate.height;
  const tile = Math.min((sceneWidth - 20) / cols, (ownPlate.y - top) / rows);
  const width = cols * tile;
  const height = rows * tile;
  return { x: (sceneWidth - width) / 2, y: ownPlate.y - height, tile, width, height };
}
export type ArenaGeometry = ReturnType<typeof arenaGeometry>;
export const arena = arenaGeometry(RULES.width, RULES.height);
export const visitorOffset = (grid: ArenaGeometry) => grid.y - arena.y;
export const dockRail = { ...ownPlate, y: ownPlate.y + ownPlate.height - 2, height: 37 };
export const promptRow = { x: dockRail.x + 8, y: dockRail.y + 5, height: 29 };
const turnWidth = 112;
export const turnArea = {
  ...promptRow,
  x: dockRail.x + dockRail.width - turnWidth - 8,
  width: turnWidth,
};
export const cardHandScale = 78 / cardSize.width;
export const cardFace = { x: -39, y: -59, width: 78, height: cardSize.height * cardHandScale };
export const cardPreviewSize = cardSize;
export const cycleArea = { ...ownPlate, width: ownPlate.width - 64 };

export function fighterCardPlacement(origin: Position) {
  const scale = 1.05;
  const x = Math.max(162, Math.min(sceneWidth - 162, sceneWidth - origin.x));
  const y = (origin.y <= arena.y + arena.tile * 2 ? 51 : 24) + cardSize.height * scale;
  return { x, y, scale };
}

export function fighterPreviewPlacement(origin: Position, viewport: { width: number; height: number }) {
  const fit = fitScene(viewport.width, viewport.height);
  const card = fighterCardPlacement(origin);
  const width = Math.min(viewport.width - 16, 420, 370 * fit.scale);
  const top = fit.y + (card.y + 8) * fit.scale;
  const dockY = fit.y + ownPlate.y * fit.scale;
  const left = Math.max(8, Math.min(viewport.width - width - 8, fit.x + card.x * fit.scale - width / 2));
  // A scrollable tray keeps full details reachable on short phones.
  return { left, width, top, maxHeight: Math.max(0, dockY - top - 3) };
}

export function cardPreviewPlacement(origin: Position) {
  const scale = 1.12;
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

export type CanvasBounds = { width: number; height: number; left: number; top: number };

export function sameCanvasBounds(a: CanvasBounds, b: CanvasBounds) {
  return a.width === b.width && a.height === b.height && a.left === b.left && a.top === b.top;
}

export function scenePoint(pointer: Position, bounds: CanvasBounds): Position {
  const fit = fitScene(bounds.width, bounds.height);
  return { x: (pointer.x - bounds.left - fit.x) / fit.scale, y: (pointer.y - bounds.top - fit.y) / fit.scale };
}

export function arenaTile(point: Position, cols: number, rows: number): Position | undefined {
  const grid = arenaGeometry(cols, rows);
  if (point.x < grid.x || point.x >= grid.x + grid.width ||
      point.y < grid.y || point.y >= grid.y + grid.height) return;
  const x = Math.floor((point.x - grid.x) / grid.tile);
  const y = Math.floor((point.y - grid.y) / grid.tile);
  if (x >= 0 && x < cols && y >= 0 && y < rows) return { x, y };
}

export function tileCentre(tile: Position): Position {
  return boardTileCentre(tile, arena);
}

export function boardTileCentre(tile: Position, grid: ArenaGeometry) {
  return { x: grid.x + (tile.x + 0.5) * grid.tile, y: grid.y + (tile.y + 0.5) * grid.tile };
}

export function attackBadgePosition(target: Position, width: number, occupied: readonly Position[], grid = arena): Position {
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

export type Bounds = Position & { width: number; height: number };

export function dockHitArea(area: Bounds, scale: number): Bounds {
  const height = Math.max(area.height, 44 / scale);
  const y = Math.max(ownPlate.y + ownPlate.height, area.y + (area.height - height) / 2);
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

export function handPlacement(index: number, count: number, handGap = 0) {
  const offset = index - (count - 1) / 2;
  const spread = offset * Math.min(56, 300 / Math.max(count - 1, 1));
  const edge = spread / 150;
  return {
    x: sceneWidth / 2 + spread,
    y: sceneHeight - arenaHandOffset - 88 + edge * edge * 18 + handGap,
    rotation: edge * 0.32,
    scale: 1.04,
  };
}

export function liftedCardY(card: ReturnType<typeof handPlacement>, lift: number) {
  const top = card.scale * (cardFace.y * Math.cos(card.rotation) - cardFace.width / 2 * Math.abs(Math.sin(card.rotation)));
  const clearance = card.y + top - (dockRail.y + dockRail.height) - 4;
  return card.y - Math.min(lift, Math.max(0, clearance));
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
