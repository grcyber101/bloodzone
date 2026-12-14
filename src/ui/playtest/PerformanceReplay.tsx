import { useState } from "react";
import { brandLogo } from "../brand";
import { useChannelAudio } from "../broadcast/Channel";
import { Performance } from "../broadcast/Performance";
import { draftNightScript } from "../draft/draftNightScript";

export default function PerformanceReplay() {
  const [playing, setPlaying] = useState(false);
  const cue = useChannelAudio(true, false);
  return <main className="channel studio-replay">
    {playing ? <Performance script={draftNightScript.intro} curtainCall={draftNightScript.curtainCall}
      cue={cue} onComplete={() => setPlaying(false)} /> :
      <>
        <img src={brandLogo} alt="BLOODZONE" />
        <button autoFocus onClick={() => { cue("switch"); setPlaying(true); }}>Replay Welcome to Qualifying</button>
        <a href={import.meta.env.BASE_URL}>Main menu</a>
      </>}
  </main>;
}
