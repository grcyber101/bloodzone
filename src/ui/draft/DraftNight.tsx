import { observeVisibility, scenePaused, sceneTimeout } from "../sceneVisibility";
import { usePrediction, useScene } from "../SceneReady";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent } from "react";
import { CORE_DECK_SIZE, coreCardDefinition } from "../../engine/coreSet";
import { FOUNDATION_PICKS, type TeamDraftState } from "../../engine/teamDraft";
import { ChannelTitle, Stadium, type ChannelCue } from "../broadcast/Channel";
import "./draftChannel.css";
import "./draftCelebration.css";
import "./roadToPrimeTime.css";
import { Performance } from "../broadcast/Performance";
import { cardPreviewPlacement, cardPreviewSize, handPlacement, sceneWidth, skimCardIndex } from "../pixi/layout";
import { DraftCardFace, DraftCardReadout, draftCardType } from "./DraftCard";
import { cardPose, DraftPickEffect, type DraftPickTransition } from "./DraftPickEffect";
import { DraftSeriesOverview } from "./DraftSeriesOverview";
import { draftedRoster, type DraftCardId, type DraftNightSession } from "./draftNightSession";
import { draftNightScript } from "./draftNightScript";

type HandGesture = { pointerId: number; x: number; index: number; inspecting: boolean; timer: number };

