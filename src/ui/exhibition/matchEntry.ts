import type { Contest } from "../../engine/competition";
import type { ExhibitionMatch } from "../../engine/exhibition";
import type { ProfessionalTeam } from "../../engine/professionalTeam";

// The home identity is permanent. The visitor is the edition saved at commitment,
// even if the current franchise catalogue has since changed.
export function matchEntry(match: ExhibitionMatch, snapshot: Contest | undefined,
  teams: readonly ProfessionalTeam[], entry: "new" | "resume") {
  const contest = snapshot?.id === match.id && snapshot.teamId === match.teamId ? snapshot : undefined;
  const franchise = contest?.franchise;
  const away = franchise && { name: franchise.name, coach: franchise.coach, emblemId: "custom" as const, ...franchise.logo };
  const home = teams.find(team => team.id === match.teamId);
  const intro = entry === "new" && contest?.settlement === "committed" && home && away
    ? { upper: home, lower: away, stake: contest.stake } : undefined;
  return { home, away, competition: contest?.mode ?? "Pro Match", intro };
}
