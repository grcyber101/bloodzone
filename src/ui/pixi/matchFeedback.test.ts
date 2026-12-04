import { describe, expect, it, vi } from "vitest";
import { createBattle } from "../../engine/battle";
import { resolveAction } from "../../engine/resolve";
import type { Battle, Unit } from "../../engine/types";
import { advanceActivation } from "../../engine/activationPlan";
import { abilityForecast, attackForecast, canConfirm, cancelVibration, fighterAvailability, knockoutVictimIds, nextReadyFighter, playbackFrame, temporaryStatusDetails, vibrate } from "./matchFeedback";

describe("Pixi match feedback", () => {
  const fighter: Unit = { id: "cyan", player: "blue", kind: "brawler", x: 1, y: 1, movement: 2, range: 1, attack: 5, defence: 12, maxDefence: 12 };
  const opponent: Unit = { ...fighter, id: "magenta", player: "red", x: 2, defence: 5 };
  const battle: Battle = { ...createBattle(), phase: "combat", obstacles: [], units: [fighter, opponent] };

  it("cycles past Frozen fighters and describes independent status expiry and restrictions", () => {
    const frozen: Unit = { ...fighter, statuses: [
      { kind: "freeze", expiresAfter: { team: "blue", teamTurn: 1 } },
      { kind: "ensnared", expiresAfter: { team: "blue", teamTurn: 2 } },
    ] };
    const ready = { ...fighter, id: "ready", x: 0 };
    const state = { ...battle, teamTurns: { blue: 1, red: 0 }, units: [frozen, ready, opponent] };
    expect(nextReadyFighter(state, null, false)?.id).toBe(ready.id);
    expect(fighterAvailability(state, frozen)).toBe("Frozen");
    expect(temporaryStatusDetails(state, frozen)).toEqual([
      "Frozen · No movement or attacks. After this Cyan turn.",
      "Ensnared · Move and Retreat max 1. After Cyan's next turn.",
    ]);
  });

  it("permits each confirmation once and respects the interaction lock", () => {
    const plan = {};
    expect(canConfirm(plan, undefined, false)).toBe(true);
    expect(canConfirm(plan, plan, false)).toBe(false);
    expect(canConfirm({}, plan, false)).toBe(true);
    expect(canConfirm({}, plan, true)).toBe(false);
    expect(canConfirm(null, plan, false)).toBe(false);
  });

  it.each([[5, 0, true], [9, 4, false]] as const)("reads the engine's forecast for %i Defence", (defence, remaining, knockout) => {
    const field = { ...battle, units: [fighter, { ...opponent, defence }] };
    const active = advanceActivation(field, null, { type: "select", unitId: fighter.id });
    const plan = advanceActivation(field, active, { type: "attack", unitId: opponent.id });
    const events = plan!.confirmation!.events;
    expect(attackForecast(plan, events[0].actions[0])).toEqual({ current: defence, remaining, knockout });
    expect(field.units[1].defence).toBe(defence);
    expect(playbackFrame(events, 0)?.units.length).toBe(2);
    expect(playbackFrame(events, 1)?.units[1].defence).toBe(remaining);
    expect(playbackFrame(events, 1)?.units.length).toBe(2);
    if (knockout) expect(playbackFrame(events, 2)?.units).toEqual([fighter]);
  });

  it("identifies the fighter removed at the knockout destination even though the action names the attacker", () => {
    const active = advanceActivation(battle, null, { type: "select", unitId: fighter.id });
    const plan = advanceActivation(battle, active, { type: "attack", unitId: opponent.id });
    const events = plan!.confirmation!.events;
    const damageFrame = playbackFrame(events, 1)!;
    const knockout = events[2];
    expect(knockout.actions[0].unitId).toBe(fighter.id);
    expect(knockoutVictimIds(events[1], damageFrame.units)).toEqual([]);
    expect(knockoutVictimIds(knockout, damageFrame.units)).toEqual([opponent.id]);
    expect(knockoutVictimIds(knockout, [fighter])).toEqual([]);
    expect(damageFrame.units.map((unit) => unit.id)).toEqual([fighter.id, opponent.id]);
    expect(damageFrame.winner).toBeNull();
    expect(playbackFrame(events, 2)?.units.map((unit) => unit.id)).toEqual([fighter.id]);
    expect(playbackFrame(events, 2)?.winner).toBe("blue");
  });

  it("keeps all victims on the scoreboard until their shared knockout frame and forecasts the draw", () => {
    const gunner: Unit = { ...opponent, abilities: [{ origin: "innate", definition: {
      kind: "aftershock", trigger: "knocked-out", targeting: { mode: "automatic", eligible: "enemy", condition: "adjacent", all: true },
      effect: { type: "damage", amount: 3 },
    } }] };
    const cyan = { ...fighter, defence: 3 };
    const second = { ...cyan, id: "cyan-2", x: 3 };
    const state: Battle = { ...battle, units: [cyan, gunner, second], activation: { unitId: cyan.id, stage: "attack" } };
    const result = resolveAction(state, { type: "attack", unitId: gunner.id });
    const { events } = result;
    const shared = events.findIndex(({ knockouts }) => knockouts?.length === 2);
    const before = playbackFrame(events, shared - 1)!;
    expect(before.units.map(({ id }) => id)).toEqual([cyan.id, second.id]);
    expect(knockoutVictimIds(events[shared], before.units)).toEqual([cyan.id, second.id]);
    expect(playbackFrame(events, shared)?.units).toEqual([]);
    expect(abilityForecast(result)).toEqual(["AFTERSHOCK · B2 −3 DEF → KO", "AFTERSHOCK · D2 −3 DEF → KO", "MATCH DRAW"]);
  });

  it("stops an active haptic pulse and tolerates unsupported devices", () => {
    const actuator = vi.fn();
    try {
      vi.stubGlobal("navigator", { vibrate: actuator });
      vibrate(true, "knockout");
      cancelVibration();
      vibrate(false, "damage");
      expect(actuator).toHaveBeenCalledTimes(2);
      expect(actuator).toHaveBeenLastCalledWith(0);
      vi.stubGlobal("navigator", {});
      expect(() => cancelVibration()).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("cycles eligible fighters in a stable order and keeps a pending plan intact", () => {
    const spent = { ...fighter, id: "spent", x: 0 };
    const later = { ...fighter, id: "later", x: 4, readyRound: 2 };
    const second = { ...fighter, id: "second", x: 5 };
    const field = { ...battle, units: [spent, fighter, later, opponent, second], completed: [spent.id] };
    const active = advanceActivation(field, null, { type: "select", unitId: fighter.id });
    const plan = advanceActivation(field, active, { type: "hold" });
    expect([fighter, spent, later, opponent].map((unit) => fighterAvailability(field, unit)))
      .toEqual(["Ready", "Spent", "Reinforcing", "Unavailable"]);
    expect(nextReadyFighter(field, null, false)?.id).toBe(fighter.id);
    expect(nextReadyFighter(field, active, false)?.id).toBe(second.id);
    expect(nextReadyFighter(field, advanceActivation(field, null, { type: "select", unitId: second.id }), false)?.id).toBe(fighter.id);
    expect(nextReadyFighter(field, plan, false)).toBeUndefined();
    expect(nextReadyFighter(field, active, true)).toBeUndefined();
    expect(nextReadyFighter({ ...field, completed: [spent.id, fighter.id, second.id] }, null, false)).toBeUndefined();
  });
});
