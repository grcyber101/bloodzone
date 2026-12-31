import { useEffect, useRef, useState } from "react";
import { CORE_SET, type CoreCard, type CorePlayerCard, type CorePlayerId } from "../../engine/coreSet";
import { brandLogo } from "../brand";
import { Standby, useScene } from "../SceneReady";
import { preparePrint } from "../pixi/cardPrint";
import { statOrder } from "../pixi/cardPresentation";
import { printCards } from "../pixi/draftCardArt";
import { interstellarCrops, playerArtUrl, playerCrops } from "../pixi/playerArtwork";
import { profiles, studyPrint } from "./playerStudy";
import "./playerLab.css";

const review = new URLSearchParams(location.search).get("review") === "core";
const players = CORE_SET.filter((card): card is CorePlayerCard =>
  card.category === "Player" && (review || card.id in interstellarCrops))
  .map(card => ({ ...playerCrops[card.id], id: card.id, card }))
  .sort((a, b) => Number(a.card.classification === "Elite") - Number(b.card.classification === "Elite"));
const ids = players.map(p => p.id);
const exit = () => location.assign(import.meta.env.BASE_URL);
const views = review ? ["Live", "Trial", "Both"] as const : ["Painting", "Card", "Previous"] as const;
type View = typeof views[number];
const initialView = review ? "Trial" : "Painting";

// Keep study prints separate from the scene's shared face cache.
const studies = new Map<CoreCard["id"], HTMLImageElement>();
const prepareStudy: typeof preparePrint = async () => {
  const print = await preparePrint();
  return (node, card, shorthand) => print(node, studyPrint(card), profiles[card.id as CorePlayerId]?.code ?? shorthand);
};

function changeList(card: CorePlayerCard) {
  const { stats, cost } = profiles[card.id];
  const changes = cost ? [`Cost ${card.cost} → ${cost}`] : [];
  for (const key of statOrder) {
    if (stats?.[key] !== undefined) changes.push(`${key} ${card.effect.attributes[key]} → ${stats[key]}`);
  }
  return changes.length ? changes.join(" · ") : "Keep stats and abilities";
}

function previousArt(card: CorePlayerCard) {
  const file = card.classification === "Elite" ? "branding/" + card.id :
    card.id === "core-003" ? "cards/gunner" : "cards/" + card.id;
  return import.meta.env.BASE_URL + "assets/" + file + ".webp";
}

// Show the exact square sampled in Pixi without allocating another texture.
function Crop({ entry }: { entry: typeof players[number] }) {
  const width = entry.id === "core-011" ? 1040 : 780;
  return <svg className="study-crop" aria-label="Official battlefield crop" role="img"
    viewBox={[entry.x, entry.y, entry.size, entry.size].join(" ")}>
    <image href={playerArtUrl(entry.id)} width={width} height={width * 10 / 13} />
  </svg>;
}

export default function PlayerLab() {
  const { art, standby } = useScene("players", ids, exit);
  const [index, setIndex] = useState(() => players.findIndex(p => location.hash === "#" + p.card.number));
  const [view, setView] = useState<View>(initialView);
  const modal = useRef<HTMLDialogElement>(null);
  const [proofs, setProofs] = useState<"pending" | "ready" | "error">(review ? "pending" : "ready");
  useEffect(() => {
    if (standby || proofs !== "pending") return;
    let active = true;
    void printCards(ids, studies, prepareStudy).then(
      () => { if (active) setProofs("ready"); },
      () => { if (active) setProofs("error"); },
    );
    return () => { active = false; };
  }, [!!standby, proofs]);
  const ready = !standby && proofs === "ready";
  const selected = players[index];
  const profile = selected && profiles[selected.id];

  useEffect(() => {
    if (!ready) return;
    const dialog = modal.current!;
    if (selected) {
      if (!dialog.open) dialog.showModal();
    } else dialog.close();
    history.replaceState(null, "", location.pathname + location.search + (selected ? "#" + selected.card.number : ""));
  }, [ready, selected]);

  if (standby) return standby;
  if (!ready) return <Standby onExit={exit} retry={proofs === "error" ? () => setProofs("pending") : undefined} />;
  const cycle = (step: number) => setIndex(i => (i + step + players.length) % players.length);
  const face = selected && art?.get(selected.id)?.src;
  const source = selected && (view === "Previous" ? previousArt(selected.card) :
    view === "Card" && face ? face : playerArtUrl(selected.id));

  return <main className="player-lab bz-ui" data-review={review}>
    <div className="study-page">
      <header>
        <button className="bz-nav bz-control" onClick={exit}>Menu</button>
        <img src={brandLogo} alt="Bloodzone" />
        <span>{review ? "Study" : "Official"}</span>
      </header>
      <h1>{review ? "The starting line-up" : "Player artwork"}</h1>
      {review && <p className="study-intro">Pick a Player to compare the live card with the proposal.</p>}
      {(["Standard", "Elite"] as const).map(group => <section key={group}>
        <h2>{group}</h2>
        <div className="study-grid">
          {players.map((entry, i) => entry.card.classification === group && <button key={entry.id}
            onClick={() => { setView(initialView); setIndex(i); }}>
            <img src={playerArtUrl(entry.id)} alt="" />
            <span><Crop entry={entry} />{review ? <b>{profiles[entry.id].name}
              <em>{entry.card.classification === "Elite" ? "Elite" : entry.card.name}{profiles[entry.id].stats && " · Stat trial"}</em>
            </b> : entry.card.name}<small>{entry.card.number}</small></span>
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
          <h2 id="study-name" aria-live="polite">{review ? profile.name : selected.card.name}</h2>
          <span>{index + 1} / {players.length}</span>
        </header>
        <div className="study-stage" data-pair={view === "Both"}>
          {review ? <>
            {view !== "Trial" && <img src={face || source} className="study-picture" data-view="Live"
              alt={selected.card.name + " · Live"} />}
            {view !== "Live" && <img src={studies.get(selected.id)?.src} className="study-picture" data-view="Proposal"
              alt={profile.name + " · Proposal"} />}
          </> : <img key={source} src={source} className="study-picture" data-view={view}
            alt={selected.card.name + " · " + view} />}
        </div>
        <nav aria-label="Review controls">
          <button className="bz-nav bz-control" aria-label="Previous Player" onClick={() => cycle(-1)}>‹</button>
          {views.map(v => <button className="bz-nav bz-control" key={v} aria-pressed={view === v}
            disabled={!face && (v === "Live" || v === "Both" || v === "Card")} onClick={() => setView(v)}>{v}</button>)}
          <button className="bz-nav bz-control" aria-label="Next Player" onClick={() => cycle(1)}>›</button>
        </nav>
        {review && <section className="study-profile">
          <h3>#{selected.card.number} · {selected.card.classification === "Elite" ? "Elite" : selected.card.name + " · " + profile.code}</h3>
          <p>{profile.story}</p>
          <h3>{view === "Live" ? "Live tactics" : changeList(selected.card)}</h3>
          <p>{view === "Live" ? profile.livePlay ?? profile.play : profile.play}</p>
        </section>}
      </>}
    </dialog>
  </main>;
}
