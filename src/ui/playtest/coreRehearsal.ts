import { advanceActivation } from "../../engine/activationPlan";
import { assertValidBattle, createBattle } from "../../engine/battle";
import type { CorePlayerId } from "../../engine/coreSet";
import type { Player, Unit } from "../../engine/types";
import { candidateEffect } from "./coreCandidates";

export const coreRehearsals = {
  wings: {
    title: "Cover or Inspire?",
    hint: "Move the Sniper one tile left for Cover or right for Inspire. Shoot the Spook in the centre of the back row. Reset to try the other side.",
  },
  pin: {
    title: "Ensnare vs Shield",
    hint: "Shoot D3 with the selected Gunner. Check Shield, Ensnare and Counter before confirming.",
  },
  retreat: {
    title: "Retreat into Cover",
    hint: "Shoot D3 with Spook, then retreat to F6 beside the Bodyguard or choose Stay.",
  },
  snared: {
    title: "Retreat while Ensnared",
    hint: "Shoot D3 again. Spook can reach E6 but cannot make it back to Cover at F6.",
  },
  cover: {
    title: "Cover vs Cryo Blast",
    hint: "The frozen Bodyguard still protects D3. Shoot E3 from D5 or play Cryo Blast on the Sniper at D3.",
  },
  finish: {
    title: "Beat Counter",
    hint: "Shoot the wounded Brawler at D3. Compare the Gunner’s Defence with the shielded encounter.",
  },
};
export type CoreRehearsal = keyof typeof coreRehearsals;

// Only deployed Players use trial abilities. No candidate definition enters a deck or a save.
export function coreRehearsal(id: CoreRehearsal, useTrial = true) {
  function fighter(player: Player, id: string, card: CorePlayerId, x: number, y: number): Unit {
    const { kind, attributes, abilities } = candidateEffect(card, useTrial);
    return {
      player, id, x, y, kind, ...attributes, maxDefence: attributes.defence,
      abilities: abilities.map(definition => ({ definition, origin: "innate" })),
    };
  }

  const battle = createBattle();
  battle.phase = "combat";
  battle.teamTurns.blue = 1;
  battle.setup.blue.committed = battle.setup.red.committed = true;
  battle.resources.blue.hand = id === "cover" ? [{ id: "cryo", definitionId: "core-025" }] : [];
  battle.resources.red.hand = [];

  if (id === "wings") {
    battle.units = [
      fighter("blue", "shooter", "core-005", 3, 6),
      fighter("blue", "shelter", "core-007", 1, 6),
      fighter("blue", "captain", "core-008", 5, 6),
      fighter("red", "spook", "core-026", 3, 0),
      fighter("red", "sniper", "core-005", 5, 0),
    ];
  } else {
    const spook = id === "retreat" || id === "snared";
    const shooter = fighter("blue", "shooter", spook ? "core-026" : "core-003", 3, 4);
    if (id === "snared") shooter.statuses = [{ kind: "ensnared", expiresAfter: { team: "blue", teamTurn: 1 } }];
    battle.units = [shooter, fighter("blue", "shelter", "core-007", 6, 6)];
  }
  if (id === "cover") {
    const guard = fighter("red", "guard", "core-007", 4, 2);
    guard.statuses = [{ kind: "freeze", expiresAfter: { team: "red", teamTurn: 1 } }];
    battle.units.push(fighter("red", "sniper", "core-005", 3, 2), guard);
  } else if (id !== "wings") {
    const brawler = fighter("red", "brawler", "core-004", 3, 2);
    if (id === "finish") brawler.defence = 2;
    else brawler.statuses = [{ kind: "shield" }];
    battle.units.push(brawler, fighter("red", "sniper", "core-005", 6, 0));
  }

  assertValidBattle(battle);
  // Keep the hand available immediately when choosing between a shot and Cryo Blast.
  const draft = id === "cover" ? null : advanceActivation(battle, null, { type: "select", unitId: "shooter" });
  return { battle, draft, card: undefined };
}
