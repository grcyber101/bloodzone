import { coordinate, movementDistance, same } from "./config";
import { fighterTraits } from "./auras";
import { attackTargets } from "./combat";
import { previewActivation, type ActivationCommand, type ActivationDraft } from "./preview";
import { resolveAction } from "./resolve";
import type { Battle, Position, ResolutionEvent } from "./types";

type Choices = {
  destination?: Position;
  targets?: string[];
  finishAttacks?: true;
  retreat?: Position;
  stay?: true;
};

export type PlannedAttack = {
  targetId: string;
  before: Battle;
  events: ResolutionEvent[];
};

export type EditableDraft = ActivationDraft & {
  choices?: Choices;
  attacks?: PlannedAttack[];
  retreatFrom?: Battle;
  retreatMovement?: ResolutionEvent[];
  notice?: string;
};

type EditCommand = ActivationCommand | { type: "edit-attack"; index: number; unitId: string };

function replay(battle: Battle, unitId: string, choices: Choices): EditableDraft | null {
  const selected = previewActivation(battle, null, { type: "select", unitId });
  if (!selected) return null;

  let positioned = selected;
  if (selected.state.activation?.stage === "move") {
    const origin = battle.units.find(({ id }) => id === unitId)!;
    const destination = choices.destination;
    const projected = previewActivation(battle, selected,
      destination && !same(destination, origin) ? { type: "move", target: destination } : { type: "hold" });
    if (!projected || projected === selected) return null;
    if (projected.error) return { ...projected, choices: { destination } };
    positioned = projected;
  }
  const { movement } = positioned;
  let state = positioned.state;
  const events = [...movement];
  const attacks: PlannedAttack[] = [];
  let error: string | undefined;
  let notice: string | undefined;
  for (const targetId of choices.targets ?? []) {
    if (state.activation?.stage !== "attack" && state.activation?.stage !== "momentum") break;
    const result = resolveAction(state, { type: "attack", unitId: targetId });
    if (result.error) {
      error = result.error;
      break;
    }
    if (result.state === state) {
      const attacker = state.units.find(({ id }) => id === unitId);
      const target = state.units.find(({ id }) => id === targetId);
      if (attacker && target) {
        const cover = fighterTraits(state, target).protectedBy;
        const range = fighterTraits(state, attacker).attributes.range;
        const reason = cover ? `covered from ${coordinate(cover)}`
          : movementDistance(attacker, target) > range ? `outside Range ${range}` : "line of sight blocked";
        notice ??= `Shot at ${coordinate(target)} cleared · ${reason}`;
      }
      continue;
    }
    attacks.push({ targetId, before: state, events: result.events });
    state = result.state;
    events.push(...result.events);
  }

  if (!error && (state.activation?.stage === "attack" || (state.activation?.stage === "momentum" && choices.finishAttacks)))
    state = resolveAction(state, { type: "pass" }).state;

  const retreatFrom = state.activation?.stage === "retreat" ? state : undefined;
  let retreatMovement: ResolutionEvent[] | undefined;
  if (retreatFrom && choices.retreat) {
    const result = resolveAction(retreatFrom, { type: "retreat", target: choices.retreat });
    if (result.state !== retreatFrom) {
      state = result.state;
      retreatMovement = result.events;
      events.push(...result.events);
    }
  } else if (retreatFrom && choices.stay) state = resolveAction(retreatFrom, { type: "pass" }).state;

  // Keep the original shot editable for a single-attack review. During a chain,
  // present the actual projected board so removed fighters stop blocking input.
  const display = retreatFrom ?? (state.activation?.stage === "momentum" || attacks.length > 1 ? state : positioned.state);
  return {
    state: display, movement, attacks, retreatFrom, retreatMovement, error, notice,
    choices: {
      destination: choices.destination,
      targets: attacks.map(({ targetId }) => targetId),
      finishAttacks: attacks.length ? choices.finishAttacks : undefined,
      retreat: retreatMovement ? choices.retreat : undefined,
      stay: retreatFrom ? choices.stay : undefined,
    },
    confirmation: !state.activation && !error ? { state, events } : undefined,
  };
}

export function advanceActivation(battle: Battle, draft: EditableDraft | null, command: EditCommand): EditableDraft | null {
  if (command.type === "select") {
    if (draft?.choices) return draft;
    const selected = previewActivation(battle, null, command);
    const unit = selected?.state.units.find(({ id }) => id === command.unitId);
    if (unit && selected?.state.activation?.stage === "attack" && !attackTargets(selected.state, unit).length)
      return replay(battle, unit.id, {});
    return selected ?? draft;
  }
  const unitId = draft?.state.activation?.unitId ?? draft?.attacks?.[0]?.before.activation?.unitId ??
    draft?.movement[0]?.actions[0]?.unitId;
  if (!unitId || !draft) return draft;
  const original = draft.choices ?? {};

  if (command.type === "move" || command.type === "hold") {
    const selected = resolveAction(battle, { type: "select", unitId });
    if (selected.state.activation?.stage !== "move") return draft;
    return replay(battle, unitId, { ...original, destination: command.type === "move" ? command.target : undefined }) ?? draft;
  }
  if (command.type === "retreat") {
    if (!draft.retreatFrom) return draft;
    const preview = replay(battle, unitId, { ...original, retreat: command.target, stay: undefined });
    return preview?.retreatMovement ? preview : draft;
  }
  if (command.type === "pass") {
    const skippingRetreat = !!draft.retreatFrom;
    return replay(battle, unitId, skippingRetreat
      ? { ...original, retreat: undefined, stay: true }
      : { ...original, finishAttacks: draft.state.activation?.stage === "momentum" ? true : undefined });
  }

  const targets = [...original.targets ?? []];
  const appending = command.type === "attack" && draft.state.activation?.stage === "momentum";
  if (command.type === "attack" && draft.retreatFrom) return draft;
  const index = command.type === "edit-attack" ? command.index : appending ? targets.length : 0;
  if (command.type === "edit-attack" && !draft.attacks?.[index]) return draft;
  const source = draft.attacks?.[index]?.before ?? draft.state;
  const attacker = source.units.find(({ id }) => id === unitId);
  const removing = targets[index] === command.unitId;
  if (!removing && (!attacker || !attackTargets(source, attacker).some(({ id }) => id === command.unitId))) return draft;
  if (removing) targets.splice(index, 1);
  else targets[index] = command.unitId;
  return replay(battle, unitId, { ...original, targets, finishAttacks: appending ? undefined : original.finishAttacks }) ?? draft;
}
