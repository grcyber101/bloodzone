import { observeVisibility, scenePaused } from "../sceneVisibility";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { createDialogueController, type DialogueOutcome, type DialogueSequence } from "./dialogue";

export function useBroadcastDialogue() {
  const [controller] = useState(createDialogueController);
  const state = useSyncExternalStore(controller.subscribe, controller.getState);
  const [motion] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)"));
  const frame = state.status === "playing" ? state : undefined;
  const typingRun = frame && frame.visible !== frame.line.text ? frame.run : undefined;
  const typingLine = typingRun === undefined ? undefined : frame?.index;

  useEffect(() => {
    if (typingRun === undefined) return;
    const current = controller.getState();
    if (current.status !== "playing" || current.run !== typingRun || current.index !== typingLine) return;
    if (motion.matches) {
      controller.reveal(current);
      return;
    }
    let interval: number | undefined;
    const sync = () => {
      window.clearInterval(interval);
      if (!scenePaused()) interval = window.setInterval(() => controller.tick(current), 24);
    };
    const unsubscribe = observeVisibility(sync);
    sync();
    const onPreferenceChange = (event: MediaQueryListEvent) => {
      if (event.matches) controller.reveal(current);
    };
    motion.addEventListener("change", onPreferenceChange);
    return () => {
      window.clearInterval(interval);
      unsubscribe();
      motion.removeEventListener("change", onPreferenceChange);
    };
  }, [controller, motion, typingLine, typingRun]);

  const start = useCallback((script: DialogueSequence, onComplete?: (outcome: DialogueOutcome) => void) =>
    controller.start(script, { instant: motion.matches, onComplete }), [controller, motion]);

  return {
    state,
    start,
    advance: () => { if (frame) controller.advance(frame, motion.matches); },
    skip: () => { if (frame) controller.skip(frame); },
  };
}
