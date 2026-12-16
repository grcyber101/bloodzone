import { useEffect, useRef, type ReactNode } from "react";
import { brandLogo } from "../brand";
import { observeVisibility, scenePaused } from "../sceneVisibility";
import "./draftComplete.css";

export function DraftComplete({ onMenu, onEnter, roster, inspection, inspecting, held, onClose, notice }: {
  onMenu: () => void; onEnter: () => void; onClose: () => void;
  roster: ReactNode; inspection: ReactNode; inspecting: boolean; held: boolean; notice?: string;
}) {
  const host = useRef<HTMLElement>(null);
  useEffect(() => {
    const scene = host.current!;
    const sync = () => scene.classList.toggle("channel-paused", scenePaused());
    sync();
    return observeVisibility(sync);
  }, []);
  return <main className="draft-screen pixi-app channel complete-channel" ref={host} aria-label="Qualifying"
    onKeyDown={event => { if (event.key === "Escape" && inspecting && !held) onClose(); }}>
    <div className="complete-gate" aria-hidden="true">
      <i /><i /><div className="gate-mist" /><div className="gate-flare" />
    </div>
    <header className="recruitment-bar" inert={inspecting}>
      <button type="button" onClick={onMenu} aria-label="Main menu">Menu</button>
      <img src={brandLogo} alt="BLOODZONE" />
    </header>
    <h1 tabIndex={-1} autoFocus>Draft <strong>Complete!</strong></h1>
    <div className="complete-lineup" inert={inspecting && !held}>{roster}</div>
    <footer inert={inspecting}>
      {notice === "unavailable" && <p role="alert">Unable to save. Keep this tab open and try again.</p>}
      {notice === "changed" && <p role="status">Updated draft loaded from another tab.</p>}
      <button type="button" className="arcade primary complete-enter" onClick={onEnter}
        onKeyDown={event => { if (event.repeat) event.preventDefault(); }}><span>Enter the Bloodzone</span></button>
    </footer>
    {inspection}
  </main>;
}
