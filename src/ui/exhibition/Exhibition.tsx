import { usePrediction } from "../SceneReady";
import { useState } from "react";
import { exhibitionResult, isExhibitionTeam, type ExhibitionMatch } from "../../engine/exhibition";
import { tiers, type Stake } from "../../engine/competition";
import { emptyExhibitionRewards, rewardForMatch, type ExhibitionRewards } from "../../engine/exhibitionRewards";
import type { ProfessionalTeam } from "../../engine/professionalTeam";
import { FranchiseFrame, FranchisePlate } from "../teams/FranchiseIdentity";
import "../teams/franchise.css";
import "./exhibition.css";
import type { ExhibitionSession } from "./exhibitionSession";

export function Exhibition({ diagnostics, packs = 0, session, match, notice, teams, rosterIssues, getPlayableTeam, onEnter, onMenu, onTeams, onPacks, preferredTeamId, rewards = emptyExhibitionRewards, rewardEligible = false }: {
  diagnostics?: boolean; packs?: number;
  session: ExhibitionSession;
  match: ExhibitionMatch | null;
  notice: ReturnType<ExhibitionSession["getSnapshot"]>["notice"];
  teams: readonly ProfessionalTeam[];
  rosterIssues?: readonly string[];
  getPlayableTeam: (id: string) => ProfessionalTeam | undefined;
  onEnter: (match: ExhibitionMatch) => void;
  onMenu: () => void;
  onTeams?: () => void;
  onPacks?: () => void;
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
  const unreadable = notice === "corrupt" || notice === "incompatible";

  usePrediction(team && !winner && !unreadable ? "match" : undefined);

  function enter(next: ExhibitionMatch | undefined) {
    if (next) onEnter(next);
  }

  function play(teamId: string, replayId?: string, stake: Stake = 0) {
    const latest = getPlayableTeam(teamId);
    if (!latest) { setChangedRoster(true); return; }
    setChangedRoster(false);
    enter(replayId ? session.replay(replayId, latest) : session.compete(latest, stake));
  }

  function leave() {
    if (!match || !winner || session.close(match.id, true)) onMenu();
  }

  return <FranchiseFrame utility={!!notice && !winner} title="Play Match" onMenu={onMenu}>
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
    {team && <FranchisePlate identity={team} tagline={contest ? contest.mode : match ? "Legacy match · No stake" : "Professional team"} />}
    {(blockedRoster || changedRoster) && <p role="status">Review this team’s active roster in My Teams before starting a new match.</p>}
    <div className="exhibition-options">
      {diagnostics && <p className="exhibition-notice">DEV · {packs} unopened · {contest
        ? `${contest.franchise?.name ?? contest.opponentId} · stake ${contest.stake} · ${contest.settlement}`
        : "Singleplayer · Multiplayer reserved"}</p>}
      {unreadable ? <button className="bz-control bz-nav bz-danger" data-step="1" type="button" onClick={() => setConfirming(true)}>Clear unreadable match save</button>
        : match && winner ? <>
          <h2>{exhibitionResult(winner)}</h2>
          {reward ? <p className="exhibition-notice" role="status">
            Victory recorded{reward.packsEarned > 0 && <> · {reward.packsEarned} Core Trade Pack{reward.packsEarned === 1 ? "" : "s"} earned</>}
          </p> : !pendingReward && <p className="exhibition-notice">{contest?.mode === "Skirmish" ? winner === "draw" ? "Stake returned." : "Stake forfeited." : "No packs awarded."}</p>}
          {pendingReward && <>
            <p className="exhibition-notice" role="alert">{retryFailed ? "Reward still pending. Check your team save and retry." :
              "Victory saved. Record update is pending. Retry to add it to your team save."}</p>
            <button className="arcade primary bz-control" type="button" onClick={() => setRetryFailed(!session.processReward())}><span>Retry Reward</span></button>
          </>}
          {!!reward?.packsEarned && onPacks && <button type="button" onClick={() => {
            if (session.close(match.id, true)) onPacks();
          }}>View Trade Packs</button>}
          <button type="button" disabled={pendingReward || !ownsTeam || blockedRoster} onClick={() => play(match.teamId, match.id)}>Play Scrim</button>
          {onTeams && <button type="button" disabled={pendingReward} onClick={() => {
            if (session.close(match.id, true)) onTeams();
          }}>My Teams</button>}
          <button type="button" disabled={pendingReward} onClick={leave}>Main Menu</button>
        </> : match ? <>
          {!ownsTeam && <p role="status">The registered team for this match is unavailable.</p>}
          <button type="button" disabled={!ownsTeam || !!notice} onClick={() => enter(match)}>Resume Match</button>
          <button className="bz-control bz-nav bz-danger" data-step="1" type="button" onClick={() => setConfirming(true)}>Abandon Match</button>
          <button type="button" onClick={leave}>Main Menu</button>
        </> : <>
          {!team && <p>Register a team to play a match.</p>}
          <button type="button" disabled={!team || blockedRoster || !!notice} onClick={() => team && play(team.id)}>Start Scrim</button>
          {diagnostics && tiers.map(stake => <button key={stake} type="button"
            disabled={!team || blockedRoster || !!notice || packs < stake}
            onClick={() => team && play(team.id, undefined, stake)}>Skirmish · Wager {stake} · Win {2 * stake}</button>)}
        </>}
    </div>
    {onTeams && !winner && !confirming && <button type="button" onClick={onTeams}>My Teams</button>}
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
