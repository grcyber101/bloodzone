import { useLayoutEffect } from "react";
import { landscape, observeVisibility, scenePaused } from "./sceneVisibility";

// One top-layer surface even when several scene gates overlap or a modal is open.
let requests = 0;
function syncSignal() {
  const signal = document.querySelector<HTMLDialogElement>("#broadcast")!;
  signal.setAttribute("aria-labelledby", !landscape().matches && signal.querySelector(".feed-standby") ? "signal-error" : "signal-message");
  signal.toggleAttribute("data-hidden", document.hidden);
  if (requests || landscape().matches) {
    if (!signal.open) signal.showModal();
  } else if (signal.open) signal.close();
}

export function requestStandby() {
  requests++;
  syncSignal();
  return () => {
    requests--;
    syncSignal();
  };
}

export function BroadcastInterruption() {
  useLayoutEffect(() => {
    window.dispatchEvent(new Event("bloodzone:mounted"));
    const signal = document.querySelector<HTMLDialogElement>("#broadcast")!;
    if (signal.open && !signal.matches(":modal")) signal.close();
    const preventDismiss = (event: Event) => event.preventDefault();
    const active = new Map<number, Element>();
    let interrupted = false;
    function down(event: PointerEvent) {
      if (event.target instanceof Element) active.set(event.pointerId, event.target);
      interrupted = scenePaused() || (signal.open && !signal.contains(event.target as Node));
    }
    function end(event: PointerEvent) { active.delete(event.pointerId); }
    function click(event: MouseEvent) {
      // A release after rotating back can still synthesize a click on the old button.
      if (scenePaused() || (interrupted && event.detail)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }
    function sync() {
      if (scenePaused()) {
        for (const [pointerId, target] of active) {
          interrupted = true;
          target.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId }));
          if (target.hasPointerCapture(pointerId)) target.releasePointerCapture(pointerId);
        }
        active.clear();
      }
      syncSignal();
    }
    signal.addEventListener("cancel", preventDismiss);
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("pointerup", end, true);
    window.addEventListener("pointercancel", end, true);
    window.addEventListener("click", click, true);
    const unsubscribe = observeVisibility(sync);
    sync();
    return () => {
      unsubscribe();
      signal.removeEventListener("cancel", preventDismiss);
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("pointerup", end, true);
      window.removeEventListener("pointercancel", end, true);
      window.removeEventListener("click", click, true);
    };
  }, []);
  return null;
}
