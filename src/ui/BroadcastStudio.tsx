import { useScene } from "./SceneReady";
import { useEffect, useRef } from "react";
import { BroadcastDialogue, broadcastAssetPath, StudioMaster } from "./broadcast/BroadcastDialogue";
import { presenters, studioIntro } from "./broadcast/studioIntro";
import { useBroadcastDialogue } from "./broadcast/useBroadcastDialogue";

export function BroadcastStudio({ onBack }: { onBack: () => void }) {
  const { standby } = useScene("lab", [], onBack);
  const dialogue = useBroadcastDialogue();
  const playButton = useRef<HTMLButtonElement>(null);
  const playing = dialogue.state.status === "playing";

  useEffect(() => {
    if (dialogue.state.status === "finished") playButton.current?.focus({ preventScroll: true });
  }, [dialogue.state.status]);

  if (standby) return standby;
  return (
    <section className="broadcast-studio" aria-label="Broadcast Studio artwork and dialogue">
      <div className="studio-toolbar">
        <button type="button" autoFocus onClick={onBack}>Back to Match Lab</button>
        {!playing && <button type="button" ref={playButton} onClick={() => dialogue.start(studioIntro)}>
          {dialogue.state.status === "finished" ? "Replay intro" : "Play intro"}
        </button>}
      </div>
      <BroadcastDialogue {...dialogue} />
      {!playing && (
        <>
          <figure><StudioMaster /></figure>
          <div className="studio-presenters">
            {Object.values(presenters).map(({ file, name, title, alt }) => (
              <figure key={file}>
                <img src={broadcastAssetPath + file} alt={alt} width={800} height={1000} />
                <figcaption><strong>{name}</strong><span>{title}</span></figcaption>
              </figure>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
