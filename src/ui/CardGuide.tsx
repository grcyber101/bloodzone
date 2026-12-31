import { useEffect, useRef, useState } from "react";
import { CORE_SET, type CoreCard } from "../engine/coreSet";
import { abilityDescription } from "../engine/abilities";
import { runtimeCardDefinition } from "../engine/cardDefinitions";
import { profiles } from "./coreProfiles";
import { prepareScene, printedFaces } from "./sceneAssets";
import "./cardGuide.css";

const categories = ["Standard", "Elite", "Arena", "Special"] as const;
const group = (card: CoreCard) => card.category === "Player" ? card.classification : card.category;
const cards = categories.flatMap(category => CORE_SET.filter(card => group(card) === category));

const tips: Record<Exclude<CoreCard, { category: "Player" }>["id"], string> = {
  "core-016": "Cut across a firing lane before a rival can shoot. Check that your own marksman still has a clear angle.",
  "core-017": "Divide the pit lengthways. Leave a route around the end for a fast Player to slip past.",
  "core-028": "Block a corner with the square footprint. Every playable tile must stay connected.",
  "core-021": "Armour raises both current and maximum Defence. A wounded Feedback keeps Enrage.",
  "core-022": "Give Iris Vane a permanent seventh point of Attack. One clean hit can now knock out Luma Lag.",
  "core-023": "Shield Bront before a heavy hit. Counter can still hurt the attacker even when Bront takes no damage.",
  "core-024": "Save it for a wounded teammate. Healing Feedback all the way to full Defence also ends Enrage.",
  "core-025": "Freeze the marksman behind a guard. Freezing the guard leaves Cover in effect.",
};

function rules(card: CoreCard) {
  if (card.category !== "Player") return runtimeCardDefinition(card.id)!.description;
  const { attack, movement, range, defence } = card.effect.attributes;
  return `Attack ${attack}, movement ${movement}, range ${range}, defence ${defence}. ` +
    (card.effect.abilities.map(abilityDescription).join(". ") || card.description);
}

export function CardGuide() {
  const [index, setIndex] = useState(0);
  const [retry, setRetry] = useState(0);
  const [ready, setReady] = useState<{ id: string; failed: boolean }>();
  const start = useRef<{ x: number; y: number } | null>(null);
  const card = cards[index];
  const category = group(card);
  const profile = card.category === "Player" ? profiles[card.id] : undefined;
  const step = (by: number) => setIndex(i => (i + by + cards.length) % cards.length);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowLeft") step(-1);
      if (event.key === "ArrowRight") step(1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    let active = true;
    const { id } = card;
    // Use the shared Pixi print, then warm the next page with no speculative roster changes.
    void prepareScene("players", [id]).then(() => {
      if (!active) return;
      setReady({ id, failed: false });
      void prepareScene("players", [cards[(index + 1) % cards.length].id], "low").catch(() => {});
    }, () => { if (active) setReady({ id, failed: true }); });
    return () => { active = false; };
  }, [card, index, retry]);
  const face = printedFaces.get(card.id);
  const failed = ready?.id === card.id && ready.failed;
  return <section className="card-guide" data-kind={category}>
    <nav aria-label="Card types">{categories.map(kind =>
      <button className="bz-control bz-nav" key={kind} aria-pressed={kind === category}
        onClick={() => setIndex(cards.findIndex(c => group(c) === kind))}>{kind}</button>)}</nav>
    <div className="guide-stage">
      <button className="bz-control bz-nav" aria-label="Previous card" onClick={() => step(-1)}>‹</button>
      <div className="guide-print" onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { x: e.clientX, y: e.clientY };
      }} onPointerCancel={() => { start.current = null; }} onPointerUp={e => {
        if (!start.current || !e.isPrimary) return;
        const dx = e.clientX - start.current.x;
        if (Math.abs(dx) > Math.max(36, Math.abs(e.clientY - start.current.y) * 1.3)) step(dx < 0 ? 1 : -1);
        start.current = null;
      }}>
        {face ? <img draggable={false} src={face.src} alt="" /> : !failed && <span>{card.name}</span>}
      </div>
      <button className="bz-control bz-nav" aria-label="Next card" onClick={() => step(1)}>›</button>
    </div>
    <article aria-live="polite" aria-atomic="true">
      <h2>{card.name}<small>{profile?.role ?? category} · {index + 1}/{cards.length}</small></h2>
      <p className={face ? "sr-only" : undefined}>{card.cost} Actions. {rules(card)}</p>
      {failed && !face && <button className="bz-control bz-nav" onClick={() => {
        setReady(undefined); setRetry(v => v + 1);
      }}>Retry illustration</button>}
      {profile && <p>{profile.story}</p>}
      <p>{card.category === "Player" ? profiles[card.id].play : tips[card.id]}</p>
    </article>
  </section>;
}
