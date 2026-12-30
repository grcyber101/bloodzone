import { coreCardDefinition, type CorePlayerCard, type CorePlayerId } from "../../engine/coreSet";
import type { AbilityDefinition } from "../../engine/abilities";
import type { Attributes } from "../../engine/types";

// Shared between the isolated Arena Lab positions and the headless study.
// A deployed test Player keeps the art, name and cost of its live card.
const candidates: Partial<Record<CorePlayerId, { stats: Partial<Attributes>; ability: AbilityDefinition }>> = {
  "core-003": { stats: { defence: 8 }, ability: { kind: "ensnare", trigger: "positive-attack" } },
  "core-004": { stats: { attack: 4 }, ability: { kind: "counter", trigger: "survived-positive-attack", damage: 2 } },
  "core-026": { stats: { range: 3, defence: 7 }, ability: { kind: "retreat", activation: "post-attack-move", movement: 2 } },
};

export function candidateEffect(id: CorePlayerId, useTrial = true): CorePlayerCard["effect"] {
  const card = coreCardDefinition(id);
  if (card?.category !== "Player") throw Error("Expected a Core Set Player");
  const trial = candidates[id];
  if (!trial || !useTrial) return card.effect;
  return {
    ...card.effect,
    attributes: { ...card.effect.attributes, ...trial.stats },
    abilities: [trial.ability],
  };
}
