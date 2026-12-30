import type { CorePlayerId } from "../../engine/coreSet";

type Crop = Readonly<{ x: number; y: number; size: number; file?: string }>;

// Square battlefield views in source pixels on the approved 780 × 600 paintings.
export const interstellarCrops = {
  "core-002": { x: 167, y: 52, size: 460 },
  "core-003": { x: 85, y: 0, size: 430 },
  "core-005": { x: 365, y: 0, size: 415 },
  "core-006": { x: 230, y: 0, size: 464 },
  "core-007": { x: 280, y: 0, size: 410 },
  "core-008": { x: 205, y: 15, size: 490 },
  "core-009": { x: 125, y: 0, size: 437 },
  "core-012": { x: 89, y: 0, size: 490 },
  "core-013": { x: 48, y: 0, size: 434 },
  "core-014": { x: 113, y: 0, size: 542 },
  "core-015": { x: 245, y: 0, size: 482 },
  "core-026": { x: 288, y: 0, size: 410 },
  "core-027": { x: 147, y: 0, size: 460 },
} as const satisfies Partial<Record<CorePlayerId, Crop>>;

// Retain the four original benchmark paintings at their established addresses.
export const playerCrops: Record<CorePlayerId, Crop> = {
  ...interstellarCrops,
  "core-001": { x: 192, y: 0, size: 474, file: "cards/runner-league.webp" },
  "core-004": { x: 261, y: 0, size: 492, file: "cards/brawler-league.webp" },
  "core-010": { x: 61, y: 0, size: 486, file: "cards/enforcer-league.webp" },
  "core-011": { x: 0, y: 0, size: 576, file: "branding/core-011.webp" },
};

export function playerArtUrl(id: CorePlayerId) {
  const file = playerCrops[id].file ?? "cards/players/" + id + ".webp";
  return import.meta.env.BASE_URL + "assets/" + file;
}
