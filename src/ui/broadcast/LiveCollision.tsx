import { Component, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { observeVisibility, scenePaused, sceneTimeout } from "../sceneVisibility";
import type { Stake } from "../../engine/competition";
import type { CollisionAudio } from "./collision";
import { MatchupBroadcast, type Challenger, type Playback } from "./MatchupBroadcast";

export type Introduction = {
  upper: Challenger;
  lower: Challenger;
  stake: Stake;
  audio: CollisionAudio;
};

// The presentation is expendable. Its failure must never take down the saved arena.
export class CollisionBoundary extends Component<{ children: ReactNode; finish: () => void }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.finish(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function LiveCollision({ intro, finish }: { intro: Introduction; finish: () => void }) {
  const player = useRef<Playback>(null);
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    // Bound missing decodes and stalled playback separately, in foreground time.
    if (!ready) return sceneTimeout(finish, 8000);
    const cancel = sceneTimeout(finish, 4000);
    const start = () => {
      if (scenePaused()) return;
      unsubscribe();
      try { player.current!.play(false, false, intro.audio); }
      catch { finish(); }
    };
    const unsubscribe = observeVisibility(start);
    start();
    return () => { unsubscribe(); cancel(); };
  }, [ready, intro, finish]);

  return <MatchupBroadcast live ref={player} upper={intro.upper} lower={intro.lower} stake={intro.stake}
    onReady={setReady} onComplete={finish} onFailure={finish} />;
}
