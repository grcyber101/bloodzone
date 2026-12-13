import { assertValidBattle, createBattle } from "./battle";
import { ACTIONS, cardDefinition } from "./cardDefinitions";
import { canCommitSetup, openingView } from "./cards";
import { legacyArena, RULES, same } from "./config";
import type { DraftSeries } from "./draftSeries";
import { finishCombat } from "./effects";
import type { Battle, Player } from "./types";

export type SeriesFixture = Readonly<{ seriesId: string; matchId: string }>;
export type SeriesArena = SeriesFixture & Readonly<{ battle: Battle }>;

const teams = ["blue", "red"] as const;
const isTeam = (team: unknown): team is Player => team === "blue" || team === "red";
const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0;

export function isCurrentFixture(series: DraftSeries | null, fixture: SeriesFixture): boolean {
  return series?.status === "active" && series.id === fixture.seriesId && series.currentMatch?.id === fixture.matchId;
}

/** Check persisted command boundaries. Selection drafts and animation frames are never checkpoints. */
export function isSeriesBattle(series: DraftSeries, fixture: SeriesFixture, value: unknown, previous?: Battle): value is Battle {
  if (series.status !== "active" || !series.currentMatch || !isCurrentFixture(series, fixture)) return false;
  return isCoreBattleCheckpoint({ blue: series.roster, red: series.currentMatch.opponent.roster }, value, previous);
}

export function isCoreBattleCheckpoint(core: Readonly<Record<Player, readonly string[]>>, value: unknown, previous?: Battle): value is Battle {
  if (!value || typeof value !== "object") return false;
  // Restore only recognized production geometries. Subsequent writes must
  // match the resumed checkpoint, even if the other geometry is valid.
  const { width, height } = previous ?? (value as Partial<Battle>);
  const standard = width === RULES.width && height === RULES.height;
  const legacy = width === legacyArena.width && height === legacyArena.height;
  if (!standard && !legacy) return false;
  return isBattleCheckpoint(createBattle(width, height, { core }), value);
}

export function isBattleCheckpoint(fresh: Battle, value: unknown): value is Battle {
  if (!value || typeof value !== "object") return false;
  const battle = value as Battle;
  try {
    if (battle.width !== fresh.width || battle.height !== fresh.height || battle.openingActionBonus !== undefined ||
        !isTeam(battle.activeTeam) || !isTeam(battle.firstTeam) || battle.activation !== null ||
        !isCount(battle.turn) || battle.turn === 0 || !Array.isArray(battle.units) || !Array.isArray(battle.completed) ||
        !Array.isArray(battle.obstacles) || (battle.terrain !== undefined && !Array.isArray(battle.terrain)) ||
        battle.obstacles.length !== fresh.obstacles.length ||
        !fresh.obstacles.every((tile, index) => same(tile, battle.obstacles[index]))) return false;
    const used = new Set<string>();
    for (const team of teams) {
      const { hand, actions } = battle.resources[team];
      const { plays, committed } = battle.setup[team];
      if (!isCount(battle.teamTurns[team]) || !isCount(actions) || actions > ACTIONS.cap ||
          !Array.isArray(hand) || !Array.isArray(plays) || typeof committed !== "boolean") return false;
      for (const card of hand) {
        if (used.has(card.id) || card.deck !== undefined || !fresh.resources[team].hand.some(({ id, definitionId }) =>
          id === card.id && definitionId === card.definitionId)) return false;
        used.add(card.id);
      }
    }
    for (const unit of battle.units) {
      if (!isTeam(unit.player) || used.has(unit.id) || (unit.readyRound !== undefined &&
          (!isCount(unit.readyRound) || unit.readyRound > battle.turn + 1))) return false;
      const card = fresh.resources[unit.player].hand.find(({ id }) => id === unit.id);
      if (!card || card.definitionId !== unit.kind || cardDefinition(card).effect.type !== "deploy") return false;
      if (unit.statuses !== undefined && (!Array.isArray(unit.statuses) || unit.statuses.some((status) =>
        status.kind !== "shield" && ((status.kind !== "freeze" && status.kind !== "ensnared") ||
          status.expiresAfter?.team !== unit.player || !isCount(status.expiresAfter.teamTurn))))) return false;
      used.add(unit.id);
    }
    for (const terrain of battle.terrain ?? []) {
      if (used.has(terrain.id) || !teams.some((team) => fresh.resources[team].hand.some(({ id, definitionId }) =>
        id === terrain.id && definitionId === terrain.definitionId))) return false;
      used.add(terrain.id);
    }
    if (new Set(battle.completed).size !== battle.completed.length || battle.completed.some((id) =>
      !fresh.resources[battle.activeTeam].hand.some((card) => card.id === id && cardDefinition(card).effect.type === "deploy"))) return false;
    assertValidBattle(battle);
    if (battle.phase === "setup") {
      if (battle.winner !== null || battle.turn !== 1 || battle.firstTeam !== fresh.firstTeam ||
          battle.units.length || battle.terrain?.length || battle.completed.length || battle.setup.red.committed ||
          battle.setup.blue.committed !== (battle.activeTeam === "red") ||
          (!battle.setup.blue.committed && battle.setup.red.plays.length)) return false;
      for (const team of teams) {
        if (battle.teamTurns[team] !== 0 || battle.resources[team].actions !== ACTIONS.starting ||
            battle.resources[team].hand.length !== fresh.resources[team].hand.length) return false;
        if (battle.setup[team].committed && !canCommitSetup({
          ...battle, activeTeam: team, setup: { ...battle.setup, [team]: { ...battle.setup[team], committed: false } },
        })) return false;
        openingView(battle, team); // Replays authoritative private placement, budgets and Rally.
      }
      return true;
    }
    if (battle.phase !== "combat" && battle.phase !== "complete") return false;
    if (teams.some((team) => !battle.setup[team].committed || battle.setup[team].plays.length ||
        battle.teamTurns[team] !== battle.turn - Number(team !== battle.firstTeam && battle.activeTeam === battle.firstTeam))) return false;
    const outcome = finishCombat({ ...battle, phase: "combat", winner: null });
    return outcome.phase === battle.phase && outcome.winner === battle.winner;
  } catch {
    return false;
  }
}
