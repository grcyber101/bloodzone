import { sceneTimeout } from "../sceneVisibility";
import { useEffect } from "react";
import { ChannelTitle, ChannelWipe, Stadium } from "./Channel";
import "./liveArenaIntro.css";

export function ArenaIntro({ onComplete }: { onComplete: () => void }) {
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const skipMotion = () => { if (motion.matches) onComplete(); };
    const cancel = sceneTimeout(onComplete, 1700);
    motion.addEventListener("change", skipMotion);
    skipMotion();
    return () => {
      cancel();
      motion.removeEventListener("change", skipMotion);
    };
  }, [onComplete]);

  return <main className="channel arena-intro" aria-label="BLOODZONE arena introduction"
    onKeyDown={(event) => { if (event.key === "Escape") onComplete(); }}>
    <Stadium />
    <ChannelTitle />
    <p className="arena-intro-call">Live from the arena<strong>Opening Setup</strong></p>
    <button type="button" className="arena-intro-skip" autoFocus onClick={onComplete}>Skip intro</button>
    <ChannelWipe opening onDone={() => {}} />
  </main>;
}
