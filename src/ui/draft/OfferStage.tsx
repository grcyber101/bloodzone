import { useEffect, useRef, useState, type ComponentProps, type RefObject } from "react";
import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { observeVisibility, scenePaused } from "../sceneVisibility";
import { DraftCardFace, draftCardType } from "./DraftCard";
import { CardInspectionDialog } from "./CardInspectionDialog";

type Id = CoreCard["id"];

// Keep the real buttons measurable for both the recruitment flight and foil landing.
export function OfferStage({ cards, art, grid, onSelect }: {
  cards: readonly Id[];
  art: ComponentProps<typeof DraftCardFace>["art"];
  grid?: RefObject<HTMLDivElement | null>;
  onSelect: (id: Id, button: HTMLButtonElement, detail: number) => void;
}) {
  const [preview, show] = useState<Id>();
  const press = useRef<{ pointer: number; timer: number; x: number; y: number } | null>(null);
  const allowTap = useRef(false);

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

  const enlarged = preview && coreCardDefinition(preview);
  return <>
    <div className="draft-offers" aria-label={grid ? "Offered cards" : "Trade Offers"} ref={grid}>
      {cards.map(id => {
        const card = coreCardDefinition(id)!;
        return <button type="button" className="draft-offer" key={id}
          aria-label={grid ? `Draft ${card.name}, ${draftCardType(card)}, ${card.cost} ${card.cost === 1 ? "Action" : "Actions"}` : `Choose ${card.name}`}
          aria-description="Hold or press I to inspect. Release a hold, or use Close card or Escape."
          aria-haspopup="dialog"
          onContextMenu={event => event.preventDefault()}
          onKeyDown={event => {
            if (event.key === "Escape" && (press.current || preview)) {
              event.stopPropagation();
              cancel();
            } else if (event.repeat && ["Enter", " "].includes(event.key)) event.preventDefault();
            else if (!event.repeat && event.key.toLowerCase() === "i") {
              show(id);
            }
          }}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0 || press.current) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            allowTap.current = true;
            press.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY,
              timer: window.setTimeout(() => {
                allowTap.current = false;
                show(id);
              }, 180) };
          }}
          onPointerMove={event => {
            const down = press.current;
            if (down?.pointer === event.pointerId && allowTap.current &&
                Math.hypot(event.clientX - down.x, event.clientY - down.y) > 12) cancel();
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
    {enlarged && <CardInspectionDialog card={enlarged} art={art} onClose={cancel} />}
  </>;
}
