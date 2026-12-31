import type { CorePlayerId } from "../../engine/coreSet";
import type { Attributes } from "../../engine/types";
import type { CardPresentation } from "../pixi/cardPresentation";

import { profiles } from "../coreProfiles";

// Frozen comparison with the pre-line-up cards at 91d9080.
export const earlier: Partial<Record<CorePlayerId, { cost?: number; stats: Partial<Attributes>; play: string }>> = {
  "core-008": { cost: 3, stats: { attack: 3, range: 3, defence: 14 },
    play: "At three Actions the Captain can open beside Gunner for a five-damage shot. Sniper must wait for reinforcements.", },
  "core-009": { stats: { attack: 4 },
    play: "A wound raises Attack to seven. That drops Spook in one hit, but a healthy Gunner survives on one Defence.", },
  "core-011": { stats: { defence: 6 },
    play: "After Shield breaks, a hit from SHOWTIME leaves VIPER standing on a single point. A clean Sniper shot finishes her.", },
  "core-013": { stats: { defence: 8 },
    play: "Take the long shot. Eight Defence buys a second chance even against a Sniper firing beside the Captain.", },
};

export function studyPrint(card: CardPresentation) {
  if (card.category !== "Player" || !card.attributes || !Object.hasOwn(profiles, card.id)) return card;
  const id = card.id as CorePlayerId;
  const previous = earlier[id];
  return { ...card, name: card.playerClass === "Elite" ? card.name : profiles[id].role, cost: previous?.cost ?? card.cost,
    attributes: { ...card.attributes, ...previous?.stats } };
}
