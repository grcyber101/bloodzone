import { useState } from "react";
import { brandLogo, brandLogoSize } from "../brand";
import { ConfirmAction } from "../draft/DraftSeriesOverview";
import "./interfaceProof.css";

// Standalone surface. No game session or storage adapter is mounted on this route.
export default function InterfaceProof() {
  const [round, setRound] = useState(0);
  const [long, setLong] = useState(true);
  const [status, setStatus] = useState("Tab to focus. Hold Space to press.");
  function reset() {
    setRound(n => n + 1);
    setLong(true);
    setStatus("Tab to focus. Hold Space to press.");
  }
  return <main className="channel bz-ui interface-proof" aria-label="Interface proof">
    <header className="bz-masthead">
      <button className="bz-control bz-nav" onClick={reset}>Reset</button>
      <h1 className="bz-identity">Interface proof</h1>
      <button className="bz-control bz-nav" onClick={() => setLong(v => !v)}>Labels</button>
    </header>
    <section className="bz-panel bz-feature">
      <img className="bz-mark" src={brandLogo} {...brandLogoSize} alt="BLOODZONE" />
      <h2 className="bz-spectacle">Draft Complete!</h2>
    </section>
    <section className="bz-panel">
      <h2 className="bz-functional">Control states</h2>
      <p role="status" className="bz-support">{status}</p>
      <ConfirmAction key={round} className="bz-control bz-nav bz-danger"
        labels={["Disband team", "Really disband?", "Confirm"]}
        onConfirm={() => {
          setRound(n => n + 1);
          setStatus("Confirmed in preview only.");
        }} />
    </section>
    <div className="bz-dock">
      <button className="arcade primary bz-control" onClick={() => setStatus("Primary pressed.")}>
        <span>{long ? "Continue Registration" : "Play"}</span>
      </button>
      <button className="arcade secondary franchises bz-control" onClick={() => setStatus("Secondary pressed.")}>
        <span>My Teams</span>
      </button>
      <button className="arcade primary bz-control" disabled><span>Draft New Team</span></button>
    </div>
  </main>;
}
