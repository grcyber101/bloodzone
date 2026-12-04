import { coordinate, same, teamName } from "../../engine/config";
import { isAvailable } from "../../engine/resolve";
import type { Action, Battle, ResolutionEvent, Unit } from "../../engine/types";
import type { EditableDraft } from "./activationDraft";

export function nextReadyFighter(battle: Battle, draft: EditableDraft | null, blocked: boolean) {
  if (blocked || draft?.confirmation) return undefined;
  const ready = battle.units.filter((unit) => isAvailable(battle, unit.id));
  if (!ready.length) return undefined;
  const index = ready.findIndex((unit) => unit.id === draft?.state.activation?.unitId);
  return ready[(index + 1) % ready.length];
}

export function fighterAvailability(battle: Battle, unit: Unit) {
  if ((unit.readyRound ?? 1) > battle.turn) return "Reinforcing";
  if (battle.completed.includes(unit.id)) return "Spent";
  if (isAvailable(battle, unit.id)) return "Ready";
  return battle.phase === "setup" ? "Deploying" : "Unavailable";
}

export function attackForecast(draft: EditableDraft | null, shot?: Action) {
  if (!draft?.confirmation || !shot) return undefined;
  const target = draft.state.units.find((unit) => same(unit, shot.to));
  if (!target) return undefined;
  const remaining = draft.confirmation.state.units.find((unit) => unit.id === target.id);
  return { current: target.defence, remaining: remaining?.defence ?? 0, knockout: !remaining };
}

export function playbackFrame(events: ResolutionEvent[], index: number) {
  const event = events[index];
  if (!event?.pendingKnockouts?.length) return event?.state;
  return { ...event.state, units: [...event.state.units, ...event.pendingKnockouts] };
}

export function knockoutVictimIds(event: ResolutionEvent | undefined, previousUnits: readonly Unit[]) {
  return event?.knockouts?.filter(({ id }) => previousUnits.some((unit) => unit.id === id)).map(({ id }) => id) ?? [];
}

export function abilityForecast(result: EditableDraft["confirmation"] | undefined): string[] {
  if (!result) return [];
  const lines = result.events.flatMap((event) => {
    if (!event.trigger && !event.damage?.absorbed) return [];
    const target = event.actions[0]?.to;
    if (!target || event.kind === "knockout") return [];
    const hit = event.damage;
    const effect = event.trigger ? event.trigger.toUpperCase() + " · " : "";
    return [effect + coordinate(target) + " " + (hit?.absorbed ? "SHIELD USED" :
      hit ? `−${hit.actual} DEF → ${hit.knockout ? "KO" : hit.targetBefore.defence - hit.actual}` : event.feedback ?? "")];
  });
  const winner = result.state.winner;
  if (winner) lines.push(winner === "draw" ? "MATCH DRAW" : `${teamName(winner).toUpperCase()} WINS`);
  return lines;
}

const signals = { deploy: 14, confirm: 9, damage: 17, knockout: [18, 24, 26] };
export const hapticPreference = "bloodzone.haptics";

export function vibrate(enabled: boolean, signal: keyof typeof signals) {
  if (enabled) navigator.vibrate?.(signals[signal]);
}

export function cancelVibration() {
  navigator.vibrate?.(0);
}

export function canConfirm(pending: object | undefined | null, previous: object | undefined, blocked: boolean) {
  return !!pending && !blocked && pending !== previous;
}
