import { TradePackIcon } from "./TradePackIcon";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { emblemOf, identityColour, type ProfessionalTeam } from "../../engine/professionalTeam";
import { slots, type Club } from "../../engine/teamProgress";
import { brandLogo } from "../brand";
import { useScene } from "../SceneReady";
import { observeVisibility, scenePaused } from "../sceneVisibility";
import type { ChannelCue } from "../broadcast/Channel";
import type { DraftNightSession } from "../draft/draftNightSession";
import { hasArchive, type SeriesSave } from "../draft/draftSeriesStorage";
import { EmblemImage } from "../emblems/EmblemImage";
import { createEmblemRenderer } from "../emblems/renderEmblem";
import { FranchiseName, ProfessionalRecord, TeamEmblem } from "./FranchiseIdentity";
import { TeamGallery } from "./TeamGallery";
import "./showcase.css";

const base = import.meta.env.BASE_URL + "assets/ca7/";
type Props = {
  previewSlot?: number; session: DraftNightSession; preferredTeamId?: string; matchTeam?: string;
  onExhibition: (id: string) => void; onMenu: () => void; onDraft: () => void;
  draftLabel: string; cue: ChannelCue;
};

export function franchiseSlots(save: SeriesSave) {
  return slots.map(slot => {
    const club = save.clubs.find(c => c.slot === slot);
    const team = save.teams.find(t => t.id === club?.teamId);
    return { slot, team, club, reserved: slot === save.campaignSlot };
  });
}

// RGB stores coverage of primary, secondary and paper. Unprinted pixels stay ink black.
function inkMatrix(a: string, b: string) {
  const rgb = (hex: string, i: number) => parseInt(hex.slice(1 + 2*i, 3 + 2*i), 16);
  return [12, 8, 17].flatMap((ink, i) =>
    [rgb(a,i)-ink, rgb(b,i)-ink, [255,239,198][i]-ink, 0, ink].map(n => n/255))
    .concat([0,0,0,1,0]).join(" ");
}

export function RecordLine({ club }: { club: Club }) {
  const count = club.unopened["core-pack"] ?? 0;
  return <>
    <ProfessionalRecord club={club} />
    <p><TradePackIcon />{count} Trade Pack{count === 1 ? "" : "s"}{club.offer && <strong> / Offer pending</strong>}</p>
  </>;
}

function Mark({ team, renderer }: { team?: ProfessionalTeam; renderer: ReturnType<typeof createEmblemRenderer> }) {
  if (team?.emblemId === "custom")
    return <EmblemImage renderer={renderer} value={emblemOf(team)} size={768} fitInk />;
  return <div className="unclaimed">
    <img alt="" src={base + "emblems/shield.webp"} />
    {team && <TeamEmblem emblemId={team.emblemId} />}
  </div>;
}

