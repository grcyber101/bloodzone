import { arenaCardDefinition, type CoreArenaCard } from "./coreSet";
import { key, movementNeighbors, same } from "./config";
import type { Battle, Player, Position, TerrainInstance } from "./types";

type TerrainBoard = Pick<Battle, "terrain">;
type Grid = Pick<Battle, "width" | "height">;
// Use this in both battle validation and terrain placement.
export const inBounds = (board: Grid, p: Position) =>
  Number.isInteger(p.x) && Number.isInteger(p.y) && p.x >= 0 && p.y >= 0 &&
  p.x < board.width && p.y < board.height;

export function footprintTiles({ width, height }: CoreArenaCard["footprint"], anchor: Position): Position[] {
  return Array.from({ length: width * height }, (_, i) => ({
    x: anchor.x + i % width, y: anchor.y + Math.floor(i / width),
  }));
}

export function terrainAt(board: TerrainBoard, tile: Position): TerrainInstance | undefined {
  return board.terrain?.find(({ tiles }) => tiles.some((entry) => same(tile, entry)));
}

export function solidTerrain(terrain: TerrainInstance) {
  return arenaCardDefinition(terrain.definitionId).effect.type === "solid";
}

export function solidTiles(board: TerrainBoard & Pick<Battle, "obstacles">): readonly Position[] {
  if (!board.terrain?.length) return board.obstacles;
  return [...board.obstacles, ...board.terrain.filter(solidTerrain).flatMap(({ tiles }) => tiles)];
}

export function terrainBonuses(board: TerrainBoard, p: Position) {
  const terrain = terrainAt(board, p);
  const card = terrain && arenaCardDefinition(terrain.definitionId);
  const effect = card?.effect;
  return {
    attack: effect?.type === "occupancy-bonus" ? effect.amount : 0,
    movement: effect?.type === "movement-start-bonus" ? effect.amount : 0,
    name: card?.name,
  };
}

export function entryHazard(board: TerrainBoard, p: Position) {
  const terrain = terrainAt(board, p);
  if (!terrain) return;
  const card = arenaCardDefinition(terrain.definitionId);
  if (card.effect.type === "entry-damage") return { id: terrain.id, name: card.name, amount: card.effect.amount };
}

export function arenaConnected(board: Grid, walls: readonly Position[]) {
  const blocked = new Set(walls.map(key));
  const free = board.width * board.height - blocked.size;
  if (!free) return false;
  let index = 0;
  while (blocked.has(key({ x: index % board.width, y: Math.floor(index / board.width) }))) index++;
  const start = { x: index % board.width, y: Math.floor(index / board.width) };
  const queue = [start];
  const visited = new Set([key(start)]);
  for (const current of queue) {
    for (const p of movementNeighbors(current)) {
      const id = key(p);
      if (!inBounds(board, p) || blocked.has(id) || visited.has(id)) continue;
      visited.add(id);
      queue.push(p);
    }
  }
  return visited.size === free;
}

export function canPlaceTerrain(board: Battle, team: Player, tiles: readonly Position[], solid: boolean, homeRows: number) {
  const solids = solidTiles(board);
  if (tiles.some((p) => !inBounds(board, p) ||
    (board.phase === "setup" && (team === "blue" ? p.y < board.height - homeRows : p.y >= homeRows)) ||
    board.units.some((unit) => same(unit, p)) || solids.some((wall) => same(wall, p)) || terrainAt(board, p))) return false;
  return !solid || arenaConnected(board, [...solids, ...tiles]);
}
