import { useState, type CSSProperties } from "react";
import {
  TEAM_COLOURS, TEAM_EMBLEMS, TEAM_NAME_LIMIT, teamName,
  type ProfessionalTeam, type RegistrationDraft, type TeamIdentity,
} from "../../engine/professionalTeam";
import { FranchiseFrame, FranchisePlate, TeamEmblem } from "./FranchiseIdentity";
import "./franchise.css";

const defaultIdentity: TeamIdentity = { name: "", primary: "crimson", secondary: "ivory", emblemId: "crown" };
const colours = Object.entries(TEAM_COLOURS) as [TeamIdentity["primary"], typeof TEAM_COLOURS[keyof typeof TEAM_COLOURS]][];
const emblems = Object.keys(TEAM_EMBLEMS) as TeamIdentity["emblemId"][];

function Palette({ label, selected, onSelect }: {
  label: string; selected: TeamIdentity["primary"]; onSelect: (colour: TeamIdentity["primary"]) => void;
}) {
  return <fieldset className="franchise-picker">
    <legend>{label} <span>{TEAM_COLOURS[selected].name}</span></legend>
    <div className="franchise-options">
      {colours.map(([id, colour]) => <button type="button" key={id} aria-label={colour.name} aria-pressed={id === selected}
        style={{ "--swatch": colour.hex } as CSSProperties} className="franchise-swatch" onClick={() => onSelect(id)}>
        <i aria-hidden="true" />
      </button>)}
    </div>
  </fieldset>;
}

export function TeamRegistration({ seriesId, saved, onSave, onRegister, onRegistered, onBack, onMenu }: {
  seriesId: string;
  saved: RegistrationDraft | null;
  onSave: (draft: RegistrationDraft) => boolean;
  onRegister: (id: string, identity: TeamIdentity) => ProfessionalTeam | undefined;
  onRegistered: (team: ProfessionalTeam) => void;
  onBack: () => void;
  onMenu: () => void;
}) {
  const [identity, setIdentity] = useState(saved?.identity ?? defaultIdentity);
  const [error, setError] = useState<"draft" | "registration">();
  const name = teamName(identity.name);
  const distinct = identity.primary !== identity.secondary;

  function edit(next: TeamIdentity) {
    setIdentity(next);
    setError(onSave({ seriesId, identity: next }) ? undefined : "draft");
  }

  return <FranchiseFrame title="Team Registration" onMenu={onMenu}>
    <FranchisePlate identity={{ ...identity, name: name ?? "" }} tagline="Franchise preview" />
    <form className="franchise-controls" onSubmit={(event) => {
      event.preventDefault();
      if (!name || !distinct) return;
      const team = onRegister(seriesId, identity);
      if (team) onRegistered(team);
      else setError("registration");
    }}>
      <label className="franchise-name">
        Team name
        <input name="teamName" value={identity.name} maxLength={TEAM_NAME_LIMIT} autoComplete="off"
          aria-describedby="team-name-rules" onChange={(event) => edit({ ...identity, name: event.target.value })} />
      </label>
      <p className="franchise-note" id="team-name-rules">
        {identity.name && !name ? "Use 2–24 characters, start with a letter or number, and limit punctuation to . & ’ '-" : "2–24 characters"}
      </p>
      <Palette label="Primary colour" selected={identity.primary} onSelect={(primary) => edit({ ...identity, primary })} />
      <Palette label="Secondary colour" selected={identity.secondary} onSelect={(secondary) => edit({ ...identity, secondary })} />
      {!distinct && <p className="franchise-note" role="status">Choose two different colours.</p>}
      <fieldset className="franchise-picker">
        <legend>Emblem <span>{TEAM_EMBLEMS[identity.emblemId]}</span></legend>
        <div className="franchise-options franchise-emblems">
          {emblems.map((emblemId) => <button type="button" key={emblemId} aria-pressed={emblemId === identity.emblemId}
            aria-label={TEAM_EMBLEMS[emblemId]} onClick={() => edit({ ...identity, emblemId })}>
            <TeamEmblem emblemId={emblemId} />
          </button>)}
        </div>
      </fieldset>
      {error && <div className="franchise-error" role="alert">
        <p>{error === "draft" ? "Couldn’t save the latest changes. Keep this screen open to retry." :
          "Couldn’t register the team. Try confirming again."}</p>
        {error === "draft" && <button type="button" onClick={() => edit(identity)}>Retry registration save</button>}
      </div>}
      <button type="submit" className="franchise-primary" disabled={!name || !distinct}>Confirm Registration</button>
      <button type="button" className="franchise-link" onClick={onBack}>Back to Qualifying</button>
    </form>
  </FranchiseFrame>;
}
