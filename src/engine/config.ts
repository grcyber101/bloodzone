import type { Player, Position, UnitKind } from "./types";
export const UNIT_DEFINITIONS: Record<
  UnitKind,
  {
    name: string;
    category: "melee" | "ranged";
    movement: number;
    range: number;
    attack: number;
    defence: number;
  }
> = {
  brawler: {
    name: "Brawler",
    category: "melee",
    movement: 1,
    range: 1,
    attack: 3,
    defence: 8,
  },
  runner: {
    name: "Runner",
    category: "melee",
    movement: 3,
    range: 1,
    attack: 4,
    defence: 6,
  },
  gunner: {
    name: "Gunner",
    category: "ranged",
    movement: 1,
    range: 3,
    attack: 3,
    defence: 4,
  },
};
export const RULES = {
  width: 8,
  height: 8,
  maxMeleeExchanges: 1,
  rangedRetaliation: false,
  // Policy choices implemented in movement.ts / resolve.ts; see RULES.md before changing.
  friendlyConflict: "all-stop",
  enemySwap: "engage-and-stop",
  rangedTiming: "after-movement",
  friendlyFire: true,
  normalEventMs: 650,
  fastEventMs: 200,
} as const;
export const teamName = (player: Player) => player === "blue" ? "Cyan" : "Magenta";
export const distance = (a: Position, b: Position) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
// Eight-way movement and melee contact; ranged fire retains Manhattan distance.
export const movementDistance = (a: Position, b: Position) =>
  Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const MOVEMENT_DIRECTIONS: readonly Position[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: -1 },
  { x: 1, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
];
export const movementNeighbors = (p: Position) =>
  MOVEMENT_DIRECTIONS.map((d) => ({ x: p.x + d.x, y: p.y + d.y }));
export const same = (a: Position, b: Position) => a.x === b.x && a.y === b.y;
export const key = (p: Position) => `${p.x},${p.y}`;
export const coordinate = (p: Position) =>
  `${String.fromCharCode(65 + p.x)}${p.y + 1}`;
