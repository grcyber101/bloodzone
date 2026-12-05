import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { createBattle } from "../../engine/battle";
import type { Unit } from "../../engine/types";
import { FighterInspection } from "./FighterInspection";
import { fighterReadout } from "./fighterReadout";

const runner: Unit = {
  id: "runner", x: 3, y: 3, kind: "runner", player: "blue",
  movement: 3, range: 2, attack: 3, defence: 8, maxDefence: 8,
  abilities: [{ origin: "innate", definition: { kind: "retreat", movement: 2, activation: "post-attack-move" } }],
};

function inspect(unit: Unit, other: Unit[] = [], close?: () => void) {
  const battle = { ...createBattle(), phase: "combat" as const, teamTurns: { blue: 1, red: 0 }, units: [unit, ...other] };
  return renderToStaticMarkup(<FighterInspection readout={fighterReadout(battle, unit)}
    style={{}} selected={false} projected={false} panel={{ current: null }} close={close} />);
}

describe("fighter inspection supplement", () => {
  it("omits the visual supplement when the full card is enough", () => {
    expect(inspect(runner)).toBe("");
    const accessible = inspect(runner, [], () => {});
    expect(accessible).toContain('class="sr-only" aria-label="Abilities on the card"');
    expect(accessible).toContain("Close fighter inspection");
    expect(accessible).not.toContain('aria-label="Battlefield effects"');
    expect(accessible).not.toContain("Max Defence");
  });

  it("lists status, aura source and modifier arithmetic once, with max Defence for damage", () => {
    const damaged: Unit = { ...runner, defence: 5, statuses: [
      { kind: "shield" }, { kind: "freeze", expiresAfter: { team: "blue", teamTurn: 2 } },
    ] };
    const gunner: Unit = { ...runner, id: "gunner", kind: "gunner", x: 4, abilities: [
      { origin: "innate", definition: { kind: "inspire", aura: { type: "attribute", attribute: "attack", amount: 1 } } },
    ] };
    const markup = inspect(damaged, [gunner]);
    expect(markup).toContain("Max Defence 8");
    expect(markup).toContain("Shield active");
    expect(markup).toContain("Frozen");
    expect(markup).toContain("next turn");
    expect(markup.match(/Gunner E4/g)).toHaveLength(1);
    expect(markup).toContain('<b>Attack</b> 3<span title="Inspire +1"> + 1</span> = <b>4</b>');
  });
});
