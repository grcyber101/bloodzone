import { useScene, usePrediction } from "../SceneReady";
import { useState } from "react";
import type { ChannelCue } from "../broadcast/Channel";
import { Recruitment } from "./Recruitment";
import { DisbandButton } from "../draft/DraftSeriesOverview";
import type { DraftNightSession } from "../draft/draftNightSession";
import { hasArchive } from "../draft/draftSeriesStorage";
import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { CardInspectionDialog } from "../draft/CardInspectionDialog";
import { DraftCardFace, draftCardType } from "../draft/DraftCard";
import { FranchiseFrame, FranchisePlate } from "./FranchiseIdentity";
import "./franchise.css";

export function TeamGallery({ cue, session, preferredTeamId, registeredId, onBack, onMenu, onExhibition, matchTeam }: {
  cue?: ChannelCue; session: DraftNightSession; preferredTeamId?: string; registeredId?: string; matchTeam?: string;
  onBack?: () => void; onExhibition?: (teamId: string) => void; onMenu: () => void;
}) {
  const { teams, clubs, notice } = session.getSnapshot();
  const selectedId = preferredTeamId ?? registeredId;
  const [recruiting, setRecruiting] = useState(false);
  const [message, setMessage] = useState("");
  const [card, setCard] = useState<CoreCard>();
  const team = teams.find(({ id }) => id === selectedId);
  const club = clubs.find(c => c.teamId === team?.id);
  const locked = team?.id === matchTeam;
  const { art, standby } = useScene("franchise", team?.roster, onMenu);
  usePrediction(standby || recruiting ? undefined : "play");
  if (standby) return standby;
  if (recruiting && club && team) return <Recruitment cue={cue} key={team.id} session={session} roster={team.roster}
    offer={club.offer ?? undefined} onMenu={onMenu} onDone={() => { setRecruiting(false); return true; }} onBack={() => setRecruiting(false)} />;
  return <FranchiseFrame title="My Teams" onMenu={onBack ?? onMenu} back={!!onBack}>
    {message && <p role="status">{message}</p>}
    {notice && <p role="alert">Check your saved teams before continuing. Return to Menu to reload.</p>}
    {team && club && <>
      <FranchisePlate identity={team} established={team.id === registeredId}
        tagline={team.id === registeredId ? "Franchise established" : "Professional franchise"} />
      {onExhibition && <button type="button" className="franchise-primary" onClick={() => onExhibition(team.id)}>Play Match</button>}
      <p>Core Trade Packs · {club.unopened["core-pack"] ?? 0} · {club.rewards.progress}/3 wins</p>
      {locked ? <p>Finish or abandon this match and resolve any result before trading or disbanding.</p> :
        <>
          <button disabled={!club.offer && !club.unopened["core-pack"]} onClick={() => {
            if (club.offer || session.openPack(club)) { cue?.("arm"); setMessage(""); setRecruiting(true); }
            else setMessage("Cannot open Trade Pack. Check storage, match status and four eligible cards.");
          }}>{club.offer ? "Resume Trade Offers" : "Open Core Trade Pack"}</button>
          <DisbandButton key={team.id} onDisband={() => {
            if (session.disbandTeam(team)) { setMessage("Team disbanded."); (onBack ?? onMenu)(); }
            else setMessage("Could not disband. Resolve any match or save issue first.");
          }} />
          <small>Disbanding permanently removes this team, its offers and packs.</small>
        </>}
      <section className="franchise-founding" aria-labelledby="founding-title">
        <h2 id="founding-title">Qualifying Record</h2>
        <dl>
          <div><dt>Victories</dt><dd>{team.foundingRecord.victories}</dd></div>
          <div><dt>Defeats</dt><dd>{team.foundingRecord.defeats}</dd></div>
          <div><dt>Draws</dt><dd>{team.foundingRecord.draws}</dd></div>
        </dl>
      </section>
      <section className="franchise-founding" aria-labelledby="roster-title">
        <h2 id="roster-title">Team Roster</h2>
        <ol className="franchise-roster">
          {team.roster.map((id, index) => {
            const slot = coreCardDefinition(id)!;
            return <li key={index}>
              <button type="button" onClick={() => setCard(slot)} aria-label={`Inspect roster card ${index + 1}, ${slot.name}`}>
                <DraftCardFace card={slot} art={art} />
                <strong>{slot.name}</strong><small>{draftCardType(slot)}</small>
              </button>
            </li>;
          })}
        </ol>
      </section>
    </>}
    {hasArchive(session.getSnapshot()) && <details>
      <summary>Legacy progress preserved</summary>
      <p>Your former shared resources are archived on this device. They have not been assigned to a team.</p>
      {session.getSnapshot().archive && <p>Your original save, including inactive teams, is also preserved.</p>}
    </details>}
    {card && <CardInspectionDialog card={card} art={art} onClose={() => setCard(undefined)} />}
  </FranchiseFrame>;
}
