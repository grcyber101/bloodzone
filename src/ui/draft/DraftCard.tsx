import type { CoreCard } from "../../engine/coreSet";
import { cardSize, draftCardPresentation, statOrder } from "../pixi/cardPresentation";

export function draftCardType(card: CoreCard) {
  return card.category === "Player" ? `${card.classification} Player` : `${card.category} Card`;
}

export function DraftCardFace({ card, art }: { card: CoreCard; art?: ReadonlyMap<CoreCard["id"], HTMLImageElement> }) {
  const url = art?.get(card.id)?.src;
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
