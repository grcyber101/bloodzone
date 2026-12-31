import { SceneGate, usePrediction } from "../SceneReady";
import { useState } from "react";
import { isExhibitionTeam, type ExhibitionMatch } from "../../engine/exhibition";
import { CompetitionSelection } from "./CompetitionSelection";
import { ConfirmAction } from "../draft/DraftSeriesOverview";
import type { Stake } from "../../engine/competition";
import { emptyExhibitionRewards, rewardForMatch, type ExhibitionRewards } from "../../engine/exhibitionRewards";
import type { ProfessionalTeam } from "../../engine/professionalTeam";
import { FranchiseFrame, FranchisePlate } from "../teams/FranchiseIdentity";
import { ProfessionalResult } from "./ProfessionalResult";
import { matchEntry } from "./matchEntry";
import { contestEffect } from "../pixi/contestLine";
import "../teams/franchise.css";
import "./exhibition.css";
import type { ExhibitionSession } from "./exhibitionSession";

export function Exhibition({ onBack, packs = 0, session, match, notice, teams, rosterIssues, getPlayableTeam, onEnter, onMenu, preferredTeamId, rewards = emptyExhibitionRewards, rewardEligible = false }: {
  onBack?: () => void; packs?: number;
  session: ExhibitionSession;
  match: ExhibitionMatch | null;
  notice: ReturnType<ExhibitionSession["getSnapshot"]>["notice"];
  teams: readonly ProfessionalTeam[];
  rosterIssues?: readonly string[];
  getPlayableTeam: (id: string) => ProfessionalTeam | undefined;
  onEnter: (match: ExhibitionMatch, entry: "new" | "resume") => void;
  onMenu: () => void;
  preferredTeamId?: string;
  rewards?: ExhibitionRewards;
  rewardEligible?: boolean;
}) {
  const teamId = preferredTeamId ?? teams.at(-1)?.id;
  const { contest } = session.getSnapshot();
  const [confirming, setConfirming] = useState(false);
  const team = teams.find(({ id }) => id === (match?.teamId ?? teamId));
  const [changedRoster, setChangedRoster] = useState(false);
  const blockedRoster = !!team && rosterIssues?.includes(team.id);
  const ownsTeam = !!match && isExhibitionTeam(match, team);
  const winner = match?.battle.winner;
  const reward = match && rewardForMatch(rewards, match.id);
  const pendingReward = !!match && rewardEligible && !reward;
  const [retryFailed, setRetryFailed] = useState(false);
  const [archiveFailed, setArchiveFailed] = useState(false);
  const unreadable = notice === "corrupt" || notice === "incompatible";

  usePrediction(team && !winner && !unreadable ? "match" : undefined);

  function enter(next: ExhibitionMatch | undefined, entry: "new" | "resume") {
    if (next) onEnter(next, entry);
  }

  function play(teamId: string, replayId?: string, stake: Stake = 0) {
    const latest = getPlayableTeam(teamId);
    if (!latest) { setChangedRoster(true); return; }
    setChangedRoster(false);
    enter(replayId ? session.replay(replayId, latest) : session.compete(latest, stake), "new");
  }

  function leave() {
    if (!match || !winner || session.close(match.id, true)) onMenu();
  }

  if (!match && !notice && team && !blockedRoster && !changedRoster) {
    const back = onBack ?? onMenu;
    return <SceneGate name="competition" onExit={back}>
      <CompetitionSelection key={team.id + ":" + packs} name={team.name} packs={packs} onBack={back}
        onPlay={stake => play(team.id, undefined, stake)} />
    </SceneGate>;
  }

  const warnings = <>
    {notice && <p className="exhibition-notice" role="alert">{
      notice === "unavailable" ? "Could not access local storage. Try again when storage is available."
        : notice === "changed" ? "Another tab changed the match save. Reload it to continue."
        : "This match save could not be restored."
    }</p>}
    {(notice === "changed" || notice === "unavailable") && <button className="arcade primary bz-control" type="button" onClick={() => {
      session.open();
      setConfirming(false);
    }}><span>Reload save</span></button>}
    {match && preferredTeamId && match.teamId !== preferredTeamId &&
      <p role="status">Finish the previous match or resolve its result before playing with another team.</p>}
    {(blockedRoster || changedRoster) && <p role="status">Review this team’s active roster in the Locker Room before starting a new match.</p>}
  </>;

  if (match && winner && !unreadable) {
    const { home, away } = matchEntry(match, contest, teams, "resume");
    const settled = contest?.id === match.id && contest.teamId === match.teamId && contest.settlement === "settled" ? contest : undefined;
    const legacyEffect = reward?.packsEarned
      ? `${reward.packsEarned} Core Trade Pack${reward.packsEarned === 1 ? "" : "s"} earned`
      : reward ? "Victory recorded" : "No packs awarded.";
    const acknowledge = (destination: () => void) => {
      if (session.close(match.id, true)) destination();
    };
    const locker = ownsTeam && onBack;
    const missingOwner = pendingReward && !ownsTeam && session.canArchiveResult(match);
    return <ProfessionalResult home={home} away={away} winner={winner} mode={settled?.mode ?? "Legacy match · No stake"}
      packs={!!settled?.stake || !!reward?.packsEarned}
      effect={settled ? contestEffect(settled) : pendingReward ? undefined : legacyEffect}>
      {warnings}
      {missingOwner ? <>
        <p role="alert" className="exhibition-notice">{archiveFailed
          ? "Could not verify both saves and the backup. Return to Main Menu and reload."
          : "The team that earned this win is missing. Archiving keeps a local backup and clears the match without awarding the win or packs."}</p>
        <div className="result-links">
          <button type="button" className="bz-control bz-nav" onClick={onMenu}>Main Menu</button>
          {!archiveFailed && <ConfirmAction key={match.id} className="bz-control bz-nav bz-danger"
            labels={["Archive result", "Forfeit reward?", "Confirm archive"]} onConfirm={() => {
              if (session.archiveResult(match)) onMenu();
              else setArchiveFailed(true);
            }} />}
        </div>
      </> : <>
        {pendingReward && <>
          <p className="exhibition-notice" role="alert">{retryFailed ? "Reward still pending. Check your team save and retry." :
            "Victory saved. Record update is pending. Retry to add it to your team save."}</p>
          <button className="arcade primary bz-control" type="button" onClick={() => setRetryFailed(!session.processReward())}><span>Retry Reward</span></button>
        </>}
        {!pendingReward && locker && <button type="button" className="arcade primary bz-control"
          onClick={() => acknowledge(locker)}><span>Return to Locker Room</span></button>}
        <div className="result-links">
          <button type="button" className="bz-control bz-nav" disabled={pendingReward || !ownsTeam || blockedRoster || !!notice}
            onClick={() => play(match.teamId, match.id)}>Play Scrim</button>
          <button type="button" className="bz-control bz-nav" onClick={pendingReward || notice ? onMenu : leave}>Main Menu</button>
        </div>
      </>}
    </ProfessionalResult>;
  }

  return <FranchiseFrame utility={!!notice && !winner} title="Play Match" onMenu={onMenu}>
    {warnings}
    {team && <FranchisePlate identity={team} tagline={contest ? contest.mode : match ? "Legacy match · No stake" : "Professional team"} />}
    <div className="exhibition-options">
      {unreadable ? <button className="bz-control bz-nav bz-danger" data-step="1" type="button" onClick={() => setConfirming(true)}>Clear unreadable match save</button>
        : match ? <>
          {!ownsTeam && <p role="status">The registered team for this match is unavailable.</p>}
          <button type="button" disabled={!ownsTeam || !!notice} onClick={() => enter(match, "resume")}>Resume Match</button>
          <button className="bz-control bz-nav bz-danger" data-step="1" type="button" onClick={() => setConfirming(true)}>Abandon Match</button>
          <button type="button" onClick={leave}>Main Menu</button>
        </> : !team && <p>Register a team to play a match.</p>}
    </div>
    {confirming && <div className="exhibition-confirm" role="group" aria-label="Confirm match removal">
      <p>{unreadable ? "Clear this match save?" : contest?.stake ? "Forfeit the stake and record a defeat?" : "Abandon this match? Its progress will be lost."}</p>
      <button className="bz-control bz-nav" type="button" autoFocus onClick={() => setConfirming(false)}>Cancel</button>
      <button className="bz-control bz-nav bz-danger" data-step="2" type="button" onClick={() => {
        const closed = unreadable ? session.resetUnreadable() : match && session.close(match.id, false);
        if (closed) setConfirming(false);
      }}>{unreadable ? "Clear Save" : "Confirm Abandonment"}</button>
    </div>}
  </FranchiseFrame>;
}
