import { useEffect, useState } from "react";
import type { CoreCard } from "../../engine/coreSet";
import type { createDraftCardArt } from "../pixi/draftCardArt";
import { cardSize, draftCardPresentation, statOrder } from "../pixi/cardPresentation";

type DraftCardArt = Awaited<ReturnType<typeof createDraftCardArt>>;

// Reuse successful printed faces across screens. The Core Set bounds the cache.
const cardFaces = new Map<CoreCard["id"], string>();

export function useDraftCardArt(enabled: boolean) {
  const [art, setArt] = useState<DraftCardArt>();
  useEffect(() => {
    setArt(undefined);
    if (!enabled) return;
    let disposed = false;
    let renderer: DraftCardArt | undefined;
    void import("../pixi/draftCardArt").then(async ({ createDraftCardArt }) => {
      if (disposed) return;
      const created = await createDraftCardArt();
      if (disposed) created.destroy();
      else {
        renderer = created;
        setArt(created);
      }
    }).catch(() => { /* Keep the readable card details available when artwork cannot render. */ });
    return () => {
      disposed = true;
      renderer?.destroy();
    };
  }, [enabled]);
  return art;
}

export function draftCardType(card: CoreCard) {
  return card.category === "Player" ? `${card.classification} Player` : `${card.category} Card`;
}

export function DraftCardFace({ card, art }: { card: CoreCard; art?: ReturnType<typeof useDraftCardArt> }) {
  const cached = cardFaces.get(card.id);
  const [image, setImage] = useState<{ id: CoreCard["id"]; url: string }>();
  useEffect(() => {
    if (!art || cached) return;
    let current = true;
    void art.image(card).then((url) => {
      if (!current) return;
      cardFaces.set(card.id, url);
      setImage({ id: card.id, url });
    })
      .catch(() => { /* The printed values remain visible below. */ });
    return () => { current = false; };
  }, [card, art, cached]);
  const url = cached || (image?.id === card.id ? image.url : undefined);
  const printed = draftCardPresentation(card);

  return (
    <span className="draft-card-face" aria-hidden="true">
      {url ? <img src={url} alt="" width={cardSize.width} height={cardSize.height} /> :
        <span className="draft-card-text">
          <strong>{card.name}</strong>
          <span>{draftCardType(card)}</span>
          <span>{card.cost} {card.cost === 1 ? "Action" : "Actions"}</span>
          {printed.attributes && <span>ATK {printed.attributes.attack} · DEF {printed.attributes.defence}</span>}
        </span>}
    </span>
  );
}

export function DraftCardReadout({ card }: { card: CoreCard }) {
  const printed = draftCardPresentation(card);
  return (
    <div className="sr-only" id="draft-card-readout" role="status">
      {card.name} · {draftCardType(card)} · {card.cost} {card.cost === 1 ? "Action" : "Actions"}.
      {printed.attributes && ` ${statOrder.map((stat) => `${stat} ${printed.attributes![stat]}`).join(", ")}.`}
      {" "}{printed.description}
      {printed.abilities.map(({ name, detail }) => ` ${name}${detail ? `: ${detail}` : ""}.`).join("")}
    </div>
  );
}
