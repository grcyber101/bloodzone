import { useState } from "react";
import type { CardCollection } from "../../engine/cardCollection";
import { TeamEditor } from "./TeamEditor";
import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import type { ProfessionalTeam } from "../../engine/professionalTeam";
import { CardInspectionDialog } from "../draft/CardInspectionDialog";
import { DraftCardFace, draftCardType, useDraftCardArt } from "../draft/DraftCard";
import { FranchiseFrame, FranchisePlate } from "./FranchiseIdentity";
import "./franchise.css";

export function TeamGallery({ teams, preferredTeamId, registeredId, collection, rosterIssues, arenaIssue, onSaveRoster, onMenu, onExhibition }: {
  teams: readonly ProfessionalTeam[]; preferredTeamId?: string; registeredId?: string; collection: CardCollection;
  rosterIssues?: readonly string[]; arenaIssue?: boolean;
  onExhibition?: (teamId: string) => void;
  onSaveRoster: (team: ProfessionalTeam, roster: readonly CoreCard["id"][]) => boolean; onMenu: () => void;
}) {
  const [selectedId, setSelectedId] = useState(preferredTeamId ?? registeredId ?? teams.at(-1)?.id);
  const [editing, setEditing] = useState(false);
  const [card, setCard] = useState<CoreCard>();
  const art = useDraftCardArt(true);
  const team = teams.find(({ id }) => id === selectedId) ?? teams.at(-1);

  if (editing && team) return <TeamEditor key={team.id} team={team} collection={collection} arenaIssue={arenaIssue}
    onSave={onSaveRoster} onCancel={() => setEditing(false)} onMenu={onMenu} />;

  return <FranchiseFrame title="My Teams" onMenu={onMenu}>
    {team && <>
      {teams.length > 1 && <label className="franchise-name">
        Team
        <select value={team.id} onChange={(event) => setSelectedId(event.target.value)}>
          {[...teams].reverse().map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>}
      <FranchisePlate identity={team} established={team.id === registeredId}
        tagline={team.id === registeredId ? "Franchise established" : "Professional franchise"} />
      {onExhibition && <button type="button" className="franchise-primary" onClick={() => onExhibition(team.id)}>Play Match</button>}
      <section className="franchise-founding" aria-labelledby="founding-title">
        <h2 id="founding-title">Qualifying Record</h2>
        <dl>
          <div><dt>Victories</dt><dd>{team.foundingRecord.victories}</dd></div>
          <div><dt>Defeats</dt><dd>{team.foundingRecord.defeats}</dd></div>
          <div><dt>Draws</dt><dd>{team.foundingRecord.draws}</dd></div>
        </dl>
      </section>
      <section className="franchise-founding" aria-labelledby="roster-title">
        <h2 id="roster-title">Active Roster</h2>
        {rosterIssues?.includes(team.id) && <p role="status">Edit this roster to replace cards you do not own.</p>}
        <button type="button" className="franchise-primary" onClick={() => {
          setSelectedId(team.id);
          setEditing(true);
        }}>Edit Team</button>
        <ol className="franchise-roster">
          {team.roster.map((id, index) => {
            const slot = coreCardDefinition(id)!;
            return <li key={index}>
              <button type="button" onClick={() => setCard(slot)} aria-label={`Inspect roster card ${index + 1}, ${slot.name}`}>
                <DraftCardFace card={slot} art={art} />
                <strong>{slot.name}</strong><small>{draftCardType(slot)}</small>
              </button>
            </li>;
          })}
        </ol>
      </section>
    </>}
    {card && <CardInspectionDialog card={card} art={art} onClose={() => setCard(undefined)} />}
  </FranchiseFrame>;
}
