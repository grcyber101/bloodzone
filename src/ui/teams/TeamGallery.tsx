import { lockerWallUrl } from "../sceneAssets";
import { TradePackIcon } from "./TradePackIcon";
import { useScene, usePrediction } from "../SceneReady";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { ChannelCue } from "../broadcast/Channel";
import { Recruitment } from "./Recruitment";
import { ConfirmAction } from "../draft/DraftSeriesOverview";
import type { DraftNightSession } from "../draft/draftNightSession";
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
  }, [!!standby, recruiting]);
  // A roster change can refresh locker assets during the exchange. Keep the trade scene mounted.
  if (recruiting && club && team) return <Recruitment cue={cue} key={team.id} session={session} roster={team.roster}
    club={club} offer={club.offer ?? undefined} onMenu={onMenu} onDone={() => { setRecruiting(false); return true; }} onBack={() => setRecruiting(false)} />;

  if (standby) return standby;
  const packs = club?.unopened["core-pack"] ?? 0;
  const colours = team && {
    "--home": identityColour(team, "primary")!.hex,
    "--away": identityColour(team, "secondary")!.hex,
  } as CSSProperties;
  return <main className="channel locker bz-ui" aria-label="Locker Room" ref={root} tabIndex={-1} style={colours}
    onKeyDown={e => { if (e.key === "Escape") setInspected(null); }}>
    <div className="locker-stage">
      <div className="locker-wall" aria-hidden="true" style={{ backgroundImage: `url("${lockerWallUrl()}")` }}>
        <i className="locker-home"/><i className="locker-away"/><i className="locker-light"/>
        <i className="locker-mist"/><i className="locker-mist right"/>
      </div>
      <header className="recruitment-bar bz-masthead">
        <button className="bz-control bz-nav" onClick={back}>Back</button>
        <img className="bz-mark" src={brandLogo} alt="BLOODZONE" />
        {team && <ConfirmAction className="disband-team bz-control bz-nav bz-danger" disabled={locked} labels={["Disband", "Permanently disband?", "Confirm"]}
          onConfirm={() => {
            if (session.disbandTeam(team)) back();
            else setMessage("Could not disband. Resolve any match or save issue first.");
          }} />}
      </header>
      {team && club && <>
        <div className="locker-emblem">
          {team.emblemId === "custom" ? <EmblemImage value={emblemOf(team)} renderer={renderer} size={768} fitInk />
            : <TeamEmblem emblemId={team.emblemId} />}
        </div>
        <FranchiseName name={team.name} />
        <ProfessionalRecord club={club} />
        <div className="locker-actions bz-dock">
          <button className="arcade secondary bz-control locker-packs" disabled={locked || (!club.offer && !packs)} onClick={() => {
            cue?.("arm"); setMessage(""); setRecruiting(true);
          }}><TradePackIcon /><div>{club.offer && <small>Resume trade</small>}Trade Packs <b>{packs}</b></div></button>
          {onExhibition && <button className="arcade primary locker-compete bz-control" onClick={() => onExhibition(team.id)}><span>Compete</span></button>}
        </div>
        {handZone}
      </>}
      {(message || save.notice) && <p className="locker-alert" role="alert">{save.notice ?
        "Check your saved teams before continuing. Return to Menu to reload." : message}</p>}
    </div>
  </main>;
}
