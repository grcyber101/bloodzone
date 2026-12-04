import { afterEach, describe, expect, it, vi } from "vitest";
import { advanceActivation } from "./activationPlan";
import { hasShield, type AbilityDefinition } from "./abilities";
import { effectiveAttribute, fighterTraits } from "./auras";
import { playAIMatchTurn, playAITurn } from "./ai";
import { createBattle } from "./battle";
import * as definitions from "./cardDefinitions";
import { cardTargets, openingView, previewCard, startTurn } from "./cards";
import { attackTargets, attackVision, canAttack } from "./combat";
import { key, otherTeam } from "./config";
import { resolveEffects } from "./effects";
import { movementPaths, retreatPaths } from "./movement";
import { chargeReady, isAvailable, resolveAction } from "./resolve";
import { applyTemporaryStatus, isEnsnared, isFrozen, type TemporaryStatusKind } from "./statuses";
import type { Battle, Command, Player, Unit } from "./types";

const charge: AbilityDefinition = { kind: "charge", activation: "deployment-turn-attack" };
const momentum: AbilityDefinition = { kind: "momentum", activation: "extra-attack-on-direct-knockout" };
const retreat: AbilityDefinition = { kind: "retreat", activation: "post-attack-move", movement: 2 };
const ensnare: AbilityDefinition = { kind: "ensnare", trigger: "positive-attack" };
const counter: AbilityDefinition = { kind: "counter", trigger: "survived-positive-attack", damage: 2 };
const enrage: AbilityDefinition = { kind: "enrage", condition: "below-maximum-defence", modifier: { type: "attribute", attribute: "attack", amount: 2 } };
const fighter = (id: string, player: Player, x: number, y: number, abilities: AbilityDefinition[] = []): Unit => ({
  id, player, x, y, kind: "runner", movement: 3, attack: 3, range: 4, defence: 8, maxDefence: 8,
  abilities: abilities.map((definition) => ({ definition, origin: "innate" })),
});
const cyan = fighter("blue", "blue", 2, 2);
const magenta = fighter("red", "red", 3, 2);
const otherRed = fighter("other", "red", 3, 4);
const makeBoard = (first: Player, ...units: Unit[]) => startTurn({
  ...createBattle(8, 12, "mechanics"), firstTeam: first, phase: "combat", units, obstacles: [],
}, first, 1);
const select = (unit: Unit) => ({ type: "select", unitId: unit.id }) as const;
const attack = (unit: Unit) => ({ type: "attack", unitId: unit.id }) as const;
const hold = { type: "hold" } as const;
const end = { type: "end-turn" } as const;
const commit = { type: "commit-setup" } as const;
const act = (initial: Battle, ...commands: Command[]) => commands.reduce((state, command) => resolveAction(state, command).state, initial);
const find = (battle: Battle, unit: Unit) => battle.units.find(({ id }) => id === unit.id)!;
const effect = (source: Unit, target: Unit, status: TemporaryStatusKind) => ({
  kind: "effect", source, targetId: target.id, payload: { type: "status", status },
} as const);
const cryo = (battle: Battle, target: Unit) => ({
  type: "play-card", cardId: battle.resources[battle.activeTeam].hand.find(({ definitionId }) => definitionId === "cryo-blast")!.id,
  target: { x: target.x, y: target.y },
} as const);
const statusAftershock = (status: TemporaryStatusKind): AbilityDefinition => ({
  kind: "aftershock", trigger: "knocked-out", targeting: { mode: "automatic", target: "attacker" },
  effect: { type: "status", status },
});

afterEach(() => vi.restoreAllMocks());

