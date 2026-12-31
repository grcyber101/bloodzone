import { describe, expect, it } from "vitest";
import { createBattle } from "./battle";
import { openingView } from "./cards";
import { finishCombat } from "./effects";
import { resolveAction } from "./resolve";
import { isCoreBattleCheckpoint } from "./seriesBattle";
import type { Battle } from "./types";

function deploy(state: Battle, x = 3) {
  return resolveAction(state, {
    type: "play-card", cardId: state.resources[state.activeTeam].hand[0].id,
    target: { x, y: state.activeTeam === "blue" ? state.height - 1 : 0 },
  }).state;
}

const commit = (state: Battle) => resolveAction(state, { type: "commit-setup" }, () => "blue").state;

describe.each([[7, 7], [8, 12]])("pre-rebalance %i × %i checkpoints", (width, height) => {
  it.each([
    { id: "core-008", attack: 3, range: 3, defence: 14 },
    { id: "core-009", attack: 4, range: 1, defence: 16 },
    { id: "core-011", attack: 3, range: 2, defence: 6 },
    { id: "core-013", attack: 7, range: 6, defence: 8 },
  ])("loads the prior print of $id without healing or reprinting deployed Players", ({id, ...prior}) => {
    const core = { blue: [id, ...Array<string>(9).fill("core-001")], red: Array<string>(10).fill("core-001") };
    const opening = deploy(createBattle(width, height, { core }));
    const restored = JSON.parse(JSON.stringify(opening));
    expect(isCoreBattleCheckpoint(core, restored)).toBe(true);
    if (id === "core-008") expect(openingView(restored, "blue").resources.blue.actions).toBe(3);
    const battle = commit(deploy(commit(restored)));
    const saved = JSON.parse(JSON.stringify({
      ...battle, units: battle.units.map(unit => unit.kind === id ? { ...unit, ...prior,
        maxDefence: prior.defence, defence: prior.defence - 2 } : unit),
    }));
    expect(isCoreBattleCheckpoint(core, saved)).toBe(true);
    const next = deploy(saved, 2);
    expect(isCoreBattleCheckpoint(core, next, saved)).toBe(true);
    const old = next.units.find(unit => unit.kind === id);
    expect(old).toEqual(saved.units.find((unit: { kind: string }) => unit.kind === id));
    expect(old).toMatchObject({ ...prior, defence: prior.defence - 2, maxDefence: prior.defence });
  });

  it.each([
    { id: "core-003", attack: 4, movement: 2, range: 4, defence: 9, ability: "ensnare" },
    { id: "core-004", attack: 5, movement: 3, range: 1, defence: 12, ability: "counter" },
    { id: "core-026", attack: 3, movement: 4, range: 4, defence: 8, ability: "retreat" },
  ])("preserves deployed $id while resolving unplayed copies against the catalogue", ({ id, ability, ...prior }) => {
    const core = { blue: Array<string>(10).fill(id), red: Array<string>(10).fill("core-001") };
    const opening = deploy(createBattle(width, height, { core }));
    expect(isCoreBattleCheckpoint(core, JSON.parse(JSON.stringify(opening)))).toBe(true);
    const current = openingView(opening, "blue").units[0];
    expect(current.abilities).toMatchObject([{ origin: "innate", definition: { kind: ability } }]);

    // Older combat saves carry the original stats, damage and innate list on the deployed instance.
    const battle = commit(deploy(commit(opening)));
    const original = { ...current, ...prior, maxDefence: prior.defence, defence: prior.defence - 1, abilities: [] };
    const saved = JSON.parse(JSON.stringify({
      ...battle, units: battle.units.map(unit => unit.id === original.id ? original : unit),
    }));
    expect(isCoreBattleCheckpoint(core, saved)).toBe(true);
    const resumed = deploy(saved, 2);
    expect(isCoreBattleCheckpoint(core, resumed, saved)).toBe(true);
    expect(resumed.units.find(unit => unit.id === original.id)).toEqual(original);
    expect(resumed.units.find(unit => unit.kind === id && unit.id !== original.id)).toMatchObject({
      attack: current.attack, movement: current.movement, range: current.range,
      defence: current.defence, maxDefence: current.maxDefence, abilities: current.abilities,
    });
    const terminal = finishCombat({ ...resumed, units: resumed.units.filter(unit => unit.player === "blue") });
    expect(isCoreBattleCheckpoint(core, terminal, resumed)).toBe(true);
    expect(isCoreBattleCheckpoint(core, { ...terminal, winner: "red" }, resumed)).toBe(false);
  });
});