export default function Showcase(props: Props) {
  const { session, preferredTeamId, matchTeam, onMenu, onDraft, onExhibition, draftLabel, cue } = props;
  const save = session.getSnapshot();
  const entries = franchiseSlots(save);
  const [index, select] = useState(() => props.previewSlot ? props.previewSlot - 1 : Math.max(0, entries.findIndex(e => e.team?.id === preferredTeamId && !!preferredTeamId)));
  const [inside, enter] = useState(!!props.previewSlot);
  const [renderer] = useState(() => createEmblemRenderer());
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null);
  const root = useRef<HTMLElement>(null);
  const { standby } = useScene("showcase", [], onMenu);
  const { slot, team, club, reserved } = entries[index];
  const activeDraft = save.series?.status === "drafting" || save.pendingReview;
  const primary = team ? identityColour(team, "primary")!.hex : "#657180";
  const secondary = team ? identityColour(team, "secondary")!.hex : "#b4bdc3";
  const blocked = !team && !reserved && !!save.campaignSlot;
  const receipt = save.series?.status === "disbanded" && !!save.resultId;
  const name = team?.name ?? (!reserved ? "Empty" : activeDraft ? "Draft in Progress" :
    save.series?.status === "qualified" ? "Qualified!" : "Qualifying...");
  useEffect(() => {
    if (standby || inside) return;
    const sync = () => {
      swipe.current = null;
      root.current?.classList.toggle("channel-paused", scenePaused());
    };
    sync();
    root.current?.focus({ preventScroll: true });
    const stop = observeVisibility(sync);
    return () => { stop(); cue("cut"); };
  }, [inside, !!standby, cue]);

  if (standby) return standby;
  if (inside) return <TeamGallery key={team?.id} preferredTeamId={team?.id} renderer={renderer} onBack={() => enter(false)}
    {...{ session, matchTeam, onMenu, onExhibition, cue }} />;

  function go(next: number) {
    if (next === index || scenePaused()) return;
    cue("cut");
    cue("franchise");
    select(next);
  }
  const move = (delta: number) => go((index + delta + slots.length) % slots.length);
  return <main className="channel showcase bz-ui" aria-label="My Teams" aria-roledescription="carousel"
    ref={root} tabIndex={-1} data-slot={slot}
    style={{ "--team-a": primary, "--team-b": secondary } as CSSProperties}
    onKeyDown={event => {
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        move(event.key === "ArrowRight" ? 1 : -1);
      }
    }}
    onPointerDown={event => {
      if (!event.isPrimary || event.button || (event.target as Element).closest("button")) {
        swipe.current = null;
        return;
      }
      swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onLostPointerCapture={event => { if (swipe.current?.id === event.pointerId) swipe.current = null; }}
    onPointerCancel={() => { swipe.current = null; }}
    onPointerUp={event => {
      const press = swipe.current;
      swipe.current = null;
      if (!press || press.id !== event.pointerId) return;
      const dx = event.clientX - press.x;
      if (Math.abs(dx) > Math.max(38, 1.6*Math.abs(event.clientY - press.y))) move(dx < 0 ? 1 : -1);
    }}>
    <svg width="0" height="0" aria-hidden="true"><defs>
      <filter id="franchise-inks" colorInterpolationFilters="sRGB">
        <feColorMatrix values={inkMatrix(primary, secondary)} />
      </filter>
    </defs></svg>
    <img className="showcase-print" src={base + "franchise-ink.webp"} alt="" />
    <i className="showcase-cut" key={slot} />
    <div className="showcase-frame">
      <header className="recruitment-bar bz-masthead">
        <button className="bz-control bz-nav" onClick={onMenu}>Menu</button>
        <h1><img className="bz-mark" src={brandLogo} alt="BLOODZONE" /><span>My Teams</span></h1>
      </header>
      {hasArchive(save) && <details className="showcase-archive" onPointerDown={e => e.stopPropagation()}
        onKeyDown={e => { if (e.key === "Escape") e.currentTarget.open = false; }}>
        <summary aria-label="View archived progress">
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M2 4h20v5H2zM4 9v11h16V9M9 13h6" />
          </svg>
        </summary>
        <div>
          <strong>Archive</strong>
          <p>Your former shared resources are archived on this device. They have not been assigned to a team.</p>
          {save.archive && <p>Your original save, including inactive teams, is also preserved.</p>}
        </div>
      </details>}
      <section className="showcase-hero" aria-label="Franchise logo">
        <button aria-label="Previous franchise" onClick={() => move(-1)}>‹</button>
        {entries.map(entry => <div className="showcase-mark" hidden={entry.slot !== slot} key={entry.team?.id ?? entry.slot}>
          <Mark renderer={renderer} team={entry.team} />
        </div>)}
        <button aria-label="Next franchise" onClick={() => move(1)}>›</button>
      </section>
      <section className="showcase-copy" aria-live="polite" aria-atomic="true">
        <div key={slot}>
          <FranchiseName name={name} />
          {club && team && <RecordLine club={club} />}
        </div>
      </section>
      <button className="arcade primary showcase-enter bz-control" disabled={blocked}
        onClick={() => team ? enter(true) : onDraft()}>
        <span>{team ? "Enter Locker Room" : blocked ? "Draft New Team" : receipt ? "Review Result" : draftLabel}</span>
      </button>
      <nav aria-label="Franchise slots">
        {entries.map((e, i) => <button key={e.slot} aria-current={index === i ? "true" : undefined}
          aria-label={"Slot " + e.slot + " · " + (e.team?.name ?? (e.reserved ? "Reserved" : "Empty"))}
          onClick={() => go(i)}><span>{e.slot}</span></button>)}
      </nav>
    </div>
  </main>;
}
