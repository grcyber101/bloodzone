import type { Graphics } from "pixi.js";
import { inBounds } from "../../engine/terrain";
import type { Position } from "../../engine/types";
import { boardQuad, boardTileCentre, type ArenaGeometry } from "./layout";
import type { SceneMatch, TerrainStyle } from "./model";

const tints: Record<TerrainStyle, number> = {
  solid: 0xa1a8b8,
  "entry-damage": 0xff5661,
  "occupancy-bonus": 0xffc15d,
  "movement-start-bonus": 0x8af35a,
};

export function terrainTileArt(g: Graphics, tile: Position, grid: ArenaGeometry, kind: Exclude<TerrainStyle, "solid">) {
  const tint = tints[kind];
  const {x, y} = boardTileCentre(tile, grid);
  const quad = boardQuad(grid, tile, 1.2);
  const rim = (quad[1].x - quad[0].x) / 2;
  g.poly(quad).fill({ color: tint, alpha: .14 }).stroke({ color: 0x100e13, width: 2.2 });
  g.poly(quad).stroke({ color: tint, width: 1, alpha: .85 });
  for (const side of [-1, 1]) {
    const railX = x + side * rim;
    const railY = side < 0 ? quad[0].y : quad[2].y;
    if (kind === "entry-damage") {
      for (const offset of [-10, 0, 10]) {
        g.moveTo(x + offset - 4, railY - side * 2.5).lineTo(x + offset - 1, railY + side * .25)
          .lineTo(x + offset + 1, railY - side * 2.5).lineTo(x + offset + 4, railY + side * .25);
      }
      g.stroke({ color: 0xff9794, width: 1.5 });
    } else if (kind === "occupancy-bonus") {
      g.rect(x - 12, railY - 1, 24, 2).rect(railX - 1, y - 11, 2, 22).fill(tint);
      g.rect(x - 5, railY - .65, 10, 1.3).fill(0xffefd0);
    } else {
      for (const offset of [-9, -3, 3, 9]) {
        g.moveTo(railX - side * 2.5, y + offset + 2).lineTo(railX - side * 1.15, y + offset - 1)
          .lineTo(railX + side * .2, y + offset + 2);
      }
      g.stroke({ color: 0xcfffa7, width: 1.65 });
    }
  }
  switch (kind) {
    case "entry-damage":
      g.poly([x + 1, y - 12, x - 7, y + 1, x - 1, y + 1, x - 3, y + 12, x + 9, y - 3, x + 2, y - 3])
        .fill({ color: tint, alpha: .86 });
      break;
    case "occupancy-bonus":
      for (const dx of [-6, 6]) g.moveTo(x + dx - 4, y + 4).lineTo(x + dx, y - 4).lineTo(x + dx + 4, y + 4);
      g.stroke({ color: tint, width: 2.4, alpha: .87 });
      break;
    case "movement-start-bonus":
      g.moveTo(x - 11, y + 3).lineTo(x, y - 5).lineTo(x + 11, y + 3)
        .moveTo(x - 11, y + 9).lineTo(x, y + 1).lineTo(x + 11, y + 9)
        .stroke({ color: tint, width: 2.3, alpha: .86 });
      break;
  }
}

type Footprint = NonNullable<SceneMatch["terrainPreview"]>;
type BoardSize = Pick<SceneMatch, "width" | "height">;

export function footprintLayout({ anchor, tiles }: Footprint, board: BoardSize, grid: ArenaGeometry) {
  const visible = tiles.filter((tile) => inBounds(board, tile));
  const overflow: Position[] = tiles.filter((tile) => !inBounds(board, tile));
  return { visible, overflow, origin: boardTileCentre(anchor, grid) };
}

export function terrainFootprintArt(g: Graphics, preview: Footprint, board: BoardSize, grid: ArenaGeometry) {
  const { visible, overflow, origin } = footprintLayout(preview, board, grid);
  if (!visible.length) return;
  const tint = preview.valid ? 0xffda23 : 0xff5c70;
  const dark = 0x140d18;
  const cols = Math.max(...visible.map(t => t.x)) - preview.anchor.x + 1;
  const rows = Math.max(...visible.map(t => t.y)) - preview.anchor.y + 1;
  const outline = boardQuad(grid, preview.anchor, 2, cols, rows);
  const [{x:left,y:top},, {x:right,y:bottom}] = outline;
  g.poly(outline).fill({ color: tint, alpha: .17 });
  for (const tile of visible) {
    const { x, y } = boardTileCentre(tile, grid);
    if (!preview.valid) g.poly(boardQuad(grid, tile, 2)).stroke({ color: dark, width: 2.5 })
      .stroke({ color: tint, width: 1, alpha: .9 });
    const anchor = x === origin.x && y === origin.y;
    if (!anchor && preview.valid) continue;
    if (anchor) g.poly([x, y - 10, x + 10, y, x, y + 10, x - 10, y])
      .fill(dark).stroke({ color: 0xfffaf0, width: 1.6 });
    else g.circle(x, y, 7).fill(dark);
    if (preview.valid) g.moveTo(x - 4, y).lineTo(x - 1, y + 3).lineTo(x + 4, y - 3);
    else g.moveTo(x - 3.5, y - 3.5).lineTo(x + 3.5, y + 3.5)
      .moveTo(x + 3.5, y - 3.5).lineTo(x - 3.5, y + 3.5);
    g.stroke({ color: tint, width: 1.8 });
  }
  g.poly(outline).stroke({ color: dark, width: 5 });
  g.poly(outline).stroke({ color: tint, width: 2.8 });
  if (preview.valid) {
    // Reinforce the four outer corners even when adjacent anchors are legal.
    for (const [i,a] of outline.entries()) {
      for (const offset of [1,3]) {
        const b=outline[(i+offset)%4];
        const ratio=12/Math.hypot(b.x-a.x,b.y-a.y);
        g.moveTo(a.x,a.y).lineTo(a.x+(b.x-a.x)*ratio,a.y+(b.y-a.y)*ratio);
      }
    }
    g.stroke({color:tint,width:5,cap:"square"});
  }
  // Flag the clipped edges without drawing over the team plates or action dock.
  if (overflow.some((tile) => tile.x >= board.width)) {
    const y = (top + bottom) / 2;
    g.moveTo(right - 10, y - 5).lineTo(right - 4, y).lineTo(right - 10, y + 5).stroke({ color: tint, width: 2.4 });
  }
  if (overflow.some((tile) => tile.y >= board.height)) {
    const x = (left + right) / 2;
    g.moveTo(x - 5, bottom - 10).lineTo(x, bottom - 4).lineTo(x + 5, bottom - 10).stroke({ color: tint, width: 2.4 });
  }
}
