import { CORE_SET, type CorePlayerCard, type CorePlayerId } from "./coreSet";
import type { Attributes, Player, Position, PrototypeUnitKind } from "./types";

type UnitDefinition = Attributes & { name: string };
const prototypeUnits: Record<PrototypeUnitKind, UnitDefinition> = {
  brawler: { name: "Brawler", movement: 2, range: 1, attack: 5, defence: 12 },
  runner: { name: "Runner", movement: 3, range: 2, attack: 3, defence: 8 },
  gunner: { name: "Gunner", movement: 2, range: 4, attack: 4, defence: 9 },
  enforcer: { name: "Enforcer", movement: 3, range: 3, attack: 6, defence: 18 },
};
const coreUnits = Object.fromEntries(CORE_SET.filter((card): card is CorePlayerCard => card.category === "Player")
  .map((card) => [card.id, { name: card.name, ...card.effect.attributes }])) as Record<CorePlayerId, UnitDefinition>;

export const UNIT_DEFINITIONS = { ...prototypeUnits, ...coreUnits };

export const legacyArena = { width: 8, height: 12 } as const;
export const RULES = {
  width: 7,
  height: 7,
  normalEventMs: 300,
  fastEventMs: 100,
} as const;

export const otherTeam = (player: Player): Player => player === "blue" ? "red" : "blue";
export const teamName = (player: Player) => player === "blue" ? "Cyan" : "Magenta";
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
