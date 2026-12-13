import { createBattle } from "./battle";
import { legacyArena, RULES } from "./config";

export const arenaPresets = {
  "7x7": { width: RULES.width, height: RULES.height },
  "8x12": legacyArena,
  "7x10": { width: 7, height: 10 },
  "6x9": { width: 6, height: 9 },
  "5x7": { width: 5, height: 7 },
} as const;
export type ArenaPreset = keyof typeof arenaPresets;
export const defaultArenaPreset: ArenaPreset = "7x7";

export function isArenaPreset(value: string): value is ArenaPreset {
  return Object.hasOwn(arenaPresets, value);
}

/** Match Lab only. Production matches and save recovery keep their existing factory. */
export function createLabBattle(preset: ArenaPreset, deck: Parameters<typeof createBattle>[2]) {
  const { width, height } = arenaPresets[preset];
  const battle = createBattle(width, height, deck);
  if (battle.obstacles.length) return battle;
  const upper = { x: 1, y: Math.floor((height - 2) / 2) };
  return { ...battle, obstacles: [upper, { x: width - 1 - upper.x, y: height - 1 - upper.y }] };
}
