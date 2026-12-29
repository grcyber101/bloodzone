import { fighterTraits } from "../../engine/auras";
import type { Battle, Position, ResolutionEvent } from "../../engine/types";

export type CombatEffect = "restore" | "boost" | "terrain" | "move" | "ranged" | "melee" | "damage" | "knockout" | "deploy" |
  "rally" | "charge" | "aftershock" | "shield" | "shield-break" | "enrage" | "freeze" | "thaw" |
  "inspire" | "fear" | "cover" | "momentum" | "counter" | "retreat" | "ensnare" | "unbind" | "victory" | "draw";

export type CombatCue = {
  kind: CombatEffect;
  at: Position;
  from?: Position;
  unitId?: string;
  value?: number;
  delayed?: boolean;
  quiet?: boolean;
  recoil?: number;
  points?: readonly Position[];
};

function auraEdges(board: Battle, unit: Battle["units"][number]) {
  const traits = fighterTraits(board, unit);
  const { positive, negative, inspireSources, fearSources } = traits.breakdown;
  const grant = traits.abilities.find(({ origin }) => origin === "aura")?.sourceId;
  const suppress = traits.suppressedAbilities[0]?.definition.kind;
  return {
    inspire: Object.values(positive).some(Boolean) || grant ? Object.values(inspireSources)[0] ?? board.units.find(({ id }) => id === grant) : undefined,
    fear: Object.values(negative).some(Boolean) || suppress ? Object.values(fearSources)[0] ?? (suppress && traits.suppressed.get(suppress)?.source) : undefined,
    cover: traits.protectedBy,
  };
}

export function combatCues(event: ResolutionEvent, before: Battle, previous?: ResolutionEvent, following: readonly ResolutionEvent[] = []): CombatCue[] {
  const cues: CombatCue[] = [];
  const [action] = event.actions;
  const sameTrigger = (entry?: ResolutionEvent) => entry?.trigger === event.trigger && entry?.actions[0]?.unitId === action?.unitId;
  if (action) {
    const { from, to: at, unitId } = action;
    const push = (kind: CombatEffect, extra?: Partial<CombatCue>) => cues.push({ kind, at, from, unitId, ...extra });
    if (event.kind === "move") push(event.movement ?? "move", {
      quiet: previous?.kind === "move" && previous.movement === event.movement && previous.actions[0]?.unitId === unitId,
    });
    if (event.kind === "shot") {
      if (event.shot?.charge) push("charge", { at: from });
      push(event.shot?.style ?? "ranged");
    }
    if (event.kind === "card") {
      const terrain = event.state.terrain?.find(t => t.id === unitId);
      if (terrain || event.state.obstacles.length > before.obstacles.length) push("terrain", {points:terrain?.tiles ?? [at]});
      else if (event.state.units.some(u=>u.id===unitId) && !before.units.some(u=>u.id===unitId)) push("deploy");
    }
    // Compare resolved attributes, including Rally recipients and legacy boosts.
    if (event.kind === "ability" || event.kind === "card") {
      for (const u of event.state.units) {
        const old = before.units.find(v=>v.id===u.id);
        if (!old) continue;
        if (u.defence>old.defence) push("restore",{at:u,unitId:u.id,value:u.defence-old.defence});
        if (u.attack>old.attack) push("boost",{at:u,unitId:u.id,value:u.attack-old.attack});
      }
    }
    if (event.trigger === "rally") push("rally", { quiet: sameTrigger(previous) });
    if (event.trigger === "aftershock" && !sameTrigger(previous)) {
      const points = [at];
      for (const entry of following) {
        if (!sameTrigger(entry)) break;
        for (const affected of entry.actions) points.push(affected.to);
      }
      push("aftershock", { at: from, points });
    }
    if (event.damage && event.kind === "damage") {
      const { absorbed, actual, targetId } = event.damage;
      if (event.trigger === "counter") push("counter", { unitId: targetId });
      if (absorbed > 0) push("shield-break", { unitId: targetId, value: absorbed });
      else if (actual > 0) push("damage", { unitId: targetId, value: actual, quiet: event.trigger === "counter",
        recoil: previous?.shot?.style === "melee" ? 7 : 4.5 });
      if (event.feedback?.includes("ENRAGE ON")) push("enrage", { unitId: targetId });
    } else if (event.kind === "ability") {
      if (event.feedback === "SHIELD") push("shield", { quiet: event.trigger === "rally" });
      if (event.feedback?.includes("ENRAGE ON")) push("enrage");
    }
  }
  for (const unit of event.knockouts ?? []) {
    // A joint knockout can throw victims in opposite directions.
    const strike = event.actions.find(a => a.to.x === unit.x && a.to.y === unit.y);
    cues.push({ kind: "knockout", at: unit, from: strike?.from, unitId: unit.id });
  }
  for (const { from, to, unitId } of event.openingRallies ?? []) cues.push({ kind: "rally", at: to, from, unitId });
  if (event.status) {
    const expired = event.status.change === "expired";
    const kind = event.status.kind === "freeze" ? expired ? "thaw" : "freeze" : expired ? "unbind" : "ensnare";
    for (const { to } of event.actions) cues.push({ kind, at: to });
  }
  if (event.momentum) cues.push({ kind: "momentum", at: event.momentum, delayed: true });

  // Deaths change the aura board on the joint knockout frame, not on the preceding hit.
  if (["move", "knockout", "card", "ability", "setup"].includes(event.kind)) {
    const current = event.pendingKnockouts?.length
      ? { ...event.state, units: [...event.state.units, ...event.pendingKnockouts] } : event.state;
    for (const unit of event.state.units) {
      const prior = before.units.find(({ id }) => id === unit.id);
      if (!prior && event.kind === "setup") continue;
      const existing = prior && auraEdges(before, prior);
      const gained = auraEdges(current, unit);
      for (const kind of ["inspire", "fear", "cover"] as const) {
        const source = gained[kind];
        if (source && !existing?.[kind]) cues.push({ kind, at: unit, from: source });
      }
      if (prior && !fighterTraits(before, prior).enraged && fighterTraits(current, unit).enraged &&
          !cues.some((cue) => cue.kind === "enrage" && cue.at.x === unit.x && cue.at.y === unit.y)) {
        cues.push({ kind: "enrage", at: unit });
      }
    }
  }
  return cues;
}
