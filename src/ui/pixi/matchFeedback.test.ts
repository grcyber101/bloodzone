import { describe, expect, it } from "vitest";
import { createBattle } from "../../engine/battle";
import type { Battle, Unit } from "../../engine/types";
import { advanceActivation } from "./activationDraft";
import { attackForecast, canConfirm, fighterAvailability, nextReadyFighter, playbackFrame } from "./matchFeedback";

describe("Pixi match feedback", () => {
  const fighter: Unit = { id: "cyan", player: "blue", kind: "brawler", x: 1, y: 1, movement: 2, range: 1, attack: 5, defence: 12 };
  const opponent: Unit = { ...fighter, id: "magenta", player: "red", x: 2, defence: 5 };
  const battle: Battle = { ...createBattle(), phase: "combat", obstacles: [], units: [fighter, opponent] };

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
