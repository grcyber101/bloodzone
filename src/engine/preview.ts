import { attackTargets } from "./combat";
import { resolveAction } from "./resolve";
import type { Battle, Command, Position, Resolution, ResolutionEvent, Unit } from "./types";

export type ActivationCommand = Extract<Command, { type: "select" | "move" | "hold" | "attack" | "pass" | "retreat" }>;

export type ActivationDraft = {
  state: Battle;
  movement: ResolutionEvent[];
  confirmation?: Resolution;
  error?: string;
  events?: ResolutionEvent[];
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

  const events = [...(draft?.events ?? draft?.movement ?? []), ...result.events];
  if (!result.state.activation) {
    const moved = command.type === "move";
    return {
      state: moved ? result.state : current,
      movement: moved ? result.events : draft?.movement ?? [],
      confirmation: { state: result.state, events },
    };
  }
  if (command.type === "attack" || command.type === "pass") {
    return { state: result.state, movement: draft?.movement ?? [], events };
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
