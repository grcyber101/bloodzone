import { coordinate, same, teamName, UNIT_DEFINITIONS } from "../../engine/config";
import type { FighterTraits } from "../../engine/auras";
import { chargeReady, isAvailable } from "../../engine/resolve";
import { isFrozen, statusName } from "../../engine/statuses";
import type { Action, Battle, ResolutionEvent, Unit } from "../../engine/types";
import type { EditableDraft } from "../../engine/activationPlan";

export function nextReadyFighter(battle: Battle, draft: EditableDraft | null, blocked: boolean) {
  if (blocked || draft?.choices || draft?.confirmation) return undefined;
  const ready = battle.units.filter((unit) => isAvailable(battle, unit.id));
  if (!ready.length) return undefined;
  const index = ready.findIndex((unit) => unit.id === draft?.state.activation?.unitId);
  return ready[(index + 1) % ready.length];
}

export function fighterAvailability(battle: Battle, unit: Unit) {
  if (isFrozen(unit)) return "Frozen";
  if (battle.completed.includes(unit.id)) return "Spent";
  if (chargeReady(battle, unit)) return "Charge ready";
  if ((unit.readyRound ?? 1) > battle.turn) return "Reinforcing";
  if (isAvailable(battle, unit.id)) return "Ready";
  return battle.phase === "setup" ? "Deploying" : "Unavailable";
}

export function temporaryStatusDetails(battle: Battle, unit: Unit): string[] {
  return (unit.statuses ?? []).flatMap((status) => {
    if (status.kind === "shield") return [];
    const { team, teamTurn } = status.expiresAfter;
    const teamLabel = teamName(team);
    const remaining = teamTurn - battle.teamTurns[team];
    const expires = battle.phase === "setup" ? `After ${teamLabel}'s first combat turn`
      : team === battle.activeTeam && remaining === 0 ? `After this ${teamLabel} turn`
      : remaining > 1 ? `After ${remaining} more ${teamLabel} turns`
      : `After ${teamLabel}'s next turn`;
    const effect = status.kind === "freeze" ? "No movement or attacks" : "Move and Retreat max 1";
    return [`${statusName[status.kind]} · ${effect}. ${expires}.`];
  });
}

export function auraNotes(traits: FighterTraits): string[] {
  const notes: string[] = [];
  const names = { inspire: "Inspire", fear: "Fear" } as const;
  const sources = new Set(traits.incoming.flatMap(({ source, ability }) =>
    ability.kind === "cover" ? [] : [`${names[ability.kind]} · ${UNIT_DEFINITIONS[source.kind].name} ${coordinate(source)}`],
  ));
  notes.push(...sources);
  const adjustments = (["attack", "movement", "range"] as const).flatMap((attribute) =>
    traits.modifiers[attribute] ? [`${attribute.toUpperCase()} ${traits.modifiers[attribute] > 0 ? "+" : ""}${traits.modifiers[attribute]}`] : [],
  );
  if (adjustments.length) notes.push(`Aura effects · ${adjustments.join(", ")}`);
  if (traits.protectedBy) notes.push(`Covered by ${UNIT_DEFINITIONS[traits.protectedBy.kind].name} ${coordinate(traits.protectedBy)} · Direct attacks blocked`);
  for (const { definition, origin } of traits.abilities) {
    if (origin === "aura") notes.push(`Inspire grants ${definition.kind}`);
  }
  const suppressed = new Set(traits.suppressedAbilities.map(({ definition }) => definition.kind));
  for (const kind of suppressed) notes.push(`Fear suppresses ${kind}`);
  return notes;
}

export function attackForecast(draft: EditableDraft | null, shot?: Action, planned = draft?.attacks?.at(-1)) {
  const after = planned?.events.at(-1)?.state ?? draft?.confirmation?.state;
  if (!draft || !after || !shot) return undefined;
  const target = (planned?.before ?? draft.state).units.find((unit) => same(unit, shot.to));
  if (!target) return undefined;
  const remaining = after.units.find((unit) => unit.id === target.id);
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
    if (!event.trigger && !event.damage?.absorbed && !event.status) return [];
    const target = event.actions[0]?.to;
    if (!target || event.kind === "knockout") return [];
    const hit = event.damage;
    const effect = event.trigger && event.trigger !== "ensnare" ? event.trigger.toUpperCase() + " · " : "";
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
