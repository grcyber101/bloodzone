import { useState } from "react";
import { tiers, type Stake, type Tier } from "../../engine/competition";
import { brandLogo } from "../brand";
import { ConfirmAction } from "../draft/DraftSeriesOverview";
import { TradePackIcon } from "../teams/TradePackIcon";
import "./competition.css";

export function CompetitionSelection({ name, packs, onBack, onPlay }: {
  name: string; packs: number; onBack: () => void; onPlay: (stake: Stake) => void;
}) {
  const [choice, choose] = useState<Tier>();
  const stake = choice && choice <= packs ? choice : undefined;
  return <main className="channel bz-ui competition" aria-label={`Compete with ${name}`}>
    <div className="competition-print">
      <header>
        <div className="bz-masthead">
          <button className="bz-control bz-nav" onClick={onBack}>Back</button>
          <img className="bz-mark" src={brandLogo} alt="Bloodzone" />
          <output aria-label="Unopened Trade Packs"><TradePackIcon />{packs}</output>
        </div>
        <h1>Compete</h1>
      </header>
      <div className="competition-modes">
        <strong>Singleplayer</strong>
        <button disabled>Multiplayer <i aria-hidden="true" /></button>
      </div>
      <section className="scrim">
        <h2>Scrim</h2>
        <p>Free practice match</p>
        <button className="arcade primary bz-control" onClick={() => onPlay(0)}><span>Play Scrim</span></button>
      </section>
      <section className="skirmish">
        <h2>Skirmish</h2>
        <p>Put your packs on the line</p>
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
      </section>
    </div>
  </main>;
}
