import { useScene, usePrediction } from "../SceneReady";
import { useState, type KeyboardEvent } from "react";
import { CARD_PACKS, packDefinition, unopenedQuantity, type PackId, type PackState } from "../../engine/cardPacks";
import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { DraftCardFace } from "../draft/DraftCard";
import { CardInspectionDialog } from "../draft/CardInspectionDialog";
import type { DraftNightSession } from "../draft/draftNightSession";
import { FranchiseFrame } from "../teams/FranchiseIdentity";
import "../teams/franchise.css";
import "../collection/collection.css";
import "./packs.css";

function preventRepeat(event: KeyboardEvent<HTMLButtonElement>) {
  if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
}

export function CardPacks({ packs, notice, arenaIssue, session, onCollection, onMenu, onDevAward }: {
  packs: PackState;
  notice?: ReturnType<DraftNightSession["getSnapshot"]>["notice"];
  arenaIssue?: boolean;
  session: DraftNightSession;
  onCollection: () => void;
  onMenu: () => void;
  onDevAward?: (id: PackId) => void;
}) {
  const [inspected, setInspected] = useState<CoreCard>();
  const { art, standby } = useScene("franchise", packs.receipt?.cards, onMenu);
  const { receipt, unopened } = packs;
  const needsRecovery = notice === "corrupt" || notice === "incompatible" || arenaIssue;
  const hasPacks = CARD_PACKS.some(({ id }) => unopenedQuantity(unopened, id) > 0);

  function leave(destination: () => void) {
    if (!receipt || session.acknowledgePack(packs)) destination();
  }

  usePrediction(!standby && hasPacks && !receipt ? "pack" : undefined);
  if (standby) return standby;
  return <FranchiseFrame title="Card Packs" onMenu={onMenu}>
    {needsRecovery && <p role="status">Check the save in Qualifying before changing your pack inventory.</p>}
    {notice === "changed" && <p role="status">The saved progression changed in another tab. The current inventory is shown.</p>}
    {notice === "unavailable" && <p role="alert">Progress could not be saved. Retry when storage is available.</p>}
    {receipt ? <>
      <h2 className="packs-heading">Opened {packDefinition(receipt.packId)?.name}</h2>
      <ul className="collection-cards pack-receipt" aria-label="Cards received">
        {receipt.cards.map((id, index) => {
          const card = coreCardDefinition(id)!;
          return <li key={index}>
            <button type="button" aria-label={`Inspect received card ${index + 1}, ${card.name}`} onClick={() => setInspected(card)}>
              <DraftCardFace card={card} art={art} />
              <span className="collection-card-name">{card.name}</span>
            </button>
          </li>;
        })}
      </ul>
      <div className="packs-actions">
        {CARD_PACKS.filter(({ id }) => unopenedQuantity(unopened, id) > 0).map(({ id, name }) => (
          <button type="button" key={id} disabled={!!needsRecovery} className="franchise-primary"
            onKeyDown={preventRepeat} onClick={(event) => { if (event.detail <= 1) session.openPack(packs, id, receipt); }}>
            {id === receipt.packId ? "Open Another Pack" : `Open ${name}`}
          </button>
        ))}
        <button type="button" disabled={!!needsRecovery} onClick={() => leave(onCollection)}>My Collection</button>
        <button type="button" disabled={!!needsRecovery} onClick={() => leave(onMenu)}>Main Menu</button>
      </div>
    </> : <>
      {!hasPacks && !needsRecovery && <p>You have no unopened packs.</p>}
      <ul className="packs-list" aria-label="Pack inventory">
        {CARD_PACKS.map(({ id, name, size }) => {
          const quantity = unopenedQuantity(unopened, id);
          return <li key={id}>
            <h2>{name}</h2>
            <p>{quantity} unopened · {size} cards per pack</p>
            <button type="button" disabled={!quantity || !!needsRecovery} onKeyDown={preventRepeat} onClick={(event) => { if (event.detail <= 1) session.openPack(packs, id); }}>Open Pack</button>
            {onDevAward && <button type="button" disabled={!!needsRecovery} onClick={() => onDevAward(id)}>Add Test Pack</button>}
          </li>;
        })}
      </ul>
      <div className="packs-actions"><button type="button" onClick={onCollection}>My Collection</button></div>
    </>}
    {inspected && <CardInspectionDialog card={inspected} art={art} onClose={() => setInspected(undefined)} />}
  </FranchiseFrame>;
}
