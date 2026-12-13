import type { Graphics } from "pixi.js";
import { auraArea, auraSources } from "../../engine/auras";
import { key } from "../../engine/config";
import type { Battle, Player, Position } from "../../engine/types";
import { teamColor } from "./art";
import { boardTileCentre, type ArenaGeometry } from "./layout";

type Kind = "cover" | "inspire";
type Field = { team: Player; kind: Kind; tiles: Position[] };

export function battlefieldAuraFields(board: Pick<Battle, "width" | "height" | "units">) {
  const groups = new Map<string, Field>();
  for (const unit of board.units) {
    for (const { kind } of auraSources(unit)) {
      if (kind === "fear") continue;
      const id = `${unit.player}:${kind}`;
      let field = groups.get(id);
      if (!field) {
        field = { team: unit.player, kind, tiles: [] };
        groups.set(id, field);
      }
      field.tiles.push(...auraArea(board, unit));
    }
  }
  return [...groups.values()].map((field) => ({
    ...field, tiles: [...new Map(field.tiles.map((tile) => [key(tile), tile])).values()],
  }));
}

export function drawBattlefieldFields(graphics: Graphics, fields: Field[], grid: ArenaGeometry) {
  for (const { kind, team, tiles } of fields) {
    const cover = kind === "cover";
    const tint = cover ? 0xa9d7ff : 0xffd361;
    const teamTint = teamColor[team];
    const teamSide = team === "blue" ? -1 : 1;
    const inner = grid.tile / 2 - (cover ? 1 : 4);
    const footprint = new Set(tiles.map(key));
    for (const tile of tiles) {
      const p = boardTileCentre(tile, grid);
      const left = p.x - inner, right = p.x + inner, top = p.y - inner, bottom = p.y + inner;
      graphics.rect(left, top, 2 * inner, 2 * inner)
        .fill({ color: tint, alpha: cover ? .14 : .10 });
      if (!footprint.has(key({ x: tile.x, y: tile.y - 1 }))) graphics.moveTo(left, top).lineTo(right, top);
      if (!footprint.has(key({ x: tile.x, y: tile.y + 1 }))) graphics.moveTo(left, bottom).lineTo(right, bottom);
      if (!footprint.has(key({ x: tile.x - 1, y: tile.y }))) graphics.moveTo(left, top).lineTo(left, bottom);
      if (!footprint.has(key({ x: tile.x + 1, y: tile.y }))) graphics.moveTo(right, top).lineTo(right, bottom);
      graphics.stroke({ color: tint, alpha: cover ? .68 : .54, width: cover ? 1.5 : 1 });

      // Opposing fields put their team-coded motifs on opposite sides of the tile.
      const x = p.x + teamSide * inner * .49, y = p.y + (cover ? -4 : 6);
      if (cover) graphics.poly([x - 5, y - 5, x + 5, y - 5, x + 4, y + 1, x, y + 5, x - 4, y + 1])
        .fill({ color: teamTint, alpha: .32 }).stroke({ color: tint, alpha: .74, width: 1 });
      else graphics.moveTo(x - 5, y).lineTo(x, y - 4).lineTo(x + 5, y)
        .moveTo(x - 5, y + 5).lineTo(x, y + 1).lineTo(x + 5, y + 5)
        .stroke({ color: tint, width: 1.4, alpha: .70 })
        .circle(x, y + 7, 1.6).fill(teamTint);
    }
  }
}
