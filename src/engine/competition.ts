import { aiIntelligenceBands, createAICoachProfile } from "./aiCoach";
import { validEmblem } from "./emblem";
import { franchises, type FranchiseIdentity } from "./franchises";
import { matchRoster } from "./franchiseRosters";
import { matchWithOpponent, exhibitionDifficulties, isExhibitionMatch, type ExhibitionMatch } from "./exhibition";
import type { ProfessionalTeam } from "./professionalTeam";
import type { Club } from "./teamProgress";
import type { Battle } from "./types";
import { isCoreBattleCheckpoint } from "./seriesBattle";

export const competitions = { Singleplayer: ["Scrim", "Skirmish"], Multiplayer: [] } as const;
export const tiers = [1, 2, 3] as const;
export type Tier = typeof tiers[number];
export type Stake = 0 | Tier;
export type Contest = ExhibitionMatch & Readonly<{
  mode: typeof competitions.Singleplayer[number];
  stake: Stake;
  tier: Tier;
  opponentId: string;
  franchise?: FranchiseIdentity; // absent only on suspended G.4A fixtures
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

export function eligibleFranchises(stake: Stake) {
  return stake ? franchises.filter(f => f.initialTier === stake) : franchises;
}

export function commitContest(team: ProfessionalTeam, club: Club, id: string, stake: Stake, roll: number,
  random: () => number = Math.random) {
  if (!id.trim() || team.id !== club.teamId || !(roll >= 0 && roll < 1) ||
      !Number.isSafeInteger((club.unopened["core-pack"] ?? 0) + stake) ||
      (stake !== 0 && !tiers.includes(stake)) || (club.unopened["core-pack"] ?? 0) < stake) return;
  const pool = eligibleFranchises(stake);
  const selected = pool[Math.floor(roll * pool.length)];
  const tier = selected.initialTier;
  const franchise = Object.freeze({ ...selected, logo: Object.freeze({ ...selected.logo }) });
  const profile = createAICoachProfile(aiIntelligenceBands[tier - 1].through, random);
  const base = matchWithOpponent(id, team, exhibitionDifficulties[tier - 1],
    { profile, roster: matchRoster(selected.id, random) });
  const match: Contest = { ...base, mode: stake ? "Skirmish" : "Scrim", stake, tier,
    opponentId: selected.id, franchise, settlement: "committed" };
  return { match, club: stake ? Object.freeze({ ...club, unopened: inventory(club, -stake) }) : club };
}

// Validate the saved values, never reassign from today's catalogue or roster.
function validAssignment({ franchise, opponentId, tier }: Contest) {
  if (franchise === undefined) return [1, 2, 3, 4].some(slot => opponentId === `fixture-${tier}-${slot}`);
  return !!franchise && franchise.id === opponentId && franchises.some(f => f.id === opponentId) &&
    franchise.initialTier === tier && validEmblem(franchise.logo) &&
    [franchise.name, franchise.coach, franchise.personality, franchise.tactics]
      .every(text => typeof text === "string" && text.trim().length > 0);
}

export function validContest(match: Contest, teams: readonly ProfessionalTeam[], clubs: readonly Club[]) {
  if (!isExhibitionMatch(match) || !tiers.includes(match.tier) ||
      match.difficulty !== exhibitionDifficulties[match.tier - 1] ||
      !validAssignment(match) ||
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
