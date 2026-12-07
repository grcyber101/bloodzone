import { useEffect, useRef } from "react";
import { presenters, studioIntro } from "./broadcast/studioIntro";
import { useBroadcastDialogue } from "./broadcast/useBroadcastDialogue";

const assetPath = `${import.meta.env.BASE_URL}assets/broadcast/`;

export function BroadcastStudio({ onBack }: { onBack: () => void }) {
  const { state, start, advance, skip } = useBroadcastDialogue();
  const advanceButton = useRef<HTMLButtonElement>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const frame = state.status === "playing" ? state : undefined;
  const speaker = frame && presenters[frame.line.speaker];
  const revealing = frame && frame.visible !== frame.line.text;
  const action = revealing ? "Reveal full line" : frame && frame.index + 1 < frame.total ? "Next line" : "Finish";

  useEffect(() => {
    if (state.status === "playing") advanceButton.current?.focus({ preventScroll: true });
    if (state.status === "finished") playButton.current?.focus({ preventScroll: true });
  }, [state.status]);

  const studio = <img src={assetPath + "broadcast-studio.webp"} width={1254} height={1254} decoding="async"
    alt="Max Sterling on the left and Nikki Vice on the right behind the chrome BLOODZONE broadcast desk." />;

  return (
    <section className="broadcast-studio" aria-label="Broadcast Studio artwork and dialogue">
      <div className="studio-toolbar">
        <button type="button" autoFocus onClick={onBack}>Back to Match Lab</button>
        {!frame && <button type="button" ref={playButton} onClick={() => start(studioIntro)}>
          {state.status === "finished" ? "Replay intro" : "Play intro"}
        </button>}
      </div>
      <p className="sr-only" role="status" aria-atomic="true">
        {frame && speaker ? `${speaker.name}. ${frame.line.text}` :
          state.status === "finished" ? (state.outcome === "skipped" ? "Intro skipped." : "Intro complete.") : ""}
      </p>
      {frame && speaker ? (
        <div className="studio-dialogue" data-speaker={frame.line.speaker}>
          <button type="button" className="dialogue-advance" ref={advanceButton} aria-label={action}
            onKeyDown={(event) => {
              if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
            }}
            onClick={(event) => { if (event.detail <= 1) advance(); }}>
            {studio}
            <span className="dialogue-bubble" aria-hidden="true">
              <strong>{speaker.name}</strong>
              <span className="dialogue-line">
                <span className="dialogue-line-space">{frame.line.text}</span>
                <span>{frame.visible}</span>
              </span>
              <span className="dialogue-next">{action} <span aria-hidden="true">›</span></span>
            </span>
          </button>
          <button type="button" className="dialogue-skip" onClick={skip}>Skip dialogue</button>
        </div>
      ) : (
        <>
          <figure>{studio}</figure>
          <div className="studio-presenters">
            {Object.values(presenters).map(({ file, name, title, alt }) => (
              <figure key={file}>
                <img src={assetPath + file} alt={alt} width={800} height={1000} loading="lazy" decoding="async" />
                <figcaption><strong>{name}</strong><span>{title}</span></figcaption>
              </figure>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
