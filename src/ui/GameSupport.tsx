import { useEffect, useRef, useState } from "react";
import { createBattle } from "../engine/battle";
import type { Battle } from "../engine/types";
import { RULES } from "../engine/config";
import { CardGuide } from "./CardGuide";
import { HowToPlay } from "./HowToPlay";
import { MatchPreferenceControls, useMatchPreferences } from "./matchPreferences";
import { useMatchAudio } from "./pixi/useMatchAudio";
import { FranchiseFrame } from "./teams/FranchiseIdentity";
import "./teams/franchise.css";

export function trainingMatch() {
  // Fixed hands allow either the Cover or Inspire opening. Use normal combat and income.
  const hand = (...ids: string[]) => ids.map(number => "core-" + number);
  return createBattle(RULES.width, RULES.height, { core: {
    blue: hand("005", "007","008", "001","004", "003","026", "016","023", "024"),
    red: hand("004", "001","002", "007","003", "026","009", "021","024", "017"),
  } });
}

export function GameSupport({ screen, playtest, onMenu, onTrain }: {
  screen: "help" | "settings"; playtest: boolean; onMenu: () => void; onTrain: (initial: Battle) => void;
}) {
  const [guide, setGuide] = useState(false);
  const openGuide = useRef<HTMLButtonElement>(null);
  const returning = useRef(false);
  useEffect(() => {
    if (guide) returning.current = true;
    else if (returning.current) openGuide.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") guide ? setGuide(false) : onMenu();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guide, onMenu]);
  if (guide) return <FranchiseFrame utility back title="Card Guide" onMenu={() => setGuide(false)}>
    <CardGuide />
  </FranchiseFrame>;
  return <FranchiseFrame utility title={screen === "help" ? "How to Play" : "Settings"} onMenu={onMenu}>
    {screen === "help" ? <>
      <section className="first-match" aria-label="Learn the game">
        <h2>Your first match</h2>
        <p>Practise with a loan team. Training ends when you leave. Your team and record stay untouched.</p>
        <p>Start with <b>Iris Vane</b>. Put <b>Mr Velvet</b> beside her for Cover or <b>Rook Raye</b> for extra Attack.</p>
        <div>
          <button className="arcade primary bz-control" onClick={() => onTrain(trainingMatch())}><span>Train now</span></button>
          <button ref={openGuide} className="bz-nav bz-control" onClick={() => setGuide(true)}>Card guide</button>
        </div>
      </section>
      <HowToPlay />
    </> : <Settings playtest={playtest} />}
  </FranchiseFrame>;
}

function Settings({ playtest }: { playtest: boolean }) {
  const preferences = useMatchPreferences(playtest);
  const audio = useMatchAudio(false, playtest);
  return <div className="debug-content"><MatchPreferenceControls preferences={preferences} audio={audio} /></div>;
}
