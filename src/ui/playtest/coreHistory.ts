import { coreCardDefinition, type CorePlayerCard, type CorePlayerId } from "../../engine/coreSet";
import type { Attributes } from "../../engine/types";

// Pre-release comparison for the Arena Lab and headless trials only.
const previous: Partial<Record<CorePlayerId, Partial<Attributes>>> = {
  "core-003": { defence: 9 },
  "core-004": { attack: 5 },
  "core-026": { range: 4, defence: 8 },
};

export function rehearsalEffect(id: CorePlayerId, live = true): CorePlayerCard["effect"] {
  const card = coreCardDefinition(id);
  if (card?.category !== "Player") throw Error("Expected a Core Set Player");
  if (live || !previous[id]) return card.effect;
  return {
    ...card.effect,
    attributes: { ...card.effect.attributes, ...previous[id] },
    abilities: [],
  };
}
