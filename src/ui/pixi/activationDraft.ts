import { same } from "../../engine/config";
import { previewActivation, type ActivationCommand, type ActivationDraft } from "../../engine/preview";
import type { Battle, Position } from "../../engine/types";

export type EditableDraft = ActivationDraft & { destination?: Position; targetId?: string };

export function advanceActivation(battle: Battle, draft: EditableDraft | null, command: ActivationCommand): EditableDraft | null {
  if (command.type === "select") return draft?.confirmation ? draft : previewActivation(battle, null, command) ?? draft;
  const unitId = draft?.state.activation?.unitId;
  const origin = battle.units.find((unit) => unit.id === unitId);
  if (!draft || !origin) return draft;

  const destination = command.type === "move" ? command.target : draft.destination;
  const moving = destination && !same(destination, origin);
  const selected = previewActivation(battle, null, { type: "select", unitId: origin.id });
  const positioned = previewActivation(battle, selected, moving ? { type: "move", target: destination } : { type: "hold" });
  if (!positioned || positioned === selected) return draft;

  const deselected = command.type === "attack" && command.unitId === draft.targetId;
  const targetId = deselected ? undefined : command.type === "attack" ? command.unitId : draft.targetId;
  const aimed = targetId && previewActivation(battle, positioned, { type: "attack", unitId: targetId });
  if (aimed && aimed.error) return { ...aimed, destination };
  if (aimed && aimed.confirmation) return { ...aimed, destination, targetId };
  if (command.type === "attack" && !deselected) return draft;
  const planned = previewActivation(battle, positioned, { type: "pass" });
  return planned && { ...planned, destination };
}