describe("temporary status clock", () => {
  it.each(["blue", "red"] as const)("expires opposing-turn and own-turn statuses at the correct boundaries with %s starting", (first) => {
    const firstUnit = first === "blue" ? cyan : magenta;
    const secondUnit = first === "red" ? cyan : magenta;
    const battle = makeBoard(first, cyan, magenta);
    const result = resolveEffects(battle, [
      effect(firstUnit, firstUnit, "freeze"), effect(firstUnit, secondUnit, "freeze"),
    ]);
    expect(find(result.state, firstUnit).statuses).toEqual([{ kind: "freeze", expiresAfter: { team: first, teamTurn: 2 } }]);
    expect(find(result.state, secondUnit).statuses).toEqual([{ kind: "freeze", expiresAfter: { team: otherTeam(first), teamTurn: 1 } }]);
    const second = resolveAction(result.state, end);
    expect(second.events).toEqual([]);
    expect(second.state.teamTurns).toEqual({ blue: 1, red: 1 });
    expect(isAvailable(second.state, secondUnit.id)).toBe(false);

    const backToFirst = resolveAction(second.state, end);
    expect(backToFirst.events[0]).toMatchObject({ status: { kind: "freeze", change: "expired" } });
    expect(isFrozen(find(backToFirst.state, secondUnit))).toBe(false);
    expect(isAvailable(backToFirst.state, firstUnit.id)).toBe(false);
    const thawed = resolveAction(backToFirst.state, end);
    expect(isFrozen(find(thawed.state, firstUnit))).toBe(false);
    expect(isAvailable(act(thawed.state, end), firstUnit.id)).toBe(true);
  });

  it("refreshes without stacking or shortening a later expiry, and keeps Shield and other statuses separate", () => {
    const shielded: Unit = { ...cyan, statuses: [{ kind: "shield" }] };
    let battle = makeBoard("red", shielded, magenta);
    battle = resolveEffects(battle, [effect(magenta, cyan, "freeze")]).state;
    battle = act(battle, end);
    const snare = resolveEffects(battle, [effect(cyan, cyan, "ensnared")]);
    const refreshedFreeze = resolveEffects(battle, [effect(cyan, cyan, "freeze")]);
    expect(find(refreshedFreeze.state, cyan).statuses).toContainEqual({
      kind: "freeze", expiresAfter: { team: "blue", teamTurn: 2 },
    });
    const refreshed = resolveEffects(snare.state, [effect(cyan, cyan, "ensnared")]);
    expect(refreshed.events[0].status).toEqual({ kind: "ensnared", change: "refreshed" });
    expect(find(refreshed.state, cyan).statuses).toEqual([
      { kind: "shield" },
      { kind: "freeze", expiresAfter: { team: "blue", teamTurn: 1 } },
      { kind: "ensnared", expiresAfter: { team: "blue", teamTurn: 2 } },
    ]);
    const thawed = act(refreshed.state, end);
    expect(isFrozen(find(thawed, cyan))).toBe(false);
    expect(isEnsnared(find(thawed, cyan))).toBe(true);
    expect(hasShield(find(thawed, cyan))).toBe(true);
    expect(applyTemporaryStatus(thawed, find(thawed, cyan), "ensnared").unit).toEqual(find(thawed, cyan));
    const extended = { ...find(thawed, cyan), statuses: [{ kind: "ensnared", expiresAfter: { team: "blue", teamTurn: 4 } }] } as const;
    expect(applyTemporaryStatus(thawed, extended, "ensnared").unit).toBe(extended);

    const secondTurn = act(thawed, end);
    expect(effectiveAttribute(secondTurn, find(secondTurn, cyan), "movement")).toBe(1);
    const normal = act(secondTurn, end);
    expect(effectiveAttribute(normal, find(normal, cyan), "movement")).toBe(3);
    expect(hasShield(find(normal, cyan))).toBe(true);
  });

  it.each(["blue", "red"] as const)("keeps opening Rally statuses through their team's first combat turn when %s starts", (first) => {
    const real = definitions.cardDefinition;
    vi.spyOn(definitions, "cardDefinition").mockImplementation((instance) => {
      const card = real(instance);
      if (card.effect.type !== "deploy") return card;
      return { ...card, effect: { ...card.effect, abilities: [{
        kind: "rally", trigger: "played-from-hand", targeting: { mode: "automatic", target: "self" },
        effect: { type: "status", status: "freeze" },
      }] } };
    });
    let state = createBattle(8, 12, "mechanics");
    const b = state.resources.blue.hand[0];
    const r = state.resources.red.hand[0];
    state = act(state, { type: "play-card", cardId: b.id, target: { x: 1, y: 11 } });
    expect(openingView(state, "blue").units[0].statuses).toEqual([{ kind: "freeze", expiresAfter: { team: "blue", teamTurn: 1 } }]);
    expect(openingView(state, "red").units).toEqual([]);
    state = act(state, commit, { type: "play-card", cardId: r.id, target: { x: 1, y: 0 } });
    state = resolveAction(state, commit, () => first).state;
    expect(state.units.every(isFrozen)).toBe(true);
    state = act(state, end);
    expect(isFrozen(state.units.find(({ player }) => player === first)!)).toBe(false);
    expect(isFrozen(state.units.find(({ player }) => player !== first)!)).toBe(true);
    expect(act(state, end).units.some(isFrozen)).toBe(false);
  });
});

