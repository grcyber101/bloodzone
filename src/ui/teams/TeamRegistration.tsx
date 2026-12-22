import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { emblemOf, teamName, TEAM_NAME_LIMIT, type CustomIdentity, type ProfessionalTeam, type RegistrationDraft, type TeamIdentity } from "../../engine/professionalTeam";
import { layers, palette, randomEmblem, reference, type Layer } from "../emblems/emblem";
import { EmblemImage } from "../emblems/EmblemImage";
import { createEmblemRenderer } from "../emblems/renderEmblem";
import { ConfirmAction } from "../draft/DraftSeriesOverview";
import type { ChannelCue } from "../broadcast/Channel";
import "./identity.css";

const categories = Object.keys(layers) as Layer[];
const colours = Object.keys(palette) as (keyof typeof palette)[];

export function TeamRegistration({ seriesId, saved, onSave, onRegister, onRegistered, established, onContinue, cue }: {
  seriesId: string; saved: RegistrationDraft | null;
  onSave: (draft: RegistrationDraft) => boolean;
  onRegister: (id: string, identity: TeamIdentity) => ProfessionalTeam | undefined;
  onRegistered: (team: ProfessionalTeam) => void;
  established?: CustomIdentity; onContinue?: () => void; cue?: ChannelCue;
}) {
  const [renderer] = useState(createEmblemRenderer);
  const [draft, setDraft] = useState<CustomIdentity>(() => saved?.identity.emblemId === "custom" ? saved.identity :
    { ...reference, emblemId: "custom", name: saved?.identity.name ?? "" });
  const identity = established ?? draft;
  const { name, primary, secondary } = identity;
  const [category, select] = useState<Layer>("insignia");
  const [inks, showInks] = useState(false);
  const [failed, setFailed] = useState<"draft" | "commit">();
  const [ready, setReady] = useState(false);
  const committed = useRef(false);
  const strip = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    const input = field.current;
    if (!input) return;
    const fit = () => {
      input.style.fontSize = "";
      if (input.scrollWidth > input.clientWidth && input.clientWidth) {
        const size = parseFloat(getComputedStyle(input).fontSize);
        input.style.fontSize = Math.max(16, Math.floor(size * input.clientWidth / input.scrollWidth)) + "px";
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(input);
    return () => observer.disconnect();
  }, [name, established]);

  const length = Array.from(name.trim()).length;
  const invalid = !!name && !teamName(name);
  const selected = identity[category];

  const options = Object.entries(layers[category]);
  const index = options.findIndex(([id]) => id === selected);
  useEffect(() => {
    const row = strip.current;
    const item = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && item) row.scrollLeft = item.offsetLeft - (row.clientWidth - item.offsetWidth)/2;
  }, [category, selected, inks]);
  useEffect(() => {
    if (established) title.current?.focus({ preventScroll: true });
  }, [established]);

  function edit(next: CustomIdentity) {
    setDraft(next);
    // Never replace a valid saved name with an invalid paste. Keep saving the artwork.
    const lastName = saved?.identity.name ?? "";
    const persist = teamName(next.name) || !next.name ? next :
      { ...next, name: teamName(lastName) ? lastName : "" };
    setFailed(onSave({ seriesId, identity: persist }) ? undefined : "draft");
  }

  function choose(id: string) {
    if (id === selected) return;
    cue?.("card");
    edit({ ...draft, [category]: id });
  }

  function confirm() {
    if (committed.current || !ready || !teamName(name) || failed === "draft") return;
    const team = onRegister(seriesId, draft);
    if (!team) return setFailed("commit");
    committed.current = true;
    cue?.("registered");
    onRegistered(team);
  }

  const value = emblemOf(identity);
  return <>
    {!established && <button className="shuffle-mark bz-control bz-nav" onClick={() => {
      cue?.("card");
      edit({ ...randomEmblem(), primary, secondary, emblemId: "custom", name });
    }}>
      <span>Randomise Logo</span>
    </button>}
    <section className="identity-stage" data-registered={!!established}
      style={{ "--ink-a": palette[primary], "--ink-b": palette[secondary] } as CSSProperties}>
      <div className="identity-layout">
        {established && <h1 ref={title} tabIndex={-1}>Team Registered!</h1>}
        <div className="identity-print">
          <EmblemImage value={value} renderer={renderer} size={768} fitInk onReady={setReady} />
        </div>
        {established ? <>
          <h2 dir="auto">{name}</h2>
          <button className="arcade primary bz-control" onClick={onContinue}><span>Continue</span><i className="draft-sparkle" /></button>
        </> : <>
          <div className="identity-name">
            <input ref={field} name="teamName" value={name} autoComplete="off" placeholder="Team name" dir="auto"
              aria-label="Team name" aria-invalid={invalid} aria-describedby="name-count" enterKeyHint="done"
              aria-description={invalid ? `Use 1–${TEAM_NAME_LIMIT} printable characters` : undefined}
              onFocus={e => e.currentTarget.scrollIntoView({ block: "nearest" })}
              onKeyDown={e => { if (e.key === "Enter" && !e.nativeEvent.isComposing) e.currentTarget.blur(); }}
              onChange={e => edit({ ...draft, name: e.target.value })} />
            <small id="name-count">{length}/{TEAM_NAME_LIMIT}</small>
          </div>
          <div className="mark-tabs">
            {categories.map(layer => <button key={layer} aria-pressed={!inks && category === layer}
              onClick={() => { select(layer); showInks(false); }}>{layer}</button>)}
            <button aria-pressed={inks} onClick={() => showInks(true)}>Colours</button>
          </div>
          {inks ? <div className="ink-tray">
            {(["primary","secondary"] as const).map(key => <div key={key} className="ink-row" role="group" aria-label={key}>
              <span>{key}</span>
              {colours.map(colour => <button key={colour} aria-label={key + " " + colour} title={colour}
                style={{ background: palette[colour] }} aria-pressed={identity[key] === colour}
                disabled={identity[key === "primary" ? "secondary" : "primary"] === colour}
                onClick={() => edit({ ...draft, [key]: colour })} />)}
            </div>)}
          </div> : <>
            <div className="mark-strip" ref={strip} key={category} role="group" aria-label={category + " choices"}>
              {options.map(([id, label]) =>
                <button key={id} aria-label={label} title={label} aria-pressed={selected === id}
                  onClick={() => choose(id)}>
                  {id === "none" ? "None" : <EmblemImage size={144} layer={category} renderer={renderer}
                    value={{ ...value, [category]: id }} />}
                </button>)}
            </div>
            <div className="mark-caption">
              <button aria-label="Previous component" onClick={() => choose(options[(index+options.length-1)%options.length][0])}>‹</button>
              <span aria-live="polite">{options[index][1]} <small>{index+1}/{options.length}</small></span>
              <button aria-label="Next component" onClick={() => choose(options[(index+1)%options.length][0])}>›</button>
            </div>
          </>}
          <div className={failed ? "identity-note utility-error" : "identity-note"} role="status">
            {failed === "draft" ?
              <button onClick={() => edit(draft)}>Unsaved · Retry or reopen from Menu</button> : failed === "commit" ?
              "Registration not saved · Retry or reopen from Menu" :
              saved && saved.identity.emblemId !== "custom" ? "Choose your new permanent logo and colours" :
              null}
          </div>
          <ConfirmAction className="arcade primary bz-control" labels={[<span>Register Team</span>, <span>Confirm Registration</span>]}
            disabled={!ready || !teamName(name) || failed === "draft"} onConfirm={confirm} />
        </>}
      </div>
    </section>
  </>;
}
