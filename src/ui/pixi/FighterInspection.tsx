import { useEffect, useRef, type CSSProperties, type RefObject } from "react";
import type { FighterReadout } from "./fighterReadout";
import { mechanicIcons, type Mechanic } from "./mechanicIcons";

function MechanicIcon({ kind }: { kind: Mechanic }) {
  return <svg className="fighter-mechanic-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor"
    strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {mechanicIcons[kind].strokes.map((path, i) => <polyline key={i} points={path.join(" ")} />)}
  </svg>;
}

export function FighterInspection({ readout, style, selected, projected, panel, close, closeSide }: {
  readout: FighterReadout;
  style: CSSProperties;
  selected: boolean;
  projected: boolean;
  panel: RefObject<HTMLDivElement | null>;
  close?: () => void;
  closeSide?: "left" | "right";
}) {
  const dialog = useRef<HTMLElement>(null);
  useEffect(() => { if (close) dialog.current?.focus({ preventScroll: true }); }, [close]);
  const { name, team, availability, attributes, abilities, effects, defence, maxDefence, terrainName } = readout;
  const needsAvailability = !["Ready", "Unavailable", "Frozen"].includes(availability);
  const modified = attributes.filter(({ modifiers }) => modifiers.length);
  const permanentGrants = abilities.filter(({ provenance, status }) =>
    provenance === "granted" && !status?.startsWith("Suppressed"));
  const context = [needsAvailability && availability, selected && "Selected", projected && "Card preview", terrainName,
    defence < maxDefence && `Max Defence ${maxDefence}`].filter(Boolean).join(" · ");
  const hasContext = !!context || modified.length > 0 || effects.length > 0 || permanentGrants.length > 0;
  if (!hasContext && !close) return null;

  return (
    <section ref={dialog} className="fighter-inspection" data-team={team} data-gesture={close ? "accessible" : "hold"}
      style={style} tabIndex={close ? -1 : undefined} role={close ? "dialog" : undefined}
      aria-label={`${team} ${name} inspection`} onKeyDown={close ? (event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        close();
      } : undefined}>
      {close && <button className="fighter-inspection-close" data-side={closeSide} type="button" onClick={close}
        aria-label="Close fighter inspection">×</button>}
      <div ref={panel} className={hasContext ? "fighter-inspection-context" : "sr-only"}
        tabIndex={close && hasContext ? 0 : undefined}>
        {context && <p className="fighter-inspection-identity">{context}</p>}
        <dl className="sr-only">
          {attributes.map(({ field, label, value }) => <div key={field} data-stat={field}><dt>{label}</dt><dd>{value}</dd></div>)}
          <div data-stat="defence"><dt>Defence</dt><dd>{defence}<small>/{maxDefence}</small></dd></div>
        </dl>
        <ul className="sr-only" aria-label="Abilities on the card">
          {abilities.map(({ kind, detail, name }, i) => <li key={`${kind}:${i}`}>{name} · {detail}</li>)}
        </ul>
        {(effects.length > 0 || permanentGrants.length > 0) && <ul className="fighter-inspection-list" aria-label="Battlefield effects">
          {effects.map(({ kind, name, tone, detail }, i) =>
            <li key={i} data-tone={tone}><MechanicIcon kind={kind} />
              <div><b>{name}</b>{detail && <span className="fighter-inspection-description"> · {detail}</span>}</div>
            </li>)}
          {permanentGrants.map(({ kind, name, source }, i) =>
            <li key={`grant:${i}`} data-tone="benefit"><MechanicIcon kind={kind} />
              <div><b>{name} granted</b>{source && ` · ${source}`}</div>
            </li>)}
        </ul>}
        {modified.length > 0 && <ul className="fighter-inspection-breakdown" aria-label="Attribute modifiers">
          {modified.map(({ label, permanent, value, modifiers }) =>
            <li key={label}><b>{label}</b> {permanent}
              {modifiers.map(({ amount, text }) => <span key={text} title={text}>
                {amount < 0 ? " − " : " + "}{Math.abs(amount)}
              </span>)} = <b>{value}</b></li>)}
        </ul>}
      </div>
    </section>
  );
}
