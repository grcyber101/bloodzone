import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { trade, type Opportunity } from "../../engine/teamProgress";
import { useScene } from "../SceneReady";
import { scenePaused, sceneTimeout } from "../sceneVisibility";
import { Stadium, type ChannelCue } from "../broadcast/Channel";
import { CardInspectionDialog } from "../draft/CardInspectionDialog";
import { DraftCardFace } from "../draft/DraftCard";
import { useRosterHand } from "../draft/useRosterHand";
import type { DraftNightSession } from "../draft/draftNightSession";
import { brandLogo } from "../brand";
import "../draft/draftChannel.css";
import "../draft/draftCelebration.css";
import "./franchise.css";
import "./trade.css";

type Id = CoreCard["id"];
type Inspection = { id: Id; position?: number; readOnly?: boolean };
type Props = {
  offer?: Opportunity; roster: readonly Id[]; session: DraftNightSession; cue?: ChannelCue;
  onMenu: () => void; onDone: () => boolean; onBack: () => void; initialTable?: boolean;
};

export function Recruitment(props: Props) {
  // Keep the original faces mounted while the authoritative save advances underneath the exchange.
  const [opening] = useState(() => ({ offer: props.offer, roster: props.roster }));
  const { offer, roster } = opening;
  const { session, cue, onMenu, onDone, onBack } = props;
  const elite = offer?.source !== "core-pack";
  const [phase, setPhase] = useState(!offer ? "review" : props.initialTable ? "table" : "offers");
  const [incoming, choose] = useState<Id | undefined>(props.initialTable ? offer?.cards[0] : undefined);
  const [position, replace] = useState<number>();
  const [inspected, inspect] = useState<Inspection>();
  const refusedAt = useRef(0);
  const [refusing, refuse] = useState(false);
  const [error, setError] = useState("");
  const target = useRef<HTMLButtonElement>(null);
  const flight = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLElement>(null);
  const { art, standby } = useScene("recruitment", [...(offer?.cards ?? []), ...roster], onMenu);
  const table = phase === "table";
  const impact = phase === "impact";
  const review = phase === "review";
  const completed = impact || review;
  const choice = incoming && position !== undefined ? { incoming, position } : undefined;
  const legal = offer && choice && trade(offer.owner, roster, offer, choice);
  const cards = (completed ? props.roster : roster).map((id, i) => ({ card: coreCardDefinition(id)!, position: i + 1 }));
  const { handZone, drag, inspected: peek, setInspected } = useRosterHand(cards, art, cue, undefined, table ? {
    target, selected: position,
    legal: index => !!(offer && incoming && trade(offer.owner, roster, offer, { incoming, position: index })),
    inspect: index => inspect({ id: roster[index], position: index }),
    select: index => { replace(index); cue?.("card"); },
  } : undefined, impact ? position : undefined);

  useEffect(() => {
    if (standby) return;
    stage.current?.focus({ preventScroll: true });
  }, [phase, !!standby]);

  useLayoutEffect(() => {
    if (!impact) return;
    const settle = () => setPhase("review");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const source = flight.current;
    const destination = stage.current?.querySelector<HTMLElement>(`[data-hand-index="${position}"]`)?.parentElement;
    if (!source || !destination || motion.matches) return settle();
    const from = source.getBoundingClientRect();
    const to = destination.getBoundingClientRect();
    source.style.setProperty("--dx", to.left + to.width/2 - from.left - from.width/2 + "px");
    source.style.setProperty("--dy", to.top + to.height/2 - from.top - from.height/2 + "px");
    source.style.setProperty("--shrink", String(destination.offsetWidth / source.offsetWidth));
    source.style.setProperty("--tilt", destination.style.getPropertyValue("--hand-angle"));
    const stop = sceneTimeout(settle, 2860);
    motion.addEventListener("change", settle);
    window.addEventListener("resize", settle);
    return () => {
      stop();
      motion.removeEventListener("change", settle);
      window.removeEventListener("resize", settle);
    };
  }, [impact, position]);

  useEffect(() => () => cue?.("cut"), [cue]);

  function confirm() {
    if (!table || !choice || !offer || !legal || scenePaused()) return;
    if (!session.confirmTrade(offer.owner, offer, choice)) {
      setError("Trade not saved. Retry or reopen from Menu to check the latest roster.");
      return;
    }
    setError("");
    cue?.("signed");
    setPhase(matchMedia("(prefers-reduced-motion: reduce)").matches ? "review" : "impact");
  }

  function back() {
    if (!table) return onBack();
    choose(undefined);
    replace(undefined);
    setError("");
    setPhase("offers");
  }

  if (standby) return standby;
  if (!completed && props.offer !== offer) return <main className="channel studio-replay">
    <p role="alert">Saved progress changed. Reopen your team to continue.</p><button onClick={onMenu}>Menu</button>
  </main>;
  const heading = completed ? (elite ? "Signed!" : "Trade Complete!") : table ? "Trade Table" : elite ? "Meet the Elites!" : "Trade Offers";
  return <main ref={stage} tabIndex={-1} aria-label={heading}
    className="draft-screen pixi-app channel draft-channel trade-scene" data-phase={phase} data-gold={elite}
    onKeyDown={event => {
      if (event.key !== "Escape" || inspected) return;
      if (peek !== null) setInspected(null);
      else if (refusing) refuse(false);
      else if (!completed && !drag) back();
    }}>
    <Stadium backstage={impact ? "complete" : phase === "offers" ? "offer" : "idle"} />
    <header className="recruitment-bar">
      <button onClick={onMenu}>Menu</button>
      {!completed && <button onClick={back}>{table ? "Offers" : "Back"}</button>}
    </header>
    {!completed && <h1>{heading}</h1>}
    {phase === "offers" && offer && <div className="trade-showcase">
      <div className="draft-offers" aria-label="Trade Offers">
        {offer.cards.map(id => {
          const card = coreCardDefinition(id)!;
          return <button className="draft-offer" aria-label={`Inspect ${card.name}`} key={id}
            onClick={() => { refuse(false); cue?.("card"); inspect({ id }); }}>
            <DraftCardFace card={card} art={art} />
          </button>;
        })}
      </div>
    </div>}
    {(table || impact) && incoming && <div className="trade-pair">
      <section>
        <h2>Incoming</h2>
        <div ref={flight} className="trade-arrival">
          <button className="draft-offer" disabled={impact} aria-label="Inspect incoming card"
            onClick={() => inspect({ id: incoming, readOnly: true })}>
            <DraftCardFace card={coreCardDefinition(incoming)!} art={art} />
          </button>
        </div>
      </section>
      <section>
        <h2>Outgoing</h2>
        <button ref={target} className="draft-offer trade-target" data-over={drag?.over}
          disabled={impact} aria-label={position === undefined ? "Select a card from your hand" : "Remove outgoing card"}
          onClick={() => {
            if (position !== undefined) { setError(""); replace(undefined); }
            else stage.current?.querySelector<HTMLButtonElement>("[data-hand-index]")?.focus();
          }}>
          {position === undefined ? <span>↑<br/>Drag here<br/>or tap a card<br/>in your hand</span> :
            <DraftCardFace card={coreCardDefinition(roster[position])!} art={art} />}
        </button>
      </section>
    </div>}
    {completed && <div className="trade-win" role="status">
      <img src={brandLogo} alt="BLOODZONE" />
      <h1 className="draft-victory">{elite ? <strong>Signed!</strong> : <><span>Trade</span><strong>Complete!</strong></>}</h1>
    </div>}
    <div className="trade-actions">
      {error && <p role="alert">{error}</p>}
      {phase === "offers" && (elite ? <p>Inspect an Elite to start your trade</p> : refusing ? <>
        <p>Discard all four offers? No pack refund.</p>
        <div><button onClick={() => refuse(false)}>Cancel</button>
          <button onClick={() => {
            if (performance.now() - refusedAt.current < 350) return;
            if (offer && session.rejectPack(offer.owner, offer)) onBack();
            else setError("Could not save refusal. Check your team and retry.");
          }}>Confirm refusal</button></div>
      </> : <button onClick={() => { refusedAt.current = performance.now(); refuse(true); }}>Refuse Trade</button>)}
      {table && <>
        {!error && <p role="status">{choice ? legal ?
          `#${choice.position + 1} ${coreCardDefinition(roster[choice.position])!.name} will leave permanently. Tap outgoing to remove.` :
          "Keep at least one Player on your team." : "Choose a card from your team roster"}</p>}
        <button className="arcade primary complete-enter" disabled={!legal || !!drag} onClick={confirm}>
          <span>Confirm Trade</span></button>
      </>}
      {review && <button className="arcade primary complete-enter" onClick={() => {
        if (!onDone()) setError("Could not save. Please retry.");
      }}><span>{elite ? "Create Team Identity!" : "Return to Team"}</span><i className="draft-sparkle" /></button>}
    </div>
    {phase !== "offers" && <div className="trade-fan" inert={impact}>{handZone}</div>}
    {drag && <div className="trade-drag" aria-hidden="true" style={{left:drag.x,top:drag.y}}>
      <DraftCardFace card={cards[drag.index].card} art={art} /></div>}
    {inspected && <CardInspectionDialog card={coreCardDefinition(inspected.id)!} art={art} onClose={() => inspect(undefined)}>
      {!inspected.readOnly && <button className="franchise-primary" onClick={() => {
        if (inspected.position !== undefined) replace(inspected.position);
        else { choose(inspected.id); setPhase("table"); }
        cue?.("card");
        inspect(undefined);
      }}>{inspected.position === undefined ? "Select incoming" : "Select outgoing"}</button>}
    </CardInspectionDialog>}
  </main>;
}
