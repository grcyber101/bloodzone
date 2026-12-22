import { observeVisibility, scenePaused, sceneTimeout } from "../sceneVisibility";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { brandLogo } from "../brand";
import type { ChannelCue } from "./Channel";
import type { DialogueLine, PresenterId } from "./dialogue";
import { presenters } from "./studioIntro";
import { useBroadcastDialogue } from "./useBroadcastDialogue";
import type { VocalCue } from "./vocalisations";
import "./performance.css";

type Mark = { pose: string; x: number; size: number; reverse?: boolean };
type Shot = { zoom: number } & Partial<Record<PresenterId, Mark>>;
type Beat = DialogueLine & Shot & { voice: VocalCue };
export type PerformanceScript = readonly [Beat, ...Beat[]];
export type Finale = Shot & { lead: string; headline: string; encore?: boolean; stillDuration?: number };

const art = import.meta.env.BASE_URL + "assets/ca7/studio/";
const cast = ["max", "nikki"] as const;

function Performer({ id, mark, featured }: { id: PresenterId; mark?: Mark; featured: boolean }) {
  // Keep the previous plate during an exit. Each new expression is a whole illustration.
  const [last, setLast] = useState(mark);
  useEffect(() => { if (mark) setLast(mark); }, [mark]);
  const position = mark ?? last;
  if (!position) return null;
  return <div className="performer" data-id={id} data-live={!!mark} data-speaking={featured}
    style={{ left: position.x + "%", height: position.size + "%", top: featured ? "18%" : (100-position.size) + "%",
      "--side": position.x < 50 ? "-1" : "1" } as CSSProperties}>
    <img key={position.pose} className="actor-plate" style={{ scale: position.reverse ? "-1 1" : "1" }}
      src={art + id + "-" + position.pose + ".webp"} alt="" />
  </div>;
}

function StudioFinale({ lead, headline }: Finale) {
  return <div className="studio-finale" role="status">
    <span>{lead}</span> <b>{headline}</b>
  </div>;
}

export function Performance({ title = "Welcome to Qualifying", script, curtainCall, cue, onComplete, onExit }: {
  title?: string; script: PerformanceScript; curtainCall: Finale; cue?: ChannelCue; onComplete: () => void | boolean; onExit?: () => void;
}) {
  const { state, start, skip, advance } = useBroadcastDialogue();
  const [hidden, setHidden] = useState(scenePaused());
  const frame = state.status === "playing" ? state : undefined;
  const beat = frame && script[frame.index];
  const [failed, setFailed] = useState(false);
  const encore = !!curtainCall.encore;
  const finale = state.status === "finished" && state.outcome === "completed";
  const shot = finale ? curtainCall : beat;
  const finalLine = frame?.index === script.length - 1;
  const action = !frame || frame.visible !== frame.line.text ? "Reveal full line" :
    finalLine && !encore ? "LETS GO!" : "Next line";
  const next = useRef<HTMLButtonElement>(null);
  const pressed = useRef(-Infinity);
  const done = useRef(false);
  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    if (onComplete() === false) {
      done.current = false;
      setFailed(true);
    }
  }, [onComplete]);

  useEffect(() => {
    const sync = () => setHidden(scenePaused());
    const unsubscribe = observeVisibility(sync);
    return () => {
      unsubscribe();
      cue?.("cut");
    };
  }, [cue]);

  useLayoutEffect(() => {
    if (state.status !== "idle") return;
    start(script, outcome => {
      if (outcome === "skipped") finish();
    });
  }, [script, start, state.status, finish]);

  useEffect(() => {
    if (!finale) return;
    cue?.("cut");
    if (encore) {
      cue?.("deploy");
      cue?.("start", .48);
      return;
    }
    cue?.("recruit");
    cue?.("deploy", .58);
    cue?.("switch", 1.84);
  }, [finale, cue, encore]);

  useEffect(() => {
    if (!finale || failed) return;
    // Preserve the duration of the studio sting before cutting directly to the bay.
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return curtainCall.stillDuration ? sceneTimeout(finish, curtainCall.stillDuration) : finish();
    const timer = sceneTimeout(finish, 2130);
    motion.addEventListener("change", finish);
    return () => {
      timer();
      motion.removeEventListener("change", finish);
    };
  }, [finale, finish, failed, curtainCall.stillDuration]);

  useEffect(() => {
    if (!beat) return;
    cue?.("cut");
    cue?.(beat.voice, .09);
    if (frame?.index === 0) next.current?.focus({ preventScroll: true });
  }, [cue, beat, frame?.index]);

  return <section className={"playhouse bz-ui" + (hidden ? " channel-paused" : "")}
    aria-label={title} data-encore={encore} data-speaker={beat?.speaker} data-finale={finale}>
    <div className="studio-set" aria-hidden="true" style={{ "--zoom": shot?.zoom ?? .94 } as CSSProperties}>
      <div className="studio-vista" />
      <div className="studio-arch" />
      <div className="studio-beams"><i /><i /></div>
      {cast.map(id => <Performer key={id} id={id} mark={shot?.[id]} featured={finale || id === beat?.speaker} />)}
      <img className="studio-crew" src={art + "crew.webp"} alt="" />
    </div>
    <header className="bz-masthead">
      {onExit && <button className="bz-control bz-nav" onClick={onExit} aria-label="Main menu">Menu</button>}
      <img className="bz-mark" src={brandLogo} alt="BLOODZONE" />
      {!failed && <button className="bz-control bz-nav" onClick={() => frame ? skip() : finish()} aria-label="Skip dialogue">Skip »</button>}
    </header>
    <p className="sr-only" role="status" aria-atomic="true">{beat && presenters[beat.speaker].name} {beat?.text}</p>
    {frame && beat && <button ref={next} className="studio-next" aria-label={action}
      onKeyDown={event => { if (event.repeat) event.preventDefault(); }}
      onClick={() => {
        const now = performance.now();
        if (now - pressed.current < 180) return;
        pressed.current = now;
        advance();
      }}>
      <span key={frame.index} className="studio-caption" aria-hidden="true">
        <strong>{presenters[beat.speaker].name}</strong>
        <span className="studio-copy"><span>{beat.text}</span><span>{frame.visible}</span></span>
        <small hidden={frame.visible !== frame.line.text}>{finalLine && !encore ? action : "Next ›"}</small>
      </span>
    </button>}
    {finale && <StudioFinale {...curtainCall} />}
    {failed && <button autoFocus className="studio-proceed" onClick={finish}>Save failed — Retry</button>}
  </section>;
}
