import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent } from "react";
import { CORE_DECK_SIZE, coreCardDefinition } from "../../engine/coreSet";
import type { TeamDraftState } from "../../engine/teamDraft";
import { ChannelTitle, Stadium } from "../broadcast/Channel";
import "./draftChannel.css";
import { BroadcastDialogue } from "../broadcast/BroadcastDialogue";
import { useBroadcastDialogue } from "../broadcast/useBroadcastDialogue";
import { cardPreviewPlacement, cardPreviewSize, handPlacement, sceneWidth, skimCardIndex } from "../pixi/layout";
import { DraftCardFace, DraftCardReadout, draftCardType, useDraftCardArt } from "./DraftCard";
import { cardPose, DraftPickEffect, type DraftPickTransition } from "./DraftPickEffect";
import { DraftSeriesOverview } from "./DraftSeriesOverview";
import { draftedRoster, type DraftCardId, type DraftNightSession } from "./draftNightSession";
import { draftNightScript } from "./draftNightScript";

type Segment = keyof typeof draftNightScript;
type HandGesture = { pointerId: number; x: number; index: number; inspecting: boolean; timer: number };

function DraftDesk({ segment, onComplete }: { segment: Segment; onComplete: () => void }) {
  const dialogue = useBroadcastDialogue();
  const { start } = dialogue;
  useEffect(() => { start(draftNightScript[segment], onComplete); }, [start, segment, onComplete]);
  return <BroadcastDialogue {...dialogue} studio={`${import.meta.env.BASE_URL}assets/branding/desk.webp`} />;
}

