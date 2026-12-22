import { createPortal } from "react-dom";
import { observeVisibility, scenePaused } from "./sceneVisibility";
import { requestStandby } from "./BroadcastInterruption";
import { Component, useLayoutEffect, useEffect, useState, type ReactNode } from "react";
import type { CoreCard } from "../engine/coreSet";
import { composed, predict, prepareScene, printedFaces, type Prediction, type SceneName } from "./sceneAssets";

export function Standby({ retry, onExit, onFallback, onText }: {
  retry?: () => void; onExit?: () => void; onFallback?: () => void; onText?: () => void;
}) {
  const loading = !retry;
  useLayoutEffect(requestStandby, [loading]);
  // Accessible fallback for a standalone shell. The native modal makes this inert in game.
  if (loading) return <span className="sr-only" role="status">Standby...</span>;
  const recovery = <div className="feed-standby bz-ui" role="alert">
    <strong id="signal-error">SIGNAL LOST</strong>
    <span>Unable to prepare the live feed</span>
    <button className="arcade primary bz-control" type="button" onClick={retry}><span>Retry</span></button>
    {onFallback && <button className="bz-control bz-nav" type="button" onClick={onFallback}>Use HTML renderer</button>}
    {onText && <button className="bz-control bz-nav" type="button" onClick={onText}>Use text cards</button>}
    {onExit && <button className="bz-control bz-nav" type="button" onClick={onExit}>Back</button>}
  </div>;
  const signal = typeof document !== "undefined" && document.querySelector("#broadcast .signal-image");
  return signal ? createPortal(recovery, signal) : recovery;
}

// Lazy JS failures require a fresh module graph (for example after a Pages release).
export class FeedBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <Standby retry={() => location.reload()} /> : this.props.children;
  }
}

export function usePrediction(next?: Prediction) {
  useEffect(() => {
    if (!next || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    let timer: number;
    let started = false;
    function schedule() {
      clearTimeout(timer);
      if (started || scenePaused()) return;
      timer = window.setTimeout(() => {
        started = true;
        void predict(next!).catch(() => { /* Retry at foreground priority on entry. */ });
      }, 350);
    }
    schedule();
    const unsubscribe = observeVisibility(schedule);
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [next]);
}

// Key by content, not array identity. A late completion can warm the cache but
// cannot enter a scene, start dialogue or replace a newer offer.
export function useScene(name: SceneName, cards: readonly CoreCard["id"][] = [], onExit?: () => void) {
  const [textOnly, setTextOnly] = useState(false);
  if (textOnly) cards = [];
  const key = name + ":" + cards.join(",");
  const [result, setResult] = useState<{ key: string; failed: boolean }>();
  const [attempt, retry] = useState(0);
  const ready = typeof document === "undefined" || (result?.key === key && !result.failed) || composed(name, cards);
  useEffect(() => {
    if (ready) return;
    let active = true;
    void prepareScene(name, cards).then(() => {
      if (active) setResult({ key, failed: false });
    }, () => {
      if (active) setResult({ key, failed: true });
    });
    return () => { active = false; };
  }, [key, attempt, ready]);
  const failed = result?.key === key && result.failed;
  const standby = !ready && <Standby onExit={onExit}
    onText={failed && cards.length ? () => setTextOnly(true) : undefined}
    retry={failed ? () => {
      setResult(undefined);
      retry(n => n + 1);
    } : undefined} />;
  return { art: textOnly ? undefined : printedFaces, standby, failed };
}

export function SceneGate({ name, onExit, children, next }: {
  name: SceneName; onExit?: () => void; children: ReactNode; next?: Prediction;
}) {
  const { standby } = useScene(name, [], onExit);
  usePrediction(standby ? undefined : next);
  return standby || children;
}
