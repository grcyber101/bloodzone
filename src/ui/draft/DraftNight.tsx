import { observeVisibility, scenePaused, sceneTimeout } from "../sceneVisibility";
import { usePrediction, useScene } from "../SceneReady";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { CORE_DECK_SIZE } from "../../engine/coreSet";
import type { TeamDraftState } from "../../engine/teamDraft";
import { Stadium, type ChannelCue } from "../broadcast/Channel";
import { brandLogo, brandLogoSize } from "../brand";
import "./draftChannel.css";
import "./draftCelebration.css";
import "./roadToPrimeTime.css";
import { Performance } from "../broadcast/Performance";
import { useRosterHand } from "./useRosterHand";
import { OfferStage } from "./OfferStage";
import { cardPose, DraftPickEffect, type DraftPickTransition } from "./DraftPickEffect";
import { DraftSeriesOverview } from "./DraftSeriesOverview";
import { draftedRoster, type DraftCardId, type DraftNightSession } from "./draftNightSession";
import { draftNightScript } from "./draftNightScript";

function SaveRecovery({ session, onExit }: { session: DraftNightSession; onExit: () => void }) {
  const [confirmation, setConfirmation] = useState<{ raw: string; armedAt: number }>();
  const [error, setError] = useState("");
  const raw = session.corruptSave();
  if (raw === null) return <p className="utility-error" role="status">This save requires a compatible version of BLOODZONE.</p>;
  const confirming = confirmation?.raw === raw;

  function download(source: string) {
    try {
      const link = document.createElement("a");
      const url = URL.createObjectURL(new Blob([source], { type: "text/plain;charset=utf-8" }));
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      link.href = url;
      link.download = `bloodzone-coach-save-${Date.now()}.txt`;
      link.click();
      setError("");
    } catch {
      setError("Download unavailable. Keep your save and try again later.");
    }
  }

  return <>
    <p className="utility-error" role="status">The Coach save could not be read.</p>
    <p id="reset-warning">Resetting clears all your teams, rosters, records, Trade Packs, trades, Qualifying progress, saved competition and archives in this browser.</p>
    {error ? <p role="alert" className="utility-error">{error}</p> :
      <p>We’ll back up the file in this browser before reset. Recovery is not guaranteed.</p>}
    {confirming ? (
      <div className="draft-series-confirm" role="group" aria-label="Confirm save replacement">
        <button className="bz-control bz-nav" type="button" autoFocus onClick={() => setConfirmation(undefined)}>Keep save</button>
        <button className="bz-control bz-nav bz-danger" data-step="2" type="button" aria-describedby="reset-warning" onClick={event => {
          if (event.detail > 1 || performance.now() - confirmation.armedAt < 400) return;
          if (session.resetCorruptSave(confirmation.raw)) return onExit();
          setConfirmation(undefined);
          setError("Could not verify the save or its backup. Reset stopped. Return to Menu and reload.");
        }}>Reset all teams</button>
      </div>
    ) : <>
      <button className="bz-control bz-nav" type="button" autoFocus onClick={onExit}>Keep save</button>
      <button className="bz-control bz-nav" type="button" onClick={() => download(raw)}>Download backup</button>
      {!error && <button className="bz-control bz-nav bz-danger" data-step="1" type="button" aria-describedby="reset-warning"
        onClick={() => setConfirmation({ raw, armedAt: performance.now() })}>Replace unreadable save</button>}
    </>}
  </>;
}


