import { useState } from "react";
import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import { trade, type Opportunity } from "../../engine/teamProgress";
import { useScene } from "../SceneReady";
import { CardInspectionDialog } from "../draft/CardInspectionDialog";
import { DraftCardFace } from "../draft/DraftCard";
import type { DraftNightSession } from "../draft/draftNightSession";
import { FranchiseFrame } from "./FranchiseIdentity";
import "./franchise.css";

type Id = CoreCard["id"];

export function Recruitment({ offer, roster, session, onMenu, onDone, onBack }: {
  offer: Opportunity; roster: readonly Id[]; session: DraftNightSession;
  onMenu: () => void; onDone: () => void; onBack: () => void;
}) {
  const elite = offer.source === "elite";
  const [incoming, choose] = useState<Id>();
  const [position, replace] = useState<number>();
  const [inspected, inspect] = useState<{ card: CoreCard; index?: number }>();
  const [reject, setReject] = useState(false);
  const [error, setError] = useState(false);
  const { art, standby } = useScene("franchise", [...offer.cards, ...roster], onMenu);
  if (standby) return standby;
  const choice = incoming && position !== undefined ? { incoming, position } : undefined;
  const valid = choice && trade(offer.owner, roster, offer, choice);
  function resolve(success: boolean) {
    if (success) onDone();
    else setError(true);
  }
  return <FranchiseFrame title={elite ? "Elite signing" : "Core Pack"} onMenu={onMenu}>
    <button onClick={onBack}>Back</button>
    <p>Inspect an offer, then choose a roster card to surrender permanently. {elite ? "One trade is required to register." : "Rejecting all offers spends this pack."}</p>
    <ul className="signing-offers">
      {offer.cards.map(id => {
        const card = coreCardDefinition(id)!;
        return <li key={id}><button aria-label={`Inspect ${card.name}`} aria-pressed={incoming === id}
          onClick={() => inspect({ card })}><DraftCardFace card={card} art={art} /></button></li>;
      })}
    </ul>
    {incoming && <>
      <h2>Trade for {coreCardDefinition(incoming)!.name}</h2>
      <ol className="franchise-roster">
        {roster.map((id, index) => {
          const card = coreCardDefinition(id)!;
          return <li key={index}><button aria-pressed={position === index} onClick={() => inspect({ card, index })}>
            <strong>{index + 1}. {card.name}</strong></button></li>;
        })}
      </ol>
    </>}
    {choice && (valid ? <>
      <p role="status">Permanently surrender #{choice.position + 1} {coreCardDefinition(roster[choice.position])!.name} for {coreCardDefinition(choice.incoming)!.name}?</p>
      <button className="franchise-primary signing-claim" onClick={() => resolve(session.confirmTrade(offer.owner, offer, choice))}>Confirm permanent trade</button>
    </> : <p role="alert">Keep at least one Player and only one copy of each Elite.</p>)}
    {!elite && <button onClick={() => reject ? resolve(session.rejectPack(offer.owner, offer)) : setReject(true)}>
      {reject ? "Confirm rejection · No refund" : "Reject all four"}</button>}
    {reject && <button onClick={() => setReject(false)}>Cancel rejection</button>}
    {error && <p role="alert">Trade not saved. Check your match and save, then reopen recruitment.</p>}
    {inspected && <CardInspectionDialog card={inspected.card} art={art} onClose={() => inspect(undefined)}>
      <button className="franchise-primary" onClick={() => {
        if (inspected.index === undefined) { choose(inspected.card.id); replace(undefined); }
        else replace(inspected.index);
        setReject(false);
        inspect(undefined);
      }}>{inspected.index === undefined ? "Choose " : "Offer in exchange · "}{inspected.card.name}</button>
    </CardInspectionDialog>}
  </FranchiseFrame>;
}
