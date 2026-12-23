import { aiIntelligenceBands, draftAICoach, type AICoachProfile } from "./aiCoach";
import { createBattle } from "./battle";
import { isCoreRoster } from "./coreSet";
import type { ProfessionalTeam } from "./professionalTeam";
import { isCoreBattleCheckpoint } from "./seriesBattle";
import { isTeamDraftState, type TeamDraftState } from "./teamDraft";
import type { Battle, MatchWinner } from "./types";

export const exhibitionDifficulties = ["Easy", "Normal", "Hard"] as const;
export type ExhibitionDifficulty = typeof exhibitionDifficulties[number];
type Opponent = ReturnType<typeof draftAICoach>;
export type ExhibitionMatch = Readonly<{
  id: string;
  teamId: string;
  roster: TeamDraftState["picks"];
  difficulty: ExhibitionDifficulty;
  opponent: Opponent;
  battle: Battle;
}>;

const bandIndex = (difficulty: ExhibitionDifficulty) => exhibitionDifficulties.indexOf(difficulty);

export function createExhibitionMatch(id: string, team: ProfessionalTeam, difficulty: ExhibitionDifficulty,
  random: Parameters<typeof draftAICoach>[1]): ExhibitionMatch {
  // Exhibition selects the same band directly, without consulting a Coach's Draft Series record.
  const opponent = draftAICoach(aiIntelligenceBands[bandIndex(difficulty)].through, random, "legacy");
  return matchWithOpponent(id, team, difficulty, opponent);
}

export function matchWithOpponent(id: string, team: ProfessionalTeam, difficulty: ExhibitionDifficulty, opponent: Opponent): ExhibitionMatch {
  const roster = Object.freeze([...team.roster]);
  return { id, teamId: team.id, roster, difficulty, opponent, battle: freshBattle(roster, opponent.roster) };
}

function freshBattle(roster: ExhibitionMatch["roster"], opponent: Opponent["roster"]) {
  return createBattle(undefined, undefined, { core: { blue: roster, red: opponent } });
}

export function exhibitionResult(winner: MatchWinner) {
  return winner === "blue" ? "Victory" : winner === "red" ? "Defeat" : "Draw";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isProfile(value: unknown, difficulty: ExhibitionDifficulty): value is AICoachProfile {
  if (!isRecord(value)) return false;
  const { min, max } = aiIntelligenceBands[bandIndex(difficulty)];
  const intelligence = (n: unknown) => typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;
  return intelligence(value.draftingIntelligence) && intelligence(value.tacticalIntelligence) &&
    ["Aggressive", "Defensive", "Tactical", "Balanced"].some((style) => style === value.playingStyle);
}

export function isExhibitionMatch(value: unknown): value is ExhibitionMatch {
  if (!isRecord(value) || typeof value.id !== "string" || !value.id.trim() ||
      typeof value.teamId !== "string" || !value.teamId.trim() || !isRecord(value.opponent)) return false;
  const difficulty = exhibitionDifficulties.find((option) => option === value.difficulty);
  const roster = value.roster;
  const rosterAI = value.opponent.roster;
  return !!difficulty && isProfile(value.opponent.profile, difficulty) &&
    isCoreRoster(roster) && isCoreRoster(rosterAI) &&
    (("franchise" in value && "stake" in value) || isTeamDraftState({ picks: rosterAI, offer: null })) &&
    isCoreBattleCheckpoint({ blue: roster, red: rosterAI }, value.battle);
}

export function isExhibitionTeam(match: ExhibitionMatch, team: ProfessionalTeam | undefined): team is ProfessionalTeam {
  return !!team && match.teamId === team.id;
}
