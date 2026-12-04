import { coordinate } from "./config";
import type { Battle, Player, Resolution, Unit } from "./types";

export type TemporaryStatusKind = "freeze" | "ensnared";
export type TemporaryStatus = {
  kind: TemporaryStatusKind;
  expiresAfter: { team: Player; teamTurn: number };
};
export type FighterStatus = { kind: "shield" } | TemporaryStatus;
export type StatusChange = { kind: TemporaryStatusKind; change: "applied" | "refreshed" | "expired" };

export const statusName: Record<TemporaryStatusKind, string> = { freeze: "Frozen", ensnared: "Ensnared" };

export const isFrozen = (unit: Readonly<Unit>) => unit.statuses?.some(({ kind }) => kind === "freeze") ?? false;
export const isEnsnared = (unit: Readonly<Unit>) => unit.statuses?.some(({ kind }) => kind === "ensnared") ?? false;
export const limitMovement = (unit: Readonly<Unit>, allowance: number) => isEnsnared(unit) ? Math.min(1, allowance) : allowance;

export function applyTemporaryStatus(battle: Battle, unit: Unit, kind: TemporaryStatusKind) {
  const statuses = unit.statuses ?? [];
  const previous = statuses.find((status): status is TemporaryStatus => status.kind === kind);
  // The clock counts starts, so +1 always names the next full turn for this fighter.
  const nextFullTurn = battle.phase === "setup" ? 1 : battle.teamTurns[unit.player] + 1;
  const teamTurn = Math.max(nextFullTurn, previous?.expiresAfter.teamTurn ?? 0);
  const status: TemporaryStatus = { kind, expiresAfter: { team: unit.player, teamTurn } };
  return {
    unit: previous?.expiresAfter.teamTurn === teamTurn ? unit : {
      ...unit, statuses: [...statuses.filter((entry) => entry.kind !== kind), status],
    },
    status: { kind, change: previous ? "refreshed" : "applied" } satisfies StatusChange,
  };
}

export function expireTemporaryStatuses(battle: Battle): Resolution {
  const team = battle.activeTeam;
  const teamTurn = battle.teamTurns[team];
  let state = battle;
  const events: Resolution["events"] = [];
  for (const kind of ["freeze", "ensnared"] as const) {
    const expired = (unit: Unit, status: FighterStatus) => status.kind === kind &&
      unit.player === team && status.expiresAfter.team === team && status.expiresAfter.teamTurn <= teamTurn;
    const affected = state.units.filter((unit) => unit.statuses?.some((status) => expired(unit, status)));
    if (!affected.length) continue;
    state = {
      ...state,
      units: state.units.map((unit) => affected.includes(unit)
        ? { ...unit, statuses: unit.statuses?.filter((status) => !expired(unit, status)) }
        : unit),
    };
    const feedback = `${statusName[kind].toUpperCase()} EXPIRED`;
    events.push({
      kind: "ability", state, feedback, status: { kind, change: "expired" },
      message: `${statusName[kind]} expired at ${affected.map(coordinate).join(", ")}.`,
      actions: affected.map((unit) => ({ unitId: unit.id, from: unit, to: unit })),
    });
  }
  return { state, events };
}
