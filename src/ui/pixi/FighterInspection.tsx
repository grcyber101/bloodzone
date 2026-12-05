import { useEffect, type CSSProperties, type RefObject } from "react";
import type { UnitKind } from "../../engine/types";
import { Symbol } from "../Symbol";
import type { FighterReadout } from "./fighterReadout";
import { mechanicIcons, type Mechanic } from "./mechanicIcons";

function MechanicIcon({ kind }: { kind: Mechanic }) {
  return <svg className="fighter-mechanic-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor"
    strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {mechanicIcons[kind].strokes.map((path, i) => <polyline key={i} points={path.join(" ")} />)}
  </svg>;
}

export function FighterInspection({ readout, kind, style, selected, projected, panel, close }: {
  readout: FighterReadout;
  kind: UnitKind;
  style: CSSProperties;
  selected: boolean;
  projected: boolean;
  panel: RefObject<HTMLElement | null>;
  close?: () => void;
}) {
  useEffect(() => { if (close) panel.current?.focus({ preventScroll: true }); }, [close, panel]);
  const { name, team, availability, attributes, abilities, effects, defence, maxDefence } = readout;
  return (
    <section ref={panel} className="fighter-inspection" data-team={team} data-gesture={close ? "accessible" : "hold"}
      style={style} tabIndex={close ? -1 : undefined} role={close ? "dialog" : undefined}
      aria-label={`${team} ${name} inspection`} onKeyDown={close ? (event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        close();
      } : undefined}>
      <div className="fighter-inspection-identity">
        <Symbol kind={kind} />
        <div><h2>{name}</h2><p>{team} · {availability}{selected && " · Selected"}{projected && " · Card preview"}</p></div>
        {close && <button type="button" onClick={close} aria-label="Close fighter inspection">×</button>}
      </div>
      <dl className="fighter-inspection-stats">
        {attributes.map(({ field, label, value }) => <div key={field} data-stat={field}><dt>{label}</dt><dd>{value}</dd></div>)}
        <div data-stat="defence"><dt>Defence</dt><dd>{defence}<small>/{maxDefence}</small></dd></div>
      </dl>
      {attributes.some(({ modifiers }) => modifiers.length) && <ul className="fighter-inspection-breakdown">
        {attributes.filter(({ modifiers }) => modifiers.length).map(({ label, permanent, modifiers }) =>
          <li key={label}><b>{label}</b> · Permanent {permanent}{modifiers.map(({ text, source }) =>
            <span key={text}> · {text}{source && ` (${source})`}</span>)}</li>)}
      </ul>}
      <h3>Active effects</h3>
      {effects.length ? <ul className="fighter-inspection-list">
        {effects.map(({ kind, name, tone, detail }, i) =>
          <li key={i} data-tone={tone}><MechanicIcon kind={kind} />
            <div><b>{name}</b>{detail && <span className="fighter-inspection-description"> · {detail}</span>}</div>
          </li>)}
      </ul> : <p className="fighter-inspection-empty">None</p>}
      <h3>Abilities</h3>
      {abilities.length ? <ul className="fighter-inspection-list">
        {abilities.map(({ kind, name, origin, source, status, detail }, i) =>
          <li key={i} data-tone={status?.startsWith("Suppressed") ? "suppressed" : "possessed"}>
            <MechanicIcon kind={kind} />
            <div><b>{name}</b><span className="fighter-inspection-origin"> · {origin}{source && ` by ${source}`}</span>
              {status && <span className="fighter-inspection-state"> · {status}</span>}
              {detail && <span className="fighter-inspection-description"> · {detail}</span>}
            </div>
          </li>)}
      </ul> : <p className="fighter-inspection-empty">None</p>}
    </section>
  );
}
