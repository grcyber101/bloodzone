import { createBattle } from "./battle";
import { RULES } from "./config";

export const arenaPresets = {
  "8x12": { width: RULES.width, height: RULES.height },
  "7x10": { width: 7, height: 10 },
  "6x9": { width: 6, height: 9 },
  "7x7": { width: 7, height: 7 },
  "5x7": { width: 5, height: 7 },
} as const;
export type ArenaPreset = keyof typeof arenaPresets;
export const defaultArenaPreset: ArenaPreset = "8x12";

export function isArenaPreset(value: string): value is ArenaPreset {
  return Object.hasOwn(arenaPresets, value);
}

/** Match Lab only. Production matches and save recovery keep their existing factory. */
export function createLabBattle(preset: ArenaPreset, deck: Parameters<typeof createBattle>[2]) {
  const { width, height } = arenaPresets[preset];
  const battle = createBattle(width, height, deck);
  if (preset === defaultArenaPreset) return battle;
  const upper = { x: 1, y: Math.floor((height - 2) / 2) };
  return { ...battle, obstacles: [upper, { x: width - 1 - upper.x, y: height - 1 - upper.y }] };
}
