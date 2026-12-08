import { useEffect, useRef, useState } from "react";
import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import type { ProfessionalTeam } from "../../engine/professionalTeam";
import { DraftCardFace, DraftCardReadout, draftCardType, useDraftCardArt } from "../draft/DraftCard";
import { FranchiseFrame, FranchisePlate } from "./FranchiseIdentity";
import "./franchise.css";

export function TeamGallery({ teams, registeredId, onMenu }: {
  teams: readonly ProfessionalTeam[]; registeredId?: string; onMenu: () => void;
}) {
  const [selectedId, setSelectedId] = useState(registeredId ?? teams.at(-1)?.id);
  const [card, setCard] = useState<CoreCard>();
  const dialog = useRef<HTMLDialogElement>(null);
  const art = useDraftCardArt(teams.length > 0);
  const team = teams.find(({ id }) => id === selectedId) ?? teams.at(-1);

  useEffect(() => {
    if (card && !dialog.current?.open) dialog.current?.showModal();
  }, [card]);

  return <FranchiseFrame title="Professional Teams" onMenu={onMenu}>
    {team && <>
      {teams.length > 1 && <label className="franchise-name">
        Team
        <select value={team.id} onChange={(event) => setSelectedId(event.target.value)}>
          {[...teams].reverse().map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>}
      <FranchisePlate identity={team} established={team.id === registeredId}
        tagline={team.id === registeredId ? "Franchise established" : "Professional franchise"} />
      <section className="franchise-founding" aria-labelledby="founding-title">
        <h2 id="founding-title">Founding Series</h2>
        <dl>
          <div><dt>Victories</dt><dd>{team.foundingRecord.victories}</dd></div>
          <div><dt>Defeats</dt><dd>{team.foundingRecord.defeats}</dd></div>
          <div><dt>Draws</dt><dd>{team.foundingRecord.draws}</dd></div>
        </dl>
      </section>
      <section className="franchise-founding" aria-labelledby="roster-title">
        <h2 id="roster-title">Founding Roster</h2>
        <ol className="franchise-roster">
          {team.roster.map((id, index) => {
            const slot = coreCardDefinition(id)!;
            return <li key={index}>
              <button type="button" onClick={() => setCard(slot)} aria-label={`Inspect roster card ${index + 1}, ${slot.name}`}>
                <strong>{slot.name}</strong><small>{draftCardType(slot)}</small>
              </button>
            </li>;
          })}
        </ol>
      </section>
    </>}
    {card && <dialog className="game-dialog franchise-inspection" ref={dialog} aria-label={`${card.name} inspection`} onClose={() => setCard(undefined)}>
      <form method="dialog"><button type="submit" autoFocus>Close card</button></form>
      <DraftCardFace card={card} art={art} />
      <DraftCardReadout card={card} />
    </dialog>}
  </FranchiseFrame>;
}
