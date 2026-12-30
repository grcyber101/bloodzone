import { describe, expect, it } from "vitest";
import { advanceActivation } from "../../engine/activationPlan";
import { playAIMatchTurn } from "../../engine/ai";
import { fighterTraits } from "../../engine/auras";
import { assertValidBattle } from "../../engine/battle";
import { cardTargets } from "../../engine/cards";
import { attackTargets } from "../../engine/combat";
import { CORE_SET } from "../../engine/coreSet";
import { resolveAction } from "../../engine/resolve";
import { isEnsnared, isFrozen } from "../../engine/statuses";
import type { Battle } from "../../engine/types";
import { predictions } from "../pixi/intelligence";
import { coreRehearsal, coreRehearsals, type CoreRehearsal } from "./coreRehearsal";

const unit = (battle: Battle, id: string) => battle.units.find(u => u.id === id)!;
const shot = { type: "attack", unitId: "brawler" } as const;
const f6 = { x: 5, y: 5 };

describe("Core Set rehearsals", () => {
  it("puts protection and a lethal shot one step apart, and lets the live Spook survive either", () => {
    for (const trial of [true, false]) {
      const { battle, draft } = coreRehearsal("wings", trial);
      for (const x of [2, 4]) {
        const move = advanceActivation(battle, draft, { type: "move", target: { x, y: 6 } });
        const attack = advanceActivation(battle, move, { type: "attack", unitId: "spook" });
        const next = attack!.confirmation!.state;
        const shooter = fighterTraits(next, unit(next,"shooter"));
        expect(shooter.protectedBy?.id).toBe(x === 2 ? "shelter" : undefined);
        expect(shooter.attributes.attack).toBe(x === 2 ? 6 : 7);
        expect(next.units.find(u => u.id === "spook")?.defence).toBe(trial ? (x === 2 ? 1 : undefined) : (x === 2 ? 2 : 1));
        expect(attackTargets(next, unit(next, "sniper")).some(u => u.id === "shooter")).toBe(x === 4);
      }
    }
  });

  it("can replay the same shot with the real live cards, without adding trial rules", () => {
    for (const id of ["pin", "retreat"] as const) {
      const {battle, draft} = coreRehearsal(id, false);
      const trial = coreRehearsal(id);
      const layout = (b:Battle) => b.units.map(({kind,x,y,statuses})=>({kind,x,y,statuses}));
      expect(layout(battle)).toEqual(layout(trial.battle));
      const next = advanceActivation(battle, draft, shot)!.confirmation!.state;
      expect(unit(next,"shooter").defence).toBe(id==="pin"?9:8);
      expect(unit(next,"brawler").attack).toBe(5);
      expect(isEnsnared(unit(next,"brawler"))).toBe(false);
    }
  });

  it("resets the positions without changing live definitions or sharing battle state", () => {
    const catalogue = structuredClone(CORE_SET);
    for (const key of Object.keys(coreRehearsals) as CoreRehearsal[]) {
      const original = coreRehearsal(key);
      const replay = coreRehearsal(key);
      expect(replay).toEqual(original);
      expect(replay.battle.units[0]).not.toBe(original.battle.units[0]);
      expect(replay.battle.activation).toBeNull();
    }
    expect(CORE_SET).toEqual(catalogue);
  });

  it("previews Shield consumption, Ensnare and Counter, then releases the pin after the AI turn", () => {
    const { battle, draft } = coreRehearsal("pin");
    const original = structuredClone(battle);
    const next = advanceActivation(battle, draft, shot)!.confirmation!.state;
    const preview = predictions(battle, next);
    expect(preview.get("brawler")).toMatchObject({ defence: 12, conditions: [
      { kind: "shield", change: "remove" }, { kind: "ensnared", change: "add" },
    ] });
    expect(preview.get("shooter")?.defence).toBe(6);
    expect(battle).toEqual(original);
    const enemy = resolveAction(next, { type: "end-turn" }).state;
    expect(isEnsnared(unit(enemy, "brawler"))).toBe(true);
    const reply = playAIMatchTurn(enemy);
    expect(reply.error).toBeUndefined();
    expect(reply.state.activeTeam).toBe("blue");
    expect(isEnsnared(unit(reply.state, "brawler"))).toBe(false);
    assertValidBattle(reply.state);
  });

  it("allows Retreat into Cover or Stay after a shielded hit, but limits Ensnared Spook to one tile", () => {
    for (const id of ["retreat", "snared"] as const) {
      const { battle, draft } = coreRehearsal(id);
      const pending = advanceActivation(battle, draft, shot)!;
      expect(pending.state.activation?.stage).toBe("retreat");
      expect(pending.confirmation).toBeUndefined();
      const stay = advanceActivation(battle, pending, { type: "pass" })!.confirmation!.state;
      expect(unit(stay, "shooter")).toMatchObject({ x: 3, y: 4, defence: 5 });
      const back = advanceActivation(battle, pending, { type: "retreat", target: f6 });
      if (id === "snared") expect(back).toBe(pending);
      const chosen = id === "retreat" ? back : advanceActivation(battle, pending, { type: "retreat", target: { x: 4, y: 5 } });
      const result = chosen!.confirmation!.state;
      expect(fighterTraits(result, unit(result, "shooter")).protectedBy?.id).toBe(id === "retreat" ? "shelter" : undefined);
      expect(unit(battle, "shooter")).toMatchObject({ x: 3, y: 4, defence: 7 });
    }
  });

  it("leaves a frozen guard targetable while Cryo Blast bypasses Cover", () => {
    const { battle, draft } = coreRehearsal("cover");
    expect(draft).toBeNull();
    expect(isFrozen(unit(battle, "guard"))).toBe(true);
    expect(attackTargets(battle, unit(battle, "shooter")).map(u => u.id)).toEqual(["guard"]);
    const target = { x: 3, y: 2 };
    expect(cardTargets(battle, "cryo")).toContainEqual(target);
    const next = resolveAction(battle, { type: "play-card", cardId: "cryo", target }).state;
    expect(isFrozen(unit(next, "sniper"))).toBe(true);
    expect(next.resources.blue.hand).toHaveLength(0);
    expect(battle.resources.blue.hand).toHaveLength(1);
  });

  it("avoids Counter on a knockout and keeps the battle playable", () => {
    const { battle, draft } = coreRehearsal("finish");
    const next = advanceActivation(battle, draft, shot)!.confirmation!.state;
    expect(unit(next, "brawler")).toBeUndefined();
    expect(unit(next, "shooter").defence).toBe(8);
    expect(next.winner).toBeNull();
  });
});
