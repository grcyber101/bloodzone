import { useScene, usePrediction } from "../SceneReady";
import { useState } from "react";
import type { CardCollection } from "../../engine/cardCollection";
import type { Signing } from "../draft/draftSeriesStorage";
import { TeamEditor } from "./TeamEditor";
import { coreCardDefinition, type CoreCard } from "../../engine/coreSet";
import type { ProfessionalTeam } from "../../engine/professionalTeam";
import { CardInspectionDialog } from "../draft/CardInspectionDialog";
import { DraftCardFace, draftCardType } from "../draft/DraftCard";
import { FranchiseFrame, FranchisePlate } from "./FranchiseIdentity";
import "./franchise.css";

export function TeamGallery({ teams, signings = [], onSign, preferredTeamId, registeredId, collection, rosterIssues, arenaIssue, onSaveRoster, onMenu, onExhibition }: {
  teams: readonly ProfessionalTeam[]; preferredTeamId?: string; registeredId?: string; collection: CardCollection;
  rosterIssues?: readonly string[]; arenaIssue?: boolean;
  signings?: readonly Signing[];
  onSign?: (shown: Signing, cardId: CoreCard["id"]) => boolean;
  onExhibition?: (teamId: string) => void;
  onSaveRoster: (team: ProfessionalTeam, roster: readonly CoreCard["id"][]) => boolean; onMenu: () => void;
}) {
  const [selectedId, setSelectedId] = useState(preferredTeamId ?? registeredId ?? teams.at(-1)?.id);
  const [signingId, setSigningId] = useState(registeredId);
  const [message, setMessage] = useState("");
  const signing = signings.find(entry => entry.teamId === signingId);
  const [editing, setEditing] = useState(false);
  const [card, setCard] = useState<CoreCard>();
  const team = teams.find(({ id }) => id === selectedId) ?? teams.at(-1);
  const { art, standby } = useScene("franchise", signing?.offer ?? team?.roster, onMenu);
  usePrediction(standby || editing || signing ? undefined : "play");
  if (standby) return standby;

  if (signing && onSign) return <FranchiseFrame title="YOUR FIRST PROFESSIONAL SIGNING" onMenu={onMenu}>
    <p>Inspect an Elite, then sign one for My Collection. Use Edit Team to add them to your roster.</p>
    {message && <p role="alert">{message}</p>}
    <ul className="signing-offers">
      {signing.offer.map(id => {
        const offer = coreCardDefinition(id)!;
        return <li key={id}><button type="button" aria-label={`Inspect ${offer.name}`} onClick={() => setCard(offer)}>
          <DraftCardFace card={offer} art={art} />
        </button></li>;
      })}
    </ul>
    <button type="button" className="franchise-link" onClick={() => setSigningId(undefined)}>Claim later in My Teams</button>
    {card && <CardInspectionDialog card={card} art={art} onClose={() => setCard(undefined)}>
      <button className="franchise-primary" type="button" disabled={arenaIssue} onClick={() => {
        const saved = onSign(signing, card.id);
        setCard(undefined);
        if (saved) {
          setSigningId(undefined);
          setMessage(`${card.name} added to My Collection. Use Edit Team to change your roster.`);
        } else setMessage("Could not confirm this signing. Check your saved progress in My Teams and retry if still available.");
      }}>Sign {card.name}</button>
    </CardInspectionDialog>}
    {arenaIssue && <p role="alert">Resolve the saved Qualifying match before signing.</p>}
  </FranchiseFrame>;

  if (editing && team) return <TeamEditor key={team.id} team={team} collection={collection} arenaIssue={arenaIssue}
    onSave={onSaveRoster} onCancel={() => setEditing(false)} onMenu={onMenu} />;

  return <FranchiseFrame title="My Teams" onMenu={onMenu}>
    {message && <p role="status">{message}</p>}
    {onSign && signings.map(entry => <button key={entry.teamId} type="button" className="franchise-primary signing-claim"
      onClick={() => { setSelectedId(entry.teamId); setMessage(""); setSigningId(entry.teamId); }}>
      Claim Elite · {teams.find(item => item.id === entry.teamId)?.name}
    </button>)}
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
