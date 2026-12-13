import { useEffect, useRef, type ComponentProps } from "react";
import type { CoreCard } from "../../engine/coreSet";
import { DraftCardFace, DraftCardReadout } from "./DraftCard";

export function CardInspectionDialog({ card, art, onClose, children }: {
  card: CoreCard;
  art: ComponentProps<typeof DraftCardFace>["art"];
  onClose: () => void;
  children?: React.ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);
  return <dialog className="game-dialog franchise-inspection" ref={dialog} aria-label={`${card.name} inspection`} onClose={onClose}>
    <form method="dialog"><button type="submit" autoFocus>Close card</button></form>
    <DraftCardFace card={card} art={art} />
    <DraftCardReadout card={card} />
    {children}
  </dialog>;
}
