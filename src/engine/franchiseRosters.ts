import { isCoreRoster, type CoreCard } from "./coreSet";
import type { franchises } from "./franchises";

type FranchiseId = typeof franchises[number]["id"];

// Provisional G.4B.2 lineups. Stage 3 may revise these independently of the identity register.
export const franchiseRosters = {
  "bad-company": ["core-002", "core-002", "core-004", "core-004", "core-009", "core-003", "core-001", "core-022", "core-021", "core-024"],
  "meat-market": ["core-002", "core-002", "core-001", "core-001", "core-004", "core-004", "core-009", "core-026", "core-022", "core-021"],
  "orion-comets": ["core-001", "core-001", "core-026", "core-026", "core-003", "core-004", "core-012", "core-022", "core-023", "core-024"],
  "public-enemy": ["core-002", "core-001", "core-026", "core-026", "core-003", "core-004", "core-025", "core-025", "core-017", "core-022"],
  "cinder-city-kings": ["core-012", "core-008", "core-001", "core-003", "core-004", "core-010", "core-027", "core-021", "core-022", "core-024"],
  "heavy-industry": ["core-015", "core-006", "core-010", "core-004", "core-002", "core-002", "core-021", "core-021", "core-023", "core-016"],
  "neon-saints": ["core-013", "core-005", "core-003", "core-003", "core-026", "core-001", "core-007", "core-022", "core-023", "core-025"],
  "iron-borough": ["core-014", "core-007", "core-004", "core-004", "core-002", "core-027", "core-010", "core-021", "core-024", "core-028"],
  "dead-air": ["core-013", "core-014", "core-026", "core-003", "core-001", "core-002", "core-025", "core-025", "core-017", "core-022"],
  "vesper-vipers": ["core-011", "core-012", "core-026", "core-026", "core-001", "core-002", "core-003", "core-022", "core-022", "core-023"],
  "the-congregation": ["core-014", "core-015", "core-008", "core-007", "core-027", "core-002", "core-002", "core-021", "core-024", "core-023"],
  "the-last-colony": ["core-011", "core-013", "core-008", "core-003", "core-004", "core-027", "core-002", "core-021", "core-025", "core-024"],
} as const satisfies Record<FranchiseId, readonly CoreCard["id"][]>;

export function matchRoster(id: FranchiseId, random: () => number) {
  const cards = [...franchiseRosters[id]];
  if (!isCoreRoster(cards)) throw new Error("Invalid franchise roster: " + id);
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return Object.freeze(cards);
}
