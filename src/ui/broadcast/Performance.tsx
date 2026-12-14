import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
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
export type Finale = Shot & { lead: string; headline: string };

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

export function Performance({ script, curtainCall, cue, onComplete, onExit }: {
  script: PerformanceScript; curtainCall: Finale; cue?: ChannelCue; onComplete: () => void; onExit?: () => void;
}) {
  const { state, start, skip, advance } = useBroadcastDialogue();
  const [hidden, setHidden] = useState(document.hidden);
  const frame = state.status === "playing" ? state : undefined;
  const beat = frame && script[frame.index];
  const finale = state.status === "finished" && state.outcome === "completed";
  const shot = finale ? curtainCall : beat;
  const finalLine = frame?.index === script.length - 1;
  const action = !frame || frame.visible !== frame.line.text ? "Reveal full line" :
    finalLine ? "LETS GO!" : "Next line";
  const next = useRef<HTMLButtonElement>(null);
  const pressed = useRef(-Infinity);
  const done = useRef(false);
  useEffect(() => {
    // Fetch only the poses in this production. Never gate Skip on image loading.
    const sources = new Set<string>();
    for (const line of [...script, curtainCall]) for (const id of cast) {
      if (line[id]) sources.add(art + id + "-" + line[id].pose + ".webp");
    }
    for (const src of sources) new Image().src = src;
  }, [script, curtainCall]);
  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    onComplete();
  }, [onComplete]);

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
    const timer = window.setTimeout(() => start(script, outcome => {
      if (outcome === "skipped" || matchMedia("(prefers-reduced-motion: reduce)").matches) finish();
    }), reduced ? 0 : 710);
    return () => {
      window.clearTimeout(sting);
      window.clearTimeout(timer);
    };
  }, [hidden, script, start, state.status, cue, finish]);

  useEffect(() => {
    if (!finale) return;
    cue?.("cut");
    cue?.("recruit");
    cue?.("deploy", .58);
    cue?.("switch", 1.84);
  }, [finale, cue]);

  useEffect(() => {
    if (!finale || hidden) return;
    // The wipe normally completes the handoff. Guard against disabled CSS animations.
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return finish();
    const timer = window.setTimeout(finish, 2450);
    motion.addEventListener("change", finish);
    return () => {
      window.clearTimeout(timer);
      motion.removeEventListener("change", finish);
    };
  }, [finale, hidden, finish]);

  useEffect(() => {
    if (!beat) return;
    cue?.("cut");
    cue?.(beat.voice, .09);
    if (frame?.index === 0) next.current?.focus({ preventScroll: true });
  }, [cue, beat, frame?.index]);

  return <section className={"playhouse" + (hidden ? " channel-paused" : "")}
    aria-label="Welcome to Qualifying" data-speaker={beat?.speaker} data-finale={finale}>
    <div className="studio-set" aria-hidden="true" style={{ "--zoom": shot?.zoom ?? .94 } as CSSProperties}>
      <div className="studio-vista" />
      <div className="studio-arch" />
      <div className="studio-beams"><i /><i /></div>
      {cast.map(id => <Performer key={id} id={id} mark={shot?.[id]} featured={finale || id === beat?.speaker} />)}
      <img className="studio-crew" src={art + "crew.webp"} alt="" />
      {!shot && <div className="studio-ident">Welcome to <b>Qualifying</b></div>}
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
        {frame.visible === frame.line.text && <small>{finalLine ? action : "Next ›"}</small>}
      </span>
    </button>}
    {finale && <>
      <div className="studio-finale" role="status"><span>{curtainCall.lead}</span> <b>{curtainCall.headline}</b></div>
      <div className="channel-wipe studio-out" aria-hidden="true" onAnimationEnd={finish}>
        <img src={brandLogo} alt="" />
      </div>
    </>}
  </section>;
}
