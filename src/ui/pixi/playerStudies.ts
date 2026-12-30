import type { CorePlayerId } from "../../engine/coreSet";
import type { CardDefinitionId } from "../../engine/types";

export type PlayerStudy = Readonly<{ id: CorePlayerId; x: number; y: number; size: number }>;

// Provisional artwork only. Square pit crops use source pixels on the 780 × 600 paintings.
export const playerStudies = [
  { id: "core-002", x: 167, y: 52, size: 460 },
  { id: "core-003", x: 85, y: 0, size: 430 },
  { id: "core-005", x: 365, y: 0, size: 415 },
  { id: "core-006", x: 230, y: 0, size: 464 },
  { id: "core-007", x: 280, y: 0, size: 410 },
  { id: "core-008", x: 205, y: 15, size: 490 },
  { id: "core-009", x: 125, y: 0, size: 437 },
  { id: "core-012", x: 89, y: 0, size: 490 },
  { id: "core-013", x: 48, y: 0, size: 434 },
  { id: "core-014", x: 113, y: 0, size: 542 },
  { id: "core-015", x: 245, y: 0, size: 482 },
  { id: "core-026", x: 288, y: 0, size: 410 },
  { id: "core-027", x: 147, y: 0, size: 460 },
] as const satisfies readonly PlayerStudy[];

export function playerStudyEnabled(search: string) {
  const params = new URLSearchParams(search);
  const dev = params.get("dev");
  return dev === "players" ||
    (params.get("cast") === "studio" && (dev === "1" || dev === "arena" || dev === "progression" || dev === "cards"));
}

export function playerStudyFor(kind: CardDefinitionId) {
  const id = kind === "gunner" ? "core-003" : kind;
  return playerStudies.find(study => study.id === id);
}

export function playerStudyUrl(id: CorePlayerId) {
  return `${import.meta.env.BASE_URL}assets/cards/studies/${id}.webp`;
}
