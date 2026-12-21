import { useScene, usePrediction } from "../SceneReady";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { ChannelCue } from "../broadcast/Channel";
import { Recruitment } from "./Recruitment";
import { ConfirmAction } from "../draft/DraftSeriesOverview";
import type { DraftNightSession } from "../draft/draftNightSession";
import { hasArchive } from "../draft/draftSeriesStorage";
import { coreCardDefinition } from "../../engine/coreSet";
import { identityColour, emblemOf } from "../../engine/professionalTeam";
import { FranchiseName, ProfessionalRecord, TeamEmblem } from "./FranchiseIdentity";
import { EmblemImage } from "../emblems/EmblemImage";
import type { createEmblemRenderer } from "../emblems/renderEmblem";
import { brandLogo } from "../brand";
import { useRosterHand } from "../draft/useRosterHand";
import { observeVisibility, scenePaused } from "../sceneVisibility";
import "./franchise.css";
import "./locker.css";

export function TeamGallery({ cue, session, preferredTeamId, registeredId, onBack, onMenu, onExhibition, matchTeam, renderer }: {
  cue?: ChannelCue; session: DraftNightSession; preferredTeamId?: string; registeredId?: string; matchTeam?: string;
  renderer?: ReturnType<typeof createEmblemRenderer>;
  onBack?: () => void; onExhibition?: (teamId: string) => void; onMenu: () => void;
}) {
  const save = session.getSnapshot();
  const team = save.teams.find(t => t.id === (preferredTeamId ?? registeredId));
  const club = save.clubs.find(c => c.teamId === team?.id);
  const locked = team?.id === matchTeam;
  const [recruiting, setRecruiting] = useState(false);
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState(false);
  const root = useRef<HTMLElement>(null);
  const back = onBack ?? onMenu;
  const { art, standby } = useScene("locker", team?.roster, back);
  usePrediction(standby || recruiting ? undefined : "play");
  const roster = team?.roster.map((id, i) => ({ card: coreCardDefinition(id)!, position: i + 1 })) ?? [];
  const { handZone, setInspected } = useRosterHand(roster, art, cue);
  useEffect(() => {
    if (!root.current) return;
    const sync = () => root.current?.classList.toggle("channel-paused", scenePaused());
    sync();
    root.current.focus({ preventScroll: true });
    return observeVisibility(sync);
  }, [!!standby, recruiting, history]);
  if (standby) return standby;
  if (recruiting && club && team) return <Recruitment cue={cue} key={team.id} session={session} roster={team.roster}
    offer={club.offer ?? undefined} onMenu={onMenu} onDone={() => { setRecruiting(false); return true; }} onBack={() => setRecruiting(false)} />;

  const packs = club?.unopened["core-pack"] ?? 0;
  const closeHistory = () => team ? setHistory(false) : back();
  const colours = team && {
    "--home": identityColour(team, "primary")!.hex,
    "--away": identityColour(team, "secondary")!.hex,
  } as CSSProperties;
  return <main className="channel locker" aria-label="Locker Room" ref={root} tabIndex={-1} style={colours}
    onKeyDown={e => { if (e.key === "Escape") history ? closeHistory() : setInspected(null); }}>
    <div className="locker-stage">
      <div className="locker-wall" aria-hidden="true">
        <i className="locker-home"/><i className="locker-away"/><i className="locker-light"/>
        <i className="locker-mist"/><i className="locker-mist right"/>
      </div>
      <header className="recruitment-bar">
        <button onClick={history ? closeHistory : back}>Back</button>
        <img src={brandLogo} alt="BLOODZONE" />
        {team && !history && <ConfirmAction disabled={locked} labels={["Disband", "Permanently disband?", "Confirm"]}
          onConfirm={() => {
            if (session.disbandTeam(team)) back();
            else setMessage("Could not disband. Resolve any match or save issue first.");
          }} />}
      </header>
      {team && club && !history ? <>
        <div className="locker-emblem">
          {team.emblemId === "custom" ? <EmblemImage value={emblemOf(team)} renderer={renderer} size={768} fitInk />
            : <TeamEmblem emblemId={team.emblemId} />}
        </div>
        <FranchiseName name={team.name} />
        <ProfessionalRecord club={club} />
        <div className="locker-actions">
          <button disabled={locked || (!club.offer && !packs)} onClick={() => {
            if (club.offer || session.openPack(club)) { cue?.("arm"); setMessage(""); setRecruiting(true); }
            else setMessage("Cannot open Trade Pack. Check storage, match status and four eligible cards.");
          }}>{club.offer && <small>Resume trade</small>}Trade Packs <b>{packs}</b></button>
          <button onClick={() => { setInspected(null); setHistory(true); }}>Team History</button>
        </div>
        {handZone}
        {onExhibition && <button className="arcade primary locker-compete" onClick={() => onExhibition(team.id)}><span>Compete</span></button>}
      </> : <section className="locker-history">
        <h1>Team History</h1>
        {team && club && <>
          <h2>{team.name}</h2>
          <h3>Qualifying Record</h3>
          <p>{team.foundingRecord.victories} victories · {team.foundingRecord.defeats} defeats · {team.foundingRecord.draws} draws</p>
          <h3>Professional record</h3>
          <ProfessionalRecord club={club} />
          <p>Core Trade Packs · {packs} · {club.rewards.progress}/3 wins</p>
        </>}
        {hasArchive(save) && <details>
          <summary>Archive</summary>
          <p>Your former shared resources are archived on this device. They have not been assigned to a team.</p>
          {save.archive && <p>Your original save, including inactive teams, is also preserved.</p>}
        </details>}
      </section>}
      {(message || save.notice) && <p className="locker-alert" role="alert">{save.notice ?
        "Check your saved teams before continuing. Return to Menu to reload." : message}</p>}
    </div>
  </main>;
}
