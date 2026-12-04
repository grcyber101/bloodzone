import { attackTargets } from "./combat";
import { resolveAction } from "./resolve";
import type { Battle, Command, Position, Resolution, ResolutionEvent, Unit } from "./types";

export type ActivationCommand = Extract<Command, { type: "select" | "move" | "hold" | "attack" | "pass" }>;

export type ActivationDraft = {
  state: Battle;
  movement: ResolutionEvent[];
  confirmation?: Resolution;
  error?: string;
};

export function previewActivation(
  battle: Battle,
  draft: ActivationDraft | null,
  command: ActivationCommand,
): ActivationDraft | null {
  if (draft?.confirmation) return draft;
  const current = draft?.state ?? battle;
  const result = resolveAction(current, command);
  if (result.error && draft) return { ...draft, error: result.error, confirmation: undefined };
  if (result.state === current) return draft;

  if (command.type === "attack" || command.type === "pass") {
    return {
      state: current,
      movement: draft?.movement ?? [],
      confirmation: { state: result.state, events: [...(draft?.movement ?? []), ...result.events] },
    };
  }
  return { state: result.state, movement: result.events };
}

export function targetsAfterMove(
  battle: Battle,
  unit: Unit,
  paths: Iterable<Position[]>,
): Set<string> {
  const targets = new Set<string>();
  for (const path of paths) {
    const destination = path.at(-1);
    if (!destination) continue;
    for (const target of attackTargets(battle, { ...unit, ...destination }))
      targets.add(target.id);
  }
  return targets;
}
