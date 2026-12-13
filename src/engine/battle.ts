import { validAbilityDefinition } from "./abilities";
import { createCoreResources, createResources } from "./cardDefinitions";
import { RULES, key, legacyArena, same } from "./config";
import { arenaCardDefinition } from "./coreSet";
import { footprintTiles, inBounds, solidTerrain } from "./terrain";
import type { Battle, Deck, OpeningActionBonus, Player } from "./types";
export { inBounds } from "./terrain";
export function createBattle(
  width: number = RULES.width,
  height: number = RULES.height,
  deck: Deck | { core: Readonly<Record<Player, readonly string[]>> } = "prototype",
  openingActionBonus?: OpeningActionBonus,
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
  if (openingActionBonus && [openingActionBonus.first, openingActionBonus.second].some(
    (bonus) => !Number.isSafeInteger(bonus) || bonus < 0,
  )) throw new RangeError("Opening Action bonuses must be non-negative safe integers.");
  const obstacles =
    width === RULES.width && height === RULES.height ? [{ x: 1, y: 2 }, { x: 5, y: 4 }]
    : width === legacyArena.width && height === legacyArena.height ? [{ x: 2, y: 5 }, { x: 5, y: 6 }]
    : [];
  return {
    phase: "setup",
    resources: typeof deck === "string"
      ? { blue: createResources("blue", deck), red: createResources("red", deck) }
      : { blue: createCoreResources("blue", deck.core.blue), red: createCoreResources("red", deck.core.red) },
    setup: { blue: { plays: [], committed: false }, red: { plays: [], committed: false } },
    width, height, units: [], obstacles,
    turn: 1, teamTurns: { blue: 0, red: 0 }, firstTeam: "blue", activeTeam: "blue",
    ...(openingActionBonus && { openingActionBonus: { ...openingActionBonus } }),
    completed: [], activation: null, winner: null,
  };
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
  const terrainIds = new Set<string>();
  const terrainTiles = new Set(obstacles);
  for (const feature of b.terrain ?? []) {
    const expected = footprintTiles(arenaCardDefinition(feature.definitionId).footprint, feature.anchor);
    if (terrainIds.has(feature.id) || expected.length !== feature.tiles.length ||
        !expected.every((p, i) => same(p, feature.tiles[i]))) throw new Error(`Invalid arena terrain: ${feature.id}`);
    terrainIds.add(feature.id);
    for (const p of feature.tiles) {
      const id = key(p);
      if (!inBounds(b, p) || terrainTiles.has(id)) throw new Error(`Invalid arena terrain tile: ${id}`);
      terrainTiles.add(id);
      if (solidTerrain(feature)) obstacles.add(id);
    }
  }
  for (const u of b.units) {
    if (
      !inBounds(b, u) ||
      obstacles.has(key(u)) ||
      u.defence <= 0 ||
      u.defence > u.maxDefence ||
      ![u.movement, u.range, u.attack, u.defence, u.maxDefence].every(
        (value) => Number.isInteger(value) && value >= 0,
      )
    )
      throw new Error(`Invalid character: ${u.id}`);
    if (occupied.has(key(u)))
      throw new Error(`Multiple characters at ${key(u)}`);
    if (ids.has(u.id)) throw new Error(`Duplicate character ID: ${u.id}`);
    if (u.abilities?.some(({ definition }) => !validAbilityDefinition(definition))) throw new Error(`Invalid ability on ${u.id}`);
    occupied.add(key(u));
    ids.add(u.id);
  }
}
