import { useEffect } from "react";
import type { ChannelCue } from "../broadcast/Channel";
import { brandLogo } from "../brand";
import { sceneTimeout } from "../sceneVisibility";
import "./foil.css";

const base = import.meta.env.BASE_URL + "assets/ca7/draft/";

// The session already owns the offer. These timers only choreograph its presentation.
export function FoilPack({ count, opening, open, onSettled, cue }: {
  count: number; opening: boolean; open: () => void; onSettled: (state: "dealt") => void; cue?: ChannelCue;
}) {
  useEffect(() => {
    if (!opening) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => onSettled("dealt");
    if (motion.matches) { finish(); return; }
    const stops = [
      sceneTimeout(() => cue?.("rip"), 360),
      ...[790, 930, 1070, 1210].map(delay => sceneTimeout(() => cue?.("deal"), delay)),
      sceneTimeout(finish, 1800),
    ];
    motion.addEventListener("change", finish);
    return () => {
      stops.forEach(stop => stop());
      motion.removeEventListener("change", finish);
    };
  }, [opening, cue, onSettled]);

  return <div className="foil-stage">
    <button type="button" className="foil-pack" aria-label="Open Trade Pack" disabled={opening}
      onClick={open} onKeyDown={e => { if (e.repeat) e.preventDefault(); }}>
      <span className="foil-body">
        <img src={base + "sleeve.webp"} alt="" />
        <img className="foil-brand" src={brandLogo} alt="" />
        <i />
      </span>
      <img className="foil-seal" src={base + "seal.webp"} alt="" />
      <span className="foil-flare" />
    </button>
    {!opening && <span className="foil-count">{count} unopened {count === 1 ? "pack" : "packs"}</span>}
  </div>;
}
