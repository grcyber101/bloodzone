import { useEffect, useState } from "react";
import type { CoreCard } from "../../engine/coreSet";
import type { createDraftCardArt } from "../pixi/draftCardArt";
import { cardSize, draftCardPresentation, statOrder } from "../pixi/cardPresentation";

type DraftCardArt = Awaited<ReturnType<typeof createDraftCardArt>>;

export function useDraftCardArt(enabled: boolean) {
  const [art, setArt] = useState<DraftCardArt>();
  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    let renderer: DraftCardArt | undefined;
    void import("../pixi/draftCardArt").then(({ createDraftCardArt }) => createDraftCardArt()).then((created) => {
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

export function DraftCardFace({ card, art }: { card: CoreCard; art?: DraftCardArt }) {
  const [image, setImage] = useState<{ id: CoreCard["id"]; url: string }>();
  useEffect(() => {
    if (!art) return;
    let current = true;
    void art.image(card).then((url) => { if (current) setImage({ id: card.id, url }); })
      .catch(() => { /* The printed values remain visible below. */ });
    return () => { current = false; };
  }, [card, art]);
  const printed = draftCardPresentation(card);

  return (
    <span className="draft-card-face" aria-hidden="true">
      {image?.id === card.id ? <img src={image.url} alt="" width={cardSize.width} height={cardSize.height} /> :
        <span className="draft-card-text">
          <strong>{card.name}</strong>
          <span>{draftCardType(card)}</span>
          <span>{card.cost} {card.cost === 1 ? "Action" : "Actions"}</span>
          {printed.attributes && <span>ATK {printed.attributes.attack} · DEF {printed.attributes.defence}</span>}
        </span>}
    </span>
  );
}

export function DraftCardDetails({ card, art }: { card: CoreCard; art?: DraftCardArt }) {
  const printed = draftCardPresentation(card);
  return (
    <div className="draft-card-detail">
      <DraftCardFace card={card} art={art} />
      <div className="draft-card-copy">
        <p>{draftCardType(card)} · {card.cost} {card.cost === 1 ? "Action" : "Actions"}</p>
        {printed.attributes && <dl className="draft-card-stats">
          {statOrder.map((stat) => <div key={stat}><dt>{stat}</dt><dd>{printed.attributes![stat]}</dd></div>)}
        </dl>}
        <p>{printed.description}</p>
        {printed.abilities.map(({ kind, name, detail }) => <p key={kind}><strong>{name}</strong>{detail && ` · ${detail}`}</p>)}
      </div>
    </div>
  );
}
