import { RULES, UNIT_DEFINITIONS, key } from "./config";
import type { Battle, Player, Position, UnitKind } from "./types";
export const inBounds = (b: Pick<Battle, "width" | "height">, p: Position) =>
  Number.isInteger(p.x) &&
  Number.isInteger(p.y) &&
  p.x >= 0 &&
  p.y >= 0 &&
  p.x < b.width &&
  p.y < b.height;
export function createBattle(
  width: number = RULES.width,
  height: number = RULES.height,
): Battle {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 4 ||
    height < 4
  )
    throw new Error(
      "Arenas require integer dimensions of at least 4 × 4.",
    );
  const kinds: UnitKind[] = ["runner", "brawler", "brawler", "gunner"];
  const units = (["blue", "red"] as Player[]).flatMap((player) =>
    kinds.map((kind, i) => ({
      id: `${player}-${i}`,
      player,
      kind,
      defence: UNIT_DEFINITIONS[kind].defence,
      x:
        player === "blue"
          ? Math.floor((width - 4) / 2) + i
          : width - 1 - (Math.floor((width - 4) / 2) + i),
      y: player === "blue" ? height - 1 : 0,
    })),
  );
  const obstacles =
    width === RULES.width && height === RULES.height
      ? [
          { x: 2, y: 3 },
          { x: width - 3, y: height - 4 },
        ]
      : [];
  return { width, height, units, obstacles, turn: 1, contacts: [], winner: null };
}
export function assertValidBattle(b: Battle) {
  const obstacles = new Set<string>();
  const occupied = new Set<string>();
  const ids = new Set<string>();
  for (const p of b.obstacles) {
    if (!inBounds(b, p) || obstacles.has(key(p)))
      throw new Error(`Invalid arena obstacle: ${key(p)}`);
    obstacles.add(key(p));
  }
  for (const u of b.units) {
    if (
      !inBounds(b, u) ||
      obstacles.has(key(u)) ||
      u.defence <= 0 ||
      !Number.isFinite(u.defence)
    )
      throw new Error(`Invalid character: ${u.id}`);
    if (occupied.has(key(u)))
      throw new Error(`Multiple characters at ${key(u)}`);
    if (ids.has(u.id)) throw new Error(`Duplicate character ID: ${u.id}`);
    occupied.add(key(u));
    ids.add(u.id);
  }
}
