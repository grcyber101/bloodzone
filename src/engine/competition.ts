import { createExhibitionMatch, exhibitionDifficulties, isExhibitionMatch, type ExhibitionMatch } from "./exhibition";
import type { ProfessionalTeam, CustomIdentity } from "./professionalTeam";
import type { Club } from "./teamProgress";
import type { Battle } from "./types";
import { isCoreBattleCheckpoint } from "./seriesBattle";

export const competitions = { Singleplayer: ["Scrim", "Skirmish"], Multiplayer: [] } as const;
export const tiers = [1, 2, 3] as const;
export type Tier = typeof tiers[number];
export type Stake = 0 | Tier;
export type Franchise = {
  id: string; tier: Tier; identity: CustomIdentity; coach: string;
  squad: ExhibitionMatch["opponent"]; // roster + tactical profile
};
export type Contest = ExhibitionMatch & Readonly<{
  mode: typeof competitions.Singleplayer[number];
  stake: Stake;
  tier: Tier;
  opponentId: string;
  settlement: "committed" | "settled";
}>;

export const calendarDay = (ms: number) => Math.floor(ms / 86400000);

function inventory(club: Club, delta: number) {
  const next = { ...club.unopened };
  const count = (next["core-pack"] ?? 0) + delta;
  if (count) next["core-pack"] = count;
  else delete next["core-pack"];
  return Object.freeze(next);
}

export function sponsorship(club: Club, day: number, match?: Contest): Club {
  if (club.sponsorDay !== undefined && club.sponsorDay >= day) return club;
  const committed = match?.teamId === club.teamId && match.settlement === "committed" && match.stake > 0;
  return Object.freeze({ ...club, sponsorDay: day,
    unopened: committed || club.unopened["core-pack"] ? club.unopened : inventory(club, 1) });
}

// Four deterministic temporary squads per tier. Persist the complete assignment,
// so future roster or generation changes cannot rewrite a suspended match.
export function commitContest(team: ProfessionalTeam, club: Club, id: string, stake: Stake, roll: number) {
  if (!id.trim() || team.id !== club.teamId || !(roll >= 0 && roll < 1) ||
      !Number.isSafeInteger((club.unopened["core-pack"] ?? 0) + stake) ||
      (stake !== 0 && !tiers.includes(stake)) || (club.unopened["core-pack"] ?? 0) < stake) return;
  const tier = stake || tiers[Math.floor(roll * 3)];
  const slot = stake ? Math.floor(roll * 4) : Math.floor(roll * 12) % 4;
  let seed = 1987 + tier * 100 + slot;
  const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const base = createExhibitionMatch(id, team, exhibitionDifficulties[tier - 1], { profile: rng, offers: rng, selections: rng });
  const match: Contest = { ...base, mode: stake ? "Skirmish" : "Scrim", stake, tier,
    opponentId: `fixture-${tier}-${slot + 1}`, settlement: "committed" };
  return { match, club: stake ? Object.freeze({ ...club, unopened: inventory(club, -stake) }) : club };
}

export function validContest(match: Contest, teams: readonly ProfessionalTeam[], clubs: readonly Club[]) {
  if (!isExhibitionMatch(match) || !tiers.includes(match.tier) ||
      match.difficulty !== exhibitionDifficulties[match.tier - 1] ||
      ![1, 2, 3, 4].some(slot => match.opponentId === `fixture-${match.tier}-${slot}`) ||
      !(match.stake === 0 ? match.mode === "Scrim" : match.mode === "Skirmish" && match.stake === match.tier) ||
      match.settlement !== (match.battle.phase === "complete" ? "settled" : "committed")) return false;
  const team = teams.find(t => t.id === match.teamId);
  const club = clubs.find(c => c.teamId === match.teamId);
  if (!team || !club || !team.roster.every((id, i) => match.roster[i] === id)) return false;
  const win = match.settlement === "settled" && match.stake && match.battle.winner === "blue";
  const receipts = clubs.flatMap(c => c.rewards.processed.filter(r => r.matchId === match.id));
  return win ? receipts.length === 1 && club.rewards.processed.at(-1) === receipts[0] && receipts[0].packsEarned === 2 * match.stake
    : !receipts.length && (!match.stake || match.settlement !== "settled" || club.record?.last === match.id);
}

export function advanceContest(match: Contest, club: Club, next: Battle | "abandon") {
  if (club.teamId !== match.teamId || match.settlement !== "committed") return;
  const battle = next === "abandon" ? undefined : next;
  if (battle && !isCoreBattleCheckpoint({ blue: match.roster, red: match.opponent.roster }, battle, match.battle)) return;
  if (battle && battle.phase !== "complete") return { club, match: { ...match, battle } };
  const result: Contest | undefined = battle && { ...match, battle, settlement: "settled" };
  if (!match.stake) return { club, match: result };
  const winner = battle ? battle.winner : "red";
  const prior = club.record ?? { defeats: 0, draws: 0, partial: true, last: null };
  if (winner === "blue") {
    if (!Number.isSafeInteger((club.unopened["core-pack"] ?? 0) + 2 * match.stake)) return;
    const receipt = Object.freeze({ matchId: match.id, remaining: club.rewards.progress, packsEarned: 2 * match.stake });
    const rewards = Object.freeze({ ...club.rewards, processed: Object.freeze([...club.rewards.processed, receipt]) });
    return { match: result, club: Object.freeze({ ...club, rewards, unopened: inventory(club, receipt.packsEarned) }) };
  }
  const key = winner === "draw" ? "draws" : "defeats";
  const record = Object.freeze({ ...prior, [key]: prior[key] + 1, last: match.id });
  return { match: result, club: Object.freeze({ ...club, record,
    unopened: winner === "draw" ? inventory(club, match.stake) : club.unopened }) };
}