describe("Freeze restrictions", () => {
  it("blocks selection, movement, attacks and Charge but leaves the fighter on the grid", () => {
    const deployed = { ...fighter("blue", "blue", 2, 2, [charge, retreat]), readyRound: 2 };
    const other = fighter("b2", "blue", 0, 2);
    const enemy = fighter("red", "red", 4, 2);
    const state = resolveEffects(makeBoard("blue", deployed, other, enemy), [effect(enemy, deployed, "freeze")]).state;
    const frozen = find(state, deployed);
    expect(isAvailable(state, deployed.id)).toBe(false);
    expect(chargeReady(state, frozen)).toBe(false);
    expect(act(state, select(frozen))).toBe(state);
    expect(advanceActivation(state, null, select(frozen))).toBeNull();
    expect(movementPaths(state, frozen).size).toBe(0);
    expect(retreatPaths(state, frozen).size).toBe(0);
    expect(attackTargets(state, frozen)).toEqual([]);
    expect(attackVision(state, frozen)).toEqual([]);
    expect(canAttack(state, other, enemy)).toBe(false);
    expect(movementPaths(state, other).has(key(frozen))).toBe(false);
    const stale: Battle = { ...state, activation: { unitId: frozen.id, stage: "momentum" } };
    expect(act(stale, attack(enemy), { type: "retreat", target: { x: 1, y: 1 } })).toBe(stale);
    expect(act(stale, end).activeTeam).toBe("red");
  });

  it("retains Shield, Enrage, healing, Counter and Aftershock while Frozen", () => {
    const frozenDefender = { ...fighter("red", "red", 3, 2, [counter, enrage, statusAftershock("ensnared")]), statuses: [{ kind: "shield" }] } as const;
    const state = resolveEffects(makeBoard("blue", cyan, frozenDefender), [effect(cyan, frozenDefender, "freeze")]).state;
    const first = resolveAction(act(state, select(cyan), hold), attack(frozenDefender));
    expect(first.events.some(({ damage }) => damage?.absorbed === 3)).toBe(true);
    expect(first.events.some(({ trigger }) => trigger === "counter")).toBe(true);
    const damaged = resolveEffects(first.state, [{ kind: "ability", source: cyan, targetId: frozenDefender.id, amount: 2 }]).state;
    expect(fighterTraits(damaged, find(damaged, frozenDefender)).enraged).toBe(true);
    expect(effectiveAttribute(damaged, find(damaged, frozenDefender), "attack")).toBe(5);
    const healed = resolveEffects(damaged, [{ kind: "effect", source: cyan, targetId: frozenDefender.id, payload: { type: "heal", amount: 1 } }]).state;
    expect(find(healed, frozenDefender).defence).toBe(7);
    expect(isFrozen(find(healed, frozenDefender))).toBe(true);
    const killed = resolveEffects(healed, [{ kind: "ability", source: cyan, targetId: frozenDefender.id, amount: 10 }]);
    expect(killed.events.some(({ trigger }) => trigger === "aftershock")).toBe(true);
    expect(isEnsnared(find(killed.state, cyan))).toBe(true);
  });

  it("ends the activation after a Freeze Aftershock, with the rest of the effect chain resolved first", () => {
    const attacker = fighter("blue", "blue", 2, 2, [momentum, retreat]);
    const victim = { ...fighter("red", "red", 3, 2, [statusAftershock("freeze"), statusAftershock("ensnared")]), defence: 3 };
    const battle = makeBoard("blue", attacker, victim, otherRed);
    const prepared = act(battle, select(attacker), hold);
    const resolved = resolveAction(prepared, attack(victim));
    expect(resolved.state).toMatchObject({ activation: null, completed: [attacker.id] });
    expect(resolved.events.flatMap(({ status }) => status?.kind ?? [])).toEqual(["freeze", "ensnared"]);
    expect(isFrozen(find(resolved.state, attacker))).toBe(true);
    expect(isEnsnared(find(resolved.state, attacker))).toBe(true);
    expect(act(resolved.state, attack(otherRed))).toBe(resolved.state);
    const draft = advanceActivation(battle, advanceActivation(battle, null, select(attacker)), attack(victim));
    expect(draft?.confirmation?.state).toEqual(resolved.state);
    expect(draft?.confirmation?.events).toEqual(resolved.events);
    expect(isFrozen(find(battle, attacker))).toBe(false);
  });
});

