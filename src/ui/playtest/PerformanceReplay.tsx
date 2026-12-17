import { SceneGate } from "../SceneReady";
import { useState } from "react";
import { brandLogo } from "../brand";
import { useChannelAudio } from "../broadcast/Channel";
import { Performance } from "../broadcast/Performance";
import { bigLeagues } from "../broadcast/bigLeagues";
import { draftNightScript } from "../draft/draftNightScript";

export default function PerformanceReplay() {
  const [screen, setScreen] = useState<"list" | "welcome" | "reunion" | "handoff">("list");
  const cue = useChannelAudio(true, false);
  const playing = screen === "welcome" || screen === "reunion";
  const menu = () => location.assign(import.meta.env.BASE_URL);
  return <SceneGate name={playing ? "welcome" : "replay"} onExit={playing ? () => setScreen("list") : menu}>
    <main className="channel studio-replay">
      {screen === "reunion" ? <Performance {...bigLeagues} cue={cue} onExit={menu}
        onComplete={() => setScreen("handoff")} /> :
        screen === "welcome" ? <Performance script={draftNightScript.intro} curtainCall={draftNightScript.curtainCall}
          cue={cue} onComplete={() => setScreen("list")} /> :
        <>
          <img src={brandLogo} alt="BLOODZONE" />
          {screen === "handoff" && <p role="status">Development preview complete. Use progression fixtures to test Elite signing.</p>}
          <button autoFocus onClick={() => { cue("switch"); setScreen("welcome"); }}>Replay Welcome to Qualifying</button>
          <button onClick={() => { cue("switch"); setScreen("reunion"); }}>{bigLeagues.title}</button>
          <a href={import.meta.env.BASE_URL}>Main menu</a>
        </>}
    </main>
  </SceneGate>;
}
