import { attackTargets } from "../../engine/combat";
import { previewActivation, type ActivationCommand, type ActivationDraft } from "../../engine/preview";
import type { Battle } from "../../engine/types";

export function advanceActivation(battle: Battle, draft: ActivationDraft | null, command: ActivationCommand) {
  if (command.type === "attack" && draft?.state.activation?.stage === "move") {
    const held = previewActivation(battle, draft, { type: "hold" });
    const shot = previewActivation(battle, held, command);
    return shot?.confirmation ? shot : draft;
  }
  const next = previewActivation(battle, draft, command);
  if (!next || next === draft || (command.type !== "move" && command.type !== "hold")) return next;
  const fighter = next.state.units.find((unit) => unit.id === next.state.activation?.unitId);
  if (fighter && attackTargets(next.state, fighter).length === 0) {
    return previewActivation(battle, next, { type: "pass" });
  }
  return next;
}
