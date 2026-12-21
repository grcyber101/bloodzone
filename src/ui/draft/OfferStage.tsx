import { useEffect, useRef, useState, type ComponentProps, type RefObject } from "react";
import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { observeVisibility, scenePaused } from "../sceneVisibility";
import { DraftCardFace, draftCardType } from "./DraftCard";
import { createPortal } from "react-dom";
import { CardPeek } from "./useRosterHand";
import { sceneWidth } from "../pixi/layout";

type Id = CoreCard["id"];

// Keep the real buttons measurable for both the recruitment flight and foil landing.
export function OfferStage({ cards, art, grid, handRef, onInspect, onSelect }: {
  cards: readonly Id[];
  art: ComponentProps<typeof DraftCardFace>["art"];
  handRef: RefObject<HTMLDivElement | null>;
  onInspect: () => void;
  grid?: RefObject<HTMLDivElement | null>;
  onSelect: (id: Id, button: HTMLButtonElement, detail: number) => void;
}) {
  const [preview, show] = useState<{ id: Id; x: number; held: boolean }>();
  const press = useRef<{ pointer: number; timer: number; x: number; y: number } | null>(null);
  const allowTap = useRef(false);

  function inspect(id: Id, button: HTMLElement, held: boolean) {
    const fan = handRef.current?.getBoundingClientRect();
    if (!fan?.width) return;
    const box = button.getBoundingClientRect();
    const x = (box.left + box.width / 2 - fan.left) * sceneWidth / fan.width;
    onInspect();
    show({ id, x, held });
  }

  function cancel() {
    window.clearTimeout(press.current?.timer);
    press.current = null;
    allowTap.current = false;
    show(undefined);
  }

  useEffect(() => {
    const unsubscribe = observeVisibility(cancel);
    window.addEventListener("blur", cancel);
    window.addEventListener("resize", cancel);
    return () => {
      unsubscribe();
      window.clearTimeout(press.current?.timer);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("resize", cancel);
    };
  }, []);

  const enlarged = preview && coreCardDefinition(preview.id);
  return <>
    <div className="draft-offers" aria-label={grid ? "Offered cards" : "Trade Offers"} ref={grid}>
      {cards.map(id => {
        const card = coreCardDefinition(id)!;
        return <button type="button" className="draft-offer" key={id}
          aria-label={grid ? `Draft ${card.name}, ${draftCardType(card)}, ${card.cost} ${card.cost === 1 ? "Action" : "Actions"}` : `Choose ${card.name}`}
          aria-description="Hold or press I to inspect. Slide to browse. Release or press Escape to dismiss."
          onBlur={() => { if (!press.current) show(undefined); }}
          onContextMenu={event => event.preventDefault()}
          onKeyDown={event => {
            if (event.key === "Escape" && (press.current || preview)) {
              event.stopPropagation();
              cancel();
            } else if (event.repeat && ["Enter", " "].includes(event.key)) event.preventDefault();
            else if (!event.repeat && event.key.toLowerCase() === "i") {
              if (preview) cancel();
              else inspect(id, event.currentTarget, false);
            }
          }}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0 || press.current) return;
            const button = event.currentTarget;
            button.setPointerCapture(event.pointerId);
            allowTap.current = !preview;
            press.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY,
              timer: window.setTimeout(() => {
                allowTap.current = false;
                inspect(id, button, true);
              }, 180) };
          }}
          onPointerMove={event => {
            const down = press.current;
            if (!down || down.pointer !== event.pointerId) return;
            if (allowTap.current && Math.hypot(event.clientX - down.x, event.clientY - down.y) <= 12) return;
            window.clearTimeout(down.timer);
            allowTap.current = false;
            const next = document.elementFromPoint(event.clientX, event.clientY)?.closest(".draft-offer");
            const row = event.currentTarget.parentElement;
            if (!row || !(next instanceof HTMLElement) || next.parentElement !== row) return;
            const nextId = cards[Array.from(row.children).indexOf(next)];
            if (nextId && nextId !== preview?.id) inspect(nextId, next, true);
          }}
          onPointerUp={event => {
            if (event.pointerId !== press.current?.pointer) return;
            window.clearTimeout(press.current.timer);
            press.current = null;
            show(undefined);
          }}
          onPointerCancel={cancel}
          onLostPointerCapture={event => { if (press.current?.pointer === event.pointerId) cancel(); }}
          onClick={event => {
            if (preview || (event.detail && !allowTap.current) || scenePaused()) return;
            allowTap.current = false;
            onSelect(id, event.currentTarget, event.detail);
          }}>
          <DraftCardFace card={card} art={art} />
        </button>;
      })}
    </div>
    {preview && enlarged && handRef.current && createPortal(
      <CardPeek card={enlarged} art={art} origin={{ x: preview.x, y: 0 }} held={preview.held} onClose={cancel} />,
      handRef.current)}
  </>;
}
