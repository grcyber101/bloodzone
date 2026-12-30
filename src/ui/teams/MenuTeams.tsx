import { useState, type CSSProperties } from "react";
import { emblemOf, identityColour, type ProfessionalTeam } from "../../engine/professionalTeam";
import { EmblemImage } from "../emblems/EmblemImage";
import { createEmblemRenderer } from "../emblems/renderEmblem";
import { TeamEmblem, useFranchiseName } from "./FranchiseIdentity";

function TeamName({ name }: { name: string }) {
  const ref = useFranchiseName<HTMLElement>(name, .21);
  return <b ref={ref}><span dir="auto">{name}</span></b>;
}

export function MenuTeams({ entries, onChoose, focusId, matchTeam, status }: {
  entries: readonly { slot: number; team: ProfessionalTeam }[];
  onChoose: (id: string) => void;
  focusId?: string;
  matchTeam?: string;
  status?: string;
}) {
  const [renderer] = useState(createEmblemRenderer);
  return <div className="menu-teams" role="group" aria-label="Registered teams">
    {entries.map(({ slot, team }) => <button type="button" key={team.id} data-slot={slot}
      className="main-menu-team arcade secondary bz-control" autoFocus={team.id === focusId}
      aria-label={team.name + " · Locker Room"} aria-describedby={team.id === matchTeam ? "match-context" : undefined}
      onClick={() => onChoose(team.id)} style={{
        "--team-a": identityColour(team, "primary")!.hex,
        "--team-b": identityColour(team, "secondary")!.hex,
      } as CSSProperties}>
      <i aria-hidden="true">{team.emblemId === "custom"
        ? <EmblemImage renderer={renderer} value={emblemOf(team)} size={192} fitInk fallback={Array.from(team.name)[0]} />
        : <TeamEmblem emblemId={team.emblemId} />}</i>
      <TeamName name={team.name} />
    </button>)}
    {matchTeam && <small id="match-context" hidden>{status}</small>}
  </div>;
}
