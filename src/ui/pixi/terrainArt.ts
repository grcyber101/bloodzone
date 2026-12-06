import type { Graphics } from "pixi.js";
import { obstacleArt, plate } from "./art";
import { arena, tileCentre } from "./layout";
import type { SceneMatch, TerrainStyle } from "./model";

const tints: Record<TerrainStyle, number> = {
  solid: 0xa1a8b8,
  "entry-damage": 0xf6a650,
  "occupancy-bonus": 0xf170a0,
  "movement-start-bonus": 0x74e8b7,
};

export function terrainTileArt(g: Graphics, x: number, y: number, kind: TerrainStyle) {
  const tint = tints[kind];
  if (kind === "solid") {
    obstacleArt(g, x, y);
    g.moveTo(x - 10, y + 9).lineTo(x + 10, y + 9).stroke({ color: tint, width: 1, alpha: .84 });
    return;
  }
  plate(g, x - 19, y - 19, 38, 38, 5)
    .fill({ color: tint, alpha: .14 }).stroke({ color: tint, width: 1.2, alpha: .82 });
  g.moveTo(x - 8, y - 19).lineTo(x + 8, y - 19)
    .moveTo(x - 8, y + 19).lineTo(x + 8, y + 19).stroke({ color: tint, width: 1.8 });
  for (const dx of [-15, 15]) for (const dy of [-15, 15]) {
    g.rect(x + dx - 1, y + dy - 1, 2, 2).fill(tint);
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

export function terrainFootprintArt(g: Graphics, preview: NonNullable<SceneMatch["terrainPreview"]>) {
  const tint = preview.valid ? tints[preview.style] : 0xff596a;
  for (const tile of preview.tiles) {
    const { x, y } = tileCentre(tile);
    const radius = arena.tile / 2 - 1;
    g.rect(x - radius, y - radius, radius * 2, radius * 2)
      .fill({ color: tint, alpha: .22 }).stroke({ color: tint, width: 2, alpha: .92 });
    if (preview.valid) terrainTileArt(g, x, y, preview.style);
    else g.moveTo(x - 7, y - 7).lineTo(x + 7, y + 7).moveTo(x - 7, y + 7).lineTo(x + 7, y - 7)
      .stroke({ color: tint, width: 1.8 });
  }
}