export function DraftNight({ onCue, session, onExit, onNextMatch, onEnterArena, onRegister }: {
  onCue?: ChannelCue;
  session: DraftNightSession; onExit: () => void; onNextMatch?: () => void; onEnterArena?: () => void; onRegister?: () => void;
}) {
  const { series, notice, arenaIssue, resultId, registration, pendingReview } = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const draft = series?.status === "disbanded" && series.reason === "voluntary" ? null : series?.draft ?? null;
  const [confirmReset, setConfirmReset] = useState(false);
  const [inspected, setInspected] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const [transition, setTransition] = useState<DraftPickTransition | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [lastPick, setLastPick] = useState<TeamDraftState>();
  const gesture = useRef<HandGesture>(null);
  const lastPointerPick = useRef(-Infinity);
  const heading = useRef<HTMLHeadingElement>(null);
  const offers = useRef<HTMLDivElement>(null);
  const previewPressed = useRef(false);
  const inspectedTrigger = useRef<HTMLButtonElement>(null);
  const incomingCard = useRef<HTMLLIElement>(null);
  const pickCount = draft?.picks.length ?? 0;
  const foundations = draft?.rules === "foundations" && pickCount < FOUNDATION_PICKS;
  const roster = draft ? draftedRoster(draft) : [];
  const chosen = inspected === null ? undefined : roster[inspected];
  const preview = inspected === null ? undefined : cardPreviewPlacement(handPlacement(inspected, pickCount));
  const offer = draft?.offer;
  const blocked = notice === "corrupt" || notice === "incompatible";
  const destination = !pendingReview && draft && series && series.status !== "drafting" ? series : undefined;
  const name = blocked || destination?.status === "qualified" ? "franchise" :
    destination ? "road" : draft ? "recruitment" : "welcome";
  const { art, standby, failed } = useScene(name, blocked ? [] : [...(draft?.picks ?? []), ...(offer ?? [])], onExit);
  // Keep the live bay through the deal, including pick ten and roster review.
  // A restored or externally replaced draft still needs the normal entry gate.
  const waiting = !!standby && !transition;
  const betweenPicks = waiting && !failed && !destination && draft === lastPick;
  const review = pendingReview && series && !transition && !waiting && !blocked ? series : undefined;
  const overview = transition || betweenPicks ? undefined : destination;
  const title = overview?.status === "qualified" ? "Qualified!" : "Qualifying";
  const channel = !overview && !blocked;
  const performing = channel && !draft;
  const road = !!overview && overview.status !== "qualified" && !blocked;
  const lighting = transition ? (pickCount === CORE_DECK_SIZE ? "complete" : "pick") : waiting ? "idle" : "offer";
  usePrediction(waiting || blocked ? undefined : performing ? "recruitment" :
    road && series?.status === "active" ? "arena" : pendingReview || (offer && pickCount >= 8) ? "road" : offer ? "offers" : undefined);
  const finishDesk = useCallback(() => {
    session.start();
  }, [session]);
  const finishPick = useCallback(() => {
    setTransition(null);
    // Only the final card flight can trigger the show. Restored reviews start settled.
    if (pendingReview && !scenePaused() && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      setCelebrating(true);
  }, [pendingReview]);

  useEffect(() => {
    if (!celebrating || !review) return;
    const settle = () => setCelebrating(false);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const stop = sceneTimeout(settle, 3300);
    motion.addEventListener("change", settle);
    onCue?.("draft-complete");
    return () => {
      stop();
      motion.removeEventListener("change", settle);
      onCue?.("cut");
    };
  }, [review, celebrating, onCue]);

  useEffect(() => {
    function cancelGesture() {
      if (!gesture.current) return;
      window.clearTimeout(gesture.current.timer);
      gesture.current = null;
      setHeld(false);
      setInspected(null);
    }
    function onVisibility() { if (scenePaused()) { cancelGesture(); setCelebrating(false); } }
    window.addEventListener("blur", cancelGesture);
    window.addEventListener("resize", cancelGesture);
    const unsubscribe = observeVisibility(onVisibility);
    return () => {
      window.clearTimeout(gesture.current?.timer);
      window.removeEventListener("blur", cancelGesture);
      window.removeEventListener("resize", cancelGesture);
      unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (draft) heading.current?.focus({ preventScroll: true });
  }, [draft, pickCount, title, waiting, review]);

  function pick(shown: TeamDraftState, id: DraftCardId, detail: number) {
    const now = performance.now();
    if (transition || gesture.current || detail > 1 || (detail && now - lastPointerPick.current < 240)) return;
    const buttons = offers.current?.querySelectorAll<HTMLButtonElement>(".draft-offer");
    const cards = buttons && shown.offer?.length === buttons.length && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? shown.offer.map((id, index) => ({ id, pose: cardPose(buttons[index]) }))
      : undefined;
    const next = session.pick(shown, id);
    if (!next) return;
    setLastPick(next);
    onCue?.("deploy");
    if (cards) setTransition({ chosen: id, cards });
    if (detail) lastPointerPick.current = now;
    setInspected(null);
  }

  function pressHand(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || !event.isPrimary || gesture.current || !(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>("[data-hand-index]");
    if (!button) return;
    const index = Number(button.dataset.handIndex);
    if (road) inspectedTrigger.current = button;
    const next: HandGesture = {
      pointerId: event.pointerId, x: event.clientX, index, inspecting: false,
      timer: window.setTimeout(() => {
        if (gesture.current !== next) return;
        next.inspecting = true;
        setHeld(true);
        setInspected(index);
      }, 180),
    };
    gesture.current = next;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function skimHand(event: PointerEvent<HTMLElement>) {
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId ||
        (!active.inspecting && Math.abs(event.clientX - active.x) < 8)) return;
    window.clearTimeout(active.timer);
    active.inspecting = true;
    const bounds = event.currentTarget.getBoundingClientRect();
    setHeld(true);
    setInspected(skimCardIndex((event.clientX - bounds.left) * sceneWidth / bounds.width, pickCount));
  }

  function releaseHand(event: PointerEvent<HTMLElement>, cancelled = false) {
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return;
    window.clearTimeout(active.timer);
    gesture.current = null;
    setHeld(false);
    if (active.inspecting || cancelled) setInspected(null);
    else {
      if (road) onCue?.("card");
      setInspected(previous => previous === active.index ? null : active.index);
    }
  }

  function closeInspection() {
    previewPressed.current = false;
    setInspected(null);
    requestAnimationFrame(() => inspectedTrigger.current?.focus({ preventScroll: true }));
  }

  if (waiting && !betweenPicks) return standby;

  const hand = <ol className="draft-hand" aria-label="Team roster"
    onPointerDown={pressHand} onPointerMove={skimHand} onPointerUp={releaseHand}
    onContextMenu={(event) => event.preventDefault()}
    onPointerCancel={(event) => releaseHand(event, true)}
    onLostPointerCapture={(event) => releaseHand(event, true)}>
    {roster.map(({ card, position }, index) => {
      const resting = handPlacement(index, pickCount);
      const incoming = !!transition && position === pickCount;
      return <li key={position} ref={incoming ? incomingCard : undefined}
        className={incoming ? "draft-hand-incoming" : index === inspected ? "draft-hand-active" : undefined}
        style={{ left: `${resting.x / sceneWidth * 100}%`,
          top: `calc(4px + ${(resting.y - handPlacement(0, 1).y) / sceneWidth * 100}cqw)`,
          "--pick": index, "--hand-angle": `${resting.rotation}rad` } as CSSProperties}>
        <button type="button" data-hand-index={index} aria-pressed={index === inspected}
          aria-label={`Inspect drafted pick ${position}, ${card.name}, ${draftCardType(card)}`}
          onClick={(event) => {
            if (road) inspectedTrigger.current = event.currentTarget;
            if (event.detail === 0) setInspected((previous) => previous === index ? null : index);
          }}>
          <DraftCardFace card={card} art={art} />
        </button>
      </li>;
    })}
  </ol>;

  const roadRoster = road && <section className="road-roster" aria-label="Team roster">
    <h3>Team roster</h3>
    {hand}
  </section>;

  return (
    <main className={channel ? "draft-screen pixi-app channel draft-channel" : road ? "draft-screen pixi-app channel road-channel" : "draft-screen pixi-app"} aria-label={title}
      data-draft={review ? celebrating ? "celebrate" : "ready" : undefined}
      style={channel || road ? undefined : { backgroundImage: `url(${import.meta.env.BASE_URL}assets/broadcast/draft-night.webp)` }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || inspected === null) return;
        if (road) closeInspection();
        else setInspected(null);
      }}>
      {!performing && (channel || road) && <Stadium backstage={channel ? lighting : undefined} road={road} />}
      <div hidden={performing} inert={road && !!chosen}>
        {channel ? <h1 className="sr-only">Qualifying</h1> : road ? <header className="draft-mast road-mast">
          <ChannelTitle road />
          <button type="button" onClick={onExit} aria-label="Main menu">Menu</button>
        </header> : <header className="draft-header">
          <span className="live-bug"><i aria-hidden="true" /> LIVE</span>
          <h1>{title}</h1>
          <button type="button" onClick={onExit} aria-label="Main menu">Menu</button>
        </header>}
        {notice === "unavailable" && <p className="draft-save-notice" role="status">Saving is unavailable. Keep this tab open to retain your latest progress.</p>}
        {notice === "changed" && <p className="draft-save-notice" role="status">Your Qualifying progress changed in another tab. The current save has been loaded.</p>}
      </div>
      {blocked ? (
        <div className="draft-board">
          <section className="draft-series-overview" aria-label="Qualifying save">
            <p role="status">{notice === "incompatible" ? "This save requires a compatible version of BLOODZONE." :
              "The Qualifying save could not be read."}</p>
            {notice === "corrupt" && (confirmReset ? (
              <div className="draft-series-confirm" role="group" aria-label="Confirm save replacement">
                <button type="button" autoFocus onClick={() => setConfirmReset(false)}>Keep save</button>
                <button type="button" onClick={() => {
                  session.resetCorruptSave();
                  setConfirmReset(false);
                }}>Replace save</button>
              </div>
            ) : <button type="button" onClick={() => setConfirmReset(true)}>Replace unreadable save</button>)}
          </section>
        </div>
      ) : !draft ? (
        <Performance script={draftNightScript.intro} curtainCall={draftNightScript.curtainCall}
          cue={onCue} onComplete={finishDesk} onExit={onExit} />
      ) : (
        <section className={overview ? "draft-night draft-series" : "draft-night"} aria-label={overview ? "Qualifying matches" : review ? "Review your roster" : "Draft your roster"}>
          {!overview && <header className="recruitment-bar">
            <button type="button" onClick={onExit} aria-label="Main menu">Menu</button>
            {!review && <div className="draft-readout">
              <p className="draft-stage">{draft.rules !== "foundations" ? "Draft" : foundations ? "Standard Players" : "Mixed picks"}</p>
              <h2 ref={heading} tabIndex={-1}>{`Pick ${offer ? pickCount + 1 : pickCount} of ${CORE_DECK_SIZE}`}</h2>
              <progress aria-label="Cards drafted" value={pickCount} max={CORE_DECK_SIZE} />
            </div>}
          </header>}
          <div className="draft-board" aria-busy={!!transition || betweenPicks} inert={road && !!chosen && !held}>
            {review ? <h2 className="draft-victory" ref={heading} tabIndex={-1}>
              <span>Draft</span> <strong>Complete!</strong>
            </h2> : overview ? (
              <DraftSeriesOverview key={overview.id} series={overview} onNextMatch={onNextMatch} onEnterArena={onEnterArena} arenaIssue={arenaIssue}
                onRegister={onRegister} registrationStarted={!!registration} roster={roadRoster || undefined}
                resultId={resultId} onContinue={() => resultId && session.acknowledgeResult(resultId)} onNewDraft={session.start}
                onDisband={() => {
                  if (session.disband(overview)) onExit();
                }} />
            ) : transition || betweenPicks ? null : offer ? (
              <div className="draft-offers" aria-label="Offered cards" ref={offers} key={pickCount}>
                {offer.map((id) => {
                  const card = coreCardDefinition(id)!;
                  return <button type="button" className="draft-offer" key={id}
                    aria-label={`Draft ${card.name}, ${draftCardType(card)}, ${card.cost} ${card.cost === 1 ? "Action" : "Actions"}`}
                    onKeyDown={(event) => {
                      if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
                    }}
                    onClick={(event) => pick(draft, id, event.detail)}>
                    <DraftCardFace card={card} art={art} />
                  </button>;
                })}
              </div>
            ) : null}
          </div>
          {!road && <>
            {review ? <button type="button" className="arcade primary complete-enter"
              onKeyDown={event => { if (event.repeat) event.preventDefault(); }}
              onClick={() => { if (session.enterRoad(review)) { setCelebrating(false); onCue?.("switch"); } }}>
              <span>Enter the Bloodzone</span>
              <i className="draft-sparkle" aria-hidden="true" />
            </button> : <div className="draft-dock">
              <p>Team roster <strong>{pickCount}/{CORE_DECK_SIZE}</strong></p>
            </div>}
            <div className="draft-hand-zone">
              {hand}
              {chosen && preview && <div className={held ? "draft-peek draft-peek-held" : "draft-peek"}
                style={{ left: `${preview.x / sceneWidth * 100}%`,
                  "--preview-width": `${preview.scale * cardPreviewSize.width / sceneWidth * 100}cqw` } as CSSProperties}>
                {held ? <DraftCardFace card={chosen.card} art={art} /> :
                  <button type="button" onClick={() => setInspected(null)} aria-label={`Close ${chosen.card.name} preview`}
                    aria-describedby="draft-card-readout">
                    <DraftCardFace card={chosen.card} art={art} />
                  </button>}
                <DraftCardReadout card={chosen.card} />
              </div>}
            </div>
          </>}
          {road && held && chosen && <div className="road-inspect held"><span><DraftCardFace card={chosen.card} art={art} /></span></div>}
          {road && !held && chosen && <button className="road-inspect" type="button" autoFocus
            // A touch click can be retargeted to this overlay after the fan's pointerup.
            onPointerDown={() => { previewPressed.current = true; }}
            onPointerCancel={() => { previewPressed.current = false; }}
            onClick={event => { if (!event.detail || previewPressed.current) closeInspection(); }}
            aria-label={`Close ${chosen.card.name} preview`} aria-describedby="draft-card-readout">
            <span><DraftCardFace card={chosen.card} art={art} /></span>
            <DraftCardReadout card={chosen.card} />
          </button>}
          {transition && <DraftPickEffect transition={transition} handCard={incomingCard} art={art} onFinish={finishPick} />}
          <p className="sr-only" role="status">{roster.length ? `${roster.at(-1)!.card.name} drafted. ${pickCount} of ${CORE_DECK_SIZE}.` : ""}</p>
        </section>
      )}
    </main>
  );
}
