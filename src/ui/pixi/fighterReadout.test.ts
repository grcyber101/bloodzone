import { describe, expect, it } from "vitest";
import type { AbilityDefinition } from "../../engine/abilities";
import { advanceActivation } from "../../engine/activationPlan";
import { createBattle } from "../../engine/battle";
import { planCard } from "../../engine/cards";
import type { Battle, Player, Unit } from "../../engine/types";
import { battlefieldEffects, cardSize, cardTreatment, deployedPresentation, handPresentation, statOrder } from "./cardPresentation";
import { fighterReadout } from "./fighterReadout";
import { cardFace, cardHandScale, cardPreviewSize } from "./layout";
import { playbackFrame } from "./matchFeedback";
import { mechanicIcons } from "./mechanicIcons";

const enrage: AbilityDefinition = {
  kind: "enrage", condition: "below-maximum-defence", modifier: { type: "attribute", attribute: "attack", amount: 2 },
};
const shield: AbilityDefinition = { kind: "shield", status: "shield" };
const cover: AbilityDefinition = { kind: "cover", aura: "protect-adjacent-allies-from-direct-attacks" };
const counter: AbilityDefinition = { kind: "counter", trigger: "survived-positive-attack", damage: 2 };

const fighter = (id: string, player: Player, x: number, y: number, ...abilities: AbilityDefinition[]): Unit => ({
  id, player, x, y, kind: "brawler", movement: 3, range: 2, attack: 5, defence: 12, maxDefence: 12,
  abilities: abilities.map((definition) => ({ definition, origin: "innate" })),
});
const arena = (...units: Unit[]): Battle => ({
  ...createBattle(8, 12), phase: "combat", activeTeam: "blue", teamTurns: { blue: 1, red: 0 }, units, obstacles: [],
});

