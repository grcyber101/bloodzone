import { useEffect, useRef } from "react";
import { presenters } from "./studioIntro";
import type { useBroadcastDialogue } from "./useBroadcastDialogue";

export const broadcastAssetPath = `${import.meta.env.BASE_URL}assets/broadcast/`;

export function StudioMaster() {
  return <img src={broadcastAssetPath + "broadcast-studio.webp"} width={1254} height={1254} decoding="async"
    alt="Max Sterling on the left and Nikki Vice on the right behind the chrome BLOODZONE broadcast desk." />;
}

export function BroadcastDialogue({ state, advance, skip, portraits }: ReturnType<typeof useBroadcastDialogue> & { portraits?: boolean }) {
  const advanceButton = useRef<HTMLButtonElement>(null);
  const frame = state.status === "playing" ? state : undefined;
  const speaker = frame ? presenters[frame.line.speaker] : undefined;
  const revealing = frame && frame.visible !== frame.line.text;
  const action = revealing ? "Reveal full line" : frame && frame.index + 1 < frame.total ? "Next line" : "Finish";

  useEffect(() => {
    if (state.status === "playing") advanceButton.current?.focus({ preventScroll: true });
  }, [state.status]);

  return (
    <>
      <p className="sr-only" role="status" aria-atomic="true">
        {frame && speaker ? `${speaker.name}. ${frame.line.text}` :
          state.status === "finished" ? (state.outcome === "skipped" ? "Dialogue skipped." : "Dialogue complete.") : ""}
      </p>
      {frame && speaker && (
        <div className="studio-dialogue" data-speaker={frame.line.speaker}>
          <button type="button" className="dialogue-advance" ref={advanceButton} aria-label={action}
            onKeyDown={(event) => {
              if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault();
            }}
            onClick={(event) => { if (event.detail <= 1) advance(); }}>
            {portraits ? <img src={`${import.meta.env.BASE_URL}assets/ca7/draft/${frame.line.speaker}.webp`}
              width={520} height={frame.line.speaker === "max" ? 614 : 621} alt={speaker.name} /> : <StudioMaster />}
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
      )}
    </>
  );
}