describe("Ensnare restrictions", () => {
  it.each([0, 1, 2, 3])("caps MOV %i without affecting Attack or Range", (movement) => {
    const unit = { ...cyan, movement };
    const board = makeBoard("blue", unit, magenta);
    const state = resolveEffects(board, [effect(magenta, cyan, "ensnared")]).state;
    const snared = find(state, cyan);
    expect(effectiveAttribute(state, snared, "movement")).toBe(Math.min(movement, 1));
    expect(effectiveAttribute(state, snared, "attack")).toBe(cyan.attack);
    expect(effectiveAttribute(state, snared, "range")).toBe(cyan.range);
    expect([...movementPaths(state, snared).values()].every((path) => path.length <= Math.min(1, movement))).toBe(true);
    expect(canAttack(state, snared, magenta)).toBe(true);
  });

  it.each([0, 3])("applies Ensnared only on a positive direct hit, including through Shield (power %i)", (power) => {
    const attacker = { ...fighter("blue", "blue", 2, 2, [ensnare]), attack: power };
    const defender: Unit = { ...magenta, statuses: [{ kind: "shield" }] };
    const battle = makeBoard("blue", attacker, defender);
    const result = resolveAction(act(battle, select(attacker), hold), attack(defender));
    expect(isEnsnared(find(result.state, defender))).toBe(power > 0);
    expect(hasShield(find(result.state, defender))).toBe(power === 0);
    const indirect = resolveEffects(battle, [{ kind: "ability", source: attacker, targetId: defender.id, amount: 3 }]);
    expect(isEnsnared(find(indirect.state, defender))).toBe(false);
  });

  it("skips Ensnare when the direct attack knocks out its target", () => {
    const attacker = fighter("blue", "blue", 2, 2, [ensnare]);
    const fragile = { ...magenta, defence: 3 };
    const battle = makeBoard("blue", attacker, fragile, otherRed);
    const result = resolveAction(act(battle, select(attacker), hold), attack(fragile));
    expect(result.events.some(({ status }) => status?.kind === "ensnared")).toBe(false);
    expect(find(result.state, fragile)).toBeUndefined();
  });

  it("retains Charge and Momentum, but reapplies the Retreat cap after an Aftershock and drops an invalidated destination", () => {
    const charged = { ...fighter("blue", "blue", 2, 2, [charge, momentum]), readyRound: 2 };
    const marked = { ...magenta, defence: 3 };
    let battle = resolveEffects(makeBoard("blue", charged, marked, otherRed), [effect(magenta, charged, "ensnared")]).state;
    expect(chargeReady(battle, find(battle, charged))).toBe(true);
    expect(act(battle, select(charged), attack(marked)).activation?.stage).toBe("momentum");
    const runner = fighter("blue", "blue", 2, 2, [retreat]);
    const snareSource = { ...marked, abilities: [{ origin: "innate" as const, definition: statusAftershock("ensnared") }] };
    battle = makeBoard("blue", runner, snareSource, otherRed);
    let draft = advanceActivation(battle, null, select(runner));
    draft = advanceActivation(battle, draft, attack(otherRed));
    draft = advanceActivation(battle, draft, { type: "retreat", target: { x: 0, y: 2 } });
    expect(draft?.confirmation?.state.units[0].x).toBe(0);
    draft = advanceActivation(battle, draft, { type: "edit-attack", index: 0, unitId: snareSource.id });
    expect(draft?.choices?.retreat).toBeUndefined();
    expect(draft?.confirmation).toBeUndefined();
    expect(draft?.state.activation?.stage).toBe("retreat");
    expect(retreatPaths(draft!.state, find(draft!.state, runner)).has("0,2")).toBe(false);
    expect(act(battle, select(runner), hold, attack(snareSource)).activation?.stage).toBe("retreat");
    expect(isEnsnared(find(draft!.state, runner))).toBe(true);
  });
});

