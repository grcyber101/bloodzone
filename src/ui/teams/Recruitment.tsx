import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { CORE_SET, coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { trade, type Club, type Opportunity } from "../../engine/teamProgress";
import { useScene } from "../SceneReady";
import { scenePaused, sceneTimeout } from "../sceneVisibility";
import { Stadium, type ChannelCue } from "../broadcast/Channel";
import { OfferStage } from "../draft/OfferStage";
import { DraftCardFace } from "../draft/DraftCard";
import { ConfirmAction } from "../draft/DraftSeriesOverview";
import { useRosterHand } from "../draft/useRosterHand";
import type { DraftNightSession } from "../draft/draftNightSession";
import { TeamRegistration } from "./TeamRegistration";
import { brandLogo } from "../brand";
import "../draft/draftChannel.css";
import "../draft/draftCelebration.css";
import "./franchise.css";
import "./trade.css";
import { FoilPack } from "./FoilPack";

const packFaces = CORE_SET.map(card => card.id);

type Id = CoreCard["id"];
function dealCard(slot: HTMLElement, from: DOMRect, width = from.width, tilt = "0rad") {
  const to = slot.getBoundingClientRect();
  slot.style.setProperty("--offer-x", from.left - to.left + (from.width - to.width)/2 + "px");
  slot.style.setProperty("--offer-y", from.top - to.top + (from.height - to.height)/2 + "px");
  slot.style.setProperty("--offer-scale", String(width / to.width));
  slot.style.setProperty("--offer-tilt", tilt);
  slot.dataset.dealt = "true";
}

type Props = {
  registration?: Omit<ComponentProps<typeof TeamRegistration>, "onSave" | "onRegister" | "cue">;
  club?: Club; offer?: Opportunity; roster: readonly Id[]; session: DraftNightSession; cue?: ChannelCue;
  onMenu: () => void; onDone?: () => boolean; onBack: () => void; initialTable?: boolean;
};

export function Recruitment(props: Props) {
  // Keep the original faces mounted while the authoritative save advances underneath the exchange.
  const [opening, setOpening] = useState(() => ({ offer: props.offer, roster: props.roster }));
  const { offer, roster } = opening;
  const { session, cue, onMenu, onDone, onBack } = props;
  const elite = !props.club && offer?.source !== "core-pack";
  const [unwrap, setUnwrap] = useState<"sealed" | "opening" | "dealt" | undefined>(
    props.club && !offer ? "sealed" : undefined);
  const packVisible = unwrap === "sealed" || unwrap === "opening";
  const packs = props.club?.unopened["core-pack"] ?? 0;
  const openingPack = useRef(false);
  const [phase, setPhase] = useState(!offer && elite ? "review" : props.initialTable ? "table" : "offers");
  const [incoming, choose] = useState<Id | undefined>(props.initialTable ? offer?.cards[0] : undefined);
  const [position, replace] = useState<number>();
  const fromHand = useRef<{ rect: DOMRect; width: number; angle: string } | null>(null);
  const returning = useRef<{ index: number; rect: DOMRect } | null>(null);
  const origin = useRef<DOMRect | null>(null);
  const [error, setError] = useState("");
  const target = useRef<HTMLButtonElement>(null);
  const flight = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLElement>(null);
  const { art, standby } = useScene(packVisible ? "foil" : "recruitment",
    packVisible ? packFaces : [...(offer?.cards ?? []), ...roster], onMenu);
  const table = phase === "table";
  const impact = phase === "impact";
  const review = phase === "review";
  const completed = impact || review;
  const editor = review && elite;
  const choice = incoming && position !== undefined ? { incoming, position } : undefined;
  const legal = offer && choice && trade(offer.owner, roster, offer, choice);
  const cards = (completed ? props.roster : roster).map((id, i) => ({ card: coreCardDefinition(id)!, position: i + 1 }));
  const { handZone, handRef, drag, inspected: peek, setInspected } = useRosterHand(cards, art, cue, {
    landing: impact ? position : undefined,
    drop: table ? {
      target, selected: position,
      legal: index => !!(offer && incoming && trade(offer.owner, roster, offer, { incoming, position: index })),
      select: selectOutgoing,
    } : undefined,
  });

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
    const stop = sceneTimeout(settle, elite ? 1790 : 2860);
    motion.addEventListener("change", settle);
    window.addEventListener("resize", settle);
    return () => {
      stop();
      motion.removeEventListener("change", settle);
      window.removeEventListener("resize", settle);
    };
  }, [impact, position, elite]);

  useEffect(() => () => cue?.("cut"), [cue]);

  useLayoutEffect(() => {
    const slot = flight.current;
    const from = origin.current;
    if (!table || !slot || !from) return;
    dealCard(slot, from);
  }, [table]);

  function handCard(index: number) {
    return stage.current?.querySelector<HTMLElement>(`[data-hand-index="${index}"]`)?.parentElement;
  }

  function selectOutgoing(index?: number, dragged = false) {
    const card = index === undefined || dragged ? null : handCard(index);
    fromHand.current = card ? {
      rect: card.getBoundingClientRect(), width: card.offsetWidth, angle: card.style.getPropertyValue("--hand-angle"),
    } : null;
    const outgoing = target.current?.querySelector<HTMLElement>(".draft-card-face");
    returning.current = outgoing && position !== undefined
      ? { index: position, rect: outgoing.getBoundingClientRect() } : null;
    if (card?.contains(document.activeElement)) target.current?.focus({ preventScroll: true });
    setInspected(null);
    setError("");
    replace(index);
    cue?.("card");
  }

  useLayoutEffect(() => {
    if (!table) return;
    const from = fromHand.current;
    const face = target.current?.querySelector<HTMLElement>(".draft-card-face");
    if (from && face) dealCard(face, from.rect, from.width, from.angle);
    fromHand.current = null;

    const previous = returning.current;
    returning.current = null;
    if (!previous || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const card = handCard(previous.index);
    if (!card) return;
    const to = card.getBoundingClientRect();
    const rect = previous.rect;
    card.style.setProperty("--return-x", rect.left - to.left + (rect.width - to.width)/2 + "px");
    card.style.setProperty("--return-y", rect.top - to.top + (rect.height - to.height)/2 + "px");
    card.style.setProperty("--return-scale", String(rect.width / card.offsetWidth));
    card.dataset.returning = "true";
    const clear = () => { delete card.dataset.returning; };
    card.addEventListener("animationend", clear, { once: true });
    return () => {
      card.removeEventListener("animationend", clear);
      clear();
    };
  }, [table, position]);

  function openPack() {
    if (openingPack.current || unwrap !== "sealed" || !props.club || scenePaused()) return;
    openingPack.current = true;
    if (!session.openPack(props.club)) {
      openingPack.current = false;
      setError("Pack not opened. Retry or reopen My Teams to check your save.");
      return;
    }
    const saved = session.getSnapshot().clubs.find(c => c.teamId === props.club!.teamId)?.offer;
    if (!saved) return onBack();
    setError("");
    setInspected(null);
    setOpening({ roster, offer: saved });
    setUnwrap(matchMedia("(prefers-reduced-motion: reduce)").matches ? "dealt" : "opening");
    cue?.("arm");
  }

  function confirm() {
    if (!table || !choice || !offer || !legal || scenePaused()) return;
    if (!session.confirmTrade(offer.owner, offer, choice)) {
      setError("Trade not saved. Retry or reopen from Menu to check the latest roster.");
      return;
    }
    setError("");
    cue?.(elite ? "deploy" : "signed");
    setPhase(matchMedia("(prefers-reduced-motion: reduce)").matches ? "review" : "impact");
  }

  function back() {
    if (!table) return onBack();
    origin.current = null;
    choose(undefined);
    replace(undefined);
    setError("");
    setPhase("offers");
  }

  if (standby) return standby;
  if (!completed && props.offer !== offer) return <main className="channel studio-replay">
    <p role="alert">Saved progress changed. Reopen your team to continue.</p><button onClick={onMenu}>Menu</button>
  </main>;
  const title = elite && !props.registration?.established ? (review ? "TEAM BRAND" : "SIGN AN ELITE") : undefined;
  const heading = packVisible ? "Trade Pack" : title ?? (elite ? "Team Registered!" : completed ? "Trade Complete!" : table ? "Trade Table" : "Trade Offers");
  return <main ref={stage} tabIndex={-1} aria-label={heading}
    className={`draft-screen pixi-app channel draft-channel trade-scene${editor ? "" : " bz-ui bay-layout"}`} data-phase={phase} data-unwrap={unwrap} data-gold={elite}
    onKeyDown={event => {
      if (event.key !== "Escape") return;
      if (peek !== null) setInspected(null);
      else if (!completed && !drag) back();
    }}>
    <Stadium backstage={impact ? "complete" : phase === "offers" ? "offer" : "idle"} />
    <header className={editor ? "recruitment-bar" : "recruitment-bar bz-masthead"}>
      <button className={editor ? undefined : "bz-nav bz-control"} onClick={onMenu}>Menu</button>
      {title && <h1 className={editor ? "registration-title" : "bz-identity"}>{title}</h1>}
      {(table || packVisible) && <button className="bz-nav bz-control" onClick={back}>Back</button>}
      {phase === "offers" && !packVisible && offer?.source === "core-pack" && <ConfirmAction className="bz-control bz-nav bz-danger"
        labels={["Decline Transfer", "Really decline?", "Confirm"]}
        onConfirm={() => {
          if (session.rejectPack(offer.owner, offer)) onBack();
          else setError("Could not save. Check your team and retry.");
        }} />}
    </header>
    {packVisible && <FoilPack offer={unwrap === "opening" ? offer : undefined} art={art} cue={cue} open={openPack}
      onSettled={setUnwrap} />}
    {phase === "offers" && offer && <div inert={packVisible} className="draft-board trade-showcase">
      <OfferStage handRef={handRef} onInspect={() => setInspected(null)}
        cards={offer.cards} art={art}
        onSelect={(id, button) => {
          origin.current = button.getBoundingClientRect();
          setInspected(null);
          choose(id);
          setPhase("table");
          cue?.("card");
        }} />
    </div>}
    {(table || impact) && incoming && <div className="trade-pair">
      <section>
        <h2 className="bz-functional">Incoming</h2>
        <div ref={flight} className="trade-arrival">
          <div className="draft-offer" role="img" aria-label={coreCardDefinition(incoming)!.name}>
            <DraftCardFace card={coreCardDefinition(incoming)!} art={art} />
          </div>
        </div>
      </section>
      <section>
        <h2 className="bz-functional">Outgoing</h2>
        <button ref={target} className="draft-offer trade-target" data-over={drag?.over}
          disabled={impact} aria-label={position === undefined ? "Select a card from your hand" : "Remove outgoing card"}
          onClick={() => {
            if (position !== undefined) selectOutgoing();
            else stage.current?.querySelector<HTMLButtonElement>("[data-hand-index]")?.focus();
          }}>
          {position === undefined ? <span aria-hidden="true">↑</span> :
            <DraftCardFace key={position} card={coreCardDefinition(roster[position])!} art={art} />}
        </button>
      </section>
    </div>}
    {review && elite && props.registration && <TeamRegistration {...props.registration} cue={cue}
      onSave={session.saveRegistration} onRegister={session.registerTeam} />}
    {completed && !elite && <div className="trade-win" role="status">
      <img src={brandLogo} alt="BLOODZONE" />
      <h1 className="draft-victory"><span>Trade</span><strong>Complete!</strong></h1>
    </div>}
    {phase === "offers" ? (!elite || error) && <div className="draft-dock bz-panel bz-functional">
      {error ? <p role="alert">{error}</p> : <>
        <p aria-live="polite">{packs} unopened {packs === 1 ? "pack" : "packs"}</p>
        <p className="trade-warning">Discard all four offers · No refund</p>
      </>}
    </div> : !(review && elite) && <div className="trade-actions bz-dock bay-actions">
      {error && <p role="alert">{error}</p>}
      {table && choice && <>
        {!error && !legal && <p role="status">Keep at least one Player on your team.</p>}
        <ConfirmAction key={position} className="arcade primary complete-enter bz-control"
          labels={[<span>Trade</span>, <span>Confirm</span>]} disabled={!legal || !!drag} onConfirm={confirm} />
      </>}
      {review && <button className="arcade primary complete-enter bz-control" onClick={() => {
        if (!onDone?.()) setError("Could not save. Please retry.");
      }}><span>Return to Team</span><i className="draft-sparkle" /></button>}
    </div>}
    <div className="trade-fan" inert={impact} data-show={props.registration?.established ? "opening" : undefined}>{handZone}</div>
    {drag && <div className="trade-drag" aria-hidden="true" style={{left:drag.x,top:drag.y}}>
      <DraftCardFace card={cards[drag.index].card} art={art} /></div>}
  </main>;
}