describe("fighter readouts", () => {
  it("explains authoritative modifiers and distinguishes effective Attack from permanent Attack and Defence", () => {
    const blue = { ...fighter("a", "blue", 3, 3, enrage), defence: 11, maxDefence: 16 };
    const supporter = fighter("b", "blue", 3, 2, { kind: "inspire", aura: { type: "attribute", attribute: "attack", amount: 1 } });
    const red = fighter("c", "red", 3, 4, { kind: "fear", aura: { type: "attribute", attribute: "attack", amount: -1 } });
    const readout = fighterReadout(arena(blue, supporter, red), blue);
    expect(readout).toMatchObject({ attack: 7, attackChange: 1, defence: 11, maxDefence: 16 });
    expect(readout.attributes.find(({ field }) => field === "attack")).toMatchObject({
      permanent: 5, value: 7, modifiers: [
        { text: "Enrage +2" }, { text: "Inspire +1", source: "Brawler D3" }, { text: "Fear −1", source: "Brawler D5" },
      ],
    });
    expect(fighterReadout(arena(blue, red), { ...blue, defence: 16 })).toMatchObject({ attack: 4, attackChange: -1 });
    expect(readout.abilities).toContainEqual(expect.objectContaining({ kind: "enrage", status: "Active" }));
  });

  it("distinguishes temporary effects, including expiry, from inactive abilities and consumed Shield", () => {
    const blue: Unit = { ...fighter("a", "blue", 3, 3, shield, enrage), statuses: [
      { kind: "freeze", expiresAfter: { team: "blue", teamTurn: 1 } },
      { kind: "ensnared", expiresAfter: { team: "blue", teamTurn: 2 } },
    ] };
    const readout = fighterReadout(arena(blue), blue);
    expect(readout.availability).toBe("Frozen");
    expect(readout.attributes[0]).toMatchObject({ field: "movement", value: 1, modifiers: [{ text: "Ensnared −2" }] });
    expect(readout.effects).toEqual([
      expect.objectContaining({ kind: "freeze", detail: expect.stringContaining("After this Cyan turn") }),
      expect.objectContaining({ kind: "ensnare", detail: expect.stringContaining("After Cyan's next turn") }),
    ]);
    expect(battlefieldEffects(readout)).toMatchObject({ shield: false, freeze: true, ensnare: true, enrage: false });
    expect(readout.abilities).toContainEqual(expect.objectContaining({ kind: "shield", status: "No active Shield" }));
    expect(readout.abilities).toContainEqual(expect.objectContaining({ kind: "enrage", status: "Inactive" }));
  });

  it("identifies sources for protection, grants and suppression", () => {
    const blue = fighter("a", "blue", 3, 3, counter);
    const support = fighter("b", "blue", 3, 2, cover, {
      kind: "inspire", aura: { type: "grant", ability: { kind: "retreat", movement: 2, activation: "post-attack-move" } },
    });
    const red = fighter("c", "red", 3, 4, { kind: "fear", aura: { type: "suppress", ability: "counter" } });
    const readout = fighterReadout(arena(blue, support, red), blue);
    expect(readout.abilities).toContainEqual(expect.objectContaining({ name: "Retreat 2", origin: "Aura-granted", source: "Brawler D3" }));
    expect(readout.abilities).toContainEqual(expect.objectContaining({ kind: "counter", status: "Suppressed by Brawler D5", origin: "Innate" }));
    expect(readout.effects).toContainEqual(expect.objectContaining({ name: "Protected by Cover", sourceId: "b" }));
    expect(readout.effects).toContainEqual(expect.objectContaining({ name: "Fear suppresses Counter", sourceId: "c" }));
  });

  it("shows a projected aura change after movement while retaining the committed Attack until the move frame", () => {
    const blue = fighter("a", "blue", 1, 3);
    const ally = fighter("b", "blue", 4, 2, { kind: "inspire", aura: { type: "attribute", attribute: "attack", amount: 1 } });
    const red = fighter("c", "red", 5, 3);
    const state = arena(blue, ally, red);
    const active = advanceActivation(state, null, { type: "select", unitId: blue.id });
    const moved = advanceActivation(state, active, { type: "move", target: { x: 4, y: 3 } })!;
    const frame = playbackFrame(moved.movement, moved.movement.length - 1)!;
    expect(fighterReadout(state, blue).attack).toBe(5);
    expect(fighterReadout(moved.state, moved.state.units[0]).attack).toBe(6);
    expect(fighterReadout(frame, frame.units[0]).attack).toBe(6);
  });

  it("reads deployed auras and modified attributes from the card proposal without changing the board", () => {
    const ally = fighter("a", "blue", 3, 10);
    const enemy = fighter("b", "red", 0, 0);
    const state = { ...arena(ally, enemy), resources: createBattle(8, 12, "mechanics").resources };
    const card = state.resources.blue.hand.find(({ definitionId }) => definitionId === "gunner")!;
    const preview = planCard(state, { cardId: card.id, target: { x: 3, y: 11 } })!;
    expect(preview.ready).toBe(true);
    expect(fighterReadout(preview.state, preview.unit!).abilities).toContainEqual(expect.objectContaining({ kind: "inspire" }));
    expect(battlefieldEffects(fighterReadout(preview.state, preview.unit!)).inspire).toBe(false);
    expect(battlefieldEffects(fighterReadout(preview.state, ally)).inspire).toBe(true);
    expect(fighterReadout(preview.state, ally).attack).toBe(6);
    expect(fighterReadout(state, ally).attack).toBe(5);
  });

  it("updates Defence, Enrage and Shield at the damage frames which change them", () => {
    const blue = fighter("a", "blue", 3, 3, enrage);
    const red = { ...fighter("b", "red", 4, 3, shield, counter), statuses: [{ kind: "shield" } as const] };
    const state = arena(blue, red);
    const active = advanceActivation(state, null, { type: "select", unitId: blue.id });
    const attack = advanceActivation(state, active, { type: "attack", unitId: red.id });
    const events = attack!.confirmation!.events;
    const at = (i: number, id: string) => {
      const frame = playbackFrame(events, i)!;
      return fighterReadout(frame, frame.units.find((unit) => unit.id === id)!);
    };
    expect(at(0, red.id).effects).toContainEqual(expect.objectContaining({ name: "Shield active" }));
    const shieldHit = events.findIndex((event) => !!event.damage?.absorbed);
    expect(at(shieldHit, red.id)).toMatchObject({ defence: 12, effects: [] });
    expect(at(shieldHit, blue.id)).toMatchObject({ defence: 12, attack: 5 });
    const retaliation = events.findIndex((event) => event.damage?.targetBefore.id === blue.id);
    expect(at(retaliation, blue.id)).toMatchObject({ defence: 10, attack: 7 });
  });

  it("composes active effects without displaying intrinsically possessed abilities", () => {
    const blue = { ...fighter("a", "blue", 3, 3, shield, enrage, counter), defence: 11, statuses: [{ kind: "shield" } as const] };
    const protector = fighter("cover", "blue", 3, 4, cover);
    const readout = fighterReadout(arena(blue, protector), blue);
    expect(battlefieldEffects(readout, ["freeze"])).toMatchObject({
      shield: true, freeze: false, previewFreeze: true, cover: true, enrage: true,
    });
    expect(battlefieldEffects(fighterReadout(arena(blue, protector), protector)).cover).toBe(false);
    expect(Object.values(mechanicIcons)).toHaveLength(13);
  });

  it("shares the full-card proportions and art identity across hand and deployed inspections", () => {
    const inHand = handPresentation({ id: "test", definitionId: "gunner", deck: "mechanics" }, "red");
    const deployed = { ...fighter("deployed", "red", 2, 4, enrage), kind: "gunner", defence: 7 } as const;
    const inspected = deployedPresentation(deployed, fighterReadout(arena(deployed), deployed));
    expect(cardFace.width / cardFace.height).toBeCloseTo(cardPreviewSize.width / cardPreviewSize.height);
    expect(statOrder).toEqual(["attack", "movement", "range", "defence"]);
    expect(cardFace.height).toBe(cardSize.height * cardHandScale);
    expect(inHand).toMatchObject({ id: "gunner", cost: 2, team: "red", attributes: { attack: 4, movement: 2, range: 4, defence: 9 } });
    expect(inspected).toMatchObject({ id: inHand.id, cost: inHand.cost, team: inHand.team, attributes: { attack: 7, defence: 7 } });
    expect(handPresentation({ id: "other", definitionId: "cryo-blast" }, "blue").attributes).toBeUndefined();
  });
});
it.each([
  ["core-001", "standard", true],
  ["core-011", "elite", true],
  ["core-028", "arena", false],
  ["core-025", "special", false],
] as const)("assigns %s its printed treatment and appropriate crests", (id, treatment, hasAttributes) => {
  const presented = handPresentation({ id: "card", definitionId: id }, "blue");
  expect(cardTreatment(presented)).toBe(treatment);
  expect(Boolean(presented.attributes)).toBe(hasAttributes);
  expect(cardTreatment(handPresentation({ id: "card", definitionId: id }, "red"))).toBe(treatment);
});
