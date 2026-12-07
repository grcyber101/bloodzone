export type PresenterId = "max" | "nikki";
export type DialogueLine = Readonly<{ speaker: PresenterId; text: string }>;
export type DialogueSequence = readonly [DialogueLine, ...DialogueLine[]];
export type DialogueOutcome = "completed" | "skipped";

export type DialogueFrame = Readonly<{
  status: "playing";
  run: number;
  index: number;
  total: number;
  line: DialogueLine;
  visible: string;
}>;
type DialogueState = DialogueFrame | Readonly<{ status: "idle" }> |
  Readonly<{ status: "finished"; outcome: DialogueOutcome }>;

export function createDialogueController() {
  let state: DialogueState = { status: "idle" };
  let sequence: DialogueSequence;
  let run = 0;
  let onComplete: ((outcome: DialogueOutcome) => void) | undefined;
  const listeners = new Set<() => void>();

  function publish(next: DialogueState) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  function show(index: number, instant: boolean) {
    const line = sequence[index];
    publish({ status: "playing", run, index, total: sequence.length, line, visible: instant ? line.text : "" });
  }

  function current(frame: DialogueFrame) {
    return state.status === "playing" && state.run === frame.run && state.index === frame.index ? state : undefined;
  }

  function finish(outcome: DialogueOutcome) {
    const notify = onComplete;
    onComplete = undefined;
    publish({ status: "finished", outcome });
    notify?.(outcome);
  }

  function reveal(frame: DialogueFrame) {
    const playing = current(frame);
    if (playing && playing.visible !== playing.line.text) publish({ ...playing, visible: playing.line.text });
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start(script: DialogueSequence, options: { instant?: boolean; onComplete?: (outcome: DialogueOutcome) => void } = {}) {
      if (state.status === "playing") return;
      sequence = script;
      onComplete = options.onComplete;
      run++;
      show(0, !!options.instant);
    },
    tick(frame: DialogueFrame) {
      const playing = current(frame);
      if (!playing || playing.visible === playing.line.text) return;
      const position = playing.visible.length;
      const codePoint = playing.line.text.codePointAt(position)!;
      publish({ ...playing, visible: playing.line.text.slice(0, position + (codePoint > 0xffff ? 2 : 1)) });
    },
    reveal,
    advance(frame: DialogueFrame, instant = false) {
      const playing = current(frame);
      if (!playing) return;
      // Act on what the Coach saw, even if the reveal finished just before this input arrived.
      if (frame.visible !== frame.line.text) {
        reveal(playing);
      } else if (playing.index + 1 < playing.total) show(playing.index + 1, instant);
      else finish("completed");
    },
    skip(frame: DialogueFrame) {
      if (state.status === "playing" && state.run === frame.run) finish("skipped");
    },
  };
}
