import type { PointerEvent } from "react";
import { abilityDescription } from "../engine/abilities";
import { cardDefinition } from "../engine/cardDefinitions";
import { coordinate, teamName, UNIT_DEFINITIONS as D } from "../engine/config";
import type { Battle, CardDefinitionId, CardInstance, Player, Unit } from "../engine/types";
import { Symbol } from "./Symbol";
import { fighterReadout } from "./pixi/fighterReadout";

const stats = [
  ["movement", "Movement", "Mov"], ["range", "Range", "Rng"], ["attack", "Attack", "Atk"],
] as const;

type MatchSideProps = {
  battle: Battle;
  team: Player;
  unit?: Unit;
  actions: number;
  count: number;
  hand?: CardInstance[];
  selectedCard?: CardInstance;
  onCard?: (cardId: string, fromPointer: boolean) => void;
  onCardPointerDown?: (event: PointerEvent<HTMLButtonElement>, cardId: string, affordable: boolean) => void;
  locked?: boolean;
  opponent?: boolean;
  onTurn?: boolean;
};

const cardNames: Partial<Record<CardDefinitionId, string>> = {
  runner: "Runner", brawler: "Brawl", gunner: "Gun", enforcer: "Enf",
  barricade: "Wall", armour: "Armour", firepower: "Power", "cryo-blast": "Cryo",
};

export function MatchSide({ battle, team, unit, actions, count, hand, selectedCard, onCard, onCardPointerDown, locked, opponent, onTurn }: MatchSideProps) {
  const selected = selectedCard && cardDefinition(selectedCard);
  const readout = unit && fighterReadout(battle, unit);
  const attributes = unit ?? (selected?.effect.type === "deploy" ? selected.effect.attributes : undefined);
  const kind = unit?.kind ?? (selected?.effect.type === "deploy" ? selected.effect.kind : undefined);
  return (
    <div className={`match-side ${team}${opponent ? " opponent-side" : ""}${onTurn ? " on-turn" : ""}`}>
      <section className={`unit-slot${unit || selected ? " occupied" : ""}`} aria-label={`${teamName(team)} match details`}>
        <div className="team-strip">
          <b>{teamName(team)}</b>
          <span className="action-meter" aria-label={`${actions} Actions`} title={`${actions} Actions`}>
            <strong>{actions}</strong> ACT
          </span>
        </div>
        {!hand && <span className="hand-count">{count} cards</span>}
        {(unit || selected) && (
          <div className="unit-identity">
            {kind && <Symbol kind={kind} />}
            <div>
              <h3>{selected?.name ?? (unit && D[unit.kind].name)}</h3>
              <span>{selected ? `${selected.category} · ${selected.cost}` : unit && readout && `${coordinate(unit)} · ${readout.availability}`}</span>
            </div>
          </div>
        )}
        {attributes && (
          <dl className="unit-stats">
            {stats.map(([field, label, abbreviation], i) => (
              <div key={field}>
                <dt><abbr title={label}>{abbreviation}</abbr></dt>
                <dd>{readout?.attributes[i].value ?? attributes[field]}</dd>
              </div>
            ))}
            <div><dt><abbr title="Defence">Def</abbr></dt>
              <dd>{readout ? `${readout.defence}/${readout.maxDefence}` : attributes.defence}</dd></div>
          </dl>
        )}
      </section>
      {hand ? (
        <div className="hand" role="group" aria-label={`${teamName(team)} hand, ${hand.length} cards`}>
          {hand.map((instance) => {
            const card = cardDefinition(instance);
            const affordable = card.cost <= actions;
            return (
              <button key={instance.id} type="button"
                className={`hand-card card-face category-${card.category.toLowerCase()}${affordable ? "" : " unaffordable"}`}
                aria-label={`${card.name}, ${card.category}, ${card.cost} ${card.cost === 1 ? "Action" : "Actions"}${affordable ? "" : ", unaffordable"}`}
                aria-pressed={selectedCard?.id === instance.id}
                title={[card.name, ...(card.effect.type === "deploy" ? card.effect.abilities?.map(abilityDescription) ?? [] : [])].join(" · ")}
                disabled={locked}
                onPointerDown={(event) => onCardPointerDown?.(event, instance.id, affordable)}
                onClick={(event) => onCard?.(instance.id, event.detail > 0)}>
                <span className="card-meta"><span>{card.category[0]}</span><b>{card.cost}</b></span>
                <span className="card-name">{cardNames[instance.definitionId] ?? card.name}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="hand" role="img" aria-label={`${teamName(team)} hand, ${count} face-down cards`}>
          {Array.from({ length: count }, (_, i) => (
            <div key={i} className="hand-card card-back" aria-hidden="true"><span className="card-emblem" /></div>
          ))}
        </div>
      )}
    </div>
  );
}
