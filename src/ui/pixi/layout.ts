import type { Position } from "../../engine/types";
import { RULES } from "../../engine/config";
import { cardSize } from "./cardPresentation";

// The shared horizontal artwork coordinate system. Arena height is fluid.
export const sceneWidth = 420;
const handOrigin = 724;
const stripHeight = 38;

export type Bounds = Position & { width: number; height: number };
export type ArenaGeometry = Bounds & { tile: number; rowHeight?: number };

export function fitScene(width: number, height: number, cols: number = RULES.width, rows: number = RULES.height) {
  // Only very short viewports compress the horizontal HUD scale. Otherwise
  // tile height absorbs the vertical constraint and controls keep their size.
  const scale = Math.min(width / sceneWidth, height / 410);
  const available = height / scale;
  const dockHeight = Math.max(44 / scale, 48);
  const widthFitHeight = sceneWidth / cols * rows;
  const shortage = widthFitHeight + 105 + stripHeight + dockHeight + 156 - available;
  const compact = Math.min(1, Math.max(0, shortage / 69));
  const handHeight = 156 - 36 * compact;
  const gallery = 105 - 33 * compact;
  const chrome = gallery + stripHeight + dockHeight + handHeight;
  const tile = Math.min(sceneWidth / cols, (available - chrome) / rows);
  const spare = Math.max(0, available - chrome - rows * tile);
  const extraHand = Math.min(30, spare * .24);
  const opponentPlate = { x: 15, width: sceneWidth - 30, y: gallery + spare - extraHand, height: stripHeight };
  const arena: ArenaGeometry = {
    x: (sceneWidth - cols * tile) / 2, y: opponentPlate.y + stripHeight,
    width: cols * tile, height: rows * tile, tile,
  };
  const dockRail = { x: 3, width: sceneWidth - 6, y: arena.y + arena.height, height: dockHeight };
  const promptRow = { x: 116, y: dockRail.y, height: dockHeight };
  const turnArea = { ...promptRow, x: 300, width: 116 };
  const handScale = 1 - .24 * compact + extraHand / 172;
  const handY = dockRail.y + dockHeight + 71 - 17 * compact + extraHand / 2;
  return { scale, fanRatio:1, x: (width - sceneWidth * scale) / 2, y: 0,
    arena, opponentPlate, ownPlate: dockRail, dockRail, promptRow, turnArea,
    cycleArea: { ...dockRail, width: turnArea.x - dockRail.x },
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
  // The bottom-pivoted card is painted beneath the DOM dock. Keep its stat crests clear.
  const bottom = layout ? Math.min(origin.y - 72, layout.dockRail.y - 12) : origin.y - 72;
  return {
    x: Math.max(halfWidth + 8, Math.min(sceneWidth - halfWidth - 8, origin.x)),
    y: Math.max(cardPreviewSize.height * scale + 8, bottom),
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

// Linear horizontal taper. Rows stay level, and the same scanline scale
// maps a touch back into the unchanged rectangular engine board.
export function rowScale(grid: ArenaGeometry, y: number) {
  return .845 + .115 * (y - grid.y) / grid.height;
}

export function boardPoint(grid: ArenaGeometry, col: number, row: number) {
  const y = grid.y + row * (grid.rowHeight ?? grid.tile);
  const x = grid.x + grid.width / 2 + (col * grid.tile - grid.width / 2) * rowScale(grid, y);
  return { x, y };
}

export function boardQuad(grid: ArenaGeometry, tile: Position, inset = 0, cols = 1, rows = 1) {
  const d = inset / grid.tile;
  const left = tile.x + d, right = tile.x + cols - d;
  const top = tile.y + d, bottom = tile.y + rows - d;
  return [boardPoint(grid, left, top), boardPoint(grid, right, top),
    boardPoint(grid, right, bottom), boardPoint(grid, left, bottom)];
}

export function arenaTile(point: Position, grid: ArenaGeometry, cols: number, rows: number): Position | undefined {
  if (point.y < grid.y || point.y >= grid.y + grid.height) return;
  const middle = grid.x + grid.width / 2;
  const x = Math.floor(((point.x - middle) / rowScale(grid, point.y) + grid.width / 2) / grid.tile + 1e-9);
  const y = Math.floor((point.y - grid.y) / (grid.rowHeight ?? grid.tile) + 1e-9);
  if (x >= 0 && x < cols && y >= 0 && y < rows) return { x, y };
}

export function boardTileCentre(tile: Position, grid: ArenaGeometry) {
  return boardPoint(grid, tile.x + .5, tile.y + .5);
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

export function handPlacement(index: number, count: number, handGap = 0, handScale = 1, fanRatio = 1) {
  const offset = index - (count - 1) / 2;
  const spread = offset * Math.min(56, (300 - (fanRatio===1 ? Math.max(0, handScale - 1) * 118 : 0)) / Math.max(count - 1, 1));
  const edge = spread / 150;
  return {
    x: sceneWidth / 2 + spread*fanRatio,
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
  // Show the back design while tucking the foot of the fan under the team strip.
  const scale = layout.opponentScale;
  const y = layout.opponentPlate.y - (24 - edge * edge * 3) * scale;
  return { x: sceneWidth / 2 + spread, y, rotation: edge * 0.21, scale };
}

export function cardContains(p: Position, { x, y, rotation, scale }: Position & { rotation: number; scale: number }) {
  const dx = p.x - x;
  const dy = p.y - y;
  const sin = Math.sin(rotation);
  const cos = Math.cos(rotation);
  return contains(cardFace, { x: (dx * cos + dy * sin) / scale, y: (-dx * sin + dy * cos) / scale });
}

export function skimCardIndex(x: number, count: number, handScale = 1, fanRatio = 1) {
  // Use the resting fan so that lifting a card cannot steal the next card's hit area.
  for (let index = count - 1; index >= 0; index--) {
    const card = handPlacement(index, count, 0, handScale,fanRatio);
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

export const rearRail = 20, frontRail = 24;
export function pitGrid(height: number, top = 0): ArenaGeometry {
  const depth = height - rearRail - frontRail;
  return { x:0, y:top + rearRail, width:sceneWidth, height:depth, tile:sceneWidth/7, rowHeight:depth/7 };
}

// CSS owns the Lab and live frame. Measure the actual slot, including fractional device pixels.
export function venueLayout(width:number, height:number, top:number, depth:number, dock:number):MatchLayout {
  const fit=fitScene(width,height,7,7);
  const scale=width/sceneWidth;
  const arena=pitGrid(depth/scale,top/scale);
  const dockRail={x:0,width:sceneWidth,y:(top+depth)/scale,height:dock/scale};
  const hand=(height-top-depth-dock)/scale;
  const fanRatio=Math.min(1,height*.47/width);
  // Rotated edges and fan rise need 153 logical pixels at unit scale.
  const handScale=Math.min(fanRatio*1.052,(hand-5)/153);
  const strip=sceneWidth*.084;
  return {...fit,scale,x:0,arena,dockRail,ownPlate:dockRail,
    opponentPlate:{x:0,width:sceneWidth,y:top/scale-strip,height:strip},
    turnArea:{...dockRail,x:280,width:138},
    fanRatio, handScale,
    handGap:dockRail.y+dockRail.height+hand*.5-handScale*12-handOrigin};
}
