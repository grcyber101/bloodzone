import { useEffect, useRef, useState, type CSSProperties } from "react";
import { brandLogo } from "../brand";
import type { ChannelCue } from "./Channel";
import type { DialogueLine, PresenterId } from "./dialogue";
import { presenters } from "./studioIntro";
import { useBroadcastDialogue } from "./useBroadcastDialogue";
import type { VocalCue } from "./vocalisations";
import "./performance.css";

type Mark = { pose: string; x: number; size: number; reverse?: boolean };
type Beat = DialogueLine & { zoom: number; voice: VocalCue } & Partial<Record<PresenterId, Mark>>;
export type PerformanceScript = readonly [Beat, ...Beat[]];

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

export function Performance({ script, cue, onComplete, onExit }: {
  script: PerformanceScript; cue?: ChannelCue; onComplete: () => void; onExit?: () => void;
}) {
  const { state, start, skip, advance } = useBroadcastDialogue();
  const [hidden, setHidden] = useState(document.hidden);
  const frame = state.status === "playing" ? state : undefined;
  const beat = frame && script[frame.index];
  const action = !frame || frame.visible !== frame.line.text ? "Reveal full line" :
    frame.index + 1 === script.length ? "Finish" : "Next line";
  const next = useRef<HTMLButtonElement>(null);
  const pressed = useRef(-Infinity);
  const done = useRef(false);
  useEffect(() => {
    // Fetch only the poses in this production. Never gate Skip on image loading.
    const sources = new Set<string>();
    for (const line of script) for (const id of cast) {
      if (line[id]) sources.add(art + id + "-" + line[id].pose + ".webp");
    }
    for (const src of sources) new Image().src = src;
  }, [script]);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onComplete();
  };

  useEffect(() => {
    const sync = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      cue?.("cut");
    };
  }, [cue]);

  useEffect(() => {
    if (hidden || state.status !== "idle") return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sting = reduced ? undefined : window.setTimeout(() => cue?.("start"), 30);
    const timer = window.setTimeout(() => start(script, finish), reduced ? 0 : 710);
    return () => {
      window.clearTimeout(sting);
      window.clearTimeout(timer);
    };
  }, [hidden, script, start, state.status, cue]);

  useEffect(() => {
    if (!beat) return;
    cue?.("cut");
    cue?.(beat.voice, .09);
    if (frame?.index === 0) next.current?.focus({ preventScroll: true });
  }, [cue, beat, frame?.index]);

  return <section className={"playhouse" + (hidden ? " channel-paused" : "")}
    aria-label="Welcome to Qualifying" data-speaker={beat?.speaker}>
    <div className="studio-set" aria-hidden="true" style={{ "--zoom": beat?.zoom ?? .94 } as CSSProperties}>
      <div className="studio-vista" />
      <div className="studio-arch" />
      <div className="studio-beams"><i /><i /></div>
      {cast.map(id => <Performer key={id} id={id} mark={beat?.[id]} featured={id === beat?.speaker} />)}
      <img className="studio-crew" src={art + "crew.webp"} alt="" />
      {!frame && <div className="studio-ident">Welcome to <b>Qualifying</b></div>}
    </div>
    <header>
      {onExit && <button onClick={onExit} aria-label="Main menu">Menu</button>}
      <img src={brandLogo} alt="BLOODZONE" />
      <button onClick={() => frame ? skip() : finish()} aria-label="Skip dialogue">Skip »</button>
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
        <small>{action === "Finish" ? "Recruit »" : action === "Next line" ? "Next ›" : "Tap to reveal"}</small>
      </span>
    </button>}
  </section>;
}
