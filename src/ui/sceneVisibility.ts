let query: MediaQueryList;
export function landscape() {
  // Match the bootstrap gate in standby.css. Desktop windows can be wide.
  return query ??= window.matchMedia("(orientation: landscape) and (pointer: coarse) and (hover: none)");
}

export function scenePaused() {
  return document.hidden || landscape().matches;
}

export function observeVisibility(sync: () => void) {
  const media = landscape();
  document.addEventListener("visibilitychange", sync);
  media.addEventListener("change", sync);
  return () => {
    document.removeEventListener("visibilitychange", sync);
    media.removeEventListener("change", sync);
  };
}

// Only time spent on air counts towards a presentation deadline.
export function sceneTimeout(finish: () => void, remaining: number) {
  let timer: number | undefined;
  let started = 0;
  function sync() {
    if (scenePaused()) {
      if (timer !== undefined) remaining -= performance.now() - started;
      window.clearTimeout(timer);
      timer = undefined;
    } else if (timer === undefined) {
      started = performance.now();
      timer = window.setTimeout(() => {
        if (scenePaused()) return sync();
        unsubscribe();
        finish();
      }, remaining);
    }
  }
  const unsubscribe = observeVisibility(sync);
  sync();
  return () => {
    window.clearTimeout(timer);
    unsubscribe();
  };
}
