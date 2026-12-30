import { useEffect, useRef, useState } from "react";
import { CORE_SET, type CorePlayerCard } from "../../engine/coreSet";
import { brandLogo } from "../brand";
import { useScene } from "../SceneReady";
import { interstellarCrops, playerArtUrl, playerCrops } from "../pixi/playerArtwork";
import "./playerLab.css";

const players = CORE_SET.filter((card): card is CorePlayerCard =>
  card.category === "Player" && card.id in interstellarCrops)
  .map(card => ({ ...playerCrops[card.id], id: card.id, card }))
  .sort((a, b) => Number(a.card.classification === "Elite") - Number(b.card.classification === "Elite"));
const ids = players.map(p => p.id);
const exit = () => location.assign(import.meta.env.BASE_URL);
const views = ["Painting", "Card", "Previous"] as const;
type View = typeof views[number];

function previousArt(card: CorePlayerCard) {
  const file = card.classification === "Elite" ? "branding/" + card.id :
    card.id === "core-003" ? "cards/gunner" : "cards/" + card.id;
  return import.meta.env.BASE_URL + "assets/" + file + ".webp";
}

// Show the exact square sampled in Pixi without allocating another texture.
function Crop({ entry }: { entry: typeof players[number] }) {
  return <svg className="study-crop" aria-label="Official battlefield crop" role="img"
    viewBox={[entry.x, entry.y, entry.size, entry.size].join(" ")}>
    <image href={playerArtUrl(entry.id)} width="780" height="600" />
  </svg>;
}

export default function PlayerLab() {
  const { art, standby } = useScene("players", ids, exit);
  const [index, setIndex] = useState(() => players.findIndex(p => location.hash === "#" + p.card.number));
  const [view, setView] = useState<View>("Painting");
  const modal = useRef<HTMLDialogElement>(null);
  const ready = !standby;
  const selected = players[index];

  useEffect(() => {
    if (!ready) return;
    const dialog = modal.current!;
    if (selected) {
      if (!dialog.open) dialog.showModal();
    } else dialog.close();
    history.replaceState(null, "", location.pathname + location.search + (selected ? "#" + selected.card.number : ""));
  }, [ready, selected]);

  if (standby) return standby;
  const cycle = (step: number) => setIndex(i => (i + step + players.length) % players.length);
  const face = selected && art?.get(selected.id)?.src;
  const source = selected && (view === "Previous" ? previousArt(selected.card) :
    view === "Card" && face ? face : playerArtUrl(selected.id));

  return <main className="player-lab bz-ui">
    <div className="study-page">
      <header>
        <button className="bz-nav bz-control" onClick={exit}>Menu</button>
        <img src={brandLogo} alt="Bloodzone" />
        <span>Official</span>
      </header>
      <h1>Player artwork</h1>
      {(["Standard", "Elite"] as const).map(group => <section key={group}>
        <h2>{group}</h2>
        <div className="study-grid">
          {players.map((entry, i) => entry.card.classification === group && <button key={entry.id}
            onClick={() => { setView("Painting"); setIndex(i); }}>
            <img src={playerArtUrl(entry.id)} alt="" />
            <span><Crop entry={entry} />{entry.card.name}<small>{entry.card.number}</small></span>
          </button>)}
        </div>
      </section>)}
    </div>
    <dialog className="study-detail" ref={modal} aria-labelledby="study-name"
      onCancel={e => { e.preventDefault(); setIndex(-1); }}
      onKeyDown={e => {
        if (e.key === "ArrowLeft") cycle(-1);
        if (e.key === "ArrowRight") cycle(1);
      }}>
      {selected && <>
        <header>
          <button className="bz-nav bz-control" onClick={() => setIndex(-1)}>Gallery</button>
          <h2 id="study-name" aria-live="polite">{selected.card.name}</h2>
          <span>{index + 1} / {players.length}</span>
        </header>
        <div className="study-stage">
          <img key={source} src={source} className="study-picture" data-view={view}
            alt={selected.card.name + " · " + view} />
        </div>
        <nav aria-label="Review controls">
          <button className="bz-nav bz-control" aria-label="Previous Player" onClick={() => cycle(-1)}>‹</button>
          {views.map(v => <button className="bz-nav bz-control" key={v} aria-pressed={view === v}
            disabled={v === "Card" && !face} onClick={() => setView(v)}>{v}</button>)}
          <button className="bz-nav bz-control" aria-label="Next Player" onClick={() => cycle(1)}>›</button>
        </nav>
      </>}
    </dialog>
  </main>;
}
