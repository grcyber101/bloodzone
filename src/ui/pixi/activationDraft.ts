import { previewActivation, type ActivationDraft } from "../../engine/preview";
import type { Battle } from "../../engine/types";

export function backOneStep(battle: Battle, draft: ActivationDraft | null): ActivationDraft | null {
  if (!draft) return null;
  if (draft.confirmation) return { state: draft.state, movement: draft.movement };
  const activation = draft.state.activation;
  if (activation?.stage !== "attack") return draft;
  return previewActivation(battle, null, { type: "select", unitId: activation.unitId });
}
