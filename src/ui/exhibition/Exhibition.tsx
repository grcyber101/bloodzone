import { useState } from "react";
import { exhibitionDifficulties, exhibitionResult, isExhibitionTeam, type ExhibitionDifficulty, type ExhibitionMatch } from "../../engine/exhibition";
import type { ProfessionalTeam } from "../../engine/professionalTeam";
import { FranchiseFrame, FranchisePlate } from "../teams/FranchiseIdentity";
import "../teams/franchise.css";
import "./exhibition.css";
import type { ExhibitionSession } from "./exhibitionSession";

export function Exhibition({ session, match, notice, teams, onEnter, onMenu }: {
  session: ExhibitionSession;
  match: ExhibitionMatch | null;
  notice: ReturnType<ExhibitionSession["getSnapshot"]>["notice"];
  teams: readonly ProfessionalTeam[];
  onEnter: (match: ExhibitionMatch) => void;
  onMenu: () => void;
}) {
  const [teamId, setTeamId] = useState(match?.teamId ?? teams.at(-1)?.id);
  const [difficulty, setDifficulty] = useState<ExhibitionDifficulty>(match?.difficulty ?? "Normal");
  const [confirming, setConfirming] = useState(false);
  const team = teams.find(({ id }) => id === (match?.teamId ?? teamId));
  const ownsRoster = !!match && isExhibitionTeam(match, team);
  const winner = match?.battle.winner;
  const unreadable = notice === "corrupt" || notice === "incompatible";

  function enter(next: ExhibitionMatch | undefined) {
    if (next) onEnter(next);
  }

  function leave() {
    if (!match || !winner || session.close(match.id, true)) onMenu();
  }

  return <FranchiseFrame title="Exhibition" onMenu={leave}>
    {notice && <p className="exhibition-notice" role="alert">{
      notice === "unavailable" ? "Exhibition could not access local storage. Try again when storage is available."
        : notice === "changed" ? "Another tab changed the Exhibition save. Reload it to continue."
        : "This Exhibition save could not be restored."
    }</p>}
    {(notice === "changed" || notice === "unavailable") && <button type="button" onClick={() => {
      session.open();
      setConfirming(false);
    }}>Reload save</button>}
    {team && <FranchisePlate identity={team} tagline={match ? `${match.difficulty} · Exhibition` : "Professional team"} />}
    <div className="exhibition-options">
      {unreadable ? <button type="button" onClick={() => setConfirming(true)}>Clear unreadable Exhibition save</button>
        : match && winner ? <>
          <h2>{exhibitionResult(winner)}</h2>
          <button type="button" disabled={!ownsRoster} onClick={() => enter(session.replay(match.id, team))}>Play Again</button>
          <button type="button" onClick={() => session.close(match.id, true)}>Change Team</button>
          <button type="button" onClick={leave}>Main Menu</button>
        </> : match ? <>
          {!ownsRoster && <p role="status">The registered team for this match is unavailable.</p>}
          <button type="button" disabled={!ownsRoster || !!notice} onClick={() => enter(match)}>Resume Match</button>
          <button type="button" onClick={() => setConfirming(true)}>Abandon Match</button>
          <button type="button" onClick={leave}>Main Menu</button>
        </> : <>
          <label>Team<select value={team?.id ?? ""} onChange={(event) => setTeamId(event.target.value)}>
            {teams.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select></label>
          <label>Difficulty<select value={difficulty} onChange={(event) => {
            const selected = exhibitionDifficulties.find((option) => option === event.target.value);
            if (selected) setDifficulty(selected);
          }}>
            {exhibitionDifficulties.map((option) => <option key={option}>{option}</option>)}
          </select></label>
          <button type="button" disabled={!team} onClick={() => team && enter(session.start(team, difficulty))}>Start Match</button>
        </>}
    </div>
    {confirming && <div className="exhibition-confirm" role="group" aria-label="Confirm Exhibition removal">
      <p>{unreadable ? "Clear this Exhibition save?" : "Abandon this match? Its progress will be lost."}</p>
      <button type="button" autoFocus onClick={() => setConfirming(false)}>Cancel</button>
      <button type="button" onClick={() => {
        const closed = unreadable ? session.resetUnreadable() : match && session.close(match.id, false);
        if (closed) setConfirming(false);
      }}>{unreadable ? "Clear Save" : "Confirm Abandonment"}</button>
    </div>}
  </FranchiseFrame>;
}
