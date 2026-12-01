import { coordinate, teamName, UNIT_DEFINITIONS as D } from "../engine/config";
import type { Player, Unit, UnitKind } from "../engine/types";
import { Symbol } from "./Symbol";

// Preview the hand layout until the game has a card system.
const sampleFaces: UnitKind[] = ["brawler", "runner", "gunner", "brawler"];
const stats = [
  ["movement", "Movement", "Mov"],
  ["range", "Range", "Rng"],
  ["attack", "Attack", "Atk"],
  ["defence", "Defence", "Def"],
] as const;

export function MatchSide({ team, unit }: { team: Player; unit?: Unit }) {
  const opponent = team === "red";
  return (
    <div className={`match-side ${team}${opponent ? " opponent-side" : ""}`}>
      <section className={`unit-slot${unit ? " occupied" : ""}`} aria-label={`${teamName(team)} selected unit`}>
        {unit && (
          <>
            <div className="unit-identity">
              <Symbol kind={unit.kind} />
              <div>
                <h3>{D[unit.kind].name}</h3>
                <span>{coordinate(unit)}</span>
              </div>
            </div>
            <dl className="unit-stats">
              {stats.map(([field, label, abbreviation]) => (
                <div key={field}>
                  <dt><abbr title={label}>{abbreviation}</abbr></dt>
                  <dd>{unit[field]}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </section>
      <div className="hand" role="img"
        aria-label={opponent ? "Opponent hand layout with sample face-down cards" : "Player hand layout with sample face-up cards"}>
        {sampleFaces.map((kind, i) => (
          <div key={i} className={`hand-card ${opponent ? "card-back" : "card-face"}`} aria-hidden="true">
            {opponent ? <span className="card-emblem" /> : <Symbol kind={kind} />}
          </div>
        ))}
      </div>
    </div>
  );
}
