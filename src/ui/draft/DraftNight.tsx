import { observeVisibility, scenePaused, sceneTimeout } from "../sceneVisibility";
import { usePrediction, useScene } from "../SceneReady";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CORE_DECK_SIZE, coreCardDefinition } from "../../engine/coreSet";
import type { TeamDraftState } from "../../engine/teamDraft";
import { Stadium, type ChannelCue } from "../broadcast/Channel";
import { brandLogo, brandLogoSize } from "../brand";
import "./draftChannel.css";
import "./draftCelebration.css";
import "./roadToPrimeTime.css";
import { Performance } from "../broadcast/Performance";
import { useRosterHand } from "./useRosterHand";
import { DraftCardFace, draftCardType } from "./DraftCard";
import { cardPose, DraftPickEffect, type DraftPickTransition } from "./DraftPickEffect";
import { DraftSeriesOverview } from "./DraftSeriesOverview";
import { draftedRoster, type DraftCardId, type DraftNightSession } from "./draftNightSession";
import { draftNightScript } from "./draftNightScript";


export function DraftNight({ welcome = false, onCue, session, onExit, onNextMatch, onRegister, onFarewell }: {
  welcome?: boolean;
  onCue?: ChannelCue;
  session: DraftNightSession; onExit: () => void; onNextMatch?: () => void; onRegister?: () => void; onFarewell?: () => void;
}) {
  const { series, notice, arenaIssue, resultId, pendingReview } = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const [intro, setIntro] = useState(welcome);
  const draft = intro || series?.status === "disbanded" && series.reason === "voluntary" ? null : series?.draft ?? null;
  const [confirmReset, setConfirmReset] = useState(false);
  const [transition, setTransition] = useState<DraftPickTransition | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [lastPick, setLastPick] = useState<TeamDraftState>();
  const lastPointerPick = useRef(-Infinity);
  const heading = useRef<HTMLHeadingElement>(null);
  const offers = useRef<HTMLDivElement>(null);
  const incomingCard = useRef<HTMLLIElement>(null);
  const pickCount = draft?.picks.length ?? 0;
  const roster = draft ? draftedRoster(draft) : [];
  const offer = draft?.offer;
  const blocked = notice === "corrupt" || notice === "incompatible";
  const destination = !pendingReview && draft && series && series.status !== "drafting" ? series : undefined;
  const name = blocked ? "franchise" :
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
  const road = !!overview && !blocked;
  const lighting = transition ? (pickCount === CORE_DECK_SIZE ? "complete" : "pick") : waiting ? "idle" : "offer";
  usePrediction(waiting || blocked ? undefined : performing ? "recruitment" :
    road && series?.status === "active" ? "arena" : pendingReview || (offer && pickCount >= 8) ? "road" : offer ? "offers" : undefined);
  const finishDesk = useCallback(() => {
    setIntro(false);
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

  useEffect(() => observeVisibility(() => { if (scenePaused()) setCelebrating(false); }), []);
  const { handZone, gesture, inspected, setInspected } = useRosterHand(roster, art, road ? onCue : undefined, transition ? incomingCard : undefined);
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

  if (waiting && !betweenPicks) return standby;

  return (
    <main className={channel ? "draft-screen pixi-app channel draft-channel" : road ? "draft-screen pixi-app channel road-channel" : "draft-screen pixi-app"} aria-label={title}
      data-draft={review ? celebrating ? "celebrate" : "ready" : undefined}
      style={channel || road ? undefined : { backgroundImage: `url(${import.meta.env.BASE_URL}assets/broadcast/draft-night.webp)` }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || inspected === null) return;
        setInspected(null);
      }}>
      {!performing && (channel || road) && <Stadium backstage={channel ? lighting : undefined} road={road} />}
      <div hidden={performing}>
        {channel ? <h1 className="sr-only">Qualifying</h1> : road ? null : <header className="draft-header">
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
        <section className={overview ? "draft-night draft-series" : "draft-night"} aria-label={overview ? "Qualifying" : review ? "Review your roster" : "Draft your roster"}>
          {!overview && <header className="recruitment-bar">
            <button type="button" onClick={onExit} aria-label="Main menu">Menu</button>
            {!review && <div className="draft-readout">
              <h2 ref={heading} tabIndex={-1}>{`Pick ${offer ? pickCount + 1 : pickCount} of ${CORE_DECK_SIZE}`}</h2>
              <progress aria-label="Cards drafted" value={pickCount} max={CORE_DECK_SIZE} />
            </div>}
          </header>}
          <div className="draft-board" aria-busy={!!transition || betweenPicks}>
            {review ? <>
              <img className="draft-victory-logo" src={brandLogo} {...brandLogoSize} alt="BLOODZONE" />
              <h2 className="draft-victory" ref={heading} tabIndex={-1}>
                <span>Draft</span> <strong>Complete!</strong>
              </h2>
            </> : overview ? (
              <DraftSeriesOverview key={overview.id} series={overview} onNextMatch={onNextMatch} arenaIssue={arenaIssue}
                onRegister={onRegister && (() => {
                  if (!resultId || session.acknowledgeResult(resultId)) onRegister();
                })} session={session} onCue={onCue} onExit={() => {
                  if (overview.status === "disbanded" && resultId) session.acknowledgeResult(resultId);
                  onExit();
                }} roster={handZone}
                resultId={resultId} onContinue={() => {
                  if (!resultId || !session.acknowledgeResult(resultId)) {
                    if (session.getSnapshot().notice === "changed") onExit();
                    return;
                  }
                  if (overview.status === "disbanded") (onFarewell ?? onExit)();
                }}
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
              <span>Begin Qualifying</span>
              <i className="draft-sparkle" aria-hidden="true" />
            </button> : <div className="draft-dock">
              <p>Team draft <strong>{pickCount}/{CORE_DECK_SIZE}</strong></p>
            </div>}
            {handZone}
          </>}
          {transition && <DraftPickEffect transition={transition} handCard={incomingCard} art={art} onFinish={finishPick} />}
          <p className="sr-only" role="status">{roster.length ? `${roster.at(-1)!.card.name} drafted. ${pickCount} of ${CORE_DECK_SIZE}.` : ""}</p>
        </section>
      )}
    </main>
  );
}
