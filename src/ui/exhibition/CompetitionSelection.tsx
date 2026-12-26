import { observeVisibility, scenePaused } from "../sceneVisibility";
import { useEffect, useRef, useState } from "react";
import { tiers, type Stake, type Tier } from "../../engine/competition";
import { brandLogo } from "../brand";
import { ConfirmAction } from "../draft/DraftSeriesOverview";
import { TradePackIcon } from "../teams/TradePackIcon";
import "./competition.css";

const campaigns = [
  { title: "Scrim", subtitle: "Practice Match" },
  { title: "Skirmish", subtitle: "Gamble Trade Packs" },
] as const;

export function CompetitionSelection({ name, packs, onBack, onPlay }: {
  name: string; packs: number; onBack: () => void; onPlay: (stake: Stake) => void;
}) {
  const root = useRef<HTMLElement>(null);
  const press = useRef<{ id: number; x: number; y: number } | undefined>(undefined);
  const suppressClick = useRef(false);
  const [index, select] = useState(0);
  const [choice, choose] = useState<Tier>();
  const { title, subtitle } = campaigns[index];

  useEffect(() => {
    root.current?.focus({ preventScroll: true });
    return observeVisibility(() => { press.current = undefined; });
  }, []);

  function move(direction: number) {
    if (scenePaused()) return;
    choose(undefined);
    select(i => (i + direction + campaigns.length) % campaigns.length);
  }
  const stake = choice && choice <= packs ? choice : undefined;
  return <main className="channel bz-ui competition" aria-label={`Compete with ${name}`}
    aria-roledescription="carousel" ref={root} tabIndex={-1} data-mode={title}
    onKeyDown={event => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        move(event.key === "ArrowLeft" ? -1 : 1);
        if (!(event.target as Element).closest(".competition-arrows")) root.current?.focus();
      }
    }}
    onPointerDown={event => {
      press.current = undefined;
      suppressClick.current = false;
      if (!event.isPrimary || event.button) return;
      press.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      const control = (event.target as Element).closest("button");
      (control ?? event.currentTarget).setPointerCapture(event.pointerId);
    }}
    onPointerCancel={() => { press.current = undefined; }}
    onLostPointerCapture={event => {
      if (press.current?.id === event.pointerId) press.current = undefined;
    }}
    onPointerUp={event => {
      const start = press.current;
      press.current = undefined;
      if (!start || start.id !== event.pointerId) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      // Never turn a drag that began on the primary action into a commitment.
      suppressClick.current = Math.hypot(dx, dy) > 14;
      if (Math.abs(dx) > Math.max(38, 1.6 * Math.abs(dy))) move(dx < 0 ? 1 : -1);
    }}
    onClickCapture={event => {
      if (event.detail && suppressClick.current) event.stopPropagation();
    }}>
    <div className="competition-print">
      {campaigns.map(mode => <img key={mode.title} alt="" draggable={false}
        className="campaign-art" data-poster={mode.title} data-active={mode.title === title}
        src={import.meta.env.BASE_URL + "assets/ca7/" + mode.title.toLowerCase() + ".webp"} />)}
      <header className="bz-masthead">
        <button className="bz-control bz-nav" onClick={onBack}>Back</button>
        <img className="bz-mark" src={brandLogo} alt="Bloodzone" />
        <output aria-label="Unopened Trade Packs"><TradePackIcon />{packs}</output>
      </header>
      <div className="competition-modes">
        <strong>Singleplayer</strong>
        <button disabled>Multiplayer <i aria-hidden="true" /></button>
      </div>
      <div className="competition-arrows">
        <button aria-label="Previous competition" onClick={() => move(-1)}>‹</button>
        <button aria-label="Next competition" onClick={() => move(1)}>›</button>
      </div>
      <div className="competition-position" aria-hidden="true">
        {campaigns.map(mode => <i key={mode.title} data-active={mode.title === title} />)}
      </div>
      <section aria-live="polite" className="campaign">
        <div key={title} className="campaign-copy">
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
      </section>
      {title === "Scrim" ? <button className="arcade primary bz-control" onClick={() => onPlay(0)}><span>Play Scrim</span></button> : <>
        <div className="competition-stakes" role="group" aria-label="Trade Pack stake">
          {tiers.map(n => <button key={n} disabled={n > packs} aria-pressed={stake === n}
            aria-label={`Stake ${n} pack${n === 1 ? "" : "s"} · Win ${2*n}`} onClick={() => choose(n)}>
            <span aria-hidden="true">{tiers.slice(0, n).map(i => <TradePackIcon key={i} />)}</span>
            <b>{n}</b><strong>Win {2*n}</strong>
          </button>)}
        </div>
        <small>Draw returns stake · Defeat loses it</small>
        <ConfirmAction key={stake} className="arcade primary bz-control" disabled={!stake}
          labels={[<span>Play Skirmish</span>, <span>Confirm · {stake} Pack{stake === 1 ? "" : "s"}</span>]}
          onConfirm={() => stake && onPlay(stake)} />
      </>}
    </div>
  </main>;
}