describe("Cryo Blast and AI", () => {
  it("replaces Firepower only in the ten-card Mechanics deck and previews a legal hostile combat target", () => {
    const standard = createBattle();
    const setup = createBattle(8, 12, "mechanics");
    for (const team of ["blue", "red"] as const) {
      expect(standard.resources[team].hand.map(({ definitionId }) => definitionId)).toContain("firepower");
      expect(standard.resources[team].hand.map(({ definitionId }) => definitionId)).not.toContain("cryo-blast");
      const deck = setup.resources[team].hand.map(({ definitionId }) => definitionId);
      expect(deck).toHaveLength(10);
      expect(deck).not.toContain("firepower");
      expect(deck.filter((id) => id === "cryo-blast")).toHaveLength(1);
    }
    expect(cardTargets(setup, cryo(setup, magenta).cardId)).toEqual([]);
    expect(act(setup, cryo(setup, magenta))).toBe(setup);
    const battle = makeBoard("blue", cyan, magenta, otherRed);
    expect(cardTargets(battle, cryo(battle, cyan).cardId)).toEqual([{ x: 3, y: 2 }, { x: 3, y: 4 }]);
    expect(act(battle, cryo(battle, cyan))).toBe(battle);
    const first = previewCard(battle, cryo(battle, magenta))!;
    const revisited = previewCard(battle, cryo(battle, otherRed))!;
    expect(isFrozen(find(first.state, magenta))).toBe(true);
    expect(isFrozen(find(revisited.state, magenta))).toBe(false);
    expect(isFrozen(find(battle, magenta))).toBe(false);
    expect(battle.resources.blue.hand).toHaveLength(10);
    const committed = resolveAction(battle, cryo(battle, otherRed));
    expect(committed.state).toEqual(revisited.state);
    expect(committed.state.resources.blue.actions).toBe(battle.resources.blue.actions - 1);
    expect(committed.events.map(({ kind }) => kind)).toEqual(["card", "ability"]);
    expect(act(committed.state, cryo(battle, magenta))).toBe(committed.state);
  });

  it("freezes a threat with the experimental card and skips a redundant freeze or an out-of-reach enemy", () => {
    const ally = { ...cyan, movement: 0 };
    const dangerous = { ...magenta, attack: 6 };
    const distant = { ...otherRed, x: 7, y: 11, movement: 0, range: 1 };
    const battle = makeBoard("blue", ally, dangerous, distant);
    const turn = playAIMatchTurn(battle);
    expect(turn.events.some(({ message }) => message.startsWith("Cryo Blast"))).toBe(true);
    expect(isFrozen(find(turn.state, dangerous))).toBe(true);
    const alreadyFrozen = resolveEffects(battle, [effect(ally, dangerous, "freeze")]).state;
    const preserved = playAIMatchTurn(alreadyFrozen);
    expect(preserved.state.resources.blue.hand.some(({ definitionId }) => definitionId === "cryo-blast")).toBe(true);
    const waiting = act(alreadyFrozen, end);
    const frozenTeam = resolveEffects(waiting, [effect(ally, distant, "freeze")]).state;
    const skipped = playAITurn(frozenTeam);
    expect(skipped.events.every(({ status }) => status?.change === "expired")).toBe(true);
    expect(skipped.state.activeTeam).toBe("blue");
  });
});