export function DraftNight({ onCue, session, onExit, onNextMatch, onEnterArena, onRegister }: {
  onCue?: (sound: "card" | "deploy") => void;
  session: DraftNightSession; onExit: () => void; onNextMatch?: () => void; onEnterArena?: () => void; onRegister?: () => void;
}) {
  const { series, notice, arenaIssue, resultId, registration } = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  const draft = series?.status === "disbanded" && series.reason === "voluntary" ? null : series?.draft ?? null;
  const [desk, setDesk] = useState<"transition" | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [watched, setWatched] = useState(false);
  const [inspected, setInspected] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const [transition, setTransition] = useState<DraftPickTransition | null>(null);
  const gesture = useRef<HandGesture>(null);
  const lastPointerPick = useRef(-Infinity);
  const heading = useRef<HTMLHeadingElement>(null);
  const offers = useRef<HTMLDivElement>(null);
  const incomingCard = useRef<HTMLLIElement>(null);
  const segment = !draft ? "intro" : desk;
  const pickCount = draft?.picks.length ?? 0;
  const roster = draft ? draftedRoster(draft) : [];
  const chosen = inspected === null ? undefined : roster[inspected];
  const preview = inspected === null ? undefined : cardPreviewPlacement(handPlacement(inspected, pickCount));
  const offer = draft?.offer;
  const overview = !transition && draft && series && series.status !== "drafting" ? series : undefined;
  const title = overview ? "Draft Series" : "Draft Night";
  const blocked = notice === "corrupt" || notice === "incompatible";
  const channel = !overview && !blocked;
  const art = useDraftCardArt(!!draft || channel, channel);
  const finishDesk = useCallback(() => {
    session.start();
    setDesk(null);
  }, [session]);
  const finishPick = useCallback(() => setTransition(null), []);

  useEffect(() => () => { window.clearTimeout(gesture.current?.timer); }, []);
  useEffect(() => {
    if (!segment) heading.current?.focus({ preventScroll: true });
  }, [segment, pickCount, title]);

  function pick(shown: TeamDraftState, id: DraftCardId, detail: number) {
    const now = performance.now();
    if (transition || gesture.current || detail > 1 || (detail && now - lastPointerPick.current < 240)) return;
    const buttons = offers.current?.querySelectorAll<HTMLButtonElement>(".draft-offer");
    const cards = buttons && shown.offer?.length === buttons.length && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? shown.offer.map((id, index) => ({ id, pose: cardPose(buttons[index], index % 2 === 0 ? "-2deg" : "2deg") }))
      : undefined;
    if (!session.pick(shown, id)) return;
    onCue?.("deploy");
    if (cards) setTransition({ chosen: id, cards });
    if (detail) lastPointerPick.current = now;
    setInspected(null);
  }

  function pressHand(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || !event.isPrimary || gesture.current || !(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLElement>("[data-hand-index]");
    if (!button) return;
    const index = Number(button.dataset.handIndex);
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
    else setInspected((previous) => previous === active.index ? null : active.index);
  }

  return (
    <main className={channel ? "draft-screen pixi-app channel draft-channel" : "draft-screen pixi-app"} aria-label={title}
      style={channel ? undefined : { backgroundImage: `url(${import.meta.env.BASE_URL}assets/broadcast/draft-night.webp)` }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && inspected !== null) setInspected(null);
      }}>
      {channel && <Stadium />}
      <div>
        {channel ? <header className="draft-mast">
          <ChannelTitle draft />
          <button type="button" onClick={onExit} aria-label="Main menu">Menu</button>
        </header> : <header className="draft-header">
          <span className="live-bug"><i aria-hidden="true" /> LIVE</span>
          <h1>{title}</h1>
          <button type="button" onClick={onExit} aria-label="Main menu">Menu</button>
        </header>}
        {notice === "unavailable" && <p className="draft-save-notice" role="status">Saving is unavailable. Keep this tab open to retain your latest progress.</p>}
        {notice === "changed" && <p className="draft-save-notice" role="status">The saved series changed in another tab. The current save has been loaded.</p>}
      </div>
      {blocked ? (
        <div className="draft-board">
          <section className="draft-series-overview" aria-label="Draft Series save">
            <p role="status">{notice === "incompatible" ? "This save requires a compatible version of BLOODZONE." :
              "The Draft Series save could not be read."}</p>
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
        <section onClickCapture={() => onCue?.("card")} className="broadcast-studio draft-desk" aria-label="Draft Night studio">
          <DraftDesk segment="intro" onComplete={finishDesk} />
        </section>
      ) : (
        <section className={overview ? "draft-night draft-series" : "draft-night"} aria-label={overview ? "Series overview" : "Team Draft"}>
          {!overview && <header className="draft-readout">
            <p className="draft-stage">{pickCount < 2 ? "Elite round" : "Open round"}</p>
            <h2 ref={heading} tabIndex={-1}>{offer ? `Pick ${pickCount + 1} of ${CORE_DECK_SIZE}` : "Draft complete"}</h2>
            <progress aria-label="Cards drafted" value={pickCount} max={CORE_DECK_SIZE} />
          </header>}
          <div className="draft-board" aria-busy={!!transition}>
            {overview ? (
              <DraftSeriesOverview key={overview.id} series={overview} onNextMatch={onNextMatch} onEnterArena={onEnterArena} arenaIssue={arenaIssue}
                onRegister={onRegister} registrationStarted={!!registration}
                resultId={resultId} onContinue={() => resultId && session.acknowledgeResult(resultId)} onNewDraft={session.start}
                onDisband={() => {
                  if (session.disband(overview)) onExit();
                }} />
            ) : transition ? null : segment ? (
              <section className="broadcast-studio draft-desk" aria-label="Draft Night studio">
                <DraftDesk segment={segment} onComplete={finishDesk} />
              </section>
            ) : offer ? (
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
          <div className="draft-dock">
            <p>{overview ? "Series roster" : "Drafted hand"} <strong>{pickCount}/{CORE_DECK_SIZE}</strong></p>
            {!segment && !transition && pickCount === 2 && !watched && <button type="button" onClick={() => {
              setWatched(true);
              setDesk("transition");
            }}>Draft desk</button>}
          </div>
          <div className="draft-hand-zone">
            <ol className="draft-hand" aria-label="Drafted hand"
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
                    "--hand-angle": `${resting.rotation}rad` } as CSSProperties}>
                  <button type="button" data-hand-index={index} aria-pressed={index === inspected}
                    aria-label={`Inspect drafted pick ${position}, ${card.name}, ${draftCardType(card)}`}
                    onClick={(event) => {
                      if (event.detail === 0) setInspected((previous) => previous === index ? null : index);
                    }}>
                    <DraftCardFace card={card} art={art} />
                  </button>
                </li>;
              })}
            </ol>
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
          {transition && <DraftPickEffect transition={transition} handCard={incomingCard} art={art} onFinish={finishPick} />}
          <p className="sr-only" role="status">{roster.length ? `${roster.at(-1)!.card.name} drafted. ${pickCount} of ${CORE_DECK_SIZE}.` : ""}</p>
        </section>
      )}
    </main>
  );
}
