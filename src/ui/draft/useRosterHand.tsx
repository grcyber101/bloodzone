import { useEffect, useRef, useState, type ComponentProps, type CSSProperties, type PointerEvent, type RefObject } from "react";
import { observeVisibility, scenePaused } from "../sceneVisibility";
import type { ChannelCue } from "../broadcast/Channel";
import type { draftedRoster } from "./draftNightSession";
import { cardPreviewPlacement, cardPreviewSize, handPlacement, sceneWidth, skimCardIndex } from "../pixi/layout";
import { DraftCardFace, DraftCardReadout, draftCardType } from "./DraftCard";

type HandGesture = { pointerId: number; x: number; y: number; index: number; inspecting: boolean; dragging: boolean; timer: number };
type Drop = { target: RefObject<HTMLElement | null>; select: (index: number, dragged?: boolean) => void; selected?: number; legal: (index: number) => boolean };

export function overSlot(element: HTMLElement | null, x: number, y: number) {
  if (!element) return false;
  const box = element.getBoundingClientRect();
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}

export function useRosterHand(roster: ReturnType<typeof draftedRoster>, art: ComponentProps<typeof DraftCardFace>["art"],
  onCue?: ChannelCue, { incomingCard, drop, landing }: {
    incomingCard?: RefObject<HTMLLIElement | null>;
    drop?: Drop;
    landing?: number;
  } = {}) {
  const handRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<HandGesture>(null);
  const [drag, setDrag] = useState<{ x: number; y: number; index: number; over: boolean }>();
  // Fan positions can close up around an outgoing card. Keep all gestures keyed to original roster indices.
  const visible = roster.map((_, index) => index).filter(index => index !== drop?.selected);
  const pickCount = visible.length;
  const [inspected, setInspected] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const chosen = inspected === null ? undefined : roster[inspected];
  useEffect(() => {
    function cancelGesture() {
      if (!gesture.current) return;
      window.clearTimeout(gesture.current.timer);
      gesture.current = null;
      setDrag(undefined);
      setHeld(false);
      setInspected(null);
    }
    function onVisibility() { if (scenePaused()) { cancelGesture(); } }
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

  function pressHand(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || !event.isPrimary || gesture.current || !(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>("[data-hand-index]");
    if (!button) return;
    const index = Number(button.dataset.handIndex);
    const next: HandGesture = {
      pointerId: event.pointerId, x: event.clientX, y: event.clientY, dragging: false, index, inspecting: false,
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
    if (!active || active.pointerId !== event.pointerId) return;
    const dx = Math.abs(event.clientX - active.x);
    const lift = active.y - event.clientY;
    // A hold belongs to inspection until release, even over the drop target.
    if (drop && !active.inspecting && (active.dragging || (lift > 20 && lift > dx))) {
      window.clearTimeout(active.timer);
      active.dragging = true;
      setHeld(false);
      setInspected(null);
      setDrag({ x: event.clientX, y: event.clientY, index: active.index,
        over: overSlot(drop.target.current, event.clientX, event.clientY) && drop.legal(active.index) });
      return;
    }
    if (!active.inspecting && dx < 8) return;
    window.clearTimeout(active.timer);
    active.inspecting = true;
    const bounds = event.currentTarget.getBoundingClientRect();
    setHeld(true);
    setInspected(visible[skimCardIndex((event.clientX - bounds.left) * sceneWidth / bounds.width, pickCount)]);
  }

  function releaseHand(event: PointerEvent<HTMLElement>, cancelled = false) {
    const active = gesture.current;
    if (!active || active.pointerId !== event.pointerId) return;
    window.clearTimeout(active.timer);
    gesture.current = null;
    setHeld(false);
    if (active.dragging) {
      setDrag(undefined);
      if (!cancelled && !scenePaused() && drop && overSlot(drop.target.current, event.clientX, event.clientY))
        drop.select(active.index, true);
      return;
    }
    if (active.inspecting || cancelled || scenePaused() || (drop && Math.abs(event.clientY - active.y) > 12)) setInspected(null);
    else {
      if (drop) return drop.select(active.index);
      onCue?.("card");
      setInspected(previous => previous === active.index ? null : active.index);
    }
  }

  const hand = <ol className="draft-hand" aria-label="Team roster"
    onPointerDown={pressHand} onPointerMove={skimHand} onPointerUp={releaseHand}
    onContextMenu={(event) => event.preventDefault()}
    onPointerCancel={(event) => releaseHand(event, true)}
    onLostPointerCapture={(event) => releaseHand(event, true)}>
    {visible.map((index, slot) => {
      const { card, position } = roster[index];
      const resting = handPlacement(slot, pickCount);
      const incoming = !!incomingCard && position === pickCount;
      return <li key={position} data-landing={landing === index || undefined} data-dragging={drag?.index === index || undefined} ref={incoming ? incomingCard : undefined}
        className={incoming ? "draft-hand-incoming" : index === inspected ? "draft-hand-active" : undefined}
        style={{ left: `${resting.x / sceneWidth * 100}%`,
          top: `calc(4px + ${(resting.y - handPlacement(0, 1).y) / sceneWidth * 100}cqw)`,
          "--pick": index, "--hand-angle": `${resting.rotation}rad` } as CSSProperties}>
        <button type="button" data-hand-index={index} aria-pressed={drop ? undefined : index === inspected}
          aria-description={drop ? "Hold or press I to inspect" : undefined}
          onKeyDown={event => { if (drop && !event.repeat && event.key.toLowerCase() === "i") setInspected(index); }}
          aria-label={`${drop ? "Choose outgoing" : "Inspect drafted pick"} ${position}, ${card.name}, ${draftCardType(card)}`}
          onClick={(event) => {
            if (event.detail === 0 && drop && inspected === null) drop.select(index);
            else if (event.detail === 0) setInspected((previous) => previous === index ? null : index);
          }}>
          <DraftCardFace card={card} art={art} />
        </button>
      </li>;
    })}
  </ol>;

  const handZone = <div ref={handRef} className="draft-hand-zone">
    {hand}
    {chosen && inspected !== null && <CardPeek card={chosen.card} art={art} held={held}
      origin={handPlacement(visible.indexOf(inspected), pickCount)} onClose={() => setInspected(null)} />}
  </div>;

  return { handZone, handRef, gesture, inspected, setInspected, drag };
}

// The fan is the positioning container for both roster and offer previews.
export function CardPeek({ card, art, held, origin, onClose }: ComponentProps<typeof DraftCardFace> & {
  held: boolean;
  origin: Parameters<typeof cardPreviewPlacement>[0];
  onClose: () => void;
}) {
  const preview = cardPreviewPlacement(origin);
  return <div className={held ? "draft-peek draft-peek-held" : "draft-peek"}
    style={{ left: `${preview.x / sceneWidth * 100}%`,
      "--preview-width": `${preview.scale * cardPreviewSize.width / sceneWidth * 100}cqw` } as CSSProperties}>
    {held ? <DraftCardFace card={card} art={art} /> :
      <button type="button" onClick={onClose} aria-label={`Close ${card.name} preview`}
        aria-describedby="draft-card-readout">
        <DraftCardFace card={card} art={art} />
      </button>}
    <DraftCardReadout card={card} />
  </div>;
}