export function DraftNight({ welcome = false, onIntroduced, onCue, session, onExit, onNextMatch, onRegister, onFarewell }: {
  welcome?: boolean;
  onIntroduced?: () => void;
  onCue?: ChannelCue;
  session: DraftNightSession; onExit: () => void; onNextMatch?: () => void; onRegister?: () => void; onFarewell?: () => void;
}) {
  const { series, notice, arenaIssue, resultId, pendingReview } = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const [intro, setIntro] = useState(welcome);
  const draft = intro || series?.status === "disbanded" && series.reason === "voluntary" ? null : series?.draft ?? null;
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
  const title = blocked ? "Coach Save" : overview?.status === "qualified" ? "Qualified!" : "Qualifying";
  const channel = !overview && !blocked;
  const performing = channel && !draft;
  const road = !!overview && !blocked;
  const lighting = transition ? (pickCount === CORE_DECK_SIZE ? "complete" : "pick") : waiting ? "idle" : "offer";
  usePrediction(waiting || blocked ? undefined : performing ? "recruitment" :
    road && series?.status === "active" ? "arena" : pendingReview || (offer && pickCount >= 8) ? "road" : offer ? "offers" : undefined);
  const finishDesk = useCallback(() => {
    setIntro(false);
    onIntroduced?.();
    session.start();
  }, [session,onIntroduced]);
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
  const { handZone, handRef, gesture, inspected, setInspected } = useRosterHand(roster, art, road ? onCue : undefined, {
    incomingCard: transition ? incomingCard : undefined,
  });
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
    <main className={channel ? "draft-screen pixi-app channel draft-channel" : road ? "draft-screen pixi-app channel road-channel" : "draft-screen pixi-app bz-ui save-blocked"} aria-label={title}
      data-draft={review ? celebrating ? "celebrate" : "ready" : undefined}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || inspected === null) return;
        setInspected(null);
      }}>
      {!performing && (channel || road) && <Stadium backstage={channel ? lighting : undefined} road={road} />}
      <div hidden={performing}>
        {channel ? <h1 className="sr-only">Qualifying</h1> : road ? null : <header className="bz-masthead">
          <button className="bz-control bz-nav" type="button" onClick={onExit} aria-label="Main menu">Menu</button>
          <h1>{title}</h1>
        </header>}
        {notice === "unavailable" && <p className="draft-save-notice utility-warning" role="status">Saving is unavailable. Keep this tab open to retain your latest progress.</p>}
        {notice === "changed" && <p className="draft-save-notice" role="status">Your Qualifying progress changed in another tab. The current save has been loaded.</p>}
      </div>
      {blocked ? (
        <div className="draft-board">
          <section className="draft-series-overview" aria-label="Coach save">
            <SaveRecovery session={session} onExit={onExit} />
          </section>
        </div>
      ) : !draft ? (
        <Performance script={draftNightScript.intro} curtainCall={draftNightScript.curtainCall}
          cue={onCue} onComplete={finishDesk} onExit={onExit} />
      ) : (
        <section className={overview ? "draft-night draft-series" : "draft-night bz-ui bay-layout"} aria-label={overview ? "Qualifying" : review ? "Review your roster" : "Draft your roster"}>
          {!overview && <header className="recruitment-bar bz-masthead">
            <button type="button" className="bz-nav bz-control" onClick={onExit} aria-label="Main menu">Menu</button>
            {!review && <div className="draft-readout bz-panel bz-functional">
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
              <OfferStage handRef={handRef} onInspect={() => setInspected(null)}
                key={pickCount} cards={offer} grid={offers} art={art}
                onSelect={(id, _, detail) => pick(draft, id, detail)} />
            ) : null}
          </div>
          {!road && <>
            {review && <div className="bz-dock bay-actions"><button type="button" className="arcade primary complete-enter bz-control"
              onKeyDown={event => { if (event.repeat) event.preventDefault(); }}
              onClick={() => { if (session.enterRoad(review)) { setCelebrating(false); onCue?.("switch"); } }}>
              <span>Begin Qualifying</span>
              <i className="draft-sparkle" aria-hidden="true" />
            </button></div>}
            {handZone}
          </>}
          {transition && <DraftPickEffect transition={transition} handCard={incomingCard} art={art} onFinish={finishPick} />}
          {offer && !pickCount && !transition && <p className="draft-first-tip">Hold to inspect · Tap to draft</p>}
          <p className="sr-only" role="status">{roster.length ? `${roster.at(-1)!.card.name} drafted. ${pickCount} of ${CORE_DECK_SIZE}.` : ""}</p>
        </section>
      )}
    </main>
  );
}
