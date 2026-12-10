import { useState } from "react";
import { collectionTotals, ownedQuantity, type CardCollection } from "../../engine/cardCollection";
import { CORE_SET, type CoreCard } from "../../engine/coreSet";
import { CardInspectionDialog } from "../draft/CardInspectionDialog";
import { DraftCardFace, draftCardType, useDraftCardArt } from "../draft/DraftCard";
import type { DraftNightSession } from "../draft/draftNightSession";
import { FranchiseFrame } from "../teams/FranchiseIdentity";
import "../teams/franchise.css";
import "./collection.css";

export function Collection({ collection, notice, onMenu, onTeams }: {
  collection: CardCollection;
  notice?: ReturnType<DraftNightSession["getSnapshot"]>["notice"];
  onMenu: () => void;
  onTeams?: () => void;
}) {
  const [type, setType] = useState("all");
  const [ownership, setOwnership] = useState("all");
  const [inspected, setInspected] = useState<CoreCard>();
  const art = useDraftCardArt(true, true);
  const { total, unique } = collectionTotals(collection);
  const cards = CORE_SET.filter((card) => {
    const owned = ownedQuantity(collection, card.id) > 0;
    return (type === "all" || card.category === type) &&
      (ownership === "all" || (ownership === "owned" ? owned : !owned));
  });

  return <FranchiseFrame title="Card Collection" onMenu={onMenu}>
    <p className="collection-count"><strong>{total}</strong> cards owned · <strong>{unique}/{CORE_SET.length}</strong> unique</p>
    {notice === "unavailable" || notice === "corrupt" || notice === "incompatible" ?
      <p role="status">The saved collection could not be fully loaded. Check your save in Team Draft.</p>
      : total === 0 && <p>Your collection is empty. Qualify a professional team in Team Draft to earn its ten cards.</p>}
    {onTeams && <button type="button" onClick={onTeams}>Professional Teams</button>}
    <div className="collection-filters">
      <label>Card type<select value={type} onChange={(event) => setType(event.target.value)}>
        <option value="all">All types</option><option>Player</option><option>Arena</option><option>Special</option>
      </select></label>
      <label>Ownership<select value={ownership} onChange={(event) => setOwnership(event.target.value)}>
        <option value="all">All cards</option><option value="owned">Owned</option><option value="unowned">Unowned</option>
      </select></label>
    </div>
    {!cards.length && <p role="status">No cards match these filters.</p>}
    <ul className="collection-cards" aria-label="Core Set cards">
      {cards.map((card) => {
        const count = ownedQuantity(collection, card.id);
        return <li key={card.id}>
          <button type="button" data-owned={count > 0} aria-label={`Inspect ${card.name}, ${draftCardType(card)}, ${count} owned`}
            onClick={() => setInspected(card)}>
            <DraftCardFace card={card} art={art} />
            <span className="collection-card-name">{card.name}</span>
            <span className="collection-quantity">{count > 0 ? `${count} owned` : "Unowned"}</span>
          </button>
        </li>;
      })}
    </ul>
    {inspected && <CardInspectionDialog card={inspected} art={art} onClose={() => setInspected(undefined)} />}
  </FranchiseFrame>;
}
