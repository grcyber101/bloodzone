import { coreCardDefinition } from "../../engine/coreSet";
import { franchiseRosters } from "../../engine/franchiseRosters";
import { useRosterHand } from "../draft/useRosterHand";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { tiers } from "../../engine/competition";
import { palette } from "../../engine/emblem";
import { franchises, type FranchiseIdentity } from "../../engine/franchises";
import { brandLogo } from "../brand";
import { useScene } from "../SceneReady";
import { EmblemImage } from "../emblems/EmblemImage";
import { createEmblemRenderer } from "../emblems/renderEmblem";
import { FranchiseName } from "../teams/FranchiseIdentity";
import { inkMatrix } from "../teams/franchiseInk";
import "../teams/showcase.css";
import "./franchiseLab.css";

const exit = () => location.assign(import.meta.env.BASE_URL);
function colours({ logo }: FranchiseIdentity) {
  return { "--team-a": palette[logo.primary], "--team-b": palette[logo.secondary] } as CSSProperties;
}

function Roster({ id, back }: { id: keyof typeof franchiseRosters; back: () => void }) {
  const cards = franchiseRosters[id];
  const { art, standby } = useScene("showcase", cards, back);
  const roster = cards.map((card, index) => ({ card: coreCardDefinition(card)!, position: index + 1 }));
  const { handZone } = useRosterHand(roster, art);
  if (standby) return standby;
  return <div className="lab-roster">
    <ol>{roster.map(({ card, position }) => <li key={position}>{card.name}</li>)}</ol>
    {handZone}
  </div>;
}

export default function FranchiseLab() {
  const [renderer] = useState(createEmblemRenderer);
  const [index, choose] = useState<number>();
  const [roster, showRoster] = useState(false);
  const [small, shrink] = useState(false);
  const gallery = useRef<HTMLDivElement>(null);
  const poster = useRef<HTMLElement>(null);
  const { standby } = useScene("showcase", [], exit);
  const team = index === undefined ? undefined : franchises[index];
  const last = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (team) {
      last.current = team.id;
      poster.current?.focus({ preventScroll: true });
    } else if (last.current) gallery.current?.querySelector<HTMLButtonElement>("#" + last.current)?.focus();
  }, [team]);
  if (standby) return standby;

  function back() { showRoster(false); choose(undefined); }

  function move(step: number) {
    choose(i => ((i ?? 0) + step + franchises.length) % franchises.length);
  }

  return <main className="franchise-lab">
    <div ref={gallery} hidden={!!team} className="channel bz-ui franchise-index" data-small={small}>
      <header className="bz-masthead">
        <button className="bz-control bz-nav" onClick={exit}>Menu</button>
        <h1>Franchise Lab</h1>
        <button className="bz-control bz-nav" aria-pressed={small} onClick={() => shrink(!small)}>32px</button>
      </header>
      {tiers.map(tier => <section key={tier}>
        <h2>Tier {tier}</h2>
        <div className="franchise-grid">
          {franchises.map((entry, i) => entry.initialTier === tier &&
            <article key={entry.id} style={colours(entry)}>
              <div className="lab-crest"><EmblemImage value={entry.logo} renderer={renderer} size={320} fitInk /></div>
              <button id={entry.id} onClick={() => choose(i)}>
                {entry.name}<span>{entry.coach}</span>
                <i aria-label={entry.logo.primary + " / " + entry.logo.secondary} />
              </button>
            </article>)}
        </div>
      </section>)}
    </div>
    {team && <section className="channel showcase bz-ui franchise-sheet" ref={poster} tabIndex={-1}
      aria-label={team.name} style={colours(team)} onKeyDown={e => {
        if (e.key === "Escape") { if (roster) showRoster(false); else back(); }
        if ((e.target as Element).closest(".draft-hand-zone")) return;
        if (e.key === "ArrowLeft") move(-1);
        if (e.key === "ArrowRight") move(1);
      }}>
      <svg width="0" height="0" aria-hidden="true"><defs>
        <filter id="franchise-inks" colorInterpolationFilters="sRGB">
          <feColorMatrix values={inkMatrix(palette[team.logo.primary], palette[team.logo.secondary])} />
        </filter>
      </defs></svg>
      <img className="showcase-print" src={import.meta.env.BASE_URL + "assets/ca7/franchise-ink.webp"} alt="" />
      <i className="showcase-cut" key={team.id} />
      <div className="showcase-frame">
        <header className="recruitment-bar bz-masthead">
          <button className="bz-control bz-nav" onClick={back}>Back</button>
          <h1><img className="bz-mark" src={brandLogo} alt="BLOODZONE" /><span>Tier {team.initialTier}</span></h1>
          <button className="bz-control bz-nav" aria-pressed={roster} onClick={() => showRoster(!roster)}>{roster ? "Profile" : "Roster"}</button>
        </header>
        <section className="showcase-hero">
          <button aria-label="Previous franchise" onClick={() => move(-1)}>‹</button>
          <div className="showcase-mark" key={team.id}><EmblemImage renderer={renderer} value={team.logo} size={768} fitInk /></div>
          <button aria-label="Next franchise" onClick={() => move(1)}>›</button>
        </section>
        <section className="showcase-copy" aria-live="polite">
          <div key={team.name}>
            <FranchiseName name={team.name} />
            {!roster && <>
              <h3>Coach · {team.coach}</h3>
              <div className="franchise-notes">
                <p>{team.personality}</p>
                <strong>{team.tactics}</strong>
              </div>
            </>}
          </div>
        </section>
        {roster && <Roster key={team.id} id={team.id} back={() => showRoster(false)} />}
      </div>
    </section>}
  </main>;
}
