import { CORE_DECK_SIZE } from "../engine/coreSet";
import { rewardForMatch } from "../engine/exhibitionRewards";
import type { DraftNightSession } from "./draft/draftNightSession";
import type { ExhibitionSession } from "./exhibition/exhibitionSession";

export function homeContext(coach: ReturnType<DraftNightSession["getSnapshot"]>, exhibition: ReturnType<ExhibitionSession["getSnapshot"]>) {
  const { series, teams, clubs, notice, arenaIssue } = coach;
  const draft = notice === "corrupt" || notice === "incompatible" || notice === "unavailable" || arenaIssue ? "Save needs attention"
    : series?.status === "qualified" ? "Register your team"
    : coach.resultId ? "Result ready"
    : series?.currentMatch ? "Match ready to resume"
    : coach.pendingReview ? "Draft complete · Review your roster"
    : series?.status === "drafting" ? `${series.draft.picks.length}/${CORE_DECK_SIZE} drafted`
    : series?.status === "active" ? `Qualifying · ${series.victories}W · ${series.defeats}L`
    : teams.length === 0 ? "Start here · Draft ten cards" : undefined;
  const match = exhibition.match;
  const rewards = clubs.find(c => c.teamId === match?.teamId)?.rewards ?? coach.rewards;
  const exhibitionAvailable = teams.length > 0 || !!match || exhibition.notice === "corrupt" || exhibition.notice === "incompatible";
  const exhibitionStatus = exhibition.notice && exhibitionAvailable ? "Save needs attention"
    : !exhibitionAvailable ? "Qualify and register a team"
    : !match ? undefined
    : exhibition.rewardEligible && !rewardForMatch(rewards, match.id) ? "Reward pending"
    : match.battle.winner ? "Result ready" : "Match ready to resume";
  const continuing = !!coach.resultId || (series && series.status !== "disbanded");
  const draftLabel = !continuing ? "Draft New Team"
    : series?.status === "qualified" ? "Continue Registration"
    : series?.status === "drafting" || coach.pendingReview ? "Continue Draft" : "Continue Qualifying";
  return { draftLabel, draft, exhibitionAvailable, exhibition: exhibitionStatus, full: !continuing && teams.length >= 3,
    teams: teams.length ? `${teams.length} registered` : undefined };
}
